// The ground uses a regular grid split into triangles (a,b,c / b,d,c).
// Sampling only polygon corners misses hills on long façades and inside large
// footprints. Extrema of a piecewise-linear surface on a polygon occur at its
// vertices, ground-grid vertices inside it, or intersections of their edges.
import { pip } from './geo.js';

function splitAtGrid(p, q, { minX, minN, step }) {
  // The mesh's diagonal edges lie on x+n = minX+minN + k*step.
  const breaks = [0, 1];
  function cross(a, b, origin) {
    if (Math.abs(b - a) < 1e-8) return;
    const low = Math.min(a,b), high = Math.max(a,b);
    for (let k = Math.floor((low-origin)/step)+1; origin+k*step<high; k++) {
      const t=(origin+k*step-a)/(b-a);
      if (t>1e-8&&t<1-1e-8) breaks.push(t);
    }
  }
  cross(p[0],q[0],minX); cross(p[1],q[1],minN);
  cross(p[0]+p[1],q[0]+q[1],minX+minN);
  breaks.sort((a,b)=>a-b);
  return breaks.filter((t,i)=>!i||t-breaks[i-1]>1e-8).map(t=>[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t]);
}

export function foundationProfile(pts, heightAt, grid, drawnHeightAt = heightAt) {
  let high=-Infinity, cornerLow=Infinity, cornerHigh=-Infinity;
  let minX=Infinity,minN=Infinity,maxX=-Infinity,maxN=-Infinity;
  const edges=[];
  for(let i=0;i<pts.length;i++) {
    const p=pts[i],q=pts[(i+1)%pts.length],g=heightAt(...p);
    cornerLow=Math.min(cornerLow,g); cornerHigh=Math.max(cornerHigh,g);
    minX=Math.min(minX,p[0]);maxX=Math.max(maxX,p[0]);minN=Math.min(minN,p[1]);maxN=Math.max(maxN,p[1]);
    const edge=splitAtGrid(p,q,grid).map(([x,n])=>{
      const ground=heightAt(x,n), drawn=drawnHeightAt(x,n);
      high=Math.max(high,ground,drawn);
      // The visible coastline mesh can dip below its collision surface.
      // Extend the solid plinth below both, so shoreline houses cannot hover.
      return { x,n,bottom:Math.min(ground,drawn)-.30 };
    });
    edges.push(edge);
  }
  const {minX:x0,minN:n0,step}=grid;
  for(let i=Math.ceil((minX-x0)/step); x0+i*step<=maxX; i++)
    for(let j=Math.ceil((minN-n0)/step); n0+j*step<=maxN; j++){
      const x=x0+i*step,n=n0+j*step;
      if(pip(x,n,pts)) high=Math.max(high,heightAt(x,n),drawnHeightAt(x,n));
    }
  return { high,cornerLow,cornerHigh,edges };
}

// Most buildings have a ground-level solid plinth. Tagged elevated parts
// intentionally retain their through-access: they never acquire a new skirt.
// Keep their old reference height unless it would bury the elevated façade.
export function foundationDatum(profile, minHeight=0) {
  return minHeight>0?Math.max(profile.cornerLow,profile.high+.25-minHeight):profile.high;
}

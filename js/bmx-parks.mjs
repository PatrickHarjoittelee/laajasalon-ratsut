// Two free-practice BMX parks in the existing game world. Coordinates use
// the same local east/north metres as OSM, not a separate simulation.
import * as THREE from 'three';

export const BMX_SITES = Object.freeze([
  { id:'kultapossu', name:'Kultapossupuiston BMX', x:204, n:-99, angle:Math.PI/2,
    half:10, radius:6, width:1.75, roller:.62, bank:.72, color:'#ca8444', surface:'dirt' },
  { id:'tuorinniemi', name:'Herttoniemen BMX · Tuorinniemi', x:-610, n:1865, angle:Math.PI/2,
    half:13, radius:7, width:1.95, roller:1.03, bank:1.12, color:'#408e9d', surface:'dirt' }
]);
const TAU=Math.PI*2;
const protectedKinds=new Set(['pitch','playground','beach','wetland','residential','garden','bare_rock']);
const dist=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n);
const smooth=t=>Math.sin(Math.PI*Math.max(0,Math.min(1,t)))**2;
const pointSegment=(x,n,a,b)=>{
  const dx=b[0]-a[0],dn=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(n-a[1])*dn)/(dx*dx+dn*dn||1)));
  return Math.hypot(x-a[0]-t*dx,n-a[1]-t*dn);
};
const inPoly=(x,n,pts)=>{
  let inside=false;
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const [a,b]=pts[i],[c,d]=pts[j];
    if((b>n)!==(d>n)&&x<(c-a)*(n-b)/(d-b)+a)inside=!inside;
  }
  return inside;
};
const distanceTo=(x,n,pts,polygon=false)=>{
  if(polygon&&inPoly(x,n,pts))return 0;
  let d=Infinity;
  for(let i=1;i<pts.length;i++)d=Math.min(d,pointSegment(x,n,pts[i-1],pts[i]));
  if(polygon&&pts.length>2)d=Math.min(d,pointSegment(x,n,pts.at(-1),pts[0]));
  return d;
};
const near=(pts,site,r=95)=>{
  if(!pts?.length)return false;
  let x0=Infinity,x1=-Infinity,n0=Infinity,n1=-Infinity;
  for(const [x,n] of pts){x0=Math.min(x,x0);x1=Math.max(x,x1);n0=Math.min(n,n0);n1=Math.max(n,n1);}
  return site.x+r>=x0&&site.x-r<=x1&&site.n+r>=n0&&site.n-r<=n1;
};

export function trackRows(site) {
  const {half:h,radius:r,angle,x,n}=site, ca=Math.cos(angle),sa=Math.sin(angle);
  const rows=[];
  const push=(u,v,tx,tn,roll,bank)=>{
    rows.push({x:x+u*ca-v*sa,n:n+u*sa+v*ca,
      ox:tn*ca+tx*sa,on:tn*sa-tx*ca,roll,bank});
  };
  const straight=Math.ceil(2*h/.54), turn=Math.ceil(Math.PI*r/.54);
  for(let seg=0;seg<4;seg++){
    const curve=seg%2===1,steps=curve?turn:straight;
    for(let i=0;i<steps;i++){
      const t=i/steps;
      if(!curve){
        const back=seg===2,dir=back?-1:1;
        // A flat start and smooth rollers of different sizes on the straights.
        const count=back?3:2, phase=Math.max(0,(t-.12)/.80);
        const bump=t>.12&&t<.92? smooth((phase*count)%1)*site.roller*(back?1:.80):0;
        push(dir*(-h+2*h*t),-dir*r,dir,0,bump,0);
      }else{
        const a=(seg===1?-Math.PI/2:Math.PI/2)+Math.PI*t;
        push((seg===1?h:-h)+r*Math.cos(a),r*Math.sin(a),-Math.sin(a),Math.cos(a),0,site.bank*smooth(t));
      }
    }
  }
  return rows;
}
const point=(p,s)=>({ x:p.x+p.ox*s,n:p.n+p.on*s });
const apron=1.35;
const elevations=(world,p)=>Math.max(world.heightAt(p.x,p.n),world.groundAt?.(p.x,p.n)??-Infinity);

// Check the entire populated strip, including its shoulders, not just its
// center. A bounded fallback can move it slightly, but never into a road,
// playground, sports pitch, dog enclosure, water or mapped building.
export function planBmxPark(site,data,world,avoid=[]) {
  const roads=(data.roads||[]).filter(o=>near(o.pts,site));
  const polys=[...(data.green||[]).filter(o=>protectedKinds.has(o.kind)).map(o=>o.pts),
    ...(data.buildings||[]).map(o=>o.pts),...(data.water||[])].filter(p=>near(p,site));
  const fences=(data.fences||[]).map(o=>o.pts).filter(p=>near(p,site));
  const offsets=[[0,0]];
  for(let r=5;r<=35;r+=5)for(let k=0;k<8;k++){const a=k*TAU/8;offsets.push([r*Math.cos(a),r*Math.sin(a)]);}
  const angles=[0,Math.PI/6,-Math.PI/6,Math.PI/3,-Math.PI/3,Math.PI/2];
  const halfWidth=site.width+apron;
  for(const [dx,dn] of offsets)for(const dAngle of angles){
    const candidate={...site,x:site.x+dx,n:site.n+dn,angle:site.angle+dAngle};
    const rows=trackRows(candidate);
    // Fewer than one metre between checks along the riding surface.
    const probes=rows.filter((_,i)=>i%2===0).flatMap(p=>[-halfWidth,0,halfWidth].map(s=>point(p,s)));
    const safe=p=>world.onLand(p.x,p.n)&&world.walkable(p.x,p.n,.9)&&
      !Number.isFinite(world.roadHeightAt(p.x,p.n))&&
      !roads.some(o=>distanceTo(p.x,p.n,o.pts)<(o.w||3)/2+1.6)&&
      !fences.some(f=>distanceTo(p.x,p.n,f)<2)&&
      !polys.some(f=>distanceTo(p.x,p.n,f,true)<1.2)&&
      !avoid.some(q=>dist(p,q)<(q.r??5)+2);
    if(!probes.every(safe))continue;
    // Avoid very steep natural terrain even if it is otherwise walkable.
    const base=rows.map(p=>elevations(world,p));
    if(!base.every(Number.isFinite)||base.some((y,i)=>Math.abs(y-base[(i+1)%base.length])>.46))continue;
    const entry=point(rows[0],site.width+apron+.65);
    if(!safe(entry))continue;
    return {...candidate,rows,entry};
  }
  return null;
}

export function buildTrackMesh(plan,world) {
  const {rows,width}=plan, outer=width+apron;
  const across=[-outer,-width-.55,-width,-width+.16,0,width-.16,width,width+.55,outer];
  const pos=[],colors=[],indices=[];
  const dirt=new THREE.Color('#a98257'), top=new THREE.Color('#c49a6c'), edge=new THREE.Color('#dfc7a2'), mark=new THREE.Color('#f4eee0');
  for(const [i,row] of rows.entries()){
    for(const [j,s] of across.entries()){
      const p=point(row,s), t=Math.abs(s);
      // The wide, tapered shoulders meet natural ground and permit riding on/off
      // from either side. The outside edge rises into a smooth banked turn.
      const taper=t<=width?1:Math.max(0,1-(t-width)/apron);
      const bank=row.bank*Math.max(0,s/width)*taper;
      const y=elevations(world,p)+.055+row.roll*taper+bank;
      pos.push(p.x,y,-p.n);
      const c=(i===1||i===2)&&j>=2&&j<=6?mark:(j===2||j===6)?edge:j>=3&&j<=5?top:dirt;
      colors.push(c.r,c.g,c.b);
    }
    const a=i*across.length,b=((i+1)%rows.length)*across.length;
    for(let j=0;j<across.length-1;j++)indices.push(a+j,a+j+1,b+j,b+j,a+j+1,b+j+1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geo.setIndex(indices);geo.computeVertexNormals();geo.computeBoundingSphere();
  const mesh=new THREE.Mesh(geo,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}));
  mesh.name=plan.name; mesh.receiveShadow=true;
  return mesh;
}

export function createBmxParks(scene,world,data,avoid=[]) {
  if(data.demo)return [];
  const parks=[];
  for(const site of BMX_SITES){
    const plan=planBmxPark(site,data,world,avoid);
    if(!plan){console.warn('BMX-radalle ei löytynyt turvallista paikkaa: '+site.name);continue;}
    const mesh=buildTrackMesh(plan,world);
    // The identical rendered triangles are the player's actual ground support.
    world.addRideSurface(mesh.geometry.attributes.position.array,mesh.geometry.index.array,plan.surface);
    scene.add(mesh);
    const clearings=plan.rows.filter((_,i)=>i%6===0).map(p=>[p.x,p.n,plan.width+apron+1.7]);
    parks.push({...plan,mesh,clearings});
  }
  return parks;
}

import { LAAJASALO_TRAIL } from './laajasalo-trail.mjs';
import { pip } from './geo.js';
import { AITTASAARI_TRAIL } from './aittasaari-trail.mjs';
export const FOREST_TRAILS=Object.freeze([LAAJASALO_TRAIL,AITTASAARI_TRAIL]);
export const TRAIL_WOODS=FOREST_TRAILS.flatMap(t=>t.forest.map(w=>{
  const xs=w.poly.map(p=>p[0]),ns=w.poly.map(p=>p[1]);
  return {...w,minX:Math.min(...xs),maxX:Math.max(...xs),minN:Math.min(...ns),maxN:Math.max(...ns)};
}));
const golf=AITTASAARI_TRAIL.golf;
export function openGolf(x,n) {
  return x>590&&x<825&&n>-125&&n<55&&pip(x,n,golf.outer)&&!golf.holes.some(p=>pip(x,n,p));
}

// Local game approximation: preserve the surveyed terrain elsewhere and blend
// the central rocky rise into the mapped wooded island, not the fairways.
export const GOLF_ROCK=golf.rock;
export const onGolfRock=(x,n)=>pip(x,n,GOLF_ROCK.poly);
export function golfRockHeight(x,n,base,centreHeight){
  const [cx,cn]=GOLF_ROCK.centre,[rx,rn]=GOLF_ROCK.radius;
  const r=((x-cx)/rx)**2+((n-cn)/rn)**2;
  if(r>=1||!pip(x,n,golf.holes[0]))return base;
  return base+Math.max(0,GOLF_ROCK.top-centreHeight)*(1-r)**2;
}

// The source indices refer to data/laajasalo.json and the shared region base
// (same eastern road indices). Check geometry before applying any surface override.
export function markTrailRoads(roads){
  const indices=new Set(FOREST_TRAILS.flatMap(t=>t.roadIndices));
  return roads.map((r,i)=>{
    if(!indices.has(i)||r.kind!=='path')return r;
    const trail=FOREST_TRAILS.find(t=>t.roadIndices.includes(i));
    const onTrail=p=>trail.points.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<.3);
    return onTrail(r.pts[0])&&onTrail(r.pts.at(-1))?{...r,surface:trail.id==='aittasaari'&&i===1474?'wood':'woodchips',forestTrail:true}:r;
  });
}

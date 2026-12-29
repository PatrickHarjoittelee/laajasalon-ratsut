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

// Pururadan pätkät tunnistetaan sijainnista, ei teiden järjestysnumeroista: viikoittainen karttapäivitys siirtää numeroita.
const WOODEN_BRIDGE=[570.3,250.3];
export function markTrailRoads(roads){
  const near=(p,q)=>Math.hypot(p[0]-q[0],p[1]-q[1])<.3;
  return roads.map(r=>{
    if(r.kind!=='path')return r;
    const trail=FOREST_TRAILS.find(t=>r.pts.every(p=>t.points.some(q=>near(p,q))));
    if(!trail)return r;
    return {...r,surface:r.pts.length===2&&r.pts.some(p=>near(p,WOODEN_BRIDGE))?'wood':'woodchips',forestTrail:true};
  });
}

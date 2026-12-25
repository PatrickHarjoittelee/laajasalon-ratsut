// Rectangles in projected game metres, not administrative boundaries.
export const regions = [
  ['city','Kalasatama ja Merihaka',-7000,-4020,-3000,3000],
  ['zoo','Korkeasaari',-4020,-2300,-3000,1000],
  ['islands','Mustikkamaa ja Kulosaari',-4020,-1850,1000,3000],
  ['west','Kruunuvuorenranta ja Stansvik',-2300,-450,-3000,1000],
  ['park','Tullisaari ja Herttoniemenranta',-1850,-450,1000,3000],
  ['centre','Yliskylä ja Saari',-450,2700,400,3000],
  ['south','Jollas ja Hevossalmi',-450,2700,-3000,400],
].map(([id,name,left,right,bottom,top])=>({id,name,left,right,bottom,top}));
export function district(x,n){
  return regions.find(r=>x>=r.left && x<r.right && n>=r.bottom && n<r.top);
}
export const localScale=(w,h)=>Math.min(w,h)/2000;

export function regionLoader(active,fetchPack,install){
  const pending=new Map();
  return function ensure(r){
    if(!r || active.has(r.id)) return Promise.resolve();
    if(!pending.has(r.id)){
      const job=Promise.resolve().then(()=>fetchPack(r.id)).then(async part=>{
        await install(part);
        active.add(r.id);
      }).finally(()=>pending.delete(r.id));
      pending.set(r.id,job);
    }
    return pending.get(r.id);
  };
}

// Euclidean distance to the nearest point of each district, including corners.
export function nearbyRegions(x,n,active){
  return regions.filter(r=>!active.has(r.id) &&
    Math.hypot(Math.max(0,r.left-x,x-r.right),Math.max(0,r.bottom-n,n-r.top))<=500);
}

export function approachLoader(active,ensure,onError){
  const loading=new Set(), retry=new Map();
  return (x,n,now)=>{
    for(const r of nearbyRegions(x,n,active)){
      if(loading.has(r.id)||now<(retry.get(r.id)||0))continue;
      loading.add(r.id);
      ensure(r).catch(err=>{
        retry.set(r.id,performance.now()+8000);
        onError(err,r);
      }).finally(()=>loading.delete(r.id));
    }
  };
}

// Group nearby houses to keep draw calls local. Build in small batches so
// crossing a boundary never requires a full district in a single frame.
export function* buildingBatches(part,buildings){
  const cells=new Map();
  for(const entry of part.buildings){
    const [x,n]=buildings[entry[0]].pts[0];
    const key=Math.floor(x/500)+':'+Math.floor(n/500);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(entry);
  }
  for(const list of cells.values())for(let i=0;i<list.length;i+=48)
    yield {buildings:list.slice(i,i+48),lamps:[]};
  if(part.lamps.length)yield {buildings:[],lamps:part.lamps};
}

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

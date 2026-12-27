// A timed trail follows the actual mapped route, not a fictional oval.
// Sample at 1 m without cutting the bends; keep a few metres beyond the finish.
export function planTrail(points, walkable, targetPace = 10) {
  const edges = [], all = [];
  let length = 0;
  for (let i=1;i<points.length;i++){
    const a=points[i-1], b=points[i], d=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(d>.001){edges.push({a,b,d,start:length});length+=d;}
  }
  if(length<300 || Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1])>1)return null;
  let e=0;
  const count=Math.ceil(length);
  for(let i=0;i<=count;i++){
    const at=i/count*length;
    while(e+1<edges.length && at>edges[e].start+edges[e].d)e++;
    const {a,b,d,start}=edges[e], f=(at-start)/d;
    all.push({x:a[0]+(b[0]-a[0])*f,n:a[1]+(b[1]-a[1])*f});
  }
  if(all.some(p=>!walkable(p.x,p.n,.9)))return null;
  const frame=(i)=>{
    const a=all[Math.max(0,i-3)],b=all[Math.min(count,i+3)],d=Math.hypot(b.x-a.x,b.n-a.n)||1;
    return {...all[i],dx:(b.x-a.x)/d,dn:(b.n-a.n)/d,at:i};
  };
  const bend=i=>{const a=frame(i-7),b=frame(i+7);return Math.abs(a.dx*b.dn-a.dn*b.dx)+(a.dx*b.dx+a.dn*b.dn<0?2:0);};
  const fit=i=>{
    const f=frame(i);
    const halfWidth=[1.65,1.4,1.25].find(w=>[-1,1].every(s=>walkable(f.x-s*f.dn*w,f.n+s*f.dx*w,.2)));
    return halfWidth?{...f,halfWidth}:null;
  };
  // Leave the entrance clear; the lap ends 5–20 m before the start.
  let finish=null;
  for(let i=count-8;i>=Math.max(30,count-35);i--){const f=fit(i);if(f&&bend(i)<.6){finish={...f,type:'gate',idx:0};break;}}
  if(!finish)return null;
  const items=[];
  for(let k=1;k<=15;k++){
    const mid=Math.round(finish.at*k/16), lo=Math.max(16,mid-20),hi=Math.min(finish.at-18,mid+20);
    const candidates=[];
    for(let i=lo;i<=hi;i++)if(i>(items.at(-1)?.at??0)+8){const p=fit(i);if(p)candidates.push(p);}
    candidates.sort((a,b)=>Math.abs(a.at-mid)*.012+bend(a.at)-Math.abs(b.at-mid)*.012-bend(b.at));
    if(!candidates.length)return null;
    items.push({...candidates[0],type:'gate',idx:k,kind:null});
  }
  const s=frame(0);
  return {route:all,items,finish,start:{x:s.x,n:s.n,h:Math.atan2(s.dx,-s.dn)},length:finish.at,targetPace};
}

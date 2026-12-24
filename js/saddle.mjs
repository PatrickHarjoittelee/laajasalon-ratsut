// Cut a continuous saddle pad and flaps out of the actual barrel surface.
// Coordinates are metres along the back (z) and around each flank (arc).
// The same skin weights keep the thin layers in contact during animation.
export function fitSaddle(source) {
  const {points,faces}=source;
  const vertices=[], indices=[];
  const oldTack=p=>p.z<.55 && (p.mat===0 || p.mat===10 || p.mat===16);
  const patch=[];
  for(let i=0;i<faces.length;i+=3) {
    const a=faces[i], b=faces[i+1], c=faces[i+2];
    if(oldTack(points[a])) continue;
    indices.push(a,b,c);
    const tri=[points[a],points[b],points[c]];
    if(tri.every(p=>p.mat===1 && p.y>1.17 && Math.abs(p.z)<.56)) patch.push(tri);
  }
  function intersection(a,b,t) {
    const weights=new Map();
    for(const [v,k] of [[a,1-t],[b,t]]) {
      v.weights.forEach((w,i)=>{
        const id=v.bones[i];
        if(w) weights.set(id,(weights.get(id)||0)+w*k);
      });
    }
    const pairs=[...weights].sort((a,b)=>b[1]-a[1]).slice(0,4);
    while(pairs.length<4) pairs.push([0,0]);
    const mix=(x,y)=>x+(y-x)*t;
    return {x:mix(a.x,b.x),y:mix(a.y,b.y),z:mix(a.z,b.z),part:0,
      bones:pairs.map(p=>p[0]), weights:pairs.map(p=>Math.round(p[1]))};
  }
  function layer(mat,center,halfLength,halfArc,thickness) {
    const cache=new Map();
    function add(p) {
      if(cache.has(p)) return cache.get(p);
      const radius=Math.hypot(p.x,p.y-1.25);
      const seat=Math.max(0,1-(p.x/.235)**2-((p.z-.046)/.257)**2);
      const lift=thickness+(mat===10 ? .078*seat : 0);
      const i=vertices.length;
      vertices.push({...p,mat,x:p.x*(1+lift/radius),y:p.y+(p.y-1.25)*lift/radius});
      cache.set(p,i);
      return i;
    }
    function distance(p) {
      const arc=.36*Math.atan2(Math.abs(p.x),p.y-1.25);
      return Math.hypot(((p.z-center)/halfLength)**2,(arc/halfArc)**2)-1;
    }
    for(const tri of patch) {
      const polygon=[];
      let prev=tri[2],d=distance(prev);
      for(const p of tri) {
        const next=distance(p);
        if((d<0)!==(next<0)) polygon.push(add(intersection(prev,p,d/(d-next))));
        if(next<0) polygon.push(add(p));
        prev=p; d=next;
      }
      for(let j=2;j<polygon.length;j++) indices.push(...[polygon[0],polygon[j-1],polygon[j]].map(k=>points.length+k));
    }
  }
  layer(0,.012,.37,.49,.003);   // narrow gold binding
  layer(16,.012,.358,.478,.005);
  layer(10,.046,.273,.414,.009);
  const all=points.concat(vertices), used=[], remap=new Map();
  const fitted=indices.map(i=>{
    if(!remap.has(i)) { remap.set(i,used.length); used.push(all[i]); }
    return remap.get(i);
  });
  return {...source,points:used,faces:new Uint16Array(fitted)};
}

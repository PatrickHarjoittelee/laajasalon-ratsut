// Polyline sampling shared by static rails and the non-interactive tram vehicles.
export function makeTrack(points, surface, step = 1) {
  const dense = [];
  for (let i = 1; i < points.length; i++) {
    const a=points[i-1], b=points[i], len=Math.hypot(b.x-a.x,b.n-a.n);
    if (len < 0.01) continue;
    const count=Math.ceil(len/step);
    for(let j=0;j<count;j++) dense.push({x:a.x+(b.x-a.x)*j/count,n:a.n+(b.n-a.n)*j/count});
  }
  if (points.length) dense.push({...points.at(-1)});
  let length=0;
  const samples = dense.map((p,i)=>{
    const a=dense[Math.max(0,i-1)], b=dense[Math.min(dense.length-1,i+1)];
    const d=Math.hypot(b.x-a.x,b.n-a.n)||1, dx=(b.x-a.x)/d,dn=(b.n-a.n)/d;
    if(i) length+=Math.hypot(p.x-dense[i-1].x,p.n-dense[i-1].n);
    return {...p, ...surface(p.x,p.n,dx,dn), dx,dn,s:length};
  });
  // Carry raised bridge decks onto approaches gradually rather than an abrupt vertical step.
  for(let i=1;i<samples.length;i++){
    const a=samples[i-1],b=samples[i];
    if(a.raised && a.y-0.09*(b.s-a.s)>b.y){b.y=a.y-0.09*(b.s-a.s);b.raised=true;}
  }
  for(let i=samples.length-2;i>=0;i--){
    const a=samples[i+1],b=samples[i];
    if(a.raised && a.y-0.09*(a.s-b.s)>b.y){b.y=a.y-0.09*(a.s-b.s);b.raised=true;}
  }
  return {samples,length};
}
export function sampleTrack(track, distance){
  const a=track.samples;
  if(!a.length)return null;
  const s=Math.max(0,Math.min(track.length,distance));
  let lo=0,hi=a.length-1;
  while(hi-lo>1){let m=(lo+hi)>>1;if(a[m].s<=s)lo=m;else hi=m;}
  const p=a[lo],q=a[hi],t=(s-p.s)/(q.s-p.s||1);
  const x=p.x+(q.x-p.x)*t,n=p.n+(q.n-p.n)*t,y=p.y+(q.y-p.y)*t;
  const dx=q.x-p.x,dn=q.n-p.n;
  return {x,n,y,heading:Math.atan2(dx,-dn)};
}
export function trackSurface(world,x,n,dx,dn){
  const ground=world.heightAt(x,n);
  const sea=world.isSea(x,n);
  // A centreline alone misses the actual pavement under the two rails.
  // Cover the full bed width and the neighbouring half-metre of the segment,
  // so even at a road edge/slope the strip stays on top of the drawn surface.
  let y=Math.max(ground,world.roadHeightAt(x,n));
  for (const along of [-.5,0,.5]) for (const side of [-1.25,-.65,-.5,0,.5,.65,1.25]) {
    const px=x+dx*along-dn*side, pn=n+dn*along+dx*side;
    y=Math.max(y,world.heightAt(px,pn),world.roadHeightAt(px,pn));
  }
  if(sea){
    // Use the nearest existing bridge deck (often the adjacent pedestrian/cycleway).
    for(let d=1;d<=18;d++){
      const left=world.roadHeightAt(x-dn*d,n+dx*d);
      const right=world.roadHeightAt(x+dn*d,n-dx*d);
      const deck=Math.max(left,right);
      if(Number.isFinite(deck)){y=Math.max(deck,y);break;}
    }
    // Rail-only visual support when the adjoining roadway geometry is absent.
    y=Math.max(y,2.5);
  }
  return {y:y+0.12,raised:sea || y>ground+0.4,sea};
}

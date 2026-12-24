// Take cross-sections perpendicular to the actual footprint's longest axis.
// Flat cross sections yield continuous, precisely shared render and hoof support.
export function bridgeSections(poly, ground, peak, step=4){
  if(poly.length<4)return [];
  let longest=0, a,b;
  for(const p of poly)for(const q of poly){const l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l>longest){longest=l;a=p;b=q;}}
  if(longest<10)return [];
  const ux=(b[0]-a[0])/longest,un=(b[1]-a[1])/longest,vx=-un,vn=ux;
  const local=poly.map(p=>[(p[0]-a[0])*ux+(p[1]-a[1])*un,(p[0]-a[0])*vx+(p[1]-a[1])*vn]);
  const start=Math.min(...local.map(p=>p[0])), end=Math.max(...local.map(p=>p[0]));
  const k=Math.ceil((end-start)/step), output=[];
  for(let i=0;i<=k;i++){
    const t=start+0.001+(end-start-0.002)*i/k, crosses=[];
    for(let j=0;j<local.length;j++){
      const p=local[j],q=local[(j+1)%local.length];
      if((p[0]<=t&&t<q[0])||(q[0]<=t&&t<p[0]))crosses.push(p[1]+(q[1]-p[1])*(t-p[0])/(q[0]-p[0]));
    }
    if(crosses.length<2)continue;
    const min=Math.min(...crosses),max=Math.max(...crosses);
    if(max-min<1.6)continue;
    const at=v=>[a[0]+t*ux+v*vx,a[1]+t*un+v*vn];
    const left=at(min),right=at(max),center=at((min+max)/2);
    output.push({left,right,center,s:t,y:ground(...center),width:max-min});
  }
  if(output.length<2)return [];
  // Tie bridge to existing route at both ends; a smooth arch supplies clearance.
  const first=output[0],last=output.at(-1),length=last.s-first.s;
  const base=(first.y+last.y)/2, rise=Math.max(0,peak-base);
  // x=0/1 derivatives are finite, and the deck never goes below existing road or land.
  for(const p of output){
    const t=(p.s-first.s)/length;
    p.y=Math.max(p.y,first.y+(last.y-first.y)*t+rise*Math.sin(Math.PI*t));
  }
  // Existing short bumps may not introduce abrupt steps in the deck.
  for(let i=1;i<output.length;i++)output[i].y=Math.max(output[i].y,output[i-1].y-0.11*(output[i].s-output[i-1].s));
  for(let i=output.length-2;i>=0;i--)output[i].y=Math.max(output[i].y,output[i+1].y-0.11*(output[i+1].s-output[i].s));
  return output;
}
export function bridgeTriangles(sections){
 const position=[],index=[];
 for(const p of sections)position.push(p.left[0],p.y,-p.left[1],p.right[0],p.y,-p.right[1]);
 for(let i=1;i<sections.length;i++){const j=2*(i-1);index.push(j,j+2,j+1,j+1,j+2,j+3);}
 return {position,index};
}
export function sideGuards(sections,thickness=.19){
 const quads=[];
 for(let i=1;i<sections.length;i++)for(const side of ['left','right']){
  const a=sections[i-1][side],b=sections[i][side],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1,dx=-(b[1]-a[1])/l*thickness,dn=(b[0]-a[0])/l*thickness;
  quads.push([[a[0]+dx,a[1]+dn],[b[0]+dx,b[1]+dn],[b[0]-dx,b[1]-dn],[a[0]-dx,a[1]-dn]]);
 }
 return quads;
}

// Kartta-aidat: kaupungin viivageometria, pelilliset arvioidut korkeudet.
const B = 16;
export function fenceStyle(f) {
  const material = f.material || '';
  if(f.type==='Tennisaita')return {mode:'mesh',height:2.85,jumpable:false,color:'#667767'};
  if(f.type==='Tennisverkko')return {mode:'mesh',height:.94,jumpable:false,color:'#4b5952'};
  if (f.type === 'Meluaita') return {mode:'panel',height:2.5,jumpable:false,color:'#8b8276'};
  if (f.type === 'Verkkoaita' || /verkko|kolmilanka/i.test(material)) return {mode:'mesh',height:1.55,jumpable:false,color:'#78877b'};
  if (f.type === 'Kaiteet' || /kaide|suoja|käsijohde|ajojohto|juoksueste/i.test(material)) return {mode:'rail',height:1.05,jumpable:false,color:'#8a9498'};
  if (f.type === 'Aidat' && /^(puu|teräs)$/i.test(material)) return {mode:'rail',height:0.9,jumpable:true,color:material==='Puu'?'#9b7955':'#68787e'};
  return {mode:'rail',height:1.05,jumpable:false,color:'#7c8581'};
}
export function fenceSegments(fences, allowed = () => true) {
  const out=[];
  for(const fence of fences || []) {
    const style=fenceStyle(fence);
    for(let i=1;i<fence.pts.length;i++) {
      const a=fence.pts[i-1], b=fence.pts[i];
      if(![...a,...b].every(Number.isFinite)) continue;
      const len=Math.hypot(b[0]-a[0],b[1]-a[1]);
      if(len<0.08) continue;
      const parts=Math.ceil(len/3.5);
      for(let j=0;j<parts;j++) {
        const interp=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t];
        const p=interp(j/parts),q=interp((j+1)/parts),m=interp((j+.5)/parts);
        if(allowed(p,q,m)) out.push({...style,a:p,b:q,id:fence.id});
      }
    }
  }
  return out;
}
function dist(x,n,s) {
  const [ax,an]=s.a,[bx,bn]=s.b,dx=bx-ax,dn=bn-an,l=dx*dx+dn*dn;
  const t=Math.max(0,Math.min(1,((x-ax)*dx+(n-an)*dn)/l));
  return Math.hypot(x-ax-t*dx,n-an-t*dn);
}
function side(x,n,s) { return (s.b[0]-s.a[0])*(n-s.a[1])-(s.b[1]-s.a[1])*(x-s.a[0]); }
export function makeFenceIndex(segments) {
  const bins=new Map(), key=(x,n)=>`${x}:${n}`;
  for(const s of segments) {
    for(let x=Math.floor(Math.min(s.a[0],s.b[0])/B);x<=Math.floor(Math.max(s.a[0],s.b[0])/B);x++)
      for(let n=Math.floor(Math.min(s.a[1],s.b[1])/B);n<=Math.floor(Math.max(s.a[1],s.b[1])/B);n++) {
        const k=key(x,n); if(!bins.has(k)) bins.set(k,[]);bins.get(k).push(s);
      }
  }
  return {blocked(x,n,r,{y=0,speed=0,from=null}={}) {
    const reach=r+0.12;
    for(let i=Math.floor((x-reach)/B);i<=Math.floor((x+reach)/B);i++) for(let j=Math.floor((n-reach)/B);j<=Math.floor((n+reach)/B);j++) {
      for(const s of bins.get(key(i,j))||[]) {
        const d=dist(x,n,s); if(d>=reach) continue;
        if(s.jumpable && speed>=7 && y>=s.height+0.1) continue;
        // Landing within the body-clearance radius must not trap/teleport the horse.
        // Retreat/leave on the same side only; no crossing without enough lift.
        if(from && s.jumpable && dist(from[0],from[1],s)<reach && d>dist(from[0],from[1],s)+1e-5 && side(...from,s)*side(x,n,s)>=0) continue;
        return true;
      }
    }
    return false;
  }};
}

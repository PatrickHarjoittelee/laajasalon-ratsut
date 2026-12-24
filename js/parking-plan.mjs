import { pip, area, project, WORLD } from './geo.js';
import { junctions,nearIndex } from './road-shape.mjs';
import { TRAM_ROUTES } from './tram-routes.mjs';

const key=(x,n,size=24)=>Math.floor(x/size)+':'+Math.floor(n/size);
const hash=(n,s)=>((Math.imul(n^s,0x9e3779b1)>>>0)%10007)/10007;
const valid=(p)=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite)&&p[0]>=WORLD.minX&&p[0]<=WORLD.maxX&&p[1]>=WORLD.minN&&p[1]<=WORLD.maxN;
const dot=(a,b,c,d)=>a*c+b*d;
const clamp=(v,a,b)=>Math.max(a,Math.min(v,b));
export const CAR_HALF_WIDTH=1.15,CAR_HALF_LENGTH=2.45;
export function localPoint(p,side,along) {return [p.x-p.dn*side+p.dx*along,p.n+p.dx*side+p.dn*along];}
export function parkingFootprint(p){const a=[];for(const s of [-CAR_HALF_WIDTH,0,CAR_HALF_WIDTH])for(const l of [-CAR_HALF_LENGTH,-1.2,0,1.2,CAR_HALF_LENGTH])a.push(localPoint(p,s,l));return a;}
function segmentIndex(lines,margin=14) {
  const b=new Map();
  for(const {pts,w,kind,bridge} of lines){
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],z=pts[i],dx=z[0]-a[0],dn=z[1]-a[1],l=Math.hypot(dx,dn);
      if(l<.05)continue;
      const r={a,z,dx:dx/l,dn:dn/l,l,w,kind,bridge};
      const d=margin+w/2;
      for(let x=Math.floor((Math.min(a[0],z[0])-d)/24);x<=Math.floor((Math.max(a[0],z[0])+d)/24);x++)
        for(let n=Math.floor((Math.min(a[1],z[1])-d)/24);n<=Math.floor((Math.max(a[1],z[1])+d)/24);n++){
          const k=x+':'+n;if(!b.has(k))b.set(k,[]);b.get(k).push(r);
        }
    }
  }
  return (x,n)=> (b.get(key(x,n))||[]).map(r=>{
    const d=clamp(dot(x-r.a[0],n-r.a[1],r.dx,r.dn),0,r.l);
    const px=r.a[0]+d*r.dx,pn=r.a[1]+d*r.dn;
    return {r,x:px,n:pn,d:Math.hypot(x-px,n-pn)};
  });
}
function carSpacing() {
  const bins=new Map(),cell=6;
  function nearby(x,n,r){const out=[];for(let i=Math.floor((x-r)/cell);i<=Math.floor((x+r)/cell);i++)for(let j=Math.floor((n-r)/cell);j<=Math.floor((n+r)/cell);j++)out.push(...(bins.get(i+':'+j)||[]));return out;}
  const radius=Math.hypot(CAR_HALF_LENGTH,CAR_HALF_WIDTH);
  return {nearby,add(p){const k=key(p.x,p.n,cell);if(!bins.has(k))bins.set(k,[]);bins.get(k).push(p);},
    overlap(p){
      for(const q of nearby(p.x,p.n,radius*2+.4)){
        // Oriented box separating-axis test with an extra 20 cm per car.
        const axes=[[p.dx,p.dn],[-p.dn,p.dx],[q.dx,q.dn],[-q.dn,q.dx]];
        const extent=(a,ux,un)=>Math.abs(dot(a.dx,a.dn,ux,un))*(CAR_HALF_LENGTH+.1)+Math.abs(dot(-a.dn,a.dx,ux,un))*(CAR_HALF_WIDTH+.1);
        if(axes.every(([ux,un])=>Math.abs(dot(p.x-q.x,p.n-q.n,ux,un))<extent(p,ux,un)+extent(q,ux,un)))return true;
      }
      return false;
    },
    covers(x,n,extra=0){return nearby(x,n,radius+extra).some(p=>Math.abs(dot(x-p.x,n-p.n,p.dx,p.dn))<CAR_HALF_LENGTH+extra&&Math.abs(dot(x-p.x,n-p.n,-p.dn,p.dx))<CAR_HALF_WIDTH+extra);}
  };
}
export function parkingData(raw){
  if(raw?.v!==1)return {lots:[],streets:[]};
  const okay=(v,min)=>Array.isArray(v)&&v.length===3&&Number.isSafeInteger(v[0])&&Array.isArray(v[2])&&v[2].length>=min&&v[2].every(valid);
  return {lots:(raw.lots||[]).filter(v=>okay(v,3)&&[0,1].includes(v[1])),streets:(raw.streets||[]).filter(v=>okay(v,2)&&[1,2,3].includes(v[1]))};
}
export function lotCandidates([id,surface,pts]){
  const sign=area(pts)>0?1:-1, edges=[];
  for(let i=0;i<pts.length;i++){
    const a=pts[i],b=pts[(i+1)%pts.length],dx=b[0]-a[0],dn=b[1]-a[1],l=Math.hypot(dx,dn);
    if(l>=5.1)edges.push({a,dx:dx/l,dn:dn/l,l});
  }
  edges.sort((a,b)=>b.l-a.l);
  const out=[],max=Math.min(60,Math.max(3,Math.floor(Math.abs(area(pts))/19)));
  for(const [k,e] of edges.entries()){
    const ux=-e.dn*sign,un=e.dx*sign;
    // The parking row lies inside the measured polygon; point the cars
    // inward when there's room, otherwise fit parallel along a narrow lot.
    for(const perpendicular of [true,false]){
      const inset=perpendicular?2.75:1.55,step=perpendicular?2.65:5.7,margin=perpendicular?1.45:2.55;
      const available=e.l-margin*2,count=1+Math.floor(available/step);
      for(let i=0;i<count;i++){
        const d=(e.l-(count-1)*step)/2+i*step;
        if(d<margin||d>e.l-margin)continue;
        const p={id,source:'lot',surface,x:e.a[0]+e.dx*d+ux*inset,n:e.a[1]+e.dn*d+un*inset,dx:perpendicular?ux:e.dx,dn:perpendicular?un:e.dn,seed:Math.floor(hash(id,7919*k+i*81+(perpendicular?0:1211))*10007)};
        if(parkingFootprint(p).every(q=>pip(...q,pts)))out.push(p);
      }
    }
  }
  // Prefer parking rows along the longest edge, with enough candidates for
  // a rendered sidewalk or a tree to reject individual spaces.
  return out.slice(0,max*5);
}
export function streetCandidates([id,mask,pts],roadAt,atJunction) {
  const out=[];
  for(let k=1;k<pts.length;k++){
    const a=pts[k-1],b=pts[k],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
    if(l<16)continue;
    const dx=(b[0]-a[0])/l,dn=(b[1]-a[1])/l;
    const count=Math.floor((l-12)/9)+1;
    for(let i=0;i<count;i++){
      const d=(l-(count-1)*9)/2+i*9,x=a[0]+dx*d,n=a[1]+dn*d;
      if(d<6||d>l-6||atJunction(x,n,10))continue;
      // Road geometry may have been updated since the source snapshot.
      // Match the explicit mapped street with a compatible rendered road.
      const near=roadAt(x,n).filter(q=>q.r.kind!=='path'&&!q.r.bridge&&q.d<3.1&&Math.abs(dot(q.r.dx,q.r.dn,dx,dn))>.94).sort((a,b)=>a.d-b.d)[0];
      if(!near)continue;
      for(const s of [1,-1]){
        if(!(mask&(s===1?1:2)))continue;
        // Outside the rendered moving-lane width, never on a sidewalk.
        const offset=near.r.w/2+CAR_HALF_WIDTH+.55;
        out.push({id,source:'street',surface:0,x:near.x-dn*s*offset,n:near.n+dx*s*offset,dx:-dx*s,dn:-dn*s,seed:Math.floor(hash(id,7919*k+i*81+13*s)*10007)});
      }
    }
  }
  return out;
}
export function planParking(world,data,raw,{lite=false,city=null,avoid=[]}={}){
  const spacing=carSpacing(),spots=[];
  if(data.demo||!raw)return {spots,covers:()=>false};
  const {lots,streets}=parkingData(raw);
  const roadAt=segmentIndex((data.roads||[]).filter(r=>r.w>0)),atJunction=nearIndex(junctions((data.roads||[]).filter(r=>r.kind!=='path')));
  const railAt=segmentIndex(TRAM_ROUTES.map(route=>({pts:route.latLon.map(([la,lo])=>{const p=project(la,lo);return [p.x,p.n];}),w:3.1,kind:'rail'})),8);
  const trees=nearIndex([...(data.trees||[]),...(city?.trees||[])]);
  const avoided=nearIndex(avoid.filter(p=>Number.isFinite(p?.x)&&Number.isFinite(p?.n)).map(p=>[p.x,p.n]));
  const reserve=data.reserve||[];
  const byCell=new Map(),totals={street:0,lot:0};
  const validPoint=(x,n)=>{
    if(!world.onLand(x,n)||world.inWater(x,n)||!world.walkable(x,n,.28)||Number.isFinite(world.roadHeightAt(x,n))||trees(x,n,.85)||avoided(x,n,5)||reserve.some(r=>Math.abs(x-r.cx)<r.hx+8&&Math.abs(n-r.cn)<r.hn+8))return false;
    if(roadAt(x,n).some(q=>q.d<q.r.w/2+.24)||railAt(x,n).some(q=>q.d<q.r.w/2+1.6))return false;
    return true;
  };
  function add(p){
    // Full polygon samples, plus terrain support under the four actual tyres.
    if(totals[p.source]>=(lite?600:900)||spots.length>=(lite?1200:1800)||!parkingFootprint(p).every(q=>validPoint(...q))||spacing.overlap(p))return false;
    const z=key(p.x,p.n,220),num=byCell.get(z)||0,kindKey=z+':'+p.source,kindCount=byCell.get(kindKey)||0;
    if(num>=(lite?18:26)||kindCount>=(lite?11:16))return false;
    const y=(s,l)=>world.heightAt(...localPoint(p,s,l));
    const a=y(-.8,-1.3),b=y(.8,-1.3),c=y(-.8,1.3),d=y(.8,1.3);
    const h=(a+b+c+d)/4,front=(c+d-a-b)/5.2,side=(b+d-a-c)/3.2;
    if(Math.max(a,b,c,d)-Math.min(a,b,c,d)>.53||Math.abs(a+d-b-c)>.23||Math.abs(world.heightAt(p.x,p.n)-h)>.16)return false;
    const spot={...p,y:h+.035,front,side,patch:world.hoofSurface?.(p.x,p.n)==='grass'};
    spacing.add(spot);spots.push(spot);byCell.set(z,num+1);byCell.set(kindKey,kindCount+1);totals[p.source]++;
    return true;
  }
  // Spread the first few cars across features before filling longer rows.
  // Stable deterministic feature-local randomness keeps reloads unchanged.
  const order=(a,b)=>hash(a[0],54321)-hash(b[0],54321);
  const spread=(features,candidates,cap)=>{
    const groups=features.slice().sort(order).map(f=>({list:candidates(f).filter(p=>hash(p.seed,p.id)<.70),max:cap(f),count:0,at:0}));
    // One car/feature per pass. Large lots fill out after both local and
    // remote neighborhoods have been given a chance to receive a car.
    let moved=true;
    while(moved){
      moved=false;
      for(const g of groups)if(g.count<g.max){
        while(g.at<g.list.length){const p=g.list[g.at++];if(add(p)){g.count++;moved=true;break;}}
      }
    }
  };
  spread(streets,s=>streetCandidates(s,roadAt,atJunction),()=>12);
  spread(lots,lotCandidates,lot=>Math.min(14,Math.max(1,Math.floor(Math.abs(area(lot[2]))/37))));
  return {spots,covers:(x,n,r)=>spacing.covers(x,n,r)};
}

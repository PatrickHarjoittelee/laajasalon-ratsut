// Fixed local models based on OSM footprints, Helsinki Service Map (CC BY 4.0)
// and Helsinki 2025/2026 orthophotos. See dev/sports-sites-sources.md.
// Metres in geo.js coordinates; the outer areas are mapped, markings/fixtures
// are models, not surveyed individual line or equipment positions.
import { pip } from './geo.js';
const mid = p => [p.reduce((s,q)=>s+q[0],0)/p.length,p.reduce((s,q)=>s+q[1],0)/p.length];
const unit=(dx,dn)=>{const l=Math.hypot(dx,dn);return [dx/l,dn/l];};
export const frame=(centre,axis,length,width)=>({centre,axis:unit(...axis),length,width});
export const at=(f,u,v)=>[f.centre[0]+u*f.axis[0]-v*f.axis[1],f.centre[1]+u*f.axis[1]+v*f.axis[0]];
export const rect=(f,l=f.length,w=f.width)=>[at(f,-l/2,-w/2),at(f,l/2,-w/2),at(f,l/2,w/2),at(f,-l/2,w/2)];
export function local(f,x,n){const dx=x-f.centre[0],dn=n-f.centre[1];return [dx*f.axis[0]+dn*f.axis[1],-dx*f.axis[1]+dn*f.axis[0]];}
const court=(id,name,poly,axis,surface,centre=mid(poly),length=34,width=16)=>({id,name,poly,surface,...frame(centre,axis,length,width)});
const north=[[-1135.9,-585.4],[-1119.7,-576.5],[-1101.9,-608.5],[-1118.1,-617.4]];
const south=[[-1117.3,-680.1],[-1100.7,-676.6],[-1098.7,-676.2],[-1091.2,-711.9],[-1109.8,-715.8]];
const city=[[155.4,705.7],[147,740.6],[208.5,755.3],[217.1,720.4]];
const cityFrame=frame(mid(city),[-8.4,34.9],34,63.4);
const clay7=[[334.4,567.1],[318.4,564.3],[325.7,528],[342.6,531.3],[342.1,532.8]];
const clay8=[[334.3,567.7],[351.7,571.6],[359.5,536.6],[342.1,532.8],[334.4,567.1]];
const clay9=[[370.1,575.8],[387.3,579.5],[379.8,614.4],[362.5,610.7]];
// T10 is only the western tennis court of the shared tennis+padel footprint,
// as distinguished by the 2025/2026 air photos.
const hard=[[285.7,518.6],[304.3,523.1],[309.3,491.2],[291.7,486.6]];
export const TENNIS_COURTS=[
 court('stansvik-1','Stansvikin tenniskenttä 1',north,[17.8,-32],'weathered',mid(north),34,16),
 court('stansvik-2','Stansvikin tenniskenttä 2',south,[7.5,-35.7],'asphalt',[-1104.3,-696],34,17),
 ...Array.from({length:4},(_,i)=>{
   const c=at(cityFrame,0,(i-1.5)*15.85);
   const f=frame(c,cityFrame.axis,34,15.85);
   return court('city-'+(i+1),'Kaupungin tenniskenttä '+(i+1),rect(f),f.axis,'turf',c,34,15.85);
 }),
 court('T7','Tennishallin massakenttä T7',clay7,[7.3,-36.3],'clay',[330,547],34,15),
 court('T8','Tennishallin massakenttä T8',clay8,[7.8,-35],'clay',[346.9,552.4],34,16),
 court('T9','Tennishallin massakenttä T9',clay9,[-7.5,34.9],'clay',mid(clay9),34,16),
 court('T10','Tennishallin kova kenttä T10',hard,[5.8,-31.9],'hard',[297.8,504.8],30.2,15.4),
];
export const PADEL_COURTS=[
 {id:'padel-1',...frame([317.6,510.7],[19.3,4.9],20,10)},
 {id:'padel-2',...frame([320.95,497.03],[19,4.6],20,10)}
];
export const TENNIS_AREAS=[{poly:north,surface:'weathered'},{poly:south,surface:'asphalt'},{poly:city,surface:'turf'},{poly:clay7,surface:'clay'},{poly:clay8,surface:'clay'},{poly:clay9,surface:'clay'},{poly:hard,surface:'hard'},...PADEL_COURTS.map(f=>({poly:rect(f),surface:'padel'}))];
const soccer=(id,name,centre,axis,length,width,surface,mark=true)=>({id,name,surface,mark,...frame(centre,axis,length,width)});
const turf=[[172.9,692.3],[237.4,708],[246.3,710],[272.3,602.3],[198.9,584.8],[191.8,614.1],[185.3,642.3],[178.9,667.6],[177.7,672.6]];
const grass=[[256.3,720.5],[362.5,745.4],[379.1,700],[368.6,633.5],[356.9,627.8],[283.2,609.6]];
export const FOOTBALL_AREAS=[{poly:turf,surface:'artificial'},{poly:grass,surface:'grass'}];
export const FOOTBALL_FIELDS=[
 soccer('hertta','Hertta-Areena – tekonurmi',[221.7,648.8],[21.5,-95.9],98,67,'artificial'),
 soccer('grass-1','Nurmikenttä 1',[306,675.3],[21.6,-97.2],99,63,'grass'),
 // City lists two natural grass facilities on the shared field polygon.
 // The 2025 photo shows the main lines only; retain the eastern training
 // area as grass and a small set of game goals, not a second full-size pitch.
 soccer('grass-2','Nurmikenttä 2',[356.5,689],[.02,1],39,18,'grass',false),
 soccer('grass-3','Yleisurheilukentän nurmikenttä',[494.5,748.6],[.81,.59],42,21,'grass',false),
];
// 2025 photo: reddish straight begins at (454.3,740.8), other end (514.6,783.5).
// The 250 m track layout uses a capsule approx. 74 m straight and r≈16.3 m.
export const TRACK={...frame([493.8,748.9],[60.3,42.7],73.9,32.6),radius:16.3,trackWidth:3.2};
export function trackLoop(radius){
 const a=[];for(let i=0;i<=24;i++){let t=-Math.PI/2+i*Math.PI/24;a.push(at(TRACK,TRACK.length/2+radius*Math.cos(t),radius*Math.sin(t)));}
 for(let i=0;i<=24;i++){let t=Math.PI/2+i*Math.PI/24;a.push(at(TRACK,-TRACK.length/2+radius*Math.cos(t),radius*Math.sin(t)));}
 return a;
}
export const TRACK_OUTER=trackLoop(TRACK.radius+TRACK.trackWidth/2),TRACK_INNER=trackLoop(TRACK.radius-TRACK.trackWidth/2);
export const GYM=frame([382,784.4],[1,.25],12,10);
export const GYM_POLY=rect(GYM);
export const TENNIS_COLORS={weathered:'#80756c',asphalt:'#575b5b',turf:'#7d9d70',clay:'#bd704d',hard:'#56856f',padel:'#3c8cb7'};
export const FOOTBALL_COLORS={artificial:'#437a42',grass:'#729b55'};
const areas=[...TENNIS_AREAS.map(a=>a.poly),...FOOTBALL_AREAS.map(a=>a.poly),TRACK_OUTER,GYM_POLY].map(poly=>({poly,
 minX:Math.min(...poly.map(p=>p[0])),maxX:Math.max(...poly.map(p=>p[0])),minN:Math.min(...poly.map(p=>p[1])),maxN:Math.max(...poly.map(p=>p[1]))}));
export function sportsAreaAt(x,n){return areas.some(a=>x>=a.minX&&x<=a.maxX&&n>=a.minN&&n<=a.maxN&&pip(x,n,a.poly));}
export function sportsSurfaceAt(x,n){
 if(!sportsAreaAt(x,n))return null;
 for(const a of TENNIS_AREAS)if(pip(x,n,a.poly))return a.surface==='clay'?'dirt':a.surface==='turf'?'grass':'asphalt';
 if(pip(x,n,GYM_POLY)||pip(x,n,TRACK_OUTER)&&!pip(x,n,TRACK_INNER))return 'dirt';
 if(FOOTBALL_AREAS.some(a=>pip(x,n,a.poly))||pip(x,n,TRACK_INNER))return 'grass';
 return null;
}
export function paintSports(poly){
 for(const a of TENNIS_AREAS)poly(a.poly,a.surface==='padel'?'#6d9d97':TENNIS_COLORS[a.surface]);
 for(const a of FOOTBALL_AREAS)poly(a.poly,FOOTBALL_COLORS[a.surface]);
 poly(TRACK_OUTER,'#b67a5f');poly(TRACK_INNER,FOOTBALL_COLORS.grass);poly(GYM_POLY,'#c7bdac');
}
export const SPORTS_HALL_IDS=[24589530,24589531,1555838274,1317325604];
export function sportsHallStyle(b,style){
 if(!SPORTS_HALL_IDS.includes(Number(b.id)))return style;
 const id=Number(b.id),annex=id===1555838274,link=id===1317325604;
 // Dark main roofs, bright newer hall and low connection observed in photos.
 return {...style,type:'halli',wall:'pelti',color:annex?'#e1e2db':'#858b86',roofColor:annex?'#eeeae1':'#4b5255',
   roof:link?'flat':'gabled',slope:annex?.12:.16,floors:1,h:link?3.2:Math.max(style.h,annex?9.1:8.5),sports:true};
}
// Perimeter gate openings facing the accessible side, and central nets.
export function sportsFences(){
 const out=[];
 for(const a of TENNIS_AREAS){
  const poly=a.poly;
  for(let i=0;i<poly.length;i++){
   const p=poly[i],q=poly[(i+1)%poly.length],d=Math.hypot(q[0]-p[0],q[1]-p[1]);
   if(d<.6)continue;
   if(i===0&&d>5){
    const t=.5-1/d,u=.5+1/d,inter=f=>[p[0]+(q[0]-p[0])*f,p[1]+(q[1]-p[1])*f];
    out.push({type:'Tennisaita',pts:[p,inter(t)]},{type:'Tennisaita',pts:[inter(u),q]});
   }else out.push({type:'Tennisaita',pts:[p,q]});
  }
 }
 for(const c of PADEL_COURTS)out.push({type:'Tennisverkko',pts:[at(c,0,-5),at(c,0,5)]});
 for(const c of TENNIS_COURTS)out.push({type:'Tennisverkko',pts:[at(c,0,-6.15),at(c,0,6.15)]});
 return out.map((f,i)=>({...f,id:'sports-'+i}));
}

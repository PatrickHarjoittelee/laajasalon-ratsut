// Reusable public school level. The map supplies the real building footprint;
// the internal classrooms, desks and horse hitch are fictional game fixtures.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { area,pip } from './geo.js';
import { SCHOOL_SITES } from './school-sites.mjs';
const add=(p,v,t)=>[p[0]+v[0]*t,p[1]+v[1]*t],mid=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const xy=p=>({x:p[0],n:p[1]}),dist=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n);
const ed=(p,a,b)=>{const dx=b[0]-a[0],dn=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dn)/(dx*dx+dn*dn||1))),point=[a[0]+dx*t,a[1]+dn*t];return {t,point,d:Math.hypot(p[0]-point[0],p[1]-point[1])};};
const ring=p=>{const out=p.map(v=>v.slice());if(out.length>2&&Math.hypot(out[0][0]-out.at(-1)[0],out[0][1]-out.at(-1)[1])<.15)out.pop();if(area(out)<0)out.reverse();return out;};
const rect=(p,w,d,a=0)=>[[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(([x,n])=>[p[0]+x*Math.cos(a)-n*Math.sin(a),p[1]+x*Math.sin(a)+n*Math.cos(a)]);
function classroom(plan){
 const {door,outline,contains}=plan,inside=p=>contains(...p)&&outline.every((q,i)=>ed(p,q,outline[(i+1)%outline.length]).d>.65)&&!plan.obstacles.some(poly=>pip(...p,poly)||poly.some((q,i)=>ed(p,q,poly[(i+1)%poly.length]).d<.62));
 const xs=outline.map(p=>p[0]),ns=outline.map(p=>p[1]),centres=[];
 const primary=Math.atan2(door.tangent[1],door.tangent[0]),angles=[primary,primary+Math.PI/2,primary-Math.PI/2,primary+Math.PI];
 for(let x=Math.min(...xs)+2;x<Math.max(...xs)-2;x+=1.75)for(let n=Math.min(...ns)+2;n<Math.max(...ns)-2;n+=1.75)if(contains(x,n))centres.push([x,n]);
 centres.sort((a,b)=>Math.hypot(a[0]-door.point[0],a[1]-door.point[1])-Math.hypot(b[0]-door.point[0],b[1]-door.point[1]));
 for(const [w,l,cols,rows] of [[11,11,4,3],[9.4,10,3,3],[7.2,8.5,2,2]]){
  for(const p of centres)for(const angle of angles){
   const at=(x,n)=>[p[0]+x*Math.cos(angle)-n*Math.sin(angle),p[1]+x*Math.sin(angle)+n*Math.cos(angle)];
   // Leave a 2m access lobby behind the classroom door.
   let ok=true;for(let x=-w/2;x<=w/2+.1&&ok;x+=Math.min(w/4,1.3))for(let n=-l/2-1.6;n<=l/2+.1;n+=1.25)if(!inside(at(x,n))){ok=false;break;}
   if(!ok||!rect(p,w,l,angle).every(inside)||!inside(at(0,-l/2-1.5)))continue;
   const outside=at(0,-l/2-1),entry=add(door.point,door.out,-1.2),len=Math.hypot(entry[0]-outside[0],entry[1]-outside[1]);
   let path=true;for(let t=0;t<=1;t+=Math.min(.5,.4/Math.max(1,len))){const q=[entry[0]+(outside[0]-entry[0])*t,entry[1]+(outside[1]-entry[1])*t],dx=q[0]-p[0],dn=q[1]-p[1],u=dx*Math.cos(angle)+dn*Math.sin(angle),v=-dx*Math.sin(angle)+dn*Math.cos(angle);if(!inside(q)||(Math.abs(u)<w/2+.4&&Math.abs(v)<l/2+.4)){path=false;break;}}
   if(path)return {center:p,angle,w,l,cols,rows,at,door:at(0,-l/2)};
  }
 }
 return null;
}
export function schoolPlan(data,config){
 const b=data.buildings.find(b=>Number(b.id)===Number(config.buildingId));
 if(!b||b.pts?.length<3)return null;
 const outline=ring(config.outline||b.pts),xs=outline.map(p=>p[0]),ns=outline.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),n0=Math.min(...ns),n1=Math.max(...ns);
 const nearby=(x,n,r=0)=>x>=x0-r&&x<=x1+r&&n>=n0-r&&n<=n1+r;
 const contains=(x,n)=>nearby(x,n)&&pip(x,n,outline);
 const horseBlocked=(x,n,r)=>nearby(x,n,r)&&(contains(x,n)||outline.some((p,i)=>ed([x,n],p,outline[(i+1)%outline.length]).d<r));
 const related=data.buildings.filter(other=>other!==b&&other.pts?.length>=3&&other.pts.some(p=>nearby(...p,12)));
 const owned=new Set([Number(b.id),...related.filter(other=>other.pts.every(p=>contains(...p)||outline.some((q,i)=>ed(p,q,outline[(i+1)%outline.length]).d<.20))).map(other=>Number(other.id))]);
 const obstacles=related.filter(other=>!owned.has(Number(other.id))&&!(other.mh>3)).map(other=>other.pts);
 const clear=p=>!obstacles.some(poly=>pip(...p,poly)||poly.some((q,i)=>ed(p,q,poly[(i+1)%poly.length]).d<.55));
 const candidates=outline.map((p,i)=>{
  const q=outline[(i+1)%outline.length],len=Math.hypot(q[0]-p[0],q[1]-p[1]);
  if(len<2.8)return null;
  const nearest=config.entry?ed(config.entry,p,q):{t:.5,d:Math.hypot((p[0]+q[0])/2-config.x,(p[1]+q[1])/2-config.n)};
  const t=Math.max(1.35/len,Math.min(1-1.35/len,nearest.t)),point=[p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t],tangent=[(q[0]-p[0])/len,(q[1]-p[1])/len],out=[tangent[1],-tangent[0]];
  const half=Math.min(1.55,t*len-.18,(1-t)*len-.18);
  for(let d=-1;d<=4;d+=.5)if(!clear(add(point,out,d)))return null;
  return {i,point,tangent,out,half,d:nearest.d};
 }).filter(Boolean).sort((a,b)=>a.d-b.d);
 for(const door of candidates){
  const plan={...config,b,outline,contains,horseBlocked,owns:other=>owned.has(Number(other.id)),obstacles,door,height:config.height||b.h||7};
  plan.layout=classroom(plan);
  if(plan.layout)return plan;
 }
 return null;
}
export function schoolPlans(data){
 if(data.demo){
  const p=data.landmarks?.find(p=>p.cat==='school');if(!p)return [];
  // Demo maps are procedural. Choose an existing reasonably sized footprint,
  // never place a classroom inside a different mapped real-world property.
  return data.buildings.map(b=>{const c=b.pts.reduce((a,q)=>[a[0]+q[0]/b.pts.length,a[1]+q[1]/b.pts.length],[0,0]);return {b,c,d:Math.hypot(c[0]-p.x,c[1]-p.n),a:Math.abs(area(b.pts))};}).filter(v=>v.a>100&&v.d<180).sort((a,b)=>a.d-b.d).map(v=>schoolPlan(data,{id:'demo-school',name:p.name,buildingId:v.b.id,x:p.x,n:p.n})).filter(Boolean).slice(0,1);
 }
 return SCHOOL_SITES.map(config=>schoolPlan(data,config)).filter(Boolean);
}
export function schoolInteraction(school,player,foot){
 if(!school)return null;
 if(school.contains(player.x,player.n)){
  if(!foot)return {type:'guide',label:'Kouluun vain jalan'};
  if(foot.seat)return {type:'stand',label:'Nouse pulpetista'};
  const desk=school.desks.map(d=>({d,distance:dist(player,d.spot)})).sort((a,b)=>a.distance-b.distance)[0];
  return desk&&desk.distance<1.6?{type:'desk',desk:desk.d,spot:desk.d.spot,label:'Istu pulpettiin '+desk.d.id}: {type:'guide',label:'Kulje luokkaan ja valitse pulpetti'};
 }
 if(school.hitchValid&&dist(player,school.hitch)<4.8){
  if(!foot)return {type:'guide',label:'Nouse satulasta ja kiinnitä hevonen'};
  if(foot.tiedSchool===school.id)return {type:'untie',label:'Irrota hevonen'};
  if(foot.tiedSchool||foot.tiedMall)return {type:'guide',label:'Hevonen on kiinnitetty muualle'};
  if(dist(foot,school.hitch)<4.2&&dist(foot,player)<4.5)return {type:'tie',label:'Kiinnitä hevonen'};
  return {type:'guide',label:'Taluta hevonen kiinnityspaikalle'};
 }
 if(dist(player,school.entry)<12)return {type:'guide',label:foot?.leading||!foot?'Kiinnitä hevonen ulkona':'Kulje ovesta luokkaan'};
 return null;
}
function collector(){
 const gs=[];return {add(g,color){const n=g.index?g.toNonIndexed():g.clone();g.dispose();n.deleteAttribute('uv');const c=new THREE.Color(color),cols=new Float32Array(n.attributes.position.count*3);for(let i=0;i<cols.length;i+=3){cols[i]=c.r;cols[i+1]=c.g;cols[i+2]=c.b;}n.setAttribute('color',new THREE.BufferAttribute(cols,3));gs.push(n);},mesh(mat,name){if(!gs.length)return null;const m=new THREE.Mesh(mergeGeometries(gs,false),mat);m.name=name;gs.forEach(g=>g.dispose());return m;}};
}
const floorGeo=(poly,y)=>{const g=new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x,n])=>new THREE.Vector2(x,n))));g.rotateX(-Math.PI/2);g.translate(0,y,0);return g;};
function sign(root,text,p,y,w,h,heading,color='#315967'){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=96;const c=canvas.getContext('2d');c.fillStyle=color;c.fillRect(0,0,512,96);c.fillStyle='#fff';c.font='bold 44px system-ui';c.textAlign='center';c.textBaseline='middle';c.fillText(text,256,48,480);
 const t=new THREE.CanvasTexture(canvas);t.colorSpace=THREE.SRGBColorSpace;const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide}));m.name=text;m.position.set(p[0],y,-p[1]);m.rotation.y=heading;root.add(m);return m;
}
export function buildSchool(scene,world,plan,{block,foundationHigh=-Infinity,foundationEdges=null}){
 if(!plan)return null;
 const {door,outline,contains,layout}=plan,root=new THREE.Group(),interior=new THREE.Group();root.name=plan.name;root.add(interior);scene.add(root);
 const support=(x,n)=>Math.max(world.heightAt(x,n)+.05,world.roadHeightAt(x,n)+.02);
 const xs=outline.map(p=>p[0]),ns=outline.map(p=>p[1]);let floor=Math.max(foundationHigh+.05,...outline.map(p=>support(...p)));
 for(let x=Math.min(...xs);x<=Math.max(...xs);x+=1.3)for(let n=Math.min(...ns);n<=Math.max(...ns);n+=1.3)if(contains(x,n))floor=Math.max(floor,support(x,n));
 floor+=.14;
 const h=Math.max(3.65,Number(plan.height)||7),opaque=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide}),glass=new THREE.MeshPhongMaterial({vertexColors:true,transparent:true,opacity:.43,depthWrite:false,side:THREE.DoubleSide,shininess:80});
 const insideMat=new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,emissive:'#45423e'}),brightMat=new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
 const floorMesh=new THREE.Mesh(floorGeo(outline,floor),new THREE.MeshLambertMaterial({color:'#ddd6c9',side:THREE.DoubleSide,emissive:'#4b4842'}));root.add(floorMesh);
 const roof=new THREE.Mesh(floorGeo(outline,floor+h),new THREE.MeshLambertMaterial({color:'#59636d',side:THREE.DoubleSide}));roof.name=plan.name+' katto';roof.castShadow=true;root.add(roof);
 const box=(c,p,w,yh,l,y,col,a=0,solid=false)=>{const g=new THREE.BoxGeometry(w,yh,l);g.rotateY(a);g.translate(p[0],y,-p[1]);c.add(g,col);if(solid)block(rect(p,w,l,a));};
 const segment=(c,p,q,y0,y1,d,col,solid=false)=>{const l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l<.025||y1<=y0)return;box(c,mid(p,q),l,y1-y0,d,(y0+y1)/2,col,Math.atan2(q[1]-p[1],q[0]-p[0]),solid);};
 const walls=Array.from({length:4},()=>({group:new THREE.Group(),solid:collector(),glass:collector(),edges:[]}));walls.forEach(w=>root.add(w.group));
 const dir=v=>Math.abs(v[0])>Math.abs(v[1])?(v[0]>0?0:1):(v[1]>0?2:3);
 for(let i=0;i<outline.length;i++){
  const p=outline[i],q=outline[(i+1)%outline.length],len=Math.hypot(q[0]-p[0],q[1]-p[1]);if(len<.05)continue;
  const t=[(q[0]-p[0])/len,(q[1]-p[1])/len],o=[t[1],-t[0]],wall=walls[dir(o)],at=l=>add(p,t,l);wall.edges.push([p,q]);
  const start=i===door.i?ed(door.point,p,q).t*len-door.half:null,end=start===null?null:start+door.half*2;
  const glaze=(a,b)=>{
   if(b-a<.025)return;let bottom=Math.min(world.heightAt(...at(a)),world.heightAt(...at(b)))-.25;
   for(let k=a;k<b;k+=1.1)bottom=Math.min(bottom,world.heightAt(...at(k))-.25);
   if(foundationEdges?.[i])bottom=Math.min(bottom,...foundationEdges[i].map(v=>v.bottom));
   segment(wall.solid,at(a),at(b),bottom,floor+.85,.30,'#b4aea0',true);
   const count=Math.max(1,Math.ceil((b-a)/3.2));
   for(let k=0;k<count;k++){
    const u=a+(b-a)*k/count,v=a+(b-a)*(k+1)/count;
    segment(wall.solid,at(u),at(Math.min(v,u+.31)),floor+.85,floor+2.55,.28,'#b4aea0');
    segment(wall.glass,at(Math.min(v,u+.31)),at(v),floor+.94,floor+2.50,.075,'#9cc7d8');
    segment(wall.solid,at(u),at(v),floor+.85,floor+.94,.24,'#526a74');
    segment(wall.solid,at(u),at(v),floor+2.5,floor+2.60,.24,'#526a74');
   }
   segment(wall.solid,at(a),at(b),floor+2.55,floor+h,.28,'#c7c0ad');
   // Repeat original upper-storey facade rhythm without creating inaccessible floors.
   for(let y=4.1;y+1.55<h;y+=3.1)for(let k=0;k<count;k++){
    const u=a+(b-a)*(k+.13)/count,v=a+(b-a)*(k+.86)/count,aa=add(at(u),o,.15),bb=add(at(v),o,.15);
    segment(wall.solid,aa,bb,floor+y,floor+y+1.45,.045,'#7c9ca9');
   }
  };
  if(start!==null){
   glaze(0,start);glaze(end,len);segment(wall.solid,at(start),at(end),floor+2.8,floor+h,.3,'#c7c0ad');
   for(const a of [start+.11,end-.11])segment(wall.solid,at(a-.07),at(a+.07),floor,floor+2.8,.22,'#446472');
   const title=add(door.point,o,.2);sign(wall.group,plan.name.toUpperCase(),title,floor+3.15,door.half*2-.18,.41,Math.atan2(o[0],-o[1]));
   box(wall.solid,add(door.point,o,.8),door.half*2+.6,.18,1.8,floor+2.94,'#506c79',Math.atan2(t[1],t[0]));
  }else glaze(0,len);
 }
 for(const w of walls)for(const m of [w.solid.mesh(opaque,'Koulun julkisivu'),w.glass.mesh(glass,'Koulun ikkunat')])if(m){m.castShadow=m.material===opaque;w.group.add(m);}
 // A ramp interpolates the actual ground level and the single playable floor.
 const rampHalf=door.half-.12,point=(side,d)=>add(add(door.point,door.tangent,side),door.out,d);
 let rampLen=3;for(;rampLen<8;rampLen+=.5){if(Math.max(...[-rampHalf,0,rampHalf].map(s=>floor-support(...point(s,rampLen))))/rampLen<=.62)break;}
 const rampY=(s,d)=>floor+(Math.min(floor,support(...point(s,rampLen))+.04)-floor)*d/rampLen;
 const positions=[];for(let j=0;j<rampLen/.5;j++){const v=[[-rampHalf,j*.5],[rampHalf,j*.5],[-rampHalf,(j+1)*.5],[rampHalf,(j+1)*.5]].map(([s,d])=>{const p=point(s,d);return [p[0],rampY(s,d),-p[1]];});positions.push(...v[0],...v[2],...v[1],...v[1],...v[2],...v[3]);}
 const ramp=new THREE.BufferGeometry();ramp.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));ramp.computeVertexNormals();root.add(new THREE.Mesh(ramp,new THREE.MeshLambertMaterial({color:'#b8b2a7',side:THREE.DoubleSide})));
 world.addFloor((x,n)=>{if(contains(x,n))return floor+.018;const dx=x-door.point[0],dn=n-door.point[1],s=dx*door.tangent[0]+dn*door.tangent[1],d=dx*door.out[0]+dn*door.out[1];return Math.abs(s)<=rampHalf&&d>=0&&d<=rampLen?rampY(s,d)+.018:-Infinity;});
 const entry=xy(point(0,rampLen+.6)),fixtures=collector(),trim=collector(),lights=collector();
 let hitch=null,bar=null;
 for(const along of [6,-6,8,-8,10,-10,12,-12,16,-16,20,-20,26,-26,32,-32])for(const out of [2.8,3.8,5,6.5,8,10]){
  if(hitch)break;const p=point(along,out),b=add(p,door.out,-1.45);
  if(contains(...p)||contains(...b)||!world.onLand(...p)||!world.walkable(...p,1.1)||!world.rideable(...p,1.05)||!world.walkable(...b,.35)||(['asphalt','gravel'].includes(world.hoofSurface(...p))&&Number.isFinite(world.roadHeightAt(...p))))continue;
  hitch=xy(p);bar=xy(b);
 }
 const hitchValid=!!hitch;
 if(!hitch){hitch=entry;bar=entry;console.warn('No walkable school hitch: '+plan.name);}
 const hy=support(bar.x,bar.n),heading=Math.atan2(door.out[0],-door.out[1]),outside=collector();
 for(const x of [-1,1])box(outside,add([bar.x,bar.n],door.tangent,x*1.35),.16,1.28,.16,hy+.64,'#79543d',heading);
 box(outside,[bar.x,bar.n],2.9,.13,.15,hy+1.15,'#926745',heading);root.add(outside.mesh(opaque,'Hevosen kiinnityspaikka'));
 sign(root,'🐴 HEVOSEN KIINNITYS',[bar.x,bar.n],hy+1.85,3.8,.58,heading);
 const hitchRing=new THREE.Vector3(bar.x,hy+1.15,-bar.n),rope=new THREE.Mesh(new THREE.CylinderGeometry(.025,.025,1,6),new THREE.MeshLambertMaterial({color:'#9c3e31'}));rope.visible=false;root.add(rope);const up=new THREE.Vector3(0,1,0),dv=new THREE.Vector3();
 // Classroom is independent of the irregular exterior shell. Wide central
 // aisle and individual walkable chair spots; tables and wall sides collide.
 const {at,angle,w,l,cols,rows}=layout,desks=[];
 const f=(c,x,n,W,H,L,y,col,solid=false)=>box(c,at(x,n),W,H,L,floor+y,col,angle,solid);
 fixtures.add(floorGeo(rect(layout.center,w,l,angle),floor+.03),'#c5cabb');
 const roomSides=Array.from({length:4},()=>({solid:collector(),glass:collector(),group:new THREE.Group()}));roomSides.forEach(r=>interior.add(r.group));
 for(const side of [-1,1]){
  const roomWalls=roomSides[side<0?0:1].solid,roomGlass=roomSides[side<0?0:1].glass;
  f(roomWalls,side*w/2,0,.18,1.40,l,.70,'#e7e5dc',true);
  f(roomWalls,side*w/2,0,.18,.55,l,2.575,'#e7e5dc');
  for(const z of [-1,1])f(roomWalls,side*w/2,z*l*.39,.18,.90,l*.22,1.85,'#e7e5dc');
  f(roomGlass,side*w/2,0,.045,.90,l*.56,1.85,'#abcad8');
 }
 f(roomSides[2].solid,0,l/2,w,2.85,.18,1.425,'#e7e5dc',true);
 for(const side of [-1,1])f(roomSides[3].solid,side*(w/2+1.25)/2,-l/2,(w-2.5)/2,2.85,.18,1.425,'#e7e5dc',true);
 f(roomSides[3].solid,0,-l/2,2.5,.23,.22,2.72,'#577980');
 sign(roomSides[3].group,'LUOKKAHUONE',at(0,-l/2-.14),floor+2.72,2.3,.27,angle);
 // Writable boards, clock, teacher desk and individually numbered desks.
 f(trim,0,l/2-.16,w*.68,1.3,.12,1.75,'#41675d');
 f(fixtures,0,l/2-.26,w*.68,.075,.22,1.08,'#d7c6a9');
 for(let i=0;i<5;i++)f(fixtures,-w*.23+i*w*.115,l/2-.24,.10,.018,.02,1.45+i%2*.25,'#f1f0cf');
 f(fixtures,-w*.29,l/2-1.25,1.5,.76,.76,.38,'#b29a7c',true);
 f(trim,-w*.29,l/2-1.25,1.58,.08,.82,.77,'#886d51');
 const deskW=.83,deskD=.58;
 for(let row=0;row<rows;row++)for(let col=0;col<cols;col++){
  const x=(col-(cols-1)/2)*(cols===4?2.16:cols===3?2.2:2.5),n=-l/2+2.0+row*2.15;
  f(fixtures,x,n,deskW,.07,deskD,.72,'#d8bd90',true);
  for(const a of [-1,1])for(const b of [-1,1])f(trim,x+a*.34,n+b*.23,.06,.69,.06,.345,'#5d757b');
  f(fixtures,x,n+.02,.65,.14,.53,.58,'#b29575');
  f(fixtures,x-.16,n+.03,.22,.025,.28,.775,'#587a9c');f(fixtures,x+.12,n-.03,.21,.022,.16,.773,'#e5e3d3');
  f(trim,x+.23,n+.08,.028,.022,.25,.787,'#c18d3f');
  const cn=n-.78;
  f(fixtures,x,cn,.42,.065,.43,.455,'#7796a1');
  f(fixtures,x,cn-.20,.42,.34,.06,.67,'#7796a1');
  for(const a of [-1,1])for(const b of [-1,1])f(trim,x+a*.16,cn+b*.16,.045,.43,.045,.215,'#5d757b');
  const seat=xy(at(x,cn)),table=xy(at(x,n)),spot={...seat,h:angle+Math.PI,y:.49};
  desks.push({id:desks.length+1,x:seat.x,n:seat.n,h:spot.h,seat:spot,spot,table});
 }
 // Display teaching aids and storage along the front wall; route stays clear.
 for(const side of [-1,1])f(fixtures,side*(w/2-.43),l/2-.95,.72,1.42,1.5,.71,'#a2ad9b',true);
 for(const n of [-l/2+1,0,l/2-1]){
  f(trim,0,n,w-.7,.12,.43,3.06,'#7f9093');f(lights,0,n,w-.95,.055,.34,2.98,'#fff5d8');
 }
 for(const [c,mat,name] of [[fixtures,insideMat,'Pulpetit ja kalusteet'],[trim,insideMat,'Luokan tukirakenteet'],[lights,brightMat,'Luokan valaisimet']]){const m=c.mesh(mat,name);if(m)interior.add(m);}
 for(const r of roomSides)for(const m of [r.solid.mesh(insideMat,'Luokan seinä'),r.glass.mesh(glass,'Luokan ikkuna')])if(m)r.group.add(m);
 // Opening to the classroom is signed from the actual mapped exterior entrance.
 const aim=layout.door,start=add(door.point,door.out,-1.55),hd=Math.atan2(start[0]-aim[0],aim[1]-start[1]);
 sign(interior,'↑ LUOKKAHUONE',start,floor+2.73,2.55,.43,hd);
 const lamp=new THREE.PointLight('#fff1dc',22,12,2);lamp.visible=false;lamp.position.set(layout.center[0],floor+3.08,-layout.center[1]);root.add(lamp);
 return {id:plan.id,name:plan.name,matches(l){if(l.cat!=='school')return false;if(contains(l.x,l.n))return true;const n=(l.name||'').toLocaleLowerCase('fi');return [plan.name,...(plan.landmarkNames||[])].some(v=>v.toLocaleLowerCase('fi')===n||v.toLocaleLowerCase('fi').startsWith(n+' –'))&&Math.hypot(l.x-plan.x,l.n-plan.n)<180;},root,entry,hitch:{...hitch,h:Math.atan2(bar.x-hitch.x,-(bar.n-hitch.n))},hitchValid,bar,floor,rampLen,contains,desks,plan,
  update(dt,p,eye=p,ring=null){
   const points=Array.from({length:13},(_,i)=>({x:p.x+(eye.x-p.x)*i/12,n:p.n+(eye.n-p.n)*i/12}));const hidden=points.some(v=>contains(v.x,v.n));roof.visible=!hidden;
   lamp.visible=contains(p.x,p.n);interior.visible=hidden||Math.hypot(p.x-layout.center[0],p.n-layout.center[1])<95;
   for(const w of walls)w.group.visible=!(hidden&&contains(p.x,p.n)&&!contains(eye.x,eye.n)&&w.edges.some(([a,b])=>points.some(v=>ed([v.x,v.n],a,b).d<1.15)));
   const local=v=>{const x=v.x-layout.center[0],n=v.n-layout.center[1];return [x*Math.cos(angle)+n*Math.sin(angle),-x*Math.sin(angle)+n*Math.cos(angle)];};
   const [px,pn]=local(p),[ex,en]=local(eye),insideRoom=Math.abs(px)<w/2&&Math.abs(pn)<l/2;
   roomSides.forEach((s,i)=>s.group.visible=!(insideRoom&&[ex<-w/2,ex>w/2,en>l/2,en<-l/2][i]));
   rope.visible=!!ring;
   if(ring){dv.subVectors(ring,hitchRing);rope.position.copy(hitchRing).addScaledVector(dv,.5);rope.scale.y=Math.max(.02,dv.length());rope.quaternion.setFromUnitVectors(up,dv.normalize());}
  }};
}

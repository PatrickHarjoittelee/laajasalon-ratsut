import * as THREE from 'three';
import { TENNIS_COURTS, PADEL_COURTS, TENNIS_COLORS, FOOTBALL_FIELDS, FOOTBALL_COLORS, TRACK, TRACK_OUTER, TRACK_INNER, GYM, at } from './sports-sites.mjs';

// Static, metre-scale geometry. Marks are thin terrain-following ribbons,
// not textures, so they stay visible at ground level and at phone resolution.
export function buildSports(scene,heightAt,onLand,colliders){
 const group=new THREE.Group();group.name='Stansvikin ja Laajasalon urheilupaikat';scene.add(group);
 const batches=new Map(),wire=[],boxes=[];
 const V=(p,h=0)=>[p[0],heightAt(...p)+h,-p[1]];
 const tri=(color,a,b,c)=>{
  if(![a,b,c].every(p=>Number.isFinite(p[1])))return;
  if(!batches.has(color))batches.set(color,[]);batches.get(color).push(...a,...b,...c);
 };
 const quad=(color,a,b,c,d)=>{tri(color,a,b,c);tri(color,a,c,d);};
 const patch=(f,color,u0,u1,v0,v1,offset=.055)=>{
  const nu=Math.max(1,Math.ceil((u1-u0)/2)),nv=Math.max(1,Math.ceil((v1-v0)/2));
  for(let i=0;i<nu;i++)for(let j=0;j<nv;j++){
   const u=u0+(u1-u0)*i/nu,U=u0+(u1-u0)*(i+1)/nu,v=v0+(v1-v0)*j/nv,W=v0+(v1-v0)*(j+1)/nv;
   quad(color,V(at(f,u,v),offset),V(at(f,U,v),offset),V(at(f,U,W),offset),V(at(f,u,W),offset));
  }
 };
 const line=(f,u,v,U,W,width=.07,color='#f4f3e7',offset=.105)=>{
  const d=Math.hypot(U-u,W-v);if(d<.01)return;
  const ou=-(W-v)*width/(2*d),ov=(U-u)*width/(2*d),steps=Math.ceil(d/1.5);
  for(let k=0;k<steps;k++){
   const a=k/steps,b=(k+1)/steps,p=u+(U-u)*a,q=v+(W-v)*a,P=u+(U-u)*b,Q=v+(W-v)*b;
   quad(color,V(at(f,p+ou,q+ov),offset),V(at(f,P+ou,Q+ov),offset),V(at(f,P-ou,Q-ov),offset),V(at(f,p-ou,q-ov),offset));
  }
 };
 const outline=(f,L,W,w=.085)=>{const a=L/2,b=W/2;line(f,-a,-b,a,-b,w);line(f,-a,b,a,b,w);line(f,-a,-b,-a,b,w);line(f,a,-b,a,b,w);};
 const beam=(a,b,color,width=.055)=>{
  const p=new THREE.Vector3(...a),q=new THREE.Vector3(...b),dir=q.clone().sub(p);if(dir.length()<.01)return;
  boxes.push({p:p.add(q).multiplyScalar(.5),q:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1,0,0),dir.clone().normalize()),s:new THREE.Vector3(dir.length(),width,width),color});
 };
 const box=(p,s,color)=>boxes.push({p:new THREE.Vector3(...p),q:new THREE.Quaternion(),s:new THREE.Vector3(...s),color});
 const wireLine=(a,b)=>{if([...a,...b].every(Number.isFinite))wire.push(...a,...b);};
 const visible=f=>[f.centre,...[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>at(f,u*(f.length/2-.2),v*(f.width/2-.2)))].every(p=>onLand(...p));
 let tennis=0,padel=0,football=0;
 for(const f of TENNIS_COURTS){
  if(!visible(f))continue;
  tennis++;
  patch(f,TENNIS_COLORS[f.surface],-f.length/2,f.length/2,-f.width/2,f.width/2);
  // Regulation doubles 23.77 x 10.97 m, singles sidelines and service boxes.
  outline(f,23.77,10.97);
  for(const v of [-4.115,4.115])line(f,-11.885,v,11.885,v,.055);
  for(const u of [-6.4,6.4])line(f,u,-4.115,u,4.115,.055);
  line(f,-6.4,0,6.4,0,.055);
  for(const s of [-1,1])line(f,s*11.885,0,s*11.65,0,.055);
  // White band and central dark mesh. Common fence collision supplies the barrier.
  for(let j=0;j<20;j++){
   const a=-6.15+12.3*j/20,b=-6.15+12.3*(j+1)/20;
   const h=v=>.914+.156*Math.abs(v)/6.15;
   beam(V(at(f,0,a),h(a)),V(at(f,0,b),h(b)),'#efeee7',.055);
   wireLine(V(at(f,0,a),.08),V(at(f,0,a),h(a)-.02));
   for(const y of [.24,.49,.74])wireLine(V(at(f,0,a),y),V(at(f,0,b),y));
  }
 }
 for(const f of PADEL_COURTS){
  if(!visible(f))continue;
  padel++;patch(f,TENNIS_COLORS.padel,-10,10,-5,5);outline(f,19.8,9.8);
  for(const u of [-6.95,6.95])line(f,u,-5,u,5,.075);
  line(f,-6.95,0,6.95,0,.065);
  beam(V(at(f,0,-5),.94),V(at(f,0,5),.94),'#efeee7',.055);
 }
 for(const f of FOOTBALL_FIELDS){
  if(!visible(f))continue;
  football++;
  if(f.mark){
   for(let i=0;i<10;i++){
    const u=-f.length/2+i*f.length/10,U=u+f.length/10;
    const c=f.surface==='artificial'?(i%2?'#477e44':'#4e8749'):(i%2?'#739c55':'#7da45c');
    patch(f,c,u,U,-f.width/2,f.width/2,.045);
   }
   outline(f,f.length,f.width,.115);line(f,0,-f.width/2,0,f.width/2,.11);
   const radius=9.15;
   for(let i=0;i<48;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24;line(f,radius*Math.cos(a),radius*Math.sin(a),radius*Math.cos(b),radius*Math.sin(b),.10);}
   for(const sign of [-1,1]){
    const u=sign*f.length/2;
    for(const [depth,half] of [[16.5,20.16],[5.5,9.16]]){
     const x=u-sign*depth;line(f,u,-half,x,-half,.105);line(f,x,-half,x,half,.105);line(f,x,half,u,half,.105);
    }
    const p=u-sign*11;line(f,p,-.12,p,.12,.14);
    for(let i=0;i<24;i++){const a=-Math.acos(5.5/9.15)+i*2*Math.acos(5.5/9.15)/24,b=-Math.acos(5.5/9.15)+(i+1)*2*Math.acos(5.5/9.15)/24;line(f,p-sign*radius*Math.cos(a),radius*Math.sin(a),p-sign*radius*Math.cos(b),radius*Math.sin(b),.10);}
   }
  }
  for(const s of [-1,1]){
   const u=s*f.length/2,half=f.mark?3.66:2.5,h=f.mark?2.44:1.75,depth=f.mark?1.8:1.3;
   const back=u+s*depth,postL=at(f,u,-half),postR=at(f,u,half);
   for(const p of [postL,postR]){beam(V(p,.06),V(p,h),'#efeee7',.11);colliders.addCircle(...p,.08);}
   beam(V(postL,h),V(postR,h),'#efeee7',.11);
   for(const v of [-half,half]){beam(V(at(f,u,v),h),V(at(f,back,v),.15),'#eeeee7',.045);beam(V(at(f,u,v),.08),V(at(f,back,v),.08),'#eeeee7',.045);}
   for(let i=0;i<=Math.ceil(half*4);i++){
    const v=-half+2*half*i/Math.ceil(half*4);
    wireLine(V(at(f,u,v),h),V(at(f,back,v),.08));
   }
   for(let i=0;i<=5;i++){const t=i/5,uu=u+(back-u)*t;wireLine(V(at(f,uu,-half),h*(1-t)+.08*t),V(at(f,uu,half),h*(1-t)+.08*t));}
  }
 }
 // The oval remains walkable; a single red crushed-track strip following terrain.
 if([TRACK.centre,...TRACK_OUTER].every(p=>onLand(...p))){
  for(let i=0;i<TRACK_OUTER.length;i++){
   const j=(i+1)%TRACK_OUTER.length;
   quad('#b67a5f',V(TRACK_OUTER[i],.065),V(TRACK_OUTER[j],.065),V(TRACK_INNER[j],.065),V(TRACK_INNER[i],.065));
  }
 }
 // Outdoor gym: compact paved area, a rack and representative resistance
 // stations; exact equipment positions are game estimates.
 if(visible(GYM)){
  patch(GYM,'#bdb4a4',-6,6,-5,5,.05);
  const post=(u,v,h=2)=>{const p=at(GYM,u,v);beam(V(p,.06),V(p,h),'#657777',.125);colliders.addCircle(...p,.14);return p;};
  for(const [u,v] of [[-4,-3],[-1,-3],[2,-3],[-4,-.8],[-1,-.8],[2,-.8]])post(u,v,u===2?2:2.35);
  for(const [a,b,h] of [[-4,-1,2.35],[-1,2,2]])for(const v of [-3,-.8])beam(V(at(GYM,a,v),h),V(at(GYM,b,v),h),'#a6b0aa',.075);
  for(let i=0;i<5;i++){const u=-4+3*i/4;beam(V(at(GYM,u,-3),2.35),V(at(GYM,u,-.8),2.35),'#a6b0aa',.06);}
  for(const [u,v] of [[-4,2.2],[0,2.2],[4,2.2]]){
   const p=at(GYM,u,v),P=post(u,v,1.55),q=at(GYM,u+1,v);
   beam(V(p,.55),V(q,.55),'#607477',.13);beam(V(q,.08),V(q,.55),'#607477',.13);
   box(V(at(GYM,u+.75,v),.64),[.9,.13,.48],'#343a39');
   for(let j=0;j<5;j++)box(V(at(GYM,u-.3,v),.18+j*.10),[.44,.075,.36],'#535c5b');
   beam(V(P,1.38),V(at(GYM,u+.6,v),1.38),'#869d9d',.08);
   beam(V(at(GYM,u+.6,v-.32),1.38),V(at(GYM,u+.6,v+.32),1.38),'#929e9d',.075);
  }
 }
 for(const [color,pos] of batches){
  if(!pos.length)continue;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.computeVertexNormals();
  const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3}));
  mesh.name='Urheilukenttien pinnat ja viivat';mesh.receiveShadow=true;mesh.userData.tiles='near';group.add(mesh);
 }
 if(boxes.length){
  const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial({color:'#fff'}),boxes.length),m=new THREE.Matrix4(),col=new THREE.Color();
  for(let i=0;i<boxes.length;i++){const b=boxes[i];mesh.setMatrixAt(i,m.compose(b.p,b.q,b.s));mesh.setColorAt(i,col.set(b.color));}
  mesh.name='Tennisverkot, jalkapallomaalit ja ulkokuntosali';mesh.computeBoundingSphere();mesh.userData.tiles='near';group.add(mesh);
 }
 if(wire.length){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(wire,3));const mesh=new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:'#89918a'}));mesh.name='Kenttien verkot';group.add(mesh);
 }
 return {group,tennis,padel,football};
}

// Decorative name panel on the existing west wall of the main hall, using
// the same foundation datum as the streamed building mesh. Not a new building.
export function addTennisHallSign(scene,b,datum){
 if(Number(b.id)!==24589530)return;
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=112;
 const ctx=canvas.getContext('2d');if(!ctx)return;
 ctx.fillStyle='#41494c';ctx.fillRect(0,0,canvas.width,canvas.height);
 ctx.fillStyle='#f1f0e9';ctx.font='bold 67px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
 ctx.fillText('LAAJASALON TENNISHALLIT',512,56,990);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 const sign=new THREE.Mesh(new THREE.PlaneGeometry(14.5,1.6),new THREE.MeshBasicMaterial({map:tex}));
 sign.name='Laajasalon Tennishallit – julkisivukyltti';
 const nx=-33.3/Math.hypot(33.3,8.2),nz=8.2/Math.hypot(33.3,8.2);
 sign.position.set(246.3+nx*.13,datum+3.65,-533.25+nz*.13);
 sign.rotation.y=Math.atan2(nx,nz);scene.add(sign);
}

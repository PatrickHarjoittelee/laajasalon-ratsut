import {boulevard,onBoulevard,trackLayer} from './boulevard.js';
import * as THREE from 'three';
import {project,WORLD} from './geo.js';
import {TRAM_ROUTES} from './tram-routes.mjs';
import {makeTrack,sampleTrack,trackSurface} from './tram-track.mjs';
import {lampLevel} from './bridge-lights.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const mat=(color)=>new THREE.MeshLambertMaterial({color, side:THREE.DoubleSide});
const green=mat('#337a43'), cream=mat('#efc940'), white=mat('#f3f5ef'), windowMat=mat('#183b4b'), black=mat('#34393a'), roof=mat('#a3a7a5');
const frontLight = new THREE.MeshBasicMaterial({color:'#fff8ca'}), tailLight = new THREE.MeshBasicMaterial({color:'#d43a26'});
const bedMat=mat('#777977'), grooveMat=mat('#383c3d'), railMat=mat('#d6dfe2'), bridgeMat=mat('#a1a5a6');
function box(w,h,l,m,x=0,y=0,z=0){
  const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,l),m); b.position.set(x,y,z); return b;
}
function ribbonInto(dest,a,b,offset,width,yOffset=0){
  const p=(s,d)=>[s.x-s.dn*d,s.y+yOffset,-(s.n+s.dx*d)];
  const A=p(a,offset-width/2),B=p(a,offset+width/2),C=p(b,offset-width/2),D=p(b,offset+width/2);
  dest.push(...A,...C,...B,...B,...C,...D);
}
function surfaceMesh(scene,positions,material,name){
  if(!positions.length)return;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));g.computeVertexNormals();
  const o=new THREE.Mesh(g,material);o.name=name;o.userData.tiles='view';o.receiveShadow=true;scene.add(o);
}
const bodyPaint=new THREE.MeshLambertMaterial({vertexColors:true});
function tramPart(index,line){
  const group=new THREE.Group(), end=index===0||index===4, len=6.4;
  group.add(box(2.42,0.64,len,green,0,0.74),box(2.42,1.66,len,end?white:cream,0,1.88),box(2.4,0.26,len,roof,0,2.85));
  for (const x of [-1.22,1.22]) {
    for(const z of [-2.2,-0.65,0.9,2.42]) group.add(box(0.055,0.94,1.18,windowMat,x,1.93,z));
    group.add(box(0.068,0.62,0.1,black,x,0.74,0));
    // Window reflections, lower sill and high-contrast accessible doors.
    for(const z of [-2.2,-.65,.9,2.42])group.add(box(.03,.13,1.16,roof,x*1.017,2.32,z));
    group.add(box(.05,.085,6.38,cream,x,1.15),box(.06,.13,6.36,black,x,.47));
    for(const z of [.46,1.14]){
      group.add(box(.08,1.99,.64,green,x,1.43,z),box(.04,1.05,.51,windowMat,x*1.03,1.8,z));
      group.add(box(.035,.07,.53,cream,x*1.034,.61,z));
    }
    // Distinct double-door outline.
    group.add(box(0.03,1.72,0.065,black,x,1.55,0.1),box(0.03,1.72,0.065,black,x,1.55,1.5));
  }
  for(const z of [-2.05,2.05]) group.add(box(1.76,0.36,0.66,black,0,0.31,z));
  if(index!==2){
    group.add(box(1.65,.18,2.22,roof,0,3.04));
    for(let i=0;i<5;i++)group.add(box(1.37,.045,.105,black,0,3.143,-.69+.34*i));
  }
  if(index!==4)group.add(box(2.28,2.48,.35,black,0,1.67,-3.35));
  if(end){
    const s=index===0?1:-1,z=s*3.22;
    group.add(box(2.04,1.0,0.12,windowMat,0,2,z),box(2.3,0.30,0.16,green,0,0.81,z));
    for (const x of [-0.76,0.76]) group.add(box(0.27,0.16,0.13,index===0?frontLight:tailLight,x,1.03,z+s*0.06));
    group.add(box(2.23,.12,.17,cream,0,1.34,z),box(1.69,.13,.2,black,0,.53,z));
    for(const side of [-1,1]){
      const wiper=box(.68,.036,.035,black,.47*side,1.67,z+s*.082);
      wiper.rotation.z=.32*side;
      group.add(wiper,box(.105,.54,.15,green,side*1.108,1.81,z),
        box(.45,.055,.15,index===0?frontLight:tailLight,side*.77,1.18,z+s*.062));
    }
    const canvas=document.createElement('canvas');canvas.width=128;canvas.height=64;
    const ctx=canvas.getContext('2d');ctx.fillStyle='#182328';ctx.fillRect(0,0,128,64);ctx.fillStyle='#ffd964';ctx.font='bold 54px sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';ctx.fillText(String(line),64,35);
    const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(0.82,0.4),new THREE.MeshBasicMaterial({map:texture}));
    sign.position.set(0,2.62,z+s*0.1);sign.rotation.y=s===1?0:Math.PI;group.add(sign);
  }
  if(index===2){
    // Pantograph silhouette; decorative only.
    group.add(box(0.8,0.14,1.2,black,0,3.04));
    for(let s of [-1,1]){const p=box(0.075,0.09,1.55,black,s*0.25,3.58);p.rotation.x=s*0.65;group.add(p);}
    group.add(box(1.18,0.08,0.16,black,0,4.12));
  }
  // One draw for the shell, separate unlit lamps and destination signs.
  const meshes=new Map();
  for(const obj of [...group.children]){
    if(obj.geometry.type==='PlaneGeometry')continue;
    obj.updateMatrix();
    const g=obj.geometry.clone().applyMatrix4(obj.matrix);
    const material=obj.material.isMeshLambertMaterial&&obj.material!==windowMat?bodyPaint:obj.material;   // ikkunat erikseen, jotta ne voi valaista
    if(material===bodyPaint){
      const colors=new Float32Array(g.attributes.position.count*3);
      for(let i=0;i<colors.length;i+=3)obj.material.color.toArray(colors,i);
      g.setAttribute('color',new THREE.BufferAttribute(colors,3));
    }
    if(!meshes.has(material))meshes.set(material,[]);
    meshes.get(material).push(g);group.remove(obj);
  }
  for(const [m,gs] of meshes){const geometry=mergeGeometries(gs,false);group.add(new THREE.Mesh(geometry,m));gs.forEach(g=>g.dispose());}
  return group;
}
export function createTrams(scene,world,enabled=true,spacing=Infinity){
  if(!enabled)return {update(){},setDaylight(){}};
  const tracks=TRAM_ROUTES.map(route=>{
    const nodes=route.latLon.map(([lat,lon])=>project(lat,lon));
    return {...makeTrack(nodes,(...args)=>trackSurface(world,...args)),line:route.line,direction:route.direction};
  });
  const bed=[],grooves=[],rails=[],bridge=[],bridgeSides=[],wire=[],poles=[],piers=[],seen=new Set(),poleCells=new Set(),pierCells=new Set(),cells=new Map();
  // GTFS directional shapes share sections across lines 11 and 12; draw each segment once.
  const tag=p=>Math.round(p.x*4)+','+Math.round(p.n*4);
  for(const t of tracks)for(let i=1;i<t.samples.length;i++){
    const a=t.samples[i-1],b=t.samples[i];
    const id=[tag(a),tag(b)].sort().join(';');
    if(seen.has(id))continue;seen.add(id);
    const inset=Number(t.line)===12&&onBoulevard(a)&&onBoulevard(b);
    if(!inset)ribbonInto(bed,a,b,0,2.55,-0.07);
    for(const offset of [-0.5,0.5]){
      // Dark rail flangeway, clean bright head above it. More legible at
      // phone resolution than a thin grey band on grey asphalt.
      ribbonInto(grooves,a,b,offset,0.25,inset?.005:-.025);
      ribbonInto(rails,a,b,offset,0.13,inset?.018:.035);
    }
    if(a.raised&&b.raised){
      ribbonInto(bridge,a,b,0,3.2,-0.21);
      for(const off of [-1.6,1.6]){
        const v=(p,y)=>[p.x-p.dn*off,p.y+y,-(p.n+p.dx*off)];
        const A=v(a,-0.21),B=v(b,-0.21),C=v(a,-0.82),D=v(b,-0.82);
        bridgeSides.push(...A,...C,...B,...B,...C,...D);
      }
    }
    // Catenary makes the track recognizably a tramway. Poles on the outer side
    // of each direction, sparse and instanced. All purely decoration.
    ribbonInto(wire,a,b,0,0.07,4.35);
    if(Math.floor(a.s/34)!==Math.floor(b.s/34)){
      const x=b.x+b.dn*2.35,n=b.n-b.dx*2.35,k=Math.round(x/6)+','+Math.round(n/6);
      if(!poleCells.has(k)){poleCells.add(k);poles.push({x,n,y:b.y,dx:b.dx,dn:b.dn});}
    }
    if(a.sea&&b.sea&&Math.floor(a.s/65)!==Math.floor(b.s/65)){
      const k=Math.round(b.x/9)+','+Math.round(b.n/9);
      if(!pierCells.has(k)){pierCells.add(k);piers.push(b);}
    }
    for(const p of [a,b]){const k=Math.floor(p.x/8)+','+Math.floor(p.n/8);if(!cells.has(k))cells.set(k,[]);cells.get(k).push(p);}
  }
  boulevard(scene,tracks,ribbonInto,grooves,rails);
  trackLayer(bedMat,0);trackLayer(grooveMat,1);trackLayer(railMat,2);
  surfaceMesh(scene,bed,bedMat,'Raitiotien pohja');surfaceMesh(scene,grooves,grooveMat,'Raitiokiskojen urat');surfaceMesh(scene,rails,railMat,'Raitiokiskot');surfaceMesh(scene,bridge,bridgeMat,'Raitiotiesilta');
  surfaceMesh(scene,bridgeSides,bridgeMat,'Raitiotiesillan reunat');
  surfaceMesh(scene,wire,black,'Raitiotien ajolangat');
  const matrix=new THREE.Matrix4(), position=new THREE.Vector3(), rotation=new THREE.Quaternion(), scale=new THREE.Vector3(), axis=new THREE.Vector3(0,1,0);
  function instances(positions,geometry,material,name,transform){
    if(!positions.length)return;
    const mesh=new THREE.InstancedMesh(geometry,material,positions.length);mesh.name=name;mesh.userData.tiles='view';
    positions.forEach((p,i)=>{transform(p);matrix.compose(position,rotation,scale);mesh.setMatrixAt(i,matrix);});mesh.computeBoundingSphere();scene.add(mesh);
  }
  instances(poles,new THREE.BoxGeometry(1,1,1),black,'Ajolankapylväät',p=>{
    position.set(p.x,p.y+2.25,-p.n);rotation.identity();scale.set(0.13,4.5,0.13);
  });
  instances(poles,new THREE.BoxGeometry(1,1,1),black,'Ajolankakannattimet',p=>{
    position.set(p.x-p.dn*1.17,p.y+4.4,-p.n-p.dx*1.17);rotation.setFromAxisAngle(axis,Math.atan2(-p.dx,p.dn));scale.set(2.4,0.075,0.09);
  });
  instances(piers,new THREE.BoxGeometry(1,1,1),bridgeMat,'Raitiotiesillan tukipilarit',p=>{
    const h=Math.max(1,p.y-0.1);position.set(p.x,h/2-0.8,-p.n);rotation.identity();scale.set(1.3,h,1.3);
  });
  // Keep randomly generated trees/shrubs off the tracks, without altering horse collision.
  const near=(x,n,room)=>{const a=Math.floor(x/8),b=Math.floor(n/8),r=Math.ceil((room+2)/8);
    for(let dx=-r;dx<=r;dx++)for(let dn=-r;dn<=r;dn++)for(const p of cells.get((a+dx)+','+(b+dn))||[])if(Math.hypot(p.x-x,p.n-n)<2.1+room)return true;
    return false;
  };
  if(world.flora){const free=world.flora.free;world.flora.free=(x,n,room=0)=>!near(x,n,room)&&free(x,n,room);}
  // Show the actual route on minimap, clearly different from a driving road.
  const {canvas,S}=world.mini,ctx=canvas.getContext('2d');
  ctx.save();ctx.strokeStyle='#5e756e';ctx.lineWidth=1.6;ctx.lineCap='round';ctx.lineJoin='round';
  for(const t of tracks){ctx.beginPath();t.samples.forEach((p,i)=>{const x=(p.x-WORLD.minX)/S,y=(WORLD.maxN-p.n)/S;i?ctx.lineTo(x,y):ctx.moveTo(x,y);});ctx.stroke();}
  ctx.restore();
  const vehicles=tracks.map((track,i)=>{
    const root=new THREE.Group();root.name='Raitiovaunu '+track.line;
    const parts=Array.from({length:5},(_,j)=>tramPart(j,track.line));
    root.add(...parts);scene.add(root);return {root,parts,track,d:track.length*(0.24+0.14*i)};
  });
  // Reuse the same geometry, textures and line signs for following runs.
  if(Number.isFinite(spacing)&&spacing>0)for(const v of [...vehicles]){
    const cycle=v.track.length+90,count=Math.ceil(cycle/Math.max(400,spacing));
    for(let i=1;i<count;i++){
      const root=v.root.clone();
      scene.add(root);
      vehicles.push({root,parts:root.children,track:v.track,d:(v.d+cycle*i/count)%cycle});
    }
  }
  function update(dt,at){
    for(const v of vehicles){
      v.d=(v.d+Math.min(0.1,Math.max(0,dt))*8.5)%(v.track.length+90);
      const center=sampleTrack(v.track,v.d);
      const visible=v.d>18&&v.d<v.track.length-18&&(!at||Math.hypot(at.x-center.x,at.n-center.n)<500);
      v.root.visible=visible;
      if(!visible)continue;
      v.parts.forEach((part,i)=>{
        const p=sampleTrack(v.track,v.d+(2-i)*6.7);
        part.position.set(p.x,p.y,-p.n);
        part.rotation.y=p.heading;
      });
    }
  }
  update(0);
  windowMat.emissive.set('#ffd58a');
  const setDaylight=day=>{windowMat.emissiveIntensity=lampLevel(day)*.85;};setDaylight(1);
  return {update,setDaylight,tracks,vehicles};
}

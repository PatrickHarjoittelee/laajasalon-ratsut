import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { SAARI_PILOT, saariTrafficRoutes, trafficPose, trafficClock } from './saari-traffic-paths.mjs';

// Small original low-poly models, merged by actor material to keep the pilot
// cheap on touch devices. None are added to the world's collision structure.
function builder(material) {
  const pieces=[];
  function add(g,color,x=0,y=0,z=0,rx=0,ry=0,rz=0){
    const c=new THREE.Color(color),n=g.attributes.position.count;
    const cols=new Float32Array(n*3);
    for(let i=0;i<n;i++){cols[3*i]=c.r;cols[3*i+1]=c.g;cols[3*i+2]=c.b;}
    g.setAttribute('color',new THREE.BufferAttribute(cols,3));
    if(rx)g.rotateX(rx);if(ry)g.rotateY(ry);if(rz)g.rotateZ(rz);
    g.translate(x,y,z);pieces.push(g);
  }
  return {
    box:(w,h,l,c,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>add(new THREE.BoxGeometry(w,h,l),c,x,y,z,rx,ry,rz),
    ell:(w,h,l,c,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{const g=new THREE.SphereGeometry(1,10,7);g.scale(w,h,l);add(g,c,x,y,z,rx,ry,rz);},
    cylinder:(r,h,c,x,y,z,rx=0,ry=0,rz=0)=>add(new THREE.CylinderGeometry(r,r,h,12),c,x,y,z,rx,ry,rz),
    mesh(){const g=mergeGeometries(pieces,false);pieces.forEach(g=>g.dispose());return new THREE.Mesh(g,material);}
  };
}
function material(){return new THREE.MeshLambertMaterial({vertexColors:true});}
function fade(m,alpha) {
  const transparent=alpha<.995;
  if(m.transparent!==transparent){m.transparent=transparent;m.depthWrite=!transparent;m.needsUpdate=true;}
  m.opacity=alpha;
}
function makeCar(color) {
  const mat=material(), g=new THREE.Group(), body=new THREE.Group();g.add(body);
  const P=builder(mat);
  // 4.1 m hatchback / 1.76 m width. Roof narrower than the doors.
  P.box(1.76,.53,4.0,color,0,.62,0);
  P.ell(.87,.22,1.98,color,0,.80,0);
  P.box(1.58,.20,1.89,color,0,1.43,-.22);
  P.box(1.54,.59,1.62,'#1c3548',0,1.13,-.29);
  P.box(1.48,.61,.09,'#36556a',0,1.14,.68,-.44);
  P.box(1.48,.57,.09,'#36556a',0,1.13,-1.16,.33);
  for(const sign of [-1,1]){
    P.box(.08,.58,.12,color,sign*.77,1.15,.42,0,0,sign*.09);
    P.box(.07,.55,.09,color,sign*.78,1.14,-.27);
    P.box(.08,.54,.10,color,sign*.77,1.14,-.98,0,0,-sign*.06);
    P.box(.18,.13,.19,color,sign*.94,1.05,.55);
    P.box(.025,.065,.37,'#a9b5b7',sign*.885,.81,.05);
    P.box(.40,.16,.12,'#fff0bf',sign*.58,.76,2.025);
    P.box(.36,.15,.12,'#bc2c38',sign*.60,.78,-2.025);
  }
  P.box(1.78,.14,.15,'#343a42',0,.44,2.01);
  P.box(1.78,.14,.15,'#343a42',0,.44,-2.01);
  P.box(.83,.16,.08,'#303a3d',0,.62,2.09);
  P.box(.42,.12,.08,'#f3f4e9',0,.48,-2.10);
  P.box(.42,.12,.08,'#f3f4e9',0,.48,2.10);
  body.add(P.mesh());
  const wheel=builder(mat);
  wheel.cylinder(.29,.22,'#202327',0,0,0,0,0,Math.PI/2);
  wheel.cylinder(.16,.23,'#bcc2c4',0,0,0,0,0,Math.PI/2);
  wheel.box(.238,.055,.25,'#90999e',0,0,0);
  const mesh=wheel.mesh(), wheels=[];
  for(const x of [-.8,.8])for(const z of [-1.22,1.22]){
    const w=mesh.clone();w.position.set(x,.31,z);body.add(w);wheels.push(w);
  }
  g.name='Saaren auto';g.visible=false;
  return {group:g,material:mat,height:.31,animate(dt,speed,pitch,roll){
    for(const w of wheels)w.rotation.x-=speed*dt/.29;
    body.rotation.x=pitch;body.rotation.z=roll;
  }};
}
function makePed(i) {
  const mat=material(), g=new THREE.Group(), body=new THREE.Group();g.add(body);
  const shirts=['#c85b46','#2c6687','#8d6a9c','#57855d','#d5aa45','#444d60'];
  const pants=['#353d55','#746451','#50545c'];
  const skins=['#e5b48b','#bd865f','#80523b','#efd0aa'];
  const hairs=['#583b28','#292525','#d0a65e','#813b29'];
  const shirt=shirts[i%shirts.length], pant=pants[i%pants.length],skin=skins[i%skins.length],hair=hairs[(i+2)%hairs.length];
  const P=builder(mat);
  P.ell(.17,.13,.105,pant,0,.85,0);
  P.ell(.19,.28,.12,shirt,0,1.13,.01);
  P.ell(.205,.09,.11,shirt,0,1.32,.01);
  P.ell(.055,.078,.052,skin,0,1.45,.013);
  P.ell(.12,.146,.119,skin,0,1.59,.01);
  P.ell(.123,.078,.122,hair,0,1.669,.0);
  P.ell(.035,.07,.07,hair,-.092,1.61,-.028);P.ell(.035,.07,.07,hair,.092,1.61,-.028);
  if(i%3===0)P.ell(.11,.12,.048,hair,0,1.56,-.094);
  if(i%3===1)P.ell(.055,.12,.045,hair,0,1.52,-.126);
  for(const sign of [-1,1]){
    P.ell(.011,.013,.008,'#3b2b26',sign*.039,1.607,.121);
    P.ell(.018,.021,.014,skin,sign*.115,1.59,.023);
  }
  P.ell(.021,.022,.021,skin,0,1.577,.126);
  P.ell(.025,.006,.008,'#935e55',0,1.545,.116);
  if(i%2===0){P.box(.26,.26,.12,'#434951',0,1.18,-.116);P.box(.051,.28,.027,'#3d4349',-.11,1.2,.119);P.box(.051,.28,.027,'#3d4349',.11,1.2,.119);}
  body.add(P.mesh());
  const limbs=(x,y,z,build)=>{
    const joint=new THREE.Group(),p=builder(mat);build(p);joint.add(p.mesh());joint.position.set(x,y,z);body.add(joint);return joint;
  };
  const legs=[-1,1].map(s=>limbs(s*.085,.87,0,p=>{
    p.ell(.075,.23,.077,pant,0,-.19,0);
    p.ell(.057,.205,.059,pant,0,-.55,0);
    p.ell(.067,.058,.113,'#33363b',0,-.81,.052);
  }));
  const arms=[-1,1].map(s=>limbs(s*.195,1.31,0,p=>{
    p.ell(.064,.17,.065,shirt,s*.025,-.13,0,0,0,s*.09);
    p.ell(.051,.145,.05,shirt,s*.035,-.345,.005);
    p.ell(.042,.055,.044,skin,s*.035,-.49,.008);
  }));
  let phase=i*1.6;
  g.name='Saaren kävelijä';g.visible=false;
  return {group:g,material:mat,animate(dt,speed){
    phase+=dt*(2+speed*3.3);
    const a=Math.sin(phase)*.36;
    legs[0].rotation.x=a;legs[1].rotation.x=-a;
    arms[0].rotation.x=-a*.85;arms[1].rotation.x=a*.85;
    body.position.y=Math.abs(Math.sin(phase))*.022;
  }};
}
function poseHeight(world,p) {
  const h=world.roadHeightAt(p.x,p.n);
  if(!world.onLand(p.x,p.n)||!Number.isFinite(h))return null;
  return h;
}
export function createSaariTraffic(scene,world,data,{lite=false}={}) {
  const routes=saariTrafficRoutes(data,world), actors=[];
  function add(route,dir,side,speed,offset,actor,car=false) {
    if(!route)return;
    const o={route,dir,side,speed,offset,...actor,car};
    scene.add(o.group);actors.push(o);
  }
  if(routes.road) {
    const speed=6.6; // approx. 24 km/h on the local frontage
    const cycle=routes.road.length/speed+4;
    for(const dir of [-1,1])for(let i=0;i<(lite?1:2);i++)
      add(routes.road,dir,1.55,speed,cycle*(i/2+(dir===1?.26:.12)),makeCar(['#9b3b38','#d2d7dd','#395d83','#63774c'][(dir===1?2:0)+i]),true);
  }
  if(routes.foot) {
    const speed=1.35,cycle=routes.foot.length/speed+4;
    for(const dir of [-1,1])for(let i=0;i<(lite?2:3);i++)
      add(routes.foot,dir,.37,speed,cycle*(i/(lite?2:3)+(dir===1?.22:.08)),makePed((dir===1?3:0)+i));
  }
  let time=0;
  return {actors,routes,update(dt,viewer) {
    if(!viewer||Math.hypot(viewer.x-SAARI_PILOT.x,viewer.n-SAARI_PILOT.n)>SAARI_PILOT.radius) {
      for(const a of actors)a.group.visible=false;
      return;
    }
    time+=Math.max(0,Math.min(dt,.1));
    for(const a of actors) {
      const t=trafficClock(a.route.length,time,a.speed,a.offset), p=trafficPose(a.route,t.travel,a.dir,a.side);
      const h=poseHeight(world,p);
      let pitch=0,roll=0,ok=h!==null;
      if(ok&&a.car){
        // Keep both axles and outside wheels on drawn road support.
        const axle=1.22,half=.8,y=[];
        for(const z of [-axle,axle])for(const x of [-half,half])
          y.push(poseHeight(world,{x:p.x+p.dx*z+p.dn*x,n:p.n+p.dn*z-p.dx*x}));
        ok=y.every(v=>v!==null);
        if(ok){pitch=-Math.atan2((y[2]+y[3]-y[0]-y[1])*.5,2*axle);roll=Math.atan2((y[1]+y[3]-y[0]-y[2])*.5,2*half);}
      }
      a.group.visible=!!(ok&&t.alpha>.02);
      if(!a.group.visible)continue;
      a.group.position.set(p.x,h+.025,-p.n);a.group.rotation.y=p.heading;
      fade(a.material,t.alpha);a.animate(dt,a.speed,pitch,roll);
    }
  }};
}

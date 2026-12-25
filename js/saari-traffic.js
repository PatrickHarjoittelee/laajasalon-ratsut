import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attachFall,clearFall,fallPose } from './contact-fall.mjs';
import { SAARI_PILOT, saariTrafficRoutes, trafficPose, trafficClock } from './saari-traffic-paths.mjs';

// Small original low-poly models, merged by actor material to keep the pilot
// cheap on touch devices. Moving contacts are resolved in traffic-contact.mjs.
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
    ring:(r,t,c)=>add(new THREE.TorusGeometry(r,t,6,24),c,0,0,0,0,Math.PI/2),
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
    for(const w of wheels)w.rotation.x+=speed*dt/.29;
    body.rotation.x=pitch;body.rotation.z=roll;
  }};
}
function makeBus(dir) {
  const mat=material(), g=new THREE.Group(), body=new THREE.Group(), P=builder(mat);
  const blue=dir>0?'#1373ac':'#166887', glass='#193648', trim='#f6f1df';
  P.box(2.42,2.52,10.4,trim,0,1.66,0);
  P.box(2.45,.82,10.44,blue,0,.79,0);
  P.box(2.34,.14,10.2,blue,0,2.95,0);
  P.box(1.7,.18,3.8,'#c7cfd1',0,3.09,-1.7);
  for(const s of [-1,1]){
    P.box(2.21,1.21,.06,glass,0,2.02,5.22*s);
    P.box(2.18,.26,.07,'#20272b',0,2.76,5.22*s);
    for(let i=0;i<8;i++)P.box(.052,1.09,1.09,glass,s*1.214,1.96,4.2-i*1.2);
    for(const z of [-5.24,5.24])P.box(.38,.16,.06,z>0?'#fff5b4':'#e84032',s*.83,.78,z);
    P.box(.15,.36,.25,'#25323c',s*1.33,2.24,4.85);
  }
  for(const z of [4.24,-.58]) for(const side of [-.26,.26])
    P.box(.07,2.03,.48,glass,-1.226,1.48,z+side);
  // Amber route number 8 on the destination panel.
  for(const y of [2.67,2.76,2.85])P.box(.17,.025,.02,'#ffb335',0,y,5.27);
  for(const x of [-.08,.08])P.box(.025,.20,.02,'#ffb335',x,2.76,5.27);
  for(const x of [-1.12,1.12])for(const z of [-3.23,3.23]){
    P.cylinder(.48,.28,'#222932',x,.48,z,0,0,Math.PI/2);
    P.cylinder(.267,.30,'#adb5b8',x,.48,z,0,0,Math.PI/2);
  }
  body.add(P.mesh());g.add(body);g.name='Saaren bussi';g.visible=false;
  return {kind:'bus',group:g,material:mat,animate(dt,speed,pitch,roll){
    body.rotation.x=pitch;body.rotation.z=roll;
  }};
}

function makeCyclist(dir) {
  const mat=material(),g=new THREE.Group(), P=builder(mat);
  const jacket=dir>0?'#ec6831':'#7e59ba',frame='#13aeaa',skin='#c98e68',dark='#232a3d';
  function bar(a,b,r,color,x=0){
    const y=b[0]-a[0],z=b[1]-a[1];
    P.cylinder(r,Math.hypot(y,z),color,x,(a[0]+b[0])/2,(a[1]+b[1])/2,Math.atan2(z,y));
  }
  const rear=[.335,-.55],fork=[.895,.39],seat=[.94,-.17],crank=[.36,0];
  for(const [a,b] of [[rear,seat],[rear,crank],[crank,seat],[seat,fork],[crank,fork],[fork,[.335,.55]],[fork,[1.06,.46]]])bar(a,b,.026,frame);
  P.box(.16,.055,.24,dark,0,.946,-.17);
  P.box(.55,.038,.045,dark,0,1.06,.46);
  P.ell(.16,.115,.16,dark,0,1.03,-.15);
  P.ell(.18,.29,.135,jacket,0,1.257,0,.52);
  P.ell(.125,.14,.123,skin,0,1.59,.195);
  P.ell(.145,.097,.16,'#f8cb3d',0,1.675,.19);
  P.box(.232,.044,.032,dark,0,1.59,.30);
  for(const s of [-1,1]){
    bar([1.414,.108],[1.21,.21],.057,jacket,s*.165);
    bar([1.21,.21],[1.06,.46],.046,skin,s*.165);
  }
  g.add(P.mesh());g.name='Saaren pyöräilijä';g.visible=false;
  const wheels=[-.55,.55].map(z=>{
    const wheel=new THREE.Group(),w=builder(mat);
    w.ring(.31,.025,dark);
    for(let i=0;i<6;i++)w.box(.011,.62,.011,'#a8b7c2',0,0,0,i*Math.PI/6);
    wheel.add(w.mesh());wheel.position.set(0,.335,z);g.add(wheel);return wheel;
  });
  const legs=[-1,1].map(s=>{
    const limb=()=>{const p=builder(mat);p.cylinder(.063,1,dark,0,0,0);const m=p.mesh();g.add(m);return m;};
    const shoe=builder(mat);shoe.ell(.06,.046,.115,'#edf2ea',0,0,0);
    const foot=shoe.mesh();g.add(foot);
    return {s,upper:limb(),lower:limb(),foot};
  });
  function segment(m,x,y,z,Y,Z){
    m.position.set(x,(y+Y)/2,(z+Z)/2);m.rotation.x=Math.atan2(Z-z,Y-y);m.scale.y=Math.hypot(Y-y,Z-z);
  }
  let phase=0;
  return {kind:'bike',group:g,material:mat,animate(dt,speed){
    phase+=dt*speed*1.4;
    for(const w of wheels)w.rotation.x+=dt*speed/.335;
    for(const {s,upper,lower,foot} of legs){
      const x=s*.112,y=.41+s*.145*Math.cos(phase),z=s*.145*Math.sin(phase);
      const dy=y-1.03,dz=z+.15,d=Math.hypot(dy,dz),k=Math.sqrt(Math.max(0,.415**2-d*d/4))/d;
      const ky=(1.03+y)/2+dz*k,kz=(z-.15)/2-dy*k;
      segment(upper,x,1.03,-.15,ky,kz);segment(lower,x,ky,kz,y,z);
      foot.position.set(x,y,z+.03);
    }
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
    const o={route,dir,side,speed,offset,kind:car?'car':'pedestrian',...actor,car,elapsed:0};
    if(o.kind==='pedestrian'||o.kind==='bike') {attachFall(o);o.group.rotation.order='YXZ';}
    scene.add(o.group);actors.push(o);
  }
  if(routes.road) {
    const speed=6.6; // approx. 24 km/h on the local frontage
    const cycle=routes.road.length/speed+4;
    for(const dir of [-1,1])for(let i=0;i<(lite?1:2);i++)
      add(routes.road,dir,1.55,speed,cycle*(i/2+(dir===1?.26:.12)),makeCar(['#9b3b38','#d2d7dd','#395d83','#63774c'][(dir===1?2:0)+i]),true);
    // A quarter-cycle gap keeps buses separated from cars on both lanes.
    for(const dir of [-1,1])
      add(routes.road,dir,1.55,speed,cycle*(dir===1?.51:.37),makeBus(dir));
  }
  if(routes.foot) {
    for(const dir of [-1,1]) add(routes.foot,dir,.79,4.4,(routes.foot.length/4.4+4)*(dir===1?.41:.76),makeCyclist(dir));
    const speed=1.35,cycle=routes.foot.length/speed+4;
    for(const dir of [-1,1])for(let i=0;i<(lite?2:3);i++)
      add(routes.foot,dir,.37,speed,cycle*(i/(lite?2:3)+(dir===1?.22:.08)),makePed((dir===1?3:0)+i));
  }
  let time=0;
  return {actors,routes,update(dt,viewer) {
    if(!viewer||Math.hypot(viewer.x-SAARI_PILOT.x,viewer.n-SAARI_PILOT.n)>SAARI_PILOT.radius) {
      for(const a of actors){a.group.visible=false;if(a.knockDown)clearFall(a);}
      return;
    }
    time+=Math.max(0,Math.min(dt,.1));
    for(const a of actors) {
      const reacting=!!a.fall;
      if(a.knockDown&&!reacting)a.elapsed+=Math.max(0,Math.min(dt,.1));
      const t=trafficClock(a.route.length,a.knockDown?a.elapsed:time,a.speed,a.offset), p=trafficPose(a.route,t.travel,a.dir,a.side);
      const h=poseHeight(world,p);
      let pitch=0,roll=0,ok=h!==null;
      if(ok&&(a.car||a.kind==='bus')){
        // Keep both axles and outside wheels on drawn road support.
        const bus=a.kind==='bus',axle=bus?3.23:1.22,half=bus?1.12:.8,y=[];
        for(const z of [-axle,axle])for(const x of [-half,half])
          y.push(poseHeight(world,{x:p.x+p.dx*z+p.dn*x,n:p.n+p.dn*z-p.dx*x}));
        ok=y.every(v=>v!==null);
        if(ok){pitch=-Math.atan2((y[2]+y[3]-y[0]-y[1])*.5,2*axle);roll=Math.atan2((y[1]+y[3]-y[0]-y[2])*.5,2*half);}
      }
      a.group.visible=!!(ok&&t.alpha>.02);
      if(!a.group.visible)continue;
      const f=a.knockDown?fallPose(a,dt):{roll:0,lift:0};
      a.group.position.set(p.x,h+.025+f.lift,-p.n);a.group.rotation.y=p.heading;
      if(a.knockDown)a.group.rotation.z=f.roll;
      fade(a.material,t.alpha);a.animate(reacting?0:dt,a.speed,pitch,roll);
    }
  }};
}

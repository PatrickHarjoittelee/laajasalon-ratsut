import * as THREE from 'three';
import { VEHICLES, MODES, specs, newRide, stepRide, recharge, gateReached, formatTime } from '../js/ride-beta.mjs';

const $ = s => document.querySelector(s);
const V = (x,y,z) => new THREE.Vector3(x,y,z);
const mat = (color, roughness=.76) => new THREE.MeshStandardMaterial({color,roughness});
const metal = mat('#6c777c', .34), rubber = mat('#1b2527'), rim = mat('#b3c2c2',.4), dark = mat('#253139'), skin=mat('#d7a67e');
const clothing=mat('#315c8d'), pants=mat('#353f49'), helmet=mat('#dce5d8'), padding=mat('#172c35');
const make = (parent, geometry, material, x=0,y=0,z=0) => {
  const mesh = new THREE.Mesh(geometry,material); mesh.position.set(x,y,z); parent.add(mesh); return mesh;
};
const box = (p,w,h,d,m,x,y,z) => make(p,new THREE.BoxGeometry(w,h,d),m,x,y,z);
const sphere = (p,r,m,x,y,z,scale=[1,1,1]) => { const m0=make(p,new THREE.SphereGeometry(r,12,8),m,x,y,z);m0.scale.set(...scale);return m0; };
function rod(p,a,b,r,m,r2=r) {
  const start=V(...a),end=V(...b),dir=end.clone().sub(start);
  const c=make(p,new THREE.CylinderGeometry(r2,r,dir.length(),10),m);
  c.position.copy(start.add(end).multiplyScalar(.5)); c.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());return c;
}
function wheel(p,r,wide,y,z) {
  const spin=new THREE.Group(); spin.position.set(0,y,z); p.add(spin);
  const tire=make(spin,new THREE.TorusGeometry(r*.87,r*.13,10,30),rubber);tire.rotation.y=Math.PI/2;tire.scale.z=wide;
  const hoop=make(spin,new THREE.TorusGeometry(r*.71,r*.035,8,24),rim);hoop.rotation.y=Math.PI/2;
  for(let i=0;i<8;i++){const a=i*Math.PI/4;rod(spin,[0,0,0],[0,Math.sin(a)*r*.71,Math.cos(a)*r*.71],.008,metal);}
  const hub=make(spin,new THREE.CylinderGeometry(r*.2,r*.2,.12,12),dark);hub.rotation.z=Math.PI/2;
  return spin;
}
function model(id,color,pads=true) {
  const g=new THREE.Group(), paint=mat(color,.42), scooter=id==='scooter', r=VEHICLES[id].wheel;
  const rear = scooter?-.54:-.68, front=scooter?.49:.71;
  const fork = new THREE.Group();fork.position.set(0,r,front);g.add(fork);
  const rearWheel=wheel(g,r,scooter?1.5:1.04,r,rear),frontWheel=wheel(fork,r,scooter?1.5:1.04,0,0);
  let crank=null, legGroups=[], armGroups=[];
  const frontLight = new THREE.MeshStandardMaterial({color:'#fff5cc',emissive:'#ffe4a3',emissiveIntensity:1.6});
  const rearLight = new THREE.MeshStandardMaterial({color:'#e84c49',emissive:'#ff3b32',emissiveIntensity:1.6});
  let handleY, torsoY, hipY, hipZ, barZ;
  if(scooter){
    box(g,.31,.10,.9,dark,0,.19,-.04);box(g,.26,.09,.75,paint,0,.105,-.05);
    rod(fork,[0,0,0],[0,.94,-.13],.038,paint);handleY=r+.94;barZ=front-.13;
    box(g,.16,.07,.17,metal,0,.23,rear);rod(g,[0,r,rear],[0,.17,-.28],.08,paint);
    hipY=1.02;hipZ=-.12;torsoY=1.28;
  } else {
    const seat=id==='bmx'?.94:1.08, bb=r+.13;
    rod(g,[0,r,rear],[0,bb,-.15],.046,paint);rod(g,[0,bb,-.15],[0,seat,-.28],.042,paint);
    rod(g,[0,r,rear],[0,seat,-.28],.04,paint);rod(g,[0,bb,-.15],[0,r+.52,front-.10],.05,paint);
    rod(g,[0,seat,-.28],[0,r+.52,front-.10],.038,paint);
    rod(fork,[-.05,0,0],[-.045,.52,-.1],.035,metal);rod(fork,[.05,0,0],[.045,.52,-.1],.035,metal);
    handleY=r+(id==='bmx'?.76:.72);barZ=front-.1;
    rod(fork,[0,.52,-.1],[0,handleY-r,-.1],.04,paint);
    box(g,.14,.12,.35,dark,0,bb+.19,.04);
    box(g,.21,.066,.30,dark,0,seat+.04,-.30);
    crank=new THREE.Group();crank.position.set(0,bb,-.15);g.add(crank);
    for(const side of [-1,1]){
      rod(crank,[side*.09,0,0],[side*.14,side*.13,0],.024,metal);
      box(crank,.13,.035,.15,dark,side*.18,side*.13,0);
    }
    hipY=seat+.16;hipZ=-.3;torsoY=hipY+.25;
  }
  rod(fork,[-.31,handleY-r,barZ-front],[.31,handleY-r,barZ-front],.028,metal);
  for(const s of [-1,1])rod(fork,[s*.22,handleY-r,barZ-front],[s*.35,handleY-r,barZ-front],.042,dark);
  box(fork,.12,.09,.08,frontLight,0,handleY-r-.08,.03);
  box(g,.12,.07,.07,rearLight,0,r+.18,rear-.16);
  // Stylized rider, with separate body, limb and helmet shapes.
  const body=new THREE.Group();g.add(body);
  const shoulderY=torsoY+.21,shoulderZ=hipZ+(scooter?.12:.29);
  sphere(body,.22,clothing,0,torsoY,hipZ+.13,[.94,1.58,.65]);
  sphere(body,.18,pants,0,hipY,hipZ,[1.1,.65,.95]);
  rod(body,[0,shoulderY,shoulderZ],[0,shoulderY+.10,shoulderZ],.09,skin);
  sphere(body,.14,skin,0,shoulderY+.22,shoulderZ+.015,[.91,1.06,1]);
  sphere(body,.16,helmet,0,shoulderY+.29,shoulderZ,[1.10,.78,1.18]);
  box(body,.21,.025,.13,dark,0,shoulderY+.27,shoulderZ+.15);
  for(const side of [-1,1]){
    const a=rod(body,[side*.18,shoulderY,shoulderZ],[side*.25,handleY+.02,barZ-.22],.056,clothing);
    rod(body,[side*.25,handleY+.02,barZ-.22],[side*.29,handleY,barZ],.044,skin);
    sphere(body,.049,skin,side*.29,handleY,barZ);
    if(pads)sphere(body,.066,padding,side*.25,handleY+.02,barZ-.22,[1,1,1]);
    armGroups.push(a);
    const leg=new THREE.Group();body.add(leg);
    const thigh=make(leg,new THREE.CylinderGeometry(.071,.071,1,10),pants);
    const shin=make(leg,new THREE.CylinderGeometry(.052,.052,1,10),pants);
    const shoe=box(leg,.13,.09,.24,dark,0,0,0);
    const guard=pads?sphere(leg,.084,padding,0,0,0,[.8,.85,1.1]):null;
    legGroups.push({thigh,shin,shoe,guard,side});
  }
  function fit(bone,a,b){
    const from=V(...a),to=V(...b),dir=to.clone().sub(from);
    bone.scale.y=dir.length();bone.position.copy(from.add(to).multiplyScalar(.5));
    bone.quaternion.setFromUnitVectors(V(0,1,0),dir.normalize());
  }
  function updateLegs(angle){
    for(const {thigh,shin,shoe,guard,side} of legGroups){
      const knee=scooter?[side*.12,.63,hipZ+(side===1?.26:.03)]:[side*.14,hipY-.22,hipZ+.36];
      const foot=scooter?[side*.095,.27,side===1?.19:-.25]:[side*.18,crank.position.y+side*.13*Math.cos(angle),crank.position.z+side*.13*Math.sin(angle)];
      fit(thigh,[side*.115,hipY,hipZ],knee);fit(shin,knee,foot);
      shoe.position.set(foot[0],foot[1]-.02,foot[2]+.045);
      if(guard)guard.position.set(...knee);
    }
  }
  updateLegs(0);
  let phase=0, lastPose=0;
  g.userData={ materials:[paint,frontLight,rearLight],
    move(speed,steer,dt,lights,air){
      phase+=speed*dt/r; rearWheel.rotation.x=frontWheel.rotation.x=phase;
      fork.rotation.y=steer*.26; if(crank){crank.rotation.x=phase*.6;if(Math.abs(crank.rotation.x-lastPose)>.17){updateLegs(crank.rotation.x);lastPose=crank.rotation.x;}}
      body.rotation.z=-steer*Math.min(Math.abs(speed)/15,1)*.07;g.rotation.z=-steer*Math.min(Math.abs(speed)/18,1)*.12;
      frontLight.emissiveIntensity=rearLight.emissiveIntensity=lights?1.8:0;g.rotation.x=air>0?-.07:0;
    }
  };return g;
}
function lightScene(sc) {sc.add(new THREE.HemisphereLight('#e5f5ff','#61704d',2.4));const sun=new THREE.DirectionalLight('#fff1cd',2.5);sun.position.set(-7,12,5);sc.add(sun);}
let renderer=null,scene=null,camera=null,bike=null,state=null,selected='bmx',last=0,frame=0,lights=true,gate=0,lapTime=0,best=Infinity,messageUntil=0,jump=false,audio=null,lastRattle=0;
const gates=[[45,-64],[94,-25],[75,46],[12,77],[-75,46],[-96,-25],[-45,-64],[0,-64]];
const route=[gates[7],...gates.slice(0,7)];
const curve=new THREE.CatmullRomCurve3(route.map(([x,z])=>V(x,0,z)),true,'centripetal');
const bumps=[[52,-61,1.45,7], [86,24,1.8,8],[-59,54,1.6,8],[-83,-38,1.25,7],[10,14,2.4,11],[-15,-8,1.8,9]];
function terrain(x,z){return bumps.reduce((y,[bx,bz,h,r])=>y+h*Math.exp(-((x-bx)**2+(z-bz)**2)/(r*r)),0);}
const inField=(x,z)=>Math.abs(x)<133&&Math.abs(z)<106;
const gateModels=[];
function buildWorld() {
  scene=new THREE.Scene();scene.background=new THREE.Color('#a9d8ed');scene.fog=new THREE.Fog('#a9d8ed',125,360);lightScene(scene);
  scene.add(new THREE.HemisphereLight('#b7e5ff','#90875e',.45));
  const ground=new THREE.PlaneGeometry(290,240,145,120);ground.rotateX(-Math.PI/2);
  const p=ground.attributes.position;const col=[];
  for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);p.setY(i,terrain(x,z));const c=new THREE.Color('#78965e').lerp(new THREE.Color('#9caa70'),.5+.4*Math.sin(x*.17)*Math.cos(z*.13));col.push(c.r,c.g,c.b);}
  ground.setAttribute('color',new THREE.Float32BufferAttribute(col,3));ground.computeVertexNormals();make(scene,ground,new THREE.MeshStandardMaterial({vertexColors:true,roughness:1}));
  const trackMat=mat('#b89a78');const edgeMat=mat('#e6c6a3');
  function ribbon(width,material,offset){const pos=[],idx=[];const N=400;
    for(let i=0;i<=N;i++){const t=i/N,c=curve.getPointAt(t),a=curve.getTangentAt(t);for(const n of [-1,1]){const x=c.x+n*a.z*width/2,z=c.z-n*a.x*width/2;pos.push(x,terrain(x,z)+offset,z);}if(i<N){const k=i*2; idx.push(k,k+1,k+2,k+1,k+3,k+2);}}
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();const mesh=make(scene,geo,material);mesh.material.side=THREE.DoubleSide;
  }ribbon(11,edgeMat,.025);ribbon(9,trackMat,.045);
  gateModels.length=0;
  for(let i=0;i<gates.length;i++){
    const [x,z]=gates[i],prev=gates[(i+7)%8],next=gates[(i+1)%8];
    const g=new THREE.Group();g.position.set(x,terrain(x,z),z);const dir=V(next[0]-prev[0],0,next[1]-prev[1]);g.rotation.y=Math.atan2(dir.x,dir.z);scene.add(g);
    const m=mat('#456c68');for(const s of [-1,1]){box(g,.25,3.8,.25,m,s*4.6,1.9,0);box(g,.47,.12,.47,dark,s*4.6,.06,0);}
    box(g,9.45,.42,.3,m,0,3.6,0);
    const label=document.createElement('canvas');label.width=128;label.height=64;const c=label.getContext('2d');c.fillStyle='#153739';c.fillRect(0,0,128,64);c.fillStyle='white';c.font='bold 44px sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(String(i+1),64,35);const tex=new THREE.CanvasTexture(label);tex.colorSpace=THREE.SRGBColorSpace;
    const sign=new THREE.Mesh(new THREE.PlaneGeometry(1.25,.62),new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}));sign.position.set(0,3.6,.18);g.add(sign);gateModels.push(m);
  }
  const trunk=mat('#6a533e'),leaf=[mat('#4b7353'),mat('#61815a'),mat('#3b6351')];let seed=327;
  const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<94;i++){
    let x=(rnd()-.5)*274,z=(rnd()-.5)*226;if(Math.abs(x)<121&&Math.abs(z)<93)continue;
    const y=terrain(x,z),h=4+rnd()*6;rod(scene,[x,y,z],[x,y+h*.63,z],.18,trunk);
    for(let j=0;j<3;j++){make(scene,new THREE.ConeGeometry(h*(.26-j*.045),h*.53,9),leaf[(i+j)%3],x,y+h*(.48+j*.22),z);}
  }
  const chargeMat=mat('#315962');box(scene,4,.2,4,chargeMat,-8,.1,-57);box(scene,.7,1.7,.45,chargeMat,-8,.9,-55);box(scene,.38,.30,.03,mat('#85e4c4'),-8,1.41,-54.76);
  // The park boundary is a fictional closed game track, not a road.
  const fence=mat('#d2c9b2');for(let x=-130;x<=130;x+=10){for(const z of [-106,106]){box(scene,.18,1.1,.18,fence,x,.55,z);if(x<130)box(scene,10,.12,.12,fence,x+5,.85,z);}}
  for(let z=-100;z<=100;z+=10){for(const x of [-133,133]){box(scene,.18,1.1,.18,fence,x,.55,z);if(z<100)box(scene,.12,.12,10,fence,x,.85,z+5);}}
  camera=new THREE.PerspectiveCamera(62,1,.1,450);
}
function previews(){
  for(const btn of document.querySelectorAll('.choice')){const s=specs(btn.dataset.id);btn.querySelector('small').textContent=s.top+' km/h · '+Math.round(s.range)+' km · '+s.capacity+' kWh';}
  const r=new THREE.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});r.setSize(300,165);r.setClearColor(0,0);r.setPixelRatio(1);
  for(const btn of document.querySelectorAll('.choice')){
    const id=btn.dataset.id;
    const sc=new THREE.Scene();lightScene(sc);const m=model(id,VEHICLES[id].color);sc.add(m);const cam=new THREE.PerspectiveCamera(34,300/165,.1,30);cam.position.set(3.9,1.9,2.4);cam.lookAt(0,.84,0);r.render(sc,cam);
    const c=btn.querySelector('canvas');c.width=300;c.height=165;c.getContext('2d').drawImage(r.domElement,0,0);
    dispose(m);
  }r.dispose();r.forceContextLoss();
}
function dispose(g){g.traverse(o=>{if(o.isMesh){o.geometry.dispose();}});for(const m of g.userData.materials||[])m.dispose();}
function select(id){selected=id;document.querySelectorAll('.choice').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.id===id)));$('#color').value=VEHICLES[id].color;}
function rebuild(){if(bike){scene.remove(bike);dispose(bike);}bike=model(selected,$('#color').value,$('#pads').checked);scene.add(bike);if(state)bike.position.set(state.x,terrain(state.x,state.z)+state.air,state.z);}
function start(){
  try{
    if(!renderer){renderer=new THREE.WebGLRenderer({canvas:$('#world'),antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7));buildWorld();}
    $('#start').hidden=true;$('#game').hidden=false;$('#settings').hidden=true;$('#error').hidden=true;
    resize();state=newRide(selected);gate=0;lapTime=0;best=Infinity;lights=true;$('#lights').setAttribute('aria-pressed','true');$('#gameColor').value=$('#color').value;$('#gamePads').checked=$('#pads').checked;rebuild();resetCamera();$('#rideName').textContent=VEHICLES[selected].label;updateHud();last=performance.now();cancelAnimationFrame(frame);frame=requestAnimationFrame(loop);announce('Aja vihreän portin läpi.');
  }catch(e){$('#start').hidden=false;$('#game').hidden=true;$('#error').textContent='3D-ajotesti ei käynnistynyt tässä selaimessa: '+e.message;$('#error').hidden=false;console.error(e);}
}
function resize(){if(!renderer||$('#game').hidden)return;renderer.setSize(innerWidth,innerHeight,false);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();}
function resetCamera(){camera.position.set(state.x-Math.sin(state.yaw)*7,terrain(state.x,state.z)+4,state.z-Math.cos(state.yaw)*7);camera.lookAt(state.x,1.2,state.z);}
const keys=new Set(),holds=new Map();
function driving(k){return keys.has(k);}
function active(s){return [...holds.values()].includes(s);}
function release(){keys.clear();holds.clear();jump=false;document.querySelectorAll('[data-hold]').forEach(x=>x.classList.remove('active'));}
function cycle(){if(state)state.mode=(state.mode+1)%4;}
function toggleLights(){lights=!lights;$('#lights').setAttribute('aria-pressed',String(lights));announce(lights?'Valot päällä':'Valot pois');}
function sound(short=false){
  try{audio ||= new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')void audio.resume();
    const o=audio.createOscillator(),gain=audio.createGain();o.type='triangle';o.frequency.setValueAtTime(short?125:430,audio.currentTime);o.frequency.exponentialRampToValueAtTime(70,audio.currentTime+.065);gain.gain.setValueAtTime(short?.017:.08,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.075);o.connect(gain);gain.connect(audio.destination);o.start();o.stop(audio.currentTime+.08);
  }catch{}
}
function announce(t){$('#message').textContent=t;$('#message').hidden=false;messageUntil=performance.now()+2400;}
function updateHud(){
  $('#speed').textContent=Math.round(Math.abs(state.speed)*3.6);$('#batteryPct').textContent=Math.round(state.battery)+' %';$('#battery').style.width=state.battery+'%';
  $('#distance').textContent=Math.round(state.distance)+' m';$('#mode').textContent=MODES[state.mode]+' · '+(state.mode+1)+'/4';
  $('#lap').textContent='Portti '+(gate+1)+'/8 · '+formatTime(lapTime)+(Number.isFinite(best)?' | enn. '+formatTime(best):'');
}
function loop(now){
  if($('#game').hidden||!state)return;const dt=Math.min(.05,Math.max(0,(now-last)/1000));last=now;
  if($('#settings').hidden){
    const up=driving('KeyW')||driving('ArrowUp')||active('up'),down=driving('KeyS')||driving('ArrowDown')||active('down');
    const left=driving('KeyA')||driving('ArrowLeft')||active('left'),right=driving('KeyD')||driving('ArrowRight')||active('right');
    const steer=Number(left)-Number(right);
    stepRide(state,{throttle:Number(up)-Number(down),steer,jump},dt,inField);jump=false;
    lapTime+=dt;if(gateReached(state,gates[gate],6.1)){gate++;if(gate===gates.length){gate=0;best=Math.min(best,lapTime);announce('Kierros '+formatTime(lapTime)+'!');lapTime=0;}else announce('Portti '+gate+'/8');}
    bike.position.set(state.x,terrain(state.x,state.z)+state.air+.026,state.z);bike.rotation.y=state.yaw;bike.userData.move(state.speed,steer,dt,lights,state.air);
    const distance=7+Math.min(3,Math.abs(state.speed)*.12),target=V(state.x-Math.sin(state.yaw)*distance,terrain(state.x,state.z)+3.6+state.air*.35,state.z-Math.cos(state.yaw)*distance);
    target.y=Math.max(target.y,terrain(target.x,target.z)+1.4);camera.position.lerp(target,1-Math.exp(-dt*5));camera.lookAt(state.x,terrain(state.x,state.z)+1.25+state.air*.7,state.z);
    gateModels.forEach((m,i)=>{m.color.set(i===gate?'#50d5a2':'#456c68');m.emissive.set(i===gate?'#26896b':'#000');m.emissiveIntensity=i===gate?.5:0});
    if($('#rattle').checked&&Math.abs(state.speed)>2&&now-lastRattle>Math.max(65,450/Math.abs(state.speed))){sound(true);lastRattle=now;}
    updateHud();
  }
  if(now>messageUntil)$('#message').hidden=true;renderer.render(scene,camera);frame=requestAnimationFrame(loop);
}
document.querySelectorAll('.choice').forEach(b=>b.addEventListener('click',()=>select(b.dataset.id)));
$('#play').onclick=start;
for(const b of document.querySelectorAll('[data-hold]')){
  b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);holds.set(e.pointerId,b.dataset.hold);b.classList.add('active');};
  const end=e=>{holds.delete(e.pointerId);b.classList.toggle('active',active(b.dataset.hold));};b.onpointerup=end;b.onpointercancel=end;b.onlostpointercapture=end;
}
window.addEventListener('keydown',e=>{if($('#game').hidden||!$('#settings').hidden)return;if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys.add(e.code);if(!e.repeat){if(e.code==='ShiftLeft'||e.code==='ShiftRight')cycle();if(e.code==='Space')jump=true;if(e.code==='KeyL')toggleLights();}});
window.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',release);window.addEventListener('resize',resize);
$('#gear').onclick=cycle;$('#jump').onclick=()=>jump=true;$('#lights').onclick=toggleLights;$('#bell').onclick=()=>sound();
$('#menu').onclick=()=>{release();$('#settings').hidden=false;};$('#resume').onclick=()=>{$('#settings').hidden=true;};
$('#gameColor').oninput=e=>{$('#color').value=e.target.value;rebuild();};$('#gamePads').onchange=e=>{$('#pads').checked=e.target.checked;rebuild();};
$('#charge').onclick=()=>{recharge(state);updateHud();announce('Akku ladattu');};$('#restart').onclick=()=>{state=newRide(selected);gate=0;lapTime=0;rebuild();resetCamera();updateHud();$('#settings').hidden=true;};$('#back').onclick=()=>{cancelAnimationFrame(frame);release();$('#game').hidden=true;$('#start').hidden=false;};
try{previews();}catch(e){console.warn('Ajoneuvojen esikatselu ei käynnistynyt',e);}

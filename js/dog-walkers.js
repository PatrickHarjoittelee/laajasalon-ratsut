import { walkCycle } from './walk-cycle.mjs';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { attachFall,clearFall,fallPose } from './contact-fall.mjs';
import { dogWalkIndex, dogWalkPose, dogWalkPoseValid, validateDogWalkRoute, dogWalkClock } from './dog-walker-routes.mjs';

const distance=(a,b)=>Math.hypot(a.x-b.x,a.n-b.n);
function geometry(material,parts) {
  const gs=[];
  for(const [shape,c,s,p,rx=0,rz=0] of parts) {
    const g=shape==='box'?new THREE.BoxGeometry(1,1,1):new THREE.SphereGeometry(1,8,5);
    g.scale(...s);g.rotateX(rx);g.rotateZ(rz);g.translate(...p);
    const color=new THREE.Color(c),cols=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<cols.length;i+=3){cols[i]=color.r;cols[i+1]=color.g;cols[i+2]=color.b;}
    g.setAttribute('color',new THREE.BufferAttribute(cols,3));gs.push(g);
  }
  const g=mergeGeometries(gs,false);gs.forEach(v=>v.dispose());return new THREE.Mesh(g,material);
}
const ell=(c,s,p,rx=0,rz=0)=>['ell',c,s,p,rx,rz];
const box=(c,s,p,rx=0,rz=0)=>['box',c,s,p,rx,rz];
function limb(root,mat,origin,parts) {
  const g=new THREE.Group();g.position.set(...origin);g.add(geometry(mat,parts));root.add(g);return g;
}
function makeWalker(scene,i) {
  const mat=new THREE.MeshLambertMaterial({vertexColors:true}),g=new THREE.Group(),dog=new THREE.Group();
  g.name='Koiranulkoiluttaja';g.rotation.order='YXZ';dog.name='Talutettava koira';
  const shirts=['#c04d54','#4b7196','#727e4d','#a05d32','#8296ad','#635477','#cfaf52'];
  const skins=['#dfad8d','#bb875f','#e8c69f','#986345'];
  const hairs=['#513929','#302820','#b68c55','#753f2e'];
  const pant=['#333a51','#4d545c','#736452'][i%3],shirt=shirts[i%shirts.length],skin=skins[i%4],hair=hairs[(i+2)%4];
  const humanBody=new THREE.Group();g.add(humanBody);
  humanBody.add(geometry(mat,[
    ell(pant,[.17,.13,.105],[0,.85,0]),ell(shirt,[.19,.28,.13],[0,1.14,0]),ell(shirt,[.21,.09,.13],[0,1.33,0]),
    ell(skin,[.055,.075,.052],[0,1.45,.013]),ell(skin,[.12,.15,.116],[0,1.59,0]),ell(hair,[.125,.079,.12],[0,1.67,-.01]),
    ell(hair,[.035,.10,.045],[-.10,1.58,-.025]),ell(hair,[.035,.10,.045],[.10,1.58,-.025]),
    ell('#302725',[.012,.013,.008],[-.04,1.60,.11]),ell('#302725',[.012,.013,.008],[.04,1.60,.11]),
    ell(skin,[.023,.022,.025],[0,1.57,.121]),ell('#91615b',[.024,.007,.008],[0,1.54,.108]),
    ...(i%3===0?[ell(hair,[.065,.13,.06],[0,1.49,-.13])]:[]),
  ]));
  const legs=[-1,1].map(s=>limb(humanBody,mat,[s*.085,.87,0],[ell(pant,[.075,.24,.077],[0,-.20,0])]));
  const shins=legs.map(leg=>limb(leg,mat,[0,-.4,0],[ell(pant,[.06,.232,.062],[0,-.19,0])]));
  const feet=shins.map(shin=>limb(shin,mat,[0,-.41,0],[ell('#303137',[.066,.058,.113],[0,0,.052])]));
  const walk=walkCycle({legs,shins,feet,body:humanBody,seed:i*.215});
  const arms=[-1,1].map(s=>limb(humanBody,mat,[s*.195,1.31,0],[ell(shirt,[.065,.18,.065],[s*.02,-.14,0]),ell(shirt,[.051,.15,.052],[s*.03,-.35,.035]),ell(skin,[.044,.052,.044],[s*.03,-.49,.065])]));
  // Original Labrador, shepherd and smaller terrier silhouettes. Meshes are
  // deliberately low-poly; differently coloured collars identify the lead point.
  const coats=[['#282524','#302d29','#1f1b1b'],['#b78955','#e0bf8a','#68492e'],['#875d39','#b98451','#2d2726'],['#eee2cb','#fbf0df','#b67a46']];
  const [coat,light,ear]=coats[i%coats.length],size=[1,1.06,1.13,.68][i%4];
  const collar=['#c34b3c','#3574a3','#48a67a','#cfad45'][i%4];
  const dogBody=new THREE.Group();dog.add(dogBody);dog.scale.setScalar(size);
  const floppy=i%4!==2;
  dogBody.add(geometry(mat,[
    ell(coat,[.155,.185,.34],[0,.53,-.045]),ell(coat,[.16,.19,.15],[0,.55,.23]),ell(light,[.128,.13,.13],[0,.51,.245]),
    ell(coat,[.135,.19,.135],[0,.69,.27],.33),ell(coat,[.145,.135,.17],[0,.79,.38]),
    ell(light,[.108,.078,.145],[0,.732,.53]),ell('#21201e',[.067,.044,.036],[0,.752,.654]),
    ell('#171717',[.019,.018,.015],[-.104,.815,.492]),ell('#171717',[.019,.018,.015],[.104,.815,.492]),
    ell(collar,[.139,.035,.136],[0,.683,.285],.25),ell('#c5b98b',[.024,.026,.008],[0,.645,.419]),
    ...[-1,1].map(s=>ell(ear,floppy?[.052,.122,.075]:[.052,.12,.064],[s*.125,floppy?.76:.928,.33],0,s*(floppy?.14:-.17))),
  ]));
  const paws=[];
  for(const z of [-.24,.23])for(const s of [-1,1])paws.push(limb(dogBody,mat,[s*.108,.48,z],[ell(coat,[.062,.17,.065],[0,-.14,0]),ell(light,[.047,.09,.045],[0,-.37,.018]),ell(coat,[.059,.043,.082],[0,-.435,.045])]));
  const tail=limb(dogBody,mat,[0,.57,-.33],[ell(coat,[.048,.06,.22],[0,.09,-.17],.48)]);
  const leashMat=new THREE.MeshLambertMaterial({color:'#3e3531'}),leash=new THREE.Mesh(new THREE.CylinderGeometry(.013,.013,1,5),leashMat);leash.name='Koiran talutushihna';
  scene.add(g,dog,leash);
  const hand=new THREE.Vector3(),clip=new THREE.Vector3(),v=new THREE.Vector3(),direction=new THREE.Vector3(),up=new THREE.Vector3(0,1,0);
  const actor={kind:'pedestrian',group:g,material:mat,dog,leash,route:null,elapsed:0,speed:1.04+(i%4)*.08,offset:0,phase:i*1.35,
    hide(){g.visible=dog.visible=leash.visible=false;},
    draw(dt,p,d,py,dy,alpha,f={roll:0,lift:0}){
      g.position.set(p.x,py+f.lift,-p.n);g.rotation.y=p.heading;g.rotation.z=f.roll;dog.position.set(d.x,dy,-d.n);dog.rotation.y=d.heading;
      const {arm}=walk(this.speed,dt);
      arms[0].rotation.x=arm;arms[1].rotation.x=-.59;
      this.phase+=dt*(2+this.speed*3.6);
      for(let j=0;j<paws.length;j++)paws[j].rotation.x=Math.sin(this.phase*1.35+((j===0||j===3)?0:Math.PI))*.34;
      dogBody.position.y=Math.abs(Math.sin(this.phase*1.35))*.015;tail.rotation.y=Math.sin(this.phase*2.7)*.4;
      g.updateMatrixWorld(true);dog.updateMatrixWorld(true);
      arms[1].localToWorld(hand.set(.03,-.49,.065));dogBody.localToWorld(clip.set(0,.683,.285));
      v.subVectors(clip,hand);leash.position.copy(hand).addScaledVector(v,.5);leash.quaternion.setFromUnitVectors(up,direction.copy(v).normalize());leash.scale.y=v.length();
      for(const m of [mat,leashMat]){const tr=alpha<.995;if(m.transparent!==tr){m.transparent=tr;m.depthWrite=!tr;m.needsUpdate=true;}m.opacity=alpha;}
      g.visible=dog.visible=leash.visible=true;
    }
  };actor.hide();return attachFall(actor);
}

export function createDogWalkers(scene,world,data,{lite=false}={}) {
  const index=dogWalkIndex(data),usable=!!world?.walkable&&!data.demo&&index.routes.length>0;
  const actors=usable?Array.from({length:lite?4:7},(_,i)=>makeWalker(scene,i)):[];
  const cached=new Map(),range=185;
  let check=0;
  function assign(viewer) {
    for(const a of actors)if(a.route&&distance(a.route,viewer)>range+35){a.route=null;a.hide();clearFall(a);}
    const taken=actors.flatMap(a=>a.route?[a.route]:[]);
    const candidates=index.near(viewer,range);
    let attempts=0;
    for(let i=0;i<actors.length;i++) {
      const a=actors[i];if(a.route)continue;
      for(const r of candidates) {
        if(taken.some(t=>t.id===r.id||distance(t,r)<28))continue;
        let t=cached.get(r.id);
        if(t===undefined) {
          if(attempts>=16)break;attempts++;
          t=validateDogWalkRoute(world,index,r,r.id%2?1:-1)||validateDogWalkRoute(world,index,r,r.id%2?-1:1);
          cached.set(r.id,t);
        }
        if(!t)continue;
        a.route=t;a.elapsed=0;a.offset=(t.hi-t.lo)/a.speed*(.27+.11*(r.id%5));taken.push(t);break;
      }
    }
  }
  return {actors,index,update(dt,viewer){
    if(!viewer){for(const a of actors)a.hide();return;}
    dt=Math.max(0,Math.min(.1,dt));check-=dt;
    if(check<=0||actors.some(a=>a.route&&distance(a.route,viewer)>range+50)){assign(viewer);check=.8;}
    for(const a of actors) {
      if(!a.route||distance(a.route,viewer)>range){a.hide();continue;}
      const reacting=!!a.fall;
      if(!reacting)a.elapsed+=dt;
      const c=dogWalkClock(a.route,a.elapsed,a.speed,a.offset),pose=dogWalkPose(a.route,c.travel,a.route.dir);
      const {person:p,dog:d}=pose;
      if(c.alpha<.02||distance(p,viewer)>range||!dogWalkPoseValid(world,index,pose)){a.hide();continue;}
      const h=q=>Math.max(world.heightAt(q.x,q.n),world.roadHeightAt(q.x,q.n))+.025;
      a.draw(reacting?0:dt,p,d,h(p),h(d),c.alpha,fallPose(a,dt));
    }
  }};
}

// Fictional LC Talli grazing paddocks on open game terrain in Stansvik.
// Relative locations tested on the packed map, but validated again if the
// source map or the chosen LC site changes. Never flatten land or remove roads.
import * as THREE from 'three';
import { pip } from './geo.js';
import { createHorse, encodeLook } from './lumi.js';

const layouts = [
  [-5, -63, 30, 22, 'north', 2],
  [55, -23, 16, 22, 'west', 2],
  [-53, -55, 20, 14, 'north', 1],
];
const looks = [
  {breed:0, coat:'#ad6437', mane:2, face:1, socks:1},
  {breed:7, coat:'#68402b', mane:1, face:2, socks:2},
  {breed:3, coat:'#c9c4bd', mane:5, face:0, socks:0, pat:1},
  {breed:5, coat:'#1e1a19', mane:1, face:0, socks:0},
  {breed:2, coat:'#bd9a65', mane:0, face:1, socks:2, body:3},
];

function rnd(seed) {
  return () => {seed = Math.imul(1664525, seed) + 1013904223 | 0; return (seed >>> 0) / 4294967296;};
}
function nearRoad(data, site) {
  const segments = [];
  for (const r of data.roads || []) for (let i=1;i<r.pts.length;i++) {
    const [a,b]=[r.pts[i-1],r.pts[i]];
    if (Math.min(a[0],b[0])>site.cx+90 || Math.max(a[0],b[0])<site.cx-90 ||
        Math.min(a[1],b[1])>site.cn+90 || Math.max(a[1],b[1])<site.cn-90) continue;
    segments.push([a,b,r.w/2+1.5]);
  }
  return (x,n)=>segments.some(([a,b,r])=>{
    if (x<Math.min(a[0],b[0])-r || x>Math.max(a[0],b[0])+r ||
        n<Math.min(a[1],b[1])-r || n>Math.max(a[1],b[1])+r) return false;
    const dx=b[0]-a[0],dn=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(n-a[1])*dn)/(dx*dx+dn*dn||1)));
    return Math.hypot(x-a[0]-dx*t,n-a[1]-dn*t)<r;
  });
}
export function planPaddocks(world, data, site) {
  if (!site || data.demo) return [];
  const roadNear=nearRoad(data,site);
  const trees=(data.trees||[]).filter(([x,n])=>Math.hypot(x-site.cx,n-site.cn)<100);
  const woods=(data.wood||[]).filter(p=>p.some(([x,n])=>Math.hypot(x-site.cx,n-site.cn)<130));
  const usable=(x,n)=>world.onLand(x,n) && !world.inWater(x,n) &&
    world.walkable(x,n,1.3) && world.flora.free(x,n,1) && !!world.flora.grassAt(x,n) &&
    !roadNear(x,n) && !trees.some(([a,b])=>Math.hypot(x-a,n-b)<3) && !woods.some(p=>pip(x,n,p));
  const out=[];
  for(const [dx,dn,w,h,side,count] of layouts) {
    const x0=site.cx+dx,n0=site.cn+dn,x1=x0+w,n1=n0+h;
    let valid=true,min=Infinity,max=-Infinity;
    for(let i=0;i<=w&&valid;i++)for(let j=0;j<=h;j++) {
      const x=x0+i,n=n0+j,y=world.heightAt(x,n);
      if(!usable(x,n)||!Number.isFinite(y)){valid=false;break;}
      min=Math.min(min,y);max=Math.max(max,y);
    }
    const gate=side==='north'?{x:(x0+x1)/2,n:n1,dx:0,dn:1}:{x:x0,n:(n0+n1)/2,dx:-1,dn:0};
    // Open 4.5 m entrance, on the side facing the yard.
    for(let i=1;i<=3&&valid;i++) {
      if(!world.walkable(gate.x+gate.dx*i,gate.n+gate.dn*i,1.3) || world.inWater(gate.x+gate.dx*i,gate.n+gate.dn*i))valid=false;
    }
    if(valid&&max-min<=2.5)out.push({x0,x1,n0,n1,gate,side,count});
  }
  return out;
}
export function buildLcPaddocks(scene, world, data, site) {
  const pens=planPaddocks(world,data,site), horses=[], clearings=[], blockers=[];
  const random=rnd(61225), boxes=[], color=new THREE.Color();
  const upright=new THREE.Vector3(0,1,0), a=new THREE.Vector3(), b=new THREE.Vector3(),mid=new THREE.Vector3(),quat=new THREE.Quaternion(),m=new THREE.Matrix4(),scale=new THREE.Vector3();
  const box=(x,y,n,sx,sy,sz,c,q)=>{boxes.push({matrix:new THREE.Matrix4().compose(new THREE.Vector3(x,y,-n),q||new THREE.Quaternion(),new THREE.Vector3(sx,sy,sz)),color:c});};
  const H=(x,n)=>world.heightAt(x,n);
  const post=(x,n,gate=false)=>box(x,H(x,n)+.56,n,gate?.22:.15,1.35,gate?.22:.15,'#89643d');
  const rail=(x,n,X,N,y,c='#b18b5c')=>{
    a.set(x,H(x,n)+y,-n);b.set(X,H(X,N)+y,-N);mid.copy(a).add(b).multiplyScalar(.5);
    const length=a.distanceTo(b);if(length<.01)return;
    quat.setFromUnitVectors(upright,b.sub(a).normalize());
    m.compose(mid,quat,scale.set(.12,length+.08,.11));boxes.push({matrix:m.clone(),color:c});
  };
  const segment=(x,n,X,N)=>{
    if(Math.hypot(x-X,n-N)<.1)return;
    const steps=Math.ceil(Math.hypot(x-X,n-N)/2.6);
    for(let i=0;i<steps;i++){
      const ax=x+(X-x)*i/steps,an=n+(N-n)*i/steps,bx=x+(X-x)*(i+1)/steps,bn=n+(N-n)*(i+1)/steps;
      post(ax,an);for(const y of [.42,.78,1.12])rail(ax,an,bx,bn,y);
    }
    post(X,N);
    blockers.push([Math.min(x,X)-.12,Math.min(n,N)-.12,Math.max(x,X)+.12,Math.max(n,N)+.12]);
  };
  for (const p of pens) {
    const {x0,n0,x1,n1,gate,side}=p, gap=2.25;
    segment(x0,n0,x1,n0);segment(x1,n0,x1,n1);
    if(side==='north'){segment(x0,n1,gate.x-gap,n1);segment(gate.x+gap,n1,x1,n1);segment(x0,n0,x0,n1);}
    else{segment(x0,n0,x0,gate.n-gap);segment(x0,gate.n+gap,x0,n1);segment(x0,n1,x1,n1);}
    // The oak gate is visibly swung inward alongside the fence; no invisible
    // barrier in the entrance. Hinges are reinforced posts at each side.
    const gx=gate.x+(side==='north'?-gap:0),gn=gate.n+(side==='west'?-gap:0);
    post(gx,gn,true);post(gate.x+(side==='north'?gap:0),gate.n+(side==='west'?gap:0),true);
    const ox=gx-gate.dx*.35, on=gn-gate.dn*.35;
    const tx=ox-gate.dx*4.3,tn=on-gate.dn*4.3;
    post(tx,tn,true);for(const y of [.42,.78,1.12])rail(ox,on,tx,tn,y,'#977448');
    blockers.push([Math.min(ox,tx)-.12,Math.min(on,tn)-.12,Math.max(ox,tx)+.12,Math.max(on,tn)+.12]);
    // Clear only the planned grass rectangle (including fence edges), not
    // surrounding park trees. Grass itself is still generated as before.
    for(let x=x0;x<=x1;x+=4)for(let n=n0;n<=n1;n+=4)clearings.push([Math.min(x+2,x1),Math.min(n+2,n1),3]);
    const spots=[];
    for(let i=0;i<p.count;i++){
      // Seeded irregular positions with generous room for the head and tail.
      for(let attempt=0;attempt<80;attempt++){
        const x=x0+4+random()*(x1-x0-8),n=n0+4+random()*(n1-n0-8);
        if(Math.hypot(x-gate.x,n-gate.n)<6 || spots.some(h=>Math.hypot(x-h.x,n-h.n)<6))continue;
        if(blockers.some(f=>Math.hypot(Math.max(f[0]-x,0,x-f[2]),Math.max(f[1]-n,0,n-f[3]))<2.4))continue;
        if(!world.walkable(x,n,1.6))continue;
        spots.push({x,n});break;
      }
    }
    for (const {x,n} of spots) {
      const L=looks[horses.length%looks.length],look=encodeLook({face:0,socks:0,body:0,mane:0,...L});
      const horse=createHorse({coat:L.coat,look,withRider:false});
      const yaw=random()*Math.PI*2,y=H(x,n);
      horse.group.position.set(x,y,-n);horse.group.rotation.y=yaw;
      horse.group.name='Tarhahevonen';
      // Ground correction for idle/grazing hoof positions on the slope.
      const k=horse.group.scale.x;
      const ground=(dx,dz)=> (H(x+(dx*Math.cos(yaw)+dz*Math.sin(yaw))*k,n-(-dx*Math.sin(yaw)+dz*Math.cos(yaw))*k)-y)/k;
      if(horses.length%2===0)horse.play('Laidunnus');
      horse.animate(0,.1+random()*3,0,0,ground);
      horse.group.visible=false;scene.add(horse.group);
      horses.push({horse,x,n,ground,yaw});
      // Standing loose horses are not an interactive combat or fine target.
      blockers.push([x-1.6,n-1.6,x+1.6,n+1.6]);
    }
  }
  if(boxes.length){
    const mesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshLambertMaterial(),boxes.length);
    boxes.forEach((v,i)=>{mesh.setMatrixAt(i,v.matrix);mesh.setColorAt(i,color.set(v.color));});
    mesh.computeBoundingSphere();mesh.name='LC Talli – ulkotarhat';mesh.castShadow=true;mesh.receiveShadow=true;scene.add(mesh);
  }
  world.addBlockers(blockers);
  let frame=0;
  return {pens,horses,clearings,blockers,update(dt,player) {
    // At distance, stop skinning completely. Near the player update on a
    // roughly 30 Hz cadence, preserving animation time across frame rates.
    frame+=dt;
    const tick=frame>=1/30;
    for(const h of horses) {
      h.horse.group.visible=Math.hypot(player.x-h.x,player.n-h.n)<180;
      if(h.horse.group.visible&&tick)h.horse.animate(0,Math.min(frame,.1),0,0,h.ground);
    }
    if(tick)frame=0;
  }};
}

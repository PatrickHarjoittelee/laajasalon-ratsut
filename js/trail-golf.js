import * as THREE from 'three';
import { pip } from './geo.js';
import { AITTASAARI_TRAIL } from './aittasaari-trail.mjs';

// Decorative golf course, not a simulator of the actual hole arrangement.
export function paintTrailGolf(poly) {
  const g=AITTASAARI_TRAIL.golf;
  if(!g)return;
  poly(g.outer,'#83ba63');
  for(const p of g.holes)poly(p,'#6aa561');
  poly(g.rock.poly,'#96938b');
  for(const hole of g.layout || []){
    const tee=hole.tee,green=hole.green;
    if(!tee||!green)continue;
    const dx=green[0]-tee[0],dn=green[1]-tee[1],d=Math.hypot(dx,dn)||1;
    const ux=-dn/d,un=dx/d,wx=dx/d,wn=dn/d;
    const ellipse=(c,a,b)=>Array.from({length:24},(_,j)=>{
      const t=j*Math.PI/12;return [c[0]+wx*a*Math.cos(t)+ux*b*Math.sin(t),c[1]+wn*a*Math.cos(t)+un*b*Math.sin(t)];
    });
    const allowed=p=>p.every(([x,n])=>pip(x,n,g.outer)&&!g.holes.some(q=>pip(x,n,q)));
    for(let i=0;i<5;i++){
      const c=[tee[0]+dx*(i+.5)/5,tee[1]+dn*(i+.5)/5], p=ellipse(c,d/9,5);
      if(allowed(p))poly(p,i%2?'#8dc86c':'#93cd72');
    }
    const p=ellipse(green,5.5,4.2);if(allowed(p))poly(p,'#b3d783');
    const bunker=ellipse([green[0]+ux*7,green[1]+un*7],3.7,2.1);if(allowed(bunker))poly(bunker,'#d7c89b');
  }
}
export function buildTrailGolf(scene,world) {
  const golf=AITTASAARI_TRAIL.golf;
  const group=new THREE.Group();group.name='Aittasaaren golfkentän pelilliset liput';
  for(const h of golf?.layout || []){
    if(!h.green)continue;
    const [x,n]=h.green;
    if(!world.onLand(x,n)||!world.walkable(x,n,.25))continue;
    const pole=new THREE.Mesh(new THREE.CylinderGeometry(.035,.035,1.8,7),new THREE.MeshLambertMaterial({color:'#fff4e0'}));
    pole.position.set(x,world.heightAt(x,n)+.9,-n);
    const flag=new THREE.Mesh(new THREE.PlaneGeometry(.55,.32),new THREE.MeshLambertMaterial({color:'#e74639',side:THREE.DoubleSide}));
    flag.position.set(x+.275,world.heightAt(x,n)+1.62,-n);group.add(pole,flag);
    const cup=new THREE.Mesh(new THREE.CircleGeometry(.08,12),new THREE.MeshBasicMaterial({color:'#353e2c',polygonOffset:true,polygonOffsetFactor:-8}));
    cup.rotation.x=-Math.PI/2;cup.position.set(x,world.heightAt(x,n)+.07,-n);group.add(cup);
  }
  scene.add(group);return group;
}

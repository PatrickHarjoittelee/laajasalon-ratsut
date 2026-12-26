import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {readFileSync} from 'node:fs';
registerHooks({resolve(s,c,next){return next(s==='three'?new URL('../vendor/three.module.js',import.meta.url).href:s.startsWith('three/addons/')?new URL('../vendor/addons/'+s.slice(13),import.meta.url).href:s,c);}});
const {Scene,Vector3}=await import('three');
const {buildWorld}=await import('../js/world.js');
const {readWestMap,appendWest,extendElevation}=await import('../js/west-map.mjs');
const {planLcTalli}=await import('../js/lctalli.js');
const {ridingSupport}=await import('../js/hoof-ground.mjs');
const j=name=>JSON.parse(readFileSync(new URL('../data/'+name,import.meta.url)));
globalThis.document={createElement:()=>({getContext:()=>new Proxy({}, {get:(_,k)=>k==='getImageData'?()=>({data:new Uint8ClampedArray(0)}):()=>{}})})};
 const west=await readWestMap(f=>Promise.resolve(j('west/'+f))),data=appendWest(j('laajasalo.json'),west);
 const elev=j('elevation.json'),raw=readFileSync(new URL('../data/elevation.bin',import.meta.url));
 elev.vals=new Int16Array(raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.length));
 data.elev=extendElevation(elev,west);data.reserve=[planLcTalli(data)];data.built=j('rakennettu.json');data.fences=j('fences.json').fences;data.marine=j('marinas.json');
 const scene=new Scene(),world=buildWorld(scene,data,{lite:true}),mall=world.schools;

const {schoolInteraction}=await import('../js/school.js');
const {SCHOOL_SITES}=await import('../js/school-sites.mjs');
const failures=[];
for(const m of mall){
 const {door,layout}=m.plan,p=door.point,o=door.out;
 let prev=null,maxRise=0,blocked=[];
 for(let a=m.rampLen+.2;a>=-1.0;a-=.2){const x=p[0]+o[0]*a,n=p[1]+o[1]*a,y=ridingSupport(world,x,n);if(prev!==null)maxRise=Math.max(maxRise,Math.abs(y-prev));prev=y;if(!world.walkable(x,n,.35))blocked.push(a);}
 // The fitted school has a direct path from exterior door into the
 // classroom door. Sample it densely using the actual world collider.
 const walkLine=(a,b)=>{const len=Math.hypot(b.x-a.x,b.n-a.n);for(let t=0;t<=1.00001;t+=Math.min(.5,.3/Math.max(1,len))){if(!world.walkable(a.x+(b.x-a.x)*t,a.n+(b.n-a.n)*t,.35))return false;}return true;};
 const roomGate={x:layout.door[0],n:layout.door[1]},start={x:p[0]-o[0]*1.2,n:p[1]-o[1]*1.2},roomEntry=layout.at(0,-layout.l/2+.6),outside=layout.at(0,-layout.l/2-1),approach=walkLine(start,{x:outside[0],n:outside[1]})&&walkLine({x:outside[0],n:outside[1]},roomGate)&&walkLine(roomGate,{x:roomEntry[0],n:roomEntry[1]});
 // Connected grid within the compact classroom only (avoids repeatedly
 // searching the entire real neighborhood for every one of the seats).
 const origin={x:roomEntry[0],n:roomEntry[1]},queue=[[0,0]],seen=new Set(),walkable=[],step=.45;
 for(let i=0;i<queue.length;i++){
  const [x,n]=queue[i],px=origin.x+x*step,pn=origin.n+n*step,k=x+':'+n,dx=px-layout.center[0],dn=pn-layout.center[1],u=dx*Math.cos(layout.angle)+dn*Math.sin(layout.angle),v=-dx*Math.sin(layout.angle)+dn*Math.cos(layout.angle);
  if(seen.has(k))continue;seen.add(k);
  if(Math.abs(u)>layout.w/2||Math.abs(v)>layout.l/2||!world.walkable(px,pn,.35))continue;
  walkable.push([px,pn]);for(const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]])if(!seen.has((x+a)+':'+(n+b)))queue.push([x+a,n+b]);
 }
 const reachable=q=>walkable.some(p=>Math.hypot(p[0]-q.x,p[1]-q.n)<.65);
 const seats=m.desks.filter(d=>world.walkable(d.x,d.n,.35)&&reachable(d)&&schoolInteraction(m,d,{})?.desk?.id===d.id&&!world.rideable(d.x,d.n,.9)).length;
 const hitchOK=m.hitchValid&&world.onLand(m.hitch.x,m.hitch.n)&&world.walkable(m.hitch.x,m.hitch.n,.35)&&world.rideable(m.hitch.x,m.hitch.n,.9);
 assert.equal(world.schoolAt(m.desks[0].x,m.desks[0].n),m);
 assert.equal(world.schoolAt(m.hitch.x,m.hitch.n),null);
 assert.equal(schoolInteraction(m,m.hitch,{...m.hitch})?.type,'tie');
 assert.equal(schoolInteraction(m,m.hitch,{...m.hitch,tiedSchool:m.id})?.type,'untie');
 assert.equal(schoolInteraction(m,m.hitch,{...m.hitch,tiedSchool:'other'})?.type,'guide');
 assert.equal(schoolInteraction(m,m.desks[0],null)?.type,'guide');
 assert.equal(schoolInteraction(m,m.desks[0],{seat:true})?.type,'stand');
 const roof=m.root.getObjectByName(m.name+' katto'),lamp=m.root.children.find(o=>o.isPointLight);
 m.update(.1,m.desks[0],m.desks[0],new Vector3(m.hitch.x,m.floor+1,-m.hitch.n));
 assert.equal(roof.visible,false);assert.equal(lamp.visible,true);
 m.update(.1,m.hitch,m.hitch);assert.equal(roof.visible,true);assert.equal(lamp.visible,false);
 let vertices=0,meshes=0;m.root.traverse(o=>{if(o.isMesh){vertices+=o.geometry.attributes.position.count;meshes++;}});
 console.log(m.id,'hitch',hitchOK,'approach',approach,'seats',seats+'/'+m.desks.length,'ramp',maxRise.toFixed(2),'blocked',blocked.length,'entry',m.plan.door.point.map(x=>x.toFixed(2)).join(','),'geom',vertices,meshes);
 if(!hitchOK||!approach||seats!==m.desks.length||blocked.length||maxRise>.22)failures.push(m.id);
}
console.log('TOTAL',mall.length,'configured',SCHOOL_SITES.length,'failures',failures);

assert.equal(mall.length,SCHOOL_SITES.length,'all configured schools built');
assert.deepEqual(failures,[],'schools with inaccessible entry/hitch/classroom');
// The procedural fallback also supplies an interactive school when offline.
const {makeDemo}=await import('../js/demo.js');
const {parse}=await import('../js/geo.js');
const dm=makeDemo(),demoData=parse(dm.main,dm.coast);demoData.demo=true;
const demoWorld=buildWorld(new Scene(),demoData,{lite:true}),demo=demoWorld.schools[0];
assert.ok(demo&&demo.hitchValid&&demo.desks.length>=4);
for(const d of demo.desks)assert.ok(demoWorld.walkable(d.x,d.n,.35)&&schoolInteraction(demo,d,{})?.desk.id===d.id);

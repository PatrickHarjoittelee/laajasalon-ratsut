import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
import { barrelShade, neckShade, legShade } from '../js/horse-coat.mjs';

registerHooks({ resolve(specifier, context, next) {
  if (specifier === 'three') return next(new URL('../vendor/three.module.js', import.meta.url).href, context);
  if (specifier.startsWith('three/addons/')) return next(new URL('../vendor/addons/' + specifier.slice('three/addons/'.length), import.meta.url).href, context);
  return next(specifier, context);
}});
const { createHorse, BREEDS, encodeLook } = await import('../js/horse.js');

test('anatomical coat shading is bounded, continuous, and symmetric', () => {
  for (const shade of [barrelShade, neckShade, legShade]) for (let y=-1;y<1;y+=.1) for (let z=-1;z<1;z+=.1) {
    const a=shade(.8,y,z,true);
    assert.ok(a>=.74 && a<=1.16);
    assert.equal(a,shade(-.8,y,z,true));
    assert.ok(Math.abs(a-shade(.8,y+.001,z,true))<.003);
  }
  assert.ok(barrelShade(1,.2,-.6)>barrelShade(1,-.2,-.26));
});
test('all breeds have restrained animated mane, forelock and flowing tail with roots fixed', () => {
  for (let breed=0;breed<BREEDS.length;breed++) {
    const h=createHorse({look:encodeLook({breed,face:2,socks:1,body:0,mane:1})});
    const mane=h.body.getObjectByName(breed===5?'Pitkä harja':'Harja');
    const tail=h.body.getObjectByName('Häntä'), fringe=h.body.getObjectByName('Otsatukka');
    for (const m of [mane,tail,fringe]) {
      assert.ok(m.isMesh && m.geometry.morphTargetsRelative && m.morphTargetInfluences.length===2);
      assert.ok(m.geometry.morphAttributes.position.every(a=>Array.from(a.array).every(Number.isFinite)));
      assert.ok(Array.from(m.geometry.morphAttributes.position[0].array).some(v=>Math.abs(v)>.001));
    }
    const p=tail.geometry.attributes.position, d=tail.geometry.morphAttributes.position[0];
    const roots=[];for(let i=0;i<p.count;i++) if(p.getY(i)>=-.025) roots.push(i);
    assert.ok(roots.length>0 && roots.every(i=>d.getX(i)===0&&d.getY(i)===0&&d.getZ(i)===0));
    let hi=0;
    for(let i=0;i<120;i++){h.animate(17,1/60);hi=Math.max(hi,tail.morphTargetInfluences[1]);}
    assert.ok(hi>.6);
    const before=tail.morphTargetInfluences[1];h.animate(0,1/60);assert.ok(tail.morphTargetInfluences[1]>before*.80);
    for(let i=0;i<120;i++) h.animate(0,1/60);
    assert.ok(Math.abs(tail.morphTargetInfluences[1])<.001);
    let idle=false,last=tail.morphTargetInfluences[0];
    for(let i=0;i<120;i++){h.animate(0,1/60);idle||=Math.abs(last-tail.morphTargetInfluences[0])>.015;}
    assert.ok(idle);
  }
});

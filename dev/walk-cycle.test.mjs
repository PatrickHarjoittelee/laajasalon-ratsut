import test from 'node:test';
import assert from 'node:assert/strict';
import {walkCycle} from '../js/walk-cycle.mjs';

function rig(scale=1) {
  const pair=()=>[0,1].map(()=>({rotation:{x:0}}));
  const legs=pair(),shins=pair(),feet=pair(),body={position:{y:0}};
  const tick=walkCycle({legs,shins,feet,body,scale});
  return {tick,legs,shins,feet,ankle(i) {
    const a=legs[i].rotation.x,b=a+shins[i].rotation.x;
    return {y:scale*(.81+body.position.y-.4*Math.cos(a)-.41*Math.cos(b)),
      z:-scale*(.4*Math.sin(a)+.41*Math.sin(b)),pitch:b+feet[i].rotation.x};
  }};
}
for(const [speed,scale] of [[1.04,1],[1.35,1],[1.8,1/1.56],[-1.3,.5],[4.4,.64]]) {
  test('stance contact and knee flexion at '+speed,()=>{
    const r=rig(scale),dt=1/120;
    const high=[0,0],bent=[0,0],contacts=[0,0],last=[null,null];
    for(let n=0;n<480;n++) {
      const {phase}=r.tick(speed,dt);
      if(n<120)continue;
      for(let i=0;i<2;i++){
        const {y,z,pitch}=r.ankle(i);
        assert.ok(y>=-1e-6);
        high[i]=Math.max(high[i],y/scale);
        bent[i]=Math.max(bent[i],r.shins[i].rotation.x);
        const t=(phase+.5*i)%1;
        if(t>.02 && t<.30) {
          assert.ok(Math.abs(y)<1e-5 && Math.abs(pitch)<1e-5);
          const worldZ=z+speed*n*dt;
          if(last[i]!==null)assert.ok(Math.abs(last[i]-worldZ)<1e-6);
          last[i]=worldZ;contacts[i]++;
        } else last[i]=null;
      }
    }
    for(let i=0;i<2;i++)assert.ok(high[i]>.12 && bent[i]>.8 && contacts[i]>30);
  });
}
test('stop and seated pose',()=>{
  const r=rig();for(let i=0;i<100;i++)r.tick(1.35,.02);
  for(let i=0;i<100;i++)r.tick(0,.02);
  assert.ok(Math.abs(r.shins[0].rotation.x)<1e-6);
  r.tick(0,.02,1);assert.equal(r.legs[1].rotation.x,-1.5);assert.equal(r.shins[1].rotation.x,1.45);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { saariLabelSize } from '../js/poi-label.mjs';
test('Saari label fits portrait and landscape at close and far camera depths',()=>{
  for (const aspect of [.36,.45,.56,1,1.78,2.4])
    for(const fov of [60,73])
      for(const depth of [.5,2,5,12,30,80,400]){
        const s=saariLabelSize(depth,fov,aspect), span=2*depth*Math.tan(fov*Math.PI/360);
        assert.ok(s.width/(span*aspect)<=.62000001);
        assert.ok(s.height/span<=.13000001);
        assert.ok(s.width<=7.5);
        assert.ok(Math.abs(s.height/s.width-112/512)<1e-10);
      }
  assert.equal(saariLabelSize(-1,60,.5),null);
  assert.equal(saariLabelSize(5,60,0),null);
});

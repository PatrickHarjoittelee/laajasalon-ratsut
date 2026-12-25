import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rescue,routes} from '../js/monkeys.mjs';

test('15 individual returns, including reloads with a passenger',()=>{
  let state={coins:12}, q=rescue(state);
  assert.equal(routes.length,15);
  assert.equal(q.catch(-1),false);
  for(let id=0;id<15;id++){
    assert.ok(q.catch(id));
    assert.equal(q.catch((id+1)%15),false);
    assert.equal(state.coins,12+100*id);
    state=JSON.parse(JSON.stringify(state));
    q=rescue(state);
    assert.ok(q.carrying);
    assert.ok(q.deliver());
    assert.equal(q.deliver(),false);
    assert.equal(q.catch(id),false);
    assert.equal(q.count,id+1);
  }
  assert.equal(state.coins,1512);
  assert.equal(rescue(state).count,15);
});

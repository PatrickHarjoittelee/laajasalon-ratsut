import test from 'node:test';
import assert from 'node:assert/strict';
import { inviteLink,readInvite,receiveInvite,referralOnSync,approvedInvite } from '../js/invite-links.mjs';
import { backups, snapshot, readTicket } from '../js/cloud.mjs';

test('Public invite links contain only a friend code, never a login credential',()=>{
  const url=inviteLink('ABCD2345');
  assert.equal(url,'https://patrickharjoittelee.github.io/laajasalon-ratsut/#kutsu=ABCD2345');
  assert.equal(readInvite(new URL(url).hash),'ABCD2345');
  assert.equal(readTicket(new URL(url).hash),null);
  for(const v of ['#siirto='+'ab'.repeat(24),'#kirjaudu='+'ab'.repeat(24),'#kutsu=ABCD2345&secret=foo','#kutsu=123','#kutsu=ABCD2345%20'])assert.equal(readInvite(v),null);
});
test('Opening a link does not send anything before consent; old accounts cannot redeem',()=>{
  const s={started:false};
  receiveInvite(s,'ABCD2345');
  assert.deepEqual(referralOnSync(s),{});
  assert.equal(approvedInvite(s),null);
  s.pendingJoin.approved=true;
  assert.deepEqual(referralOnSync(s),{inviteCode:'ABCD2345'});
  assert.equal(approvedInvite(s),'ABCD2345');
  assert.ok(!Object.hasOwn(snapshot(s),'pendingJoin'));
  const old={started:true,cloud:{device:'abc'}};
  receiveInvite(old,'ABCD2345');old.pendingJoin.approved=true;
  assert.deepEqual(referralOnSync(old),{});
  assert.equal(approvedInvite(old),'ABCD2345');
});
test('Server award updates the snapshot and actual wallet once, retaining earnings made during request',async()=>{
  const s={started:true,coins:12,cloud:{revision:1}};
  let resolve,calls=0,notices=[],persisted=0;
  const c=backups(s,async(action,body)=>{
    calls++;
    assert.equal(body.collectInvites,true);
    if(calls===1)return new Promise(r=>resolve=r);
    return {revision:3,updated:1,bonus:0};
  },()=>persisted++,n=>notices.push(n));
  const pending=c.save();s.coins+=2;resolve({revision:2,updated:1,bonus:500});
  await pending;
  assert.equal(s.coins,514);
  await c.save();
  assert.equal(calls,2);
  assert.equal(s.coins,514);
  assert.deepEqual(notices,[500]);assert.equal(persisted,2);
  // A new referral can require collection even if no local snapshot changed.
  await c.save(true);assert.equal(calls,3);
  assert.equal(s.coins,514);
});

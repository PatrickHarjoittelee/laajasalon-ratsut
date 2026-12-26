import test from 'node:test';
import assert from 'node:assert/strict';
import { dailySubjects,homeworkClock,normalizeHomework,advanceHomework,homeworkLocked,homeworkProgress,beginHomework,answerHomework } from '../js/homework-state.mjs';
const date=s=>Date.parse('2026-12-26T'+s+'Z');
const draw=()=>Array.from({length:20},(_,i)=>({id:''+i,question:'Question '+i,choices:['A','B','C'],correct:1}));
function complete(s,id,now,coins=5) {
  beginHomework(s,id,draw,now);
  for(let i=0;i<20;i++)coins=answerHomework(s,id,s.day,i,1,coins,now).coins;
  return coins;
}
test('first subject unlocks until common Helsinki hour; three complete cover the day',()=>{
  const s=normalizeHomework(null,date('10:41:00'));
  assert.equal(homeworkClock(date('10:41:00')).day,'2026-12-26');
  assert.equal(homeworkLocked(s),true);
  assert.equal(complete(s,'math',date('10:55:00')),45);
  assert.equal(homeworkLocked(s),false);
  advanceHomework(s,date('11:00:00'));assert.equal(homeworkLocked(s),true);
  complete(s,'geography',date('11:01:00'));assert.equal(homeworkLocked(s),false);
  advanceHomework(s,date('12:00:00'));assert.equal(homeworkLocked(s),true);
  complete(s,'english',date('12:01:00'));assert.equal(homeworkLocked(s),false);
  advanceHomework(s,date('21:59:00'));assert.equal(homeworkLocked(s),false);
  advanceHomework(s,date('22:00:00'));assert.equal(homeworkProgress(s),0);assert.equal(homeworkLocked(s),true);
});
test('prepay all three, reload same hour and retain daily credits; local midnight resets',()=>{
  const now=date('10:45:00'),s=normalizeHomework(null,now);
  for(const id of ['math','geography','english'])complete(s,id,now);
  let r=normalizeHomework(JSON.parse(JSON.stringify(s)),date('21:59:00'));
  assert.equal(homeworkProgress(r),3);assert.equal(homeworkLocked(r),false);
  r=normalizeHomework(r,date('22:00:00'));assert.equal(homeworkLocked(r),true);assert.deepEqual(r.subjects,{});
});
test('unanswered hour does not stack; partial answers restore with same questions, no stale double payout',()=>{
  let s=normalizeHomework(null,date('10:45:00'));
  beginHomework(s,'english',draw,date('10:45:00'));
  const day=s.day;
  assert.equal(answerHomework(s,'english',day,0,0,5,date('10:46:00')).coins,4);
  assert.equal(answerHomework(s,'english',day,0,1,4,date('10:47:00')),null);
  s=normalizeHomework(JSON.parse(JSON.stringify(s)),date('16:00:00'));
  assert.equal(s.due,1);assert.equal(s.subjects.english.index,1);
  assert.equal(answerHomework(s,'english',day,1,0,0,date('16:01:00')).coins,0);
  for(let i=2;i<20;i++)assert.ok(answerHomework(s,'english',day,i,1,4,date('16:02:00')));
  assert.equal(homeworkLocked(s),false);
  advanceHomework(s,date('17:00:00'));assert.equal(homeworkLocked(s),true);
  assert.equal(answerHomework(s,'english',day,20,1,4,date('17:00:00')),null);
  assert.equal(answerHomework(s,'english',day,0,1,4,date('22:00:00')),null);
});
test('each day offers three of four subjects, the omitted one rotates and begun work stays available',()=>{
  const seen=new Set();
  for(let d=26;d<30;d++){
    const now=Date.parse('2026-12-'+d+'T10:00:00Z'),s=normalizeHomework(null,now),ids=dailySubjects(s);
    assert.equal(ids.length,3);
    const out=['math','geography','biology','english'].find(id=>!ids.includes(id));seen.add(out);
    assert.equal(beginHomework(s,out,draw,now),null);
    s.subjects[out]={questions:draw(),index:3,correct:3,earned:6};
    assert.ok(dailySubjects(s).includes(out));assert.equal(dailySubjects(s).length,3);
  }
  assert.equal(seen.size,4);
});

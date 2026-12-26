import assert from 'node:assert/strict';
import test from 'node:test';
import { SUBJECTS, QUESTION_BANKS, drawHomework } from '../js/homework-questions.mjs';
const rng=seed=>()=>{seed=(Math.imul(seed,1664525)+1013904223)|0;return(seed>>>0)/2**32;};
test('grade 3 bank has distinct questions and exactly one answer per three choices',()=>{
 assert.deepEqual(SUBJECTS.map(s=>s.id),['math','geography','biology','english']);
 const sizes={math:100,geography:60,biology:60,english:80};const all=new Set();
 for(const {id} of SUBJECTS){const bank=QUESTION_BANKS[id];assert.ok(bank.length>sizes[id]);const stems=new Set();
  for(const q of bank){assert.ok(q.id&&q.question&&!all.has(q.id)&&!stems.has(q.question));all.add(q.id);stems.add(q.question);assert.equal(q.choices.length,3);assert.equal(new Set(q.choices).size,3);assert.ok(q.choices.every(c=>typeof c==='string'&&c.trim()));}
 }
});
test('recalculate every arithmetic key independently from the displayed problem',()=>{
 for(const q of QUESTION_BANKS.math){let match=q.question.match(/Laske (\d+) ([+−×÷]) (\d+)\./),answer;
  if(match){const [,a,op,b]=match,x=+a,y=+b;answer={'+':x+y,'−':x-y,'×':x*y,'÷':x/y}[op];}
  else if(match=q.question.match(/senttimetriä on (\d+) metriä/))answer=+match[1]*100;
  else if(match=q.question.match(/minuuttia on (\d+) tuntia/))answer=+match[1]*60;
  else if(match=q.question.match(/lisäät aina viisi\? (\d+), (\d+), (\d+),/))answer=2*Number(match[3])-Number(match[2]);
  else assert.fail(q.question);
  assert.equal(Number(q.choices[0].split(' ')[0]),answer,q.question);
 }
});
test('draw gives 20 unique questions, randomized correct positions and replayable results',()=>{
 for(const {id} of SUBJECTS){const bank=QUESTION_BANKS[id],byId=new Map(bank.map(q=>[q.id,q]));const seen=new Set(),positions=new Set();
  assert.deepEqual(drawHomework(id,rng(1234)),drawHomework(id,rng(1234)));assert.notDeepEqual(drawHomework(id,rng(42)),drawHomework(id,rng(98765)));
  for(let i=1;i<=200;i++){const draw=drawHomework(id,rng(i));assert.equal(draw.length,20);assert.equal(new Set(draw.map(q=>q.id)).size,20);
   for(const q of draw){const source=byId.get(q.id);assert.ok(source);assert.equal(q.question,source.question);assert.ok(Number.isInteger(q.correct)&&q.correct>=0&&q.correct<3);assert.equal(q.choices[q.correct],source.choices[0]);assert.deepEqual([...q.choices].sort(),[...source.choices].sort());seen.add(q.id);positions.add(q.correct);}}
  assert.equal(seen.size,bank.length);assert.equal(positions.size,3);
  const one=drawHomework(id,rng(5)),original=drawHomework(id,rng(5));one[0].choices[0]='changed';assert.deepEqual(drawHomework(id,rng(5)),original);
 }
 assert.throws(()=>drawHomework('invalid'),RangeError);
});

import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {district} from '../js/regions.mjs';
import {pip,project} from '../js/geo.js';
import {TENNIS_COURTS,TENNIS_AREAS,PADEL_COURTS,FOOTBALL_FIELDS,FOOTBALL_AREAS,TRACK,TRACK_OUTER,TRACK_INNER,GYM,rect,at,sportsAreaAt,sportsFences,SPORTS_HALL_IDS,sportsHallStyle} from '../js/sports-sites.mjs';
import {gameWorld} from '../tools/peli-maailma.mjs';
const pack=id=>JSON.parse(gunzipSync(readFileSync('data/regions/'+id+'.json.gz')));
const base=pack('base').map;
test('ten actual tennis courts and two padel courts fit their mapped footprints in both districts',()=>{
 assert.equal(TENNIS_COURTS.length,10);assert.equal(PADEL_COURTS.length,2);
 for(const f of TENNIS_COURTS){
  assert.ok(rect(f,23.77,10.97).every(p=>pip(...p,f.poly)),f.id);
  assert.ok(rect(f,f.length-.3,f.width-.3).every(p=>pip(...p,f.poly)),f.id+' surface');
  assert.equal(district(...f.centre).id,f.id.startsWith('stansvik')?'west':'centre');
  assert.ok(sportsAreaAt(...f.centre));
 }
 for(const [lat,lon] of [[60.164143,25.031286],[60.163258,25.031538]]){
   const p=project(lat,lon);assert.ok(TENNIS_AREAS.slice(0,2).some(a=>pip(p.x,p.n,a.poly)));
 }
 for(const a of PADEL_COURTS)assert.ok(rect(a,19.5,9.5).every(p=>sportsAreaAt(...p)));
 assert.ok(sportsFences().length>22);
});
test('sports park pitches are real locations; the oval is ~250m and hall IDs are in the shared centre pack',()=>{
 assert.equal(FOOTBALL_FIELDS.length,4);
 for(const f of FOOTBALL_FIELDS)assert.ok(rect(f).every(p=>FOOTBALL_AREAS.some(a=>pip(...p,a.poly))||pip(...p,TRACK_INNER)),f.id);
 assert.ok(Math.abs(2*TRACK.length+2*Math.PI*TRACK.radius-250)<2);
 assert.ok(TRACK_OUTER.length>40);assert.ok(sportsAreaAt(...GYM.centre));
 const centre=pack('centre');
 for(const id of SPORTS_HALL_IDS){
  const idx=base.buildings.findIndex(b=>b.id===id);assert.ok(idx>=0,id);assert.ok(centre.buildings.some(b=>b[0]===idx),id+' centre');
  const st=sportsHallStyle(base.buildings[idx],{h:5.5,type:'omakoti',roofColor:'#abcdef'});assert.equal(st.type,'halli');assert.ok(st.h>=3);assert.notEqual(st.roofColor,'#abcdef');
 }
 assert.equal(sportsHallStyle({id:1555838274},{h:8}).roofColor,'#eeeae1');
});
test('actual regional world renders dry fields, clears vegetation, keeps gates and net collisions',async()=>{
 const {world,data}=await gameWorld();assert.equal(world.sports.tennis,10);assert.equal(world.sports.padel,2);assert.equal(world.sports.football,4);
 assert.ok(world.sports.group.children.some(m=>m.isInstancedMesh&&m.count>200));assert.ok(world.sports.group.children.some(m=>m.isLineSegments));
 assert.ok(TRACK_OUTER.every(p=>world.onLand(...p)));
 for(const f of TENNIS_COURTS){
  assert.ok(world.onLand(...f.centre));assert.ok(!world.flora.free(...f.centre));
  assert.ok(world.walkable(...at(f,5,0),.3),f.id+' interior');
  assert.ok(!world.walkable(...f.centre,.3),f.id+' net');
  assert.ok(!world.rideable(...f.centre,1.2,{speed:12,y:4}),f.id+' fence not jumpable');
 }
 for(const f of FOOTBALL_FIELDS){assert.ok(world.onLand(...f.centre));assert.ok(!world.flora.free(...f.centre));assert.ok(world.walkable(...f.centre,.3));}
 for(const f of PADEL_COURTS){assert.ok(world.onLand(...f.centre));assert.ok(!world.flora.free(...f.centre));}
 assert.ok(!world.flora.free(...GYM.centre));
 const r=data.reserve[0];
 for(const f of TENNIS_COURTS)if(f.id.startsWith('stansvik')) assert.ok(rect(f,23.77,10.97).every(([x,n])=>Math.abs(x-r.cx)>r.hx||Math.abs(n-r.cn)>r.hn),f.id+' LC stable preserved');
});

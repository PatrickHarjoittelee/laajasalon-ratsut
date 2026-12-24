import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TRAM_ROUTES} from '../js/tram-routes.mjs';
import {BBOX} from '../js/geo.js';
import {makeTrack,sampleTrack,trackSurface} from '../js/tram-track.mjs';
test('official HSL baked directions for 11 and 12, bounded within playable map',()=>{
  assert.equal(TRAM_ROUTES.length,4);
  for(const r of TRAM_ROUTES) {
    assert.ok([11,12].includes(r.line));assert.ok(r.latLon.length>=30);
    assert.ok(r.latLon.every(([a,b])=>a>=BBOX.s&&a<=BBOX.n&&b>=BBOX.w&&b<=BBOX.e));
  }
  assert.ok(TRAM_ROUTES.filter(r=>r.line===12).every(r=>r.latLon.some(([a,b])=>a>60.178&&b>25.050)));
  assert.ok(TRAM_ROUTES.every(r=>r.latLon.some(([a,b])=>b<25.0)));
});
test('tracks and vehicle positions share arc-length profile',()=>{
  const t=makeTrack([{x:0,n:0},{x:30,n:0},{x:30,n:40}],()=>({y:3,raised:false,sea:false}));
  assert.equal(t.length,70);assert.deepEqual(sampleTrack(t,10),{x:10,n:0,y:3,heading:Math.PI/2});
  const p=sampleTrack(t,50);assert.equal(p.x,30);assert.ok(Math.abs(p.n-20)<1e-8);assert.equal(p.y,3);
  assert.equal(sampleTrack(t,100).n,40);
});
test('sea crossings use adjacent bridge support or visible elevated rail deck',()=>{
 const world={heightAt:()=>0,isSea:()=>true,roadHeightAt:(x)=>x===4?8:-Infinity};
 const a=trackSurface(world,0,0,0,1);
 assert.equal(a.y,8.12);assert.ok(a.raised&&a.sea);assert.equal(trackSurface({...world,roadHeightAt:()=>-Infinity},0,0,0,1).y,2.62);
});
test('approach carries raised bridge height onto land gradually',()=>{
 const t=makeTrack([{x:0,n:0},{x:90,n:0}],(x)=>({y:x>=45?8:0,raised:x>=45,sea:x>=45}));
 assert.ok(t.samples.every((p,i)=>!i||Math.abs(p.y-t.samples[i-1].y)<=0.271));
});
test('track support samples the pavement beneath both rails, not only the centreline',()=>{
 const world={heightAt:()=>1,isSea:()=>false,roadHeightAt:(x,n)=>x<-.45&&x>-.7&&Math.abs(n)<.6?1.38:-Infinity};
 const surface=trackSurface(world,0,0,0,1);
 assert.ok(surface.y>=1.5-1e-8);
});

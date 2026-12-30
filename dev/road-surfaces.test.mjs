import test from 'node:test';
import assert from 'node:assert/strict';
import { roadSurface, taggedRoadSurface, roadTile, TILE_LENGTH } from '../js/road-surfaces.mjs';

test('tagged material wins; old packed data retains reasonable fallbacks', () => {
  assert.equal(roadSurface({kind:'path', surface:' Paving_stones '}), 'pavers');
  assert.equal(roadSurface({kind:'main', surface:'fine_gravel'}), 'gravel');
  assert.equal(roadSurface({kind:'path', surface:'asphalt'}), 'asphalt');
  assert.equal(roadSurface({kind:'minor', surface:'ground'}), 'dirt');
  assert.equal(roadSurface({kind:'path'}), 'gravel');
  assert.equal(roadSurface({kind:'road', surface:'not-a-material'}), 'asphalt');
  assert.equal(taggedRoadSurface('not-a-material'), undefined);
});

test('each surface produces its own deterministic, opaque, generated tile', () => {
  const samples = [];
  for (const style of Object.keys(TILE_LENGTH)) {
    const a=roadTile(style,64,128);
    assert.deepEqual(a,roadTile(style,64,128));
    assert.equal(a.length,64*128*4);
    assert.ok(a.every((v,i)=>i%4!==3 || v===255));
    assert.ok(new Set(a.filter((_,i)=>i%4===0)).size > 10);
    samples.push(a);
  }
  for(const [i,s] of samples.entries()) for(const other of samples.slice(i+1)) assert.notDeepEqual(s,other);
});

test('gravel ruts are lighter than the shoulders', () => {
  const w=128,h=256,a=roadTile('gravel',w,h);
  const lane=x=>Array.from({length:h},(_,j)=>a[(j*w+x)*4]).reduce((t,v)=>t+v,0)/h;
  assert.ok(lane(35)>lane(2)+13);
  assert.ok(lane(92)>lane(125)+13);
});

test('metsäpolulla ei ole ajouria: keskiosa on poikkisuunnassa tasainen ja kuvio jatkuu saumatta', () => {
  const w=256,h=512,a=roadTile('dirt',w,h),lane=x=>{let t=0;for(let j=0;j<h;j++)t+=a[(j*w+x)*4];return t/h;};
  const band=c=>{let t=0;for(let x=c-8;x<=c+8;x++)t+=lane(x);return t/17;};
  const lanes=[52,72,100,128,156,184,204].map(band);
  assert.ok(Math.max(...lanes)-Math.min(...lanes)<9,lanes.map(v=>v.toFixed(1)).join(' '));
  const gap=(p,q)=>{let t=0;for(let x=0;x<w;x++)t+=Math.abs(a[(p*w+x)*4]-a[(q*w+x)*4]);return t/w;};
  assert.ok(gap(0,h-1)<gap(200,201)*1.6+1);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { foundationProfile, foundationDatum } from '../js/building-foundations.mjs';
import { westStyle, WEST_BUILDINGS } from '../js/west-landmarks.mjs';
import { project } from '../js/geo.js';

const grid = {minX:0,minN:0,step:10};
function terrain(values,x,n){
  const i=Math.max(0,Math.min(1,Math.floor(x/10))),j=Math.max(0,Math.min(1,Math.floor(n/10)));
  const u=Math.max(0,Math.min(1,x/10-i)),v=Math.max(0,Math.min(1,n/10-j)),k=j*3+i;
  if(u+v<=1)return values[k]+u*(values[k+1]-values[k])+v*(values[k+3]-values[k]);
  return values[k+4]+(1-u)*(values[k+3]-values[k+4])+(1-v)*(values[k+1]-values[k+4]);
}
test('interior terrain peak, invisible at all four corners, determines the actual floor level',()=>{
  const vals=[0,0,0,0,9,0,0,0,0],h=(x,n)=>terrain(vals,x,n);
  const pts=[[1,1],[19,1],[19,19],[1,19]];
  const p=foundationProfile(pts,h,grid);
  assert.equal(p.high,9);
  assert.ok(p.cornerHigh<1.81);
  assert.equal(foundationDatum(p),9);
  assert.ok(p.edges.every(e=>e.length>=3));
});
test('foundation edge is split at diagonal and horizontal or vertical mesh boundaries, with no mid-segment gaps',()=>{
  const vals=[1,4,0,3,7,0,0,2,6],h=(x,n)=>terrain(vals,x,n);
  const points=[[1,3],[18,11],[3,18]],visual=(x,n)=>h(x,n)-.4;
  const p=foundationProfile(points,h,grid,visual);
  for(const edge of p.edges)for(let i=1;i<edge.length;i++){
    const a=edge[i-1],b=edge[i],lowest=edge.reduce((v,p)=>Math.min(v,p.bottom),Infinity);
    for(let s=0;s<=1;s+=.05){
      const x=a.x+(b.x-a.x)*s,n=a.n+(b.n-a.n)*s,y=a.bottom+(b.bottom-a.bottom)*s;
      assert.ok(y+0.29<visual(x,n), 'foundation reaches below visible terrain on entire segment');
      assert.ok(lowest+0.29<visual(x,n),'single-quad foundation reaches below the full edge');
      assert.ok(h(x,n)<=p.high+1e-8);
    }
  }
});
test('boundary crossings capture a hill between corners, including narrow angled footprints',()=>{
  const vals=[0,8,0,0,0,0,0,0,0],h=(x,n)=>terrain(vals,x,n);
  const p=foundationProfile([[1,1],[19,1],[19,2],[1,2]],h,grid);
  assert.ok(p.high>7&&p.high>p.cornerHigh+6);
});
test('do not raise a building for a terrain grid vertex outside its footprint',()=>{
  const vals=[0,0,0,0,9,0,0,0,0],h=(x,n)=>terrain(vals,x,n);
  const p=foundationProfile([[1,1],[19,1],[1,19]],h,grid);
  assert.equal(p.high,9); // peak sits exactly on triangle edge
  const p2=foundationProfile([[1,1],[18,1],[1,18]],h,grid);
  assert.ok(p2.high<9);
});
test('elevated parts preserve their intentional floor offset except to clear an intruding hill',()=>{
  const ordinary={cornerLow:3,high:4};
  assert.equal(foundationDatum(ordinary,3.1),3);
  assert.equal(foundationDatum({...ordinary,high:10},3.1)+3.1,10.25);
});

test('known towers preserve their published absolute top under the higher corrected foundation',()=>{
  const datum=14.75;
  for(const spec of WEST_BUILDINGS.filter(s=>s.kind==='tower')){
    const {x,n}=project(spec.lat,spec.lon);
    const b={id:spec.id,pts:[[x-5,n-5],[x+5,n-5],[x+5,n+5],[x-5,n+5]]};
    const style=westStyle(b,{h:40},datum+.05);
    assert.ok(Math.abs(datum+.05+style.h-spec.top)<1e-8);
  }
});

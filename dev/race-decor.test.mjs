import { registerHooks } from 'node:module';
import assert from 'node:assert/strict';
import test from 'node:test';
registerHooks({resolve(specifier,context,next){return specifier==='three'?next(new URL('../vendor/three.module.js',import.meta.url).href,context):next(specifier,context);}});
const { gateSides, gateFlag, finishStrip, courseMarkColors } = await import('../js/race-decor.mjs');

test('red on right and white on left at the exact timing posts, in every direction',()=>{
  for(const a of [0,.5,Math.PI/2,Math.PI,4,Math.PI*1.5]){
    const gate={x:22,n:41,dx:Math.sin(a),dn:Math.cos(a),halfWidth:3.4};
    const [right,left]=gateSides(gate);
    assert.equal(right.color,courseMarkColors.right); assert.equal(left.color,courseMarkColors.left);
    for(const [post,sign] of [[right,1],[left,-1]]){
      const x=post.x-gate.x,n=post.n-gate.n;
      assert.ok(Math.abs(x*gate.dx+n*gate.dn)<1e-8);
      assert.ok(Math.abs(x*gate.dn-n*gate.dx-sign*gate.halfWidth)<1e-8);
      const flag=gateFlag(post.side);flag.computeBoundingBox();
      const b=flag.boundingBox;
      assert.ok(post.side===1 ? b.min.x>=-1e-8&&b.max.x<=.521 : b.max.x<=1e-8&&b.min.x>=-.521);
      flag.dispose();
    }
  }
});
test('finish strip is centered at the true timing plane with alternating paint and terrain heights',()=>{
  for(const a of [0,.5,Math.PI/2,Math.PI]){
    const point={x:41,n:-27},half=3.4, height=(x,n)=>x*.08-n*.025;
    const m=finishStrip(point,half,a,height),g=m.geometry;
    const p=g.attributes.position,c=g.attributes.color;
    assert.ok(p.count>16&&p.count<150);
    let minU=Infinity,maxU=-Infinity,minV=Infinity,maxV=-Infinity;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), n=-p.getZ(i),dx=x-point.x,dn=n-point.n;
      const u=dx*Math.cos(a)+dn*Math.sin(a), v=-dx*Math.sin(a)+dn*Math.cos(a);
      minU=Math.min(minU,u);maxU=Math.max(maxU,u);minV=Math.min(minV,v);maxV=Math.max(maxV,v);
      assert.ok(Math.abs(p.getY(i)-height(x,n)-.19)<.00001);
    }
    assert.ok(Math.abs(minU+half)<1e-5&&Math.abs(maxU-half)<1e-5);
    assert.ok(Math.abs(minV+.45)<1e-5&&Math.abs(maxV-.45)<1e-5);
    assert.notEqual(c.getX(0),c.getX(4));
    assert.equal(c.getX(0),c.getX(8));
    m.geometry.dispose();m.material.dispose();
  }
});

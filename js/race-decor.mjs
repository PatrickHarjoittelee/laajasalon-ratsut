// Lightweight painted course fixtures. Positions remain tied to the race
// planes; the decoration is never an additional collision object.
import * as THREE from 'three';

export const courseMarkColors = Object.freeze({ left: '#fffaf1', right: '#ce3439' });

// A horse travelling north (+n) has east (+x) on its right.
export function gateSides(gate) {
  return [-1, 1].map(side => ({
    side, color: side < 0 ? courseMarkColors.right : courseMarkColors.left,
    x: gate.x - gate.dn * gate.halfWidth * side,
    n: gate.n + gate.dx * gate.halfWidth * side,
    angle: Math.atan2(gate.dx, -gate.dn),
  }));
}

// A checkered finish strip is sampled at every tile corner, independently
// from the timing calculation. One small vertex-coloured mesh per course.
export function finishStrip(end, halfWidth, angle, heightAt) {
  const columns = Math.max(2, Math.ceil(halfWidth * 4));
  const step = halfWidth * 2 / columns, depth = 0.9;
  const co = Math.cos(angle), si = Math.sin(angle), pos = [], colors = [], indices = [];
  const paints = [new THREE.Color('#faf7ed'), new THREE.Color('#24252b')];
  for (let row = 0; row < 2; row++) for (let col = 0; col < columns; col++) {
    const u = -halfWidth + col * step, v = -depth / 2 + row * depth / 2;
    const k = pos.length / 3;
    for (const [a, b] of [[u,v],[u+step,v],[u+step,v+depth/2],[u,v+depth/2]]) {
      const x = end.x + a * co - b * si, n = end.n + a * si + b * co;
      pos.push(x, heightAt(x,n) + 0.19, -n);
      paints[(row+col)%2].toArray(colors, colors.length);
    }
    indices.push(k,k+1,k+2,k,k+2,k+3);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  geometry.setIndex(indices); geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry,new THREE.MeshLambertMaterial({vertexColors:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-14,polygonOffsetUnits:-14}));
  mesh.name = 'Ruutulippuviiva'; mesh.receiveShadow = true;
  return mesh;
}

// Swallow-tail flag, extruded just enough to read from either side. Its local
// x is mirrored outwards so the flag never narrows the existing gate opening.
export function gateFlag(side) {
  const shape = new THREE.Shape();
  shape.moveTo(0,0); shape.lineTo(side*0.52,0); shape.lineTo(side*0.36,-0.16);
  shape.lineTo(side*0.52,-0.32); shape.lineTo(0,-0.32); shape.closePath();
  return new THREE.ExtrudeGeometry(shape,{depth:0.035,bevelEnabled:false,curveSegments:1});
}

import * as THREE from 'three';

// A simple stylised two-sided yellow/red store sign, not an invented store building.
export function makeAlepaSign() {
  const g=new THREE.Group();
  const mesh=(w,h,d,col,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:col}));m.position.set(x,y,z);g.add(m);};
  mesh(4.4,1.7,0.2,'#ffd72a',0,2.7,0);
  mesh(.16,2.0,.16,'#636363',-1.6,1,0); mesh(.16,2.0,.16,'#636363',1.6,1,0);
  const canvas=document.createElement('canvas');canvas.width=512;canvas.height=192;
  const c=canvas.getContext('2d');c.fillStyle='#ffdc24';c.fillRect(0,0,512,192);
  c.fillStyle='#d92331';c.font='italic 900 126px system-ui, sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText('Alepa',256,98);
  const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
  for(const z of [-1,1]) {
    const m=new THREE.Mesh(new THREE.PlaneGeometry(4.3,1.6),new THREE.MeshBasicMaterial({map:tex}));
    m.position.set(0,2.7,z*.105);m.rotation.y=z===-1?Math.PI:0;g.add(m);
  }
  return g;
}

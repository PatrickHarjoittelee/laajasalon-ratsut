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

// Compact sign, not an extra fictional copy of the real mapped shop building.
export function makeServiceSign(color='#397c9c') {
  const g=new THREE.Group();
  const b=(w,h,d,col,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:col}));m.position.set(x,y,z);g.add(m);};
  b(1.7,.8,.12,color,0,1.7,0);
  b(.12,1.5,.12,'#666864',-.65,.75,0);
  b(.12,1.5,.12,'#666864',.65,.75,0);
  b(1.35,.07,.07,'#e8e9de',0,1.43,.08);
  b(1.35,.07,.07,'#e8e9de',0,1.43,-.08);
  return g;
}

// Fictional game-only wash bay. Keep the horse outside the actual dog park.
export function makeParkCareStop() {
  const g=new THREE.Group();
  const b=(w,h,d,col,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:col}));m.position.set(x,y,z);g.add(m);};
  b(3.2,.10,2.4,'#adb9b3',0,.05,0); // concrete pad
  b(2.5,.20,.75,'#879da4',0,.32,-.6);
  for(const x of [-1.15,1.15])b(.18,.68,.75,'#879da4',x,.40,-.6);
  for(const z of [-.89,-.30])b(2.15,.22,.11,'#5e767f',0,.64,z);
  b(2.12,.025,.48,'#45a9cb',0,.61,-.60); // water visible in trough
  b(.11,1.42,.11,'#627e79',1.26,.71,.65);
  b(.38,.09,.10,'#c7ccc7',1.1,1.39,.65);
  const hose=new THREE.Mesh(new THREE.TorusGeometry(.27,.036,7,24),new THREE.MeshLambertMaterial({color:'#3e704e'}));
  hose.position.set(1.26,.77,.71);g.add(hose);
  return g;
}

import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Original, metre-scale compact road cars. The same three profiles are used
// in the moving traffic and the instanced parking lot scenery. Front is +Z.
// Keep their footprints within the existing 4.2 m traffic envelope.
export const CAR_STYLES = ['sedan','wagon','suv'];
const profiles = {
  sedan: { roof:1.42, rear:-1.30, rearRoof:-.73, frontRoof:.24, front:1.12,
    belt:.90, cabinWidth:.70, topWidth:.83, wheel:.29, body:0 },
  wagon: { roof:1.51, rear:-1.91, rearRoof:-1.63, frontRoof:.30, front:1.12,
    belt:.94, cabinWidth:.72, topWidth:.88, wheel:.30, body:.04 },
  suv:   { roof:1.73, rear:-1.94, rearRoof:-1.55, frontRoof:.41, front:1.14,
    belt:1.12, cabinWidth:.74, topWidth:.90, wheel:.34, body:.19 }
};
const colors=['#c5ced1','#e8e4df','#4c5360','#2b323a','#9f3435','#365e76','#9b9d91','#5e7884','#32493c','#af906b'];
export const parkingStyle=seed=>CAR_STYLES[seed%CAR_STYLES.length];
export const carColor=seed=>colors[seed%colors.length];
const glass='#213948', trim='#394149', rubber='#22262b', lamp='#fff0cd', tail='#a92936';

function paintVertices(g,color){
  const c=new THREE.Color(color),n=g.attributes.position.count,cols=new Float32Array(n*3);
  for(let i=0;i<n;i++){cols[3*i]=c.r;cols[3*i+1]=c.g;cols[3*i+2]=c.b;}
  g.setAttribute('color',new THREE.BufferAttribute(cols,3));
  return g;
}
function finish(parts){
  for(const g of parts)g.deleteAttribute('uv');
  const g=mergeGeometries(parts,false);
  for(const p of parts)p.dispose();
  g.computeBoundingBox();g.computeBoundingSphere();
  return g;
}
function geometryBuilder(pieces,colored){
  function add(g,color,x=0,y=0,z=0){
    g.translate(x,y,z);
    if(colored)paintVertices(g,color);
    pieces.push(g);
  }
  function box(w,h,l,color,x=0,y=0,z=0){add(new THREE.BoxGeometry(w,h,l),color,x,y,z);}
  function pillar(a,b,thick,width,color){
    const from=new THREE.Vector3(...a),to=new THREE.Vector3(...b),dir=to.clone().sub(from);
    const g=new THREE.BoxGeometry(thick,dir.length()+.025,width);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()));
    const m=from.add(to).multiplyScalar(.5);
    add(g,color,m.x,m.y,m.z);
  }
  function strip(x,y,z,w,h,color){
    const g=new THREE.PlaneGeometry(w,h);
    if(z<0)g.rotateY(Math.PI);
    add(g,color,x,y,z);
  }
  // Polygon cross sections have bevelled shoulders and softly narrowed noses.
  // Eight vertices per section keeps the three silhouette meshes very cheap.
  // Per-face material gradients use a single fixed vertex-color material.
  function loft(rings,color,upper=.80,bevel=.10){
    const verts=[],ix=[];
    for(const [z,w,bottom,top] of rings){
      const b=Math.min(bevel,(top-bottom)*.28);
      for(const [x,y] of [[w*.80,bottom],[w,bottom+b],[w,top-b],[w*upper,top],
          [-w*upper,top],[-w,top-b],[-w,bottom+b],[-w*.80,bottom]])verts.push(x,y,z);
    }
    for(let j=1;j<rings.length;j++)for(let i=0;i<8;i++){
      const a=(j-1)*8+i,b=(j-1)*8+(i+1)%8,c=j*8+i,d=j*8+(i+1)%8;ix.push(a,b,c,b,d,c);
    }
    for(let i=1;i<7;i++){ix.push(0,i+1,i);const k=(rings.length-1)*8;ix.push(k,k+i,k+i+1);}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(verts,3));g.setIndex(ix);g.computeVertexNormals();
    add(g,color);
  }
  return {add,box,pillar,loft,strip};
}
function makeWheel(radius){
  const pieces=[],B=geometryBuilder(pieces,true);
  function cyl(r,w,c,segments=10){const g=new THREE.CylinderGeometry(r,r,w,segments);g.rotateZ(Math.PI/2);B.add(g,c);}
  cyl(radius,.215,rubber,12);
  cyl(radius*.60,.23,'#aeb9bf');
  // Small radial triangles read as alloy spokes even in the low-poly style.
  const v=[],ix=[];
  for(const s of [-1,1]) for(let i=0;i<5;i++){
    const a=2*Math.PI*i/5,r=radius*.48,w=.13;
    const k=v.length/3,px=s*.117;
    for(const [phi,R] of [[a-w,r],[a+w,r],[a,radius*.14]])v.push(px,Math.cos(phi)*R,Math.sin(phi)*R);
    if(s>0)ix.push(k,k+1,k+2);else ix.push(k,k+2,k+1);
  }
  const spokes=new THREE.BufferGeometry();spokes.setAttribute('position',new THREE.Float32BufferAttribute(v,3));spokes.setIndex(ix);spokes.computeVertexNormals();B.add(spokes,'#4e5960');
  return finish(pieces);
}

export function carGeometries(style,axle=1.22){
  const p=profiles[style]||profiles.sedan, SUV=style==='suv';
  const paint=[],fixed=[],P=geometryBuilder(paint,false),F=geometryBuilder(fixed,true);
  const a=p.body;
  P.loft([[-2.08,.72,.44+a*.4,.80+a],[-1.85,.85,.39+a*.4,.94+a],
    [-1.32,.88,.36+a*.4,.96+a],[.85,.88,.36+a*.4,.94+a],
    [1.71,.85,.40+a*.4,.83+a],[2.075,.73,.45+a*.4,.73+a]],null);
  const c=p.cabinWidth,t=p.roof-.065,b=p.belt;
  const cab=[
    [p.rear,c*.96,b-.025,b+.10],
    [p.rearRoof,c,b-.025,t],
    [p.frontRoof,c,b-.025,t],
    [p.front,c*.98,b-.025,b+.035]
  ];
  F.loft(cab,glass,p.topWidth,.035);
  // Thin colour-matched roof panel, not the tall rectangular block used before.
  P.loft([[p.rearRoof-.045,c*.91,t-.032,t+.008],
    [p.rearRoof+.06,c*.94,t-.025,p.roof],
    [p.frontRoof-.045,c*.94,t-.025,p.roof],
    [p.frontRoof+.045,c*.91,t-.032,t+.008]],null,p.topWidth,.025);
  for(const s of [-1,1]){
    const x=s*(c+.012),xt=s*(c+.012);
    P.pillar([x,b+.015,p.rear+.055],[xt,t-.025,p.rearRoof+.04],.045,.085,null);
    P.pillar([x,b+.015,p.front-.035],[xt,t-.025,p.frontRoof-.015],.05,.095,null);
    // B pillar, estate quarter glass and trim make the long roof recognizable.
    F.pillar([x,b+.01,-.36],[xt,t-.025,-.36],.035,.10,trim);
    if(style!=='sedan') F.pillar([x,b+.015,-1.10],[xt,t-.025,-1.10],.038,.09,trim);
    P.box(.15,.12,.19,null,s*.91,b+.10,.73);
    F.box(.029,.053,.12,'#90a5b3',s*.985,b+.10,.70);
    for(const z of [-.68,.17])F.box(.021,.035,.16,'#aeb8bf',s*.886,.80+a,z);
    F.box(.025,.065,1.30,trim,s*.88,.45+a*.4,0);
    // Sculpted bonnet and rear lip. Keep the existing jump and tyre bounds.
    P.pillar([s*.51,.938+a,.99],[s*.59,.839+a,1.71],.056,.036,null);
    P.box(.055,.058,1.94,null,s*.866,.835+a,-.21);
    F.strip(s*.54,.737+a,2.1,.37,.036,'#fffff6');
    F.strip(s*.54,.79+a,-2.1,.36,.038,'#ff553e');
    F.strip(s*.134,.56+a*.62,2.104,.042,.083,'#326fa0');
    // Front wrap-around headlamp and rear tail lamp groups.
    F.box(.39,.115,.045,lamp,s*.54,.70+a,2.075);
    F.box(.035,.080,.13,'#e5a84c',s*.733,.71+a,1.99);
    F.box(.39,.13,.045,tail,s*.54,.745+a,-2.075);
    F.box(.13,.05,.018,'#e3b0a7',s*.49,.735+a,-2.090);
    if(SUV){
      for(const z of [-axle,axle]){
        // Wheel-arch cladding: black rim above the tyre, straight and cheap.
        const v=[],ix=[],steps=7;
        for(let i=0;i<=steps;i++){
          const a=Math.PI*i/steps;
          for(const r of [p.wheel+.028,p.wheel+.075])
            v.push(s*.889,p.wheel+Math.sin(a)*r,z+Math.cos(a)*r);
          if(i>0){const k=(i-1)*2;if(s<0)ix.push(k,k+1,k+2,k+1,k+3,k+2);else ix.push(k,k+2,k+1,k+1,k+2,k+3);}
        }
        const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(v,3));g.setIndex(ix);g.computeVertexNormals();
        F.add(g,trim);
      }
    }
  }
  for(const s of [-1,1]){
    F.box(1.42,.105,.07,trim,0,.47+a*.42,s*2.065);
    F.box(.42,.10,.018,'#e4e6df',0,.56+a*.62,s*2.092);
  }
  P.box(1.37,.048,.125,null,0,style==='sedan'?.865:t-.026,style==='sedan'?-1.997:p.rearRoof-.045);
  F.strip(0,.775+a,-2.1,.69,.038,'#831f27');
  F.strip(0,.76+a*.65,2.105,.098,.067,'#dae4e7');
  F.box(SUV?1.02:.66,SUV?.26:.13,.032,'#263039',0,.75+a*.63,2.08);
  for(let i=0;i<(SUV?3:2);i++)
    F.box(SUV?.9:.55,.022,.035,'#7c8991',0,.72+a*.65+i*.065,2.083);
  return {paint:finish(paint),fixed:finish(fixed),wheel:makeWheel(p.wheel),radius:p.wheel,roof:p.roof};
}
export function parkingGeometries(style){
  const {paint,fixed,wheel,radius}=carGeometries(style,1.30),extras=[fixed];
  for(const x of [-.8,.8])for(const z of [-1.30,1.30])extras.push(wheel.clone().translate(x,radius,z));
  wheel.dispose();
  return [paint,finish(extras)];
}
export function makeMovingCar(color,style){
  const {paint,fixed,wheel,radius,roof}=carGeometries(style);
  const mat=new THREE.MeshLambertMaterial({vertexColors:true,flatShading:true});
  const group=new THREE.Group(),body=new THREE.Group();group.add(body);
  body.add(new THREE.Mesh(finish([paintVertices(paint,color),fixed]),mat));
  const wheels=[];
  for(const x of [-.8,.8])for(const z of [-1.22,1.22]){
    const w=new THREE.Mesh(wheel,mat);w.position.set(x,radius,z);body.add(w);wheels.push(w);
  }
  group.name='Saaren auto';group.userData.carStyle=style;group.userData.carRoofHeight=roof;group.visible=false;
  return {group,material:mat,animate(dt,speed,pitch,roll){
    for(const w of wheels)w.rotation.x+=speed*dt/radius;
    body.rotation.x=pitch;body.rotation.z=roll;
  }};
}

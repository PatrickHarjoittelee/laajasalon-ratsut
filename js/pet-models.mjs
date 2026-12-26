// Player-owned companions. One small vertex-coloured mesh per articulated part;
// no external textures, loaders, or assets. Origin on the ground, forward +Z.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { petCoatPalette, petCoatChoices } from './pet-coats.mjs';
export { petCoatChoices } from './pet-coats.mjs';

export const PET_MODEL_VARIANTS = Object.freeze({
  dog: Object.freeze(['Labradori', 'Kultainennoutaja', 'Terrieri']),
  cat: Object.freeze(['Musta kissa', 'Punainen tiikeri', 'Harmaavalkoinen kissa']),
  capybara: Object.freeze(['Hunajanruskea', 'Kuparinruskea', 'Tummanruskea']),
});
export const PET_COLLAR_NAMES = Object.freeze(['Peruspanta', 'Punainen rusetti', 'Kukkapanta', 'Juhlapanta']);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const index=(value,n)=>Number.isInteger(Number(value))?clamp(Number(value),0,n-1):0;
const ell=(color,scale,at,rx=0,rz=0,ry=0)=>({shape:'ell',color,scale,at,rx,rz,ry});
const box=(color,scale,at,rx=0,rz=0,ry=0)=>({shape:'box',color,scale,at,rx,rz,ry});
const cone=(color,scale,at,rx=0,rz=0,ry=0)=>({shape:'cone',color,scale,at,rx,rz,ry});
const ring=(color,scale,at,rx=0,rz=0,ry=0)=>({shape:'ring',color,scale,at,rx,rz,ry});
const segment=(color,a,b,r)=>{const axis=new THREE.Vector3().fromArray(b).sub(new THREE.Vector3().fromArray(a));const mid=a.map((v,i)=>(v+b[i])/2);return {shape:'segment',color,at:mid,scale:[r,axis.length()/2+r*.50,r],q:new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),axis.normalize())};};
function mesh(parts,material,name) {
  const gs=[];
  for(const p of parts) {
    const g=p.shape==='box'?new THREE.BoxGeometry(1,1,1):p.shape==='cone'?new THREE.ConeGeometry(1,2,6):p.shape==='ring'?new THREE.TorusGeometry(1,.13,6,16):new THREE.SphereGeometry(1,10,7);
    g.scale(...p.scale);
    if(p.q)g.applyQuaternion(p.q);else {g.rotateX(p.rx||0);g.rotateZ(p.rz||0);g.rotateY(p.ry||0);}
    g.translate(...p.at);
    const c=new THREE.Color(p.color), colors=new Float32Array(g.attributes.position.count*3);
    for(let i=0;i<colors.length;i+=3){colors[i]=c.r;colors[i+1]=c.g;colors[i+2]=c.b;}
    g.setAttribute('color',new THREE.BufferAttribute(colors,3));gs.push(g);
  }
  const g=mergeGeometries(gs,false); gs.forEach(p=>p.dispose());
  const m=new THREE.Mesh(g,material);m.name=name;m.castShadow=true;m.receiveShadow=true;return m;
}
function part(parent,material,name,origin,parts) {
  const g=new THREE.Group(); g.name=name;g.position.set(...origin);if(parts.length)g.add(mesh(parts,material,name));parent.add(g);return g;
}
const eye='#211f20', pupil='#090b0d', glint='#e9e9e2', nose='#282421';
const dogs=[
 {coat:'#312d2a',light:'#484039',ear:'#292620',size:1,head:1,earType:'floppy'},
 {coat:'#c89249',light:'#f0c77b',ear:'#b97b37',size:1.04,head:.97,earType:'long'},
 {coat:'#e9e1d0',light:'#fff2dd',ear:'#9a623b',size:.76,head:1.07,earType:'pointed'},
];
const cats=[
 {coat:'#333137',light:'#46434a',ear:'#8e6e72',eyes:'#c6be63',size:1},
 {coat:'#cb8043',light:'#e9b179',ear:'#d28f87',eyes:'#b8bf65',size:1.03},
 {coat:'#89929a',light:'#f3ede1',ear:'#dfaeb0',eyes:'#7facdf',size:.97},
];
const capys=[
 {coat:'#b98c56',light:'#d2ad79',ear:'#8b654b',size:.95},
 {coat:'#9c6240',light:'#bb845c',ear:'#6f4939',size:1},
 {coat:'#74543e',light:'#a37a59',ear:'#553f32',size:1.06},
];
function collarParts(style,at,r,tilt,kind) {
  const [x,y,z]=at;
  const colors=['#377c9c','#c82b42','#e1b5b3','#236c5d'];
  // Ring lies around neck, with the clip at its top outside the ring.
  const out=[ring(colors[style],[r,r*.83,.76*r],at,-tilt),
    box('#e6c58e',[.028,.027,.017],[x,y+r*.82*Math.cos(tilt),z-r*.82*Math.sin(tilt)])];
  const front=[x,y-r*.61,z+r*.99];
  if(style===1){
    out.push(ell('#ed3652',[r*.47,r*.27,r*.12],[front[0]-r*.36,front[1],front[2]],0,.19),ell('#ed3652',[r*.47,r*.27,r*.12],[front[0]+r*.36,front[1],front[2]],0,-.19),ell('#ffe099',[r*.18,r*.16,r*.14],front));
  } else if(style===2){
    for(let i=0;i<6;i++)out.push(ell(i%2?'#f976ab':'#ffb3cb',[r*.24,r*.23,r*.12],[front[0]+Math.cos(i*Math.PI/3)*r*.23,front[1]+Math.sin(i*Math.PI/3)*r*.23,front[2]]));
    out.push(ell('#ffe394',[r*.16,r*.16,r*.13],[front[0],front[1],front[2]+r*.05]));
  } else if(style===3){
    for(let i=0;i<5;i++){const a=(i-2)*.42;out.push(ell('#e7c466',[r*.15,r*.15,r*.15],[Math.sin(a)*r,y-Math.cos(a)*r*.84,z+r*.05]));}
    out.push(box('#f7cf77',[r*.30,r*.30,r*.11],[front[0],front[1]-r*.17,front[2]],0,Math.PI/4));
  }else out.push(ell('#dfb76a',[r*.16,r*.19,r*.09],front));
  return out;
}
function eyes(parts,at,sz,iris) {
  // Eye glints lie slightly forward and above the colored iris.
  for(const s of [-1,1]){
    const [x,y,z]=at;parts.push(ell(eye,[sz*1.1,sz*1.1,sz*.79],[s*x,y,z]));
    parts.push(ell(iris||'#5e4d35',[sz*.79,sz*.80,sz*.56],[s*(x+.002),y+.001,z+sz*.45]));
    parts.push(ell(pupil,[sz*.44,sz*.66,sz*.47],[s*(x+.002),y,z+sz*.70]));
    parts.push(ell(glint,[sz*.20,sz*.20,sz*.17],[s*x-.002,y+sz*.29,z+sz*.96]));
  }
}
function dogGeometry(v,c) {
  const {coat,light,ear,size,head:hs,earType}={...dogs[v],...petCoatPalette('dog',v,c)},hip=.245,r=.031;
  const body=[ell(coat,[.132,.150,.247],[0,.331,-.033]),ell(coat,[.131,.15,.13],[0,.342,.148]),ell(light,[.107,.12,.10],[0,.301,.175]),ell(coat,[.115,.144,.127],[0,.421,.189],-.36),ell(coat,[.131,.133,.131],[0,.331,-.211])];
  const h=[0,.555,.267];const head=[ell(coat,[.115*hs,.097*hs,.125*hs],[0,0,0]),ell(light,[.084*hs,.057,.090*hs],[0,-.041,.103]),ell(light,[.073*hs,.049,.066*hs],[0,-.061,.113]),ell(nose,[.047*hs,.026,.027],[0,-.030,.183])];
  eyes(head,[.078*hs,.022,.092],.015,'#9b7955');
  if(v===2)head.push(ell(ear,[.049,.057,.030],[-.074,.039,.096],0,-.25));
  for(const s of [-1,1]) {
    if(earType==='pointed')head.push(cone(ear,[.039,.064,.041],[s*.078,.111,-.024],-.05,s*-.17),cone('#bf8775',[.022,.038,.023],[s*.078,.115,.002],-.06,s*-.17));
    else head.push(ell(ear,[.044,earType==='long'?.099:.073,.052],[s*.101,-.008,-.020],.10,s*.17));
  }
  const tail=v===1?[segment(coat,[0,0,0],[0,.077,-.13],.038),ell(light,[.038,.052,.11],[0,.103,-.154],.72)]:v===2?[segment(ear,[0,0,0],[0,.086,-.073],.028),ell(light,[.023,.043,.039],[0,.10,-.087],.65)]:[segment(coat,[0,0,0],[0,.045,-.16],.029),ell(coat,[.024,.029,.080],[0,.057,-.155],.43)];
  return {body,head,headOrigin:h,tail,tailOrigin:[0,.363,-.247],hip,r,size,coat,light,legX:.094,frontZ:.146,backZ:-.20,legWidth:.043,neck:[0,.442,.218],neckR:.107,neckTilt:.43};
}
function catGeometry(v,c) {
  const {coat,light,ear,eyes:iris,size,stripe='#8e532e'}={...cats[v],...petCoatPalette('cat',v,c)},hip=.184,r=.025;
  const body=[ell(coat,[.098,.114,.204],[0,.274,-.034]),ell(light,[.084,.075,.13],[0,.228,.025]),ell(coat,[.097,.097,.097],[0,.285,-.177]),ell(coat,[.075,.111,.080],[0,.339,.157],-.35)];
  if(v===1)for(let i=0;i<4;i++)body.push(ell(stripe,[.078,.020,.023],[0,.367,-.16+i*.084],0,0,.03));
  const head=[ell(coat,[.093,.079,.084],[0,0,0]),ell(light,[.048,.035,.032],[-.032,-.029,.073]),ell(light,[.048,.035,.032],[.032,-.029,.073]),ell(v===0?'#523f43':'#c07779',[.023,.012,.014],[0,-.013,.105])];
  eyes(head,[.053,.014,.059],.017,iris);
  if(v===1){head.push(ell(stripe,[.014,.028,.018],[0,.049,.055],0,.25));}
  for(const s of [-1,1]) {
    head.push(cone(coat,[.045,.061,.038],[s*.061,.087,-.024],-.12,s*-.17),cone(ear,[.025,.038,.020],[s*.061,.093,.003],-.12,s*-.17));
    // two short whiskers per cheek; fine geometry, not giant cartoon wires
    for(const dy of [-.008,.008])head.push(segment(v===0?'#bcbcbc':'#826b5c',[s*.059,-.029,.088],[s*.117,-.027+dy,.104],.0025));
  }
  const tail=[segment(coat,[0,0,0],[0,.053,-.12],.026),segment(coat,[0,.053,-.12],[0,.163,-.17],.023),segment(v===2?light:coat,[0,.163,-.17],[0,.23,-.145],.021)];
  if(v===1)tail.push(ell(stripe,[.024,.028,.025],[0,.175,-.166]));
  return {body,head,headOrigin:[0,.42,.202],tail,tailOrigin:[0,.306,-.206],hip,r,size,coat,light,legX:.072,frontZ:.126,backZ:-.16,legWidth:.030,neck:[0,.345,.157],neckR:.076,neckTilt:.50};
}
function capyGeometry(v,c) {
  const {coat,light,ear,size}={...capys[v],...petCoatPalette('capybara',v,c)},hip=.158,r=.032;
  const body=[ell(coat,[.141,.163,.235],[0,.295,-.056]),ell(light,[.12,.111,.18],[0,.222,-.023]),ell(coat,[.13,.14,.12],[0,.30,-.221]),ell(coat,[.112,.137,.121],[0,.359,.147],-.20)];
  const head=[ell(coat,[.118,.119,.130],[0,0,0]),ell(light,[.104,.089,.129],[0,-.032,.098]),ell(light,[.088,.075,.070],[0,-.034,.176]),ell(ear,[.069,.029,.036],[0,.014,.222])];
  for(const s of [-1,1])head.push(ell('#504035',[.018,.012,.013],[s*.039,.026,.245]),ell(ear,[.038,.046,.023],[s*.080,.083,-.066],.10,s*.20),ell(light,[.025,.029,.013],[s*.080,.088,-.041],.10,s*.20));
  eyes(head,[.087,.041,.067],.0145,'#62523a');
  return {body,head,headOrigin:[0,.432,.205],tail:[],tailOrigin:[0,.24,-.26],hip,r,size,coat,light,legX:.104,frontZ:.126,backZ:-.20,legWidth:.047,neck:[0,.359,.179],neckR:.111,neckTilt:.25};
}

// Each leg has two articulated bones. Solve to the desired foot position so
// stationary feet touch y=0 and the walking support phase does not slide up.
function makeLeg(root,material,origin,hipY,r,w,coat,light,i) {
  const a=(hipY-r+.024)*.53,b=(hipY-r+.024)*.47;
  const upper=part(root,material,`Pet upper leg ${i}`,origin,[ell(coat,[w,a*.79,w],[0,-a*.48,0])]);
  const lower=part(upper,material,`Pet lower leg ${i}`,[0,-a,0],[ell(light,[w*.76,b*.76,w*.80],[0,-b*.45,0])]);
  const foot=part(lower,material,`Pet paw ${i}`,[0,-b,0],[ell(coat,[w*.96,r,w*1.2],[0,0,w*.35])]);
  return {upper,lower,foot,pose(z,y){
    const dy=hipY-y,d=clamp(Math.hypot(z,dy),.001,a+b-.00001);
    // Front elbows and rear hocks fold in opposite directions.
    const bend=i<2?1:-1;
    const A=Math.acos(clamp((a*a+d*d-b*b)/(2*a*d),-1,1));
    const B=Math.PI-Math.acos(clamp((a*a+b*b-d*d)/(2*a*b),-1,1));
    upper.rotation.x=Math.atan2(-z,dy)-bend*A;
    lower.rotation.x=bend*B;foot.rotation.x=-(upper.rotation.x+lower.rotation.x);
  }};
}

export function createPetModel(kind, variant=0, collar=0, coat=0) {
  const species=Object.hasOwn(PET_MODEL_VARIANTS,kind)?kind:'dog';
  variant=index(variant,3);collar=index(collar,4);
  coat=Number.isInteger(Number(coat))&&Number(coat)>=0&&Number(coat)<petCoatChoices(species,variant).length?Number(coat):0;
  const d=({dog:dogGeometry,cat:catGeometry,capybara:capyGeometry})[species](variant,coat);
  const group=new THREE.Group();group.name=`Pet ${species} ${variant}`;
  const rig=new THREE.Group();rig.name='Pet rig';rig.scale.setScalar(d.size);group.add(rig);
  const material=new THREE.MeshLambertMaterial({vertexColors:true});
  // Broad shoulder/hip junctions blend into the moving thighs at every pose.
  const joints=[];
  for(const z of [d.frontZ,d.backZ])for(const side of [-1,1])
    joints.push(ell(d.coat,[d.legWidth*1.30,Math.max(.055,d.hip*.33),d.legWidth*1.45],[side*d.legX*.76,d.hip+.029,z]));
  rig.add(mesh([...d.body,...joints,...collarParts(collar,d.neck,d.neckR,d.neckTilt,species)],material,'Pet body and collar'));
  const head=part(rig,material,'Pet head',d.headOrigin,d.head);
  const tail=part(rig,material,'Pet tail',d.tailOrigin,d.tail);
  const legs=[];
  for(const z of [d.frontZ,d.backZ])for(const s of [-1,1])legs.push(makeLeg(rig,material,[s*d.legX,d.hip,z],d.hip,d.r,d.legWidth,d.coat,d.light,legs.length));
  const leashAnchor=new THREE.Object3D();leashAnchor.name='Pet leash clip';leashAnchor.position.set(d.neck[0],d.neck[1]+d.neckR*.83*Math.cos(d.neckTilt),d.neck[2]-d.neckR*.83*Math.sin(d.neckTilt));rig.add(leashAnchor);
  let phase=0,idle=0,carried=false,walk=0;
  const pose=()=>{
    // Sit into the carrier with haunches down, chest up and folded paws.
    // Rotate the internal rig rather than stretching the model vertically.
    rig.rotation.x=carried?-.64:0;rig.position.y=carried?.12*d.size:0;
    const stride=(species==='cat'?.059:species==='capybara'?.046:.072)*walk;
    legs.forEach((leg,i)=>{
      const p=phase+(i===0||i===3?0:Math.PI), swing=Math.sin(p);
      if(carried)leg.pose((i<2?.016:-.045),d.r+d.hip*(i<2?.50:.65));
      else leg.pose(Math.cos(p)*stride,d.r+Math.max(0,swing)*stride*.60);
    });
    head.rotation.x=carried?.58:Math.sin(phase*2)*.025*walk+Math.sin(idle*1.8)*.012;
    head.rotation.y=carried?0:Math.sin(idle*.85)*.045*(1-walk);
    tail.rotation.x=carried?1.27:0;
    tail.rotation.y=carried?0:Math.sin(idle*(species==='dog'?5.0:1.8))*(species==='dog'?.37:.14);
  };
  pose();
  return { group, leashAnchor, species, variant, collar, coat,
    update(dt,moving=false) {
      dt=clamp(Number.isFinite(dt)?dt:0,0,.1);idle+=dt;
      const speed=typeof moving==='number'?(Number.isFinite(moving)?Math.max(0,moving):0):moving?1.25:0;
      const target=carried?0:clamp(speed/.85,0,1);
      walk+=(target-walk)*Math.min(1,dt*11);
      if(walk<.001)walk=0;
      phase+=dt*(4.4+Math.min(speed,3)*2.1)*walk;
      pose();
    },
    setCarried(value){value=!!value;if(carried===value)return;carried=value;walk=0;if(!carried){group.matrixAutoUpdate=true;group.updateMatrix();}pose();},
    dispose(){group.traverse(o=>{if(o.geometry)o.geometry.dispose();});material.dispose();},
  };
}

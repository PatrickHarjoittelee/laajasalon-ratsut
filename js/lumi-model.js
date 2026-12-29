import { fitSaddle } from './saddle.mjs';
import { fitBlanket, PAD_COLORS, BLANKET_COLORS } from './horse-tack.mjs';
// Coordinates in metres, +z forward. One read-only source mesh for all saves.
import * as T from 'three';
import data from '../assets/lumi.mjs';
import { parts, riderAccessories, createWalker as walkingRig, BREEDS, decodeLook, DEFAULT_LOOK } from './horse.js';
import { riderColors } from './rider.mjs';
import { garmentAccent } from './rider-patterns.mjs';
import { dressForGear, coatSurface, coatDetails, whipMesh, legGear, GLOVE } from './experience-gear.mjs';
import { shortSleeve, helmetHasDetail, helmetPaint, fitRiderApparel } from './rider-apparel.mjs';

export const bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
export const material = new T.MeshLambertMaterial({ vertexColors: true });
function unpack(source) {
  const b = bytes(source.vertices), v = new Int16Array(b.buffer);
  const points = [];
  for (let i=0; i<b.length; i+=16) {
    points.push({ x:v[i/2]/10000, y:v[i/2+1]/10000, z:v[i/2+2]/10000,
      mat:b[i+6], part:b[i+7], bones:b.subarray(i+8,i+12), weights:b.subarray(i+12,i+16) });
  }
  return { points, faces:new Uint16Array(bytes(source.indices).buffer),
    palette:source.palette.map(hex => new T.Color('#'+hex)) };
}
const horse = fitSaddle(unpack(data.horse)), rider = unpack(data.rider);
export const horseLegGear=(kind,sx,bone,lw)=>legGear(kind,horse.points,sx,bone,1+(lw-.18)*3.1,material);
let blanketedHorse;
const white = new T.Color('#fff6de');
const clamp = x => Math.max(0, Math.min(1,x));
// The legacy walking rig uses a 1.56x torso fit. Keep that joint fit,
// but normalize the whole rig back to the mounted avatar's scale.
const WALKING_TORSO_FIT = 1.56;

function geometry(src, transform, skin=false) {
  const indices=[], map=new Int32Array(src.points.length).fill(-1);
  const coords=[], colors=[], joints=[], weights=[], c=new T.Color(), p=new T.Vector3();
  src.points.forEach((v,i) => {
    p.set(v.x,v.y,v.z); c.copy(src.palette[v.mat]);
    if (transform(v,p,c)===false) return;
    map[i]=coords.length/3;
    coords.push(p.x,p.y,p.z); colors.push(c.r,c.g,c.b);
    if (skin) { joints.push(...v.bones); weights.push(...v.weights); }
  });
  for (let i=0;i<src.faces.length;i+=3) {
    const a=map[src.faces[i]], b=map[src.faces[i+1]], d=map[src.faces[i+2]];
    if (a>=0 && b>=0 && d>=0) indices.push(a,b,d);
  }
  const geo=new T.BufferGeometry();
  geo.setIndex(indices);
  geo.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  if (skin) {
    geo.setAttribute('skinIndex',new T.Uint8BufferAttribute(joints,4));
    geo.setAttribute('skinWeight',new T.Uint8BufferAttribute(weights,4,true));
  }
  geo.computeVertexNormals();
  return geo;
}

// Width, height, length. Keep these axes on a common parent so the bind
// matrices and all nine actions follow the same proportions.
export const proportions = [
  [1.14,.98,1.01], [1.27,.89,.92], [1.16,.94,.97], [.88,1,.95],
  [.91,1.035,1.07], [1.12,1.025,1.035], [1.2,.96,.96], [1,1,1],
];

export function horseSurface(B,L,coat,mane,saddle,tacked,gear={}) {
  const base=new T.Color(coat), hair=new T.Color(mane), leather=new T.Color(saddle);
  const pad=new T.Color(PAD_COLORS[gear.pad]||PAD_COLORS.none);
  const blanket=BLANKET_COLORS[gear.blanket];
  const src=blanket?(blanketedHorse ||= fitBlanket(horse)):horse;
  return geometry(src, ({x,y,z,mat:m},p,c) => {
    if (blanket && z<.55 && (m===10||m===16||m===0)) return false;
    const side=Math.abs(x), leg=y<.83 && z>-.99;
    if (m===1 || (m>=2 && m<=4) || (leg && (m===5 || m===7))) {
      c.copy(base);
      if (leg) {
        const stocking=L.socks===2 || (L.socks===1 && z<0);
        const dark=clamp((.72-y)*2);
        c.multiplyScalar(1-dark*(L.pat===2?.91:.58));
        if (stocking) c.lerp(white,clamp((.365-y)*48));
        const width=1+(B.lw-.18)*3.1*clamp((.87-y)*3);
        p.x=Math.sign(x)*.169+(x-Math.sign(x)*.169)*width;
      }
      if (y>.8 && z<.8) {
        const spots=Math.sin(y*12+z*6)+Math.cos(z*11-x*6)+Math.sin(z*4+y*4);
        if (L.body===1 && spots>.53) c.lerp(white,.95);
        if (L.body===2 && Math.sin(z*35)*Math.sin(y*30)>.57) c.lerp(white,.92);
        if (L.body===3 && side<.059 && y>1.51) c.multiplyScalar(.23);
        if (L.pat===1) c.lerp(white,.23+.24*Math.cos(y*46)*Math.cos(z*42));
        c.multiplyScalar(1+.12*(y-1.22));
      }
      if (z>1.16 && y>1.78 && y<2.12 && z+.65*y>2.56 && L.face>=2) {
        c.lerp(white,clamp(((L.face===2?.033:.076)-side)*75));
      }
      // A subtle dish on the Arabian bridge, above the noseband.
      if (L.breed===3 && z>1.26 && side<.09) p.z-=.026*Math.exp(-(((y-1.93)/.055)**2));
    } else if (m===7 && y>1.8 && z>1.18 && side<.07) {
      if (!L.face) return false;
    } else if (m===13 || m===14 || m===15) {
      c.copy(hair).multiplyScalar(m===13?1:.73);
      if (z<-.78) {
        p.x*=B.tw/.2;
        p.y-=clamp(1.42-y)*(B.tl-.93);
        if (L.breed===3) p.z-=.29*clamp(1.42-y);
      } else if (z<1.01) {
        const tip=clamp(side*5.5);
        if (B.maneStyle==='upright') {
          p.x*=.28; p.y+=tip*.29; p.z+=tip*.11;
          if (side<.075) c.set('#30231c');
        } else {
          p.x*=1+(B.mw-.13)*3;
          p.y-=tip*(B.ml-.92)*.59;
          p.z-=tip*(B.mw-.13);
        }
      } else if (y>2.03) {
        p.x*=.8+B.fore*.24; p.y-=(B.fore-1)*clamp(z-1.09)*.59;
      }
    } else if (m===10 && z<.55) c.copy(leather);
    else if (m===16) c.copy(pad);
    else if (m===18) {
      c.set(blanket);
      // A subtle fabric sheen with longitudinal seams and a chest binding.
      c.multiplyScalar(.94+.05*Math.cos(z*45)*Math.cos(y*65));
      if (Math.abs(z-.33)<.027 || Math.abs(z+.43)<.02) c.multiplyScalar(.73);
    } else if (m===8 || m===9) c.lerp(base,.22);
    if (gear.ears==='navy' && m===1 && y>2.13 && z>.95) c.set(y>2.27?'#d9b45a':'#28396b');
    if (!tacked && ((m===10 && (z<.55 || y<1.91 || (y>2.04 && z>1.08))) || m===16 || m===0 || (m===5 && z>.9))) return false;
  },true);
}

// Torson etupinta korkeudella y: napit ja vetoketju istuvat kiinni takissa.
function torsoFront(y) {
  let near=0,z=.12;
  for (const v of rider.points) if (v.mat===2 && v.part===1 && Math.abs(v.x)<.05 && v.z>0) {
    const w=1/(.0004+(v.y-y)**2+.2*v.x*v.x); near+=w; z+=(v.z-z)*w/near;
  }
  return z;
}

function clothes(c,color,pattern,x,y,z) {
  c.set(color);
  if (pattern && pattern!=='plain') c.lerp(white,.68*garmentAccent(pattern, .5+Math.atan2(x,z)/6.283, y*2));
}

// Both walking and mounted figures share the same face, torso and wardrobe.
export function riderModel(options,walking=false) {
  const look={body:'girl',hairStyle:'straight',hairLength:'short',...options.riderLook};
  const colors={...riderColors(look),...options.riderColor};
  if (!options.riderLook && options.rider) colors.shirt=options.rider;
  const gear=options.gear||{};
  dressForGear(look,colors,gear);
  const boy=look.body==='boy', sw=boy?1.12:1, skin=new T.Color(colors.skin);
  const group=new T.Group(); group.name='Ratsastaja';
  const geometryFor = lower => geometry(rider,({x,y,z,mat:m,part},p,c)=>{
    if ((part===3)!==lower || (walking && part===2)) return false;
    if (m===3) c.copy(skin);
    if (m===11) c.set(colors.eyeColor);
    if (m===13) { c.set(colors.helmet); helmetPaint(look.helmet,{x,y,z},p,c); }
    if (m===6) c.set(part===3?colors.boots:gear.gloves==='white'?GLOVE:'#30232a');
    if (m===1 || m===5) clothes(c,colors.pants,look.pantsPattern,x,y,z);
    if (m===2) {
      clothes(c,colors.shirt,look.shirtPattern,x,y,z);
      if(part===2 && shortSleeve(look.shirtStyle)) c.lerp(skin,clamp((2.09-y)/.035));
      if(part===1) coatSurface(gear.outer,{x,y,z},p,c);
    }
    if (m===8 || m===7) c.set(colors.hairColor).multiplyScalar(m===7?.64:1);
    if (m===14 && look.faceDetail==='smile') { p.y+=Math.abs(x)*.19; p.x*=1.24; }
    if (boy && y>2.24 && y<2.435) p.x*=1+.105*clamp((2.435-y)*7);
    if (!lower && y<2.22) p.x*=sw;
  });
  const upper=new T.Mesh(geometryFor(false),material);
  upper.castShadow=true; group.add(upper);
  if(shortSleeve(look.shirtStyle)||helmetHasDetail(look.helmet)) {
    const gear=parts(); fitRiderApparel(gear,look,colors,sw);
    const detail=gear.mesh(); detail.name='Varusteiden yksityiskohdat'; group.add(detail);
  }
  if(gear.outer&&gear.outer!=='none') {
    const coat=parts(); coatDetails(coat,gear.outer,torsoFront,sw);
    const detail=coat.mesh(); detail.name='Päällysvaate'; group.add(detail);
  }
  if(gear.whip==='black'&&!walking) {
    const whip=whipMesh(material);whip.position.set(.137*sw,1.93,.27);whip.rotation.set(.95,0,.3);group.add(whip);
  }
  const accessories=parts();
  riderAccessories(accessories,look,colors,skin);
  for (const sign of [-1,1]) {
    if (look.faceDetail==='freckles') for (const [x,y,z] of [[.055,2.823,.212],[.081,2.817,.199],[.104,2.829,.18],[.09,2.8,.188]]) {
      accessories.S(.006,skin.clone().multiplyScalar(.45),sign*x,y,z);
    }
    if (look.faceDetail==='rosy') accessories.E(.039,.022,.012,'#d88179',sign*.106,2.812,.175);
  }
  // The sleeve follows the same hand anchor used by the reins.
  if (!walking) for (const sign of [-1,1]) {
    const a=new T.Vector3(sign*.204*sw,1.93,-.016);
    const b=new T.Vector3(sign*.126*sw,1.918,.257);
    const center=a.clone().lerp(b,.5);
    const sleeve=new T.CapsuleGeometry(.044,.193,4,12);
    sleeve.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize()));
    sleeve.translate(center.x,center.y,center.z);
    const pos=sleeve.attributes.position,arr=[],c=new T.Color();
    for(let i=0;i<pos.count;i++) {
      clothes(c,colors.shirt,look.shirtPattern,pos.getX(i),pos.getY(i),pos.getZ(i));
      if(shortSleeve(look.shirtStyle)) c.copy(skin);
      arr.push(c.r,c.g,c.b);
    }
    sleeve.setAttribute('color',new T.Float32BufferAttribute(arr,3));
    const forearm=new T.Mesh(sleeve,material); forearm.name='Hihan alavarsi'; group.add(forearm);
  }
  const acc=accessories.mesh();
  acc.scale.set(.78,.78,.76);acc.position.set(0,2.36-2.85*.78,.005);group.add(acc);
  if (walking) {
    const mesh=new T.Group();group.scale.setScalar(WALKING_TORSO_FIT);
    group.position.y=1.94-1.74*WALKING_TORSO_FIT;mesh.add(group);
    return { mesh,sw,shirt:colors.shirt,skin:colors.skin,nb:{belly:false},pants:colors.pants,
      shirtPattern:look.shirtPattern,pantsPattern:look.pantsPattern,shirtStyle:look.shirtStyle };
  }
  const legs=new T.Mesh(geometryFor(true),material);legs.castShadow=true;
  return {group,legs,sw};
}
export function createWalker(options={}) {
  const breed=BREEDS[decodeLook(options.look ?? DEFAULT_LOOK).breed];
  return walkingRig({...options,torsoModel:riderModel(options,true),handColor:options.gear?.gloves==='white'?GLOVE:null,
    whip:options.gear?.whip==='black'?whipMesh(material):null,scale:breed.riderK/WALKING_TORSO_FIT});
}

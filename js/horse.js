import { walkCycle } from './walk-cycle.mjs';
// Pyöreä sarjakuvamainen hevonen ja ratsastaja (oma malli, rakennettu pehmeistä ellipsoideista ja kartioista).
// Askellajit: kävely, ravi ja laukka, joilla on omat jalkojen vaiheet, keinunta ja ratsastajan asento.
import * as THREE from 'three';
import { riderColors } from './rider.mjs';
import { garmentAccent } from './rider-patterns.mjs';
import { shortSleeve } from './rider-apparel.mjs';
import { HEAD_MIN_Z, HEAD_MAX_Z, headPoint, headSection, faceMarkWeight } from './horse-head.mjs';
import { createReins } from './horse-reins.mjs';
import { barrelShade, neckShade, legShade } from './horse-coat.mjs';

export const gaitOf = (speed) => {
  const sp = Math.abs(speed);
  return sp < 4.2 ? 'walk' : sp < 9.5 ? 'trot' : sp < 15 ? 'canter' : 'gallop';
};
export const GAIT_NAME = { walk: 'Kävely', trot: 'Ravi', canter: 'Laukka', gallop: 'Kiitolaukka' };

import { groundFoot, legPose, FRONT_LENGTHS, HIND_LENGTHS, HOOF_CLEARANCE } from './horse-gait.mjs';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// ---------- Rodut ja merkit ----------
// Rotu, merkit ja harjan väri kulkevat verkossa yhtenä pienenä kokonaislukuna (look 0..16383).
export const BREEDS = [
  { name: 'Suomenhevonen', info: 'Tanakka, sitkeä ja ystävällinen, Suomen oma hevonen',
    scale: 1.0, bw: 0.86, bh: 0.92, bl: 1.85, H: 0.86, lw: 0.21, nL: 0.85, nw: 0.46, nA: 0.62,
    hw: 0.33, hh: 0.4, hl: 0.72, hA: 0.38, mw: 0.15, ml: 0.95, tw: 0.22, tl: 0.85, tA: -0.35, feather: 1, fore: 1.0, ear: 0.11, riderK: 1 },
  { name: 'Shetlanninponi', info: 'Pieni ja pörröinen, valtava harja ja häntä',
    scale: 0.68, bw: 0.9, bh: 1.0, bl: 1.5, H: 0.6, lw: 0.24, nL: 0.62, nw: 0.5, nA: 0.65,
    hw: 0.38, hh: 0.44, hl: 0.66, hA: 0.4, mw: 0.22, ml: 1.0, tw: 0.3, tl: 1.0, tA: -0.2, feather: 1, fore: 1.5, ear: 0.1, riderK: 0.78 },
  { name: 'Islanninhevonen', info: 'Matala ja vahva, paksu harja ja otsatukka',
    scale: 0.85, bw: 0.84, bh: 0.9, bl: 1.7, H: 0.78, lw: 0.2, nL: 0.78, nw: 0.44, nA: 0.6,
    hw: 0.32, hh: 0.4, hl: 0.7, hA: 0.38, mw: 0.2, ml: 1.05, tw: 0.26, tl: 1.0, tA: -0.3, feather: 0, fore: 1.4, ear: 0.1, riderK: 0.95 },
  { name: 'Arabianhevonen', info: 'Siro, kaarevakaulainen ja ylväs',
    scale: 0.97, bw: 0.7, bh: 0.78, bl: 1.7, H: 1.02, lw: 0.15, nL: 1.0, nw: 0.3, nA: 0.36,
    hw: 0.25, hh: 0.34, hl: 0.6, hA: 0.62, mw: 0.09, ml: 1.0, tw: 0.14, tl: 1.0, tA: -0.85, feather: 0, fore: 0.5, ear: 0.09, riderK: 1 },
  { name: 'Englannintäysiverinen', info: 'Siro, pitkäjalkainen laukkahevonen',
    scale: 1.07, bw: 0.72, bh: 0.84, bl: 2.0, H: 1.1, lw: 0.15, nL: 1.05, nw: 0.3, nA: 0.5,
    hw: 0.26, hh: 0.36, hl: 0.8, hA: 0.38, mw: 0.08, ml: 1.0, tw: 0.15, tl: 1.0, tA: -0.45, feather: 0, fore: 0.4, ear: 0.1, riderK: 1 },
  { name: 'Friisiläinen', info: 'Korkeakaulainen hevonen, jolla on pitkä harja ja tuuheat vuohiskarvat',
    scale: 1.08, bw: 0.87, bh: 0.94, bl: 1.91, H: 0.96, lw: 0.205, nL: 1.02, nw: 0.48, nA: 0.45,
    hw: 0.31, hh: 0.41, hl: 0.77, hA: 0.43, mw: 0.22, ml: 1.65, tw: 0.27, tl: 1.14, tA: -0.22,
    feather: 2, fore: 1.6, ear: 0.115, riderK: 1, maneStyle: 'flowing', example: { coat: '#1d1b1b', mane: 1, face: 0, socks: 0, body: 0, pat: 0 } },
  { name: 'Vuonohevonen', info: 'Vankka norjalainen hevonen, jolla on kaksivärinen pystyharja',
    scale: 0.90, bw: 0.87, bh: 0.93, bl: 1.76, H: 0.79, lw: 0.205, nL: 0.80, nw: 0.46, nA: 0.58,
    hw: 0.32, hh: 0.39, hl: 0.69, hA: 0.42, mw: 0.14, ml: 1.0, tw: 0.19, tl: 0.8, tA: -0.30,
    feather: 0, fore: 0.6, ear: 0.10, riderK: .95, maneStyle: 'upright', example: { coat: '#b9783a', mane: 2, face: 0, socks: 0, body: 3, pat: 0 } },
  { name: 'Puoliverinen', info: 'Urheilullinen ratsu, jolla on tasapainoinen rakenne ja joustava askel',
    scale: 1, bw: .78, bh: .86, bl: 1.84, H: .94, lw: .18, nL: .93, nw: .4, nA: .54,
    hw: .3, hh: .37, hl: .7, hA: .4, mw: .13, ml: .92, tw: .2, tl: .93, tA: -.33,
    feather: 0, fore: .94, ear: .11, riderK: 1, example: { coat: '#80391e', mane: 1, face: 1, socks: 1, body: 0, pat: 0 } },
];
export const FACE_NAMES = ['Ei merkkiä', 'Tähti', 'Raita', 'Leveä raita'];
export const SOCK_NAMES = ['Ei sukkia', 'Takasukat', 'Neljä sukkaa'];
export const BODY_NAMES = ['Tasainen', 'Laikut', 'Täplät', 'Selkäraita'];
export const MANES = ['#2b1b10', '#141414', '#e6d9b0', '#f1efe9', '#7a4524', '#8a8680'];
export const PAT_NAMES = ['Ei', 'Kimo (vaaleat täplät)', 'Tummat jalat'];
export const MANE_NAMES = ['Tumma', 'Musta', 'Vaalea', 'Valkoinen', 'Punaruskea', 'Harmaa'];

export const encodeLook = (o) => (o.breed | (o.face << 3) | (o.socks << 5) | (o.body << 7) | (o.mane << 9) | ((o.pat || 0) << 12));
export function decodeLook(n) {
  n = Number.isInteger(n) ? n : parseInt(n, 10);
  if (!Number.isInteger(n) || n < 0 || n > 16383) n = 0;
  const o = { breed: n & 7, face: (n >> 3) & 3, socks: (n >> 5) & 3, body: (n >> 7) & 3, mane: (n >> 9) & 7, pat: (n >> 12) & 3 };
  if (o.breed >= BREEDS.length) o.breed = 0;
  if (o.socks > 2) o.socks = 0;
  if (o.mane >= MANES.length) o.mane = 0;
  if (o.pat >= PAT_NAMES.length) o.pat = 0;
  return o;
}
export const DEFAULT_LOOK = encodeLook({ breed: 0, face: 2, socks: 1, body: 0, mane: 2 }); // suomenhevonen, raita, takasukat, vaalea harja
const ri = (n) => Math.floor(Math.random() * n);
export const randomLook = () => encodeLook({ breed: ri(BREEDS.length), face: ri(4), socks: ri(3), body: Math.random() < 0.25 ? 1 + ri(3) : 0, mane: ri(MANES.length), pat: Math.random() < 0.25 ? 1 + ri(2) : 0 });

const WHITE = '#f4f1ea';

// ---------- Sulavat muodot: osat kerätään ja yhdistetään yhdeksi meshiksi per liikkuva ryhmä ----------
const matV = new THREE.MeshLambertMaterial({ vertexColors: true });
export function parts() {
  const list = [];
  const add = (g, color, o = {}) => {
    const pos = g.attributes.position, n = pos.count, col = new Float32Array(n * 3);
    const c = new THREE.Color(color), t = new THREE.Color(), glint = new THREE.Color('#a49a8e');
    let y0 = Infinity, y1 = -Infinity;
    if (o.belly) for (let i = 0; i < n; i++) { const y = pos.getY(i); if (y < y0) y0 = y; if (y > y1) y1 = y; }
    for (let i = 0; i < n; i++) {
      const k = o.shade ? o.shade(pos.getX(i) + (o.x || 0), pos.getY(i) + (o.y || 0), pos.getZ(i) + (o.z || 0)) : o.belly ? 1.07 - 0.15 * ((pos.getY(i) - y0) / (y1 - y0 || 1)) : 1; // vatsa vaaleampi, selkä tummempi
      if (o.paint) o.paint(t, i);
      else {
        t.copy(c).multiplyScalar(k);
        // Preserve the character of dark coats without turning highlights gray.
        if (o.shade && k > 1) t.lerp(glint, (k - 1) * .045);
      }
      col[i * 3] = t.r; col[i * 3 + 1] = t.g; col[i * 3 + 2] = t.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    if (o.rx) g.rotateX(o.rx);
    if (o.ry) g.rotateY(o.ry);
    if (o.rz) g.rotateZ(o.rz);
    g.translate(o.x || 0, o.y || 0, o.z || 0);
    list.push(g);
  };
  return {
    E(rx, ry, rz, color, x = 0, y = 0, z = 0, o = {}) { const g = new THREE.SphereGeometry(1, 12, 9); g.scale(rx, ry, rz); add(g, color, { belly: true, ...o, x, y, z }); },
    S(r, color, x = 0, y = 0, z = 0) { const g = new THREE.SphereGeometry(r, 8, 6); add(g, color, { x, y, z }); },
    L(rt, rb, len, color, x = 0, y = 0, z = 0, o = {}) { const g = new THREE.CylinderGeometry(rt, rb, len, 8); g.translate(0, -len / 2, 0); add(g, color, { ...o, x, y, z }); },
    N(rt, rb, len, color, x = 0, y = 0, z = 0, o = {}) { const g = new THREE.CylinderGeometry(rt, rb, len, 9); g.translate(0, len / 2, 0); add(g, color, { ...o, x, y, z }); },
    K(r, h, color, x = 0, y = 0, z = 0, o = {}) { const g = new THREE.ConeGeometry(r, h, 5); g.translate(0, h / 2, 0); add(g, color, { ...o, x, y, z }); },
    X(w, h, d, color, x = 0, y = 0, z = 0, o = {}) { add(new THREE.BoxGeometry(w, h, d), color, { ...o, x, y, z }); },
    G(g, color, x = 0, y = 0, z = 0, o = {}) { add(g, color, { ...o, x, y, z }); },
    mesh() { const m = new THREE.Mesh(mergeGeometries(list, false), matV); m.castShadow = true; list.forEach((g) => g.dispose()); return m; },
  };
}

// Kaareva, latvaa kohti kapeneva suortuva. Liitetään kantavan nivelen meshiin.
function hairLock(points, radius) {
  const path = new THREE.CubicBezierCurve3(...points.map(p => new THREE.Vector3(...p)));
  const segments = 8, radial = 6;
  const g = new THREE.TubeGeometry(path, segments, radius, radial, false);
  const pos = g.getAttribute('position');
  for (let i = 0; i <= segments; i++) {
    const t = i / segments, p = path.getPointAt(t);
    const taper = .64 * (1 - t) + .36 * Math.sin(Math.PI * t) + .055;
    for (let j = 0; j <= radial; j++) {
      const k = i * (radial + 1) + j;
      pos.setXYZ(k, p.x + (pos.getX(k) - p.x) * taper, p.y + (pos.getY(k) - p.y) * taper, p.z + (pos.getZ(k) - p.z) * taper);
    }
  }
  g.computeVertexNormals();
  return g;
}

// Two lightweight GPU morph directions per animated hair mesh. Roots are fixed;
// tips lag behind motion. No per-frame vertex allocation or extra draw calls.
function hairMotion(mesh, weight, sideways, trailing, vertical = 0) {
  const g = mesh.geometry, p = g.getAttribute('position');
  const sway = new Float32Array(p.count * 3), flow = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const w = Math.max(0, Math.min(1, weight(x,y,z)));
    sway[i*3] = sideways * w;
    sway[i*3+2] = .15 * sideways * w * Math.sign(x);
    flow[i*3+1] = vertical * w;
    flow[i*3+2] = trailing * w;
  }
  g.morphAttributes.position = [new THREE.BufferAttribute(sway,3), new THREE.BufferAttribute(flow,3)];
  g.morphTargetsRelative = true;
  mesh.updateMorphTargets();
  g.computeBoundingSphere();
  return mesh;
}
function hairShade(color, i) {
  // Adjacent strands have restrained natural variation (also on dark manes).
  const c = new THREE.Color(color);
  return c.lerp(new THREE.Color('#b5aaa0'), [0,.025,.055,.012,.035][i%5]);
}

// Preserve original plain garment meshes; patterned garments use finer
// tessellation and UV-driven vertex colors in the same merged rider geometry.
function garmentPaint(shape, color, pattern) {
  if (!pattern || pattern === 'plain') return {};
  const uv = shape.getAttribute('uv');
  const base = new THREE.Color(color);
  const light = base.r * .2126 + base.g * .7152 + base.b * .0722 < .42;
  const accent = new THREE.Color(light ? '#f5eadc' : '#30445a');
  return { paint(target, i) {
    target.copy(base).lerp(accent, garmentAccent(pattern, uv.getX(i), uv.getY(i)));
  }};
}
function garment(P, rx, ry, rz, color, x, y, z, pattern, options = {}) {
  if (!pattern || pattern === 'plain') return P.E(rx, ry, rz, color, x, y, z, options);
  const shape = new THREE.SphereGeometry(1, 32, 24);
  shape.scale(rx, ry, rz);
  P.G(shape, color, x, y, z, { ...options, ...garmentPaint(shape, color, pattern) });
}

// Pää, hiukset, kypärä ja vartalo: sama hahmo satulassa ja jalan
function riderUpper(R, riderLook, colors, rider) {
  const shirt = colors?.shirt ?? rider;
  const skin = colors?.skin ?? '#f0c9a0';
  const shoulders = riderLook?.body === 'boy' ? 0.52 : 0.46;
  const sw = shoulders / 0.46, nb = { belly: false }, pants = colors?.pants ?? '#d9d2c3';
  const shirtPattern = riderLook?.shirtPattern ?? 'plain', pantsPattern = riderLook?.pantsPattern ?? 'plain';
  // Lantion takareuna jää reisien tasolle. Reidet alkavat läheltä toisiaan,
  // mutta polvet ja saappaat pysyvät hevosen kyljillä.
  garment(R, 0.205 * sw, 0.175, 0.165, pants, 0, 1.94, 0.075, pantsPattern, nb);                     // lantio
  garment(R, 0.285 * sw, 0.38, 0.2, shirt, 0, 2.3, 0.03, shirtPattern, { ...nb, rx: 0.08 });       // vartalo
  garment(R, 0.355 * sw, 0.14, 0.185, shirt, 0, 2.53, 0.03, shirtPattern, nb);                     // hartialinja
  R.E(0.075, 0.1, 0.075, skin, 0, 2.68, 0.04, nb);                             // kaula
  R.E(0.2, 0.2, 0.2, skin, 0, 2.85, 0.03, { belly: false });
  const feature = riderLook?.faceDetail || 'natural';
  const skinShade = new THREE.Color(skin);
  const lip = skinShade.clone().lerp(new THREE.Color('#633936'), .58);
  const brow = new THREE.Color(colors?.hairColor ?? '#563427').multiplyScalar(.67);
  const faceZ = (x, y) => .032 + Math.sqrt(Math.max(0, .04 - x*x - (y-2.85)**2));
  R.E(.026, .045, .023, skin, 0, 2.834, .218, nb); // nenänselkä
  R.E(.032, .027, .031, skin, 0, 2.813, .239, nb); // nenänpää
  for (const sign of [-1,1]) {
    const x = sign*.070, ey = 2.872, ez = faceZ(x,ey);
    R.E(.028, .019, .011, '#fff8ed', x, ey, ez, nb);
    R.E(.013, .016, .009, colors?.eyeColor ?? '#6d4931', x, ey, ez+.009, nb);
    R.E(.007, .010, .006, '#18161a', x, ey, ez+.016, nb);
    R.S(.0039, '#fffdf9', x-.004, ey+.007, ez+.021);
    R.E(.036, .008, .006, brow, x, 2.909, faceZ(x,2.909), { ...nb, rz: sign * (riderLook?.body==='boy' ? -.08 : -.14) });
    R.E(.028,.031,.025,skin,sign*.185,2.85,.062,nb);
    R.E(.014,.019,.016,skinShade.clone().lerp(new THREE.Color('#a95d52'),.28),sign*.204,2.848,.075,nb);
    if(feature==='freckles') for(const [fx,fy] of [[.055,2.826],[.082,2.831],[.109,2.818],[.092,2.806]]) {
      R.S(.004, skinShade.clone().lerp(new THREE.Color('#70402d'),.52), sign*fx,fy,faceZ(fx,fy)+.002);
    }
    if(feature==='rosy') R.E(.032,.016,.006,skinShade.clone().lerp(new THREE.Color('#c66b65'),.30),sign*.112,2.821,faceZ(.112,2.821),nb);
  }
  const smileK = feature === 'smile' ? 1.5 : .6;
  const smile = new THREE.CatmullRomCurve3([[-.041, 2.772], [-.020, 2.772-.009*smileK], [0, 2.772-.012*smileK], [.020, 2.772-.009*smileK], [.041, 2.772]]
    .map(([x, y]) => new THREE.Vector3(x, y, faceZ(x,y)+.001)));
  R.G(new THREE.TubeGeometry(smile, 10, .0045, 5, false), lip);
  R.E(.024,.005,.006,skinShade.clone().lerp(new THREE.Color('#bc796f'),.30),0,2.754,faceZ(0,2.754),nb);

  riderAccessories(R, riderLook, colors, skinShade);
  const hel = new THREE.SphereGeometry(0.23, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
  const helmet = colors?.helmet ?? '#222831';
  R.G(hel, helmet, 0, 2.925, 0.03);
  if (riderLook) R.E(0.181, 0.023, 0.104, helmet, 0, 2.929, 0.202, { belly: false });
  const limb = (upper, lower, width, depth, overlap, color, pattern = 'plain') => {
    const axis = upper.clone().sub(lower);
    const center = upper.clone().lerp(lower, 0.5);
    const shape = pattern === 'plain' ? new THREE.SphereGeometry(1, 12, 9) : new THREE.SphereGeometry(1, 32, 24);
    shape.scale(width, axis.length() / 2 + overlap, depth);
    shape.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(
      new THREE.Vector3(0, 1, 0), axis.normalize(),
    ));
    R.G(shape, color, center.x, center.y, center.z, garmentPaint(shape, color, pattern));
  };
  return { shirt, skin, sw, nb, pants, limb, shirtPattern, pantsPattern };
}

// Ratsastaja jalan. Katsoo +z-suuntaan, jalkapohjat tasolla y = 0.
// World metres per segment. Undo the rider scale before changing local joints.
export const RIDER_LEG_EXTENSION = .10;
export function createWalker({ torsoModel, riderLook = null, riderColor = null, rider = '#3b6ea5', scale = 1 } = {}) {
  const colors = riderLook ? { ...riderColors(riderLook), ...(riderColor || {}) } : null;
  const group = new THREE.Group(), body = new THREE.Group();
  group.name = 'Ratsastaja jalan';
  group.scale.setScalar(scale);
  group.add(body);
  const FEET = 1.06;                       // istuvan mallin korkeus, johon seisovan jalkapohjat tulevat
  const T = parts();
  const upper = torsoModel || riderUpper(T, riderLook, colors, rider);
  const { shirt, skin, sw, nb, pants, shirtPattern, pantsPattern } = upper;
  const short=shortSleeve(upper.shirtStyle || riderLook?.shirtStyle);
  const torso = torsoModel ? torsoModel.mesh : T.mesh(); torso.position.y = -FEET; body.add(torso);
  const boot = colors?.boots ?? '#3a2a20', sole = new THREE.Color(boot).multiplyScalar(.69);
  const swing = (x, y, z, build) => {
    const g = new THREE.Group(), P = parts();
    build(P); g.add(P.mesh()); g.position.set(x, y - FEET, z); body.add(g); return g;
  };
  const extra = RIDER_LEG_EXTENSION / scale;
  const thigh = .4 + extra / 2, calf = .41 + extra / 2;
  body.position.y = extra;
  const legs = [-1, 1].map((sign) => swing(sign * .115, 1.95, .05, (P) => { garment(P,.125,.28+extra/4,.13,pants,0,-thigh/2,0,pantsPattern,nb); }));
  const shins = legs.map((leg) => {
    const g = new THREE.Group(), P = parts();
    P.E(.1, .3+extra/4, .105, boot, 0, -.15-extra/4, 0, nb);
    g.add(P.mesh()); g.position.y = -thigh; leg.add(g); return g;
  });
  const feet = shins.map(shin => {
    const ankle = new THREE.Group(), P=parts();
    P.E(.087,.069,.159,boot,0,0,.06,nb);
    P.E(.087,.025,.159,sole,0,-.053,.06,nb);
    ankle.add(P.mesh()); ankle.position.y=-calf; shin.add(ankle); return ankle;
  });
  const walk=walkCycle({legs,shins,feet,body,scale,thigh,calf});
  const arms = [-1, 1].map((sign) => swing(sign * (torsoModel ? .23 : .33) * sw, 2.52, .03, (P) => {
    if (torsoModel) garment(P,.094,.1,.095,shirt,0,-.015,0,shirtPattern,nb);
    if(short) {
      const shape=new THREE.SphereGeometry(1,24,18);shape.scale(.078,.19,.08);
      const sample=garmentPaint(shape,shirt,shirtPattern).paint, shirtColor=new THREE.Color(shirt), skinColor=new THREE.Color(skin);
      P.G(shape,shirt,sign*.02,-.15,0,{...nb,paint(target,i){
        if(sample)sample(target,i);else target.copy(shirtColor);
        target.lerp(skinColor,Math.max(0,Math.min(1,(-.025-shape.attributes.position.getY(i))/.035)));
      }});
    } else {
      garment(P,.078,.19,.08,shirt,sign*.02,-.15,0,shirtPattern,nb);
    }
  }));
  // Kyynärvarsi omana osanaan: kyynärpää koukistuu kävellessä vähän ja juostessa selvästi
  const ELBOW = -.27;
  const forearms = arms.map((arm, i) => {
    const sign = i ? 1 : -1, g = new THREE.Group(), P = parts();
    if (short) P.E(.066, .17, .068, skin, sign * .007, -.38 - ELBOW, .015, nb);
    else garment(P, .066, .17, .068, shirt, sign * .007, -.38 - ELBOW, .015, shirtPattern, nb);
    P.E(.06, .06, .06, skin, sign * .012, -.55 - ELBOW, .035, nb);
    g.name = 'Kyynärvarsi'; g.add(P.mesh()); g.position.set(sign * .028, ELBOW, .015); arm.add(g); return g;
  });
  arms.forEach(arm=>{arm.name='Kävelijän käsivarsi';});
  let sit = 0, act = 0, time = 0, elbow = 0;
  return {
    group,
    // Köyttä pitelevä oikea käsi maailman koordinaateissa
    leadHand(out) { forearms[0].updateWorldMatrix(true, false); return forearms[0].localToWorld(out.set(-.012, -.28, .035)); },
    petHand(out) { forearms[1].updateWorldMatrix(true, false); return forearms[1].localToWorld(out.set(.012, -.28, .035)); },
    // pose: null, 'sit', 'eat' tai 'cook'; seatY = istuimen korkeus lattiasta
    animate(speed, dt, leading = false, pose = null, seatY = .6) {
      const seated = pose === 'sit' || pose === 'eat', ease = Math.min(1, dt * 9);
      time += dt; sit += ((seated ? 1 : 0) - sit) * ease; act += ((pose === 'eat' || pose === 'cook' ? 1 : 0) - act) * ease;
      if (sit < .001) sit = 0;
      if (act < .001) act = 0;
      const {arm}=walk(speed,dt,sit);
      body.position.y += extra;
      arms[0].rotation.x=leading ? .55+arm*.15 : arm;
      arms[1].rotation.x=-arm;
      const pace = Math.abs(speed) / scale, run = Math.min(1, Math.max(0, (pace - 2.6) / 2.8));
      elbow += (Math.min(1, pace * 2) * .24 + run * 1.05 + .08 - elbow) * Math.min(1, dt * 9);
      forearms.forEach((forearm, i) => {
        const swing = i ? -arm : arm;                 // edessä oleva käsi koukistuu enemmän
        forearm.rotation.x = -(elbow - swing * .45) * (1 - sit) * (1 - act) * (leading && !i ? .3 : 1);
      });
      // Seat heights are supplied in world metres; the skeleton uses rig-local units.
      body.position.y += (seatY / scale + .12 - (1.95 - FEET) - body.position.y) * sit;
      arms.forEach((arm) => { arm.rotation.x += (-.75 - arm.rotation.x) * sit; });
      const reach = pose === 'cook' ? -1.15 + Math.sin(time * 5) * .12 : -1.75 + Math.sin(time * 4) * .55;
      arms[0].rotation.x += (reach - arms[0].rotation.x) * act;
      arms[0].rotation.z = pose === 'cook' ? Math.cos(time * 5) * .16 * act : 0;
    },
    dispose() { group.traverse((o) => o.geometry?.dispose()); },
  };
}

// Hevonen katsoo +z-suuntaan. Koko perusmalli on parametrien varassa (BREEDS).
export function createHorse({ coat = '#8b5a2b', look = DEFAULT_LOOK, mane, rider = '#3b6ea5', saddle = '#a0522d', withRider = true, riderLook = null, riderColor = null } = {}) {
  const L = decodeLook(look);
  const B = BREEDS[L.breed];
  const maneC = mane || MANES[L.mane];
  const dark = '#' + new THREE.Color(coat).multiplyScalar(0.42).getHexString();
  const pale = '#' + new THREE.Color(coat).lerp(new THREE.Color('#ffffff'), 0.28).getHexString();
  const muzzleC = new THREE.Color(coat).lerp(new THREE.Color('#82726b'), .26).multiplyScalar(.82);
  const { bw, bh, bl, H, lw } = B;
  const bodyCY = H + bh * 0.41;
  const rx = bw * 0.52, ry = bh * 0.56, rz = bl * 0.5;   // tynnyrin säteet
  const topY = bodyCY + ry;

  const g = new THREE.Group();
  g.scale.setScalar(B.scale);
  const body = new THREE.Group();
  g.add(body);

  // ---- Vartalo (yksi yhdistetty mesh) ----
  const P = parts();
  const coatShade = { shade: (x, y, z) => barrelShade(x/rx, (y-bodyCY)/ry, z/rz) };
  P.E(rx, ry, rz, coat, 0, bodyCY, 0, coatShade);                                    // tynnyri
  P.E(rx * 0.95, ry * 1.04, bl * 0.3, coat, 0, bodyCY + 0.04, bl * 0.27, coatShade); // rinta ja lavat
  P.E(rx * 1.02, ry * 0.98, bl * 0.3, coat, 0, bodyCY + 0.03, -bl * 0.27, coatShade); // lapa ja takapuoli
  const colors = riderLook ? { ...riderColors(riderLook), ...(riderColor || {}) } : null;
  P.E(rx * 0.95, 0.07, 0.34, colors?.saddle ?? saddle, 0, topY + 0.02, 0.05, { belly: false });
  P.E(rx * 1.02, ry * 0.5, 0.3, '#d8d2c4', 0, bodyCY + ry * 0.45, 0.05, { belly: false });
  // Pinnan piste tynnyrillä: x puolelta s, korkeus dy, paikka z
  const bx = (s, dy, z) => s * rx * Math.sqrt(Math.max(0.06, 1 - (dy / ry) ** 2 - (z / (rz * 1.05)) ** 2));
  if (L.body === 1) { // laikut
    [[1, 0.05, 0.1, 0.25, 0.2], [-1, 0.1, -0.3, 0.2, 0.15], [1, -0.05, -0.35, 0.15, 0.12], [-1, -0.05, 0.3, 0.18, 0.14]].forEach(([s, dyk, zk, sh, sl]) => {
      const dy = dyk * bh, z = zk * bl;
      P.E(0.07, bh * sh, bl * sl, WHITE, bx(s, dy, z) - s * 0.04, bodyCY + dy, z, { belly: false });
    });
  } else if (L.body === 2) { // täpläpeitto
    P.E(rx * 1.03, ry * 0.8, bl * 0.2, '#efe9dc', 0, bodyCY + ry * 0.22, -bl * 0.3, { belly: false });
    for (let i = 0; i < 11; i++) {
      const s = i % 2 ? 1 : -1, dy = (((i * 37) % 17) / 17 - 0.15) * ry, z = -bl * (0.14 + 0.32 * (((i * 53) % 11) / 11));
      P.S(0.05, dark, bx(s, dy, z) * 1.0, bodyCY + dy + ry * 0.1, z);
    }
  } else if (L.body === 3) { // selkäraita
    P.E(0.045, 0.03, bl * 0.46, dark, 0, topY - 0.018, 0, { belly: false });
  }
  if (L.pat === 1) { // kimo: vaaleat täplät
    for (let i = 0; i < 18; i++) {
      const s = i % 2 ? 1 : -1, dy = (((i * 29) % 19) / 19 - 0.4) * ry * 1.3, z = bl * (((i * 47) % 23) / 23 - 0.5) * 0.9;
      P.S(0.075, pale, bx(s, dy, z) - s * 0.045, bodyCY + dy, z);
    }
  }
  body.add(P.mesh());

  // ---- Kaula (pivot: kaulan tyvi) ----
  const nb = new THREE.Vector3(0, bodyCY + bh * 0.265, bl * 0.4);
  const neckG = new THREE.Group();
  neckG.position.copy(nb);
  neckG.rotation.x = B.nA;
  const Nk = parts();
  const neckTone = { shade: (x,y,z) => neckShade(x/B.nw, y/B.nL, z/B.nw) };
  Nk.N(B.nw * 0.4, B.nw * 0.66, B.nL, coat, 0, 0, 0, neckTone);
  Nk.E(B.nw * 0.62, B.nw * 0.66, B.nw * 0.66, coat, 0, 0.02, 0, neckTone);
  const hair = parts(), animatedHair = [];
  // Harjan runko seuraa kaulaa; vain rotukohtainen siluetti vaihtuu.
  const tufts = B.maneStyle === 'upright' ? 12 : 6;
  for (let i = 0; i < tufts; i++) {
    const t = (i + 0.5) / tufts;
    const crest = -(B.nw * (0.58 - 0.2 * t)), y = t * B.nL + 0.03;
    if (B.maneStyle === 'upright') {
      const rise = .095 + .06 * Math.sin(Math.PI * t);
      hair.E(.081, .070, rise, maneC, 0, y, crest - .040, { belly: false });
      hair.E(.025, .071, rise + .021, '#221c1a', 0, y, crest - .046, { belly: false });
    } else {
      hair.E(B.mw * .55, (B.nL / tufts) * .8 * B.ml, .07 + B.mw * .55, hairShade(maneC,i), 0, y, crest, { belly: false, rx: .35 });
    }
  }
  if (B.maneStyle === 'flowing') {
    // Mobiilia varten: suortuvat yhdistetään omaksi yhdeksi kaulaan sidotuksi meshiksi.
    const shades = [maneC, new THREE.Color(maneC).lerp(new THREE.Color('#a9a09a'), .08)];
    for (const side of [-1, 1]) {
      for (let i = 0; i < (side < 0 ? 9 : 6); i++) {
        const t = .16 + .092 * i, y = t * B.nL;
        const z = -B.nw * (.66 - .2 * t), length = (side < 0 ? .39 : .26) + .12 * t;
        const x = B.nw * (.58 - .12 * t), wave = i % 2 ? .024 : -.020;
        hair.G(hairLock([[side * .035, y, z], [side * x, y + .07, z - .12],
          [side * (x + .13), y - length * .53, z + .08 + wave], [side * (x + .05), y - length, z + .27 + wave]], .090),
        shades[i % 5 === 2 ? 1 : 0]);
      }
    }
  } else if (B.maneStyle !== 'upright') {
    // Tavallinen harja laskeutuu hieman kaulan sivulle; poneilla pidemmät suortuvat.
    for (let i = 0; i < 10; i++) {
      const t = .12 + i*.082, y = t*B.nL, z = -B.nw*(.62-.20*t);
      const side = i%4===0 ? -1 : 1, x = B.nw*(.5-.14*t);
      const length = (.12+B.mw*.85)*B.ml, width = B.mw*.55;
      hair.G(hairLock([[side*.018,y,z],[side*x*.8,y+.035,z-.08],
        [side*(x+.035),y-length*.58,z-.04],[side*(x+.02),y-length,z+.025]],width),
        hairShade(maneC,i));
    }
  }
  const maneMesh = hair.mesh();
  maneMesh.name = B.maneStyle === 'flowing' ? 'Pitkä harja' : 'Harja';
  const upright = B.maneStyle === 'upright';
  animatedHair.push(hairMotion(maneMesh,
    (x,y,z) => upright ? THREE.MathUtils.smoothstep(-z, B.nw*.55, B.nw*.8+.12) : THREE.MathUtils.smoothstep(Math.abs(x),.035,B.nw*.52+.07),
    upright ? .025 : B.maneStyle==='flowing' ? .065 : .043,
    upright ? -.015 : -.065, upright ? 0 : .045));
  neckG.add(maneMesh);
  const neck = Nk.mesh();
  neckG.add(neck);
  body.add(neckG);

  // ---- Pää ----
  const k = B.hl / 0.78;
  const hOff = new THREE.Vector3(0, -0.095 * k, 0.19 * k).applyAxisAngle(new THREE.Vector3(1, 0, 0), -B.nA);
  const head = new THREE.Group();
  head.name = 'Hevosen pää';
  head.position.set(0, B.nL + hOff.y, hOff.z);
  head.rotation.x = B.hA - B.nA;
  const Hd = parts();
  const hw = B.hw, hh = B.hh, hl = B.hl;
  // Yhtenäinen kuono ja leuka; valkoiset merkit maalataan samaan pintaan.
  const rings = 34, sides = 48;
  const vertices = [], uv = [], indices = [];
  for (let i = 0; i <= rings; i++) {
    const z = THREE.MathUtils.lerp(HEAD_MIN_Z, HEAD_MAX_Z, i / rings);
    for (let j = 0; j < sides; j++) {
      const t = 2 * Math.PI * j / sides;
      vertices.push(...headPoint(B, z, t));
      uv.push(j / sides, i / rings);
      if (i === rings) continue;
      const a = i * sides + j, next = i * sides + (j + 1) % sides;
      if (i !== 0) indices.push(a, a + sides, next);
      if (i !== rings - 1) indices.push(next, a + sides, next + sides);
    }
  }
  const faceGeo = new THREE.BufferGeometry();
  faceGeo.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  faceGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  faceGeo.setIndex(indices);
  faceGeo.computeVertexNormals();
  // UV-napa on yksi piste: tasataan renkaan päällekkäisten kärkien normaalit.
  const faceNormal = faceGeo.getAttribute('normal');
  for (let j = 0; j < sides; j++) {
    faceNormal.setXYZ(j, 0, 0, -1);
    faceNormal.setXYZ(rings * sides + j, 0, 0, 1);
  }
  const baseFace = new THREE.Color(coat), whiteMark = new THREE.Color(WHITE);
  Hd.G(faceGeo, coat, 0, 0, 0, { paint(color, i) {
    const z = THREE.MathUtils.lerp(HEAD_MIN_Z, HEAD_MAX_Z, Math.floor(i / sides) / rings);
    const t = 2 * Math.PI * (i % sides) / sides;
    const muzzle = THREE.MathUtils.smoothstep(z, .27, .61);
    color.copy(baseFace).lerp(muzzleC, muzzle).multiplyScalar(1 - .06 * (1 - Math.cos(t)) / 2);
    color.lerp(whiteMark, faceMarkWeight(L.face, z, t));
    const cheek = Math.exp(-(((z+.24)/.20)**2+((Math.cos(t)+.38)/.46)**2));
    const jaw = Math.exp(-(((z+.08)/.17)**2+((Math.cos(t)+.57)/.25)**2));
    color.multiplyScalar(1 + .10*cheek -.09*jaw);
  } });

  const surface = (z, t) => new THREE.Vector3(...headPoint(B, z, t));
  const detail = (z, t, w, h, depth, color, roll = 0) => {
    const p = surface(z, t);
    const normal = surface(z + .002, t).sub(surface(z - .002, t))
      .cross(surface(z, t + .008).sub(surface(z, t - .008))).normalize();
    const oval = new THREE.SphereGeometry(1, 12, 9);
    oval.scale(w, h, depth);
    oval.rotateZ(roll);
    oval.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal));
    Hd.G(oval, color, p.x, p.y, p.z);
  };
  const lipColor = muzzleC.clone().multiplyScalar(.54);
  const bitPoints = [];
  // Suitset: turpahihna, poskihihnat ja niskahihna kulkevat pään pintaa pitkin
  const bridleC = '#432c21';
  const strapPt = (z, t, out = .006) => {
    const p = surface(z, t), [, top, bottom] = headSection(z);
    const axis = new THREE.Vector3(0, B.hh * (top + bottom) / 2, p.z);
    return p.add(p.clone().sub(axis).normalize().multiplyScalar(out));
  };
  const strap = (pts, r, closed = false) => Hd.G(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), closed ? 48 : 24, r, 5, closed), bridleC);
  for (const s of [-1, 1]) {
    const eyeZ = -.105, eyeAngle = s * .99;
    const eyeScale = 1.30;
    detail(eyeZ, eyeAngle, hw * .118 * eyeScale, hh * .094 * eyeScale, .014, baseFace.clone().multiplyScalar(.72));
    detail(eyeZ + .006, eyeAngle - s * .014, hw * .083 * eyeScale, hh * .069 * eyeScale, .017, '#191411', s * .16);
    detail(eyeZ + .028, eyeAngle - s * .059, .008 * eyeScale, .008 * eyeScale, .018, '#ddd1b9');
    // Lyhyet, hienot yläluomen ripset.
    for (const [j, z] of [-.150, -.112, -.079].entries()) {
      const root = surface(z, s * .842).add(new THREE.Vector3(s * .010, .002, 0));
      const mid = root.clone().add(new THREE.Vector3(s * .009, .008, -.002));
      const tip = root.clone().add(new THREE.Vector3(s * .015, .014 - j * .001, -.008 + j * .003));
      Hd.G(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(root, mid, tip), 4, .0026, 4, false), '#35231e');
    }
    detail(.508, s * 1.23, hw * .105, hh * .081, .012, lipColor, s * .42);
    // Lyhyt suulinja kaartuu leuan etuosaa pitkin kummallakin sivulla.
    const lip = new THREE.CatmullRomCurve3([[.375, 2.06], [.447, 2.10], [.535, 2.14], [.594, 2.19]]
      .map(([z, t]) => surface(z, s * t).add(new THREE.Vector3(s * .002, -.001, 0))));
    Hd.G(new THREE.TubeGeometry(lip, 8, .004, 5, false), lipColor);
    if (withRider) {
      // Kuolaimelta posken kautta silmän alapuolelle. Hihna nousee vasta
      // silmän takana ja kääntyy päälaen yli korvien takaa.
      strap([[.39, 1.99], [.31, 1.85], [.16, 1.69], [0, 1.61], [-.15, 1.56],
        [-.245, 1.34], [-.318, .94], [-.372, .51], [-.378, .22], [-.378, 0]]
        .map(([z, t]) => strapPt(z, s * t, .005)), .0042);

      const bit = surface(.392, s * 1.99).add(new THREE.Vector3(s * .013, 0, -.006));
      bitPoints.push(bit);
      const ring = new THREE.TorusGeometry(.023, .004, 5, 12);
      ring.rotateY(Math.PI / 2);
      Hd.G(ring, '#8a8074', bit.x, bit.y, bit.z);
    }
    const ear = B.ear, ex = s * hw * .285, ey = hh * .45, ez = -hl * .285;
    Hd.E(ear * .42, ear * 1.22, ear * .36, coat, ex, ey + ear * .70, ez, { rz: -s * .20, rx: .12 });
    Hd.E(ear * .263, ear * .80, ear * .11, baseFace.clone().lerp(new THREE.Color('#82574c'), .38),
      ex + s * ear * .075, ey + ear * .78, ez + ear * .275, { rz: -s * .20, rx: .12 });
  }
  if (withRider) {   // turpahihna kiertää kuonon
    const ring = [];
    for (let j = 0; j < 20; j++) ring.push(strapPt(.34, (j / 20) * Math.PI * 2, .007));
    strap(ring, .0048, true);
  }
  Hd.E(.042 + .026 * B.fore, .08 + .052 * B.fore, .055 + .025 * B.fore, maneC, 0, hh * .47, -hl * .18, { belly: false, rx: .62 }); // otsatukka
  head.add(Hd.mesh());
  const forelock = parts();
  for (let i=0;i<4;i++) {
    const x=(i-1.5)*hw*.115, y=hh*.44, z=-hl*.21, len=(.035+.035*B.fore);
    forelock.G(hairLock([[x,y,z],[x*1.1,y+.035,z+.022],
      [x*1.2,y+.010,z+len*.68],[x*1.30,y-.018,z+len]],.024+.007*B.fore),hairShade(maneC,i));
  }
  const fringe = forelock.mesh(); fringe.name = 'Otsatukka';
  animatedHair.push(hairMotion(fringe,(x,y,z) => THREE.MathUtils.smoothstep(z,-hl*.21+.025,-hl*.21+.09),.018,-.012,.015));
  head.add(fringe);
  neckG.add(head);

  // ---- Häntä (pivot: hännän tyvi) ----
  const tailG = new THREE.Group();
  tailG.position.set(0, bodyCY + 0.1 * (bh / 0.85), -bl * 0.52);
  const Tl = parts();
  const tailLength = Math.min(B.tl, bodyCY - .12);
  for (let i = 0; i < 11; i++) {
    const a = i * Math.PI * 2 / 11, x = Math.cos(a), z = Math.sin(a);
    const tip = tailLength * (.82 + .18*Math.sin(i*2.7)**2);
    Tl.G(hairLock([[x*B.tw*.11,0,-.02+z*.016],
      [x*B.tw*.35,-tip*.23,-.12+z*B.tw*.22],
      [x*B.tw*.47,-tip*.68,-.16+z*B.tw*.27],
      [x*B.tw*.30,-tip,-.22+z*B.tw*.26]],B.tw*.37), hairShade(maneC,i));
  }
  const tail = Tl.mesh(); tail.name = 'Häntä';
  hairMotion(tail, (x,y,z) => THREE.MathUtils.smoothstep(-y,.025,tailLength*.8), .15, -.17, .08);
  tailG.add(tail);
  tailG.name = 'Hännän tyvi';
  body.add(tailG);
  const tailBase = 0.2 + (-0.35 - B.tA);

  // ---- Jalat: takajalan polvi ja kinner ovat erilliset nivelet ----
  const legs = [];
  const legSpec = [[-bw * 0.30, bl * 0.38, true], [bw * 0.30, bl * 0.38, true], [-bw * 0.30, -bl * 0.30, false], [bw * 0.30, -bl * 0.30, false]];   // takalonkat hieman eteenpäin
  legSpec.forEach(([x, z, front]) => {
    const pivot = new THREE.Group();
    pivot.name = front ? 'Etujalan yläosa' : 'Takareisi';
    const hipY = H + (front ? .105 : .22);   // takalonkka ylemmäs
    pivot.position.set(x, hipY, z);
    const reach = hipY - HOOF_CLEARANCE;
    const [U, M, S = M] = (front ? FRONT_LENGTHS : HIND_LENGTHS).map(v => v * reach);
    const A = parts();
    const legTone = { shade: (x,y,z) => legShade(x/lw, (y+U)/(U+H*.43), z/(front?lw:bl*.174), !front) };
    A.L(lw * (front ? .75 : .89), lw * .46, U, coat, 0, 0, 0, legTone);
    if (front) {
      A.E(lw * .93, H * .22, lw * .94, coat, 0, H * .012, .008, legTone);
    } else {
      // Yksi leveä lihasmuoto lautasilta takapolveen: yläreuna kaartuu
      // rungon sisään, alaosa kapenee niveltä kohti. Pivot ei muutu.
      const muscle = new THREE.SphereGeometry(1, 16, 12);
      const pos = muscle.getAttribute('position');
      const top = H * .43, bottom = -U - lw * .16;
      const sagittal = Math.max(lw * 1.40, bl * .174);
      for (let i = 0; i < pos.count; i++) {
        const f = (pos.getY(i) + 1) / 2;
        pos.setXYZ(i,
          pos.getX(i) * lw * (.84 + .87 * f) - Math.sign(x) * bw * .047 * f,
          bottom + (top - bottom) * f,
          pos.getZ(i) * sagittal * (.64 + .67 * f) - bl * .045 * f,
        );
      }
      muscle.computeVertexNormals();
      A.G(muscle, coat, 0, 0, 0, legTone);
    }
    A.S(lw * .41, L.pat === 2 ? dark : coat, 0, -U, 0);
    pivot.add(A.mesh());

    const knee = new THREE.Group();
    knee.name = front ? 'Etupolvi' : 'Takapolvi';
    knee.position.set(0, -U, 0);
    pivot.add(knee);
    const lower = L.pat === 2 ? dark : coat;
    let hock = null;
    if (!front) {
      const calf = parts();
      calf.L(lw * .55, lw * .36, M, lower);
      calf.E(lw * .52, M * .44, lw * .63, lower, 0, -M * .39, -.015);
      calf.S(lw * .38, lower, 0, -M, 0);
      knee.add(calf.mesh());
      hock = new THREE.Group();
      hock.name = 'Kinner';
      hock.position.set(0, -M, 0);
      knee.add(hock);
    }
    const shank = hock || knee;
    const sock = L.socks === 2 || (L.socks === 1 && !front);
    const Q = parts();
    Q.L(lw * .36, lw * .27, S, lower);
    if (sock) Q.L(lw * .34, lw * .3, S * .55, WHITE, 0, -S * .45);
    Q.E(lw * .3, lw * .26, lw * .34, sock ? WHITE : lower, 0, -S, .01, { belly: false });
    if (B.feather === 1) Q.E(lw * .46, .08, lw * .5, sock ? WHITE : maneC, 0, -S - .01, 0, { belly: false });
    shank.add(Q.mesh());
    if (B.feather === 2) {
      // Vuohiskarvat kasvavat vuohisen ympärille ja laskeutuvat kavion yläosalle.
      const hair = parts();
      const color = sock ? WHITE : maneC;
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4, u = Math.cos(a), v = Math.sin(a);
        const length = .126 + (1 - v) * .036;
        hair.G(hairLock([[u * lw * .24, -S + .093, v * lw * .26],
          [u * lw * .37, -S + .052, v * lw * .42],
          [u * lw * .46, -S + .093 - length * .75, v * lw * .52 - .022],
          [u * lw * .53, -S + .093 - length, v * lw * .60 - .036]], lw * .30), color);
      }
      const mesh = hair.mesh();
      mesh.name = 'Vuohiskarvat';
      shank.add(mesh);
    }
    const hoof = new THREE.Group();
    hoof.name = 'Kavio';
    hoof.position.set(0, -S, 0);
    const Ho = parts();
    const hg = new THREE.CylinderGeometry(lw * .36, lw * .43, .12, 8);
    hg.translate(0, -.085, .01);
    Ho.G(hg, '#2a2a2a');
    hoof.add(Ho.mesh());
    shank.add(hoof);
    g.add(pivot);
    const leg = { pivot, knee, hock, hoof, front, anchor: pivot.position.clone(), reach, U, M, S };
    legs.push(leg);
    applyLeg(leg, legPose(front, { z: 0, lift: 0 }));
  });
  function applyLeg(leg, pose) {
    leg.pivot.rotation.x = pose.upper;
    leg.knee.rotation.x = pose.knee;
    if (leg.hock) leg.hock.rotation.x = pose.hock;
    leg.hoof.rotation.x = pose.hoof;
  }

  // ---- Ratsastaja (pieni rotu = kevyempi ratsastaja) ----
  let riderG = null, riderBase = null, reins = null;
  const handPoints = [];
  const handWork = new THREE.Vector3(), bitWork = new THREE.Vector3();
  if (withRider) {
    const rk = B.riderK / B.scale;
    const extra = RIDER_LEG_EXTENSION / B.riderK;
    const base = new THREE.Group();
    base.scale.setScalar(rk);
    base.position.set(0, topY + 0.06 - 1.78 * rk, 0);
    const R = parts();
    const { shirt, skin, sw, nb, pants, limb, shirtPattern, pantsPattern } = riderUpper(R, riderLook, colors, rider);
    for (const sign of [-1, 1]) {
      // Olkapää alkaa hartialinjan sisältä ja kyynärpää on yhteinen.
      const shoulder = new THREE.Vector3(sign * 0.29 * sw, 2.515, 0.056);
      const elbow = new THREE.Vector3(sign * 0.326 * sw, 2.28, 0.215);
      const hand = new THREE.Vector3(sign * 0.35 * sw, 2.14, 0.46);
      limb(shoulder, elbow, 0.078, 0.079, 0.065, shirt, shirtPattern);
      limb(elbow, hand, 0.066, 0.068, 0.045, shirt, shirtPattern);
      handPoints.push(hand.clone().add(new THREE.Vector3(0, -.014, .016)));
      R.E(0.06, 0.06, 0.06, skin, hand.x, hand.y, hand.z, nb);                   // käsi
      const hip = new THREE.Vector3(sign * 0.125, 2.0, 0.04);
      const knee = new THREE.Vector3(sign * 0.36, 1.735-extra/2, 0.35);
      limb(hip, knee, 0.13, 0.135, 0.065, pants, pantsPattern);
      const boot = colors?.boots ?? '#3a2a20';
      const sole = new THREE.Color(boot).multiplyScalar(.69);
      R.E(.10, .30+extra/4, .10, boot, sign * .40, 1.46-extra*.75, .30, { ...nb, rx: .12 }); // varsi
      R.E(.087, .069, .159, boot, sign * .422, 1.20-extra, .387, { ...nb, ry: sign * .07 }); // jalkaterä
      R.E(.087, .025, .159, sole, sign * .422, 1.155-extra, .387, { ...nb, ry: sign * .07 }); // pohja
    }
    const r = new THREE.Group();
    r.name = 'Ratsastaja';
    r.add(R.mesh());
    base.add(r);
    body.add(base);
    riderG = r;
    riderBase = base;
    reins = createReins();
    body.add(reins.mesh);
    updateReins();
  }

  function updateReins() {
    for (let i = 0; i < 2; i++) {
      handWork.copy(handPoints[i]).applyQuaternion(riderG.quaternion).add(riderG.position)
        .multiply(riderBase.scale).add(riderBase.position);
      bitWork.copy(bitPoints[i]).applyQuaternion(head.quaternion).add(head.position)
        .applyQuaternion(neckG.quaternion).add(neckG.position);
      reins.update(i, handWork, bitWork);
    }
  }

  let phase = 0, hairClock = 0, wind = 0, hairSway = 0, hairTrail = 0, tailSway = 0;
  const w = { walk: 0, trot: 1, canter: 0, gallop: 0 };
  let wa = 0, strideMix = 0; // pehmeät siirtymät liikkeeseen ja ilmaan
  return {
    group: g,
    body,
    breed: B.name,
    // Talutusköyden kiinnityskohta turvan alla maailman koordinaateissa
    leadRing(out) { head.updateWorldMatrix(true, false); return head.localToWorld(out.copy(bitPoints[0]).add(bitPoints[1]).multiplyScalar(.5)); },
    setRider(visible) { if (riderBase) { riderBase.visible = visible; reins.mesh.visible = visible; } },
    get bodyCenter() { return B.scale * (bodyCY + body.position.y); },   // rungon keskikorkeus: uidessa vedenpinnan tasolla
    riderFocus: B.scale * (topY + 0.06) + 1.14 * B.riderK,
    animate(speed, dt, air = 0, vy = 0, localGroundAt = null) {
      const sp = Math.abs(speed);
      const target = sp < 0.4 ? 'idle' : gaitOf(speed);
      for (const k of ['walk', 'trot', 'canter', 'gallop']) w[k] += ((target === k ? 1 : 0) - w[k]) * Math.min(1, dt * 7);
      const idle = target === 'idle';
      wa += ((air ? 1 : 0) - wa) * Math.min(1, dt * 14);
      const omega = idle ? 0 : clamp(4.5 + sp * 0.6, 4.5, 18);   // rad/s
      phase += dt * omega;

      strideMix += ((idle ? 0 : 1) - strideMix) * Math.min(1, dt * 10);
      const cw = w.canter, tw = w.trot, gw = w.gallop + 0.55 * cw; // gw = yleinen laukan 'venytys' (kaula, häntä, ratsastaja)
      // Keinunta ja ilmassaolovaihe
      const bounce = idle ? 0 : 0.025 * w.walk * Math.abs(Math.sin(phase)) + 0.1 * tw * Math.abs(Math.sin(phase)) + (0.3 * w.gallop + 0.2 * cw) * Math.max(0, Math.sin(phase + 1.1));
      body.position.y += (bounce - body.position.y) * Math.min(1, dt * 20);
      body.rotation.x = idle ? 0 : Math.sin(phase + 0.4) * (0.015 * w.walk + 0.035 * tw + 0.1 * cw + 0.13 * w.gallop);
      body.rotation.z = idle ? 0 : Math.sin(phase * 0.5) * 0.015 * w.walk;
      body.rotation.x = body.rotation.x * (1 - wa) - clamp(vy * 0.04, -0.35, 0.35) * wa;

      // Runko keinuu, joten myös lonkat ja lavat siirtyvät sen mukana.
      // Kulmat lasketaan edelleen hevosen koordinaatistossa, jotta tukijalka
      // voi ojentua maata kohti eikä seuraa jäykkänä rungon kallistusta.
      let lifted = 0;
      legs.forEach((leg, i) => {
        leg.pivot.position.copy(leg.anchor).applyQuaternion(body.quaternion).add(body.position);
        const foot = groundFoot(phase, i, w, strideMix, speed < 0);
        if (foot.lift > .013) lifted |= 1 << i;
        let offset = (leg.pivot.position.y - leg.anchor.y) / leg.reach;
        let pose = legPose(leg.front, foot, wa, vy, offset);
        if (localGroundAt && wa < .999) {
          // Look up the road/terrain under this hoof, rather than assuming
          // the horse's centre and all four feet share the same elevation.
          const knee = pose.upper + pose.knee, ankle = knee + pose.hock;
          const z = leg.pivot.position.z - leg.U * Math.sin(pose.upper)
            - (leg.front ? leg.S * Math.sin(knee) : leg.M * Math.sin(knee) + leg.S * Math.sin(ankle));
          offset -= localGroundAt(leg.pivot.position.x, z) / leg.reach;
          pose = legPose(leg.front, foot, wa, vy, offset);
        }
        applyLeg(leg, pose);
      });

      // Kaula, harja, häntä ja ratsastajan asento
      neckG.rotation.x = B.nA + 0.3 * gw;
      head.rotation.x = B.hA - B.nA - 0.02 * gw;
      // Harjan ja hännän tyvi seuraa kehoa, latvat hulmuavat viiveellä.
      const ease = 1 - Math.exp(-Math.max(0,dt)*5.5);
      hairClock += Math.max(0,dt);
      wind += (Math.min(1, sp / 16) - wind) * ease;
      const swayGoal = .10*Math.sin(hairClock*1.6) + wind*.75*Math.sin(phase*.68-hairClock*.4);
      hairSway += (swayGoal-hairSway)*ease;
      hairTrail += (wind*(.78+.22*Math.sin(phase-.9))-hairTrail)*ease;
      tailSway += ((.16*Math.sin(hairClock*1.18)+wind*.47*Math.sin(phase*.48-.8))-tailSway)*ease;
      for (const mesh of animatedHair) {
        mesh.morphTargetInfluences[0] = hairSway;
        mesh.morphTargetInfluences[1] = hairTrail;
      }
      tail.morphTargetInfluences[0] = tailSway;
      tail.morphTargetInfluences[1] = hairTrail;
      tailG.rotation.x = Math.max(.06,tailBase + .55 * gw + .1 * tw + .055*wind*Math.sin(phase*.5));
      tailG.rotation.z = .11*tailSway;
      if (riderG) {
        riderG.rotation.x = 0.28 * gw + 0.04 * tw;
        riderG.position.y = -0.05 * gw;
        riderG.position.z = 0.1 * gw;
        updateReins();
      }
      return lifted;
    },
  };
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function riderAccessories(R, riderLook, colors, skinShade) {
  if (riderLook) {
    const hair = colors.hairColor;
    const length = ({ crop:.065, short:.125, medium:.27, long:.41, extra:.57 })[riderLook.hairLength] || .125;
    const style = riderLook.hairStyle;
    const solid = { belly: false };
    const close = ['buzz','undercut','swept'].includes(style);
    const hanging = style === 'bob' ? Math.min(length,.24) : length;
    // Helmets remain part of the riding outfit. Nape, side locks and hairline
    // are intentionally visible below the brim on both body types.
    const shortLength = style==='buzz' ? .055 : .10;
    R.E(.18, close ? shortLength : hanging*.65, .072, hair, 0, 2.84-(close ? .035 : hanging*.46), -.139, solid);
    if(style==='tied' || style==='braid' || style==='bun' || style==='pigtails') {
      const locks = style==='pigtails' ? [-1,1] : [0];
      for(const sign of locks) {
        const x=sign*.15, z=sign ? -.105 : -.17;
        if(style==='bun') {
          R.E(.085,.075,.075,hair,x,2.83,z-.045,solid);
          R.E(.059,.047,.03,hair,x,2.84,z-.095,solid);
        } else if(style==='braid') {
          const count=Math.max(3,Math.round(length/.048));
          for(let j=0;j<count;j++) R.E(.043-j/count*.017,.035,.038-j/count*.014,hair, (j%2 ? -.017:.017),2.835-j*.046,z-.035,solid);
          R.E(.026,.015,.025,'#cc9f7c',0,2.835-count*.046,z-.034,solid);
        } else {
          R.E(.055,.027,.05,'#c99075',x,2.824,z,solid);
          R.G(hairLock([[x,2.83,z],[x+sign*.06,2.78,z-.08],[x+sign*.09,2.83-length*.72,z-.12],[x+sign*.04,2.81-length,z-.1]],.088),hair);
        }
      }
    } else for(const sign of [-1,1]) {
      const len=close ? shortLength : hanging;
      R.E(close ? .035 : .055,len*.66,.084,hair,sign*.165,2.86-len*.42,-.017,solid);
      if(style==='wavy' || style==='curly') {
        const count=Math.max(2,Math.round(len/.075));
        for(let i=0;i<count;i++) {
          const t=i/count;
          R.E(style==='curly' ? .061 : .054,.052,.061,hair,sign*(.169+Math.sin(i*2.9)*.026),2.85-t*len,.018,solid);
        }
        if(style==='curly') for(let i=0;i<5;i++) {
          R.E(.037,.042,.036,hair,(i-2)*.054,2.941+Math.sin(i*2)*.012,.186,solid);
        }
      }
      if(style==='bob') R.E(.054,.045,.086,hair,sign*.154,2.86-len*.68,.003,solid);
      if(style==='undercut') {
        // Close side fade ends higher than the swept cut, leaving the ears clear.
        R.E(.027,.039,.036,new THREE.Color(hair).lerp(skinShade,.17),sign*.177,2.905,.066,solid);
      }
      if(style==='buzz') R.E(.021,.036,.034,hair,sign*.178,2.902,.064,solid);
      if(style==='swept') {
        // The asymmetrical side fringe extends beneath the helmet brim.
        const end=sign===1 ? 2.877 : 2.912;
        R.G(hairLock([[sign*.126,2.956,.158],[sign*.158,2.928,.194],[sign*.174,2.913,.151],[sign*.17,end,.127]],.056),hair);
      }
    }
    if (style === 'fringe' || style === 'swept' || style === 'undercut') {
      const count=style==='fringe'?5:4;
      for(let i=0;i<count;i++) {
        const x=(i-(count-1)/2)*.054, y=2.946-i*.012;
        R.G(hairLock([[x,2.978,.169],[x+.037,2.952,.217],[x+.035,y,.224],[x+.024,y-.024,.199]],style==='fringe' ? .038 : .031),hair);
      }
    }
    if (['clear','sun'].includes(riderLook.glasses)) {
      const dark = riderLook.glasses === 'sun';
      for (const sign of [-1, 1]) {
        const frame = new THREE.TorusGeometry(0.059, 0.008, 6, 14);
        frame.scale(1.13, 0.78, 1);
        R.G(frame, colors.glasses, sign * 0.073, 2.876, 0.231);
        R.X(0.016, 0.016, 0.12, colors.glasses, sign * 0.146, 2.88, 0.159);
        if (dark) R.E(0.066, 0.043, 0.011, '#32273b', sign * 0.073, 2.876, 0.231, solid);
      }
      R.X(0.032, 0.015, 0.016, colors.glasses, 0, 2.887, 0.239);
    }
  }
}

// Puut ja pensaat: OSM:n metsät, kaupungin puurekisteri ja istutukset. Maailma on jaettu ruutuihin, ja vain
// pelaajan ympäristö piirretään: lähellä tarkat mallit, kauempana yksinkertaiset ja kaukana joka kolmas puu.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pip, area } from './geo.js';
import { TRAIL_WOODS, openGolf, onGolfRock } from './forest-trails.mjs';
import { district } from './regions.mjs';
import { LOCAL_WOODS } from './local-woods.mjs';
import { SPRUCE, PINE, BIRCH, LEAF, BUSH, FLOWER, VARIANTS, mulberry32, leafAtlas, treeModel, bushModel, flowerModel } from './tree-models.js';
export { SPRUCE, PINE, BIRCH, LEAF, BUSH, FLOWER };

const TILE = 60;                                         // m, ruudun sivu
const STEP = 12;                                         // m, matka jonka jälkeen piirrettävät valitaan uudelleen
const SIZE = [0.42, 0.6, 0.78, 0.95, 1.12, 1.3];         // puurekisterin kokoluokat rungon paksuuden mukaan

// New local forest rules never paint over the map or change the ground mask.
const bounds = poly => {
  const xs=poly.map(p=>p[0]),ns=poly.map(p=>p[1]);
  return {minX:Math.min(...xs),maxX:Math.max(...xs),minN:Math.min(...ns),maxN:Math.max(...ns)};
};
const localArea = LOCAL_WOODS.map(w=>({...w,...bounds(w.poly),local:true}));
const allWoods = [...TRAIL_WOODS,...localArea];
const protectedGreen = new Set(['wetland','meadow','grassland','grass','pitch','playground','beach','allotments','farmland','construction','industrial','retail','commercial','garden','residential','cemetery','brownfield']);
const contains=(w,x,n)=>x>=w.minX&&x<=w.maxX&&n>=w.minN&&n<=w.maxN&&pip(x,n,w.poly);
const overlaps=(a,b)=>a.minX<=b.maxX&&a.maxX>=b.minX&&a.minN<=b.maxN&&a.maxN>=b.minN;
export function localTreeSpecies(kind,seed){
  if(kind==='sparsePine')return PINE;
  if(kind==='birch')return seed<.84?BIRCH:seed<.93?PINE:LEAF;
  if(kind==='mixed')return seed<.48?SPRUCE:seed<.93?PINE:BIRCH;
  if(kind==='pineMix')return seed<.72?PINE:seed<.95?SPRUCE:BIRCH;
  if(kind==='deciduous')return seed<.48?BIRCH:seed<.94?LEAF:PINE;
  return seed<.86?(kind==='pine'?PINE:SPRUCE):seed<.95?(kind==='pine'?SPRUCE:PINE):BIRCH;
}

// ---- Mitä kasvaa missäkin (ei piirtämistä, testattava) ----
export function planFlora(data, city, { free, localFree = () => true, clearings = [] }) {
  const rnd = mulberry32(12345);
  const plants = [];                                     // [x, n, laji, koko]
  const localWoods = data.trailForestRegion ? allWoods : [];
  const woodAt=(x,n)=>localWoods.find(w=>contains(w,x,n));
  const blockedBy = new Map();                           // raivatut paikat ruuduittain
  for (const c of clearings) {
    for (let i = Math.floor((c[0] - c[2]) / TILE); i <= Math.floor((c[0] + c[2]) / TILE); i++) for (let j = Math.floor((c[1] - c[2]) / TILE); j <= Math.floor((c[1] + c[2]) / TILE); j++) {
      const k = i + ':' + j; if (!blockedBy.has(k)) blockedBy.set(k, []); blockedBy.get(k).push(c);
    }
  }
  const cleared = (x, n) => (blockedBy.get(Math.floor(x / TILE) + ':' + Math.floor(n / TILE)) || []).some((c) => Math.hypot(x - c[0], n - c[1]) < c[2]);
  const add = (x, n, kind, size, room) => { if (!cleared(x, n) && free(x, n, room)) plants.push([x, n, kind, size]); };
  const scatter = (poly, perM2, put) => {
    let x0 = 1e9, n0 = 1e9, x1 = -1e9, n1 = -1e9;
    for (const [x, n] of poly) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); n0 = Math.min(n0, n); n1 = Math.max(n1, n); }
    const exact = Math.abs(area(poly)) / perM2;
    let want = Math.floor(exact) + (rnd() < exact % 1 ? 1 : 0);
    for (let tries = want * 8 + 8; want > 0 && tries > 0; tries--) {
      const x = x0 + rnd() * (x1 - x0), n = n0 + rnd() * (n1 - n0);
      if (pip(x, n, poly)) { put(x, n); want--; }
    }
  };
  // Metsän valtapuu vaihtelee laikuittain: kuusikkoa, männikköä ja koivikkoa
  const forestKind = (x, n) => {
    const patch = Math.sin(x / 83 + 1.3) + Math.sin(n / 71) + Math.sin((x + n) / 127) + (rnd() - 0.5) * 2.4;
    return patch > 0.9 ? PINE : patch > -0.5 ? SPRUCE : rnd() < 0.7 ? BIRCH : LEAF;
  };
  const inTown = (x, n, room, kind, size) => add(x, n, kind, size, room);

  // Kaupungin puurekisteri ensin; OSM:n sama puu jätetään pois
  const seen = new Set(), cell = (x, n) => Math.round(x / 4) + ':' + Math.round(n / 4);
  for (const [x, n, kind, size] of city?.trees || []) {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) seen.add(cell(x + a * 4, n + b * 4));
    add(x, n, kind === 4 ? LEAF : kind, SIZE[size] * (kind === 4 ? 0.7 : 1) * (0.92 + rnd() * 0.16), 0.3);
  }
  for (const [x, n] of data.trees || []) if (!seen.has(cell(x, n))) add(x, n, rnd() < 0.25 ? BIRCH : LEAF, 0.65 + rnd() * 0.4, 0.3);
  for (const bed of city?.beds || []) scatter(bed.pts, bed.kind === 'kukka' ? 1.6 : 3.2, (x, n) => add(x, n, bed.kind === 'kukka' ? FLOWER : BUSH, bed.kind === 'kukka' ? 0.7 + rnd() * 0.4 : 0.6 + rnd() * 0.4, 0.2));

  const mappedCount=plants.length;
  for (const w of data.wood || []) {
    scatter(w, 90, (x, n) => add(x, n, forestKind(x, n), 0.7 + rnd() * 0.55, 2));
    scatter(w, 380, (x, n) => add(x, n, BUSH, 0.6 + rnd() * 0.6, 1));
  }
  for (const g of data.green || []) {
    if (g.kind === 'scrub') { scatter(g.pts, 9, (x, n) => add(x, n, BUSH, 0.8 + rnd() * 0.8, 1)); scatter(g.pts, 160, (x, n) => inTown(x, n, 2, BIRCH, 0.4 + rnd() * 0.3)); }
    // Pihojen, puistojen ja avokallioiden harva puusto: aineistossa ei ole näitä puita, joten paikat ovat arvioita
    else if (g.kind === 'residential') { scatter(g.pts, 900, (x, n) => inTown(x, n, 2, [BIRCH, LEAF, PINE, LEAF][Math.floor(rnd() * 4)], 0.5 + rnd() * 0.45)); scatter(g.pts, 420, (x, n) => add(x, n, BUSH, 0.6 + rnd() * 0.5, 1)); }
    else if (['park', 'garden', 'common', 'village_green', 'recreation_ground', 'cemetery'].includes(g.kind)) scatter(g.pts, 1100, (x, n) => inTown(x, n, 2, rnd() < 0.4 ? BIRCH : LEAF, 0.6 + rnd() * 0.5));
    else if (g.kind === 'bare_rock') scatter(g.pts, 420, (x, n) => add(x, n, PINE, 0.45 + rnd() * 0.35, 2));
    else if (g.kind === 'meadow' || g.kind === 'grassland') scatter(g.pts, 700, (x, n) => add(x, n, BUSH, 0.6 + rnd() * 0.5, 1));
  }
  if(localWoods.length){
    // Use full shared map exclusions on every streamed district, including
    // polygons whose first node happens to belong to an adjacent district.
    const exclusions=(data.sharedGreen||data.green||[]).filter(g=>protectedGreen.has(g.kind)).map(g=>({poly:g.pts,...bounds(g.pts)}));
    const exclusionsByWood=new Map(localArea.map(w=>[w,exclusions.filter(g=>overlaps(g,w))]));
    const isProtected=(w,x,n)=>(exclusionsByWood.get(w)||[]).some(g=>contains(g,x,n));
    // Retain registered trees/planting beds and existing plants on protected
    // open areas; replace only the procedural woodland inside the correction.
    const all=plants.slice(0,mappedCount), generated=plants.slice(mappedCount).filter(([x,n])=>{
      const w=woodAt(x,n);
      return (!w || (w.local&&isProtected(w,x,n)))&&!openGolf(x,n);
    });
    plants.length=0; plants.push(...all,...generated);
    // Keep seeded positions consistent between initially loaded and streamed districts.
    const trailRandom=mulberry32(180207);
    const occupied=new Set();
    const cellKey=(x,n)=>Math.round(x/4)+':'+Math.round(n/4);
    for(const [x,n,kind] of all)if(kind<4)occupied.add(cellKey(x,n));
    const wetlands=(data.green||[]).filter(g=>g.kind==='wetland');
    for(const w of localWoods){
      const step=w.spacing||7, jitter=step-2;
      const x0=Math.floor(w.minX/step)*step,n0=Math.floor(w.minN/step)*step;
      for(let x=x0;x<=w.maxX;x+=step)for(let n=n0;n<=w.maxN;n+=step){
        const px=x+trailRandom()*jitter,pn=n+trailRandom()*jitter,seed=trailRandom(),size=.9+trailRandom()*.5;
        if(data.trailForestRegion!=='all' && district(px,pn)?.id!==data.trailForestRegion)continue;
        if(!pip(px,pn,w.poly)||woodAt(px,pn)!==w||openGolf(px,pn)||onGolfRock(px,pn))continue;
        if(wetlands.some(g=>pip(px,pn,g.pts))||isProtected(w,px,pn)|| (w.local&&!localFree(px,pn)))continue;
        if(occupied.has(cellKey(px,pn)))continue;
        const species=localTreeSpecies(w.dominant,seed);
        const before=plants.length;
        add(px,pn,species,size,1.8);
        if(w.local&&plants.length>before)occupied.add(cellKey(px,pn));
        if(w.dominant!=='sparsePine' && (!w.local||localFree(px+2.6,pn-1.6)) && seed<.19 && !isProtected(w,px+2.6,pn-1.6) && woodAt(px+2.6,pn-1.6)===w && !openGolf(px+2.6,pn-1.6) && !onGolfRock(px+2.6,pn-1.6) && !wetlands.some(g=>pip(px+2.6,pn-1.6,g.pts))) add(px+2.6,pn-1.6,BUSH,.75,1);
      }
    }
  }
  return plants;
}

// ---- Kaukaisimmat puut: runko ja yksi latvus, väri kärjissä (lähemmät mallit: tree-models.js) ----
const paint = (g, color, shade = 0.25) => {
  g = g.index ? g.toNonIndexed() : g;
  g.deleteAttribute('uv');
  const c = new THREE.Color(color), p = g.attributes.position, out = new Float32Array(p.count * 3);
  let lo = 1e9, hi = -1e9;
  for (let i = 0; i < p.count; i++) { lo = Math.min(lo, p.getY(i)); hi = Math.max(hi, p.getY(i)); }
  for (let i = 0; i < p.count; i++) {
    const k = 1 - shade + shade * 1.4 * ((p.getY(i) - lo) / (hi - lo || 1));      // alta tummempi, päältä valoisampi
    out[i * 3] = c.r * k; out[i * 3 + 1] = c.g * k; out[i * 3 + 2] = c.b * k;
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3));
  return g;
};
const ball = (x, y, z, r, tall, color, detail = 1) => { const g = new THREE.IcosahedronGeometry(r, detail); g.scale(1, tall, 1); g.computeVertexNormals(); smooth(g); g.translate(x, y, z); return paint(g, color); };
// Pyöreät normaalit, jotta latvus ei näytä särmikkäältä
function smooth(g) { const p = g.attributes.position, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).normalize(); g.attributes.normal.setXYZ(i, v.x, v.y, v.z); } }
const cone = (y, r, h, color, sides) => { const g = new THREE.ConeGeometry(r, h, sides, 1, true); g.translate(0, y + h / 2, 0); return paint(g, color, 0.4); };
const trunk = (h, r, color, sides = 6) => { const g = new THREE.CylinderGeometry(r * 0.65, r, h, sides, 1, true); g.translate(0, h / 2, 0); return paint(g, color, 0.15); };
const join = (...parts) => mergeGeometries(parts, false);

const DISTANT = {
  [SPRUCE]: () => join(trunk(1.4, 0.24, '#6b4a32', 3), cone(1.1, 2.3, 9.3, '#458a57', 5)),
  [PINE]: () => join(trunk(8.4, 0.24, '#a8663f', 3), ball(0, 9.1, 0, 2.4, 0.75, '#578f5c', 0)),
  [BIRCH]: () => join(trunk(4.4, 0.18, '#efece2', 3), ball(0, 6.1, 0, 1.95, 1.5, '#7dad51', 0)),
  [LEAF]: () => join(trunk(3, 0.3, '#75543a', 3), ball(0, 5.6, 0, 2.9, 0.9, '#5d9747', 0)),
};
const BLOOMS = ['#ffd9ec', '#fff0a8', '#e6d6ff', '#ffffff', '#ffc9b8'];

// Lehtimateriaali: atlaksen reunat leikataan, normaalit eivät käänny lehden takapuolella ja latvus huojuu tuulessa.
// Kameran ja ratsastajan välissä oleva puu häipyy pisteinä, ja pensas painuu kasaan hevosen alla.
let atlas = null;
function leafMaterial(uniforms, bush) {
  atlas ||= leafAtlas();
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, map: atlas, color: new THREE.Color().setScalar(1.85), alphaTest: 0.5, side: THREE.DoubleSide });
  m.customProgramCacheKey = () => (bush ? 'pensas' : 'puu');
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uEye, uRider; uniform float uTime; varying float vSolid;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSolid = 1.0;
        #ifdef USE_INSTANCING
        ${bush ? 'transformed.y *= 0.25 + 0.75 * smoothstep(0.7, 2.0, distance(instanceMatrix[3].xz, uRider.xz));' : `
        vec2 fa = uEye.xz, fb = uRider.xz - fa, fp = instanceMatrix[3].xz - fa;
        vSolid = smoothstep(2.0, 2.9, length(fp - fb * clamp(dot(fp, fb) / max(dot(fb, fb), 0.01), 0.0, 1.0)));
        float gust = sin(uTime * 0.9 + instanceMatrix[3].x * 0.07 + instanceMatrix[3].z * 0.05), bend = position.y * position.y * 0.0009;
        transformed.x += bend * (gust + 0.5) + 0.03 * sin(uTime * 2.3 + position.x * 3.0 + position.y * 2.0) * step(3.0, position.y);
        transformed.z += bend * 0.6 * sin(uTime * 0.7 + instanceMatrix[3].x * 0.05);`}
        #endif`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSolid;')
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        if (vSolid < 0.99) { if (fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715)))) >= vSolid) discard; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        { vec2 tx = vMapUv * vec2(1024.0, 512.0), dx = dFdx(tx), dy = dFdy(tx);      // pienet lehdet eivät saa kadota kaukana
          diffuseColor.a *= 1.0 + 0.22 * max(0.0, 0.5 * log2(max(dot(dx, dx), dot(dy, dy))));
          vec2 cell = floor(vMapUv * vec2(4.0, 2.0));                                // sivuttain näkyvä tupsu häipyy, muuten se olisi pelkkä viiva
          if ((cell.y < 0.5 && cell.x < 1.5) || (cell.y > 0.5 && cell.x > 2.5)) diffuseColor.a *= smoothstep(0.08, 0.42, abs(dot(normalize(cross(dFdx(vViewPosition), dFdy(vViewPosition))), normalize(vViewPosition)))); }`)
      .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
  };
  return m;
}

export function createFlora(scene, data, city, ground, { clearings = [], detail }) {
  const plants = planFlora(data, city, { free: ground.free, localFree: ground.localFree, clearings });
  const rnd = mulberry32(4711);
  const tiles = new Map();
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), lean = new THREE.Quaternion(), side = new THREE.Vector3(1, 0, 0), up = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3(), p = new THREE.Vector3(), c = new THREE.Color();
  const lists = new Map();
  for (const plant of plants) {
    const k = Math.floor(plant[0] / TILE) + ':' + Math.floor(plant[1] / TILE) + ':' + plant[2];
    if (!lists.has(k)) lists.set(k, []); lists.get(k).push(plant);
  }
  const totals = {};
  for (const [k, list] of lists) {
    const [i, j, kind] = k.split(':').map(Number);
    const matrices = new Float32Array(list.length * 16), colors = new Float32Array(list.length * 3);
    list.forEach(([x, n, , size], t) => {
      const wide = size * (0.88 + rnd() * 0.24);
      m4.compose(p.set(x, ground.heightAt(x, n) - 0.05, -n), q.setFromAxisAngle(up, rnd() * 6.283).multiply(lean.setFromAxisAngle(side, kind === BUSH || kind === FLOWER ? 0 : rnd() * 0.06)), s.set(wide, size * (0.9 + rnd() * 0.25), wide)).toArray(matrices, t * 16);
      if (kind === FLOWER) c.set(BLOOMS[Math.floor(rnd() * BLOOMS.length)]);
      else { const v = 0.84 + rnd() * 0.3; c.setRGB(v * (0.94 + rnd() * 0.12), v, v * (0.92 + rnd() * 0.12)); }
      c.toArray(colors, t * 3);
    });
    const id = i + ':' + j;
    if (!tiles.has(id)) tiles.set(id, { x: (i + 0.5) * TILE, n: (j + 0.5) * TILE, groups: [] });
    tiles.get(id).groups.push({ kind, matrices, colors, count: list.length });
    totals[kind] = (totals[kind] || 0) + list.length;
  }

  const uniforms = { uEye: { value: new THREE.Vector3() }, uRider: { value: new THREE.Vector3() }, uTime: { value: 0 } };
  const leafy = leafMaterial(uniforms, false), plain = new THREE.MeshLambertMaterial({ vertexColors: true }), yielding = leafMaterial(uniforms, true);
  const layers = [];
  const layer = (kind, band, geometry, cap, variant = 0) => {
    const max = Math.min(totals[kind] || 0, cap);
    if (!max) return;
    const mesh = new THREE.InstancedMesh(geometry, band === 'thin' ? plain : band === 'bush' ? yielding : leafy, max);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
    mesh.count = 0; mesh.frustumCulled = false; mesh.name = 'Kasvit';
    mesh.castShadow = band === 'near'; mesh.receiveShadow = band === 'near';
    scene.add(mesh); layers.push({ kind, band, variant, mesh, max });
  };
  for (const kind of [SPRUCE, PINE, BIRCH, LEAF]) {
    for (let v = 0; v < VARIANTS; v++) layer(kind, 'near', treeModel(kind, 'near', v), 3000 / VARIANTS, v);
    layer(kind, 'far', treeModel(kind, 'far'), 9000); layer(kind, 'thin', DISTANT[kind]().scale(1.45, 1.08, 1.45), 9000);
  }
  layer(BUSH, 'bush', bushModel(), 5000); layer(FLOWER, 'bush', flowerModel(), 3000);

  let level = detail, atX = Infinity, atN = Infinity;
  function choose(x, n) {
    atX = x; atN = n;
    for (const l of layers) l.mesh.count = 0;
    const near = [];
    for (const t of tiles.values()) { const d = Math.hypot(t.x - x, t.n - n); if (d < level.thin + TILE) near.push([d, t]); }
    near.sort((a, b) => a[0] - b[0]);                    // jos paikat loppuvat, kaukaisimmat jäävät pois
    for (const [d, t] of near) {
      const band = d < level.near ? 'near' : d < level.far ? 'far' : 'thin';
      for (const g of t.groups) {
        const small = g.kind >= BUSH;
        if (small && d > level.bush) continue;
        const put = (l, from, want) => {
          const count = Math.min(l.max - l.mesh.count, want);
          if (count <= 0) return;
          l.mesh.instanceMatrix.array.set(g.matrices.subarray(from * 16, (from + count) * 16), l.mesh.count * 16);
          l.mesh.instanceColor.array.set(g.colors.subarray(from * 3, (from + count) * 3), l.mesh.count * 3);
          l.mesh.count += count;
        };
        const fit = layers.filter((o) => o.kind === g.kind && o.band === (small ? 'bush' : band));
        if (band === 'near' && !small) { const half = Math.ceil(g.count / fit.length); fit.forEach((l, v) => put(l, v * half, Math.min(half, g.count - v * half))); }
        else put(fit[0], 0, band === 'thin' && !small ? Math.ceil(g.count / 3) : g.count);
      }
    }
    for (const { mesh } of layers) {
      mesh.visible = mesh.count > 0;
      if (!mesh.count) continue;
      for (const a of [mesh.instanceMatrix, mesh.instanceColor]) { a.clearUpdateRanges(); a.addUpdateRange(0, mesh.count * a.itemSize); a.needsUpdate = true; }
    }
  }
  return {
    plants,
    setDetail(next) { level = next; atX = Infinity; },
    // Raivaa paikan (esim. siirretty koti)
    clear(x, n, r) {
      for (const t of tiles.values()) {
        if (Math.hypot(t.x - x, t.n - n) > r + TILE) continue;
        for (const g of t.groups) {
          let keep = 0;
          for (let i = 0; i < g.count; i++) {
            if (Math.hypot(g.matrices[i * 16 + 12] - x, -g.matrices[i * 16 + 14] - n) < r) continue;
            g.matrices.copyWithin(keep * 16, i * 16, i * 16 + 16); g.colors.copyWithin(keep * 3, i * 3, i * 3 + 3); keep++;
          }
          g.count = keep;
        }
      }
      atX = Infinity;
    },
    update(rider, eye) {
      uniforms.uRider.value.set(rider.x, 0, -rider.n); uniforms.uEye.value.set(eye.x, 0, -eye.n); uniforms.uTime.value = (performance.now() / 1000) % 3600;
      if (Math.hypot(rider.x - atX, rider.n - atN) > STEP || atX === Infinity) choose(rider.x, rider.n);
    },
    stats: () => Object.fromEntries(['near', 'far', 'thin', 'bush'].map((b) => [b, layers.filter((l) => l.band === b).reduce((sum, l) => sum + l.mesh.count, 0)])),
    triangles: () => layers.reduce((sum, l) => sum + l.mesh.count * l.mesh.geometry.attributes.position.count / 3, 0),
  };
}

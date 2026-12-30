// Esteradat, pujottelun maastoradat ja ajanotto. Paikat valitaan OSM-datasta tai varasijainneista.
// Radat: kaksi esterataa (Poikkilaakso, urheilupuisto) ja kaksi noin 2,5 km:n maastorataa (Tullisaari, Jollas), joiden reitit ovat tiedostossa xc-routes.mjs.
// Maastoradan portit ja esteet ovat paikoillaan vain kisan aikana. Punainen ohjeviiva näkyy kaikilla radoilla vain kisan aikana.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { project } from './geo.js';
import { raceRoute, makeRaceLine } from './race-line.mjs';
import { courseMarkColors, gateSides, gateFlag, finishStrip } from './race-decor.mjs';
import { XC_ROUTES } from './xc-routes.mjs';
import { FOREST_TRAILS } from './forest-trails.mjs';
import { planTrail } from './trail-course.mjs';
import { planCourse, buildJump, routeDistance, JUMPS, JUMP_WIDTH } from './xc-course.mjs';
import { planShoreRally, SHORE_RALLY } from './shore-rally.mjs';
import { WATER_Y } from './swimming.mjs';
import { RACE_PENALTY, XC_COUNTDOWN, XC_GATE_COUNT, raceElapsed, correctedTime, advanceCrossCountry } from './race-rules.mjs';

// re = nimi OSM:ssä. fb = arvioitu paikka (lat, lon), jos nimeä ei löydy. demoFb = paikka demoalueella (x, n metreinä).
export const COURSE_DEFS = [
  { id: 'poikkilaakso', kind: 'show', name: 'Poikkilaakson esterata', emoji: '🏇', color: '#e8504a', re: /poikkilaakso/i, prefer: ['pitch', 'sports_centre', 'stadium', 'park'], fb: [60.1700, 25.0420], demoFb: [160, 110] },
  { id: 'urheilupuisto', kind: 'show', name: 'Urheilupuiston esterata', emoji: '🏇', color: '#4a8de8', re: /urheilupuisto/i, prefer: ['sports_centre', 'park', 'pitch', 'stadium'], fb: [60.1665, 25.0480], demoFb: [-170, 130] },
  { id: 'tullisaari', kind: 'xc', name: 'Tullisaaren maastorata', emoji: '🌲', color: '#3f9d5a', re: /tullisaar/i, prefer: ['park', 'nature_reserve', 'garden', 'wood'], fb: [60.1804, 25.0318], demoFb: [120, -260] },
  { id: 'jollas', kind: 'xc', name: 'Jollaksen kartanonpuiston maastorata', emoji: '🌲', color: '#b8893a', re: /jollas|jollaksen/i, prefer: ['park', 'garden', 'nature_reserve', 'wood'], fb: [60.1560, 25.0850], demoFb: [-200, -240] },
  { id: 'rantaralli', kind: 'xc', shore: true, name: 'Stansvikin rantaralli', emoji: '🌊', color: '#1f8fa8', re: /stansvik/i, prefer: ['park', 'nature_reserve', 'beach'], fb: [60.1640, 25.0290], demoFb: [0, 0] },
];

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const fmt = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
export const fmtTime = fmt;

function resolvePlace(def, data) {
  const cand = (data.places || []).filter((p) =>
    def.re.test(p.name) && (def.prefer.includes(p.kind) || (def.kind === 'show' && p.kind === 'wood')));
  if (cand.length) {
    const rank = (p) => { const i = def.prefer.indexOf(p.kind); return i < 0 ? 99 : i; };
    cand.sort((a, b) => rank(a) - rank(b) || b.w * b.h - a.w * a.h);
    const p = cand[0];
    return { cx: p.cx, cn: p.cn, w: p.w, h: p.h, found: true };
  }
  const c = data.demo ? { x: def.demoFb[0], n: def.demoFb[1] } : project(def.fb[0], def.fb[1]);
  return { cx: c.x, cn: c.n, w: def.kind === 'show' ? 90 : 200, h: def.kind === 'show' ? 60 : 160, found: false };
}

// ---- Staattisten osien kerääjä (yksi yhdistetty mesh per rata) ----
function collector() {
  const list = [];
  return {
    put(geom, color, x, y, n, rotY = 0) {
      geom.deleteAttribute('uv');
      if (!geom.hasAttribute('color')) {
        const c = new THREE.Color(color), cnt = geom.attributes.position.count, col = new Float32Array(cnt * 3);
        for (let i = 0; i < cnt; i++) c.toArray(col, i * 3);
        geom.setAttribute('color', new THREE.BufferAttribute(col, 3));
      }
      geom.rotateY(rotY); geom.translate(x, y, -n);
      list.push(geom.index ? geom.toNonIndexed() : geom);
    },
    mesh() {
      if (!list.length) return null;
      const m = new THREE.Mesh(mergeGeometries(list, false), new THREE.MeshLambertMaterial({ vertexColors: true }));
      m.castShadow = true; m.receiveShadow = true;
      return m;
    },
  };
}
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
// Two shared, mipmapped signs. Each face reads left to right, including
// when the camera is looking back at the rider.
const signs = new Map();
function raceSign(text, width) {
  if (!signs.has(text)) {
    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 144;
    const ctx = canvas.getContext('2d');
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 16; col++) {
        ctx.fillStyle = (row + col) % 2 ? '#fafafa' : '#151a2b';
        ctx.fillRect(col * 64, row * 72, 64, 72);
      }
    }
    ctx.fillStyle = '#151a2b';
    ctx.fillRect(320, 0, 384, 144);
    ctx.font = '900 98px system-ui, sans-serif';
    ctx.fillStyle = text === 'MAALI' ? '#ffda54' : '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 512, 78, 356);
    const map = new THREE.CanvasTexture(canvas);
    map.colorSpace = THREE.SRGBColorSpace;
    signs.set(text, new THREE.MeshBasicMaterial({ map }));
  }
  const front = new THREE.PlaneGeometry(width, 0.72);
  const back = front.clone().rotateY(Math.PI);
  const sign = new THREE.Mesh(mergeGeometries([front, back]), signs.get(text));
  sign.name = text;
  return sign;
}

// Give each of the nine bands its own vertices so the paint never bleeds
// into the next band. The entire pole still drops as a single object.
function stripedPole(width, color, phase) {
  const geo = new THREE.CylinderGeometry(0.06, 0.06, width, 10, 9).toNonIndexed();
  const pos = geo.attributes.position, rgb = new Float32Array(pos.count * 3);
  const paints = [new THREE.Color('#fffaf1'), new THREE.Color(color)];
  for (let i = 0; i < pos.count; i += 3) {
    const y = (pos.getY(i) + pos.getY(i + 1) + pos.getY(i + 2)) / 3;
    const band = clamp(Math.floor((y / width + 0.5) * 9), 0, 8);
    for (let j = i; j < i + 3; j++) paints[(band + phase) % 2].toArray(rgb, j * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  return geo.rotateZ(Math.PI / 2);
}

export function createCourses(scene, world, data, { makeLabel, toast, onFinish, now = () => performance.now(), extraDefs = [] }) {
  const list = [];
  let active = null;

  const free = (x, n, r, clear) => (world.walkable(x, n, clear) ? { x, n } : world.findFree(x, n, r, clear));

  function newCourse(def, place) {
    return { ...def, place, found: place.found, penalty: RACE_PENALTY[def.kind], items: [], center: { x: place.cx, n: place.cn }, start: { x: 0, n: 0, h: 0 }, group: new THREE.Group(), state: { t: 0, faults: 0, next: 0 } };
  }

  function addFence(c, col, x, n, ang, h, w, idx) {
    const g = world.heightAt ? world.heightAt(x, n) : 0;
    const put = (geom, color, px, py, pn, r) => col.put(geom, color, px, py + g, pn, r);
    const ax = Math.cos(ang), an = Math.sin(ang);          // esteen akselin suunta (x, n)
    const ob = { type: 'fence', x, n, ang, h, w, A: [x - ax * w / 2, n - an * w / 2], B: [x + ax * w / 2, n + an * w / 2], down: false, rails: [], idx, g };
    for (const side of [-1, 1]) {
      const post = (geom, color, offset, y) => {
        const d = side * (w / 2 + offset);
        put(geom, color, x + ax * d, y, n + an * d, ang);
      };
      post(box(0.16, h + 0.4, 0.16), '#fffaf1', 0, (h + 0.4) / 2);
      post(box(0.24, 0.13, 0.24), c.color, 0, h + 0.4);
      post(box(0.39, 0.15, 0.82), '#fffaf1', 0, 0.075);
      // Painted standards with inset panels, cross braces and small flags.
      // All of this remains outside the rail span and inside the existing wing footprint.
      const sidePaint = side < 0 ? courseMarkColors.right : courseMarkColors.left;
      post(box(0.48, 0.48, 0.10), idx % 3 === 1 ? '#c29c68' : '#fffaf1', 0.31, h * 0.54);
      post(box(0.42, 0.10, 0.14), c.color, 0.31, h * 0.77);
      post(box(0.42, 0.10, 0.14), c.color, 0.31, h * 0.31);
      post(box(0.12, 0.16, 0.12), '#575240', 0.55, h + 0.14);
      post(box(0.28, 0.19, 0.08), sidePaint, 0.4, h + 0.29);
      post(box(0.54, 0.23, 0.5), '#53743d', 0.44, 0.12);
      post(box(0.58, 0.06, 0.54), '#926a41', 0.44, 0.25);
      for (let j = 0; j < 3; j++) {
        const offset = 0.26 + j * 0.18, y = j === 1 ? 0.51 : 0.39;
        post(new THREE.IcosahedronGeometry(0.2), '#77a24b', offset, y - 0.17);
        post(new THREE.OctahedronGeometry(0.135), j === 1 ? c.color : '#fffaf1', offset, y);
      }
    }
    for (const [phase, hh] of [0.26, 0.63, 1].entries()) {
      const pole = stripedPole(w - 0.14, c.color, phase);
      if (hh < 1) {
        col.put(pole, null, x, g + h * hh, n, ang);
      } else {
        const rail = new THREE.Mesh(pole, new THREE.MeshLambertMaterial({ vertexColors: true }));
        rail.position.set(x, g + h, -n);
        rail.rotation.y = ang;
        rail.userData.y = g + h;
        rail.castShadow = true;
        c.group.add(rail);
        ob.rails.push(rail);
      }
    }
    const lab = makeLabel('#' + (idx + 1)); lab.scale.set(2.8, 0.72, 1); lab.position.set(x, h + 1.3 + g, -n); c.group.add(lab);
    c.items.push(ob);
    return ob;
  }

  function banner(text, halfWidth, color, height, point, angle) {
    const group = new THREE.Group(), col = collector();
    const base = ground(point.x, point.n);
    for (const side of [-1, 1]) {
      const d = side * halfWidth;
      const foot = ground(point.x + Math.cos(angle) * d, point.n + Math.sin(angle) * d) - base - 0.1;
      const length = Math.max(0.2, height + 0.4 - foot);
      col.put(box(0.2, length, 0.2), color, d, foot + length / 2, 0);
      col.put(box(0.28, 0.12, 0.28), '#fafafa', d, height + 0.44, 0);
    }
    const sign = raceSign(text, halfWidth * 2);
    sign.position.y = height;
    group.add(col.mesh(), sign);
    return group;
  }

  function buildShow(def, place) {
    const c = newCourse(def, place);
    const ctr = free(place.cx, place.cn, 80, 2.5);
    if (!ctr) return null;
    c.center = ctr;
    const a = clamp(place.w * 0.36, 12, 38), b = clamp(place.h * 0.36, 9, 26);
    const col = collector();
    const t0 = -Math.PI / 2;
    const N = 7;
    const P = (t, k = 1) => ({ x: ctr.x + Math.cos(t) * a * k, n: ctr.n + Math.sin(t) * b * k });
    const tang = (t) => Math.atan2(b * Math.cos(t), -a * Math.sin(t));      // kulkusuunta (CCW)
    let idx = 0;
    for (let k = 0; k < N; k++) {
      const t = t0 + (k + 0.6) * (Math.PI * 2 * 0.88 / N);
      const p = P(t); const q = free(p.x, p.n, 6, 1.5);
      if (!q) continue;
      addFence(c, col, q.x, q.n, tang(t) + Math.PI / 2, 0.8 + 0.07 * k, 4.0, idx++);
    }
    if (c.items.length < 3) return null;
    const sp = P(t0 - 0.3, 0.8), sq = free(sp.x, sp.n, 8, 2) || { x: ctr.x, n: ctr.n };
    const first = c.items[0];
    c.start = { x: sq.x, n: sq.n, h: Math.atan2(first.x - sq.x, -(first.n - sq.n)) };
    const m = col.mesh(); if (m) c.group.add(m);
    return c;
  }

  // Meressä portit ja esteet seisovat pohjassa tai laiturin kannella
  const ground = (x, n) => world.isSea?.(x, n) ? Math.max(world.groundAt(x, n), world.roadHeightAt(x, n)) : world.heightAt?.(x, n) ?? 0;
  const along = (p, q, f) => ({ x: p.x + (q.x - p.x) * f, n: p.n + (q.n - p.n) * f });
  const between = (p, q) => Math.hypot(q.x - p.x, q.n - p.n);
  const direction = (p, q) => {
    const d = between(p, q) || 1;
    return { dx: (q.x - p.x) / d, dn: (q.n - p.n) / d };
  };
  const courseSegmentClear = (p, q) => {
    const steps = Math.ceil(between(p, q) / 2.5);
    for (let k = 1; k < steps; k++) {
      const o = along(p, q, k / steps);
      if (!world.walkable(o.x, o.n, 1.4)) return false;
    }
    return true;
  };

  function makeXcTrack(place) {
    // Look for a complete open loop rather than dropping blocked checkpoints.
    const n = XC_GATE_COUNT + 1; // 15 timed gates and a separate finish
    const a = clamp(place.w * 0.32, 38, 94), b = clamp(place.h * 0.32, 30, 76);
    const center = free(place.cx, place.cn, 220, 2.5);
    if (!center) return null;
    const offsets = [{ x: 0, n: 0 }];
    for (const r of [18, 38, 64, 96, 142, 194]) {
      for (let j = 0; j < 12; j++) {
        const angle = j * Math.PI / 6;
        offsets.push({ x: Math.cos(angle) * r, n: Math.sin(angle) * r });
      }
    }
    for (const factor of [1, 0.85, 0.7, 0.57]) {
      for (const off of offsets) {
        const ctr = { x: center.x + off.x, n: center.n + off.n };
        if (!world.walkable(ctr.x, ctr.n, 1.4)) continue;
        for (const turn of [0, Math.PI / 4, Math.PI / 2, 3 * Math.PI / 4]) {
          const co = Math.cos(turn), si = Math.sin(turn);
          const points = [];
          for (let i = 0; i < n; i++) {
            const t = i * Math.PI * 2 / n - Math.PI / 2;
            const sh = i === 0 ? 0 : (i % 2 ? 2.7 : -2.7);
            const x = Math.cos(t) * (a * factor + sh), y = Math.sin(t) * (b * factor + sh);
            const p = free(ctr.x + x * co - y * si, ctr.n + x * si + y * co, 6, 2.5);
            if (!p || points.some((q) => between(p, q) < 6.5) || (points.length && !courseSegmentClear(points.at(-1), p))) break;
            points.push(p);
          }
          if (points.length !== n || !courseSegmentClear(points.at(-1), points[0])) continue;
          const gates = points.map((p, i) => {
            const dir = direction(points[(i + n - 1) % n], points[(i + 1) % n]);
            // Narrow a gate near the edge of a usable path, rather than putting posts in walls.
            const halfWidth = [4.1, 3.4, 2.6].find((w) =>
              [-1, 1].every((side) => world.walkable(p.x - side * dir.dn * w, p.n + side * dir.dx * w, 1.2)));
            return { ...p, ...dir, halfWidth };
          });
          if (gates.every((g) => g.halfWidth)) return { ctr, gates };
        }
      }
    }
    return null;
  }

  // Portin tolpat, liput ja numero
  function addGate(c, col, p, idx) {
    const color = idx % 2 ? '#ee5753' : '#367fe5';
    for (const { side, x, n, color: mark, angle } of gateSides(p)) {
      const g = ground(x, n);
      // Timber-style post, metal socket, contrast cap and an outward flag.
      // Right is red and left is white in the direction of travel.
      col.put(box(0.17, 3, 0.17), '#f9f5ef', x, g + 1.5, n, angle);
      col.put(box(0.32, 0.16, 0.36), '#635c4b', x, g + 0.08, n, angle);
      col.put(box(0.22, 0.14, 0.22), color, x, g + 0.85, n, angle);
      col.put(box(0.22, 0.14, 0.22), color, x, g + 1.52, n, angle);
      col.put(box(0.30, 0.12, 0.30), '#504c42', x, g + 3.03, n, angle);
      col.put(box(0.27, 0.46, 0.23), mark, x, g + 2.50, n, angle);
      col.put(gateFlag(side), mark, x, g + 2.93, n, angle);
      // Paint a small contrast border below the flag, without a solid crossbar.
      col.put(box(0.30, 0.08, 0.26), '#524b3e', x, g + 2.25, n, angle);
    }
    const label = makeLabel(String(idx), { accent: color });
    label.scale.set(3.1, 0.8, 1);
    label.position.set(p.x, ground(p.x, p.n) + 3.25, -p.n);
    c.group.add(label);
    return { ...p, type: 'gate', idx, label };
  }

  // Pitkä maastorata valmiista reitistä. null, jos reitti ei ole tällä kartalla ratsastettava (esim. demoalue).
  function buildLong(def) {
    if (data.demo || !(def.shore || XC_ROUTES[def.id])) return null;
    const open = def.shore ? world.rideable : world.walkable;      // rantaralli kulkee myös matalikolla
    const wide = (p, w) => [-1, 1].every((s) => open(p.x - s * p.dn * w, p.n + s * p.dx * w, 0.8));
    const plan = def.shore ? planShoreRally() : planCourse(XC_ROUTES[def.id], (p) => wide(p, 3));
    if (plan.route.some((p, i) => i % 3 === 0 && !open(p.x, p.n, 1.4)) || plan.items.some((p) => !wide(p, 3))) { console.warn(`[rata] ${def.name}: pitkä reitti ei ole vapaa`); return null; }
    const c = newCourse(def, { cx: plan.route[plan.route.length >> 1].x, cn: plan.route[plan.route.length >> 1].n, found: true });
    const col = collector();
    Object.assign(c, { long: true, route: plan.route, length: plan.length, start: plan.start });
    const halfWidth = (p) => [4.1, 3.4].find((w) => wide(p, w)) ?? 3;
    c.finish = { ...plan.finish, halfWidth: def.shore ? SHORE_RALLY.finishHalf : halfWidth(plan.finish) };
    c.items = plan.items.map((p, k) => {
      if (p.type === 'gate') return addGate(c, col, { ...p, halfWidth: halfWidth(p) }, p.idx);
      const ang = Math.atan2(p.dx, -p.dn), g = ground(p.x, p.n), w = (JUMPS[p.kind].width ?? JUMP_WIDTH) / 2, ax = Math.cos(ang), an = Math.sin(ang);
      const tilt = Math.max(-0.2, Math.min(0.2, Math.atan2(ground(p.x + ax * w, p.n + an * w) - ground(p.x - ax * w, p.n - an * w), 2 * w)));   // rinteessä este myötäilee maata
      buildJump(p.kind, (geom, color, x, y, z) => { geom.translate(x, y, z).rotateZ(tilt); col.put(geom, color, p.x, g, p.n, ang); }, k);
      const label = makeLabel(String(p.idx), { accent: '#ffc337' });
      label.scale.set(2.8, 0.72, 1); label.position.set(p.x, g + 2.9, -p.n); c.group.add(label);
      return { ...p, halfWidth: w, ang, h: JUMPS[p.kind].h, A: [p.x - ax * w, p.n - an * w], B: [p.x + ax * w, p.n + an * w], rails: [], down: false, label };
    });
    const m = col.mesh(); m.name = 'Maastoradan esteet'; c.group.add(m);
    return c;
  }

  function buildTrail(def) {
    const plan = planTrail(def.points, (x,n,r)=>world.onLand(x,n) && world.walkable(x,n,r), def.targetPace ?? 10);
    if(!plan) { console.warn('[rata] Pururata ei ole kokonaan vapaa:',def.name); return null; }
    const p=plan.route[plan.route.length>>1];
    const c=newCourse({...def,kind:'xc',emoji:'🌲',color:def.color??'#578c4e',trail:true}, {cx:p.x,cn:p.n,found:true});
    const col=collector();
    Object.assign(c,{...plan,long:true});
    c.items=c.items.map(p=>addGate(c,col,p,p.idx));
    const m=col.mesh();if(m)c.group.add(m);
    return c;
  }

  function buildXc(def, place) {
    const long = buildLong(def);
    if (long || def.shore) return long;
    const track = makeXcTrack(place);
    if (!track) return null;
    const c = newCourse(def, place);
    c.fallback = true;                                   // lyhyt varakierros: ei palkintoja
    const { ctr, gates: pts } = track;
    const col = collector();
    c.center = ctr;
    c.finish = { ...pts[0], type: 'gate', idx: 0 };
    c.items = pts.slice(1).map((p, i) => addGate(c, col, p, i + 1));
    const sp = along(pts[0], pts[1], 0.32);
    c.start = { ...sp, h: Math.atan2(pts[1].x - sp.x, -(pts[1].n - sp.n)) };
    // polku
    const ring0 = [pts[0], ...pts.slice(1), pts[0]], ring = [ring0[0]];
    for (let i = 1; i < ring0.length; i++) {
      const p = ring0[i - 1], q = ring0[i], k = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.n - p.n) / 7));
      for (let j = 1; j <= k; j++) ring.push({ x: p.x + ((q.x - p.x) * j) / k, n: p.n + ((q.n - p.n) * j) / k });
    }
    const pos = [], idxs = [];
    ring.forEach((p, i) => {
      const q = ring[Math.min(i + 1, ring.length - 1)], r = ring[Math.max(i - 1, 0)];
      const dx = q.x - r.x, dn = q.n - r.n, l = Math.hypot(dx, dn) || 1, ox = -dn / l * 1.3, on = dx / l * 1.3;
      const gy = (world.heightAt ? world.heightAt(p.x, p.n) : 0) + 0.14;
      pos.push(p.x + ox, gy, -(p.n + on), p.x - ox, gy, -(p.n - on));
      if (i > 0) { const k = (i - 1) * 2; idxs.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
    });
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    pg.setIndex(idxs); pg.computeVertexNormals();
    const pm = new THREE.Mesh(pg, new THREE.MeshLambertMaterial({ color: '#b99a66', side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -10, polygonOffsetUnits: -10 }));
    pm.receiveShadow = true; c.group.add(pm);
    const m = col.mesh(); if (m) c.group.add(m);
    return c;
  }

  // A single marker points out the next checkpoint without changing the map UI.
  const nextMarker = new THREE.Mesh(new THREE.ConeGeometry(0.55, 1.2, 5), new THREE.MeshBasicMaterial({ color: '#ffdc56' }));
  nextMarker.rotation.x = Math.PI;
  nextMarker.visible = false;
  scene.add(nextMarker);

  // Kiinteät harjoitusradat (esim. LC - Talli): esteet annettu valmiina koordinaatteina
  function buildFixed(def) {
    const c = newCourse({ ...def, kind: 'show' }, { cx: def.center.x, cn: def.center.n, w: 40, h: 20, found: true });
    const col = collector();
    def.fixed.forEach((f, i) => addFence(c, col, f.x, f.n, f.ang, f.h, f.w ?? 3.8, i));
    c.start = { ...def.start };
    const m = col.mesh(); if (m) c.group.add(m);
    return c;
  }
  const drawLine = (c) => {
    if (!c.long) c.route = raceRoute(c.start, c.items, c.finish, (x, n) => world.walkable(x, n, 1.3));
    if (!c.fixed && !c.long) { const p = c.route[Math.min(3, c.route.length - 1)]; c.start.h = Math.atan2(p.x - c.start.x, -(p.n - c.start.n)); }   // lähtö langan suuntaan
    // main.js positions the start POI. The finish stays on the timing plane:
    // the separate XC gate or the final jump, including both LC courses.
    c.gate = banner('LÄHTÖ', c.trail ? 1.65 : 2.4, c.color, 3.65, c.start, c.start.h);
    const end = c.finish || c.items.at(-1);
    const angle = c.finish ? Math.atan2(end.dx, -end.dn) : end.ang;
    const finish = banner('MAALI', c.finish ? end.halfWidth : end.w / 2 + 0.94,
      '#ffc337', c.finish ? 3.65 : 4.55, end, angle);
    finish.position.set(end.x, ground(end.x, end.n), -end.n);
    finish.rotation.y = angle;
    c.group.add(finish);
    // Vedessä ohjeviiva kelluu pinnalla
    const surface = (x, n) => Math.max(ground(x, n), world.roadHeightAt?.(x, n) ?? -Infinity, world.isSea?.(x, n) ? WATER_Y : -Infinity);
    c.group.add(finishStrip(end, c.finish ? end.halfWidth : end.w / 2, angle, surface));
    c.line = makeRaceLine(c.long ? c.route.slice(0, c.length + 2) : c.route, surface);
    c.line.visible = false;                              // ohjeviiva vasta, kun kisa on käynnissä
    c.group.add(c.line);
    if (c.kind === 'xc') c.group.visible = false;
  };
  for (const def of extraDefs) {
    try {
      const c = buildFixed(def);
      scene.add(c.group);
      c.fences = c.items.filter((o) => o.A);
      drawLine(c);
      list.push(c);
    } catch (e) { console.warn('Harjoitusrata ei rakentunut', def.id, e); }
  }

  for (const def of COURSE_DEFS) {
    try {
      const place = resolvePlace(def, data);
      const build = def.kind === 'show' ? buildShow : buildXc;
      const fallback = resolvePlace(def, { ...data, places: [] });
      const c = build(def, place) || (place.found ? build(def, fallback) : null);
      if (c) {
        scene.add(c.group);
        c.fences = c.items.filter((o) => o.A);
        drawLine(c);
        list.push(c);
        if (!c.found) console.warn(`[rata] ${def.name}: paikkaa ei löytynyt OSM-nimillä, käytetään arviota`);
      }
    } catch (e) { console.warn('Rata ei rakentunut', def.id, e); }
  }

  if(!data.demo) for(const def of FOREST_TRAILS){
    try{
      const c=buildTrail(def);
      if(!c)continue;
      scene.add(c.group); c.fences=[]; drawLine(c); list.push(c);
    }catch(e){console.warn('Pururata ei rakentunut',def.id,e);}
  }

  const reset = (c) => {
    c.state = { t: 0, startedAt: now() + (c.kind === 'xc' ? XC_COUNTDOWN * 1000 : 0), hits: 0, faults: 0, next: 0, passed: 0, from: c.start, finished: false };
    for (const o of c.fences) { o.down = false; o.rails.forEach((h) => { h.position.y = h.userData.y; h.rotation.x = 0; h.position.x = o.x; h.position.z = -o.n; }); }
  };
  const knock = (o) => {
    o.down = true;
    const top = o.rails[o.rails.length - 1];
    if (top) { top.position.y = 0.09 + (o.g || 0); top.position.x += Math.sin(o.ang) * 0.24; top.position.z += Math.cos(o.ang) * 0.24; }
  };
  const inter = (p, q, a, b) => {
    const d1x = q[0] - p[0], d1y = q[1] - p[1], d2x = b[0] - a[0], d2y = b[1] - a[1];
    const den = d1x * d2y - d1y * d2x;
    if (Math.abs(den) < 1e-9) return false;
    const t = ((a[0] - p[0]) * d2y - (a[1] - p[1]) * d2x) / den;
    const u = ((a[0] - p[0]) * d1y - (a[1] - p[1]) * d1x) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  };

  const show = (c, on) => { c.line.visible = on; if (c.kind === 'xc') c.group.visible = on; };
  const waiting = () => (active ? Math.max(0, (active.state.startedAt - now()) / 1000) : 0);
  const corrected = (c) => correctedTime(c.kind, c.state.t, c.state.faults, c.state.hits);

  return {
    list,
    // Maastokisassa laukataan koko ajan; lähtölaskennan aikana seistään
    get racing() { return active?.kind === 'xc'; },
    get waiting() { return waiting() > 0; },
    get active() { return active; },
    start(c) {
      if (!list.includes(c)) return false;
      if (active) show(active, false);
      reset(c);
      active = c;
      show(c, true);
      toast(c.kind === 'show' ? `${c.name}: matkaan! Hyppää esteet järjestyksessä.` : c.trail ? 'Seuraa pururataa ja ratsasta 15 portin läpi!' : c.long ? 'Seuraa punaista viivaa ja hyppää esteiden yli!' : `${c.name}: matkaan! Ratsasta porttien 1–${c.items.length} välistä.`);
      return true;
    },
    cancel(msg) { if (active && msg) toast(msg); if (active) show(active, false); active = null; nextMarker.visible = false; },
    // Palauttaa null (ei estettä) tai { hit: boolean, ob }. Maastoeste ei pysäytä: hop = vauhti, jolla hevonen kömpii yli.
    collide(px, pn, qx, qn, y) {
      for (const c of list) {
        if (c.kind === 'xc' ? active !== c : Math.hypot(c.center.x - px, c.center.n - pn) > 400) continue;
        for (const o of c.fences) {
          if (!inter([px, pn], [qx, qn], o.A, o.B)) continue;
          if (c.kind === 'xc') {
            if (o.down || y > o.h + 0.08) return null;
            o.down = true; c.state.hits++;
            toast(`${JUMPS[o.kind].name} kolahti! +${RACE_PENALTY.hit} s`);
            return { hit: false, ob: o, c, hop: Math.sqrt(2 * 22 * (o.h + 0.35)) };
          }
          const effH = o.down ? 0.25 : o.h;
          if (y > effH + 0.08) {
            if (active === c && c.items[c.state.next] === o) { c.state.next++; c.state.passed++; }
            return { hit: false, ob: o, c };
          }
          if (!o.down) {
            knock(o);
            if (active === c) { c.state.faults++; toast(`Rima putosi! +${c.penalty} s`); }
          }
          return { hit: true, ob: o, c };
        }
      }
      return null;
    },
    update(_dt, player) {
      if (!active) return;
      const c = active;
      let s = c.state;
      s.t = raceElapsed(s.startedAt, now());
      if ((c.long ? routeDistance(c.route, player) > 120 : Math.hypot(c.center.x - player.x, c.center.n - player.n) > 320) || s.t > 900) {
        this.cancel('Rata keskeytyi'); return;
      }
      if (c.kind === 'xc') {
        const advanced = advanceCrossCountry(c.items, c.finish, s, s.from, player);
        if (advanced.faults > s.faults) {
          const n = advanced.faults - s.faults;
          toast(n === 1 ? `${c.items[advanced.next - 1].type === 'jump' ? 'Este' : 'Portti'} jäi väliin. +${c.penalty} s` : `${n} kohtaa jäi väliin. +${n * c.penalty} s`);
        }
        s = c.state = { ...advanced, from: { x: player.x, n: player.n } };
      }
      if (c.kind === 'show' ? s.next >= c.items.length : s.finished) {
        const total = corrected(c);
        show(c, false);
        active = null;
        nextMarker.visible = false;
        onFinish({ c, time: s.t, faults: s.faults, hits: s.hits, total, penalty: c.penalty, penaltySeconds: total - s.t, passed: s.passed });
        return;
      }
      const it = c.items[s.next] || c.finish;
      nextMarker.visible = !!it;
      if (it) nextMarker.position.set(it.x, ground(it.x, it.n) + (it === (c.finish || c.items.at(-1)) ? 5.85 : 4.3) + Math.sin(s.t * 4) * 0.18, -it.n);
    },
    hud(player) {
      if (!active) return '';
      if (waiting()) return `${active.emoji} Lähtö ${Math.ceil(waiting())}…`;
      const c = active, s = c.state, it = c.items[s.next] || c.finish;
      const d = it ? Math.round(Math.hypot(it.x - player.x, it.n - player.n)) : 0;
      const what = it?.type === 'gate' ? 'Portti' : 'Este';
      const progress = s.next < c.items.length ? `${what} ${s.next + 1}/${c.items.length}` : 'Maali';
      return `${c.emoji} ${progress} · ${fmt(corrected(c))}${c.target ? ' / ' + fmt(c.target) : ''} · +${s.faults * c.penalty + s.hits * RACE_PENALTY.hit} s · ${d} m`;
    },
    // Kept for older callers, which only knew one penalty.
    PENALTY: RACE_PENALTY.show,
  };
}

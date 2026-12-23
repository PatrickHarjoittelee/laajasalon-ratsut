// Esteradat, pujottelun maastoradat ja ajanotto. Paikat valitaan OSM-datasta tai varasijainneista.
// Radat: kaksi esterataa (Poikkilaakso, urheilupuisto) ja kaksi maastorataa (Tullisaari, Jollaksen kartanonpuisto).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { project } from './geo.js';
import { raceRoute, makeRaceLine } from './race-line.mjs';
import { RACE_PENALTY, XC_GATE_COUNT, raceElapsed, correctedTime, advanceCrossCountry } from './race-rules.mjs';

// re = nimi OSM:ssä. fb = arvioitu paikka (lat, lon), jos nimeä ei löydy. demoFb = paikka demoalueella (x, n metreinä).
export const COURSE_DEFS = [
  { id: 'poikkilaakso', kind: 'show', name: 'Poikkilaakson esterata', emoji: '🏇', color: '#e8504a', re: /poikkilaakso/i, prefer: ['pitch', 'sports_centre', 'stadium', 'park'], fb: [60.1700, 25.0420], demoFb: [160, 110] },
  { id: 'urheilupuisto', kind: 'show', name: 'Urheilupuiston esterata', emoji: '🏇', color: '#4a8de8', re: /urheilupuisto/i, prefer: ['sports_centre', 'park', 'pitch', 'stadium'], fb: [60.1665, 25.0480], demoFb: [-170, 130] },
  { id: 'tullisaari', kind: 'xc', name: 'Tullisaaren maastorata', emoji: '🌲', color: '#3f9d5a', re: /tullisaar/i, prefer: ['park', 'nature_reserve', 'garden', 'wood'], fb: [60.1804, 25.0318], demoFb: [120, -260] },
  { id: 'jollas', kind: 'xc', name: 'Jollaksen kartanonpuiston maastorata', emoji: '🌲', color: '#b8893a', re: /jollas|jollaksen/i, prefer: ['park', 'garden', 'nature_reserve', 'wood'], fb: [60.1560, 25.0850], demoFb: [-200, -240] },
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
      const c = new THREE.Color(color), cnt = geom.attributes.position.count, col = new Float32Array(cnt * 3);
      for (let i = 0; i < cnt; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
      geom.setAttribute('color', new THREE.BufferAttribute(col, 3));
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
export function createCourses(scene, world, data, { makeLabel, toast, onFinish, now = () => performance.now(), extraDefs = [] }) {
  const list = [];
  let active = null;

  const free = (x, n, r, clear) => (world.walkable(x, n, clear) ? { x, n } : world.findFree(x, n, r, clear));

  function newCourse(def, place) {
    return { ...def, place, found: place.found, penalty: RACE_PENALTY[def.kind], items: [], center: { x: place.cx, n: place.cn }, start: { x: 0, n: 0, h: 0 }, gate: new THREE.Group(), group: new THREE.Group(), state: { t: 0, faults: 0, next: 0 } };
  }

  function addFence(c, col, x, n, ang, h, w, idx) {
    const g = world.heightAt ? world.heightAt(x, n) : 0;
    const put = (geom, color, px, py, pn, r) => col.put(geom, color, px, py + g, pn, r);
    const ax = Math.cos(ang), an = Math.sin(ang);          // esteen akselin suunta (x, n)
    const ob = { type: 'fence', x, n, ang, h, w, A: [x - ax * w / 2, n - an * w / 2], B: [x + ax * w / 2, n + an * w / 2], down: false, rails: [], idx, g };
    const rot = ang; // rotateY(rot) vie x-akselin suuntaan (cos, -sin) = (ax, -an) 3D:ssä => z = -n
    for (const s of [-1, 1]) put(box(0.14, h + 0.35, 0.14), '#f4f4f4', x + ax * s * (w / 2), (h + 0.35) / 2, n + an * s * (w / 2), rot);
    for (const [hh, color] of [[h * 0.52, c.color], [h, '#f4f4f4']]) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, w - 0.1, 8), new THREE.MeshLambertMaterial({ color }));
      rail.rotation.z = Math.PI / 2; rail.rotation.order = 'YXZ';
      const holder = new THREE.Group();
      holder.add(rail); holder.position.set(x, hh + g, -n); holder.rotation.y = rot;
      holder.userData.y = hh + g;
      rail.castShadow = true;
      c.group.add(holder);
      ob.rails.push(holder);
    }
    put(box(w - 0.3, 0.3, 0.06), c.color, x, 0.18, n, rot);   // alapelle
    const lab = makeLabel('#' + (idx + 1)); lab.scale.set(2.8, 0.72, 1); lab.position.set(x, h + 1.3 + g, -n); c.group.add(lab);
    c.items.push(ob);
    return ob;
  }

  function gate(c, color) {
    const g = c.gate;
    const m = new THREE.MeshLambertMaterial({ color: '#f4f4f4' });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(box(0.22, 3.2, 0.22), m); p.position.set(s * 2.4, 1.6, 0); p.castShadow = true; g.add(p); }
    const b = new THREE.Mesh(box(5.0, 0.7, 0.1), new THREE.MeshLambertMaterial({ color }));
    b.position.set(0, 2.9, 0); b.castShadow = true; g.add(b);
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
    gate(c, c.color);
    const m = col.mesh(); if (m) c.group.add(m);
    return c;
  }

  const ground = (x, n) => world.heightAt?.(x, n) ?? 0;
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

  function buildXc(def, place) {
    const track = makeXcTrack(place);
    if (!track) return null;
    const c = newCourse(def, place);
    const { ctr, gates: pts } = track;
    const col = collector();
    c.center = ctr;
    const addGate = (p, idx = 0) => {
      const color = !idx ? '#f5cb4e' : idx % 2 ? '#ee5753' : '#367fe5';
      for (const side of [-1, 1]) {
        const x = p.x - p.dn * p.halfWidth * side, n = p.n + p.dx * p.halfWidth * side;
        const g = ground(x, n);
        col.put(box(0.17, 3, 0.17), '#f9f5ef', x, g + 1.5, n);
        col.put(box(0.72, 0.66, 0.29), color, x, g + 2.51, n, Math.atan2(p.dx, -p.dn) - Math.PI / 2);
      }
      const label = makeLabel(idx ? String(idx) : 'Maali', { accent: color });
      label.scale.set(idx ? 3.1 : 7, idx ? 0.8 : 1.6, 1);
      label.position.set(p.x, ground(p.x, p.n) + 3.25, -p.n);
      c.group.add(label);
      return { ...p, type: 'gate', idx, label };
    };
    c.finish = addGate(pts[0]);
    c.items = pts.slice(1).map((p, i) => addGate(p, i + 1));
    const sp = along(pts[0], pts[1], 0.32);
    c.start = { ...sp, h: Math.atan2(pts[1].x - sp.x, -(pts[1].n - sp.n)) };
    gate(c, c.color);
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
    gate(c, c.color);
    const m = col.mesh(); if (m) c.group.add(m);
    return c;
  }
  const drawLine = (c) => {
    c.route = raceRoute(c.start, c.items, c.finish, (x, n) => world.walkable(x, n, 1.3));
    if (!c.fixed) { const p = c.route[Math.min(3, c.route.length - 1)]; c.start.h = Math.atan2(p.x - c.start.x, -(p.n - c.start.n)); }   // lähtö langan suuntaan
    c.group.add(makeRaceLine(c.route, (x, n) => Math.max(ground(x, n), world.roadHeightAt?.(x, n) ?? -Infinity)));
  };
  for (const def of extraDefs) {
    try {
      const c = buildFixed(def);
      scene.add(c.group);
      c.fences = c.items.filter((o) => o.type === 'fence');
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
        c.fences = c.items.filter((o) => o.type === 'fence');
      drawLine(c);
        list.push(c);
        if (!c.found) console.warn(`[rata] ${def.name}: paikkaa ei löytynyt OSM-nimillä, käytetään arviota`);
      }
    } catch (e) { console.warn('Rata ei rakentunut', def.id, e); }
  }

  const reset = (c) => {
    c.state = { t: 0, startedAt: now(), faults: 0, next: 0, passed: 0, from: c.start, finished: false };
    for (const o of c.fences) { o.down = false; o.rails.forEach((h) => { h.position.y = h.userData.y; h.rotation.x = 0; h.position.x = o.x; h.position.z = -o.n; }); }
  };
  const knock = (o) => {
    o.down = true;
    const top = o.rails[o.rails.length - 1];
    if (top) { top.position.y = 0.09 + (o.g || 0); top.rotation.x = 0.12; }
  };
  const inter = (p, q, a, b) => {
    const d1x = q[0] - p[0], d1y = q[1] - p[1], d2x = b[0] - a[0], d2y = b[1] - a[1];
    const den = d1x * d2y - d1y * d2x;
    if (Math.abs(den) < 1e-9) return false;
    const t = ((a[0] - p[0]) * d2y - (a[1] - p[1]) * d2x) / den;
    const u = ((a[0] - p[0]) * d1y - (a[1] - p[1]) * d1x) / den;
    return t >= 0 && t <= 1 && u >= 0 && u <= 1;
  };

  return {
    list,
    get active() { return active; },
    start(c) {
      if (!list.includes(c)) return false;
      reset(c);
      active = c;
      toast(c.kind === 'show' ? `${c.name}: matkaan! Hyppää esteet järjestyksessä.` : `${c.name}: matkaan! Ratsasta porttien 1–${c.items.length} välistä.`);
      return true;
    },
    cancel(msg) { if (active && msg) toast(msg); active = null; nextMarker.visible = false; },
    // Palauttaa null (ei estettä) tai { hit: boolean, ob }
    collide(px, pn, qx, qn, y) {
      for (const c of list) {
        if (Math.hypot(c.center.x - px, c.center.n - pn) > 400) continue;
        for (const o of c.fences) {
          if (!inter([px, pn], [qx, qn], o.A, o.B)) continue;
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
      if (Math.hypot(c.center.x - player.x, c.center.n - player.n) > 320 || s.t > 900) {
        this.cancel('Rata keskeytyi'); return;
      }
      if (c.kind === 'xc') {
        const advanced = advanceCrossCountry(c.items, c.finish, s, s.from, player);
        if (advanced.faults > s.faults) {
          const n = advanced.faults - s.faults;
          toast(n === 1 ? `Portti jäi väliin. +${c.penalty} s` : `${n} porttia jäi väliin. +${n * c.penalty} s`);
        }
        s = c.state = { ...advanced, from: { x: player.x, n: player.n } };
      }
      if (c.kind === 'show' ? s.next >= c.items.length : s.finished) {
        const total = correctedTime(c.kind, s.t, s.faults);
        active = null;
        nextMarker.visible = false;
        onFinish({ c, time: s.t, faults: s.faults, total, penalty: c.penalty, penaltySeconds: s.faults * c.penalty, passed: s.passed });
        return;
      }
      const it = c.items[s.next] || c.finish;
      nextMarker.visible = !!it;
      if (it) nextMarker.position.set(it.x, ground(it.x, it.n) + 4.3 + Math.sin(s.t * 4) * 0.18, -it.n);
    },
    hud(player) {
      if (!active) return '';
      const c = active, s = c.state, it = c.items[s.next] || c.finish;
      const d = it ? Math.round(Math.hypot(it.x - player.x, it.n - player.n)) : 0;
      const what = c.kind === 'show' ? 'Este' : 'Portti';
      const progress = s.next < c.items.length ? `${what} ${s.next + 1}/${c.items.length}` : 'Maali';
      return `${c.emoji} ${progress} · ${fmt(correctedTime(c.kind, s.t, s.faults))}${c.target ? ' / ' + fmt(c.target) : ''} · +${s.faults * c.penalty} s · ${d} m`;
    },
    // Kept for older callers, which only knew one penalty.
    PENALTY: RACE_PENALTY.show,
  };
}

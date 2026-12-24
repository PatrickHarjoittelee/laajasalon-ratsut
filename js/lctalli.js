// LC - Talli: Stansvikin historiallisessa puistossa, entisen hevostallin paikalla.
// Iso talli pilttuineen, ulkokenttä ja sisäkenttä harjoitusesteineen sekä talli bottien kotina.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pip } from './geo.js';
import { createHorse, encodeLook } from './lumi.js';

// Bottien nimet ja värit: paita / housut
export const BOTS = [
  { name: 'Roosa', shirt: '#c23a3a', pants: '#2f5fa8', coat: '#8b5a2b', hair: { hairColor: 'auburn', hairLength: 'long', hairStyle: 'tied', skin: 'light' }, look: { breed: 0, face: 1, socks: 1, body: 0, mane: 0, pat: 0 }, where: 'stall' },
  { name: 'Milla', shirt: '#7a5233', pants: '#d8c7a0', coat: '#3a2a20', hair: { hairColor: 'brown', hairLength: 'medium', hairStyle: 'wavy', skin: 'peach' }, look: { breed: 0, face: 0, socks: 0, body: 0, mane: 1, pat: 0 }, where: 'outdoor' },
  { name: 'Sara', shirt: '#4f9a55', pants: '#e2c84f', coat: '#c9a26a', hair: { hairColor: 'blond', hairLength: 'long', hairStyle: 'straight', skin: 'light' }, look: { breed: 2, face: 2, socks: 2, body: 0, mane: 2, pat: 0 }, where: 'outdoor' },
  { name: 'Beki', shirt: '#2fb5b0', pants: '#f4f4f0', coat: '#b3b0a8', hair: { hairColor: 'black', hairLength: 'short', hairStyle: 'fringe', skin: 'warm' }, look: { breed: 3, face: 3, socks: 0, body: 0, mane: 5, pat: 0 }, where: 'stall' },
  { name: 'Mia', shirt: '#8a5fb0', pants: '#3a66b0', coat: '#6b4423', hair: { hairColor: 'violet', hairLength: 'medium', hairStyle: 'straight', skin: 'tan' }, look: { breed: 1, face: 1, socks: 0, body: 0, mane: 4, pat: 0 }, where: 'indoor' },
  { name: 'Peppiina', shirt: '#3a78c4', pants: '#f4f4f0', coat: '#d9b27a', hair: { hairColor: 'blond', hairLength: 'medium', hairStyle: 'tied', skin: 'light' }, look: { breed: 0, face: 2, socks: 1, body: 0, mane: 2, pat: 0 }, where: 'stall' },
];

export function botHorse(bot, withRider) {
  return createHorse({
    coat: bot.coat, look: encodeLook(bot.look), withRider,
    rider: bot.shirt, riderLook: { body: 'girl', glasses: 'none', ...bot.hair }, riderColor: { shirt: bot.shirt, pants: bot.pants },
  });
}

// Rakennuksen ääriviivat paikallisessa koordinaatistossa (x itä, n pohjoinen), origo = alueen keskikohta + (-1, +5)
const FOOT = { hx: 46, hn: 32, ox: 1, on: -5 };   // alueen keskipiste paikallisesti (1, -5)

// ---- Paikan valinta Stansvikin puistosta (ennen maailman rakentamista) ----
export function planLcTalli(data) {
  let ax, an;
  if (data.demo) { ax = 0; an = 150; }
  else {
    const k = (data.kiosks || []).find((q) => /stansvik/i.test(q.name || ''));
    const base = k ? { x: k.x, n: k.n } : { x: -1226, n: -732 };
    let best = null;
    for (const g of data.green || []) {
      if (!['park', 'grass', 'meadow', 'recreation_ground', 'common'].includes(g.kind)) continue;
      let x0 = 1e9, n0 = 1e9, x1 = -1e9, n1 = -1e9;
      for (const [x, n] of g.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (n < n0) n0 = n; if (n > n1) n1 = n; }
      const cx = (x0 + x1) / 2, cn = (n0 + n1) / 2, ar = (x1 - x0) * (n1 - n0);
      if (Math.hypot(cx - base.x, cn - base.n) > 350 || ar < 2500) continue;
      // puisto ensin, lähellä ravintolaa; iso alue auttaa
      const sc = -((g.kind === 'park' ? 0 : 400) + Math.hypot(cx - base.x, cn - base.n) - Math.min(ar, 12000) / 60);
      if (!best || sc > best.sc) best = { x: cx, n: cn, sc };
    }
    ax = best ? best.x : base.x + 91; an = best ? best.n : base.n + 105;
  }
  // etsitään lähin vapaa ja tasainen paikka
  const blds = (data.buildings || []).filter((b) => b.pts.some(([x, n]) => Math.abs(x - ax) < 420 && Math.abs(n - an) < 420))
    .map((b) => { let x0 = 1e9, n0 = 1e9, x1 = -1e9, n1 = -1e9; for (const [x, n] of b.pts) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (n < n0) n0 = n; if (n > n1) n1 = n; } return { pts: b.pts, x0, n0, x1, n1 }; });
  const waters = (data.water || []).map((p) => { let x0 = 1e9, n0 = 1e9, x1 = -1e9, n1 = -1e9; for (const [x, n] of p) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (n < n0) n0 = n; if (n > n1) n1 = n; } return { pts: p, x0, n0, x1, n1 }; })
    .filter((w) => Math.abs((w.x0 + w.x1) / 2 - ax) < 500 && Math.abs((w.n0 + w.n1) / 2 - an) < 500);
  const roads = (data.roads || []).filter((r) => r.kind !== 'path' && r.pts.some(([x, n]) => Math.abs(x - ax) < 400 && Math.abs(n - an) < 400));
  const E = data.elev;
  const eAt = (x, n) => {
    if (!E) return 0;
    const fx = (x - E.minX) / E.step, fy = (n - E.minN) / E.step;
    const i = Math.max(0, Math.min(E.w - 2, Math.floor(fx))), j = Math.max(0, Math.min(E.h - 2, Math.floor(fy)));
    const a = fx - i, b = fy - j, v = E.vals, k = j * E.w + i;
    return ((v[k] * (1 - a) + v[k + 1] * a) * (1 - b) + (v[k + E.w] * (1 - a) + v[k + E.w + 1] * a) * b) * E.unit;
  };
  const hit = (list, x, n) => list.some((o) => x >= o.x0 && x <= o.x1 && n >= o.n0 && n <= o.n1 && pip(x, n, o.pts));
  const roadHit = (x, n) => roads.some((r) => {
    for (let i = 1; i < r.pts.length; i++) {
      const p = r.pts[i - 1], q = r.pts[i];
      if (Math.abs(x - p[0]) > 120 && Math.abs(x - q[0]) > 120) continue;
      const dx = q[0] - p[0], dn = q[1] - p[1], L2 = dx * dx + dn * dn || 1;
      const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (n - p[1]) * dn) / L2));
      if (Math.hypot(x - (p[0] + dx * t), n - (p[1] + dn * t)) < r.w / 2 + 2) return true;
    }
    return false;
  });
  let best = null;
  for (let r = 0; r <= 240; r += 12) {
    const steps = r === 0 ? 1 : Math.round((r * 2 * Math.PI) / 12);
    for (let s = 0; s < steps; s++) {
      const a = (s / steps) * Math.PI * 2, cx = ax + Math.cos(a) * r, cn = an + Math.sin(a) * r;
      let conflict = 0, hmin = 1e9, hmax = -1e9;
      for (let dx = -FOOT.hx; dx <= FOOT.hx; dx += 6) {
        for (let dn = -FOOT.hn; dn <= FOOT.hn; dn += 6) {
          const x = cx + dx, n = cn + dn;
          if (hit(blds, x, n)) conflict += 12;
          if (hit(waters, x, n)) conflict += 12;
          if (roadHit(x, n)) conflict += 1;
          const h = eAt(x, n);
          if (E && h < 1.5) conflict += 15;                 // meri tai aivan rantaviiva
          if (h < hmin) hmin = h; if (h > hmax) hmax = h;
        }
      }
      const score = conflict + (hmax - hmin) * 0.3 + r * 0.04;          // tontti tasoitetaan, joten loiva rinne kelpaa
      if (!best || score < best.score) best = { cx, cn, score };
    }
    if (best && best.score < 2 + r * 0.04) break;
  }
  return { cx: best.cx, cn: best.cn, hx: FOOT.hx, hn: FOOT.hn, tag: 'lc' };
}

// ---- Rakennus ----
function collector() {
  const list = [];
  const col = (g, color) => {
    const ng = g.index ? g.toNonIndexed() : g;
    if (ng.attributes.uv) ng.deleteAttribute('uv');
    const n = ng.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(color);
    for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
    ng.setAttribute('color', new THREE.BufferAttribute(a, 3));
    list.push(ng);
  };
  return { col, mesh() { const m = new THREE.Mesh(mergeGeometries(list, false), new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, emissive: new THREE.Color('#2c2823') })); m.castShadow = true; m.receiveShadow = true; return m; } };
}

export function buildLcTalli(scene, world, data, { makeLabel }) {
  const site = (data.reserve || []).find((r) => r.tag === 'lc');
  const O = { x: site.cx - FOOT.ox, n: site.cn - FOOT.on };      // paikallinen (0,0) maailmassa
  const wx = (lx) => O.x + lx, wn = (ln) => O.n + ln;
  const gy = world.heightAt(site.cx, site.cn);
  let C = collector();
  const solid = [];                                               // [x0,n0,x1,n1] maailmassa
  // laatikko paikallisilla ääriviivoilla ja korkeudella gy + y0..y1
  const R = (x0, n0, x1, n1, y0, y1, color, block = false) => {
    const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, n1 - n0);
    g.translate(wx((x0 + x1) / 2), gy + (y0 + y1) / 2, -wn((n0 + n1) / 2));
    C.col(g, color);
    if (block) solid.push([wx(x0), wn(n0), wx(x1), wn(n1)]);
  };
  const tri = (pts, color) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts.flatMap(([x, y, n]) => [wx(x), gy + y, -wn(n)]), 3));
    g.computeVertexNormals();
    C.col(g, color);
  };
  // harjakatto (harja x-suunnassa) + päätykolmiot
  const gable = (x0, n0, x1, n1, eave, ridge, roofC, wallC) => {
    const o = 0.7, nm = (n0 + n1) / 2, e = eave - 0.15;
    tri([[x0 - o, e, n0 - o], [x1 + o, e, n0 - o], [x1 + o, ridge, nm]], roofC); tri([[x0 - o, e, n0 - o], [x1 + o, ridge, nm], [x0 - o, ridge, nm]], roofC);
    tri([[x0 - o, e, n1 + o], [x1 + o, ridge, nm], [x1 + o, e, n1 + o]], roofC); tri([[x0 - o, e, n1 + o], [x0 - o, ridge, nm], [x1 + o, ridge, nm]], roofC);
    tri([[x0, eave, n0], [x0, eave, n1], [x0, ridge - 0.15, nm]], wallC);
    tri([[x1, eave, n0], [x1, ridge - 0.15, nm], [x1, eave, n1]], wallC);
  };
  const T = 0.5;                                                  // seinän paksuus
  // Katto omana kappaleenaan: se häipyy, kun pelaaja on sisällä
  const roofs = [];
  // Seinä omana kappaleenaan: se häipyy, kun se jäisi kameran ja ratsastajan väliin. axis = 'x' tai 'n', at = paikallinen paikka
  let sides = [];
  const fadeTo = (o, hide, dt) => {
    const to = hide ? 1 : 0;
    if (o.open === to) return;
    o.open = to ? Math.min(1, o.open + dt * 4) : Math.max(0, o.open - dt * 4);
    o.mesh.visible = o.open < 1; o.mesh.castShadow = o.open < 0.5;
    o.mesh.material.transparent = o.open > 0; o.mesh.material.opacity = 1 - o.open;
  };
  const side = (axis, at, build) => {
    const rest = C; C = collector(); build();
    const mesh = C.mesh(); C = rest;
    mesh.name = 'Seinä'; scene.add(mesh);
    sides.push({ mesh, axis, at: axis === 'x' ? wx(at) : wn(at), open: 0 });
  };
  const roof = (x0, n0, x1, n1, sign, build) => {
    const walls = C; C = collector(); build();
    const mesh = C.mesh(); C = walls;
    mesh.name = 'Katto'; scene.add(mesh);
    roofs.push({ mesh, sign, x0: wx(x0), n0: wn(n0), x1: wx(x1), n1: wn(n1), inside: false, open: 0, sides });
    sides = [];
  };
  // eye = kameran paikka maassa: katto on poissa myös silloin, kun se jäisi kameran ja hevosen väliin
  const updateRoofs = (dt, p, eye) => {
    for (const r of roofs) {
      const m = r.inside ? 0.8 : 0;                               // pieni pito, ettei katto välky oviaukossa
      r.inside = false;
      for (let k = 0; k <= 8 && !r.inside; k++) {
        const x = p.x + (eye.x - p.x) * k / 8, n = p.n + (eye.n - p.n) * k / 8;
        r.inside = x > r.x0 - m && x < r.x1 + m && n > r.n0 - m && n < r.n1 + m;
      }
      fadeTo(r, r.inside, dt);
      r.sign.visible = r.open < 0.5;
      for (const w of r.sides) {
        const a = p[w.axis] - w.at, b = eye[w.axis] - w.at;
        fadeTo(w, r.inside && a * (b + Math.sign(b - a) * 0.8) < 0, dt);
      }
    }
  };
  // seinä x-suunnassa aukolla [g0,g1] (ovi)
  const wallX = (x0, x1, n, h, color, g0, g1) => {
    if (g0 == null) { R(x0, n - T / 2, x1, n + T / 2, 0, h, color, true); return; }
    R(x0, n - T / 2, g0, n + T / 2, 0, h, color, true); R(g1, n - T / 2, x1, n + T / 2, 0, h, color, true);
  };

  // Pihan sora ja kentät
  R(-46, -6, 46, 8, 0, 0.07, '#b9b2a2');                          // piha
  world.addHoofZone?.(wx(-46), wn(-6), wx(46), wn(8), 'gravel');
  world.addHoofZone?.(wx(-40), wn(-34), wx(12), wn(-6), 'dirt');
  R(-40, -34, 12, -6, 0, 0.1, '#cdb98a');                         // ulkokenttä (hiekka)
  // ulkokentän aita: portti pohjoispuolella x -23..-15
  const fenceRail = (x0, n0, x1, n1) => { R(x0, n0, x1, n1, 0.5, 0.6, '#f4f4f4'); R(x0, n0, x1, n1, 1.0, 1.1, '#f4f4f4'); };
  const post = (x, n) => R(x - 0.12, n - 0.12, x + 0.12, n + 0.12, 0, 1.25, '#e9e4d8');
  const AX0 = -40, AX1 = 12, AN0 = -34, AN1 = -6, GX0 = -23, GX1 = -15;
  fenceRail(AX0, AN0 - 0.05, AX1, AN0 + 0.05); fenceRail(AX0 - 0.05, AN0, AX0 + 0.05, AN1); fenceRail(AX1 - 0.05, AN0, AX1 + 0.05, AN1);
  fenceRail(AX0, AN1 - 0.05, GX0, AN1 + 0.05); fenceRail(GX1, AN1 - 0.05, AX1, AN1 + 0.05);
  for (let x = AX0; x <= AX1; x += 4) { post(x, AN0); if (x <= GX0 || x >= GX1) post(x, AN1); }
  for (let n = AN0; n <= AN1; n += 4) { post(AX0, n); post(AX1, n); }
  solid.push([wx(AX0 - 0.3), wn(AN0 - 0.3), wx(AX1 + 0.3), wn(AN0 + 0.3)], [wx(AX0 - 0.3), wn(AN0), wx(AX0 + 0.3), wn(AN1)], [wx(AX1 - 0.3), wn(AN0), wx(AX1 + 0.3), wn(AN1)],
    [wx(AX0), wn(AN1 - 0.3), wx(GX0), wn(AN1 + 0.3)], [wx(GX1), wn(AN1 - 0.3), wx(AX1), wn(AN1 + 0.3)]);

  // ---- Iso talli: x -42..-10, n 8..22 ----
  const SX0 = -42, SX1 = -10, SN0 = 8, SN1 = 22, SH = 3.5;
  const barn = '#8c2f25', trim = '#f1ece0', DX0 = -30, DX1 = -22;
  R(SX0, SN0, SX1, SN1, 0, 0.1, '#9a8f7e');                       // lattia
  side('n', SN1, () => wallX(SX0, SX1, SN1, SH, barn));           // takaseinä
  side('x', SX0, () => R(SX0 - T / 2, SN0, SX0 + T / 2, SN1, 0, SH, barn, true));   // päätyseinät
  side('x', SX1, () => R(SX1 - T / 2, SN0, SX1 + T / 2, SN1, 0, SH, barn, true));
  side('n', SN0, () => {                                          // etuseinä + iso ovi
    wallX(SX0, SX1, SN0, SH, barn, DX0, DX1);
    R(DX0 - 0.25, SN0 - 0.35, DX0 + 0.25, SN0 + 0.35, 0, SH, trim); R(DX1 - 0.25, SN0 - 0.35, DX1 + 0.25, SN0 + 0.35, 0, SH, trim);  // oven pielet
  });
  // pilttuut takaseinää vasten: n 16.5..22 (6 kpl)
  const stallN0 = 16.5, nStall = BOTS.length, sw = (SX1 - SX0 - 4) / nStall, stallX0 = SX0 + 2;
  R(stallX0, stallN0, stallX0 + sw * nStall, SN1, 0.1, 0.22, '#d9c27a');   // olkipeite
  for (let i = 0; i <= nStall; i++) R(stallX0 + i * sw - 0.08, stallN0, stallX0 + i * sw + 0.08, SN1, 0, 1.9, '#b98a55');   // väliseinät
  for (let i = 0; i < nStall; i++) {                              // pilttuun etulauta, keskellä aukko
    const a = stallX0 + i * sw, b = a + sw;
    R(a, stallN0 - 0.05, a + sw * 0.32, stallN0 + 0.05, 0, 1.3, '#a9783f'); R(b - sw * 0.32, stallN0 - 0.05, b, stallN0 + 0.05, 0, 1.3, '#a9783f');
    R(a, stallN0 - 0.05, b, stallN0 + 0.05, 1.3, 1.45, '#8d6232');
  }
  solid.push([wx(stallX0 - 0.2), wn(stallN0), wx(stallX0 + sw * nStall + 0.2), wn(SN1)]);    // pilttuut: hevoset, ei kulkua
  R(SX0 + 0.3, 9.0, SX0 + 2.0, 10.6, 0, 1.0, '#c9a45a');         // heinäpaali
  R(SX1 - 2.2, 9.0, SX1 - 0.3, 10.6, 0, 1.0, '#c9a45a');
  R(SX1 - 2.0, 11.4, SX1 - 0.3, 12.6, 0, 0.9, '#6b4a2d');         // satulateline
  // kyltti
  const sign = makeLabel('LC - Talli'); sign.scale.set(9, 1.95, 1); sign.position.set(wx((DX0 + DX1) / 2), gy + SH + 3.4, -wn(SN0 - 0.8)); scene.add(sign);
  roof(SX0, SN0, SX1, SN1, sign, () => {
    gable(SX0, SN0, SX1, SN1, SH, 6.0, '#39424c', barn);
    R(DX0, SN0 - T / 2, DX1, SN0 + T / 2, SH - 1.1, SH, barn);     // oven yläpalkki
    R(SX0, SN0, SX1, SN1, SH - 0.1, SH + 0.05, '#c9ab7c');        // sisäkatto
  });

  // ---- Sisäkenttä (halli): x -4..40, n 2..24 ----
  const HX0 = -4, HX1 = 40, HN0 = 2, HN1 = 24, HH = 5.2, hall = '#d8d2c4', HG0 = 14, HG1 = 22;
  world.addHoofZone?.(wx(HX0), wn(HN0), wx(HX1), wn(HN1), 'dirt');
  R(HX0, HN0, HX1, HN1, 0, 0.1, '#c2ad7d');                       // hiekkakenttä
  side('n', HN0, () => wallX(HX0, HX1, HN0, HH, hall, HG0, HG1)); side('n', HN1, () => wallX(HX0, HX1, HN1, HH, hall));
  side('x', HX0, () => R(HX0 - T / 2, HN0, HX0 + T / 2, HN1, 0, HH, hall, true)); side('x', HX1, () => R(HX1 - T / 2, HN0, HX1 + T / 2, HN1, 0, HH, hall, true));
  R(HX0, HN0 + 0.3, HG0, HN0 + 0.5, 0, 1.2, '#8d6232'); R(HG1, HN0 + 0.3, HX1, HN0 + 0.5, 0, 1.2, '#8d6232'); R(HX0, HN1 - 0.5, HX1, HN1 - 0.3, 0, 1.2, '#8d6232');  // reunalaudat
  const sign2 = makeLabel('Sisäkenttä'); sign2.scale.set(7, 1.5, 1); sign2.position.set(wx((HG0 + HG1) / 2), gy + HH + 1.3, -wn(HN0 - 0.6)); scene.add(sign2);
  roof(HX0, HN0, HX1, HN1, sign2, () => {
    gable(HX0, HN0, HX1, HN1, HH, 8.2, '#5c636b', hall);
    R(HG0, HN0 - T / 2, HG1, HN0 + T / 2, HH - 1.1, HH, hall);     // oven yläpalkki
    R(HX0, HN0, HX1, HN1, HH - 0.1, HH + 0.05, '#d9cdb4');        // sisäkatto
  });
  const sign3 = makeLabel('Ulkokenttä'); sign3.scale.set(7, 1.5, 1); sign3.position.set(wx((GX0 + GX1) / 2), gy + 2.6, -wn(AN1 + 0.4)); scene.add(sign3);

  scene.add(C.mesh());
  world.addBlockers(solid);

  // ---- Harjoitusradat (esteet kentillä) ----
  const wpos = (lx, ln) => ({ x: wx(lx), n: wn(ln) });
  const fence = (lx, ln, ang, h) => ({ ...wpos(lx, ln), ang, h, w: 4 });
  const courseDefs = [
    { id: 'lc-ulko', name: 'LC - Talli: ulkokenttä', emoji: '🏇', color: '#e8504a', center: wpos(-14, -20), start: { ...wpos(-30, -8), h: 0 },
      fixed: [fence(-30, -14, 0, 0.7), fence(-30, -25, 0, 0.8), fence(-12, -30, Math.PI / 2, 0.9), fence(2, -20, 0, 0.8)] },
    { id: 'lc-sisa', name: 'LC - Talli: sisäkenttä', emoji: '🏇', color: '#4a8de8', center: wpos(18, 13), start: { ...wpos(18, 5), h: Math.PI },
      fixed: [fence(18, 9, 0, 0.7), fence(32, 14, Math.PI / 2, 0.8), fence(14, 19, Math.PI / 2, 0.8)] },
  ];

  // ---- Botit: pilttuissa tai kentillä ratsastamassa ----
  const stallPos = (i) => ({ lx: stallX0 + sw * (i + 0.5), ln: 19.6 });
  const bots = BOTS.map((b, i) => ({ ...b, i, stall: null, away: false, rider: null }));
  const laps = { outdoor: { cx: -14, cn: -20, r: 7.5 }, indoor: { cx: 4, cn: 13, r: 5 } };
  const outCount = { outdoor: 0, indoor: 0 };
  for (const b of bots) {
    const sp = stallPos(b.i);
    if (b.where === 'stall') {
      const h = botHorse(b, false); h.group.position.set(wx(sp.lx), gy + 0.2, -wn(sp.ln)); h.group.rotation.y = 0; h.animate(0, 0.016); scene.add(h.group);
      b.stall = h;
    } else {
      // pilttuun hevonen on ulkona: pilttuu tyhjä, ratsastaja kentällä
      const lap = laps[b.where], k = outCount[b.where]++;
      const h = botHorse(b, true); scene.add(h.group);
      const lab = makeLabel(b.name); lab.scale.set(4.6, 1.0, 1); scene.add(lab);
      b.rider = { horse: h, label: lab, lap, a: k * Math.PI, dir: k % 2 ? -1 : 1, v: b.where === 'indoor' ? 3.2 : 4.4 };
      b.away = true;
    }
  }
  // Pilttuun hevonen piiloon kun botti on kioskilla (kaverit)
  const setAway = (name, away) => { const b = bots.find((x) => x.name === name); if (b && b.stall) b.stall.group.visible = !away; };

  const doorYard = wpos((DX0 + DX1) / 2, 2.5);
  return {
    bots, courseDefs, setAway, site,
    yard: doorYard,
    update(dt, player, eye = player) {
      updateRoofs(dt, player, eye);
      if (Math.hypot(player.x - site.cx, player.n - site.cn) > 260) return;
      for (const b of bots) {
        if (b.stall?.group.visible) b.stall.animate(0,dt);
        const r = b.rider; if (!r) continue;
        const L = r.lap, w = (r.v / L.r) * r.dir;
        r.a += w * dt;
        const lx = L.cx + Math.cos(r.a) * L.r, ln = L.cn + Math.sin(r.a) * L.r;
        const dx = -Math.sin(r.a) * r.dir, dn = Math.cos(r.a) * r.dir;
        const x = wx(lx), n = wn(ln);
        r.horse.group.position.set(x, gy + 0.1, -n);
        r.horse.group.rotation.y = Math.atan2(dx, -dn);
        r.horse.animate(r.v, dt);
        r.label.position.set(x, gy + 5, -n);
      }
    },
  };
}

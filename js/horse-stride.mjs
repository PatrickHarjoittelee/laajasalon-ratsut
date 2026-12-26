// Hevosen askel tahdissa matkaan. Maassa oleva kavio kulkee mallin suhteen taaksepäin täsmälleen
// samaa vauhtia kuin hevonen etenee, joten se pysyy maailmassa paikallaan. Vauhdin kasvaessa askel
// pitenee ja maakosketus lyhenee, kuten oikealla hevosella; pelkkä leikkeen nopeutus ei siihen riitä.
// Yksiköt ovat mallin omia (ennen rodun kokoa). Vaiheet ja jalan nosto luetaan leikkeistä.
const LEGS = ['F-1', 'F1', 'H-1', 'H1'];
// tahti: askelsarjaa sekunnissa vauhdilla at; reach: pisin matka, jonka kavio on maassa; duty: suurin maakosketuksen osuus
const GAITS = {
  Kaynti: { tempo: 1.75, at: 3, reach: .78, duty: .62 },
  Ravi: { tempo: 1.6, at: 6.7, reach: .8, duty: .45 },
  Laukka: { tempo: 1.75, at: 11, reach: .9, duty: .42 },
  Kiitolaukka: { tempo: 2.2, at: 16, reach: .96, duty: .36 },
};
const wrap = (x) => x - Math.floor(x);
const SOFT = .97, SHIFT = .09, STEPS = 24;

export const isStride = (clip) => clip in GAITS;

// speed: vauhti mallin yksiköissä, size: rodun koko (pienempi hevonen astuu tiheämmin)
export function strideAt(clip, speed, size = 1) {
  const g = GAITS[clip], v = Math.max(.05, Math.abs(speed));
  const tempo = g.tempo * Math.sqrt(v / g.at / size), duty = Math.min(g.duty, g.reach * tempo / v);
  return { tempo, duty, reach: duty * v / tempo };
}

// Leikkeen kavioradat: maakosketuksen keskikohta sekä heilahduksen muoto päästä päähän
export function strideTable(bones, clips) {
  const at = Object.fromEntries(bones.map((b, i) => [b[0], i])), width = bones.length * 7, table = {};
  for (const name of Object.keys(GAITS)) {
    const { frames } = clips[name], n = frames.length / width - 1;
    const value = (bone, channel, time) => { const f = wrap(time) * n, i = Math.floor(f), o = bone * 7 + channel, a = frames[i * width + o]; return (a + (frames[(i + 1) * width + o] - a) * (f - i)) * 1e-4; };
    table[name] = LEGS.map((id) => {
      const chain = [at.Body, at[id + '0'], at[id + '1'], at[id + '2']];
      const hoof = (time) => {
        let y = 0, z = 0, pitch = 0;
        chain.forEach((bone, k) => {
          const [, , , by, bz] = bones[bone], parent = k ? bones[chain[k - 1]] : null;
          const dy = by - (parent ? parent[3] : 0) + value(bone, 4, time), dz = bz - (parent ? parent[4] : 0) + value(bone, 5, time);
          y += dy * Math.cos(pitch) - dz * Math.sin(pitch); z += dy * Math.sin(pitch) + dz * Math.cos(pitch);
          pitch += value(bone, 0, time);
        });
        return { y, z, pitch };
      };
      const path = Array.from({ length: 240 }, (_, i) => hoof(i / 240)), low = Math.min(...path.map((p) => p.y));
      const down = path.map((p, i) => p.y < low + .012 && path[(i + 1) % 240].z < p.z);
      let best = 0, from = 0;
      for (let i = 0; i < 240; i++) { let k = 0; while (k < 240 && down[(i + k) % 240]) k++; if (k > best) { best = k; from = i; } }
      const a = hoof(from / 240), b = hoof((from + best) / 240), swing = [];
      for (let i = 0; i <= STEPS; i++) {
        const u = i / STEPS, p = hoof((from + best + u * (240 - best)) / 240), line = (x, y) => x + (y - x) * u;
        swing.push([(p.z - line(b.z, a.z)) / (a.z - b.z) + u - .5, p.y - line(b.y, a.y), p.pitch - line(b.pitch, a.pitch)]);
      }
      return { middle: wrap((from + best / 2) / 240), z: (a.z + b.z) / 2, y: bones[at[id + '2']][3], swing };
    });
  }
  return table;
}

// Kavion paikka askeleen vaiheessa: [z, y, kallistus]
export function hoofAt(leg, phase, stride, out = []) {
  const local = wrap(phase - leg.middle + stride.duty / 2);
  if (local < stride.duty) { out[0] = leg.z + stride.reach * (.5 - local / stride.duty); out[1] = leg.y; out[2] = 0; return out; }
  const f = (local - stride.duty) / (1 - stride.duty) * STEPS, i = Math.min(STEPS - 1, Math.floor(f)), t = f - i, a = leg.swing[i], b = leg.swing[i + 1];
  out[0] = leg.z + stride.reach * (a[0] + (b[0] - a[0]) * t); out[1] = leg.y + a[1] + (b[1] - a[1]) * t; out[2] = a[2] + (b[2] - a[2]) * t;
  return out;
}

// Osuiko askeleen maakosketus tälle ruudulle, vaikka ruutu olisi hyppinyt sen yli
export const crossed = (leg, before, after) => { const step = after - before; return step > 0 && wrap(leg.middle - before) <= step; };

// Kuinka paljon runko laskeutuu, jotta jalka ylettyy pitkän askeleen päihin
export const strideDrop = (reach) => Math.min(.07, Math.max(0, Math.hypot(.935, reach / 2 - SHIFT) - .965));

// Kaksi luuta lonkasta kavioon. Etupolvi taipuu eteen, kintereen kulma taakse (knee = 1 tai −1).
export function legAngles(y, z, upper, lower, knee) {
  const shift = Math.max(-SHIFT, Math.min(SHIFT, z * .25)), dz = z - shift, far = Math.hypot(y, dz), full = upper + lower, soft = full * SOFT;
  const d = far <= soft ? far : soft + (full - soft) * (1 - Math.exp((soft - far) / (full - soft)));
  const bend = knee * Math.acos(Math.max(-1, Math.min(1, (d * d - upper * upper - lower * lower) / (2 * upper * lower))));
  return { hip: Math.atan2(-dz, -y) - Math.atan2(lower * Math.sin(bend), upper + lower * Math.cos(bend)), bend, shift, stretch: far / d };
}

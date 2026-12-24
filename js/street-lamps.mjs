// OSM:n valaisin on piste, joten päätellään lähimmän kadun reunaa kohti oleva suunta.
// Kävelyteiden omat, pienet pallovalaisimet pidetään ennallaan.
export function lampRoadIndex(roads, cell = 24) {
  const grid = new Map(), k = (x, n) => x + ':' + n;
  for (const r of roads) for (let i = 1; i < r.pts.length; i++) {
    const a = r.pts[i - 1], b = r.pts[i], dx = b[0] - a[0], dn = b[1] - a[1], l2 = dx*dx + dn*dn;
    if (l2 < 0.01) continue;
    const s = { a, dx, dn, l2, kind: r.kind, w: r.w || 4.5 };
    const pad = 12;
    for (let x = Math.floor((Math.min(a[0], b[0])-pad)/cell); x <= Math.floor((Math.max(a[0], b[0])+pad)/cell); x++)
      for (let n = Math.floor((Math.min(a[1], b[1])-pad)/cell); n <= Math.floor((Math.max(a[1], b[1])+pad)/cell); n++) {
        const id = k(x,n); if (!grid.has(id)) grid.set(id, []); grid.get(id).push(s);
      }
  }
  return (x,n) => {
    let drive = null, path = Infinity;
    for (const s of grid.get(k(Math.floor(x/cell), Math.floor(n/cell))) || []) {
      const t = Math.max(0, Math.min(1, ((x-s.a[0])*s.dx+(n-s.a[1])*s.dn)/s.l2));
      const vx = s.a[0]+s.dx*t-x, vn = s.a[1]+s.dn*t-n, d = Math.hypot(vx,vn);
      if (s.kind === 'path') { path = Math.min(path, d); continue; }
      if (!['main','road','minor'].includes(s.kind) || d > s.w/2+5) continue;
      const score = Math.abs(d-s.w/2);
      if (!drive || score < drive.score) drive = { s, d, vx, vn, score };
    }
    // Jos tolppa on lähellä selkeästi erillistä kävelytietä, säilytetään sen nykyinen malli.
    if (!drive || (path < 2 && drive.d > drive.s.w/2+1.6)) return null;
    const {s,d,vx,vn} = drive;
    return { kind: s.kind, dx: d > 0.1 ? vx/d : -s.dn/Math.sqrt(s.l2), dn: d > 0.1 ? vn/d : s.dx/Math.sqrt(s.l2) };
  };
}

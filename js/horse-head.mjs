// Sagittal profile along +z. Cross sections give half-width, top, and jaw
// height in breed-relative units. The last dip is the lower lip, not a beak.
const PROFILE = [
  [-.48, 0,    .12,  .12],
  [-.42, .27,  .37, -.19],
  [-.31, .45,  .51, -.51],
  [-.20, .52,  .48, -.60],
  [-.08, .46,  .41, -.50],
  [ .06, .38,  .32, -.38],
  [ .23, .31,  .22, -.30],
  [ .39, .30,  .13, -.33],
  [ .49, .29,  .07, -.421],
  [ .55, .25,  .02, -.38],
  [ .60, .18, -.03, -.29],
  [ .64, 0,   -.14, -.14],
];
export const HEAD_MIN_Z = PROFILE[0][0];
export const HEAD_MAX_Z = PROFILE.at(-1)[0];

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const slope = (a, b, k) => (b[k] - a[k]) / (b[0] - a[0]);
function tangent(i, k) {
  if (i === 0 || i === PROFILE.length - 1) return 0;
  const a = slope(PROFILE[i-1], PROFILE[i], k), b = slope(PROFILE[i], PROFILE[i+1], k);
  return a * b <= 0 ? 0 : 2 * a * b / (a + b);
}
export function headSection(z) {
  const zz = clamp(z, HEAD_MIN_Z, HEAD_MAX_Z);
  const i = PROFILE.findIndex((r, j) => j && r[0] >= zz) - 1;
  const a = PROFILE[i], b = PROFILE[i+1], step = b[0] - a[0];
  const t = (zz - a[0]) / step, t2 = t*t, t3 = t2*t;
  return [1, 2, 3].map(k =>
    (2*t3 - 3*t2 + 1) * a[k] + (t3 - 2*t2 + t) * step * tangent(i, k)
    + (-2*t3 + 3*t2) * b[k] + (t3 - t2) * step * tangent(i+1, k));
}

export function headPoint(breed, z, angle) {
  const [width, top, bottom] = headSection(z);
  const c = Math.cos(angle), s = Math.sin(angle);
  // A rounded masseter on the lower rear flank, disappearing into the jaw.
  const cheekZ = smooth(-.43, -.25, z) * (1 - smooth(-.14, .035, z));
  const cheekY = smooth(-.99, -.64, c) * (1 - smooth(-.37, .31, c));
  const cheek = .14 * cheekZ * cheekY;
  const dish = (breed.hA > .5 ? 1 : .25) * smooth(-.04, .20, z) * (1 - smooth(.2, .42, z));
  return [
    breed.hw * (width + cheek) * s,
    breed.hh * ((top + bottom + (top - bottom) * c) / 2 - .055 * dish * Math.max(0, c) ** 2),
    z * breed.hl,
  ];
}

export function faceMarkWeight(mark, z, angle) {
  const side = Math.abs(Math.sin(angle)), c = Math.cos(angle);
  const top = smooth(.15, .55, c);
  if (mark === 1) return top * (1 - smooth(.72, 1.0, Math.abs(z + .18) / .16 + side / .58));
  if (mark === 2) {
    const stripe = .16 + .045 * Math.cos(z * 12);
    return top * smooth(-.31, -.23, z) * (1 - smooth(.44, .54, z)) * (1 - smooth(stripe - .07, stripe + .09, side));
  }
  if (mark === 3) {
    const stripe = .48 + .09 * Math.sin(z * 8);
    const blaze = top * smooth(-.38, -.28, z) * (1 - smooth(stripe - .07, stripe + .07, side));
    return Math.max(blaze, smooth(.42, .59, z) * smooth(-.70, .12, c));
  }
  return 0;
}

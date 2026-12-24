// Soft, shared anatomical shading fields. Coordinates are normalized by the
// breed's dimensions; intersecting coat pieces sample the same field.
const bump = (a,b,w,h) => Math.exp(-((a/w)**2 + (b/h)**2));
const bound = x => Math.max(.74, Math.min(1.16, x));
export function barrelShade(x,y,z) {
  const side = Math.min(1, Math.abs(x) * 1.3);
  const shoulder = bump(z-.48, y-.12, .32,.75);
  const shoulderGroove = bump(z-(.31+.23*y), y+.04, .16,.57);
  const haunch = bump(z+.61, y-.22, .39,.58);
  const flank = bump(z+.26 + .18*y,y+.20,.23,.46);
  const girth = bump(z-.26,y+.69,.21,.44);
  return bound(.96 + .08*y + side * (.14*shoulder + .14*haunch - .15*shoulderGroove - .18*flank - .08*girth));
}
export function neckShade(x,y,z) {
  const t = Math.max(0,Math.min(1,y));
  const side = Math.min(1, Math.abs(x)*1.5);
  return bound(.97 + .04*t + side*(.13*bump(z+.04,t-.51,.55,.49)-.17*bump(z-.39,t-.29,.26,.42)-.06*bump(z+.71,t-.65,.24,.31)));
}
export function legShade(x,y,z,rear) {
  const side = Math.min(1, Math.abs(x));
  const t = Math.max(0,Math.min(1,y));
  const muscle = bump(z+(rear?.26:-.12),t-.64,.63,.40);
  const groove = bump(z-(rear?.39:-.38),t-.39,.36,.33);
  return bound(.96 + .06*t + side*(.13*muscle-.15*groove));
}

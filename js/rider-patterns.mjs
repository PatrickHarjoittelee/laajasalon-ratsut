// Vertex-colour patterns on the same garment surfaces, in wrapped UV coordinates.
// No separate overlays: clothes follow the animated limbs without clipping.
export function garmentAccent(pattern, u, v) {
  const phase = n => ((n % 1) + 1) % 1;
  switch (pattern) {
    case 'stripes': return phase(v * 5) < .37 ? .95 : 0;
    case 'checks': return ((Math.floor(u * 8) + Math.floor(v * 6)) & 1) ? .78 : 0;
    case 'diamonds': return Math.abs(phase(u * 5 + v * 3) - .5) + Math.abs(phase(u * 5 - v * 3) - .5) < .45 ? .83 : 0;
    case 'sport': return Math.abs(phase(u * 2) - .5) < .1 || Math.abs(v - .68) < .055 ? .95 : 0;
    case 'dots': return Math.hypot(phase(u * 8) - .5, phase(v * 6) - .5) < .31 ? .88 : 0;
    case 'panels': return Math.abs(phase(u * 2) - .5) < .20 ? .62 : 0;
    default: return 0;
  }
}

// Sagittal-plane animation (+z forward; positive X rotation angles point a
// hanging segment back). A hind leg has a forward stifle and a rearward hock;
// a foreleg folds at the carpus in the opposite direction to the hock.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const tau = Math.PI * 2;
const GROUND = {
  // Contact fractions, stride and clearance in units of the leg's rest reach.
  walk:   { duty: .73, stride: .22, lift: .105, phase: [.25, .75, 0, .50] },
  trot:   { duty: .52, stride: .28, lift: .18,  phase: [0, .50, .50, 0] },
  canter: { duty: .48, stride: .33, lift: .22,  phase: [.66, .33, 0, .66] },
  gallop: { duty: .40, stride: .37, lift: .26,  phase: [.56, .42, 0, .85] },
};
export const FRONT_LENGTHS = Object.freeze([.523, .501]);
export const HIND_LENGTHS = Object.freeze([.37, .38, .413]);
export const HOOF_CLEARANCE = .145;

function step(gait, phase, i, reverse) {
  const { duty, stride, lift, phase: offsets } = GROUND[gait];
  const t = ((phase / tau + offsets[i]) % 1 + 1) % 1;
  if (t <= duty) return [stride * (1 - 2 * t / duty) * (reverse ? -1 : 1), 0];
  const f = (t - duty) / (1 - duty);
  // Match the stance endpoints and lift smoothly into the swing.
  return [-stride * Math.cos(Math.PI * f) * (reverse ? -1 : 1), lift * Math.sin(Math.PI * f) ** 2];
}

export function groundFoot(phase, i, weights, strideMix, reverse) {
  let z = 0, lift = 0;
  for (const gait of Object.keys(GROUND)) {
    const [dz, dl] = step(gait, phase, i, reverse);
    z += weights[gait] * dz;
    lift += weights[gait] * dl;
  }
  return { z: z * strideMix, lift: lift * strideMix };
}

// The two solutions to a two-link chain are mirror images. The chosen bending
// sign is fixed so the carpus and the hock cannot flip through to the wrong side.
function solvePair(d, z, a, b, bend) {
  const len = clamp(Math.hypot(d, z), Math.abs(a - b) + .002, a + b - .002);
  const aim = Math.atan2(-z, d);
  const spread = Math.acos(clamp((a*a + len*len - b*b) / (2*a*len), -1, 1));
  const joint = Math.acos(clamp((len*len - a*a - b*b) / (2*a*b), -1, 1)) * bend;
  return [aim - bend * spread, joint];
}

export function legPose(front, foot, airMix = 0, vy = 0, groundOffset = 0) {
  const air = clamp(airMix, 0, 1);
  // Early ascent: forelegs tuck, hind feet trail off the push. In the air the
  // hind legs collect; approaching landing the front feet reach out again.
  const push = clamp((vy - .6) / 5.4, 0, 1);
  const landing = clamp((-vy - 1.0) / 4.7, 0, 1);
  const tuck = 1 - push;
  const airZ = front ? mix(.25, .47, landing) : mix(-.34, .13, tuck) + .13 * landing;
  const airLift = front ? mix(.66, .10, landing) : .08 + .36 * tuck - .21 * landing;
  const z = mix(front ? foot.z * .70 : foot.z - .045, airZ, air);
  const lift = mix(foot.lift, airLift, air);
  const d = 1 - lift + groundOffset * (1 - air);
  const toe = mix(foot.lift * .65, front ? mix(.95, .18, landing) : .18 + .4 * tuck, air);
  if (front) {
    const [upper, knee] = solvePair(d, z, ...FRONT_LENGTHS, 1);
    return { upper, knee, hock: 0, hoof: toe - upper - knee };
  }
  const [a, b, c] = HIND_LENGTHS;
  const thigh = mix(-.40 - .68 * foot.z - .50 * foot.lift, mix(-.24, -.82, tuck), air);
  const [gaskin, hock] = solvePair(d - a * Math.cos(thigh), z + a * Math.sin(thigh), b, c, -1);
  return { upper: thigh, knee: gaskin - thigh, hock, hoof: toe - gaskin - hock };
}

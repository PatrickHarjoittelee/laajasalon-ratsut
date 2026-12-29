import { gaitAt, traitsOf } from './breed-traits.mjs';
// Energy is a 0–100 meter, not a permission to ride. Stand still or walk
// at up to 3 m/s to recover 10 percentage points per simulated minute.
export const WALK_SPEED = 3;
export const REST_PER_SECOND = 10 / 60;
const clamp = v => Math.max(0, Math.min(100, v));
// Percentage points per kilometre at the middle consumption grade (3).
const PER_KM = { walk: 5.3, trot: 5.3, canter: 14.7, gallop: 15.3 };

export function energyAfterMovement(energy,dt,speed,{racing=false,swimming=false,airborne=false,thrift=1,traits=traitsOf(7)}={}) {
  const sp=Math.abs(speed);
  if(sp<=WALK_SPEED && !swimming && !airborne) return clamp(energy+dt*REST_PER_SECOND);
  const wear=Math.max(.015,sp/1000*PER_KM[swimming?'trot':gaitAt(sp,traits)])*traits.use/3;
  const next=energy-dt*wear*(racing?.4:1)*thrift;
  // Preserve the race's reduced drain and old 8-point reserve, without
  // limiting ordinary riding at zero energy or slowing down recovery.
  return clamp(racing?Math.max(Math.min(energy,8),next):next);
}

// Energy is a 0–100 meter, not a permission to ride. Stand still or walk
// at up to 3 m/s to recover 10 percentage points per simulated minute.
export const WALK_SPEED = 3;
export const REST_PER_SECOND = 10 / 60;
const clamp = v => Math.max(0, Math.min(100, v));

export function energyAfterMovement(energy,dt,speed,{racing=false,swimming=false,airborne=false}={}) {
  const sp=Math.abs(speed);
  if(sp<=WALK_SPEED && !swimming && !airborne) return clamp(energy+dt*REST_PER_SECOND);
  const wear=(sp>15?1.1:sp>9.5?.55:.12)/3;
  const next=energy-dt*wear*(racing?.4:1);
  // Preserve the race's reduced drain and old 8-point reserve, without
  // limiting ordinary riding at zero energy or slowing down recovery.
  return clamp(racing?Math.max(Math.min(energy,8),next):next);
}

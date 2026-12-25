// Short, non-graphic cartoon topple, a beat on the ground, then get up.
// Keep the route clock paused throughout so the bot never slides while down.
const FALL=.38, DOWN=.82, GET_UP=.72, TOTAL=FALL+DOWN+GET_UP;
const smooth=t=>t*t*(3-2*t);
export function attachFall(actor) {
  actor.fall=null;
  actor.knockDown=function(h) {
    if(this.fall || !this.group.visible)return;
    const g=this.group,yaw=g.rotation.y;
    const side=(h.x-g.position.x)*Math.cos(yaw)-(-h.n-g.position.z)*Math.sin(yaw);
    // Tilt away from the contact. At the exact centre use approach direction.
    const sign=Math.abs(side)>.05?Math.sign(side):-Math.sign(Math.sin(h.h-yaw)||1);
    this.fall={age:0,sign};
  };
  return actor;
}

export function clearFall(actor) {
  actor.fall=null;
  actor.group.rotation.z=0;
}

// Returns an upright, settled pose when the reaction has finished. The actor
// stays at its last supported route point and resumes walking on the next tick.
export function fallPose(actor,dt) {
  const fall=actor.fall;
  if(!fall)return {roll:0,lift:0};
  fall.age+=Math.max(0,Math.min(.1,dt));
  if(fall.age>=TOTAL) {clearFall(actor);return {roll:0,lift:0};}
  const blend=fall.age<FALL?smooth(fall.age/FALL):fall.age<FALL+DOWN?1:1-smooth((fall.age-FALL-DOWN)/GET_UP);
  const roll=fall.sign*blend*1.48;
  return {roll,lift:Math.abs(Math.sin(roll))*(actor.kind==='bike'?.28:.20)};
}

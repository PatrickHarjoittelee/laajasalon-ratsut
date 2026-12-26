// Vehicle-local half width, half length and height, in metres.
const bounds = {
  tram:[1.25,3.35,3.0], bus:[1.23,5.25,3.12], car:[.89,2.1,1.53],
  bike:[.28,.87,1.77], pedestrian:[.24,.21,1.75],
};

// Three overlapping circles along the horse, transformed to each vehicle's
// axes. Use actual track/road elevation to separate bridges from roads below.
export function overlaps(h,group,kind,margin=0) {
  const [w,l,defaultHeight]=bounds[kind], p=group.position, yaw=group.rotation.y;
  const height=kind==='car'?carRoofHeight(group):defaultHeight;
  const dx=h.x-p.x, dz=-h.n-p.z;
  if (Math.abs(dx)>8 || Math.abs(dz)>8 || h.ground+h.y+1.9*h.scale<p.y ||
      h.ground+h.y>p.y+height+(kind==='car' ? .08 : 0)) return false;
  const c=Math.cos(yaw), s=Math.sin(yaw);
  const x=dx*c-dz*s, z=dx*s+dz*c;
  const side=Math.sin(h.h-yaw), along=Math.cos(h.h-yaw);
  const radius=.38*h.scale+margin;
  for (const k of [-.57,0,.62]) {
    const a=Math.max(0,Math.abs(x+k*h.scale*side)-w);
    const b=Math.max(0,Math.abs(z+k*h.scale*along)-l);
    if (a*a+b*b<=radius*radius) return true;
  }
  return false;
}

// A horse's full walk is 3 m/s; even ordinary human running / slow leading
// should be forgiven. Check speed in metres/sec, not the selected gait.
export const HARD_IMPACT_SPEED = 5;
// Use the movement the collision system actually accepted. Capping by the
// current velocity also excludes teleports, roof transport and repositioning.
export function impactSpeed(h, x, n, dt) {
  if (!(dt>0) || !Number.isFinite(h.v)) return 0;
  const moved=Math.hypot(h.x-x,h.n-n);
  if(!Number.isFinite(moved)||moved>Math.abs(h.v)*dt+.25)return 0;
  return Math.min(Math.abs(h.v),moved/dt);
}

// At gallop a thin actor can pass between adjacent frame positions. Check
// the accepted short movement too, without changing vehicle roof/crash rules.
function struck(h,a) {
  if(overlaps(h,a.group,a.kind))return true;
  const d=Math.hypot(h.x-h.prevX,h.n-h.prevN);
  if(!(d>0&&d<=Math.abs(h.speed??0)*.05+.25))return false;
  const steps=Math.ceil(d/.22);
  for(let i=0;i<steps;i++) {
    const t=i/steps;
    if(overlaps({...h,x:h.prevX+(h.x-h.prevX)*t,n:h.prevN+(h.n-h.prevN)*t},a.group,a.kind))return true;
  }
  return false;
}

export function createContacts() {
  let touching=new Map(),vehiclesTouching=new Set();
  return function detect(h,traffic,trams,dogWalkers) {
    const now=new Map(), vehiclesNow=new Set(), fines=[];
    let crash=null, roof=null, impact=null;
    // Latch each vehicle until separation (with a small hysteresis margin).
    // The old mandatory care lock prevented repeated damage; without that lock
    // an overlap must not drain the meter every animation frame.
    const markVehicle=(vehicle,label,hit)=>{
      vehiclesNow.add(vehicle);
      if(!hit)return;
      if(!crash || label==='Raitiovaunu' || crash==='Auto' && label==='Bussi')crash=label;
      if(!vehiclesTouching.has(vehicle) &&
          (!impact || label==='Raitiovaunu' || impact==='Auto' && label==='Bussi'))impact=label;
    };
    for(const tram of trams?.vehicles || []) {
      if(!tram.root.visible)continue;
      const hit=tram.parts.some(part=>overlaps(h,part,'tram'));
      if(hit || vehiclesTouching.has(tram) && tram.parts.some(part=>overlaps(h,part,'tram',.18)))
        markVehicle(tram,'Raitiovaunu',hit);
    }
    for(const actors of [traffic?.actors, dogWalkers?.actors]) for(const a of actors || []) {
      const {kind,group}=a;
      const previous=touching.get(a);
      if(!group.visible || a.material.opacity<.45) continue;
      const vulnerable=kind==='pedestrian'||kind==='bike';
      const hard=vulnerable&&Math.abs(h.speed??0)>=HARD_IMPACT_SPEED&&struck(h,a);
      if(!hard&&!overlaps(h,group,kind,touching.has(a)||vehiclesTouching.has(a) ? .18 : 0))continue;
      if(kind==='bus') markVehicle(a,'Bussi',overlaps(h,group,kind));
      else if(kind==='car') {
        const hit=overlaps(h,group,kind);
        if(h.y<=.03 && h.vy<=0) markVehicle(a,'Auto',hit);
        else if(hit) {
          if(vehiclesTouching.has(a))vehiclesNow.add(a);
          roof=group;
        }
        else if(vehiclesTouching.has(a))vehiclesNow.add(a);
      } else {
        // A gentle touch may turn into a harder push, but the margin only
        // keeps a contact latched: it never qualifies an impact on its own.
        let fined=previous===true || !!a.fall;
        if(!fined && hard) {
          fined=true;
          fines.push(kind);
          a.knockDown?.(h);
        }
        now.set(a,fined);
      }
    }
    touching=now; vehiclesTouching=vehiclesNow;
    return {crash,impact,roof,fines};
  };
}

export function chargeFine(state,count) {
  const amount=Math.min(state.coins,100*count);
  state.coins-=amount;
  return amount;
}

// Older/synthetic cars retain their existing height. Actual car variants
// carry the designed roof height so landing does not hover above a sedan or
// sink inside an SUV.
const carRoofHeight=group=>group.userData?.carRoofHeight??bounds.car[2];

// The roof supports a descending jump. Lift a rising jump clear of the body,
// without adding the full car height to the normal jump arc.
export function carLanding(player,roof,ground) {
  if(!roof) return false;
  const top=roof.position.y+carRoofHeight(roof)-ground;
  if(player.y>top) return false;
  player.y=top;
  if(player.vy>0) {
    player.vy=Math.min(player.vy,3.1);
    return false;
  }
  player.vy=0;
  return true;
}

// Damage is expressed as percentage points of the maximum meter, clamped
// at zero; all other care meters and the game wallet remain unchanged.
export function applyVehicleImpact(state,kind) {
  const damage=kind==='Raitiovaunu'?100:kind==='Bussi'||kind==='Auto'?50:0;
  const before=state.stats.energy;
  state.stats.energy=Math.max(0,before-damage);
  return before-state.stats.energy;
}

// Older saves may contain a mandatory collision-care lock. Remove only
// the obsolete lock; do not invent or reset the player's saved care values.
export function retireRecovery(state) {
  delete state.recovery;
}

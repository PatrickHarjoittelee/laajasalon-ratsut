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
  let touching=new Map();
  return function detect(h,traffic,trams,dogWalkers) {
    const now=new Map(), fines=[];
    let crash=null, roof=null;
    for(const tram of trams?.vehicles || []) {
      if(tram.root.visible && tram.parts.some(part=>overlaps(h,part,'tram'))) crash='Raitiovaunu';
    }
    for(const actors of [traffic?.actors, dogWalkers?.actors]) for(const a of actors || []) {
      const {kind,group}=a;
      const previous=touching.get(a);
      if(!group.visible || a.material.opacity<.45) continue;
      const vulnerable=kind==='pedestrian'||kind==='bike';
      const hard=vulnerable&&Math.abs(h.speed??0)>=HARD_IMPACT_SPEED&&struck(h,a);
      if(!hard&&!overlaps(h,group,kind,touching.has(a) ? .18 : 0))continue;
      if(kind==='bus') crash='Bussi';
      else if(kind==='car') {
        if(h.y<=.03 && h.vy<=0) crash ||= 'Auto';
        else roof=group;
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
    touching=now;
    return {crash,roof,fines};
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

export function beginRecovery(state,h) {
  for(const key of Object.keys(state.stats)) state.stats[key]=0;
  state.recovery={x:h.x,n:h.n,h:h.h,walked:0};
}

export function nearestCare(pois,h) {
  let best=null, distance=Infinity;
  for(const p of pois) {
    if(!p.shop && !['kiosk','stable','homestable'].includes(p.type)) continue;
    const d=Math.hypot(p.x-h.x,p.n-h.n);
    if(d<distance) { best=p;distance=d; }
  }
  return best && {place:best,distance};
}

export function careReady(state,horse,player,target) {
  return !!(state.recovery && horse?.leading && target && state.recovery.walked>=2 &&
    target.distance<=target.place.r &&
    Math.hypot(player.x-target.place.x,player.n-target.place.n)<=target.place.r);
}
export function recover(state,horse,player,target) {
  if(!careReady(state,horse,player,target)) return false;
  for(const key of Object.keys(state.stats)) state.stats[key]=100;
  delete state.recovery;
  return true;
}

import { petCoatChoices } from './pet-coats.mjs';
// Local game-euro purchases; stable IDs preserve saves. Friends only receive the
// active pet's catalogue number, coat and collar (outfit-signal.mjs). Selecting an owned item never charges again.
const product=(id,label,cost)=>Object.freeze({id,label,cost});
export const TACK_CATALOG=Object.freeze({
  pad:{label:'Satulahuovat',options:[product('none','Perushuopa',0),product('navy','Tummansininen',30),product('rose','Ruusunpunainen',35),product('forest','Metsänvihreä',35),product('cream','Kermanvaalea',45)]},
  blanket:{label:'Loimet',options:[product('none','Ei loimea',0),product('navy','Sininen talliloimi',55),product('rose','Ruusunpunainen loimi',65),product('forest','Vihreä ulkoloimi',85)]},
  saddlebag:{label:'Satulat ja laukut',options:[product('none','Tavallinen satula',0),product('bag','Satula lemmikkilaukulla',150)]},
});
export const PET_TYPES=Object.freeze({dog:{name:'Koira',emoji:'🐶',names:['Labradori','Kultainennoutaja','Terrieri']},cat:{name:'Kissa',emoji:'🐱',names:['Musta kissa','Punainen tiikeri','Harmaavalkoinen kissa']},capybara:{name:'Kapybara',emoji:'🐾',names:['Hunajanruskea','Kuparinruskea','Tummanruskea']}});
export const PETS=Object.freeze(Object.entries(PET_TYPES).flatMap(([kind,t])=>t.names.map((name,variant)=>Object.freeze({id:`${kind}:${variant}`,kind,variant,name,cost:({dog:[950,1100,850],cat:[150,150,150],capybara:[750,750,750]})[kind][variant],emoji:t.emoji}))));
export const COLLARS=Object.freeze([product('0','Peruspanta',0),product('1','Punainen rusetti',12),product('2','Kukkapanta',18),product('3','Juhlapanta',25)]);
const opt=(group,id)=>TACK_CATALOG[group]?.options.find(o=>o.id===id);
export const petProduct=id=>PETS.find(p=>p.id===id);
const token=(key,id)=>`${key}:${id}`;
const products=new Set(Object.entries(TACK_CATALOG).flatMap(([key,g])=>g.options.filter(o=>o.cost).map(o=>token(key,o.id))));
const paid=(coins,cost)=>Number.isFinite(coins)&&coins>=cost;
const ownsBag=t=>t.owned.includes('saddlebag:bag');
export const ownsTack=(t,key,id)=>{const item=opt(key,id);return !!item&&(!item.cost||t.owned.includes(token(key,id)));};
export const ownsCollar=(p,id)=>!!COLLARS.find(c=>c.id===id)&& (id==='0'||p.collars.includes(id));
export function normalizeEquipment(rawTack,rawPets){
  const t={owned:Array.isArray(rawTack?.owned)?[...new Set(rawTack.owned.filter(v=>products.has(v)))]:[],pad:'none',blanket:'none',saddlebag:false};
  for(const key of ['pad','blanket']) if(ownsTack(t,key,rawTack?.[key]))t[key]=rawTack[key];
  t.saddlebag=!!rawTack?.saddlebag&&ownsBag(t);
  const p={owned:Array.isArray(rawPets?.owned)?[...new Set(rawPets.owned.filter(v=>petProduct(v)))]:[],active:null,collars:Array.isArray(rawPets?.collars)?[...new Set(rawPets.collars.filter(v=>typeof v==='string'&&v!=='0'&&COLLARS.some(c=>c.id===v)))]:[],look:{},coats:{}};
  if(p.owned.includes(rawPets?.active)&&ownsBag(t)){p.active=rawPets.active;t.saddlebag=true;}
  for(const id of p.owned) if(ownsCollar(p,rawPets?.look?.[id]))p.look[id]=rawPets.look[id];
  for(const id of p.owned) if(validPetCoat(id,rawPets?.coats?.[id])&&rawPets.coats[id]!==0)p.coats[id]=rawPets.coats[id];
  return {tack:t,pets:p};
}
export function selectTack(s,key,id){
  if(!ownsTack(s.tack,key,id))return 'invalid';
  if(key==='saddlebag'){
    if(id==='none'&&s.pets.active)return 'pet';
    s.tack.saddlebag=id==='bag';
  }else s.tack[key]=id;
  return 'ok';
}
export function buyTack(s,key,id){
  const item=opt(key,id);if(!item)return 'invalid';
  if(ownsTack(s.tack,key,id))return selectTack(s,key,id);
  if(!paid(s.coins,item.cost))return 'short';
  s.coins-=item.cost;s.tack.owned.push(token(key,id));return selectTack(s,key,id);
}
export function petCost(s,id){const p=petProduct(id);return p?p.cost+(ownsBag(s.tack)?0:opt('saddlebag','bag').cost):0;}
export function buyPet(s,id,coat=0){
  const p=petProduct(id);if(!p||!validPetCoat(id,coat))return 'invalid';
  if(s.pets.owned.includes(id))return 'owned';
  if(s.pets.active)return 'pet';
  const cost=petCost(s,id);if(!paid(s.coins,cost))return 'short';
  s.coins-=cost;
  if(!ownsBag(s.tack))s.tack.owned.push('saddlebag:bag');
  s.tack.saddlebag=true;s.pets.owned.push(id);s.pets.active=id;s.pets.look[id]='0';if(coat!==0)s.pets.coats[id]=coat;
  return 'ok';
}
export function choosePetAtHome(s,id,atHome){
  if(!atHome||!s.home)return 'home';
  if(id===null){s.pets.active=null;return 'ok';}
  if(!s.pets.owned.includes(id)||!ownsBag(s.tack))return 'invalid';
  s.pets.active=id;s.tack.saddlebag=true;return 'ok';
}
export function buyCollar(s,id){
  const item=COLLARS.find(c=>c.id===id);if(!item)return 'invalid';
  if(ownsCollar(s.pets,id))return 'owned';
  if(!paid(s.coins,item.cost))return 'short';
  s.coins-=item.cost;s.pets.collars.push(id);
  if(s.pets.active)s.pets.look[s.pets.active]=id;
  return 'ok';
}
export function selectCollar(s,id,collar){
  if(!s.pets.owned.includes(id)||!ownsCollar(s.pets,collar))return 'invalid';
  s.pets.look[id]=collar;return 'ok';
}
// Coat selection does not change the animal identity, ownership, or collar.
const validPetCoat=(id,coat)=>{const p=petProduct(id);return !!p&&Number.isInteger(coat)&&coat>=0&&coat<petCoatChoices(p.kind,p.variant).length;};
export const coatOf=(pets,id)=>validPetCoat(id,pets.coats?.[id])?pets.coats[id]:0;
export function selectPetCoat(s,id,coat){
  if(!s.pets.owned.includes(id)||!validPetCoat(id,coat))return 'invalid';
  if(coat===0)delete s.pets.coats[id];else s.pets.coats[id]=coat;
  return 'ok';
}
export const collarOf=(pets,id)=>Number(pets.look[id]??0);
export const petMode=(pets,walking)=>!pets.active?'home':walking?'leash':'bag';

// Keep the pet on safe walking ground in a small area beside/behind the
// player. The caller supplies real world walkability incl. water and walls.
// A short tether correction after a door transition or blocked corner only
// uses a verified nearby point; a pet never runs through the obstacle.
export function followPet(previous,player,dt,open){
  const f=[Math.sin(player.h),-Math.cos(player.h)],side=[-Math.cos(player.h),-Math.sin(player.h)];
  const candidate=[];
  for(const [back,right] of [[.85,1.05],[1.3,0],[.6,-1.05],[.3,.7],[0,0]])candidate.push({x:player.x-f[0]*back+side[0]*right,n:player.n-f[1]*back+side[1]*right});
  const safeLine=(a,b)=>{const d=Math.hypot(b.x-a.x,b.n-a.n),steps=Math.max(1,Math.ceil(d/.22));for(let i=1;i<=steps;i++)if(!open(a.x+(b.x-a.x)*i/steps,a.n+(b.n-a.n)*i/steps))return false;return true;};
  const target=candidate.find(p=>open(p.x,p.n)&&safeLine(player,p));if(!target)return null;
  if(!previous||Math.hypot(previous.x-player.x,previous.n-player.n)>2.6||!open(previous.x,previous.n)||!safeLine(player,previous))return {...target,h:player.h,v:0,reset:true};
  const dx=target.x-previous.x,dn=target.n-previous.n,d=Math.hypot(dx,dn);
  const travel=Math.min(d,Math.max(0,dt)*6.7),scale=d?travel/d:0;
  const next={x:previous.x+dx*scale,n:previous.n+dn*scale,h:travel>.006?Math.atan2(dx,-dn):previous.h,v:dt>0?travel/dt:0};
  return safeLine(previous,next)?next:{...previous,v:0};
}

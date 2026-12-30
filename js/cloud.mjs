import { defaultAddress } from './server-address.mjs';

const fields = 'started name coat look horseLook coins stats bonds shoes dist found best alias aliasSet rider riderOwned quests tack pets raceQueue'.split(' ');
export function snapshot(s) {
  return JSON.parse(JSON.stringify(Object.fromEntries(fields.filter(k => Object.hasOwn(s,k)).map(k => [k,s[k]]))));
}
export function readTicket(hash) {
  const match = /^#(siirto|kirjaudu|vahvista)=([a-f0-9]{48})$/.exec(hash);
  return match && { kind:match[1], token:match[2] };
}
export function restored(state, result, key) {
  const same = state.id === result.id;
  const local = same ? state : { share:false, sound:state.sound, steeringSide:state.steeringSide };
  return { ...local, ...snapshot(result.data), id:result.id, secret:null, msg:null, invite:null,
    cloud:{ key, device:result.device, revision:result.revision, updated:result.updated, owner:result.owner } };
}

// Only the non-exportable signing key persists in IndexedDB. Session tokens live in memory.
const base64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
async function storage(method,key,value) {
  return new Promise((resolve,reject) => {
    const open = indexedDB.open('lc-devices-v1',1);
    open.onupgradeneeded = () => open.result.createObjectStore('keys');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('keys',method === 'get' ? 'readonly' : 'readwrite');
      const obj = tx.objectStore('keys');
      const req = method === 'put' ? obj.put(value,key) : obj[method](key);
      tx.oncomplete = () => { db.close(); resolve(req.result); };
      tx.onabort = () => { db.close(); reject(tx.error); };
    };
  });
}
export async function makeDevice() {
  const pair = await crypto.subtle.generateKey({name:'ECDSA',namedCurve:'P-256'},false,['sign','verify']);
  const key = crypto.randomUUID();
  await storage('put',key,pair.privateKey);
  return {key,pub:base64(await crypto.subtle.exportKey('spki',pair.publicKey))};
}
export const forgetKey = key => storage('delete',key);
export async function request(action, body={}) {
  const res = await fetch(new URL('/account',defaultAddress), {
    method:'POST', headers:{'Content-Type':'text/plain;charset=utf-8'}, credentials:'omit', redirect:'error',
    body:JSON.stringify({ ...body,action }), signal:AbortSignal.timeout(20000),
  });
  const reply = await res.json();
  if (!res.ok || !reply.ok) throw new Error(reply.error || 'network');
  return reply;
}
export function deviceSession(s, send=request, getKey=k=>storage('get',k)) {
  let token, pending;
  async function renew() {
    const {device,key} = s.cloud;
    const signer = await getKey(key);
    if (!signer) throw new Error('auth');
    const {challenge} = await send('resume',{ device });
    const signature = await crypto.subtle.sign({name:'ECDSA',hash:'SHA-256'},signer,new TextEncoder().encode(challenge));
    const reply = await send('unlock',{device,challenge,signature:base64(signature)});
    if (reply.id !== s.id) throw new Error('auth');
    token = {secret:reply.secret,until:Date.now()+13*60000};
    return token.secret;
  }
  return async () => {
    if (!s.cloud) return s.secret;
    if (token && token.until > Date.now()) return token.secret;
    if (!pending) pending = renew().finally(() => { pending=null; });
    return pending;
  };
}

export function backups(s, send, persist, onBonus=()=>{}) {
  let pending,previous='',error='';
  function save(force=false) {
    if (!s.cloud || error==='conflict') return Promise.resolve(false);
    if (pending) return pending;
    const data=snapshot(s), serial=JSON.stringify(data);
    if (serial===previous && !force) return Promise.resolve(true);
    pending=send('save',{data,revision:s.cloud.revision,collectInvites:true}).then(reply=>{
      s.cloud.revision=reply.revision;
      s.cloud.updated=reply.updated;
      const bonus=Number.isSafeInteger(reply.bonus)&&reply.bonus>0?reply.bonus:0;
      if(bonus){s.coins+=bonus;data.coins+=bonus;}
      previous=JSON.stringify(data); error=''; persist();
      if(bonus)onBonus(bonus);
      return true;
    }).catch(e=>{ error=e.message; return false; }).finally(()=>{pending=null;});
    return pending;
  }
  return {save, get error(){return error;}};
}

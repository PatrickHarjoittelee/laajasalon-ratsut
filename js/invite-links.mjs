// A public friend code is not an account credential. Never put session or
// transfer tokens in these links.
const game='https://patrickharjoittelee.github.io/laajasalon-ratsut/';
export const validInviteCode=code=>typeof code==='string' && /^[A-Z2-9]{8}$/.test(code);
export function inviteLink(code){
  if(!validInviteCode(code))return null;
  return game+'#kutsu='+code;
}
export function readInvite(hash){
  const m=/^#kutsu=([A-Z2-9]{8})$/.exec(hash);
  return m?m[1]:null;
}
export function receiveInvite(s,code){
  if(!validInviteCode(code))return false;
  s.pendingJoin={code,approved:false,eligible:!s.started&&!s.cloud};
  return true;
}
export function referralOnSync(s){
  const p=s.pendingJoin;
  return p?.approved&&p.eligible&&!s.cloud&&validInviteCode(p.code)?{inviteCode:p.code}:{};
}
export function approvedInvite(s){
  const p=s.pendingJoin;
  return p?.approved&&validInviteCode(p.code)?p.code:null;
}

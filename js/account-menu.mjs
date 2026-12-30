import { referralOnSync } from './invite-links.mjs';
import { backups, deviceSession, forgetKey, makeDevice, readTicket, request, restored, snapshot } from './cloud.mjs';
import { api, syncEnabled, connectServer, liveServer, setSession } from './sync.js';

const link = typeof location==='undefined' ? null : readTicket(location.hash);
if (link) history.replaceState(history.state,'',location.pathname+location.search);
const errors = {
  auth:'Kirjautuminen ei ole voimassa. Kirjaudu uudelleen.',
  expired:'Linkki tai vahvistus on vanhentunut tai jo käytetty.',
  conflict:'Toisella laitteella on uudempi peli. Tarkista tallennus ennen jatkamista.',
  wait:'Liian monta yritystä. Yritä myöhemmin uudelleen.',
  invalid:'Tarkista tiedot ja yritä uudelleen.',
  unavailable:'Sähköpostikirjautuminen ei ole käytössä.',
  delivery:'Sähköpostin lähetys ei onnistunut.',
  limit:'Sähköpostiin on jo liitetty enimmäismäärä profiileja.',
  disabled:'Ota verkkoyhteys ensin käyttöön.',
  alias:'Valitse ensin vapaa alias Kaverit-valikosta.',
  storage:'Pelin tallennus selaimeen ei onnistunut. Tarkista vapaa tila.',
};
const describe = e => errors[e.message] || (e.name==='NotAllowedError' ? 'Vahvistus peruttiin.' :
  'Yhteys ei onnistunut. Tarkista verkkoyhteys ja käytä tavallista selainikkunaa.');
const supportsKey = () => !!(globalThis.PublicKeyCredential?.parseCreationOptionsFromJSON &&
  globalThis.PublicKeyCredential?.parseRequestOptionsFromJSON && PublicKeyCredential.prototype.toJSON);

export function createAccounts({s,saveKey,persist,openMenu,back,toast}) {
  const guestKey=saveKey+'-guest';
  const session=deviceSession(s);
  setSession(session);
  const local=(action,body={})=>session().then(secret=>request(action,{...body,id:s.id,secret}));
  const cloud=backups(s,local,persist,n=>toast('🎁 Kutsupalkinto +'+n+' pelieuroa!'));
  let leaving=false, busy=false, mail=false, warned=false;
  const changed=()=>{
    try {
      const current=JSON.parse(localStorage.getItem(saveKey));
      return current?.id!==s.id || current?.cloud?.device!==s.cloud?.device;
    } catch { return false; }
  };
  const upload=async(force=false)=>{
    if (!s.cloud || leaving || changed() || !syncEnabled()) return false;
    const ok=await cloud.save(force===true);
    if (!ok && !warned && ['conflict','auth'].includes(cloud.error)) {
      warned=true;
      toast(errors[cloud.error]+' Avaa Oma pelitili.');
    }
    return ok;
  };
  const flush=async()=>{
    if (!await upload()) throw new Error(cloud.error||'disabled');
  };
  if (liveServer && s.cloud) {
    setInterval(()=>upload(),20000);
    document.addEventListener('visibilitychange',()=>{ if (document.hidden) void upload(); });
  }
  function swap(next) {
    leaving=true;
    try {
      if (next) localStorage.setItem(saveKey,JSON.stringify(next));
      else localStorage.removeItem(saveKey);
    } catch { leaving=false; throw new Error('storage'); }
    location.reload();
  }
  const item=(label,run,note)=>({label,run,note});
  const goBack=item('← Takaisin',()=>show());
  function page(title,sub,items,node) {
    openMenu(()=>({title,sub,items,node,closable:!!s.started && !busy}));
  }
  function work(fn){
    return async()=>{
      if (busy) return;
      busy=true;
      try {
        page('Oma pelitili','Odota hetki…',[]);
        await fn();
      } catch(e) { page('Oma pelitili',describe(e),[goBack]); }
      finally { busy=false; }
    };
  }
  async function checkGuest(){
    if (s.cloud) return;
    if (!s.started) throw new Error('invalid');
    const r=await api('sync',{id:s.id,secret:s.secret,name:s.alias,share:false,look:s.look,coat:s.coat,...referralOnSync(s)});
    if (r.aliasTaken) throw new Error('alias');
  }
  async function install(action,body,enroll=false){
    const d=await makeDevice();
    let result;
    try {
      result=enroll?await local(action,{...body,pub:d.pub,data:snapshot(s)}):await request(action,{...body,pub:d.pub});
    } catch (e) { await forgetKey(d.key); throw e; }
    if (result.linked) {
      await forgetKey(d.key);
      return page('Sähköposti vahvistettu','Voit palauttaa pelin myös sähköpostilinkillä.',[goBack]);
    }
    if (!s.cloud && s.started && result.id!==s.id) localStorage.setItem(guestKey,JSON.stringify(s));
    if (s.cloud && result.id!==s.id) throw new Error('auth');
    swap(restored(s,result,d.key));
  }
  async function passkey(enroll){
    if (enroll) await checkGuest();
    const {options}=enroll?await local('startKey'):await request('startLogin');
    const credential=enroll
      ? await navigator.credentials.create({publicKey:PublicKeyCredential.parseCreationOptionsFromJSON(options)})
      : await navigator.credentials.get({publicKey:PublicKeyCredential.parseRequestOptionsFromJSON(options)});
    await install(enroll?'finishKey':'enter',{challenge:options.challenge,response:credential.toJSON()},enroll);
  }
  function mailPage(bind){
    const input=document.createElement('input');
    input.type='email';input.placeholder='Sähköpostiosoite';input.autocomplete='email';input.required=true;
    input.maxLength=254;input.setAttribute('aria-label','Sähköpostiosoite');
    page(bind?'Liitä sähköposti':'Kirjaudu sähköpostilla',
      'Käytä omaa osoitetta tai pyydä huoltaja avuksi. Kaverit eivät näe osoitetta.',
      [item('Lähetä linkki',work(async()=>{
        if (!input.checkValidity()) throw new Error('invalid');
        if (bind) await checkGuest();
        const body={email:input.value.trim(),bind};
        if (bind) await local('email',body); else await request('email',body);
        page('Tarkista sähköposti','Linkki toimii kerran 10 minuutin ajan. '+(bind?'Avaa se tässä samassa selaimessa.':'Avaa se laitteella, jolla haluat pelata.'),[goBack]);
      })),goBack],input);
  }
  function signIn(){
    page('Kirjaudu peliin',s.cloud?'Valitse tämän profiilin pääsyavain. Voit vaihtaa profiilia kirjautumalla ensin ulos.':
      s.started?'Nykyinen vieraspeli säilyy tässä selaimessa. Saat sen takaisin kirjautumalla ulos.':'Palauta aiempi ratsastaja. Uudella laitteella pelisijainnin jako on aluksi pois päältä.',
      [...(supportsKey()?[item('Kirjaudu pääsyavaimella',work(()=>passkey(false)))]:[]),
       ...(mail?[item('Tilaa kirjautumislinkki',()=>mailPage(false))]:[]),goBack]);
  }
  function ticketPage(){
    const bind=link.kind==='vahvista';
    page(bind?'Vahvista oma sähköposti':'Avaa oma peli',
      bind?'Vahvista vain itse pyytämäsi liitos tällä laitteella.':
      'Avaa vain itse pyytämäsi linkki. Mahdollinen vieraspelisi säilyy tässä selaimessa. Älä pelaa toisen tunnuksella.',
      [item(bind?'Vahvista osoite':'Jatka kirjautumiseen',work(async()=>{
        if (!syncEnabled()) connectServer();
        const token=link.token;
        if (bind) return install('claimEmail',{token},true);
        if (link.kind==='siirto') return install('accept',{token});
        const r=await request('choose',{token});
        page('Valitse ratsastaja',r.profiles.length?'Valinta on voimassa kaksi minuuttia.':'Tähän osoitteeseen ei vielä ole liitetty peliä.',
          [...r.profiles.map(p=>item(p.name,work(()=>install('profile',{token:p.token})))),goBack]);
      })),item('Peruuta',back)]);
  }
  async function transfer(){
    await flush();
    const {token}=await local('transfer');
    const url='https://patrickharjoittelee.github.io/laajasalon-ratsut/#siirto='+token;
    const field=document.createElement('input');field.type='text';field.value=url;field.readOnly=true;
    field.setAttribute('aria-label','Oma kertakäyttöinen linkki');field.onclick=()=>field.select();
    page('Siirry omalle laitteelle','Avaa linkki toisella omalla laitteellasi 10 minuutissa. Linkin saaja pääsee pelaamaan tililläsi. Tämä ei ole kaverikoodi.',
      [item('Kopioi oma linkki',async()=>{try{await navigator.clipboard.writeText(url);toast('Linkki kopioitu');}catch{field.select();}}),goBack],field);
  }
  function recover(){
    page('Lataa pilvitallennus','Tämä korvaa tämän laitteen pelitilanteen pilvitallennuksella. Kotipaikka säilyy.',
      [item('Lataa ja käynnistä peli uudelleen',work(async()=>{
        const result=await local('load');
        swap({...s,...snapshot(result.data),cloud:{...s.cloud,revision:result.revision,updated:result.updated}});
      })),goBack]);
  }
  function logout(){
    const locked=cloud.error==='auth'||cloud.error==='conflict';
    page('Kirjaudu ulos',locked?'Tämän laitteen pilveen tallentamattomat muutokset poistuvat.':
      'Peli tallennetaan pilveen. Tarvitset kirjautumiseen pääsyavaimen tai uuden linkin. Tämän laitteen kotipaikkaa ei kopioida pilveen.',
      [item('Vahvista uloskirjautuminen',work(async()=>{
        if(!locked)await flush();
        try { await local('logout'); } catch(e){ if(e.message!=='auth')throw e; }
        await forgetKey(s.cloud.key);
        const guest=JSON.parse(localStorage.getItem(guestKey)||'null');
        swap(guest?.id!==s.id?guest:null);
        localStorage.removeItem(guestKey);
      })),goBack]);
  }
  function show(){
    const c=s.cloud;
    const items=[];
    if(!syncEnabled()) items.push(item('Ota verkkoyhteys käyttöön',()=>{connectServer();open();}));
    else if(c){
      items.push(item('Tallenna nyt',work(async()=>{await flush();show();})));
      if(c.owner) items.push(item('Luo kertakäyttöinen siirtolinkki',work(transfer),'Vain omalle toiselle laitteelle'));
      if(c.owner&&mail)items.push(item('Liitä sähköposti palautusta varten',()=>mailPage(true)));
      items.push(item('Lataa pilvitallennus',recover));
      if(c.owner)items.push(item('Katkaise muiden laitteiden yhteydet',work(async()=>{await local('revoke');show();toast('Muut laitteet kirjattu ulos');})));
      if(cloud.error==='auth')items.push(item('Kirjaudu uudelleen',signIn));
      items.push(item('Kirjaudu ulos',logout));
    } else {
      if(s.started&&supportsKey()) items.push(item('Suojaa peli pääsyavaimella',work(()=>passkey(true)),'Vahvista puhelimen tai tietokoneen omalla lukituksella'));
      if(s.started&&mail)items.push(item('Liitä peli sähköpostiin',()=>mailPage(true)));
      if(mail||supportsKey())items.push(item('Kirjaudu aiemmalle tilille',signIn));
    }
    const sub=c?(errors[cloud.error]||(cloud.error?'Pilvitallennus odottaa yhteyttä.':
      'Viimeisin pilvitallennus '+new Date(c.updated).toLocaleString('fi-FI')+'.')) :
      (!supportsKey()&&!mail?'Päivitä selain pääsyavaimia varten tai avaa oma siirtolinkki.':
      s.started?'Suojaus tallentaa ratsastajan, hevosen, lemmikit, varusteet, kolikot ja tehtävät pilveen. Kotipaikka jää selaimeen. Käytä vain omaa laitetta.':'Voit palauttaa vanhan tilin tai aloittaa uuden pelin ja suojata sen pelivalikosta.');
    page('Oma pelitili',sub,[...items,item('← Takaisin peliin',back)]);
  }
  function open(){
    if (!syncEnabled())return show();
    return work(async()=>{try{mail=(await request('options')).mail;}catch{} show();})();
  }
  return {open,initial:()=>{if(link&&liveServer){ticketPage();return true;}return false;},leaving:()=>leaving,upload};
}

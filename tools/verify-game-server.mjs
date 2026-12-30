import { newIdentity } from '../js/sync.js';
import { footSignal, readFootSignal, seatSignal } from '../js/foot-signal.mjs';
import { homeSignal, readHomeSignal, packHome } from '../js/home-signal.mjs';
import { recordSignal, readRecordSignal, newsSignal, readNewsSignal } from '../js/records.mjs';
import { outfitSignal, readOutfitSignal, packOutfit } from '../js/outfit-signal.mjs';

// Kaksi kertakäyttöistä pelaajaa. Testi ei koskaan lähetä kilpailuaikoja.
export async function verifyGameServer(url, request = fetch) {
  const origin = 'https://patrickharjoittelee.github.io';
  const a = newIdentity(), b = newIdentity();
  const check = (ok, step) => { if (!ok) throw new Error('Pelipalvelimen tarkistus epäonnistui: ' + step); };
  async function send(player, action = 'sync', extra = {}) {
    const r = await request(url, {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, ...player, ...extra }), signal: AbortSignal.timeout(12000),
      redirect: 'error',
    });
    check(r.ok && r.headers.get('access-control-allow-origin') === origin, 'selainyhteys ' + r.status);
    const data = await r.json();
    check(data.ok, action);
    return data;
  }
  // Varmista julkinen pääsy ennen kuin lähetetään tunnuksia. Älä seuraa kirjautumisohjausta.
  const health = await request(url, { method: 'GET', headers: { Origin: origin },
    redirect: 'manual', signal: AbortSignal.timeout(12000) });
  check(health.ok, 'julkinen pääsy (HTTP ' + health.status + ')');
  check(health.headers.get('access-control-allow-origin') === origin, 'pelin selainosoite');
  check((await health.json()).service === 'laajasalon-ratsut', 'palvelun tunniste');
  let originalError;
  try {
    const pos = { x: 52, n: 17, share: true };
    const [one, two] = await Promise.all([send(a), send(b)]);
    check(one.code && two.code && one.code !== two.code, 'omat koodit');
    await send(a, 'addFriend', { code: two.code });
    const waiting = await send(b, 'sync', pos);
    check(waiting.incoming[0]?.code === one.code && !waiting.friends.length, 'kaveripyyntö');
    check(!(await send(a, 'sync', pos)).friends.length, 'yksityisyys');
    await send(b, 'addFriend', { code: one.code });
    const next = await send(b, 'sync', { ...pos, msg: { i: 2, t: Date.now() } });
    check(next.friends[0]?.n === pos.n, 'hyväksyntä');
    const friend = (await send(a)).friends[0];
    check(friend?.x === pos.x && friend.msg?.i === 2, 'sijainti ja pikaviestit');
    await send(b, 'sync', { ...pos, h: 1, v: footSignal(pos, { x: 60, n: 9, h: 0 }) });
    const walker = (await send(a)).friends[0], foot = readFootSignal(walker?.v, walker?.x, walker?.n);
    console.log(foot?.horse?.x === 60 && foot.horse.n === 9 ? 'Kaveri jalan ja hevosen paikka välittyvät.' :
      '::warning::Kaveri jalan: ' + (foot ? 'hevosen paikka ei välity' : 'tieto ei välity') + '.');
    const part = packOutfit({ hairColor: 'pink', shirt: 'red', helmet: 'gold' }, { pad: 'rose' })[1];
    let dressed = true;
    for (const onFoot of [false, true]) {
      const v = outfitSignal(part, onFoot);
      await send(b, 'sync', { ...pos, h: 1, v });
      const got = readOutfitSignal((await send(a)).friends[0]?.v), want = readOutfitSignal(v);
      dressed &&= !!got && Object.keys(want).every(k => got[k] === want[k]);
    }
    await send(b, 'sync', { ...pos, h: 1, v: seatSignal({ y: .47, eat: true }) });
    const seat = readFootSignal((await send(a)).friends[0]?.v, 0, 0)?.seat;
    console.log(seat?.y === .47 && seat.eat ? 'Kaverin istuminen välittyy.' : '::warning::Kaverin istuminen ei välity.');
    const homeV = homeSignal(packHome({ x: 100, n: 200, sx: 122, sn: 200 })[3], true);
    await send(b, 'sync', { ...pos, h: 1, v: homeV });
    console.log(readHomeSignal((await send(a)).friends[0]?.v)?.data === readHomeSignal(homeV).data ? 'Kaverin koti välittyy.' : '::warning::Kaverin koti ei välity.');
    await send(b, 'sync', { ...pos, h: 1, v: recordSignal('rantaralli', 127.61) });
    console.log(readRecordSignal((await send(a)).friends[0]?.v)?.ms === 127610 ? 'Kaverin ennätys välittyy.' : '::warning::Kaverin ennätys ei välity.');
    await send(b, 'sync', { ...pos, h: 1, v: newsSignal({ kind: 'friends', course: 'aittasaari', ms: 260510, t: Date.now() }) });
    const news = readNewsSignal((await send(a)).friends[0]?.v);
    console.log(news?.kind === 'friends' && news.ms === 260510 ? 'Kaverin kisauutinen välittyy.' : '::warning::Kaverin kisauutinen ei välity.');
    console.log(dressed ? 'Kaverin asu välittyy.' : '::warning::Kaverin asu ei välity.');
    await send(b, 'sync', { ...pos, share: false });
    check((await send(a)).friends[0]?.x === null, 'piilotettu sijainti');
    for (const course of ['jollas', 'tullisaari']) {
      check(Array.isArray((await send(a, 'board', { course })).board), 'tulostaulu');
    }
    // Uusin rata voi puuttua palvelimelta: siitä vain varoitetaan, peli pitää tulokset jonossa.
    const rally = await send(a, 'board', { course: 'rantaralli' }).then((r) => Array.isArray(r.board), () => false);
    console.log(rally ? 'Rantarallin tulostaulu on auki.' : '::warning::Palvelin ei vielä tunne rantarallin tulostaulua.');
    await send(a, 'removeFriend', { code: two.code });
    check(!(await send(b)).friends.length, 'poisto');
  } catch (error) {
    originalError = error;
    throw error;
  } finally {
    const results = await Promise.allSettled([a, b].map(p => send(p, 'deletePlayer')));
    if (results.some(r => r.status === 'rejected')) {
      if (!originalError) throw new Error('Testipelaajien poisto epäonnistui');
      console.warn('Testipelaajien poistoa ei voitu vahvistaa.');
    }
  }
  console.log('Kaksi testipelaajaa, kaveruus, pelisijainnin jako, pikaviestit ja molemmat tulostaulut tarkistettu. Testipelaajat poistettu.');
}

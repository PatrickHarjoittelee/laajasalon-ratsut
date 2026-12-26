// Lisää pelipalvelimen osoitteen julkaistavaan peliin koodattuna. Ajetaan julkaisussa (.github/workflows/pages.yml).
// PELIPALVELIN voi edelleen ohittaa julkaisun oletuksen omalla Apps Script -osoitteella.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { encodeAddress, decodeAddress } from '../js/server-address.mjs';

// Julkinen palveluosoite. Koodaus ei ole salaus eikä käyttäjän tunniste.
export const defaultAddress = decodeAddress('BAorR27S9Jr7GjZTdIutzakTKkBvmrjE8g0kAXjMpcL0+RNxWH+euN7yVGlIOMvrwPIbNUp6lObI7x4vBS+AqQ==');
export const validAddress = (url) => /^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,}\/exec$/.test(url);
export const withAddress = (source, url) => {
  const out = source.replace(/^export const SERVER = '[^']*';$/m, `export const SERVER = '${encodeAddress(url)}';`);
  if (out === source) throw new Error('Osoitteen paikkaa ei löytynyt');
  return out;
};

async function main() {
  const url = (process.env.PELIPALVELIN || '').trim() || defaultAddress;
  if (url !== defaultAddress && !validAddress(url)) { console.log('::error::Salaisuus PELIPALVELIN ei ole muotoa https://script.google.com/macros/s/…/exec'); process.exitCode = 1; return; }
  const file = new URL('../js/server-address.mjs', import.meta.url);
  writeFileSync(file, withAddress(readFileSync(file, 'utf8'), url));
  console.log('Pelipalvelimen osoite lisätty koodattuna.');
  if (url === defaultAddress) {
    const { verifyGameServer } = await import('./verify-game-server.mjs');
    // Julkaise yksinpelin päivitykset myös lyhyen palvelukatkon aikana.
    try { await verifyGameServer(url); }
    catch { console.warn('::warning::Pelipalvelimen yhteystesti epäonnistui. Tarkista kaveripeli.'); }
    return;
  }
  // Tunnukseton kysely ei tallenna mitään: uusi palvelin vastaa "bad identity", vanha "unknown action".
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: '{"action":"board"}', signal: AbortSignal.timeout(20000) });
    const { error } = await r.json();
    console.log(error === 'bad identity' ? 'Palvelin vastaa ja tuntee tulostaulun.' : error === 'unknown action' ? '::warning::Palvelimella on vanha koodi: tulostaulu ei toimi ennen päivitystä.' : '::warning::Palvelin vastasi odottamattomasti.');
  } catch { console.log('::warning::Palvelin ei vastannut kelvollisesti. Tarkista osoite ja että käyttöoikeus on Anyone.'); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();

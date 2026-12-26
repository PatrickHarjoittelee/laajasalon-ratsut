// Pelipalvelimen osoite koodattuna. Julkaisu täyttää sen oletuksella tai GitHubin salaisuudesta PELIPALVELIN (tools/server-address.mjs).
// Koodaus pitää osoitteen poissa näkyvistä, mutta ei ole salaus: selaimen verkkoliikenteestä osoitteen näkee aina.
export const SERVER = '';

const KEY = 'laajasalon-ratsut';
const mix = (bytes) => bytes.map((b, i) => b ^ KEY.charCodeAt(i % KEY.length) ^ (i * 31 & 255));
export const encodeAddress = (url) => btoa(String.fromCharCode(...mix(new TextEncoder().encode(url))));
export function decodeAddress(code) {
  if (!code) return '';
  try { return new TextDecoder().decode(mix(Uint8Array.from(atob(code), (c) => c.charCodeAt(0)))); } catch { return ''; }
}

// GitHub Pages voi julkaista myös lähdehaaran sellaisenaan, ilman Actions-koontia.
export const defaultAddress = decodeAddress('BAorR27S9Jr7GjZTdIutzakTKkBvmrjE8g0kAXjMpcL0+RNxWH+euN7yVGlIOMvrwPIbNUp6lObI7x4vBS+AqQ==');
export function publishedAddress(page = globalThis.location) {
  const built = decodeAddress(SERVER);
  if (built) return built;
  return page?.origin === 'https://patrickharjoittelee.github.io' &&
    page.pathname.startsWith('/laajasalon-ratsut/') ? defaultAddress : '';
}

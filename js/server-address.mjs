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

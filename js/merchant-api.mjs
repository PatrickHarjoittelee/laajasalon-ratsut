// Yhteys Kauppias-palvelimeen (apps-script/Kauppias.gs). Osoite täytetään julkaisussa salaisuudesta KAUPPIASPALVELIN.
import { decodeAddress } from './server-address.mjs';
import { normalizeCampaigns } from './campaigns.mjs';

export const MERCHANT = '';
export const merchantUrl = () => decodeAddress(MERCHANT);
export const DEMO_KEY = 'lc-kauppias-demo';
export async function merchantCall(action, body = {}, url = merchantUrl()) {
  const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action, ...body }), signal: AbortSignal.timeout(25000) });
  const j = await r.json(); if (j.error) throw new Error(j.error); return j;
}
// Esittelytila (?kauppiasdemo): hallinnan harjoituskampanjat samasta selaimesta, ilman palvelinta
export const demoCampaigns = () => { try { return normalizeCampaigns(JSON.parse(localStorage.getItem(DEMO_KEY) || '[]')); } catch { return []; } };
export async function loadCampaigns(url = merchantUrl()) {
  if (!url) return [];
  const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
  return normalizeCampaigns((await r.json()).campaigns);
}

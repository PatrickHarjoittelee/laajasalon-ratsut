// Ruokakauppaketjut: tunnistus nimestä sekä pelin omat, ketjun väreillä piirretyt merkit (ei ketjujen logotiedostoja).
export const CHAINS = Object.freeze({
  alepa: { test: /\balepa\b/i, label: 'Alepa', short: 'Alepa', back: '#ffdc24', text: '#d92331', edge: '#d92331', font: 'italic 900' },
  smarket: { test: /\bs[- ]?market\b/i, label: 'S-market', short: 'S', back: '#00843d', text: '#ffffff', edge: '#ffffff', font: '800' },
  prisma: { test: /\bprisma\b/i, label: 'Prisma', short: 'Prisma', back: '#00843d', text: '#ffffff', edge: '#ffffff', font: '800' },
  kmarket: { test: /\bk[- ]?market\b/i, label: 'K-Market', short: 'K', back: '#f36f21', text: '#ffffff', edge: '#ffffff', font: '900' },
  ksuper: { test: /\bk[- ]?supermarket\b/i, label: 'K-Supermarket', short: 'K', back: '#f36f21', text: '#ffffff', edge: '#ffffff', font: '900' },
  kcity: { test: /\bk[- ]?citymarket\b/i, label: 'K-Citymarket', short: 'K', back: '#f36f21', text: '#ffffff', edge: '#ffffff', font: '900' },
  lidl: { test: /\blidl\b/i, label: 'Lidl', short: 'Lidl', back: '#0050aa', text: '#ffe600', edge: '#e2001a', font: '900' },
});
export const chainOf = (name) => Object.keys(CHAINS).find((id) => CHAINS[id].test.test(name || '')) || null;

// Kyltti kankaalle keskipisteen ympärille; teksti kutistuu mahtumaan
export function drawPlaque(c, chain, x, y, w, h, text = chain.label) {
  const edge = Math.max(1.2, h * 0.06);
  c.save();
  c.fillStyle = chain.back; c.strokeStyle = chain.edge; c.lineWidth = edge;
  c.beginPath(); c.roundRect(x - w / 2 + edge / 2, y - h / 2 + edge / 2, w - edge, h - edge, h * 0.2); c.fill(); c.stroke();
  c.fillStyle = chain.text; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `${chain.font} ${h * 0.66}px system-ui, sans-serif`;
  c.fillText(text, x, y + h * 0.04, w - h * 0.35);
  c.restore();
}
// Merkin leveys isolla kartalla, kun korkeus on h
export const markerWidth = (chain, h) => (chain.short.length > 1 ? h * (0.7 + chain.short.length * 0.36) : h);

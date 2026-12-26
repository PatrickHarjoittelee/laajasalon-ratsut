// The rider and wardrobe are local to the player. Product IDs stay stable in saved games.
const option = (id, label, price = 0, color) => Object.freeze({ id, label, price, color });

export const RIDER_CATALOG = Object.freeze([
  ['body', 'Ratsastaja', [option('girl', 'Tyttö'), option('boy', 'Poika')]],
  ['skin', 'Ihon sävy', [
    option('light', 'Vaalea', 0, '#f0c9a0'), option('peach', 'Persikka', 0, '#e3ad83'),
    option('warm', 'Lämmin beige', 0, '#c68960'), option('tan', 'Kullanruskea', 0, '#a86945'),
    option('brown', 'Ruskea', 0, '#825038'), option('deep', 'Syvä ruskea', 0, '#502e24'),
  ]],
  ['hairColor', 'Hiusten väri', [
    option('brown', 'Ruskea', 0, '#563427'), option('blond', 'Vaalea', 0, '#dfb66a'),
    option('black', 'Musta', 0, '#241d20'), option('auburn', 'Kupari', 0, '#ac512d'),
    option('lightbrown', 'Vaaleanruskea', 0, '#9d6b42'), option('ashblond', 'Tuhkanvaalea', 0, '#c6b59a'),
    option('silver', 'Hopeanharmaa', 45, '#b8bec7'), option('violet', 'Violetti', 65, '#8a4cba'), option('pink', 'Pinkki', 65, '#dc608d'),
  ]],
  ['hairLength', 'Hiusten pituus', [
    option('short', 'Lyhyt'), option('medium', 'Puolipitkä'), option('long', 'Pitkä'), option('crop', 'Hyvin lyhyt'), option('extra', 'Erittäin pitkä'),
  ]],
  ['hairStyle', 'Hiusten leikkaus ja kampaus', [
    option('straight', 'Suorat'), option('wavy', 'Laineet'), option('fringe', 'Otsatukka', 20),
    option('tied', 'Sidottu', 20), option('buzz', 'Siili'), option('swept', 'Sivulle kammattu'),
    option('undercut', 'Sivuilta lyhyt'), option('curly', 'Kiharat'), option('bob', 'Polkkatukka'),
    option('braid', 'Letti', 25), option('pigtails', 'Saparoilla', 25), option('bun', 'Nuttura', 30),
  ]],
  ['eyeColor', 'Silmien väri', [
    option('brown', 'Ruskeat', 0, '#6d4931'), option('blue', 'Siniset', 0, '#447898'),
    option('green', 'Vihreät', 0, '#687e48'), option('gray', 'Harmaat', 0, '#8999a6'),
    option('hazel', 'Pähkinänruskeat', 0, '#98814c'),
  ]],
  ['faceDetail', 'Kasvonpiirteet', [
    option('natural', 'Luonnolliset'), option('freckles', 'Pisamia'), option('smile', 'Hymy'), option('rosy', 'Punakat posket'),
  ]],
  ['glasses', 'Lasit', [
    option('none', 'Ei laseja'), option('clear', 'Silmälasit', 80, '#2b3240'),
    option('sun', 'Aurinkolasit', 35, '#211927'),
  ]],
  ['shirt', 'Paita', [
    option('blue', 'Sininen peruspaita', 0, '#3b6ea5'), option('red', 'Vadelmapaita', 25, '#c34b62'),
    option('mint', 'Minttupaita', 30, '#489a7e'), option('purple', 'Violetti kisapaita', 45, '#7951a0'),
    option('cream', 'Kermanvalkoinen', 20, '#ecdfc8'), option('forest', 'Metsänvihreä', 25, '#386a4c'),
    option('black', 'Musta kisapaita', 40, '#2b303b'), option('turquoise', 'Turkoosi', 30, '#319caa'),
    option('orange', 'Aprikoosi', 30, '#e89052'), option('navy', 'Tummansininen', 25, '#304567'),
  ]],
  ['shirtStyle', 'Paidan malli', [
    option('classic', 'Pitkähihainen peruspaita'), option('tshirt', 'Lyhythihainen T-paita', 20),
    option('polo', 'Kauluksellinen pikeepaita', 35),
  ]],
  ['shirtPattern', 'Paidan kuosi', [
    option('plain', 'Yksivärinen'), option('stripes', 'Merihenkiset raidat', 12), option('checks', 'Ruutukuosi', 15),
    option('diamonds', 'Vinoruutu', 18), option('sport', 'Urheiluraidat', 15), option('dots', 'Pilkkukuosi', 15),
  ]],
  ['pants', 'Housut', [
    option('sand', 'Hiekanväriset ratsastushousut', 0, '#e8e2d6'),
    option('navy', 'Tummansiniset ratsastushousut', 55, '#243b65'),
    option('wine', 'Viininpunaiset kisahousut', 85, '#7c3854'),
    option('black', 'Mustat ratsastushousut', 60, '#272d37'), option('gray', 'Harmaat ratsastushousut', 55, '#8d9198'),
    option('olive', 'Oliivinvihreät', 65, '#6a754c'), option('cream', 'Vaaleat kisahousut', 80, '#f2ede1'),
  ]],
  ['pantsPattern', 'Housujen kuosi', [
    option('plain', 'Yksivärinen'), option('panels', 'Sivupaneelit', 12),
    option('checks', 'Ruutukuosi', 18), option('sport', 'Urheiluraidat', 15),
  ]],
  ['helmet', 'Kypärä', [
    option('black', 'Musta kypärä', 0, '#222831'), option('rose', 'Ruusunpunainen kypärä', 70, '#bd587d'),
    option('gold', 'Kultainen kisakypärä', 145, '#bc8c30'),
    option('sport', 'Tummansininen tuuletettu urheilukypärä', 110, '#263e60'),
    option('skull', 'Pyöreä maastokypärä', 100, '#526b45'),
    option('wide', 'Leveälippainen kermavalkoinen kypärä', 125, '#ddd1b9'),
  ]],
  ['boots', 'Saappaat', [
    option('brown', 'Ruskeat saappaat', 0, '#3a2a20'), option('black', 'Mustat saappaat', 90, '#212633'),
  ]],
  ['saddle', 'Satula', [
    option('brown', 'Ruskea satula', 0, '#a0522d'), option('black', 'Musta satula', 450, '#2d2930'),
    option('cognac', 'Konjakinruskea kisasatula', 750, '#bc733b'),
  ]],
].map(([key, title, options]) => Object.freeze({ key, title, options: Object.freeze(options) })));

const groups = new Map(RIDER_CATALOG.map((group) => [group.key, group]));
export const riderOption = (key, id) => groups.get(key)?.options.find((o) => o.id === id);
const token = (key, id) => `${key}:${id}`;
const products = new Set(RIDER_CATALOG.flatMap(({ key, options }) => options.filter((o) => o.price).map((o) => token(key, o.id))));
export const ownsRiderOption = (owned, key, opt) => !!opt && (!opt.price || owned.includes(token(key, opt.id)));

export function normalizeWardrobe(rawLook, rawOwned) {
  const owned = Array.isArray(rawOwned) ? [...new Set(rawOwned.filter((id) => products.has(id)))] : [];
  const look = Object.fromEntries(RIDER_CATALOG.map(({ key, options }) => {
    const opt = riderOption(key, rawLook?.[key]);
    return [key, ownsRiderOption(owned, key, opt) ? opt.id : options[0].id];
  }));
  return { look, owned };
}

export function riderColors(look) {
  return Object.fromEntries(RIDER_CATALOG.map(({ key, options }) => [key, riderOption(key, look?.[key])?.color ?? options[0].color]));
}

export function buyRiderOption(owned, coins, key, id) {
  const opt = riderOption(key, id);
  if (!opt || !opt.price || ownsRiderOption(owned, key, opt) || !Number.isFinite(coins) || coins < opt.price) return null;
  return { coins: coins - opt.price, owned: [...owned, token(key, id)] };
}

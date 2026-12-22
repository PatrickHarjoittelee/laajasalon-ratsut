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
    option('violet', 'Violetti', 10, '#8a4cba'), option('pink', 'Pinkki', 10, '#dc608d'),
  ]],
  ['hairLength', 'Hiusten pituus', [
    option('short', 'Lyhyt'), option('medium', 'Puolipitkä'), option('long', 'Pitkä'),
  ]],
  ['hairStyle', 'Hiusten leikkaus ja kampaus', [
    option('straight', 'Suorat'), option('wavy', 'Laineet'), option('fringe', 'Otsatukka', 8),
    option('tied', 'Sidottu', 8),
  ]],
  ['glasses', 'Lasit', [
    option('none', 'Ei laseja'), option('clear', 'Silmälasit', 6, '#2b3240'),
    option('sun', 'Aurinkolasit', 9, '#211927'),
  ]],
  ['shirt', 'Paita', [
    option('blue', 'Sininen peruspaita', 0, '#3b6ea5'), option('red', 'Vadelmapaita', 10, '#c34b62'),
    option('mint', 'Minttupaita', 12, '#489a7e'), option('purple', 'Violetti kisapaita', 16, '#7951a0'),
  ]],
  ['pants', 'Housut', [
    option('sand', 'Hiekanväriset ratsastushousut', 0, '#e8e2d6'),
    option('navy', 'Tummansiniset ratsastushousut', 9, '#243b65'),
    option('wine', 'Viininpunaiset kisahousut', 14, '#7c3854'),
  ]],
  ['helmet', 'Kypärä', [
    option('black', 'Musta kypärä', 0, '#222831'), option('rose', 'Ruusunpunainen kypärä', 12, '#bd587d'),
    option('gold', 'Kultainen kisakypärä', 22, '#bc8c30'),
  ]],
  ['boots', 'Saappaat', [
    option('brown', 'Ruskeat saappaat', 0, '#3a2a20'), option('black', 'Mustat saappaat', 10, '#212633'),
  ]],
  ['saddle', 'Satula', [
    option('brown', 'Ruskea satula', 0, '#a0522d'), option('black', 'Musta satula', 18, '#2d2930'),
    option('cognac', 'Konjakinruskea kisasatula', 24, '#bc733b'),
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

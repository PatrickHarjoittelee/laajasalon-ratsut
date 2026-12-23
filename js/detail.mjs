// Kuvan tarkkuustasot. Etäisyydet metrejä, tiheys = osuus täydestä määrästä.
// near = tarkat puut, far = yksinkertaiset puut, thin = joka kolmas puu kaukana, bush = pensaat, grass = ruohotupsujen säde
export const DETAIL = Object.freeze({
  kevyt: { title: 'Kevyt', note: 'Vanhoille puhelimille: ei ruohotupsuja, vähemmän puita', near: 45, far: 200, thin: 480, bush: 60, grass: 0, tufts: 0, pixels: 1, fog: [140, 520] },
  normaali: { title: 'Normaali', note: 'Useimmille puhelimille ja tableteille', near: 60, far: 320, thin: 850, bush: 110, grass: 13, tufts: 2600, pixels: 1.25, fog: [180, 900] },
  tarkka: { title: 'Tarkka', note: 'Uusille puhelimille ja tietokoneelle', near: 110, far: 520, thin: 1300, bush: 180, grass: 18, tufts: 6500, pixels: 1.75, fog: [250, 1400] },
});
export const LEVELS = Object.keys(DETAIL);
export const defaultLevel = (touch) => (touch ? 'normaali' : 'tarkka');
export const lowerLevel = (level) => LEVELS[Math.max(0, LEVELS.indexOf(level) - 1)];

// Automaattinen kevennys: kun kuvia tulee alle 25 sekunnissa kahden mittausjakson ajan, laske yksi taso.
export function createFrameWatch({ window = 4, limit = 1 / 25 } = {}) {
  let time = 0, frames = 0, slow = 0;
  return (dt) => {
    if (!(dt > 0) || dt > 0.5) { time = frames = 0; return false; }     // välilehti oli taustalla tai peli latasi
    time += dt; frames++;
    if (time < window) return false;
    slow = time / frames > limit ? slow + 1 : 0;
    time = frames = 0;
    if (slow < 2) return false;
    slow = 0;
    return true;
  };
}

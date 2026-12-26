// Valikko aukeaa jo painalluksesta. Kosketusnäytöllä saman sormen nostaminen lähettää vielä klikkauksen
// siihen, mitä sormen alle ilmestyi. Hyväksy klikkaus vain, jos myös painallus osui valikkoon.
export function guardPress(el) {
  let pressed = false;
  el.addEventListener('pointerdown', () => { pressed = true; }, true);
  el.addEventListener('click', (e) => {
    const ok = pressed || !e.detail;                     // detail 0 = näppäimistö tai ruudunlukija
    pressed = false;
    if (!ok) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  return { reset() { pressed = false; } };
}

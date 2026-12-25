// Vauhdin valinta: satulassa neljä askellajia, jalan vain kaksi vauhtia.
// Jalan vaihtaminen ei muuta satulaan palatessa edellistä askellajia.
const riding = [
  { icon: 0, shade: 'walk', label: 'Kävely', short: 'Kävely' },
  { icon: 1, shade: 'trot', label: 'Ravi', short: 'Ravi' },
  { icon: 2, shade: 'canter', label: 'Laukka', short: 'Laukka' },
  { icon: 3, shade: 'gallop', label: 'Kiitolaukka', short: 'Kiito' },
];
const running = { icon: 1, shade: 'trot', label: 'Juoksu', short: 'Juoksu' };

export function speedButtonState(gait, fast = null) {
  return fast === null ? riding[gait] : fast ? running : riding[0];
}

export function nextSpeed(gait, fast = null) {
  return fast === null ? { gait: (gait + 1) % riding.length, fast } : { gait, fast: !fast };
}

export function syncSpeedButton(button, gait, fast = null) {
  const state = speedButtonState(gait, fast);
  if (!button) return state;
  button.dataset.speed = state.shade;
  button.setAttribute('aria-label', 'Vauhti: ' + state.label);
  button.querySelector('.ic').style.setProperty('--i', state.icon);
  button.querySelector('.speed-name').textContent = state.short;
  return state;
}

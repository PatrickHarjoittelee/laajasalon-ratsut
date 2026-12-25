// Manifest fullscreen is independent of the Fullscreen API: an installed
// game has no fullscreenElement, and exiting the API cannot un-install it.
export function fullscreenState(doc, win) {
  if (doc.fullscreenElement || doc.webkitFullscreenElement) return 'active';
  const display = (mode) => win.matchMedia?.(`(display-mode: ${mode})`)?.matches;
  if (display('fullscreen')) return 'installed-fullscreen';
  if ((doc.fullscreenEnabled !== false && typeof doc.documentElement.requestFullscreen === 'function') ||
      (doc.webkitFullscreenEnabled !== false && typeof doc.documentElement.webkitRequestFullscreen === 'function')) return 'available';
  if (display('standalone') || win.navigator?.standalone) return 'installed-standalone';
  return 'unavailable';
}

export function fullscreenControl(state) {
  switch (state) {
    case 'active':
      return { label: '⛶ Poistu koko näytöstä', note: 'Palaa edelliseen näyttötilaan', disabled: false };
    case 'installed-fullscreen':
      return { label: '✓ Koko näyttö käytössä', note: 'Peli avautui aloitusnäytön kuvakkeesta koko näytölle', disabled: true };
    case 'installed-standalone':
      return { label: '✓ Sovellusnäkymä', note: 'Peli avautui ilman selaimen osoiteriviä', disabled: true };
    case 'available':
      return { label: '⛶ Koko näyttö', note: 'Piilota selaimen valikot. Asenna peli aloitusnäyttöön selaimen valikosta.', disabled: false };
    default:
      return { label: 'Koko näyttö', note: 'Selain ei tue tätä painiketta. Kokeile Lisää aloitusnäyttöön selaimen valikosta.', disabled: true };
  }
}

// Call directly in a button click, before any async work, to retain user activation.
export async function toggleFullscreen(doc, win) {
  const state = fullscreenState(doc, win);
  try {
    if (state === 'active') {
      const exit = doc.exitFullscreen || doc.webkitExitFullscreen;
      if (!exit) return false;
      await exit.call(doc);
    } else if (state === 'available') {
      const root = doc.documentElement;
      const request = doc.fullscreenEnabled !== false && root.requestFullscreen
        ? root.requestFullscreen : root.webkitRequestFullscreen;
      await request.call(root);
    } else return false;
    return true;
  } catch {
    return false;
  }
}

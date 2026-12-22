// The still provides the loading screen even if playback is disabled or fails.
const screen = document.querySelector('#loading');
const clip = screen?.querySelector('video[data-src]');
if (screen && clip) {
  const lessMotion = matchMedia('(prefers-reduced-motion: reduce)');
  if (!lessMotion.matches && !navigator.connection?.saveData) {
    const stop = () => {
      clip.hidden = true;
      if (clip.hasAttribute('src')) {
        clip.pause();
        clip.removeAttribute('src');
        clip.load();
      }
    };
    const observer = new MutationObserver(() => {
      if (screen.style.display === 'none') {
        stop();
        observer.disconnect();
      }
    });
    clip.addEventListener('playing', () => {
      if (screen.style.display !== 'none' && !lessMotion.matches) clip.hidden = false;
    });
    clip.addEventListener('error', stop);
    lessMotion.addEventListener('change', () => { if (lessMotion.matches) stop(); });
    observer.observe(screen, { attributes: true, attributeFilter: ['style'] });
    clip.src = clip.dataset.src;
    // Loading the world never waits on the video or a user gesture.
    clip.play().catch(stop);
  }
}

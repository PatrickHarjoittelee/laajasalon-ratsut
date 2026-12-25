// The preference moves physical HUD elements, never the input axes.
export const normalizeSteeringSide = value => value === 'right' ? 'right' : 'left';

export function bindTouchLayout(panel, touch, initialSide) {
  const stick = panel.querySelector('#stick'), knob = stick.querySelector('i');
  let pointer = null;
  const clamp = v => Math.max(-1, Math.min(1, v));
  const move = event => {
    const rect = stick.getBoundingClientRect();
    const dx = clamp((event.clientX - rect.left - rect.width / 2) / (rect.width * 50 / 130));
    const dy = clamp((event.clientY - rect.top - rect.height / 2) / (rect.height * 50 / 130));
    touch.x = dx;
    touch.y = dy;
    knob.style.transform = `translate(${dx * rect.width * 38 / 130}px, ${dy * rect.height * 38 / 130}px)`;
  };
  function reset() {
    const active = pointer;
    pointer = null;
    touch.x = touch.y = 0;
    knob.style.transform = '';
    if (active !== null && stick.hasPointerCapture(active)) stick.releasePointerCapture(active);
  }
  function finish(event) { if (event.pointerId === pointer) reset(); }
  stick.addEventListener('pointerdown', event => {
    if (pointer !== null) return;
    pointer = event.pointerId;
    stick.setPointerCapture(pointer);
    move(event);
  });
  stick.addEventListener('pointermove', event => { if (event.pointerId === pointer) move(event); });
  stick.addEventListener('pointerup', finish);
  stick.addEventListener('pointercancel', finish);
  stick.addEventListener('lostpointercapture', finish);
  function setSide(value) {
    reset(); // Don't keep steering if the layout moves during an active gesture.
    return panel.dataset.steeringSide = normalizeSteeringSide(value);
  }
  setSide(initialSide);
  return { setSide, reset };
}

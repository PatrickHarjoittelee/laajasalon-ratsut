// North is up on both maps. At heading 0, the horse faces south (+world Z),
// and the unrotated arrow points down. Negating the angle maps its tip to
// (sin(heading), cos(heading)) in canvas coordinates (east, south).
export function drawHeadingArrow(c, x, y, heading, tip, halfWidth, tail, notch, lineWidth) {
  c.save();
  c.translate(x, y);
  c.rotate(-heading);
  c.fillStyle = '#fff';
  c.strokeStyle = '#1b2a38';
  c.lineWidth = lineWidth;
  c.beginPath();
  c.moveTo(0, tip);
  c.lineTo(halfWidth, -tail);
  c.lineTo(0, -notch);
  c.lineTo(-halfWidth, -tail);
  c.closePath();
  c.stroke();
  c.fill();
  c.restore();
}

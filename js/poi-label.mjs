// Limit a world-space sign's projected width/height on narrow phone screens.
// The sprite faces the camera, so perspective size depends on view-space depth.
export function saariLabelSize(depth, fov, aspect) {
  if (!(depth > 0) || !(aspect > 0) || !(fov > 0 && fov < 180)) return null;
  const span = 2 * depth * Math.tan(fov * Math.PI / 360);
  const textureRatio = 112 / 512;
  const width = Math.min(7.5, span * aspect * .62, span * .13 / textureRatio);
  return { width, height: width * textureRatio };
}

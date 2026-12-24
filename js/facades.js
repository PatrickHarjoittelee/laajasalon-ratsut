// Julkisivut: jokainen seinämateriaali ja aukko on oma kerroksensa samassa kuvapinossa, joten kaikki talot piirretään yhdellä materiaalilla.
// Kuvan alfa kertoo, kuinka paljon talon väri sävyttää kohtaa: seinä sävyttyy, lasit ja karmit eivät.
import * as THREE from 'three';
import { OPENINGS } from './built.mjs';

export const WALLS = ['rappaus', 'puu', 'tiili', 'betoni', 'pelti'];
export const facadeLayer = (wall, opening) => Math.max(0, WALLS.indexOf(wall)) * OPENINGS.length + Math.max(0, OPENINGS.indexOf(opening));
const S = 128;

function drawWall(box, wall) {
  box(0, 0, S, S, '#f0f0f0', 1);
  if (wall === 'puu') for (let y = 0; y < S; y += 8) { box(0, y, S, 1.5, '#bdbdbd', 1); box(0, y + 1.5, S, 1.5, '#ffffff', 1); }
  if (wall === 'tiili') for (let y = 0, k = 0; y < S; y += 6.4, k++) {
    for (let x = -16; x < S; x += 16) { const v = 214 + ((x * 7 + k * 29) % 5) * 9; box(x + (k % 2) * 8 + 1, y + 1, 15, 5.4, `rgb(${v},${v},${v})`, 1); }
    box(0, y, S, 1, '#c9c5bd', 0.55);
  }
  if (wall === 'betoni') { box(0, 0, S, 2.5, '#a9a9a9', 1); box(0, 0, 2.5, S, '#a9a9a9', 1); box(6, 6, S - 10, S - 10, '#f6f6f6', 1); }
  if (wall === 'pelti') for (let x = 0; x < S; x += 10.667) { box(x, 0, 3, S, '#c6c6c6', 1); box(x + 3, 0, 2, S, '#ffffff', 1); }
}
const GLASS = '#3f566d', SHINE = '#7f9ab2', FRAME = '#f7f7f4';
function pane(box, x, y, w, h, bars = 1) {               // karmi, lasi, heijastus, pystyjaot
  box(x - 4, y - 4, w + 8, h + 8, FRAME); box(x, y, w, h, GLASS); box(x, y, w, h * 0.32, '#54708a'); box(x + 3, y + 3, w * 0.22, h * 0.5, SHINE);
  for (let i = 1; i < bars; i++) box(x + (w * i) / bars - 2, y, 4, h, FRAME);
}
const DRAW = {
  umpi() {},
  lasiseina(box) { pane(box, 5, 6, 118, 116, 3); box(4, 63, 120, 2, '#c2cbd1'); box(0, 0, 128, 4, '#aeb8bf'); },
  ikkuna(box) { pane(box, 40, 30, 48, 60, 2); box(40, 56, 48, 3, FRAME); box(32, 94, 64, 5, '#cfcfca'); },
  levea(box) { pane(box, 16, 32, 96, 56, 3); box(10, 92, 108, 5, '#cfcfca'); },
  pieni(box) { pane(box, 46, 34, 36, 26, 1); },
  parveke(box) {
    box(8, 10, 112, 118, '#8d9297'); box(8, 10, 112, 10, '#5f6468');                       // syvennys ja katon varjo
    pane(box, 20, 28, 38, 84, 1); pane(box, 68, 28, 40, 60, 1);
    box(4, 76, 120, 46, '#d7dde0', 0.35); for (let x = 8; x < 122; x += 12) box(x, 76, 2, 46, '#9aa3a8'); box(2, 72, 124, 5, '#f1f1ee'); box(2, 120, 124, 8, '#b9bab6');
  },
  ovi(box) {
    box(38, 30, 52, 98, FRAME); box(43, 36, 42, 92, '#7a4b34'); box(49, 44, 30, 28, GLASS); box(52, 47, 8, 20, SHINE); box(49, 80, 30, 38, '#6a3f2b'); box(78, 80, 4, 8, '#e6d9a8');
    box(28, 122, 72, 6, '#a5a39c');
  },
  nayteikkuna(box) { box(4, 14, 120, 16, '#35506b', 0.25); pane(box, 8, 36, 112, 82, 3); box(12, 92, 104, 22, '#8fa6b5'); },
  autotalli(box) { box(14, 24, 100, 104, FRAME); box(19, 30, 90, 98, '#cfd2d2'); for (let y = 46; y < 124; y += 16) box(19, y, 90, 2.5, '#9fa4a6'); box(28, 34, 72, 9, GLASS); },
};

function facadeTexture() {
  const layers = WALLS.length * OPENINGS.length, data = new Uint8Array(S * S * 4 * layers);
  const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c.getContext('2d', { willReadFrequently: true }); };
  const color = canvas(), mask = canvas();
  const box = (x, y, w, h, fill, tint = 0) => {
    color.fillStyle = fill; color.fillRect(x, y, w, h);
    const v = Math.round(tint * 255); mask.fillStyle = `rgb(${v},${v},${v})`; mask.fillRect(x, y, w, h);
  };
  for (const wall of WALLS) for (const opening of OPENINGS) {
    drawWall(box, wall); DRAW[opening](box);
    const c = color.getImageData(0, 0, S, S).data, m = mask.getImageData(0, 0, S, S).data, at = facadeLayer(wall, opening) * S * S * 4;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const from = (y * S + x) * 4, to = at + ((S - 1 - y) * S + x) * 4;                     // kuvan alareuna = v 0
      data[to] = c[from]; data[to + 1] = c[from + 1]; data[to + 2] = c[from + 2]; data[to + 3] = m[from];
    }
  }
  const t = new THREE.DataArrayTexture(data, S, S, layers);
  t.format = THREE.RGBAFormat; t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

export function facadeMaterial() {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const uniform = { value: facadeTexture() };
  material.onBeforeCompile = (s) => {
    s.uniforms.uFacades = uniform;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float facade; varying vec3 vFacade;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFacade = vec3(uv, facade);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nprecision highp sampler2DArray;\nuniform sampler2DArray uFacades; varying vec3 vFacade;')
      .replace('#include <color_fragment>', 'vec4 facadeTexel = texture(uFacades, vec3(vFacade.xy, floor(vFacade.z + 0.5))); diffuseColor.rgb *= facadeTexel.rgb * mix(vec3(1.0), vColor.rgb, facadeTexel.a);');
  };
  return material;
}

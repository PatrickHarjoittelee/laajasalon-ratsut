import * as THREE from 'three';

// R: water coverage. G: estimated distance from dry land, capped at about 30 m.
// Computed once from the terrain's source pixels. No offscreen reflection rendering.
export function shoreMaskData(width, height, isWater, metersPerPixel) {
  const size = width * height;
  const limit = Math.max(3, Math.min(255, Math.ceil(30 * 3 / metersPerPixel)));
  const distance = new Uint8Array(size);
  const pixels = new Uint8Array(size * 2);
  for (let j = 0, k = 0; j < height; j++) {
    for (let i = 0; i < width; i++, k++) {
      if (!isWater(i, j)) continue;
      pixels[2 * k] = 255;
      distance[k] = limit;
    }
  }
  for (let j = 0, k = 0; j < height; j++) {
    for (let i = 0; i < width; i++, k++) {
      if (!distance[k]) continue;
      let d = distance[k];
      if (i > 0) d = Math.min(d, distance[k - 1] + 3);
      if (j > 0) {
        d = Math.min(d, distance[k - width] + 3);
        if (i > 0) d = Math.min(d, distance[k - width - 1] + 4);
        if (i + 1 < width) d = Math.min(d, distance[k - width + 1] + 4);
      }
      distance[k] = d;
    }
  }
  for (let j = height - 1, k = size - 1; j >= 0; j--) {
    for (let i = width - 1; i >= 0; i--, k--) {
      if (!distance[k]) continue;
      let d = distance[k];
      if (i + 1 < width) d = Math.min(d, distance[k + 1] + 3);
      if (j + 1 < height) {
        d = Math.min(d, distance[k + width] + 3);
        if (i > 0) d = Math.min(d, distance[k + width - 1] + 4);
        if (i + 1 < width) d = Math.min(d, distance[k + width + 1] + 4);
      }
      distance[k] = d;
      pixels[2 * k + 1] = Math.round(d * 255 / limit);
    }
  }
  return pixels;
}

// Pelialueella pinta on ruudukkona: yksi 40 km:n kolmio pyöristyisi näytönohjaimella niin,
// että vesi piirtyisi läheltä katsottuna matalien laiturien ja kahlaavan hevosen päälle.
export function waterPlane(outer = 20000, inner = 4800, step = 160) {
  const line = [-outer, -10000]; for (let v = -inner; v <= inner; v += step) line.push(v); line.push(10000, outer);
  const k = line.length, pos = new Float32Array(k * k * 3), normal = new Float32Array(k * k * 3), idx = [];
  for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) { const a = j * k + i; pos.set([line[i], line[j], 0], a * 3); normal[a * 3 + 2] = 1; if (i && j) idx.push(a - k - 1, a - k, a - 1, a - k, a, a - 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal, 3)); g.setIndex(idx);
  return g;
}

export function makeWater({ width, height, isWater, minX, maxN, metersPerPixel, lite = false }) {
  const pixels = shoreMaskData(width, height, isWater, metersPerPixel);
  const mask = new THREE.DataTexture(pixels, width, height, THREE.RGFormat);
  mask.minFilter = mask.magFilter = THREE.LinearFilter;
  mask.needsUpdate = true;
  const uniforms = THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {
    shoreMap: { value: null },
    mapOrigin: { value: new THREE.Vector2(minX, -maxN) },
    inverseExtent: { value: new THREE.Vector2(1 / (width * metersPerPixel), 1 / (height * metersPerPixel)) },
    elapsed: { value: 0 },
    sunlight: { value: new THREE.Vector3(0.35, 0.7, 0.5).normalize() },
    daylight: { value: 1 },
    deepColor: { value: new THREE.Color('#22527a') },
    shoreColor: { value: new THREE.Color('#78b8ae') },
    nightColor: { value: new THREE.Color('#172e47') },
  }]);
  uniforms.shoreMap.value = mask;
  const material = new THREE.ShaderMaterial({
    uniforms, fog: true, transparent: true, depthWrite: false,   // roiskeet eivät leikkaudu vedenpintaan
    defines: lite ? { WATER_LITE: 1 } : {},
    vertexShader: `
      varying vec3 waterWorld;
      #include <fog_pars_vertex>
      void main() {
        waterWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `
      varying vec3 waterWorld;
      uniform sampler2D shoreMap;
      uniform vec2 mapOrigin, inverseExtent;
      uniform float elapsed, daylight;
      uniform vec3 sunlight, deepColor, shoreColor, nightColor;
      #include <fog_pars_fragment>
      void main() {
        vec2 p = waterWorld.xz;
        vec2 uv = (p - mapOrigin) * inverseExtent;
        float depth = 1.0;
        if (all(greaterThanEqual(uv, vec2(0.0))) && all(lessThan(uv, vec2(1.0)))) {
          vec2 coast = texture2D(shoreMap, uv).rg;
          // Draw underneath dry terrain too: the depth buffer hides that part.
          // The overlap closes shoreline cracks where the sea sits below the ground mesh.
          depth = coast.r < 0.5 ? 0.0 : coast.g;
        }
        float a = dot(p, vec2(0.40, 0.58)) - elapsed * 0.78;
        float b = dot(p, vec2(-0.88, 0.26)) + elapsed * 0.54;
        a += 0.45 * sin(dot(p, vec2(0.055, -0.105)) + elapsed * 0.17);
        float fade = 1.0 - smoothstep(0.22, 1.35, max(fwidth(a), fwidth(b)));
        vec2 slope = vec2(0.40, 0.58) * (0.18 * cos(a)) + vec2(-0.88, 0.26) * (0.065 * cos(b));
        float ripples = 0.011 * sin(a) + 0.008 * sin(b);
        #ifndef WATER_LITE
          float c = dot(p, vec2(0.92, 0.97)) - elapsed * 1.02;
          float fine = 1.0 - smoothstep(0.16, 0.95, fwidth(c));
          slope += vec2(0.92, 0.97) * (0.038 * cos(c) * fine);
          ripples += 0.008 * sin(c) * fine;
        #endif
        vec3 n = normalize(vec3(-slope.x * fade, 1.0, -slope.y * fade));
        vec3 viewDir = normalize(cameraPosition - waterWorld);
        vec3 halfDir = normalize(sunlight + viewDir);
        float sheen = pow(max(dot(n, halfDir), 0.0), 22.0) * 0.13;
        float edge = 1.0 - smoothstep(0.012, 0.66, depth);
        float grazing = 1.0 - clamp(dot(viewDir, n), 0.0, 1.0);
        vec3 tint = mix(deepColor, shoreColor, 0.79 * edge);
        tint = mix(tint, vec3(0.20, 0.34, 0.44), 0.30 * grazing * grazing);
        vec3 color = mix(nightColor * (0.87 + edge * 0.28), tint, daylight);
        color += vec3(ripples * fade * (0.20 + 0.80 * daylight) + sheen * daylight);
        // Rantavaahto huuhtoo edestakaisin, ja matalassa pohja näkyy läpi
        float wash = 0.054 + 0.003 * sin(elapsed * 0.9 + dot(p, vec2(0.11, 0.17))) + 0.002 * sin(dot(p, vec2(1.9, -1.3)) + elapsed);
        float foam = 1.0 - smoothstep(0.002, 0.009, abs(depth - wash));
        color = mix(color, vec3(0.86, 0.93, 0.94) * mix(0.30, 1.0, daylight), 0.42 * foam);
        float clear = mix(0.46, 1.0, smoothstep(0.06, 0.29, depth));
        // Rantapenkereen raosta näkyy multaa, ei taivasta
        if (depth <= 0.0) { color = vec3(0.20, 0.16, 0.09) * mix(0.25, 1.0, daylight); clear = 1.0; }
        gl_FragColor = vec4(max(color, vec3(0.0)), max(clear, foam * 0.75));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        #include <fog_fragment>
      }`,
  });
  return {
    material, mask, pixels,
    update(timeSeconds, lightDir, day = 1) {
      uniforms.elapsed.value = timeSeconds;
      if (lightDir) uniforms.sunlight.value.copy(lightDir);
      uniforms.daylight.value = THREE.MathUtils.clamp(day, 0, 1);
    },
  };
}

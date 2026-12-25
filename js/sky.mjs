// A single camera-centred sky dome: no additional lights, weather geometry,
// per-frame allocations or network assets. Cloud detail is baked once into a
// small seamless data texture, then gently advected by the shader.
import * as THREE from 'three';

const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const dir = (el, az) => [Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)];

// Keep the game's existing Helsinki solar clock. The night moon is a
// deliberately stylized full moon, not an astronomical phase/position model.
export function skyState(date = new Date(), alwaysDay = false) {
  const lat = 60.17 * Math.PI / 180;
  const doy = Math.floor((date - new Date(Date.UTC(date.getUTCFullYear(), 0, 0))) / 86400000);
  const dec = -23.44 * Math.cos(2 * Math.PI / 365 * (doy + 10)) * Math.PI / 180;
  const solarH = date.getUTCHours() + date.getUTCMinutes() / 60 + 25.05 / 15;
  const ha = (solarH - 12) * 15 * Math.PI / 180;
  const actual = Math.asin(Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(ha));
  const az = Math.atan2(Math.sin(ha), Math.cos(ha) * Math.sin(lat) - Math.tan(dec) * Math.cos(lat)) + Math.PI;
  const el = alwaysDay ? 0.62 : actual, elDeg = el * 180 / Math.PI;
  const daylight = smooth(-7, 8, elDeg), dusk = Math.max(0, 1 - Math.abs(elDeg - 2) / 9);
  // Keep the decorative discs within the riding camera's accessible sky.
  // The actual solar elevation still controls the clock and world lighting.
  const moonEl = 0.07 + 0.105 * smooth(0, 1, -actual);
  const visualSunEl = Math.min(el, alwaysDay ? 0.22 : 0.34);
  return { el, elDeg, daylight, dusk, sun: dir(visualSunEl, az), sunLight: dir(el, az), moon: dir(moonEl, az + Math.PI),
    sunVisibility: smooth(-1.3, 0.6, elDeg), moonVisibility: alwaysDay ? 0 : 1 - smooth(-8, -1, elDeg) };
}

const mix = (a,b,t) => a+(b-a)*t;
const hash = (x,y) => {
  let h = Math.imul(x+137,374761393) ^ Math.imul(y+271,668265263);
  h = Math.imul(h ^ (h>>>13),1274126177); return ((h^(h>>>16))>>>0)/4294967295;
};
function noise(u,v,n) {
  const x = u*n, y = v*n, ix = Math.floor(x), iy = Math.floor(y);
  const s = smooth(0,1,x-ix), t = smooth(0,1,y-iy), wrap = k => ((k%n)+n)%n;
  const a=hash(wrap(ix),wrap(iy)), b=hash(wrap(ix+1),wrap(iy)), c=hash(wrap(ix),wrap(iy+1)), d=hash(wrap(ix+1),wrap(iy+1));
  return mix(mix(a,b,s),mix(c,d,s),t);
}
// Puffy cloud clusters, rounded coarse shapes, wispy fine edges. Repeat in
// both dimensions, including sampling across the final texel with mipmaps.
export function cloudSample(u,v) {
  const warp = noise(u+0.27,v+0.38,4)-0.5;
  u+=warp*0.075; v-=warp*0.055;
  const body=.45*noise(u,v,6)+.25*noise(u,v,12)+.15*noise(u,v,24)+.10*noise(u,v,48)+.05*noise(u,v,96);
  const opacity=smooth(0.475,0.555,body);
  const solid=smooth(0.49,0.70,body);
  const raised=noise(u-0.017,v-0.025,12)-noise(u+0.017,v+0.025,12);
  const detail=noise(u-0.006,v-0.009,48)-noise(u+0.006,v+0.009,48);
  const shade=clamp(0.24+0.65*solid+0.40*raised+0.15*detail,0,1);
  return [opacity,shade];
}
export function cloudTexture(size = 256) {
  const data = new Uint8Array(size*size*4);
  for(let y=0;y<size;y++) for(let x=0;x<size;x++) {
    const [a,b]=cloudSample((x+0.5)/size,(y+0.5)/size), i=(y*size+x)*4;
    data[i]=Math.round(a*255); data[i+1]=Math.round(b*255); data[i+3]=255;
  }
  const texture=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.magFilter=THREE.LinearFilter; texture.minFilter=THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps=true; texture.needsUpdate=true;
  return texture;
}

export const SKY_FRAGMENT = `
uniform vec3 top, bottom, sunDir, moonDir, moonRight, moonUp;
uniform vec3 cloudDayLit, cloudDayShade, cloudNightLit, cloudNightShade, cloudDusk;
uniform float daylight, dusk, sunVisibility, moonVisibility;
uniform vec2 cloudOffset;
uniform sampler2D clouds;
varying vec3 vP;
void main(){
  vec3 ray=normalize(vP);
  float t=clamp(ray.y*1.5,0.0,1.0);
  vec3 color=mix(bottom,top,pow(t,0.65));
  float sunDot=clamp(dot(ray,sunDir),-1.0,1.0);
  float moonDot=clamp(dot(ray,moonDir),-1.0,1.0);
  // Small distinct discs and much wider soft glows, not giant opaque sprites.
  float sunDisc=smoothstep(0.99956,0.99976,sunDot)*sunVisibility;
  float sunHalo=exp(-max(0.0,1.0-sunDot)*115.0)*sunVisibility;
  float moonDisc=smoothstep(0.99954,0.99974,moonDot)*moonVisibility;
  float moonHalo=exp(-max(0.0,1.0-moonDot)*150.0)*moonVisibility;
  color+=vec3(0.60,0.34,0.11)*sunHalo+vec3(0.085,0.13,0.23)*moonHalo;
  color=mix(color,vec3(1.0,0.86,0.60),sunDisc);
  if(moonDisc>0.0){
    vec2 m=vec2(dot(ray,moonRight),dot(ray,moonUp))/0.026;
    float maria=0.16*exp(-dot(m-vec2(-0.31,0.22),m-vec2(-0.31,0.22))*7.0)
      +0.19*exp(-dot(m-vec2(0.33,-0.16),m-vec2(0.33,-0.16))*9.0)
      +0.12*exp(-dot(m-vec2(-0.16,-0.42),m-vec2(-0.16,-0.42))*16.0);
    color=mix(color,vec3(0.79,0.86,0.98)*(1.0-maria),moonDisc);
  }
  // A virtual horizontal cloud deck. Fade near the horizon rather than
  // stretching a texture into the ground. Clouds pass in FRONT of discs.
  vec2 uv=ray.xz/(max(ray.y,0.0)+0.23)*0.24+cloudOffset;
  vec2 cloud=texture2D(clouds,uv).rg;
  float cloudAlpha=cloud.r*smoothstep(-0.015,0.13,ray.y)*0.94;
  // Leave the bright disc readable through even the thickest stylized cloud.
  cloudAlpha*=1.0-0.42*max(sunDisc,moonDisc);
  vec3 dayCloud=mix(cloudDayShade,cloudDayLit,cloud.g);
  vec3 nightCloud=mix(cloudNightShade,cloudNightLit,cloud.g);
  vec3 tint=mix(nightCloud,dayCloud,daylight);
  tint=mix(tint,cloudDusk,dusk*0.35);
  tint+=vec3(0.23,0.13,0.06)*sunHalo*cloud.g+vec3(0.07,0.10,0.18)*moonHalo*cloud.g;
  color=mix(color,tint,cloudAlpha);
  gl_FragColor=linearToOutputTexel(vec4(clamp(color,0.0,1.0),1.0));
}`;

export function createSky(scene) {
  const color = x => ({value:new THREE.Color(x)});
  const vec = () => ({value:new THREE.Vector3()});
  const uniforms={top:color('#4f90cf'),bottom:color('#cfe6f2'),sunDir:vec(),moonDir:vec(),moonRight:vec(),moonUp:vec(),
    cloudDayLit:color('#fffaf0'),cloudDayShade:color('#849bac'),cloudNightLit:color('#586b87'),cloudNightShade:color('#1d2b45'),cloudDusk:color('#f4ba9e'),
    daylight:{value:1},dusk:{value:0},sunVisibility:{value:0},moonVisibility:{value:0},cloudOffset:{value:new THREE.Vector2(.29,.64)},clouds:{value:cloudTexture()}};
  const material=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:false,uniforms,
    vertexShader:'varying vec3 vP; void main(){ vP=position; gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.0); }', fragmentShader:SKY_FRAGMENT});
  const mesh=new THREE.Mesh(new THREE.SphereGeometry(3000,24,12),material);
  mesh.name='Aurinko, kuu ja pilvet'; mesh.renderOrder=-2; mesh.frustumCulled=false; scene.add(mesh);
  const up=new THREE.Vector3(0,1,0);
  return {mesh, update(state,horizon,top){
    uniforms.top.value.copy(top); uniforms.bottom.value.copy(horizon);
    uniforms.sunDir.value.fromArray(state.sun); uniforms.moonDir.value.fromArray(state.moon);
    uniforms.moonRight.value.crossVectors(up,uniforms.moonDir.value).normalize();
    uniforms.moonUp.value.crossVectors(uniforms.moonDir.value,uniforms.moonRight.value).normalize();
    for(const k of ['daylight','dusk','sunVisibility','moonVisibility']) uniforms[k].value=state[k];
  },follow(position,seconds){
    mesh.position.copy(position);
    uniforms.cloudOffset.value.set((.29+seconds*.0016)%1,(.64+seconds*.0007)%1);
  }};
}

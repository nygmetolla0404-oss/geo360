import * as THREE from 'three';

// ---------- seeded random + gradient noise ----------
export function rng(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
const P = new Uint8Array(512);
(function () {
  const r = rng(1337), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) P[i] = p[i & 255];
})();
const G = [[1,1],[-1,1],[1,-1],[-1,-1],[1,0],[-1,0],[0,1],[0,-1]];
const fade = t => t * t * t * (t * (t * 6 - 15) + 10);
export function noise2(x, y) {
  const X = Math.floor(x), Y = Math.floor(y), xf = x - X, yf = y - Y, xi = X & 255, yi = Y & 255;
  const g = (h, dx, dy) => { const v = G[h & 7]; return v[0] * dx + v[1] * dy; };
  const u = fade(xf), v = fade(yf);
  const a = g(P[P[xi] + yi], xf, yf), b = g(P[P[xi + 1] + yi], xf - 1, yf);
  const c = g(P[P[xi] + yi + 1], xf, yf - 1), d = g(P[P[xi + 1] + yi + 1], xf - 1, yf - 1);
  return (a + u * (b - a) + v * (c + u * (d - c) - (a + u * (b - a)))) * 0.7071;
}
export function fbm(x, y, oct = 4, lac = 2, gain = 0.5) {
  let s = 0, a = 1, f = 1, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f); n += a; a *= gain; f *= lac; }
  return s / n;
}
export function ridged(x, y, oct = 5) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(noise2(x * f, y * f) * 1.6); s += n * n * a; a *= 0.5; f *= 2.03; }
  return s;
}
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------- materials ----------
const cache = new Map();
export function mat(color, o = {}) {
  const k = color + JSON.stringify(o);
  if (cache.has(k)) return cache.get(k);
  const m = new THREE.MeshStandardMaterial({ color, roughness: o.r ?? 0.8, metalness: o.m ?? 0, flatShading: !!o.flat,
    emissive: o.e ?? 0x000000, emissiveIntensity: o.ei ?? 1, transparent: !!o.t, opacity: o.op ?? 1, side: o.ds ? THREE.DoubleSide : THREE.FrontSide,
    map: o.map || null, vertexColors: !!o.vc, depthWrite: o.dw ?? true });
  cache.set(k, m);
  return m;
}
export function canvasTex(w, h, draw, repeat) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}
export function box(w, h, d, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o;
}
export function cyl(rt, rb, h, m, seg = 16, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; return o;
}
export function sph(r, m, x = 0, y = 0, z = 0, ws = 24, hs = 16) {
  const o = new THREE.Mesh(new THREE.SphereGeometry(r, ws, hs), m); o.position.set(x, y, z); o.castShadow = true; return o;
}
export function shadowAll(o, cast = true, recv = true) { o.traverse(c => { if (c.isMesh) { c.castShadow = cast; c.receiveShadow = recv; } }); return o; }

// sky dome with gradient + sun glow
export function makeSky(top = '#1d5fd6', mid = '#7fc2ff', bottom = '#dff3ff', sunDir = new THREE.Vector3(0.4, 0.6, 0.3), radius = 4000) {
  const g = new THREE.SphereGeometry(radius, 32, 16);
  const m = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(top) }, mid: { value: new THREE.Color(mid) }, bot: { value: new THREE.Color(bottom) }, sun: { value: sunDir.clone().normalize() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `uniform vec3 top,mid,bot,sun; varying vec3 vP;
      void main(){ float h=vP.y; vec3 c = h>0.0 ? mix(mid,top,pow(clamp(h,0.,1.),0.6)) : mix(mid,bot,clamp(-h*4.,0.,1.));
      float s = max(dot(normalize(vP),sun),0.); c += vec3(1.,.9,.7)*pow(s,400.)*2. + vec3(1.,.85,.6)*pow(s,8.)*.25;
      gl_FragColor = vec4(c,1.); }` });
  const mesh = new THREE.Mesh(g, m); mesh.renderOrder = -10; mesh.frustumCulled = false;
  return mesh;
}

// animated water material
export function waterMaterial(color = '#1f7fd1', deep = '#0b3b8a', opacity = 0.9) {
  const m = new THREE.ShaderMaterial({ transparent: true, fog: true,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { t: { value: 0 }, c1: { value: new THREE.Color(color) }, c2: { value: new THREE.Color(deep) }, op: { value: opacity }, sun: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() } }]),
    vertexShader: `uniform float t; varying vec3 vW; varying vec3 vN;
      #include <fog_pars_vertex>

      void main(){ vec3 p = position; vec4 wp = modelMatrix*vec4(p,1.);
        float w = sin(wp.x*.08+t*1.2)*.25 + cos(wp.z*.07+t*.9)*.25 + sin((wp.x+wp.z)*.15+t*2.)*.12;
        wp.y += w*0.4; vW = wp.xyz;
        vec4 mvPosition = viewMatrix*wp; gl_Position = projectionMatrix*mvPosition;
        #include <fog_vertex>
      }`,
    fragmentShader: `uniform float t,op; uniform vec3 c1,c2,sun; varying vec3 vW;
      #include <fog_pars_fragment>

      float h(vec2 p){ return sin(p.x*.35+t*1.5+sin(p.y*.13))*cos(p.y*.31-t*1.1+sin(p.x*.11))+sin((p.x-p.y*.7)*.6+t*2.3)*.5+sin(p.x*1.3+p.y*1.7-t*3.)*.25+sin(p.y*2.1-p.x*.9+t*2.)*.15; }
      void main(){ vec2 p = vW.xz; float e=.4; vec3 n = normalize(vec3(h(p-vec2(e,0.))-h(p+vec2(e,0.)), 4.5, h(p-vec2(0.,e))-h(p+vec2(0.,e))));
        vec3 v = normalize(cameraPosition - vW); float fr = pow(1.-max(dot(n,v),0.),3.);
        vec3 col = mix(c2,c1,.55+.45*n.y); col = mix(col, vec3(.75,.9,1.), fr*.6);
        vec3 r = reflect(-sun,n); col += vec3(1.,.95,.8)*pow(max(dot(r,v),0.),90.)*1.6;
        gl_FragColor = vec4(col, op);
        #include <fog_fragment>
      }` });
  m.isWater = true;
  return m;
}

export function disposeTree(o) {
  // geometries only: materials/textures are cached and shared between scenes
  o.traverse(c => { if (c.geometry && !c.geometry.userData.shared) c.geometry.dispose(); });
}

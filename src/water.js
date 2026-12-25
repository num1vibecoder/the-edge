import * as THREE from 'three';
import { clamp, mulberry, smooth } from './util.js';
import { landDist, openness, GAPS } from './layout.js';

/* ---- waves: the same eight sines on CPU (buoyancy) and GPU (surface) ---- */
const wr = mulberry(12), LAM = [67, 45, 31, 22.5, 15.5, 10.8, 7.4, 5.2], AMP = [.30, .23, .17, .115, .075, .048, .032, .021];
const WAVES = LAM.map((l, i) => { const a = 2.25 + (wr() - .5) * (1.1 + i * .22), k = Math.PI * 2 / l; return { x: Math.cos(a) * k, z: Math.sin(a) * k, a: AMP[i], w: Math.sqrt(9.81 * k) * .82, p: wr() * 6.28 }; });
export const SEA = { state: 1, time: 0 };
export const waveMask = (x, z) => smooth(0, 75, -z) * (.12 + .88 * openness(x, z));
export function seaHeight(x, z, t = SEA.time) { const m = waveMask(x, z) * SEA.state; if (m < .002) return 0; let h = 0; for (const w of WAVES) h += w.a * Math.sin(w.x * x + w.z * z - w.w * t + w.p); return h * m; }
export const LIP = 6;
/** surface profile over the lip: distance along the flow -> [z, y] */
export function lipProfile(s) { if (s <= 0) return [s, 0]; const q = LIP * Math.PI / 2; if (s < q) { const a = s / LIP; return [LIP * Math.sin(a), -LIP * (1 - Math.cos(a))]; } const d = s - q; return [LIP + d * .035, -LIP - d]; }
/** water height under a point that may be past the lip */
export function lipY(z) { if (z <= 0) return 0; if (z < LIP) return -LIP * (1 - Math.sqrt(Math.max(0, 1 - (z / LIP) ** 2))); return -999; }

/* ---- textures ---- */
function tileNoise(S, cells, oct, r, ridged) {
  const out = new Float32Array(S * S); let amp = 1, tot = 0;
  for (let o = 0; o < oct; o++) {
    const n = cells << o, L = Float32Array.from({ length: n * n }, () => r());
    for (let y = 0; y < S; y++) { const fy = y / S * n, yi = fy | 0; let v = fy - yi; v = v * v * v * (v * (v * 6 - 15) + 10); const y0 = yi % n * n, y1 = (yi + 1) % n * n; for (let x = 0; x < S; x++) { const fx = x / S * n, xi = fx | 0; let u = fx - xi; u = u * u * u * (u * (u * 6 - 15) + 10); const x0 = xi % n, x1 = (xi + 1) % n; let q = (L[y0 + x0] * (1 - u) + L[y0 + x1] * u) * (1 - v) + (L[y1 + x0] * (1 - u) + L[y1 + x1] * u) * v; if (ridged) q = 1 - Math.abs(q * 2 - 1); out[y * S + x] += q * amp; } } tot += amp; amp *= .55;
  }
  for (let i = 0; i < out.length; i++) out[i] /= tot; return out;
}
function noiseTex() {
  const S = 512, r = mulberry(77), a = tileNoise(S, 8, 6, r), b = tileNoise(S, 16, 5, r, true), d = new Uint8Array(S * S * 4), c = new Float32Array(S * S).fill(9);
  const n = 22, P = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) P.push([(x + r()) / n * S, (y + r()) / n * S]);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const cx = x / S * n | 0, cy = y / S * n | 0; let m = 1e9, m2 = 1e9; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const p = P[((cy + j + n) % n) * n + (cx + i + n) % n]; let dx = Math.abs(p[0] - x), dy = Math.abs(p[1] - y); dx = Math.min(dx, S - dx); dy = Math.min(dy, S - dy); const q = Math.hypot(dx, dy); if (q < m) { m2 = m; m = q; } else if (q < m2) m2 = q; } c[y * S + x] = clamp((m2 - m) / 12); }
  for (let i = 0; i < S * S; i++) { d[i * 4] = clamp((a[i] - .5) * 1.9 + .5) * 255; d[i * 4 + 1] = clamp(b[i] * 1.25 - .15) * 255; d[i * 4 + 2] = c[i] * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true; return t;
}
function rippleTex() { // rg = slope, b = height
  const S = 256, r = mulberry(31), W = []; for (let i = 0; i < 84; i++) { const m = 3 + Math.pow(r(), 1.25) * 30, a = 2.25 + (r() - .5) * 3.4, kx = Math.round(Math.cos(a) * m), ky = Math.round(Math.sin(a) * m), k = Math.hypot(kx, ky) || 1; W.push([kx, ky, r() * 6.28, Math.pow(k, -.82)]); }
  const h = new Float32Array(S * S), sx = new Float32Array(S * S), sy = new Float32Array(S * S); let mx = 0;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { let q = 0, u = 0, v = 0; for (const w of W) { const p = (w[0] * x + w[1] * y) / S * 6.28318 + w[2], c = Math.cos(p) * w[3]; q += Math.sin(p) * w[3]; u += c * w[0]; v += c * w[1]; } const i = y * S + x; h[i] = q; sx[i] = u; sy[i] = v; mx = Math.max(mx, Math.abs(u), Math.abs(v)); }
  const d = new Uint8Array(S * S * 4); for (let i = 0; i < S * S; i++) { d[i * 4] = (sx[i] / mx * .5 + .5) * 255; d[i * 4 + 1] = (sy[i] / mx * .5 + .5) * 255; d[i * 4 + 2] = clamp(h[i] * .3 + .5) * 255; d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 16; t.needsUpdate = true; return t;
}
const SH = { x0: -1800, w: 3600, z0: -1800, h: 1800, W: 1024, H: 512 };
function shoreTex() { const d = new Uint8Array(SH.W * SH.H * 4); for (let y = 0; y < SH.H; y++) for (let x = 0; x < SH.W; x++) { const X = SH.x0 + (x + .5) / SH.W * SH.w, Z = SH.z0 + (y + .5) / SH.H * SH.h, i = (y * SH.W + x) * 4; d[i] = clamp(landDist(X, Z) / 60 * .8 + .2) * 255; d[i + 1] = openness(X, Z) * 255; d[i + 3] = 255; } const t = new THREE.DataTexture(d, SH.W, SH.H); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }

/* ---- interactive wake: foam, aeration and a little wave equation, in a map that follows the player ---- */
const MAXS = 28;
export class Wake {
  constructor(renderer, res = 1024, size = 460) {
    this.r = renderer; this.res = res; this.size = size; const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, depthBuffer: false };
    this.a = new THREE.WebGLRenderTarget(res, res, o); this.b = this.a.clone(); this.c = new THREE.Vector2(0, -300); this.stamps = []; this.acc = 0; this.A = Array.from({ length: MAXS }, () => new THREE.Vector4()); this.B = Array.from({ length: MAXS }, () => new THREE.Vector4());
    this.mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: { tP: { value: null }, uShift: { value: new THREE.Vector2() }, uC: { value: this.c }, uS: { value: size }, uPx: { value: 1 / res }, uN: { value: 0 }, uA: { value: this.A }, uB: { value: this.B }, uDt: { value: 1 / 60 }, uT: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
      fragmentShader: `varying vec2 vUv; uniform sampler2D tP; uniform vec2 uShift, uC; uniform float uS, uPx, uDt, uT; uniform int uN; uniform vec4 uA[${MAXS}], uB[${MAXS}];
      float hash(vec2 p){ return fract(sin(dot(floor(p*3.), vec2(12.9898,78.233)) + floor(uT*20.))*43758.5453); }
      void main(){ vec2 u = vUv + uShift; vec2 P = uC + (vUv - .5) * uS; vec4 q = texture2D(tP, u);
        float d = max(0., -P.y); float cur = .55 + 1.2*exp(-d/170.) + 4.6*exp(-d/34.); vec2 back = u - vec2(0., cur * uDt / uS); vec4 f = texture2D(tP, back);
        float n = texture2D(tP, u + vec2(uPx,0.)).b + texture2D(tP, u - vec2(uPx,0.)).b + texture2D(tP, u + vec2(0.,uPx)).b + texture2D(tP, u - vec2(0.,uPx)).b;
        float h = q.b * 2. - q.a + .16 * (n - 4. * q.b); h = mix(h, n * .25, .012) * .991; float foam = f.r * .9925, aer = f.g * .9965;
        for (int i = 0; i < ${MAXS}; i++) { if (i >= uN) break; vec4 a = uA[i], b = uB[i]; vec2 r = P - a.xy; float al = dot(r, a.zw), si = r.x * a.w - r.y * a.z; float e = length(vec2(al / b.x, si / b.y)); float m = smoothstep(1., .35, e); if (m <= 0.) continue; float g = .45 + .9 * hash(P + a.xy); foam = max(foam, foam + m * max(b.z, 0.) * g * .12); aer = max(aer, min(1., aer + m * b.z * .06)); h += m * b.w * .02 * (al > 0. ? 1. : -.55); }
        vec2 e2 = smoothstep(vec2(.5), vec2(.46), abs(vUv - .5)); float ed = e2.x * e2.y; gl_FragColor = vec4(min(foam, 1.4) * ed, aer * ed, clamp(h, -1.5, 1.5) * ed, q.b * ed); }` });
    this.scene = new THREE.Scene(); this.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.mat)); this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }
  /** elliptical stamp: foam 0..1, push = bow wave strength */
  stamp(x, z, hx, hz, len, wid, foam, push = 0) { if (this.stamps.length < MAXS && Math.abs(x - this.c.x) < this.size * .5 && Math.abs(z - this.c.y) < this.size * .5) this.stamps.push([x, z, hx, hz, len, wid, foam, push]); }
  update(dt, fx, fz, t) {
    this.acc = Math.min(this.acc + dt, .05); if (this.acc < 1 / 60) { this.stamps.length = 0; return; }
    const px = this.size / this.res, nx = Math.round(fx / px) * px, nz = Math.round(fz / px) * px; let sx = (nx - this.c.x) / this.size, sz = (nz - this.c.y) / this.size; this.c.set(nx, nz); const U = this.mat.uniforms, old = this.r.getRenderTarget(); U.uT.value = t; U.uN.value = this.stamps.length;
    this.stamps.forEach((s, i) => { this.A[i].set(s[0], s[1], s[2], s[3]); this.B[i].set(s[4], s[5], s[6], s[7]); });
    while (this.acc >= 1 / 60) { this.acc -= 1 / 60; U.tP.value = this.a.texture; U.uShift.value.set(sx, sz); this.r.setRenderTarget(this.b); this.r.render(this.scene, this.cam); [this.a, this.b] = [this.b, this.a]; sx = sz = 0; }
    this.r.setRenderTarget(old); this.stamps.length = 0;
  }
  get texture() { return this.a.texture; }
}

/* ---- surface ---- */
const COMMON = /* glsl */`
uniform float uT, uSea; uniform vec4 uW[8]; uniform vec2 uWp[8]; uniform sampler2D tShore;
vec2 shoreUv(vec2 p){ return vec2((p.x - ${SH.x0}.) / ${SH.w}., (p.y - ${SH.z0}.) / ${SH.h}.); }
float waveMask(vec2 p){ vec2 q = vec2((p.x - 235.) / 140., (p.y + 330.) / 185.); float o = smoothstep(.72, 1.18, length(q)); return smoothstep(0., 75., -p.y) * (.12 + .88 * o); }
`;
const VERT = /* glsl */`
#include <common>
#include <shadowmap_pars_vertex>
${COMMON}
uniform vec3 uCenter; uniform mat4 uMirror; varying vec3 vP; varying vec4 vM; varying float vS;
#ifdef FALLS
attribute float along;
#endif
void main(){
  vec3 P;
  #ifdef FALLS
    P = vec3(position.x + uCenter.x, position.y, position.z); vS = along; float r = sin(P.x * .21) * .5 + sin(P.x * .083 + 2.) * .8 + sin(P.x * .53 + 1.) * .25; P.z += r * smoothstep(2., 14., along); 
    vec3 objectNormal = normal;
  #else
    P = vec3(position.x + uCenter.x, 0., min(position.z + uCenter.z, 0.)); vS = P.z; float m = waveMask(P.xz) * uSea * smoothstep(2600., 500., length(position.xz)); if (m > .001) for (int i = 0; i < 8; i++) P.y += uW[i].z * sin(uW[i].x * P.x + uW[i].y * P.z - uWp[i].x * uT + uWp[i].y) * m;
    vec3 objectNormal = vec3(0., 1., 0.);
  #endif
  vP = P; vM = uMirror * vec4(P.x, 0., P.z, 1.); vec3 transformedNormal = normalMatrix * objectNormal; vec4 worldPosition = vec4(P, 1.); vec4 mvPosition = viewMatrix * worldPosition; gl_Position = projectionMatrix * mvPosition;
  #include <shadowmap_vertex>
}`;
const FRAG = /* glsl */`
#include <common>
#include <packing>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
${COMMON}
varying vec3 vP; varying vec4 vM; varying float vS;
uniform sampler2D tNoise, tRip, tWake, tRefl; uniform vec3 uWake; uniform vec3 uSunDir, uSunCol, uAmb, uHorizon, uZenith, uFogCol; uniform float uFogD, uNight, uReflOn;
uniform vec3 uLp[3], uLd[3], uLc[3]; uniform vec2 uLa[3]; uniform vec2 uGap[${GAPS.length}];
const float VA = .55, VB = 5.8, VL = 42.;
float tof(float s){ if (s <= 0.) return (s - VL * log(VA + VB * exp(s / VL))) / VA + VL * log(VA + VB) / VA; float v0 = VA + VB; return (sqrt(v0 * v0 + 2. * 9. * s) - v0) / 9.; }
vec3 sky(vec3 d){ float h = max(d.y, 0.); return mix(uHorizon, uZenith, pow(smoothstep(0., .52, h) + 1e-5, .66)); }
float D_GGX(float nh, float a){ float a2 = a * a, d = nh * nh * (a2 - 1.) + 1.; return a2 / (3.1416 * d * d); }
void main(){
  vec3 V = cameraPosition - vP; float dist = length(V); V /= dist; vec2 p = vP.xz; float d = -min(vS, 0.);
  #ifdef FALLS
  for (int i = 0; i < ${GAPS.length}; i++) { float w = (texture2D(tNoise, vec2(vP.x * .03, vP.y * .006)).r - .5) * 3.; if (vP.x > uGap[i].x + w && vP.x < uGap[i].y + w) discard; }
  #endif
  float lod = 1. / (1. + dist * .012), T = tof(vS), q = T - uT; // q travels with the water, so patterns stretch as it speeds up
  float near = smoothstep(85., 6., d), lip = smoothstep(0., 12., vS);
  vec4 sh = texture2D(tShore, shoreUv(p)); float land = (sh.r - .2) / .8 * 60.; if (p.x < ${SH.x0}. || p.x > ${SH.x0 + SH.w}. || p.y < ${SH.z0}.) land = 60.;
  float shelter = (p.x > ${SH.x0}. && p.x < ${SH.x0 + SH.w}.) ? sh.g : 1.;
  // --- normal
  vec2 g = vec2(0.); float crest = 0., m = waveMask(p) * uSea;
  #ifndef FALLS
  for (int i = 0; i < 8; i++) { float ph = uW[i].x * p.x + uW[i].y * p.y - uWp[i].x * uT + uWp[i].y; float fade = smoothstep(1., .25, dist * .0009 / (uW[i].z + .02)); g += uW[i].xy * uW[i].z * cos(ph) * m * fade; crest += uW[i].z * sin(ph) * m * fade; }
  #endif
  vec2 fp = p + vec2(0., -uT * .8); float ck = mix(.35, 1., shelter) * mix(.6, 1., uSea);
  vec2 r1 = texture2D(tRip, fp * .021 + uT * vec2(.006, .010)).rg - .5, r2 = texture2D(tRip, fp * vec2(.067, .061) - uT * vec2(.017, .009)).rg - .5, r3 = texture2D(tRip, fp.yx * .19 + uT * vec2(.03, .021)).rg - .5;
  vec2 rip = (r1 * .50 + r2 * .62 * smoothstep(900., 100., dist) + r3 * .46 * smoothstep(260., 20., dist)) * ck;
  vec2 st = vec2(vP.x * .085, q * .19); float s1 = texture2D(tNoise, st).r, s2 = texture2D(tNoise, st * vec2(3.1, 1.7) + .37).r, s3 = texture2D(tNoise, st * vec2(7.3, 2.3) + .11).r, s4 = texture2D(tNoise, vec2(vP.x * .021, q * .07) + .7).r;
  float eps = .012; vec2 sg = vec2(texture2D(tNoise, st * vec2(3.1, 1.7) + vec2(.37 + eps, .37)).r - s2, 0.) * 14.;
  g = mix(g + rip, rip * .35 + sg * .32, near * .85);
  // --- wake map
  vec2 wu = (p - uWake.xy) / uWake.z + .5; vec4 wk = vec4(0.); if (wu.x > 0. && wu.x < 1. && wu.y > 0. && wu.y < 1. && vS < 2.) { wk = texture2D(tWake, wu); float e = 1.6 / 1024.; vec2 wg = vec2(texture2D(tWake, wu + vec2(e, 0.)).b - texture2D(tWake, wu - vec2(e, 0.)).b, texture2D(tWake, wu + vec2(0., e)).b - texture2D(tWake, wu - vec2(0., e)).b); g += clamp(wg * 1.5, -.5, .5); }
  #ifdef FALLS
  float a = min(vS / ${LIP}., 1.5708); vec3 N0 = vec3(0., cos(a), sin(a)); vec3 N = normalize(N0 + vec3(sg.x * .34 + (s1 - .5) * .7, 0., (s2 - .5) * .3));
  #else
  vec3 N = normalize(vec3(-g.x, 1., -g.y));
  #endif
  float shadow = getShadowMask(); float nv = clamp(dot(N, V), 0., 1.);
  // --- colour of the water body
  vec3 deep = vec3(.0022, .0125, .034), mid = vec3(.0045, .031, .062), teal = vec3(.001, .150, .118); float light = dot(uAmb, vec3(.333)) * .75 + dot(uSunCol, vec3(.333)) * max(uSunDir.y, 0.) * .3 * mix(.45, 1., shadow);
  vec3 body = mix(deep, mid, clamp(.35 + crest * .9 + (1. - nv) * .25, 0., 1.)); body = mix(body, teal * vec3(1., .72, .95), smoothstep(16., 0., land) * .45);
  body = mix(body, teal, near * .92); body = mix(body, vec3(.03, .30, .27), clamp(wk.g * 1.1, 0., .92)); body += teal * near * smoothstep(.4, .8, s1) * .35;
  vec3 col = body * light * 1.55;
  // --- reflection
  vec3 Rr = reflect(-V, N); Rr.y = abs(Rr.y); vec3 refl = sky(Rr);
  #ifndef FALLS
  if (uReflOn > .5) { vec2 mu = vM.xy / vM.w; vec2 off = (viewMatrix * vec4(N.x, 0., N.z, 0.)).xy; vec2 dv = vec2(off.x, -abs(off.y) * .2 + (N.x + N.z) * .35) * mix(.16, .05, smoothstep(20., 500., dist)); vec4 rs = texture2D(tRefl, clamp(mu + dv, .002, .998)); refl = mix(rs.rgb, refl, smoothstep(1500., 3200., dist)); }
  #endif
  float rough = mix(.0, .35, smoothstep(50., 1500., dist)); float F = .022 + .978 * pow(1. - nv, 5.) * (1. - rough * .55);
  #ifndef FALLS
  float graz = pow(clamp(1. - V.y, 0., 1.), 6.); F = mix(F, max(F, graz * .97), smoothstep(40., 600., dist)); refl = mix(refl, uHorizon * 1.12, smoothstep(250., 1500., dist) * .8); // far water goes pale like the video
  #else
  F *= mix(.8, .15, lip);
  #endif
  col = mix(col, refl, clamp(F, 0., 1.));
  // --- foam: streaks that thicken towards the lip, wake, shoreline, whitecaps
  float s5 = texture2D(tNoise, st * vec2(17., 3.1) + .53).r; float n = s2 * .40 + s1 * .30 + s3 * .24 + s5 * .16; float th = mix(.96, .60, smoothstep(48., 0., d)) - smoothstep(0., 22., vS) * .36; float streak = smoothstep(th, th + .13, n) * smoothstep(52., 26., d);
  float cell = texture2D(tNoise, p * .11 + vec2(0., -uT * .05)).b, cell2 = texture2D(tNoise, p * .37 + vec2(0., -uT * .06)).b; float lace = 1. - smoothstep(.04, .42, min(cell, cell2 * 1.3));
  float wf = clamp(wk.r * 1.25, 0., 1.3); float wake = smoothstep(1.02 - wf * .95, 1.18 - wf * .85, lace * .24 + texture2D(tNoise, p * .055).r * .46 + texture2D(tNoise, p * .23 + .3).r * .44) * smoothstep(.02, .14, wk.r);
  float swash = 2.4 + sin(uT * .8 + p.x * .11 + p.y * .13) * 1.1 + (texture2D(tNoise, p * .045).r - .5) * 6.; float shore = smoothstep(swash + 1.6, swash - 1.2, land) * smoothstep(.25, .75, lace * .6 + texture2D(tNoise, p * .09 - uT * .01).g * .6) * step(-60., vS);
  float cap = smoothstep(.74, 1.05, crest * .95 + texture2D(tNoise, fp * .017).r * .36) * smoothstep(.5, .75, texture2D(tNoise, fp * vec2(.31, .13)).r) * .5 * uSea * smoothstep(600., 100., dist);
  float foam = clamp(max(max(streak, wake), max(shore * .9, cap)), 0., 1.);
  #ifdef FALLS
  float body2 = smoothstep(3., 26., vS + (s1 - .5) * 15.); foam = max(foam, body2 * .96);
  #endif
  float ndl = max(dot(N, uSunDir), 0.); vec3 foamCol = vec3(.86, .90, .95);
  #ifdef FALLS
  float strand = texture2D(tNoise, vec2(vP.x * .043, q * .035)).r * .28 + texture2D(tNoise, vec2(vP.x * .17, q * .06)).r * .27 + texture2D(tNoise, vec2(vP.x * .61 + .3, q * .12)).r * .27 + texture2D(tNoise, vec2(vP.x * 1.7 + .1, q * .2)).r * .18; foamCol = mix(vec3(.55, .63, .86), vec3(.97, .98, 1.), smoothstep(.34, .60, strand + (s4 - .5) * .16)); ndl = mix(ndl, .62 + .25 * strand, lip);
  #endif
  vec3 fcol = foamCol * (uAmb * .86 + uSunCol * ndl * .30 * mix(.3, 1., shadow)); col = mix(col, fcol, foam);
  // --- sun glitter
  vec3 H = normalize(V + uSunDir); float nh = clamp(dot(N, H), 0., 1.); float al = mix(.045, .2, smoothstep(10., 900., dist)); float sp = min(D_GGX(nh, al) * .03, 9.) * (1. - foam * .8) * shadow; col += uSunCol * sp * step(.02, uSunDir.y);
  #ifdef FALLS
  col += uSunCol * pow(nh, 40.) * .25 * (1. - lip) * shadow * step(.02, uSunDir.y);
  #endif
  // --- searchlight and lighthouse
  for (int i = 0; i < 3; i++) { vec3 L = uLp[i] - vP; float ld = length(L); L /= ld; float cs = dot(-L, uLd[i]); float at = smoothstep(uLa[i].x, uLa[i].y, cs) / (1. + ld * ld * .00006); if (at <= 0.) continue; vec3 h2 = normalize(L + V); col += uLc[i] * at * (mix(vec3(.055, .07, .075), foamCol * .6, foam) * (.35 + .65 * max(dot(N, L), 0.)) + min(D_GGX(clamp(dot(N, h2), 0., 1.), .16) * .012, 1.4)); }
  float fog = 1. - exp(-uFogD * uFogD * dist * dist); 
  #ifdef FALLS
  float mist = smoothstep(-60., -330., vP.y); col = mix(col, uAmb * .95 + uSunCol * .1, mist * .85);
  #endif
  col = mix(col, uFogCol, clamp(fog, 0., 1.)); if (!(col.r + col.g + col.b < 1e4)) col = body; gl_FragColor = vec4(col, 1.);
}`;

export class Water {
  constructor(renderer, opts = {}) {
    this.r = renderer; this.wake = new Wake(renderer, opts.wakeRes || 1024); this.rt = new THREE.WebGLRenderTarget(960, 540, { type: THREE.HalfFloatType, samples: 0 }); this.mcam = new THREE.PerspectiveCamera(); this.mirror = new THREE.Matrix4(); this.reflect = true;
    const u = this.u = { ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights), uT: { value: 0 }, uSea: { value: 1 }, uW: { value: WAVES.map(w => new THREE.Vector4(w.x, w.z, w.a, 0)) }, uWp: { value: WAVES.map(w => new THREE.Vector2(w.w, w.p)) }, tShore: { value: shoreTex() }, tNoise: { value: noiseTex() }, tRip: { value: rippleTex() }, tWake: { value: null }, tRefl: { value: this.rt.texture }, uWake: { value: new THREE.Vector3(0, 0, this.wake.size) }, uCenter: { value: new THREE.Vector3() }, uMirror: { value: this.mirror },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uAmb: { value: new THREE.Color(1, 1, 1) }, uHorizon: { value: new THREE.Color() }, uZenith: { value: new THREE.Color() }, uFogCol: { value: new THREE.Color() }, uFogD: { value: .0002 }, uNight: { value: 0 }, uReflOn: { value: 1 }, uLp: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 50, 0)) }, uLd: { value: [0, 1, 2].map(() => new THREE.Vector3(0, 1, 0)) }, uLc: { value: [0, 1, 2].map(() => new THREE.Color(0, 0, 0)) }, uLa: { value: [0, 1, 2].map(() => new THREE.Vector2(.99, .995)) }, uGap: { value: GAPS.map(g => new THREE.Vector2(...g)) } };
    const mk = (falls) => { const m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, lights: true, uniforms: u, defines: falls ? { FALLS: 1 } : {} }); m.uniforms = u; return m; };
    // sea: polar grid that follows the camera
    const NA = 220, NR = 210, pos = [], idx = []; for (let i = 0; i <= NR; i++) { const r = i === 0 ? 0 : 1.2 * Math.pow(9000 / 1.2, Math.pow(i / NR, .82)); for (let j = 0; j <= NA; j++) { const a = j / NA * Math.PI * 2; pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); } } for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) { const a = i * (NA + 1) + j, b = a + NA + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); this.sea = new THREE.Mesh(g, mk(false)); this.sea.frustumCulled = false; this.sea.receiveShadow = true;
    // falls: strip following the lip profile
    const xs = []; for (let i = -150; i <= 150; i++) xs.push(Math.sign(i) * 9000 * Math.pow(Math.abs(i) / 150, 2.4)); const ss = []; for (let i = 0; i <= 18; i++) ss.push(i / 18 * LIP * Math.PI / 2); for (let i = 1; i <= 40; i++) ss.push(LIP * Math.PI / 2 + 620 * Math.pow(i / 40, 1.7)); const fp = [], fn = [], al = [], fi = []; for (const s of ss) { const [z, y] = lipProfile(s), a = Math.min(s / LIP, Math.PI / 2); for (const x of xs) { fp.push(x, y, z); fn.push(0, Math.cos(a), Math.sin(a)); al.push(s); } } const nx = xs.length; for (let i = 0; i < ss.length - 1; i++) for (let j = 0; j < nx - 1; j++) { const a = i * nx + j, b = a + nx; fi.push(a, b, a + 1, a + 1, b, b + 1); }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(fp, 3)); f.setAttribute('normal', new THREE.Float32BufferAttribute(fn, 3)); f.setAttribute('along', new THREE.Float32BufferAttribute(al, 1)); f.setIndex(fi); this.falls = new THREE.Mesh(f, mk(true)); this.falls.material.side = THREE.DoubleSide; this.falls.frustumCulled = false; this.falls.receiveShadow = true;
    this.group = new THREE.Group(); this.group.add(this.sea, this.falls);
  }
  resize(w, h, q = .5) { this.rt.setSize(Math.max(64, Math.round(w * q)), Math.max(64, Math.round(h * q))); }
  update(dt, cam, focus) {
    SEA.time += dt; const u = this.u; u.uT.value = SEA.time; u.uSea.value = SEA.state; this.wake.update(dt, focus.x, Math.min(focus.z, 0), SEA.time); u.tWake.value = this.wake.texture; u.uWake.value.set(this.wake.c.x, this.wake.c.y, this.wake.size); u.uCenter.value.set(Math.round(cam.position.x / 2) * 2, 0, Math.min(-3, Math.round(cam.position.z / 2) * 2)); u.uReflOn.value = this.reflect ? 1 : 0;
  }
  renderReflection(scene, cam) {
    if (!this.reflect || cam.position.y < .3) return; const m = this.mcam; m.fov = cam.fov; m.aspect = cam.aspect; m.near = cam.near; m.far = cam.far; m.updateProjectionMatrix();
    // mirror the camera across y = 0: M' = S * M * S' keeps handedness so culling stays right
    const e = cam.matrixWorld.elements, x = new THREE.Vector3(e[0], -e[1], e[2]), y = new THREE.Vector3(-e[4], e[5], -e[6]), z = new THREE.Vector3(e[8], -e[9], e[10]); m.matrixAutoUpdate = false; m.matrixWorld.makeBasis(x, y, z).setPosition(cam.position.x, -cam.position.y, cam.position.z); m.matrix.copy(m.matrixWorld); m.matrixWorldInverse.copy(m.matrixWorld).invert(); m.matrixWorldAutoUpdate = false;
    this.mirror.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(m.projectionMatrix).multiply(m.matrixWorldInverse);
    const P = new THREE.Plane(new THREE.Vector3(0, 1, 0), .12).applyMatrix4(m.matrixWorldInverse), c = new THREE.Vector4(P.normal.x, P.normal.y, P.normal.z, P.constant), pe = m.projectionMatrix.elements, q = new THREE.Vector4((Math.sign(c.x) + pe[8]) / pe[0], (Math.sign(c.y) + pe[9]) / pe[5], -1, (1 + pe[10]) / pe[14]); c.multiplyScalar(2 / c.dot(q)); pe[2] = c.x; pe[6] = c.y; pe[10] = c.z + 1; pe[14] = c.w; m.projectionMatrixInverse.copy(m.projectionMatrix).invert();
    const vis = this.group.visible, au = this.r.shadowMap.autoUpdate, old = this.r.getRenderTarget(); this.group.visible = false; this.r.shadowMap.autoUpdate = false; m.layers.mask = 1; this.r.setRenderTarget(this.rt); this.r.clear(); this.r.render(scene, m); this.r.setRenderTarget(old); this.group.visible = vis; this.r.shadowMap.autoUpdate = au;
  }
}

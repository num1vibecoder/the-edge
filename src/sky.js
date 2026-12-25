import * as THREE from 'three';
import { SunLight } from 'three/addons/lights/SunLight.js';
import { clamp, lerp, smooth, mulberry, fbm3, noise3 } from './util.js';

const C = (h) => new THREE.Color(h);
// hour, zenith, horizon, sun colour, sun strength, ambient, ambient strength
const KEYS = [
  [0, 0x070b15, 0x18222f, 0xb4c2da, .62, 0x50607c, .5], [4.6, 0x080d18, 0x1c2735, 0xb4c2da, .6, 0x526180, .5], [6.0, 0x2f4d7c, 0xe0a888, 0xffa468, 1.5, 0x8d93ad, .62], [7.6, 0x3a74b4, 0xccd2d6, 0xffd3a2, 2.9, 0xa3b4cc, .92], [11, 0x3579c2, 0xbccad2, 0xfff0dc, 3.6, 0xadbfd6, 1.05], [15.5, 0x3676bd, 0xc3cbd0, 0xffe8c8, 3.4, 0xabbbd0, 1.02], [18.2, 0x32629c, 0xe0c4a8, 0xffbf82, 2.5, 0xa49fb0, .85], [19.7, 0x1c2f56, 0xc98468, 0xff8a50, 1.0, 0x6b6f92, .5], [20.7, 0x0a101f, 0x222c3d, 0xb4c2da, .58, 0x56647f, .52], [24, 0x070b15, 0x18222f, 0xb4c2da, .62, 0x50607c, .5],
].map(k => [k[0], C(k[1]), C(k[2]), C(k[3]), k[4], C(k[5]), k[6]]);

function cloudGeo(seed, lumps, detail) {
  const r = mulberry(seed), pos = [], nor = [], idx = []; let base = 0;
  for (let l = 0; l < lumps; l++) {
    const g = new THREE.IcosahedronGeometry(1, detail), p = g.attributes.position, m = new Map(), u = []; const map = []; for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; if (!m.has(k)) { m.set(k, u.length); u.push([p.getX(i), p.getY(i), p.getZ(i)]); } map.push(m.get(k)); }
    const a = l / lumps * 6.28 + r(), R = l === 0 ? 0 : .45 + r() * .62, cx = Math.cos(a) * R * 1.25, cz = Math.sin(a) * R * .75, sc = l === 0 ? .85 : .34 + r() * .36, cy = l === 0 ? .1 : r() * .16, ox = r() * 50; const P = u.map(([x, y, z]) => {
      const bil = (f, o) => Math.abs(noise3(x * f + ox + o, y * f + o, z * f + 9) * 2 - 1); const d = 1 + .42 * (1 - bil(1.7, 0)) * .8 + .2 * (1 - bil(3.9, 3)) + .085 * (1 - bil(8.5, 7)) - .32; let X = x * d * sc, Y = y * d * sc * .78, Z = z * d * sc; if (Y < 0) Y *= .16 + .1 * fbm3(x * 3 + ox, 0, z * 3, 2); return [X + cx, Y + cy, Z + cz];
    });
    const N = P.map(() => new THREE.Vector3()), A = new THREE.Vector3(), B = new THREE.Vector3(); for (let i = 0; i < map.length; i += 3) { const [a0, b0, c0] = [map[i], map[i + 1], map[i + 2]]; A.set(P[b0][0] - P[a0][0], P[b0][1] - P[a0][1], P[b0][2] - P[a0][2]); B.set(P[c0][0] - P[a0][0], P[c0][1] - P[a0][1], P[c0][2] - P[a0][2]); A.cross(B); N[a0].add(A); N[b0].add(A); N[c0].add(A); idx.push(a0 + base, b0 + base, c0 + base); } P.forEach((q, i) => { pos.push(...q); N[i].normalize(); nor.push(N[i].x, N[i].y, N[i].z); }); base += P.length;
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}

export class Sky {
  constructor(scene, renderer) {
    this.scene = scene; this.r = renderer; this.hour = 9; this.fogDay = 0; this.overcast = 0; this.group = new THREE.Group(); scene.add(this.group);
    this.sun = new SunLight(0xffffff, 3); this.sun.castShadow = true; this.sun.shadow.mapSize.set(2048, 2048); this.sun.shadow.camera.far = 620; this.sun.shadow.bias = -.0006; this.sun.shadow.normalBias = .12; this.sun.shadow.radius = 1.6; scene.add(this.sun);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x777777, 1); scene.add(this.hemi); scene.fog = new THREE.FogExp2(0xc0ccd4, .0002);
    this.u = { uTop: { value: C(0) }, uHor: { value: C(0) }, uSun: { value: new THREE.Vector3() }, uSunC: { value: C(0) }, uNight: { value: 0 }, uFog: { value: 0 }, uT: { value: 0 } };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false, uniforms: this.u, vertexShader: 'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(modelViewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
      fragmentShader: `varying vec3 vD; uniform vec3 uTop, uHor, uSun, uSunC; uniform float uNight, uFog, uT; float h3(vec3 p){ return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453); }
      void main(){ vec3 d = normalize(vD); float h = d.y; vec3 c = mix(uHor, uTop, pow(smoothstep(0., .52, h), .66)); c = mix(c, uHor * vec3(.80, .90, 1.06), smoothstep(0., -.35, h) * .65 * (1. - uNight));
        float s = max(dot(d, uSun), 0.); c += uSunC * (pow(s, 900.) * 5. * (1. - uNight * .75) + pow(s, 14.) * .10 + pow(s, 3.) * .035) * (1. - uFog); 
        if (uNight > .2) { vec3 q = floor(d * 190.); float st = step(.9966, h3(q)) * smoothstep(.02, .35, h); c += st * uNight * vec3(.75, .82, 1.) * (.45 + .4 * sin(uT * 2. + h3(q) * 90.)) * .5 * (1. - uFog); } c = mix(c, uHor, uFog); gl_FragColor = vec4(c, 1.); }` }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.group.add(this.dome); this._clouds(); this.pm = new THREE.PMREMGenerator(renderer); this.envScene = new THREE.Scene(); this.envDome = this.dome.clone(); this.envScene.add(this.envDome); this.envH = -99; this.sunDir = new THREE.Vector3(0, 1, 0); this.night = 0;
  }
  _clouds() {
    this.cu = { uSun: this.u.uSun, uSunC: { value: C(0xffffff) }, uAmb: { value: C(0xffffff) }, uHor: this.u.uHor, uFogA: { value: 0 }, uNight: this.u.uNight };
    const mat = new THREE.ShaderMaterial({ uniforms: this.cu, vertexShader: 'varying vec3 vN, vW; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz; vN = normalize(mat3(instanceMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vN, vW; uniform vec3 uSun, uSunC, uAmb, uHor; uniform float uFogA, uNight; float h3(vec3 p){ return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); } float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(mix(h3(i), h3(i + vec3(1, 0, 0)), f.x), mix(h3(i + vec3(0, 1, 0)), h3(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(h3(i + vec3(0, 0, 1)), h3(i + vec3(1, 0, 1)), f.x), mix(h3(i + vec3(0, 1, 1)), h3(i + vec3(1, 1, 1)), f.x), f.y), f.z); } float bl(vec3 p){ return abs(n3(p) * 2. - 1.) * .65 + abs(n3(p * 2.3 + 4.) * 2. - 1.) * .35; }
      void main(){ vec3 N = normalize(vN); vec3 q = vW * .036; float e = .28, b0 = bl(q); N = normalize(N - .62 * vec3(bl(q + vec3(e, 0., 0.)) - b0, bl(q + vec3(0., e, 0.)) - b0, bl(q + vec3(0., 0., e)) - b0) / e * -1. * smoothstep(-.6, .1, N.y)); float up = N.y * .5 + .5; float l = clamp(dot(N, uSun) * .62 + .42, 0., 1.); vec3 c = uAmb * mix(vec3(.60, .66, .76), vec3(1., 1.02, 1.03), smoothstep(.05, .75, up)) * .70 + uSunC * smoothstep(.08, .85, l) * .33; float d = length(vW - cameraPosition); c = mix(c, uHor, clamp(1. - exp(-d * d * .000000026), 0., 1.)); c = mix(c, uHor, uFogA); gl_FragColor = vec4(c, 1.); }` });
    const r = mulberry(8), geos = Array.from({ length: 12 }, (_, i) => cloudGeo(100 + i % 6, 4 + i % 3, i < 6 ? 11 : 5)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0); this.cloudMeshes = [];
    const lists = geos.map(() => []); const put = (x, y, z, s, sy, lo) => lists[r.int(0, 5) + (lo ? 6 : 0)].push([x, y, z, s, sy, r() * 6.28]);
    for (let i = 0; i < 52; i++) { const a = (i + r() * .8) / 52 * 6.283, d = 2500 + r() * 2300, s = 230 + r() * 300; put(Math.cos(a) * d, 150 + r() * 90 + s * .1, Math.sin(a) * d - 200, s, 1.0 + r() * .55, true); } // the bank of cumulus on the horizon
    for (let i = 0; i < 74; i++) { const a = r() * 6.283, d = 620 + Math.pow(r(), .8) * 4000, s = 90 + r() * 150 + d * .035; put(Math.cos(a) * d, 205 + r() * 120 + d * .022, Math.sin(a) * d - 200, s, .8 + r() * .6, d > 1500); }
    // the white floor of cloud below the falls
    const low = []; { const keep = lists.map(l => l.length); for (let i = 0; i < 90; i++) { const d = Math.pow(r(), 1.3) * 1900; put(r.range(-3600, 3600), -300 - r() * 90 - d * .03, 95 + d, 90 + r() * 170, .55 + r() * .45, true); } for (let i = 0; i < 40; i++) put(r.range(-2600, 2600), -255 - r() * 70, 34 + r() * 60, 48 + r() * 62, .7 + r() * .6, i % 2); lists.forEach((l, i) => low.push(l.splice(keep[i]))); }
    for (const [set, layer] of [[lists, 2], [low, 2]]) geos.forEach((g, i) => { if (!set[i].length) return; const m = new THREE.InstancedMesh(g, mat, set[i].length); m.layers.set(layer); set[i].forEach((c, k) => { Q.setFromAxisAngle(Y, c[5]); m.setMatrixAt(k, M.compose(new THREE.Vector3(c[0], c[1], c[2]), Q, new THREE.Vector3(c[3], c[3] * c[4], c[3]))); }); m.frustumCulled = false; this.group.add(m); this.cloudMeshes.push(m); });
    const abyss = new THREE.Mesh(new THREE.PlaneGeometry(24000, 12000, 1, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: this.cu, vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }', fragmentShader: `varying vec3 vW; uniform vec3 uSunC, uAmb, uHor; uniform float uFogA, uNight; float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); } float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      void main(){ vec2 p = vW.xz * .0016; float q = 0., a = .5; for (int i = 0; i < 5; i++) { q += a * n(p); p = p * 2.1 + 3.7; a *= .5; } vec3 blue = uAmb * vec3(.20, .36, .62), wh = uAmb * .62 + uSunC * .16; vec3 c = mix(blue, wh, smoothstep(.42, .66, q) * .85 + smoothstep(420., 40., vW.z) * .5); float d = length(vW - cameraPosition); c = mix(c, uHor * vec3(.80, .90, 1.06), clamp(1. - exp(-d * d * .00000006), 0., 1.)); c = mix(c, uHor, uFogA); gl_FragColor = vec4(c, 1.); }` })); abyss.position.set(0, -410, 6004); this.group.add(abyss);
  }
  update(dt, cam, t) {
    let i = 0; while (i < KEYS.length - 2 && KEYS[i + 1][0] <= this.hour) i++; const a = KEYS[i], b = KEYS[i + 1], k = smooth(0, 1, (this.hour - a[0]) / (b[0] - a[0])); const mix = (n, o) => o.copy(a[n]).lerp(b[n], k), F = this.fogDay, O = Math.max(this.overcast, F * .9);
    mix(1, this.u.uTop.value); mix(2, this.u.uHor.value); const sc = mix(3, this.u.uSunC.value), si = lerp(a[4], b[4], k), ac = mix(5, this._ac || (this._ac = C(0))), ai = lerp(a[6], b[6], k); this.night = 1 - smooth(5, 6.6, this.hour) * (1 - smooth(19.3, 20.8, this.hour));
    const grey = this._g || (this._g = C(0)); grey.setRGB(.60, .625, .65).multiplyScalar(lerp(1, .05, this.night)); this.u.uHor.value.lerp(grey, O * .85); this.u.uTop.value.lerp(grey, O * .72);
    // sun by day, moon by night
    const day = this.night < .5, h = day ? (this.hour - 5.4) / 15 : ((this.hour + 24 - 20.2) % 24) / 9.5, el = Math.sin(clamp(h, .04, .96) * Math.PI) * (day ? .92 : .7), az = lerp(-1.15, 1.15, clamp(h)); this.sunDir.set(-Math.sin(az) * -1 * .9, Math.max(el, .09), .55 * Math.cos(az) + .12).normalize(); this.sun.position.copy(this.sunDir).multiplyScalar(100); this.u.uSun.value.copy(this.sunDir);
    const s = si * lerp(1, .16, O); this.sun.color.copy(sc); this.sun.intensity = s * 1.05; this.hemi.color.copy(ac); this.hemi.groundColor.copy(ac).multiplyScalar(.42); this.hemi.intensity = ai * lerp(1.05, 1.3, O); this.u.uNight.value = this.night; this.u.uFog.value = F; this.u.uT.value = t;
    this.cu.uSunC.value.copy(sc).multiplyScalar(s); this.cu.uAmb.value.copy(ac).multiplyScalar(ai * 1.15); this.cu.uFogA.value = F; this.scene.fog.color.copy(this.u.uHor.value); this.scene.fog.density = lerp(lerp(.00021, .00034, this.overcast), .0135, Math.pow(F, 1.6)); this.cloudMeshes.forEach((m, j) => { m.position.x = Math.sin(t * .002 + j) * 30; m.visible = F < .95; });
    this.dome.position.copy(cam.position); this.sunCol = this.cu.uSunC.value; this.ambCol = this.cu.uAmb.value;
    const key = this.hour + this.overcast * 3 + F * 7; if (Math.abs(key - this.envH) > .22) { this.envH = key; const rt = this.pm.fromScene(this.envScene, .02, .1, 10); if (this.envRT) this.envRT.dispose(); this.envRT = rt; this.scene.environment = rt.texture; } this.scene.environmentIntensity = .55;
  }
  feed(w) { const u = w.u; u.uSunDir.value.copy(this.sunDir); u.uSunCol.value.copy(this.sunCol); u.uAmb.value.copy(this.ambCol); u.uHorizon.value.copy(this.u.uHor.value); u.uZenith.value.copy(this.u.uTop.value); u.uFogCol.value.copy(this.scene.fog.color); u.uFogD.value = this.scene.fog.density; u.uNight.value = this.night; }
}

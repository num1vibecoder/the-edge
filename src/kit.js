import * as THREE from 'three';
import { MAT, TILE, SIGNS } from './textures.js';
import { clamp, lerp } from './util.js';

const V = THREE.Vector3, M4 = THREE.Matrix4, Q = THREE.Quaternion, E = THREE.Euler;
const _c = new THREE.Color(), _v = new V(), _n = new V(), _m = new M4(), _m2 = new M4(), _q = new Q(), _e = new E(), _p = new V(), _s = new V();
const _nm = new THREE.Matrix3();

class Buf {
  constructor() { this.cap = 1024; this.n = 0; this.pos = new Float32Array(3072); this.nor = new Float32Array(3072); this.uv = new Float32Array(2048); this.col = new Float32Array(3072); this.idx = []; }
  grow(k) {
    if (this.n + k <= this.cap) return; while (this.cap < this.n + k) this.cap *= 2;
    const g = (a, m) => { const b = new Float32Array(this.cap * m); b.set(a); return b; };
    this.pos = g(this.pos, 3); this.nor = g(this.nor, 3); this.uv = g(this.uv, 2); this.col = g(this.col, 3);
  }
}
const cache = new Map();
const memo = (k, f) => { if (!cache.has(k)) cache.set(k, f()); return cache.get(k); };
const G = {
  box: () => memo('box', () => new THREE.BoxGeometry(1, 1, 1)),
  cyl: (s, t = 1, open = false) => memo('cyl' + s + '_' + t + open, () => new THREE.CylinderGeometry(t, 1, 1, s, 1, open)),
  sph: (a, b) => memo('sph' + a + '_' + b, () => new THREE.SphereGeometry(1, a, b)),
  dome: (a, b) => memo('dome' + a + '_' + b, () => new THREE.SphereGeometry(1, a, b, 0, Math.PI * 2, 0, Math.PI / 2)),
  tor: (r, a, b, arc = Math.PI * 2) => memo('tor' + r + '_' + a + '_' + b + '_' + arc, () => new THREE.TorusGeometry(1, r, a, b, arc)),
};

/** Collects primitives per material and merges them, so a whole ship is a handful of draw calls. */
export class Kit {
  constructor() { this.b = {}; this.m = new M4(); this.st = []; }
  buf(k) { return this.b[k] || (this.b[k] = new Buf()); }
  push(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0, s = 1) { this.st.push(this.m.clone()); _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(s, s, s)); this.m.multiply(_m); return this; }
  pop() { this.m = this.st.pop(); return this; }
  geo(mat, g, x, y, z, sx, sy, sz, color = 0xffffff, rx = 0, ry = 0, rz = 0, tileMul = 1) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(rx, ry, rz, 'YXZ')), _s.set(sx, sy, sz)); _m2.multiplyMatrices(this.m, _m); _nm.getNormalMatrix(_m2);
    const P = g.attributes.position, Nn = g.attributes.normal, U = g.attributes.uv, B = this.buf(mat), n = P.count, T = (TILE[mat] || 1) * tileMul; B.grow(n); _c.set(color);
    const flip = _m2.determinant() < 0, base = B.n, round = g.type !== 'BoxGeometry', vary = mat === 'rock' || mat === 'rust' || mat === 'wood', ou = vary ? (Math.abs(_m2.elements[12] * 7.31 + _m2.elements[14] * 3.77) % 1) : 0, ov = vary ? (Math.abs(_m2.elements[12] * 3.17 + _m2.elements[14] * 9.13 + _m2.elements[13] * 1.7) % 1) : 0;
    for (let i = 0; i < n; i++) {
      const px = P.getX(i), py = P.getY(i), pz = P.getZ(i), nx = Nn.getX(i), ny = Nn.getY(i), nz = Nn.getZ(i), j = base + i;
      _v.set(px, py, pz).applyMatrix4(_m2); B.pos[j * 3] = _v.x; B.pos[j * 3 + 1] = _v.y; B.pos[j * 3 + 2] = _v.z;
      _n.set(nx, ny, nz).applyMatrix3(_nm).normalize(); B.nor[j * 3] = _n.x; B.nor[j * 3 + 1] = _n.y; B.nor[j * 3 + 2] = _n.z;
      let u, v;
      if (round && Math.abs(ny) < .7) { u = U.getX(i) * 6.283 * Math.max(sx, sz); v = py * sy; }
      else if (Math.abs(ny) > .5) { u = px * sx; v = pz * sz; if (!round && sz > sx * 1.5) { u = pz * sz; v = px * sx; } } else if (Math.abs(nx) > .5) { u = pz * sz; v = py * sy; } else { u = px * sx; v = py * sy; }
      B.uv[j * 2] = u / T + ou; B.uv[j * 2 + 1] = v / T + ov; B.col[j * 3] = _c.r; B.col[j * 3 + 1] = _c.g; B.col[j * 3 + 2] = _c.b;
    }
    const I = g.index; for (let i = 0; i < I.count; i += 3) { const a = I.getX(i) + base, b = I.getX(i + 1) + base, c = I.getX(i + 2) + base; if (flip) B.idx.push(a, c, b); else B.idx.push(a, b, c); }
    B.n += n; return this;
  }
  box(mat, w, h, d, x, y, z, color, ry = 0, rx = 0, rz = 0) { return this.geo(mat, G.box(), x, y, z, w, h, d, color, rx, ry, rz); }
  /** box standing on y */
  boxb(mat, w, h, d, x, y, z, color, ry = 0) { return this.geo(mat, G.box(), x, y + h / 2, z, w, h, d, color, 0, ry, 0); }
  cyl(mat, r, h, x, y, z, color, seg = 12, top = 1, rx = 0, ry = 0, rz = 0) { return this.geo(mat, G.cyl(seg, top), x, y, z, r, h, r, color, rx, ry, rz); }
  cylb(mat, r, h, x, y, z, color, seg = 12, top = 1) { return this.geo(mat, G.cyl(seg, top), x, y + h / 2, z, r, h, r, color); }
  sph(mat, r, x, y, z, color, a = 12, b = 8, sy = 1, sz = 1) { return this.geo(mat, G.sph(a, b), x, y, z, r, r * sy, r * sz, color); }
  dome(mat, r, h, x, y, z, color, a = 14) { return this.geo(mat, G.dome(a, 6), x, y, z, r, h, r, color); }
  tor(mat, R, r, x, y, z, color, rx = 0, ry = 0, rz = 0, a = 8, b = 20, arc = Math.PI * 2) { return this.geo(mat, G.tor(+(r / R).toFixed(3), a, b, arc), x, y, z, R, R, R, color, rx, ry, rz); }
  /** beam between two points */
  beam(mat, a, b, t, color, round = 0) {
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], L = Math.hypot(dx, dy, dz); if (L < 1e-4) return this;
    this.st.push(this.m.clone()); _q.setFromUnitVectors(_n.set(0, 1, 0), _v.set(dx / L, dy / L, dz / L)); _m.compose(_p.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), _q, _s.set(1, 1, 1)); this.m.multiply(_m);
    if (round) this.cyl(mat, t / 2, L, 0, 0, 0, color, round); else this.box(mat, t, L, t, 0, 0, 0, color); return this.pop();
  }
  path(mat, pts, t, color, round = 6) { for (let i = 1; i < pts.length; i++) this.beam(mat, pts[i - 1], pts[i], t, color, round); return this; }
  /** arbitrary quad a,b,c,d counter-clockwise */
  quad(mat, a, b, c, d, color = 0xffffff, uv = null) {
    const B = this.buf(mat); B.grow(4); _c.set(color); const base = B.n, T = TILE[mat] || 1, P = [a, b, c, d].map(p => new V(...p));
    const nn = new V().subVectors(P[1], P[0]).cross(new V().subVectors(P[3], P[0])); if (nn.lengthSq() < 1e-10) nn.subVectors(P[2], P[0]).cross(new V().subVectors(P[3], P[1])); if (nn.lengthSq() < 1e-14) return this; nn.normalize();
    const L = P[0].distanceTo(P[1]), H = P[0].distanceTo(P[3]), U = uv ? [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] : [[0, 0], [L / T, 0], [L / T, H / T], [0, H / T]];
    _nm.getNormalMatrix(this.m); _n.copy(nn).applyMatrix3(_nm).normalize();
    P.forEach((p, i) => { p.applyMatrix4(this.m); const j = base + i; B.pos.set([p.x, p.y, p.z], j * 3); B.nor.set([_n.x, _n.y, _n.z], j * 3); B.uv.set(U[i], j * 2); B.col.set([_c.r, _c.g, _c.b], j * 3); });
    B.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); B.n += 4; return this;
  }
  tri(mat, a, b, c, color) {
    const B = this.buf(mat); B.grow(3); _c.set(color); const base = B.n, T = TILE[mat] || 1, P = [a, b, c].map(p => new V(...p)), nn = new V().subVectors(P[1], P[0]).cross(new V().subVectors(P[2], P[0])); if (nn.lengthSq() < 1e-14) return this; nn.normalize();
    _nm.getNormalMatrix(this.m); _n.copy(nn).applyMatrix3(_nm).normalize(); const ax = Math.abs(nn.x) > Math.abs(nn.z);
    P.forEach((p, i) => { const u = (ax ? p.z : p.x) / T, v = p.y / T; p.applyMatrix4(this.m); const j = base + i; B.pos.set([p.x, p.y, p.z], j * 3); B.nor.set([_n.x, _n.y, _n.z], j * 3); B.uv.set([u, v], j * 2); B.col.set([_c.r, _c.g, _c.b], j * 3); });
    B.idx.push(base, base + 1, base + 2); B.n += 3; return this;
  }
  /** grid of points rows[r][c] = [x,y,z]; smooth normals; colour per row band or function */
  grid(mat, rows, colorFn, flip = false, uvFn = null, dbl = false) {
    const nr = rows.length, nc = rows[0].length, P = rows.map(r => r.map(p => new V(...p))), Nn = P.map((r, i) => r.map((p, j) => {
      const a = P[Math.max(i - 1, 0)][j], b = P[Math.min(i + 1, nr - 1)][j], c = P[i][Math.max(j - 1, 0)], d = P[i][Math.min(j + 1, nc - 1)];
      const n = new V().subVectors(d, c).cross(new V().subVectors(b, a)); if (n.lengthSq() < 1e-12) n.set(0, 1, 0); n.normalize(); if (flip) n.negate(); return n;
    }));
    const T = TILE[mat] || 1; _nm.getNormalMatrix(this.m); const B = this.buf(mat);
    for (let i = 0; i < nr - 1; i++) for (let j = 0; j < nc - 1; j++) {
      B.grow(4); const base = B.n; _c.set(typeof colorFn === 'function' ? colorFn(i, j) : colorFn);
      [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]].forEach(([r, c], q) => {
        const p = _v.copy(P[r][c]), k = base + q, uv = uvFn ? uvFn(r, c, p) : [p.z / T, p.y / T]; B.uv.set(uv, k * 2); p.applyMatrix4(this.m); B.pos.set([p.x, p.y, p.z], k * 3);
        _n.copy(Nn[r][c]).applyMatrix3(_nm).normalize(); B.nor.set([_n.x, _n.y, _n.z], k * 3); B.col.set([_c.r, _c.g, _c.b], k * 3);
      });
      if (flip) B.idx.push(base, base + 2, base + 1, base, base + 3, base + 2); else B.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); B.n += 4;
    }
    return this;
  }
  sign(txt, w, h, x, y, z, ry = 0, opts = {}, rx = 0) {
    const pw = Math.min(1024, Math.round(64 * w / h * (opts.res || 1))), uv = SIGNS.text(txt, { w: pw, h: Math.round(pw * h / w), ...opts });
    this.push(x, y, z, ry, rx); this.quad('sign', [-w / 2, -h / 2, 0], [w / 2, -h / 2, 0], [w / 2, h / 2, 0], [-w / 2, h / 2, 0], 0xffffff, uv); return this.pop();
  }
  /** gable roof prism, ridge along x */
  gable(mat, w, d, h, x, y, z, color, over = .4, wall = null, wallCol = 0) {
    this.push(x, y, z); const W = w / 2 + over, D = d / 2 + over, dy = -h * over / (d / 2);
    this.quad(mat, [-W, dy, D], [W, dy, D], [W, h, 0], [-W, h, 0], color); this.quad(mat, [W, dy, -D], [-W, dy, -D], [-W, h, 0], [W, h, 0], color);
    this.quad(mat, [W, dy - .12, D], [-W, dy - .12, D], [-W, h - .14, 0], [W, h - .14, 0], 0x3a332f); this.quad(mat, [-W, dy - .12, -D], [W, dy - .12, -D], [W, h - .14, 0], [-W, h - .14, 0], 0x3a332f);
    if (wall) { this.tri(wall, [w / 2, 0, d / 2], [w / 2, 0, -d / 2], [w / 2, h, 0], wallCol); this.tri(wall, [-w / 2, 0, -d / 2], [-w / 2, 0, d / 2], [-w / 2, h, 0], wallCol); }
    this.beam('matte', [-W, h, 0], [W, h, 0], .22, 0x4b4643); return this.pop();
  }
  /** four-legged lattice tower */
  truss(x, y, z, h, w0, w1, color, seg = 6, t = .5, ry = 0) {
    this.push(x, y, z, ry); const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]], wd = (k) => lerp(w0, w1, Math.pow(k, .7)) / 2;
    for (let i = 0; i < seg; i++) {
      const a = i / seg, b = (i + 1) / seg, wa = wd(a), wb = wd(b);
      for (let c = 0; c < 4; c++) { const p = C[c], q = C[(c + 1) % 4], P = (s, w, k) => [s[0] * w, k * h, s[1] * w]; this.beam('matte', P(p, wa, a), P(p, wb, b), t, color); this.beam('matte', P(p, wa, a), P(q, wb, b), t * .5, color); this.beam('matte', P(q, wa, a), P(p, wb, b), t * .5, color); this.beam('matte', P(p, wb, b), P(q, wb, b), t * .6, color); }
    }
    return this.pop();
  }
  /** lattice girder from a to b */
  girder(a, b, w, h, color, seg = 10, t = .35) {
    const A = new V(...a), D = new V(...b).sub(A), L = D.length(); D.normalize(); this.st.push(this.m.clone());
    const up = Math.abs(D.y) > .95 ? new V(1, 0, 0) : new V(0, 1, 0), X = new V().crossVectors(up, D).normalize(), Y = new V().crossVectors(D, X); this.m.multiply(new M4().makeBasis(X, Y, D).setPosition(A));
    const C = [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]; for (const c of C) this.beam('matte', [c[0], c[1], 0], [c[0], c[1], L], t, color);
    for (let i = 0; i < seg; i++) { const z0 = i / seg * L, z1 = (i + 1) / seg * L; for (let c = 0; c < 4; c++) { const p = C[c], q = C[(c + 1) % 4]; this.beam('matte', i % 2 ? [p[0], p[1], z0] : [q[0], q[1], z0], i % 2 ? [q[0], q[1], z1] : [p[0], p[1], z1], t * .6, color); } }
    return this.pop();
  }
  rail(pts, h = 1, color = 0x1c1e22, t = .06, every = 1.6, rows = 2, mat = 'paint') {
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(1, Math.round(L / every));
      for (let r = 1; r <= rows; r++) this.beam(mat, [a[0], a[1] + h * r / rows, a[2]], [b[0], b[1] + h * r / rows, b[2]], t, color, 5);
      for (let k = (i === 1 ? 0 : 1); k <= n; k++) { const q = k / n, x = lerp(a[0], b[0], q), y = lerp(a[1], b[1], q), z = lerp(a[2], b[2], q); this.beam(mat, [x, y, z], [x, y + h, z], t, color, 5); }
    }
    return this;
  }
  person(x, y, z, ry, o = {}) {
    const { coat = 0x2b3550, trouser = 0x22242b, skin = 0xd7a583, hair = 0x2a1c14, hat = null, wave = false, skirt = false, s = 1 } = o;
    this.push(x, y, z, ry, 0, 0, s);
    if (skirt) this.cyl('matte', .3, .95, 0, .48, 0, coat, 8, .5); else { this.box('matte', .15, .86, .17, -.1, .43, 0, trouser); this.box('matte', .15, .86, .17, .1, .43, .02, trouser); }
    this.geo('matte', G.cyl(8, .82), 0, 1.13, 0, .235, .62, .16, coat); this.sph('matte', .11, 0, 1.6, .01, skin, 8, 6, 1.18); this.sph('matte', .118, 0, 1.65, -.025, hair, 8, 6, .95);
    this.beam('matte', [-.23, 1.4, 0], [-.28, .92, .06], .1, coat, 6); if (wave) { this.beam('matte', [.23, 1.4, 0], [.4, 1.72, .08], .1, coat, 6); this.sph('matte', .06, .42, 1.78, .09, skin, 6, 5); } else { this.beam('matte', [.23, 1.4, 0], [.28, .92, .06], .1, coat, 6); }
    if (hat === 'cap') { this.cyl('matte', .135, .07, 0, 1.74, 0, 0x1a1d26, 10); this.box('matte', .18, .02, .1, 0, 1.71, .13, 0x111318); } else if (hat === 'bowler') { this.dome('matte', .12, .13, 0, 1.69, 0, 0x1d1a1a, 10); this.cyl('matte', .18, .015, 0, 1.69, 0, 0x1d1a1a, 10); } else if (hat === 'beanie') this.dome('matte', .13, .14, 0, 1.65, 0, 0xb3202a, 10); else if (hat === 'straw') { this.cyl('matte', .11, .1, 0, 1.75, 0, 0xd9bd7c, 10); this.cyl('matte', .23, .015, 0, 1.7, 0, 0xd9bd7c, 12); }
    return this.pop();
  }
  build({ cast = true, receive = true, noCast = ['shopGlass', 'lamp', 'sign'] } = {}) {
    const g = new THREE.Group();
    for (const k in this.b) {
      const B = this.b[k]; if (!B.n) continue; const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(B.pos.slice(0, B.n * 3), 3)); geo.setAttribute('normal', new THREE.BufferAttribute(B.nor.slice(0, B.n * 3), 3)); geo.setAttribute('uv', new THREE.BufferAttribute(B.uv.slice(0, B.n * 2), 2)); geo.setAttribute('color', new THREE.BufferAttribute(B.col.slice(0, B.n * 3), 3)); geo.setIndex(B.idx);
      const m = new THREE.Mesh(geo, MAT[k]); m.castShadow = cast && !noCast.includes(k); m.receiveShadow = receive && k !== 'lamp'; if (k === 'shopGlass') m.renderOrder = 4; g.add(m);
    }
    this.b = {}; return g;
  }
}

/**
 * Lofted hull. +Z is the bow. Every vessel in the game is one of these with different numbers.
 * beam(t), sheer(t): t 0 = stern, 1 = bow.
 */
export function hullShape(o) {
  const S = { L: 24, keel: -1.6, rake: 1.6, bulwark: .9, full: .28, sharp: .85, n: 30, sternRake: .3, ...o };
  S.half = S.half || ((t) => { const b = S.B / 2, s = S.transom ?? .8; return t < .4 ? b * lerp(s, 1, Math.sin(t / .4 * Math.PI / 2)) : b * Math.pow(Math.max(0, 1 - Math.pow((t - .4) / .6, S.bowPow || 2.3)), .8); });
  S.sheer = S.sheer || ((t) => S.h + (S.hBow - S.h) * Math.pow(clamp((t - .3) / .7), 1.8) + (S.hStern ? (S.hStern - S.h) * Math.pow(clamp((.3 - t) / .3), 2) : 0));
  S.pt = (t, y, side = 1) => {
    const top = S.sheer(t), kb = S.keel * (1 - Math.pow(clamp((t - .75) / .25), 2) * .35) * (1 - Math.pow(clamp((.18 - t) / .18), 2) * (S.sternUp ?? .55)), u = clamp((y - kb) / (top - kb));
    const bow = clamp((t - .45) / .55), p = lerp(S.full, S.sharp, bow * bow), w = S.half(t) * Math.pow(u, p);
    return [w * side, y < kb ? kb : y, (t - .5) * S.L + S.rake * (u - .3) * Math.pow(bow, 4) - S.sternRake * (u - .3) * Math.pow(clamp((.12 - t) / .12), 1)];
  };
  S.deckY = (t) => S.sheer(t) - S.bulwark;
  return S;
}
export function buildHull(kit, S, bands, { mat = 'paint', rail = 0x5a4234, railMat = 'wood', inner = 0xe6e2da, deck = 'deck', deckCol = 0xa58f78, railW = .26, railH = .14 } = {}) {
  // bands: [[yFrom(t)|number, colour], ...] ascending; last runs to the sheer
  const n = S.n, ts = Array.from({ length: n + 1 }, (_, i) => Math.pow(i / n, .92)); ts[n] = .998;
  const ys = (t) => { const top = S.sheer(t), k = S.pt(t, -99)[1], a = [k, lerp(k, 0, .4), lerp(k, 0, .75)]; bands.forEach(b => a.push(typeof b[0] === 'function' ? b[0](t, top) : b[0])); a.push(top); for (let i = 1; i < a.length; i++) a[i] = clamp(a[i], a[i - 1], top); return a; };
  const cols = [S.bottom ?? 0x7c1f1c, S.bottom ?? 0x7c1f1c, S.bottom ?? 0x7c1f1c, ...bands.map(b => b[1])];
  for (const side of [1, -1]) {
    const nr = ys(0).length, rows = []; for (let r = 0; r < nr; r++) rows.push(ts.map(t => S.pt(t, ys(t)[r], side))); kit.grid(mat, rows, (r) => cols[r], side > 0);
    kit.grid('paint', [0, 1].map(q => ts.map(t => { const y = lerp(S.deckY(t) - .05, S.sheer(t), q), p = S.pt(t, y, side); p[0] -= side * Math.min(.1, Math.abs(p[0])); return p; })), inner, side < 0);
    const RW = railW, top = ts.map(t => { const p = S.pt(t, S.sheer(t), side); return p; });
    kit.grid(railMat, [[-1, 0], [-1, 1], [1, 1], [1, 0]].map(([w, h]) => top.map(p => [p[0] + side * w * RW * .5 * -1 * -1, p[1] + h * railH - .02, p[2]])), rail, side < 0, (r, c, p) => [p.z / 1.5, r * .12]);
  }
  // transom
  const Y = ys(0), z = (y) => S.pt(0, y); for (let r = 0; r < Y.length - 1; r++) { const a = z(Y[r]), b = z(Y[r + 1]); kit.quad(mat, [a[0], a[1], a[2]], [-a[0], a[1], a[2]], [-b[0], b[1], b[2]], [b[0], b[1], b[2]], cols[r]); }
  const hs = S.half(0), ty = S.sheer(0); kit.box(railMat, hs * 2 + railW, railH, railW, 0, ty + railH / 2 - .02, S.pt(0, ty)[2], rail); kit.quad('paint', [-hs, S.deckY(0), S.pt(0, ty)[2] + .1], [hs, S.deckY(0), S.pt(0, ty)[2] + .1], [hs, ty, S.pt(0, ty)[2] + .1], [-hs, ty, S.pt(0, ty)[2] + .1], inner);
  if (deck) for (let i = 0; i < n; i++) { const a = S.pt(ts[i], S.deckY(ts[i])), b = S.pt(ts[i + 1], S.deckY(ts[i + 1])); kit.quad(deck, [a[0], a[1], a[2]], [-a[0], a[1], a[2]], [-b[0], b[1], b[2]], [b[0], b[1], b[2]], deckCol); }
  return S;
}
export function hullDecal(kit, S, txt, t0, t1, yOff, h, opts, side) {
  const N = 8, uv = SIGNS.text(txt, { w: 768, h: Math.round(768 * h / ((t1 - t0) * S.L)), ...opts });
  const B = 0.035; for (let i = 0; i < N; i++) {
    const q0 = i / N, q1 = (i + 1) / N, f = (q) => side > 0 ? lerp(t1, t0, q) : lerp(t0, t1, q), P = (q, top) => { const t = f(q), y = S.sheer(t) - yOff + (top ? h : 0), p = S.pt(t, y, side); p[0] += side * B; p[2] += B * .5; return p; };
    kit.quad('sign', P(q0, 0), P(q1, 0), P(q1, 1), P(q0, 1), 0xffffff, [lerp(uv[0], uv[2], q0), uv[1], lerp(uv[0], uv[2], q1), uv[3]]);
  }
}
export { G as GEO };

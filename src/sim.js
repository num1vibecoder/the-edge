import { clamp, lerp, smooth, angDiff, TAU, R } from './util.js';
import { seaHeight, lipY, LIP, SEA } from './water.js';
import { landDist, landNormal, current, STACKS, DOCK } from './layout.js';
import * as SH from './ships.js';

const G9 = 9.81;
/** A floating thing. Forces are in tons, masses in tons, metres and seconds. */
export class Body {
  constructor(o) { Object.assign(this, { x: 0, z: 0, h: 0, vx: 0, vz: 0, w: 0, y: 0, vy: 0, pitch: 0, roll: 0, mass: 50, dragF: .4, dragS: 4, L: 10, B: 4, yo: 0, falling: false, fx: 0, fz: 0, tq: 0, tip: 0, bob: 1, landHit: 0 }, o); this.inertia = this.mass * (this.L * this.L + this.B * this.B) / 12; }
  fwd() { return [Math.sin(this.h), Math.cos(this.h)]; }
  world(p) { const s = Math.sin(this.h), c = Math.cos(this.h); return { x: this.x + p[0] * c + p[2] * s, y: this.y + p[1] - Math.sin(this.pitch) * p[2], z: this.z - p[0] * s + p[2] * c }; }
  vel() { return Math.hypot(this.vx, this.vz); }
  force(fx, fz, px, pz) { this.fx += fx; this.fz += fz; if (px !== undefined) this.tq += (pz - this.z) * fx - (px - this.x) * fz; }
  step(dt) {
    if (this.falling) { this.vy -= G9 * dt; this.vz = Math.max(this.vz, 3.2); this.x += this.vx * dt; this.z += this.vz * dt; this.y += this.vy * dt; this.pitch += this.spin * dt; this.roll += this.rspin * dt; this.h += this.w * dt; this.slide(dt); const a = G9 / this.mass; this.vx += this.fx * a * dt; this.vz += this.fz * a * dt; this.fx = this.fz = this.tq = 0; return; }
    const s = Math.sin(this.h), c = Math.cos(this.h), u = this.fixed ? 0 : current(this.x, this.z) * (this.curK ?? 1), rx = this.vx, rz = this.vz - u; const vf = rx * s + rz * c, vs = rx * c - rz * s; const wet = 1 - smooth(-this.L * .25, 2, this.z) * .5; const Ff = -(this.dragF * Math.abs(vf) + this.mass * .0012) * vf * wet, Fs = -(this.dragS * Math.abs(vs) + this.mass * .008) * vs * wet; this.fx += Ff * s + Fs * c; this.fz += Ff * c - Fs * s;
    const a = G9 / this.mass; this.vx += this.fx * a * dt; this.vz += this.fz * a * dt; this.w += this.tq * G9 / this.inertia * dt; this.w -= this.w * Math.min(1, (.55 + Math.abs(this.w) * 2.2) * dt); this.w = clamp(this.w, -1.2, 1.2); this.relF = vf; this.fx = this.fz = this.tq = 0; if (!this.fixed) { this.x += this.vx * dt; this.z += this.vz * dt; this.h += this.w * dt; }
    if (this.z < 6) this.collideLand(); this.float(dt); if (this.z > 2.2) { this.falling = true; this.vy = -.6; this.spin = c * (.3 + R() * .1); this.rspin = s * .3 + R.range(-.05, .05); }
  }
  /** going over: the hull stays on the curved lip and pivots on it until it is clear */
  slide(dt) { if (this.y < -this.L) return; const s = Math.sin(this.h), c = Math.cos(this.h), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch), sr = Math.sin(this.roll), H = (z) => z < 0 ? 0 : z < LIP ? lipY(z) : -999; let pen = 0, at = 0, side = 0; for (let i = -4; i <= 4; i++) { const q = i / 8 * this.L; for (const b of [-.42, .42]) { const e = b * this.B, z = this.z + c * q * cp - s * e, y = this.y - sp * q + sr * e, d = H(z) - y; if (d > pen) { pen = d; at = q; side = e; } } } if (pen > 0) { this.y += pen * Math.min(1, dt * 12); if (this.vy < -1.5) this.vy = lerp(this.vy, -1.5, Math.min(1, dt * 9)); this.spin = clamp(this.spin - at * .16 * dt, -.85, .85); this.rspin = clamp(this.rspin + side * .22 * dt, -.7, .7); } }
  float(dt) {
    const s = Math.sin(this.h), c = Math.cos(this.h), hl = this.L * .42, hb = this.B * .5; const H = (x, z) => z > 0 ? Math.max(lipY(z), -LIP) : seaHeight(x, z); const b = H(this.x + s * hl, this.z + c * hl), st = H(this.x - s * hl, this.z - c * hl), p = H(this.x + c * hb, this.z - s * hb), q = H(this.x - c * hb, this.z + s * hb); const edge = smooth(-this.L * .32, 2, this.z); const y = edge > 0 ? Math.max((b + st) / 2, seaHeight(this.x, Math.min(0, this.z)) - edge * 1.1) : (b + st + p + q) / 4; const k = 1 - Math.exp(-dt * (this.L < 8 ? 7 : 3.2)); this.y = lerp(this.y, (y * this.bob) + this.yo, k); const damp = clamp(14 / this.L, .3, 1); this.pitch = lerp(this.pitch, clamp(-Math.atan2(b - st, hl * 2), -.4, .4) * (edge > 0 ? .7 : damp), k); this.roll = lerp(this.roll, Math.atan2(p - q, hb * 2) * damp * .9 + (this.heel || 0), k);
  }
  collideLand() { const n = this.L > 7 ? [-.36, 0, .36] : [0], s = Math.sin(this.h), c = Math.cos(this.h); this.landHit = 0; for (const q of n) { const x = this.x + s * q * this.L, z = this.z + c * q * this.L, d = landDist(x, z) - this.B * .5; if (d < 0) { const [nx, nz] = landNormal(x, z); this.x += nx * -d * .8; this.z += nz * -d * .8; const vn = this.vx * nx + this.vz * nz; if (vn < 0) { this.landHit = Math.max(this.landHit, -vn); this.vx -= nx * vn * 1.25; this.vz -= nz * vn * 1.25; this.vx *= .985; this.vz *= .985; } this.w += (nx * c - nz * s) * q * .02; } } }
  sync() { const r = this.root; r.position.set(this.x, this.y, this.z); r.rotation.order = 'YXZ'; r.rotation.set(this.pitch, this.h, this.roll); }
}
export function collide(a, b) { const R0 = (a.L + b.L) / 2; if (Math.abs(a.x - b.x) > R0 || Math.abs(a.z - b.z) > R0 || a.falling || b.falling) return 0; let hit = 0; const P = (o) => { const n = Math.max(1, Math.round(o.L / o.B)), s = Math.sin(o.h), c = Math.cos(o.h); return Array.from({ length: n }, (_, i) => { const q = n === 1 ? 0 : (i / (n - 1) - .5) * (o.L - o.B); return [o.x + s * q, o.z + c * q, q]; }); }; const A = P(a), B = P(b), rr = (a.B + b.B) * .48; for (const p of A) for (const q of B) { const dx = p[0] - q[0], dz = p[1] - q[1], d = Math.hypot(dx, dz) || .01; if (d < rr) { const nx = dx / d, nz = dz / d, o = rr - d, ma = a.fixed ? 1e6 : a.mass, mb = b.fixed ? 1e6 : b.mass, ka = mb / (ma + mb), kb = ma / (ma + mb); a.x += nx * o * ka * .6; a.z += nz * o * ka * .6; b.x -= nx * o * kb * .6; b.z -= nz * o * kb * .6; const vn = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz; if (vn < 0) { hit = Math.max(hit, -vn); const j = -vn * 1.2; a.vx += nx * j * ka; a.vz += nz * j * ka; b.vx -= nx * j * kb; b.vz -= nz * j * kb; } } } return hit; }

/** spring line between a hook on `a` and the tow point on `b` */
export class TowLine {
  constructor(a, pa, b, pb, len, limit) { Object.assign(this, { a, pa, b, pb, len, limit, T: 0, show: 0, stress: 0, snapped: false }); }
  step(dt) { const p = this.a.world(this.pa), q = this.b.world(this.pb), dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z, d = Math.hypot(dx, dy, dz) || .01; let T = 0; if (d > this.len) { const va = [this.a.vx + this.a.w * (p.z - this.a.z), this.a.vz - this.a.w * (p.x - this.a.x)], vb = [this.b.vx + this.b.w * (q.z - this.b.z), this.b.vz - this.b.w * (q.x - this.b.x)], rv = ((vb[0] - va[0]) * dx + (vb[1] - va[1]) * dz) / d, m = Math.min(this.a.mass, this.b.mass); const k = Math.min(3.2, m * .16), c = Math.min(4, m * .055); T = Math.max(0, k * (d - this.len) + c * rv); if (this.b.falling) T = Math.max(T, Math.min(this.b.mass * 1.0, (d - this.len) * 26)); T = Math.min(T, 260); } this.T = T; this.show = lerp(this.show, T, 1 - Math.exp(-dt * 7)); this.dist = d; const nx = dx / d, nz = dz / d; this.a.force(nx * T, nz * T, p.x, p.z); this.b.force(-nx * T, -nz * T, q.x, q.z); if (this.b.falling) this.b.vy += T * G9 / this.b.mass * dt * .55 * Math.min(1, -dy / d + .2); const over = this.show / this.limit; this.stress = clamp(this.stress + (over > 1 ? Math.min(this.b.falling ? .42 : 2, (over - .8) * .62) * dt : -dt * .4), 0, 1); if (this.stress >= 1) this.snapped = true; this.p = p; this.q = q; }
}

/* ---- route finding round the island ---- */
const NODES = [[250, -505], [205, -400], [430, -545], [470, -430], [470, -200], [440, -110], [110, -800], [-60, -800], [-150, -700], [-150, -480], [-140, -240], [-150, -100], [170, -640], [330, -640]];
const los = (a, b, m = 15) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(d / 9); for (let i = 1; i < n; i++) if (landDist(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n) < m) return false; return true; };
const ADJ = NODES.map((a, i) => NODES.map((b, j) => i !== j && los(a, b) ? Math.hypot(a[0] - b[0], a[1] - b[1]) : 0));
export function route(from, to) { if (los(from, to, 10)) return [to]; const n = NODES.length, D = NODES.map(p => los(from, p, 8) ? Math.hypot(p[0] - from[0], p[1] - from[1]) : 1e9), prev = Array(n).fill(-1), done = Array(n).fill(false); const E = NODES.map(p => los(p, to, 8) ? Math.hypot(p[0] - to[0], p[1] - to[1]) : 1e9); for (let k = 0; k < n; k++) { let u = -1; for (let i = 0; i < n; i++) if (!done[i] && (u < 0 || D[i] < D[u])) u = i; if (u < 0 || D[u] >= 1e9) break; done[u] = true; for (let v = 0; v < n; v++) if (ADJ[u][v] && D[u] + ADJ[u][v] < D[v]) { D[v] = D[u] + ADJ[u][v]; prev[v] = u; } } let b = -1; for (let i = 0; i < n; i++) if (b < 0 || D[i] + E[i] < D[b] + E[b]) b = i; if (D[b] + E[b] >= 1e9) return [to]; const P = [to]; while (b >= 0) { P.unshift(NODES[b]); b = prev[b]; } return P; }

/* ---- things adrift ---- */
export const KINDS = {
  crate: { name: 'Crate', mass: 2, dragF: .35, dragS: .35, L: 2, B: 2, yo: .35, pick: 'crate', w: 20, make: () => ({ root: SH.makeCrate(false) }) },
  contraband: { name: 'Marked crate', mass: 2, dragF: .35, dragS: .35, L: 2, B: 2, yo: .35, pick: 'contraband', w: 6, make: () => ({ root: SH.makeCrate(true) }) },
  container: { name: 'Shipping container', mass: 16, dragF: 1.0, dragS: 1.6, value: 180, w: 15, yo: -.1, make: () => ({ root: SH.makeContainer(), L: 6.2, B: 2.5, towBow: [0, .9, 3.1] }) },
  rowboat: { name: 'Rowing boat', mass: 2.5, dragF: .2, dragS: .7, value: 70, rep: 3, souls: 1, distress: true, w: 8, make: SH.makeRowboat },
  smack: { name: 'Fishing smack', mass: 34, dragF: .62, dragS: 4, value: 190, rep: 5, souls: 2, distress: true, w: 11, names: ['Mary Ellen', 'Good Intent', 'Two Brothers', 'Provider', 'Morning Star', 'Bonny Lass', 'Silver Darling', 'Children\u2019s Friend', 'Hopeful', 'Girl Pat', 'Fair Chance', 'Boy Leslie', 'Ebenezer', 'Our Lizzie', 'Speedwell', 'Guide Me'], make: () => SH.makeSmack([0x1f6d63, 0x2c4a7a, 0x7a2f2f, 0x3b5a3a][R.int(0, 3)]) },
  bargeA: { name: 'Container barge', mass: 130, dragF: 1.25, dragS: 8, value: 460, w: 7, make: () => SH.makeBarge('containers') },
  bargeB: { name: 'Cargo barge', mass: 110, dragF: 1.15, dragS: 8, value: 380, w: 7, make: () => SH.makeBarge('crates') },
  bargeC: { name: 'Pleasure barge', mass: 85, dragF: 1.05, dragS: 7, value: 300, rep: 4, souls: 2, distress: true, w: 5, make: () => SH.makeBarge('benches') },
  yacht: { name: 'Steam yacht', mass: 180, dragF: 1.0, dragS: 11, value: 820, rep: 9, souls: 3, distress: true, day: 2, w: 4, names: ['Isolde'], make: SH.makeYacht },
  ferry: { name: 'Passenger ferry', mass: 300, dragF: 1.55, dragS: 13, value: 1050, rep: 22, souls: 83, distress: true, day: 3, w: 3, names: ['Lady of the Lip', 'Queen Morwenna'], make: SH.makeFerry },
  wreck: { name: 'Rusted wreck', mass: 210, dragF: 2.1, dragS: 14, value: 620, w: 8, board: true, make: () => SH.makeWreck(R.int(1, 999)) },
  freighter: { name: 'Freighter, engines dead', mass: 900, dragF: 5.2, dragS: 30, value: 2900, rep: 30, souls: 24, distress: true, heavy: true, day: 5, w: 1.5, names: ['Baltic Trader', 'Port Sorrow'], make: () => SH.makeFreighter() },
  whale: { name: 'Stranded whale', mass: 90, dragF: 4.4, dragS: 9, value: 350, rep: 28, heavy: true, whale: true, w: 0, make: SH.makeWhale },
};
export class Salvage extends Body {
  constructor(kind, x, z, h) { const K = KINDS[kind], m = K.make(); super({ mass: K.mass, dragF: K.dragF, dragS: K.dragS, L: m.L || K.L, B: m.B || K.B, yo: K.yo || 0, x, z, h: h ?? R() * TAU }); this.kind = kind; this.K = K; this.model = m; this.root = m.root; this.towBow = m.towBow || [0, .6, this.L / 2]; this.title = K.names ? `${K.name} '${R.pick(K.names)}'` : K.name; this.value = K.value ? Math.round(K.value * R.range(.85, 1.2) / 5) * 5 : 0; this.known = false; this.lines = 0; this.claimed = null; this.flareT = R.range(3, 14); this.bellT = R.range(0, 5); this.vz = current(x, z); this.scrap = K.board ? 7 : 0; this.whale = !!K.whale; if (kind === 'container') this.roll0 = R.range(-.1, .1); }
}

/* ---- other captains ---- */
export class Tug extends Body {
  constructor(style, x, z, h, thrust = 34) { const m = SH.makeTug(style); super({ mass: m.L > 28 ? 330 : 200, dragF: m.L > 28 ? .42 : .36, dragS: 6.5, L: m.L, B: m.B, x, z, h }); this.m = m; this.root = m.root; this.style = style; this.title = m.name.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()); this.thrust = thrust; this.th = 0; this.rud = 0; this.state = 'idle'; this.path = []; this.line = null; this.target = null; this.stuck = 0; this.wait = 0; this.smokeT = 0; }
  goTo(x, z) { this.dest = [x, z]; this.path = route([this.x, this.z], [x, z]); this.rt = 6; }
  /** steer along the path; returns distance to the final point */
  sail(dt, speed = 1) {
    if (!this.dest) return 0; this.rt -= dt; if (this.rt < 0) { this.path = route([this.x, this.z], this.dest); this.rt = 7 + R() * 3; } const last = Math.hypot(this.dest[0] - this.x, this.dest[1] - this.z); while (this.path.length > 1 && Math.hypot(this.path[0][0] - this.x, this.path[0][1] - this.z) < 26) this.path.shift(); const p = this.path[0] || this.dest; let dx = p[0] - this.x, dz = p[1] - this.z; const d = Math.hypot(dx, dz) || 1, cur = current(this.x, this.z); dx = dx / d; dz = dz / d - clamp(cur / 9, 0, .7);
    const [s, c] = this.fwd(), ahead = 16 + Math.abs(this.relF || 0) * 3.4, ld = landDist(this.x + s * ahead, this.z + c * ahead); if (ld < 13 && last > 34) { const [nx, nz] = landNormal(this.x + s * ahead, this.z + c * ahead), k = (13 - ld) / 13 * 1.5; dx += nx * k; dz += nz * k; } if (this.z > -26 && !this.line) dz -= 1.4;
    const e = angDiff(this.h, Math.atan2(dx, dz)); this.rud = clamp(e * 1.7 - this.w * 1.6, -1, 1); this.th = clamp(speed * (Math.abs(e) > 1.3 ? .35 : 1), -1, 1); if (last < 40) this.th *= clamp(last / 40, .16, 1); return last;
  }
  drive(dt) { const [s, c] = this.fwd(), F = this.th * this.thrust, vf = this.relF || 0; this.force(s * F, c * F); this.tq += this.rud * (Math.abs(vf) * vf * 1.7 + Math.max(0, this.th) * this.thrust * 5.2) * (this.mass / 200); }
}
export { STACKS, DOCK, los };

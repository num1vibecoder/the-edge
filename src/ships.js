import * as THREE from 'three';
import { Kit, hullShape, buildHull, hullDecal } from './kit.js';
import { MAT, canvas } from './textures.js';
import { mulberry, lerp, noise3 } from './util.js';

export const COL = { orange: 0xe8431a, navy: 0x1c2f66, white: 0xe9e7e2, black: 0x15161a, mahog: 0x8a4a30, red: 0x8f1f22, cream: 0xe0d6bf, buff: 0xd9a63c, teal: 0x17797c, yellow: 0xd9a21f };

const lifebuoy = (k, x, y, z, ry) => { for (let i = 0; i < 8; i++) k.push(x, y, z, ry, 0, i * Math.PI / 4).tor('paint', .34, .09, 0, 0, 0, i % 2 ? 0xe8e4dc : 0xe0431d, 0, 0, 0, 6, 4, Math.PI / 4).pop(); };
const porthole = (k, x, y, z, ry, r = .24) => { k.push(x, y, z, ry); k.tor('brass', r, r * .22, 0, 0, .02, 0xffffff, 0, 0, 0, 6, 14); k.cyl('winLit', r * .95, .03, 0, 0, 0, 0xffffff, 12, 1, Math.PI / 2); k.pop(); };
const cowl = (k, x, y, z, h, s = 1, ry = 0) => { k.push(x, y, z, ry); k.cylb('paint', .2 * s, h, 0, 0, 0, COL.white, 10); k.sph('paint', .34 * s, 0, h + .1 * s, .06 * s, COL.white, 12, 8, 1.05); k.cyl('matte', .27 * s, .06, 0, h + .12 * s, .37 * s, 0x2a1512, 12, 1, Math.PI / 2); k.pop(); };
const bollard = (k, x, y, z, s = 1) => { k.cylb('paint', .14 * s, .45 * s, x, y, z, 0x1b1c21, 8); k.cylb('paint', .2 * s, .1 * s, x, y + .42 * s, z, 0x1b1c21, 8); };
const lampBox = (k, x, y, z, c, s = .16) => k.box('lamp', s, s, s, x, y, z, c);
const flag = (k, x, y, z, w, h, col, emblem) => { k.push(x, y, z, Math.PI / 2 * -1); k.grid('cloth', [0, 1].map(r => Array.from({ length: 7 }, (_, i) => [i / 6 * w, r * h, Math.sin(i * 1.3) * .08 * i / 6 * w])), col); if (emblem) { k.sign(emblem, h * .8, h * .8, w * .5, h * .5, .1, 0, { fg: '#e8e6e0', size: .8, font: 'Segoe UI Symbol, serif' }); k.sign(emblem, h * .8, h * .8, w * .5, h * .5, -.1, Math.PI, { fg: '#e8e6e0', size: .8, font: 'Segoe UI Symbol, serif' }); } k.pop(); };

/* ------------------------------------------------------------------ tugs */
export const TUG_STYLES = {
  white_falls: { name: 'WHITE FALLS', hull: COL.orange, band: COL.navy, house: COL.white, funnel: COL.orange, top: COL.black, wood: COL.mahog, L: 24 },
  heron: { name: 'HERON', hull: COL.teal, band: 0x0f4d50, house: COL.cream, funnel: 0x1b9a9a, top: COL.black, wood: 0x7d4a33, L: 21 },
  brisk: { name: 'BRISK', hull: COL.yellow, band: 0x2a2a30, house: COL.white, funnel: 0x26272d, top: 0x101114, wood: 0x6f4029, L: 22.5 },
  maggie: { name: 'MAGGIE', hull: 0xa3262a, band: 0x31343c, house: 0xd8dade, funnel: 0xe4e4e2, top: COL.black, wood: 0x7d4a33, L: 22 },
  cormorant: { name: 'CORMORANT', hull: 0x17181f, band: 0x17181f, house: COL.cream, funnel: 0xc4202c, top: COL.black, wood: 0x8a5134, L: 31, tyres: true, stripe: 0xe4e2dc },
  police: { name: 'HARBOUR POLICE', hull: 0x16203f, band: 0xe4e2dc, house: COL.white, funnel: 0x15161a, top: COL.cream, wood: 0x6f4029, L: 19, stripe: 0xe4e2dc },
};
export function makeTug(styleId, { player = false } = {}) {
  const st = TUG_STYLES[styleId], k = new Kit(), s = st.L / 24, W = 7.5 * (st.L > 28 ? 1.05 : 1), root = new THREE.Group();
  const S = hullShape({ L: st.L, B: W, h: 1.55, hBow: 3.15, hStern: 1.7, keel: -1.9, transom: .8, rake: 1.3, bottom: 0x7e1c20, bulwark: .85, n: 30, bowPow: 2.5 });
  const bands = [[-.12, 0x141418], [.18, st.hull]]; if (st.stripe) bands.push([(t, top) => top - .62, st.stripe], [(t, top) => top - .4, st.hull]);
  buildHull(k, S, bands, { rail: 0x6e5444, deckCol: 0xb09a84 });
  const dy = S.deckY(.5), Z = (z) => z * s, zs = S.pt(0, 1.2)[2];
  // rubbing strake + fenders
  for (const sd of [1, -1]) {
    k.path('paint', Array.from({ length: 20 }, (_, i) => { const p = S.pt(.02 + i / 19 * .93, .72 + Math.pow(i / 19, 2) * .9, sd); p[0] += sd * .05; return p; }), .2, st.tyres ? 0x101015 : 0x3a2a22, 6);
    for (let i = 0; i < 8; i++) { const t = .08 + i * .095, p = S.pt(t, .95, sd); if (st.tyres) { if (i % 2 === 0) k.tor('matte', .42, .15, p[0] + sd * .16, .85, p[2], 0x121214, 0, Math.PI / 2, 0, 8, 16); } else k.cyl('rope', .19, 1.0, p[0] + sd * .3, .82, p[2], 0xb0a48e, 9); }
  }
  k.tor('rope', .85, .26, 0, S.sheer(1) - .55, S.L / 2 + .15, 0xbdb09a, Math.PI / 2, 0, 0, 8, 14, Math.PI); // bow pudding
  // stern plate and white flashes
  k.sign(st.name, Math.min(3.3, st.name.length * .33), .52, 0, S.sheer(0) - .5, zs - .11, Math.PI, { bg: '#5b3420', fg: '#e8cf8f', border: '#b98d4a', size: .56 });
  for (const sd of [1, -1]) k.tri('paint', [sd * 2.9, 1.62, zs - .1], [sd * 1.85, 1.62, zs - .1], [sd * 2.6, .72, S.pt(0, .72)[2] - .06], COL.white), k.tri('paint', [sd * 1.85, 1.62, zs - .1], [sd * 2.9, 1.62, zs - .1], [sd * 2.6, .72, S.pt(0, .72)[2] - .06], COL.white);
  for (const sd of [1, -1]) hullDecal(k, S, st.name, .74, .93, .98, .62, { fg: st.stripe ? '#d9c48c' : '#efece4', size: .8, italic: true, spacing: 3 }, sd);
  // deckhouse
  const hz0 = Z(-2.2), hz1 = Z(6.4), hL = hz1 - hz0, hc = (hz0 + hz1) / 2, hW = 4.7, hTop = dy + 2.35;
  k.boxb('paint', hW, 2.0, hL, 0, dy, hc, st.house); k.boxb('paint', hW + .06, .42, hL + .06, 0, hTop - .42, hc, st.band); k.boxb('deck', hW + .36, .1, hL + .36, 0, hTop, hc, 0xa8937e);
  for (const sd of [1, -1]) { for (const z of [-1.2, .4, 3, 4.6]) porthole(k, sd * (hW / 2 + .02), dy + 1.22, Z(z), sd * Math.PI / 2); k.boxb('wood', .07, 1.65, .75, sd * (hW / 2 + .01), dy + .12, Z(1.7), 0xe9e7e2); lifebuoy(k, sd * (hW / 2 + .1), dy + 1.05, Z(-.45), Math.PI / 2); }
  for (const x of [-1.4, 0, 1.4]) porthole(k, x, dy + 1.2, hz1 + .02, 0);
  k.rail([[-hW / 2, hTop + .1, Z(2.1)], [-hW / 2, hTop + .1, hz0], [hW / 2, hTop + .1, hz0], [hW / 2, hTop + .1, Z(2.1)]], .95, 0x17191f, .055, 1.3);
  for (let i = 0; i < 6; i++) k.box('paint', .5, .05, .06, hW / 2 + .22, dy + .3 + i * .36, Z(-1.75), 0x17191f); k.beam('paint', [hW / 2 + .22, dy, Z(-1.75) + .0], [hW / 2 + .22, hTop + .9, Z(-1.75)], .05, 0x17191f);
  // wheelhouse: real openings so the bridge camera can sit inside
  const wz0 = Z(2.5), wz1 = wz0 + 3.6, wW = 4.05, wy = hTop + .1, wh = 2.25, wc = (wz0 + wz1) / 2, wl = st.wood;
  for (const sd of [1, -1]) {
    k.boxb('wood', .12, .98, 3.6, sd * wW / 2, wy, wc, wl); k.boxb('wood', .12, .4, 3.6, sd * wW / 2, wy + wh - .4, wc, wl); for (let i = 0; i <= 4; i++) k.boxb('wood', .16, wh, .16, sd * wW / 2, wy, lerp(wz0, wz1, i / 4), wl);
    for (let i = 0; i < 4; i++) k.box('wood', .05, .6, .72, sd * (wW / 2 + .06), wy + .5, lerp(wz0, wz1, (i + .5) / 4), 0x7a3f29);
  }
  for (const [z, q] of [[wz0, 0], [wz1, 1]]) { k.boxb('wood', wW, q ? .92 : .98, .12, 0, wy, z, wl); k.boxb('wood', wW, .4, .12, 0, wy + wh - .4, z, wl); for (let i = 0; i <= 5; i++) k.boxb('wood', .14, wh, .16, lerp(-wW / 2, wW / 2, i / 5), wy, z, wl); for (let i = 0; i < 5; i++) if (q) k.box('wood', .6, .55, .05, lerp(-wW / 2, wW / 2, (i + .5) / 5), wy + .48, z + .08, 0x7a3f29); }
  k.boxb('paint', wW + .8, .14, 4.4, 0, wy + wh, wc, 0xe4e6ea); k.boxb('wood', wW + .7, .1, 4.3, 0, wy + wh - .08, wc, wl);
  const rf = wy + wh + .14; k.rail([[-2.2, rf, wz0 - .2], [2.2, rf, wz0 - .2], [2.2, rf, wz1 + .2], [-2.2, rf, wz1 + .2], [-2.2, rf, wz0 - .2]], .6, 0xffffff, .04, 1.1, 2, 'brass');
  k.sign(st.name, 1.9, .3, 0, wy + .12, wz1 + .13, 0, { bg: '#5b3420', fg: '#e8cf8f', size: .6 }); k.cylb('brass', .16, .28, 1.2, rf, wz1 - .5, 0xffffff, 10, .4); k.cylb('brass', .1, .5, -1.3, rf, wz0 + .5, 0xffffff, 8);
  // funnel
  const fz = Z(-.15), fR = st.L > 28 ? 1.35 : .98, fH = st.L > 28 ? 6.6 : 5.2; k.push(0, hTop + .1, fz, 0, -.055); k.cylb('paint', fR, fH * .78, 0, 0, 0, st.funnel, 24, .97); k.cylb('paint', fR * .985, fH * .24, 0, fH * .77, 0, st.top, 24, .98); k.cyl('matte', fR * .84, .06, 0, fH * 1.012, 0, 0x050505, 20); k.tor('paint', fR * .95, .07, 0, fH * 1.01, 0, st.top, Math.PI / 2, 0, 0, 6, 24); k.tor('brass', fR * .98, .045, 0, fH * .77, 0, 0xffffff, Math.PI / 2, 0, 0, 6, 24); k.cylb('brass', .07, fH * .92, fR + .1, 0, .1, 0xffffff, 8); if (player) for (const sd of [1, -1]) k.sign('\u2656', 1.3, 1.7, sd * (fR + .02), fH * .42, 0, sd * Math.PI / 2, { fg: '#f0ebe0', font: 'Segoe UI Symbol, serif', size: .95, res: 2 }); k.pop();
  // mast
  const mz = wz0 - .55, my = hTop + .1; k.cylb('wood', .13, 7.6, 0, my, mz, 0x9a5a38, 8, .6); k.box('wood', 2.5, .1, .1, 0, my + 5.6, mz, 0x9a5a38); lampBox(k, 1.2, my + 5.6, mz, 0xff2a1a); lampBox(k, -1.2, my + 5.6, mz, 0x2dff62); lampBox(k, 0, my + 7.0, mz + .16, 0xfff2cf, .18);
  for (const sd of [1, -1]) k.beam('matte', [0, my + 7.2, mz], [sd * 2.3, my, Z(-1.6)], .03, 0x111111, 4); k.beam('matte', [0, my + 7.4, mz], [0, S.sheer(1), S.L / 2 - .3], .03, 0x111111, 4); k.tri('cloth', [0, my + 7.5, mz], [0, my + 7.1, mz], [0, my + 7.3, mz - .9], st.hull);
  cowl(k, 1.9, dy, Z(7.3), 2.0, 1, 0); cowl(k, -1.9, dy, Z(7.3), 2.0, 1, 0); cowl(k, 2.75, dy, Z(-1.0), 2.9, 1.05, .4);
  // foredeck: windlass, bollards, coil
  const fy = S.deckY(.86); k.cylb('paint', .42, .75, 0, fy, Z(9), 0x1b1c21, 12, .8); k.cylb('brass', .46, .14, 0, fy + .72, Z(9), 0xffffff, 12); bollard(k, 1, fy - .1, Z(8.6)); bollard(k, -1, fy - .1, Z(8.6)); k.tor('rope', .5, .12, 1.7, dy + .75, Z(8.1), 0xc9bda6, Math.PI / 2); k.tor('rope', .42, .1, 1.7, dy + .92, Z(8.1), 0xc9bda6, Math.PI / 2);
  // aft: towing winch, tow hoop, hook
  k.boxb('paint', 2.9, .3, 1.5, 0, dy, Z(-3.7), 0x1b1c21); k.cyl('rope', .52, 1.8, 0, dy + .82, Z(-3.7), 0x8a8374, 14, 1, 0, 0, Math.PI / 2); for (const x of [-1, 1]) { k.cyl('brass', .78, .16, x, dy + .82, Z(-3.7), 0xffffff, 18, 1, 0, 0, Math.PI / 2); k.boxb('paint', .16, 1.1, .5, x * 1.25, dy, Z(-3.7), 0x1b1c21); }
  k.push(0, dy + .1, Z(-8.6)); k.geo('paint', new THREE.TorusGeometry(2.75, .11, 8, 24, Math.PI), 0, 0, 0, 1, .42, 1, 0xa32226); k.pop(); k.cylb('paint', .22, 1.1, 0, dy, Z(-6.1), 0x1b1c21, 10); k.tor('metal', .2, .07, 0, dy + 1.15, Z(-6.3), 0x55585f, 0, 0, 0, 6, 12); for (const x of [-2.1, 2.1]) bollard(k, x, dy, Z(-10.2), 1.1); k.cylb('deck', .55, .06, -1.1, dy, Z(-9.6), 0x6c5a4a, 14); k.cylb('deck', .55, .06, 1.1, dy, Z(-8), 0x6c5a4a, 14);
  if (styleId === 'cormorant' || styleId === 'police') { k.cylb('wood', .07, 4.6, 0, S.sheer(0), zs + .3, 0x9a5a38, 6); flag(k, 0, S.sheer(0) + 3.2, zs + .25, 2, 1.25, styleId === 'police' ? 0x1c2f66 : 0x101114, styleId === 'police' ? '\u2693' : '\u2620'); }
  if (!player) k.person(0, wy, wz1 - 1.25, 0, { coat: 0x23262e, hat: 'cap' }); if (!player) k.person(1.4, dy, Z(-7.2), 2, { coat: 0x5b6b3c, hat: 'beanie' });
  const base = k.build(); root.add(base);
  const out = { root, S, L: st.L, B: W, dy, hTop, wy, wz0, wz1, rf, name: st.name, towStern: [0, dy + 1.15, Z(-6.4)], towBow: [0, S.sheer(1) - .1, S.L / 2 - .4], funnel: [0, hTop + fH + .25, fz - .3], parts: {}, style: st, bow: S.L / 2, stern: zs };
  if (player) {
    // the captain would block the bridge camera, so they stand in a group of their own
    { const q = new Kit(); q.person(0, wy, wz1 - 1.25, 0, { coat: 0x131c3c, hat: 'cap' }); out.captain = q.build(); root.add(out.captain); }
    const part = (id, fn) => { const q = new Kit(); fn(q); const g = q.build(); g.visible = false; root.add(g); out.parts[id] = g; };
    part('boiler', q => { for (const sd of [1, -1]) { q.cylb('paint', .36, 4.1, sd * 1.5, hTop + .1, fz + .35, st.funnel, 14); q.cylb('paint', .38, .75, sd * 1.5, hTop + 4.1, fz + .35, COL.black, 14); } });
    part('winch', q => { // aft bridge with canopy
      const y = dy + 2.5, z0 = Z(-5.9), z1 = Z(-2.7); for (const x of [-2, 2]) for (const z of [z0, z1]) q.boxb('paint', .16, 2.5, .16, x, dy, z, 0x1b1c21); q.boxb('deck', 4.3, .14, z1 - z0 + .3, 0, y, (z0 + z1) / 2, 0xb09a84); q.rail([[-2.1, y + .1, z1], [-2.1, y + .1, z0], [2.1, y + .1, z0], [2.1, y + .1, z1]], .95, 0xffffff, .045, 1.2, 2, 'brass');
      for (const x of [-2, 2]) for (const z of [z0, z1]) q.beam('paint', [x, y, z], [x, y + 2.35, z], .07, 0xe4e6ea); q.boxb('paint', 4.6, .1, z1 - z0 + .7, 0, y + 2.35, (z0 + z1) / 2, 0xe4e6ea); q.boxb('wood', 3.2, 1.15, .5, 0, y + .1, z1 - .3, st.wood); for (const x of [-1, 1]) { q.cyl('brass', .36, .1, x, y + 1.5, z1 - .5, 0xffffff, 18, 1, -Math.PI / 2 + .3); q.cyl('paint', .3, .11, x, y + 1.51, z1 - .51, 0xf4f0e2, 18, 1, -Math.PI / 2 + .3); } });
    part('lamps', q => { q.box('paint', 3.6, .2, .2, 0, rf + 1.25, wz1 - .4, 0x1b1c21); for (const x of [-1.7, 1.7]) q.boxb('paint', .2, 1.25, .2, x, rf, wz1 - .4, 0x1b1c21); for (const x of [-1.2, -.4, .4, 1.2]) { q.cyl('brass', .33, .5, x, rf + 1.25, wz1 - .1, 0xffffff, 14, .55, -Math.PI / 2); q.cyl('lamp', .28, .04, x, rf + 1.25, wz1 + .16, 0xfff0c8, 14, 1, Math.PI / 2); } });
    part('gun', q => { const y = S.deckY(.8); q.cylb('paint', .55, .95, 0, y - .1, Z(7.2), 0x1b1c21, 12, .7); q.boxb('paint', 1.5, 1.1, .12, 0, y + .8, Z(6.85), COL.navy); q.push(0, y + 1.25, Z(7.6), 0, -.16); q.cyl('brass', .19, 2.2, 0, 0, .6, 0xffffff, 12, .8, Math.PI / 2); q.tor('metal', .2, .05, 0, 0, 1.2, 0x33343a); q.beam('metal', [0, 0, 1.6], [0, 0, 2.7], .09, 0x777b84, 6); q.beam('metal', [0, 0, 2.7], [.35, 0, 2.3], .07, 0x777b84, 6); q.beam('metal', [0, 0, 2.7], [-.35, 0, 2.3], .07, 0x777b84, 6); q.pop(); });
    part('bow', q => { for (const sd of [1, -1]) { const N = 14; for (let i = 0; i < N; i++) { const t0 = .66 + i / N * .337, t1 = .66 + (i + 1) / N * .337, P = (t, y) => { const p = S.pt(t, y, sd); p[0] += sd * .05; return p; }, a = S.sheer(t0), b = S.sheer(t1), Q = (m, y0a, y1a, y0b, y1b, c) => sd > 0 ? q.quad(m, P(t1, y0b), P(t0, y0a), P(t0, y1a), P(t1, y1b), c) : q.quad(m, P(t0, y0a), P(t1, y0b), P(t1, y1b), P(t0, y1a), c); Q('paint', .35, a - .5, .35, b - .5, COL.navy); Q('paint', a - .5, a, b - .5, b, i % 2 ? 0xe9e7e2 : 0x7c1626); if (i % 2 === 0) q.box('brass', .07, .07, .07, ...P(t0 + .01, .9), 0xffffff); } q.push(...S.pt(.86, 1.75, sd)); q.sph('rope', .34, sd * .22, 0, 0, 0xbdb09a, 10, 8, 1, 3.2); q.pop(); } });
    part('net', q => { q.boxb('paint', .16, 2.6, .16, -2.6, dy, Z(-9.7), 0x1b1c21); q.boxb('paint', .16, 2.6, .16, 2.6, dy, Z(-9.7), 0x1b1c21); q.box('paint', 5.4, .16, .16, 0, dy + 2.6, Z(-9.7), 0x1b1c21); for (let i = 0; i < 9; i++) q.sph('matte', .16, -2 + i * .5, dy + .2, Z(-9.4) + (i % 3) * .12, 0xe8641e, 8, 6); q.sph('rope', .7, 0, dy + .3, Z(-9.1), 0x8f8a78, 10, 7, .5, .8); });
    buildBridge(out, st);
  }
  return out;
}

/* the three brass instruments, drawn once and shared by the HUD and the bridge */
export const GAUGE = { load: canvas(512, 512), steam: canvas(512, 512), tex: {} };
function buildBridge(o, st) {
  const k = new Kit(), z = o.wz1 - .42, y = o.wy; k.boxb('wood', 3.7, .72, .5, 0, y, z + .06, st.wood); k.push(0, y + .98, z, 0, -.62); k.box('wood', 3.7, .06, .95, 0, 0, -.1, 0x9c5a3c); k.beam('brass', [-1.85, .04, -.55], [1.85, .04, -.55], .035, 0xffffff, 6);
  for (const x of [-.95, .95]) k.tor('brass', .37, .045, x, .05, -.1, 0xffffff, Math.PI / 2, 0, 0, 8, 28); k.pop();
  k.cylb('brass', .1, 1.25, -1.62, y, z - .75, 0xffffff, 10); k.cyl('brass', .2, .16, -1.62, y + 1.35, z - .75, 0xffffff, 16, 1, 0, 0, Math.PI / 2);
  k.cylb('brass', .05, .4, 0, y + 1.0, z + .1, 0xffffff, 8); k.sph('brass', .17, 0, y + 1.42, z + .1, 0xffffff, 14, 10); // compass bowl
  const g = k.build({ cast: false }); o.root.add(g); o.bridge = g;
  for (const [id, x] of [['steam', .95], ['load', -.95]]) {
    const t = new THREE.CanvasTexture(GAUGE[id]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; GAUGE.tex[id] = t;
    const m = new THREE.Mesh(new THREE.CircleGeometry(.36, 40), new THREE.MeshStandardMaterial({ map: t, roughness: .35, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: .12 })); const h = new THREE.Group(); h.position.set(0, y + .98, z); h.rotation.x = -.62; m.position.set(x, .06, -.1); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.PI; h.add(m); g.add(h);
  }
  const w = new Kit(); w.tor('wood', .5, .05, 0, 0, 0, 0x5a3324, 0, 0, 0, 8, 24); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; w.beam('wood', [0, 0, 0], [Math.cos(a) * .68, Math.sin(a) * .68, 0], .05, 0x5a3324, 6); } w.cyl('brass', .1, .1, 0, 0, 0, 0xffffff, 12, 1, Math.PI / 2);
  const wheel = w.build({ cast: false }); wheel.position.set(0, y + .74, z - .7); wheel.scale.setScalar(.9); wheel.rotation.x = -.15; g.add(wheel); o.wheel = wheel; wheel.rotation.order = 'YXZ';
}

/* --------------------------------------------------------------- salvage */
const rnd = mulberry(99);
export function makeContainer(col) { const k = new Kit(), c = col ?? rnd.pick([0xc23b22, 0xd99a22, 0x2c6fb0, 0x5b3b8c, 0x2f8a4d, 0xa9adb0, 0xd0661f]); k.box('corr', 2.5, 2.5, 6.2, 0, 0, 0, c); for (const x of [-1.25, 1.25]) for (const z of [-3.1, 3.1]) k.box('paint', .14, 2.56, .14, x, 0, z, c); for (const y of [-1.25, 1.25]) for (const x of [-1.25, 1.25]) k.box('paint', .14, .14, 6.26, x, y, 0, c); return k.build(); }
export function makeCrate(contraband) { const k = new Kit(), s = 2, c = contraband ? 0x7a5b45 : 0xb07a4c; k.box('wood', s * .96, s * .96, s * .96, 0, 0, 0, c); for (const y of [-1, 1]) for (const a of [0, 1]) for (const q of [-1, 1]) k.box('wood', a ? s * 1.02 : .2, .2, a ? .2 : s * 1.02, a ? 0 : q * s * .46, y * s * .46, a ? q * s * .46 : 0, 0x7c5030); for (const x of [-1, 1]) for (const z of [-1, 1]) k.box('wood', .2, s, .2, x * s * .46, 0, z * s * .46, 0x7c5030); for (const q of [-1, 1]) k.tor('rope', .4, .05, 0, .35, q * 1.03, 0xc9bda6, 0, 0, Math.PI, 6, 10, Math.PI); if (contraband) { k.sign('\u2715', .9, .9, 0, .1, 1.05, 0, { fg: '#c22a22', size: .95 }); k.sign('\u2715', .9, .9, 0, .1, -1.05, Math.PI, { fg: '#c22a22', size: .95 }); k.beam('metal', [0, 1, 0], [0, 1.6, 0], .06, 0x333333); k.sph('lamp', .16, 0, 1.7, 0, 0xffb24a, 8, 6); } return k.build(); }
export function makeBarge(kind) {
  const k = new Kit(), L = 20, B = 7.4, h = 1.3, d = .9; k.box('paint', B, h, L, 0, h / 2 - .1, 0, 0x2c3440); k.box('paint', B - .05, d, L - 1.2, 0, -d / 2 - .08, 0, 0x7e1c20); k.box('deck', B - .5, .05, L - .5, 0, h - .08, 0, 0x8d8071); k.box('paint', B + .15, .2, L + .15, 0, h - .1, 0, 0x1d222b);
  const r = mulberry(rnd.int(1, 9999)), top = h - .05; if (kind === 'containers') { const C = [0xc23b22, 0xd99a22, 0x2c6fb0, 0x5b3b8c, 0x2f8a4d]; for (const x of [-1.75, 1.75]) for (const z of [-5.4, 1.2]) for (let q = 0; q < (r() > .5 ? 2 : 1); q++) k.boxb('corr', 2.5, 2.5, 6.1, x, top + q * 2.52, z, r.pick(C)); }
  else if (kind === 'crates') { for (let i = 0; i < 13; i++) k.boxb('wood', 1.3 + r() * .5, 1.2 + r() * .3, 1.3 + r() * .4, r.range(-2.4, 2.4), top, -8 + i * 1.25, 0xb98452, r()); k.boxb('corr', 2.5, 2.5, 6.1, .6, top, 5.3, 0xc23b22); }
  else { k.rail([[-3.3, top, -9.5], [3.3, top, -9.5], [3.3, top, 9.5], [-3.3, top, 9.5], [-3.3, top, -9.5]], 1.1, 0xa23a22, .08, 1.9); for (let i = 0; i < 11; i++) for (const x of [-1.6, 1.6]) { k.boxb('wood', 2.4, .5, .6, x, top, -7.5 + i * 1.5, 0xc0632f); k.boxb('wood', 2.4, .5, .1, x, top + .5, -7.8 + i * 1.5, 0xc0632f); } k.cylb('paint', .06, 5.5, 0, top, 9, 0xb9563a, 6); k.person(.6, top, 8, 0, { coat: 0x23262e, wave: true }); k.person(-.9, top, 7.2, 1, { coat: 0x4c2f2a }); }
  for (const x of [-2.8, 2.8]) for (const z of [-9, 9]) bollard(k, x, top, z, 1.2); return { root: k.build(), L, B, towBow: [0, 1.3, L / 2], h: 1.2 };
}
export function makeSmack(col = 0x1f6d63) {
  const k = new Kit(), S = hullShape({ L: 13, B: 4.2, h: 1.3, hBow: 2.3, hStern: 1.5, keel: -1.2, transom: .6, bulwark: .6, n: 20 }); buildHull(k, S, [[-.05, 0xe4e2dc], [.12, col], [(t, top) => top - .28, 0xe4e2dc]], { rail: 0x5a3a2a }); const d = S.deckY(.4);
  k.boxb('wood', 2.1, 2, 2.4, 0, d, -2, 0xa8623f); k.boxb('paint', 2.5, .12, 2.8, 0, d + 2, -2, 0xe4e6ea); for (const sd of [1, -1]) { k.box('glass', .04, .6, 1.5, sd * 1.06, d + 1.45, -2, 0xffffff); } k.box('glass', 1.6, .6, .04, 0, d + 1.45, -.79, 0xffffff); k.cylb('paint', .22, 1.6, 0, d + 2, -2.7, 0x1b1c21, 10);
  k.cylb('wood', .11, 6.4, 0, d, 1.4, 0x9a5a38, 8, .6); k.beam('wood', [0, d + 1.2, 1.3], [0, d + 3.4, -2.6 - 3], .12, 0x9a5a38, 6); k.beam('matte', [0, d + 6.2, 1.4], [0, S.sheer(1), 6.2], .03, 0x111111, 4); k.sph('rope', .7, .7, d + .15, 3, 0x9a8f78, 10, 7, .5); k.boxb('wood', .9, .6, .9, -.9, d, 3.6, 0xb98452);
  k.person(.3, d, .4, 0, { coat: 0xd9a21f, hat: 'beanie', wave: true }); k.person(-.9, d, 2, .7, { coat: 0x2f5a3c, wave: true }); return { root: k.build(), L: 13, B: 4.2, towBow: [0, S.sheer(1), 6.2], h: .9 };
}
export function makeRowboat() { const k = new Kit(), S = hullShape({ L: 5.4, B: 1.9, h: .55, hBow: .85, keel: -.35, transom: .7, bulwark: .5, n: 14, rake: .5 }); buildHull(k, S, [[.05, 0x6f8f52], [(t, top) => top - .16, 0xe0c23c]], { rail: 0x6b4a34, railW: .12, railH: .07, inner: 0xa8835f, deckCol: 0x9a7a5e }); for (const z of [-1.4, 0, 1.3]) k.box('wood', 1.6, .06, .35, 0, .38, z, 0xa8835f); k.beam('wood', [.5, .5, -1.4], [.6, .5, 1.6], .07, 0xc9a878, 6); k.person(0, .02, 0, 0, { coat: 0x8a2f2a, wave: true, s: .95 }); return { root: k.build(), L: 5.4, B: 1.9, towBow: [0, .8, 2.6], h: .4 }; }
export function makeYacht() {
  const k = new Kit(), S = hullShape({ L: 42, B: 7, h: 2.4, hBow: 3.5, hStern: 2.8, keel: -2, transom: .45, bulwark: .5, n: 34, rake: 3.4, sternRake: 5, sternUp: 1, bowPow: 1.9 }); buildHull(k, S, [[.1, 0xf0efec], [(t, top) => top - .42, 0xc79a4a], [(t, top) => top - .34, 0xf0efec]], { rail: 0x7a4a30, railW: .2 }); const d = S.deckY(.45);
  k.boxb('wood', 3.9, 1.9, 15, 0, d, -1, 0xa45a38); k.boxb('paint', 4.5, .12, 15.6, 0, d + 1.9, -1, 0xe9e7e2); k.boxb('wood', 3, 1.8, 3.4, 0, d + 2, 5.2, 0xa45a38); k.boxb('paint', 3.6, .1, 4, 0, d + 3.8, 5.2, 0xe9e7e2); for (const sd of [1, -1]) { for (let i = 0; i < 10; i++) k.box('winLit', .05, .75, .8, sd * 1.96, d + 1.15, -7.6 + i * 1.45, 0xffffff); k.box('glass', .05, .8, 2.6, sd * 1.52, d + 3.05, 5.2, 0xffffff); for (let i = 0; i < 15; i++) { const p = S.pt(.16 + i * .048, 1.25, sd); porthole(k, p[0] + sd * .01, p[1], p[2], sd * Math.PI / 2, .2); } k.rail(Array.from({ length: 12 }, (_, i) => S.pt(.06 + i * .078, S.sheer(.06 + i * .078), sd)), .8, 0xe9e7e2, .04, 2); }
  k.push(0, d + 2, 0, 0, -.12); k.cylb('paint', .85, 4.4, 0, 0, 0, 0xdcb65c, 20); k.cylb('paint', .86, .9, 0, 4, 0, 0x15161a, 20); k.pop(); for (const z of [11, -11]) { k.push(0, d, z, 0, -.04); k.cylb('wood', .2, 15, 0, 0, 0, 0xb87345, 8, .5); k.pop(); } k.beam('wood', [0, S.sheer(1) - .2, 20.5], [0, S.sheer(1) + .9, 27], .22, 0xb87345, 6); for (const [a, b] of [[[0, d + 14.6, 10.4], [0, S.sheer(1) + .8, 26.6]], [[0, d + 14.6, 10.4], [0, d + 14.6, -11.6]], [[0, d + 14.6, -11.6], [0, S.sheer(0), -20]]]) k.beam('matte', a, b, .035, 0x111111, 4); for (const sd of [1, -1]) for (const z of [11, -11]) k.beam('matte', [0, d + 12, z - .4], [sd * 3.1, d + .5, z - 2], .035, 0x111111, 4);
  k.push(0, d + 2.6, -5.5); k.sph('paint', .9, 0, 0, 0, 0xf0efec, 12, 8, .6, 2.5); k.pop(); k.person(1, d, 13, 0, { coat: 0xe9e7e2, hat: 'cap', wave: true }); k.person(-1, d, -13, 0, { coat: 0x9c3550, skirt: true, hat: 'straw', wave: true }); k.person(.4, d + 2, -8, 0, { coat: 0x33415f, wave: true });
  k.sign('ISOLDE', 2.2, .34, 0, 2.2, S.pt(0, 2.2)[2] - .25, Math.PI, { fg: '#b98d4a' }); return { root: k.build(), L: 42, B: 7, towBow: [0, 3.5, 20.6], h: 1.6, funnel: [0, d + 6.6, -.5] };
}
export function makeFerry() {
  const k = new Kit(), S = hullShape({ L: 40, B: 8.6, h: 2.2, hBow: 3.4, hStern: 2.4, keel: -1.9, transom: .7, bulwark: .7, n: 32, bowPow: 2.8 }); buildHull(k, S, [[-.1, 0xe4e2dc], [.1, 0x1b2a55], [(t, top) => top - .3, 0xe4e2dc]], { rail: 0x5a3a2a }); const d = S.deckY(.45), r = mulberry(4);
  k.boxb('paint', 6.4, 2.4, 22.4, 0, d, -2.8, 0xe9e7e2); k.boxb('deck', 7.6, .16, 26.5, 0, d + 2.4, -1.5, 0xb09a84); k.boxb('paint', 7.66, .12, 26.6, 0, d + 2.36, -1.5, 0x8a4a30); for (const sd of [1, -1]) { for (let i = 0; i < 13; i++) k.box('winLit', .06, .85, 1.45, sd * 3.2, d + 1.5, -13 + i * 1.7, 0xffffff); k.boxb('paint', .05, .16, 22.4, sd * 3.21, d + .55, -2.8, 0x24458f); }
  const y = d + 2.56; k.rail([[-3.7, y, -14.5], [3.7, y, -14.5], [3.7, y, 11.5], [-3.7, y, 11.5], [-3.7, y, -14.5]], 1.1, 0xe9e7e2, .06, 1.7); for (const z of [8.6, -11.8]) { k.boxb('paint', 3.4, 2.3, 3.2, 0, y, z, 0xe9e7e2); k.boxb('paint', 3.8, .2, 3.6, 0, y + 2.3, z, 0x24458f); for (const sd of [1, -1]) k.box('glass', .05, .8, 2.5, sd * 1.71, y + 1.5, z, 0xffffff); k.box('glass', 2.7, .8, .05, 0, y + 1.5, z + 1.61, 0xffffff); }
  k.cylb('paint', .95, 4, 0, y, -1.5, 0xe2b03f, 22); k.cylb('paint', .97, 1.1, 0, y + 3.8, -1.5, 0x15161a, 22); k.cylb('paint', .06, 3, 0, y + 2.4, 9, 0x15161a, 6); const C = [0x4a2f2a, 0x2b3550, 0x3d3f45, 0x6b4a34, 0x7a2f3a, 0x355044, 0x8a7a5e, 0x1f2026]; for (let i = 0; i < 74; i++) { const sd = r() > .5 ? 1 : -1; k.person(sd * r.range(1.6, 3.3), y, r.range(-9.5, 6.5), r() * 6.28, { coat: r.pick(C), hat: r.pick([null, 'cap', 'bowler', null, 'straw']), skirt: r() > .6, wave: r() > .55, s: r() > .85 ? .7 : 1 }); } for (let i = 0; i < 9; i++) k.person(r.range(-1.6, 1.6), S.deckY(.88), r.range(12.5, 15.5), r() * 6, { coat: r.pick(C), wave: true });
  for (const sd of [1, -1]) for (const z of [-9, 3]) lifebuoy(k, sd * 3.3, d + .9, z, Math.PI / 2); return { root: k.build(), L: 40, B: 8.6, towBow: [0, 3.4, 19.4], h: 1.8, funnel: [0, y + 5.2, -1.5] };
}
export function makeWreck(seed = 1) {
  const k = new Kit(), r = mulberry(seed), S = hullShape({ L: 36, B: 8, h: 2.6, hBow: 4.4, hStern: 3, keel: -2.2, transom: .62, bulwark: .7, n: 30 }); S.bottom = 0x9a6a55; const o0 = S.pt; S.pt = (t, y, s) => { const p = o0(t, y, s), n = noise3(p[0] * .5, p[1] * .6, p[2] * .4 + seed * 7) - .5; p[0] += n * .55 * (Math.abs(p[0]) > .6 ? 1 : 0); return p; };
  buildHull(k, S, [[.1, 0xffffff], [1.1, 0xd9c4b8], [(t, top) => top - .7, 0xffffff]], { mat: 'rust', railMat: 'rust', rail: 0x8a6a5c, inner: 0x5a2d1c, deck: 'rust', deckCol: 0xb08a78 }); const d = S.deckY(.45);
  k.boxb('rust', 4.6, 2.3, 9, 0, d, -1, 0xffffff); k.push(0, d + 2.3, 2.2, .1, 0, .05); k.boxb('rust', 3.6, 2, 3.2, 0, 0, 0, 0xe0c4b4); k.pop(); k.push(.2, d + 2.2, -2.6, .3, -.2, .12); k.geo('rust', new THREE.CylinderGeometry(1.1, 1.15, 6.4, 18, 1, true), 0, 3.2, 0, 1, 1, 1, 0xffffff); k.cyl('matte', 1.0, .05, 0, 5.8, 0, 0x070403, 14); k.pop();
  for (const [x, y, z, w, h, l] of [[0, 0, 9.4, 3.2, 1.2, 3.4], [.6, 0, -9.4, 3.4, 1.3, 3.6], [-1.6, 0, -13.4, 1.6, .9, 1.4]]) k.boxb('rust', w, h, l, x, S.deckY(.7) * (z > 0 ? 1 : .86) + y, z, 0xd8bcae, r.range(-.1, .1)); for (const sd of [1, -1]) { for (const z of [-4, -1.5, 1]) k.box('matte', .05, .7, .9, sd * 2.32, d + 1.35, z, 0x0a0605); }
  k.push(0, d + 1.4, 12.6, 0, .12); k.cylb('rust', .16, 5, 0, 0, 0, 0xb08a78, 8); k.beam('rust', [0, 5, 0], [.5, 6.6, 3], .22, 0xb08a78, 6); k.pop(); k.beam('rust', [-1.8, d, -6], [-2.3, d + 3.4, -7], .14, 0xb08a78, 6); k.rail([[2.9, S.deckY(.2), -12], [3.3, d, -7], [3.6, d, -3]], 1, 0x8a5a45, .07, 1.7, 2, 'rust');
  return { root: k.build(), L: 36, B: 8, towBow: [0, 4.2, 16.9], h: 2, S, deckY: d };
}
export function makeFreighter(col = 0x2a2e36) {
  const k = new Kit(), S = hullShape({ L: 78, B: 12.5, h: 5, hBow: 8, hStern: 6, keel: -3.4, transom: .6, bulwark: 1, n: 30, bowPow: 3 }); buildHull(k, S, [[.2, col], [(t, top) => top - .5, 0xd8d4ca]], { deckCol: 0x7a5a4a }); const d = S.deckY(.45); k.boxb('paint', 9.4, 3, 15, 0, d, -5, 0xe0dcd0); k.boxb('paint', 8, 2.7, 9, 0, d + 3, -3, 0xe0dcd0); k.boxb('wood', 7, 2.3, 4.6, 0, d + 5.7, -1, 0x8a4a30); k.cylb('paint', 1.9, 8.5, 0, d + 5, -8, 0x9c2a22, 22); k.cylb('paint', 1.93, 2, 0, d + 12.6, -8, 0x15161a, 22);
  for (const z of [17, -23]) { k.cylb('paint', .4, 15, 0, d, z, 0xd9a63c, 8, .6); for (const q of [1, -1]) k.beam('paint', [0, d + 2, z], [q * 3, d + 11, z + 7], .3, 0xd9a63c, 6); } for (const z of [11, 22, -18, -29]) k.boxb('paint', 5.6, 1.2, 6, 0, d, z, 0x3a3f48); for (const sd of [1, -1]) { for (let i = 0; i < 22; i++) { const t = .12 + i * .035, p = S.pt(t, 3.2, sd); porthole(k, p[0] + sd * .02, 3.2, p[2], sd * Math.PI / 2, .34); } for (let i = 0; i < 7; i++) k.box('winLit', .05, 1, 1.1, sd * 4.71, d + 1.7, -11 + i * 2, 0xffffff); k.rail(Array.from({ length: 10 }, (_, i) => S.pt(.05 + i * .1, S.sheer(.05 + i * .1), sd)), 1.1, 0xd8d4ca, .07, 3); }
  return { root: k.build(), L: 78, B: 12.5, h: 3, funnel: [0, d + 15, -8], towBow: [0, 7.8, 38] };
}
export function makeSailer() { const k = new Kit(), S = hullShape({ L: 17, B: 4.6, h: 1.4, hBow: 2.2, keel: -1.3, transom: .6, bulwark: .5, n: 18, rake: 2 }); buildHull(k, S, [[.05, 0x1b1c22], [(t, top) => top - .2, 0xc9a24a]], {}); k.cylb('wood', .15, 15, 0, .8, 1.5, 0xa86a42, 8, .5); const P = [[0, 2.4, 1.2], [0, 2.2, -7.5], [0, 10, -5.2], [0, 11.5, 1.2]], b = .9; k.grid('cloth', [0, .33, .66, 1].map(v => [0, .25, .5, .75, 1].map(u => { const p = (a, c, q) => a.map((x, i) => lerp(x, c[i], q)), q = p(p(P[0], P[1], u), p(P[3], P[2], u), v); q[0] += Math.sin(u * Math.PI) * Math.sin((v * .8 + .1) * Math.PI) * b; return q; })), 0x9c4a32); k.tri('cloth', [0, 14, 1.6], [0, 2.6, 1.9], [0, 2.6, 8.6], 0xb9603f); return { root: k.build(), L: 17, B: 4.6, h: 1, towBow: [0, 2, 8] }; }
export function makeNetBarge() {
  const k = new Kit(); k.box('paint', 9, 1.6, 22, 0, .5, 0, 0x2a2523); k.box('deck', 8.6, .08, 21.6, 0, 1.32, 0, 0x4a4038); k.boxb('paint', .8, 9, .8, -3.6, -3, -7, 0xd9a21f); k.boxb('wood', 3, 2.4, 3, 2.2, 1.3, -7.6, 0x8a4a30); k.boxb('slate', 3.5, .14, 3.5, 2.2, 3.7, -7.6, 0x777a80); for (let i = 0; i < 6; i++) k.boxb('wood', 1.2, 1, 1.2, -2.5 + (i % 3) * 1.4, 1.3, 1 + Math.floor(i / 3) * 1.6, 0xb98452, i); k.cylb('paint', 1.5, .7, 0, 1.3, 6.6, 0x1b1c21, 16);
  const root = k.build(), arm = new THREE.Group(); const a = new Kit(); a.girder([0, 0, 0], [0, 0, 17], .9, .9, 0xd9a21f, 14, .16); const ag = a.build(); arm.add(ag); arm.position.set(0, 2.2, 6.6); arm.rotation.order = 'YXZ'; arm.rotation.x = -.5; root.add(arm);
  const n = new Kit(); n.beam('paint', [-2.2, 0, 0], [2.2, 0, 0], .2, 0x1b1c21); n.beam('paint', [0, 0, -2.2], [0, 0, 2.2], .2, 0x1b1c21); const net = n.build(); const mesh = new THREE.Mesh(new THREE.SphereGeometry(2.1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xb8ac90, wireframe: true, transparent: true, opacity: .6 })); mesh.position.y = -2; net.add(mesh); const j = new Kit(); j.boxb('corr', 1.4, 1.2, 1.6, .2, -3, .1, 0xc23b22, .4); j.boxb('wood', 1.1, 1.1, 1.1, -.5, -2.6, -.6, 0xb98452, .8); const jg = j.build(); net.add(jg); root.add(net); return { root, arm, net, junk: jg, L: 22, B: 9, h: 1 };
}
export function makeWhale() {
  const skin = 0x39424f, belly = 0x737c86, body = new Kit(), N = 22, M = 14, rows = [];
  const prof = (t) => t < .42 ? Math.pow(Math.sin(t / .42 * Math.PI / 2), .62) * 2.15 : lerp(2.15, .34, Math.pow((t - .42) / .58, 1.05)); // t 0 nose, 1 tail root
  for (let i = 0; i <= N; i++) { const t = i / N, r = Math.max(.02, prof(t)); rows.push(Array.from({ length: M + 1 }, (_, j) => { const a = j / M * Math.PI * 2; return [Math.sin(a) * r, Math.cos(a) * r * .86 + (t > .5 ? (t - .5) * .5 : 0), lerp(8, -4.5, t)]; })); }
  body.grid('paint', rows, (i, j) => { if (i >= 7 && i <= 9) return 0xe8641e; const a = Math.cos((j + .5) / M * Math.PI * 2); return a < -.45 ? belly : skin; }); for (const sd of [1, -1]) { body.push(sd * 1.7, -.7, 3.4, sd * .9, 0, sd * -.5); body.sph('paint', 1.5, sd * 1.2, 0, 0, skin, 10, 6, .16, .42); body.pop(); body.sph('matte', .11, sd * 1.72, .15, 5.7, 0x050506, 8, 6); }
  const root = new THREE.Group(); root.add(body.build()); const t = new Kit(), tr = []; for (let i = 0; i <= 8; i++) { const q = i / 8, r = lerp(.36, .16, q); tr.push(Array.from({ length: 11 }, (_, j) => { const a = j / 10 * Math.PI * 2; return [Math.sin(a) * r, Math.cos(a) * r * 1.2, -q * 3.6]; })); } t.grid('paint', tr, skin); for (const sd of [1, -1]) { const F = [[0, 0, -3], [sd * 1.5, .05, -3.6], [sd * 2.9, .1, -4.9], [sd * 1.4, .05, -4.7], [0, 0, -4.4]]; t.tri('cloth', F[0], F[1], F[4], skin); t.tri('cloth', F[1], F[3], F[4], skin); t.tri('cloth', F[1], F[2], F[3], skin); } const tail = t.build(); tail.position.set(0, .25, -4.4); root.add(tail); return { root, tail, L: 16, B: 4.3, h: .2, towBow: [0, 1.4, 4], blow: [0, 2, 5.6] };
}

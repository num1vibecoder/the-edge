import * as THREE from 'three';
import { mulberry, clamp } from './util.js';

let MAXA = 8;
export const setAniso = (n) => { MAXA = n; };

export function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function tex(c, { srgb = true, repeat = true, mip = true } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = MAXA; t.generateMipmaps = mip;
  return t;
}
function normalFrom(src, strength = 2) {
  const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data;
  const out = canvas(w, h), g = out.getContext('2d'), im = g.createImageData(w, h), o = im.data;
  const H = (x, y) => d[(((y + h) % h) * w + (x + w) % w) * 4] / 255;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const dx = (H(x - 1, y) - H(x + 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
    const l = 1 / Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
    o[i] = (dx * l * .5 + .5) * 255; o[i + 1] = (dy * l * .5 + .5) * 255; o[i + 2] = (l * .5 + .5) * 255; o[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return tex(out, { srgb: false });
}
function speckle(g, w, h, r, n, a, s = 2) {
  for (let i = 0; i < n; i++) { const v = r() > .5 ? 255 : 0; g.fillStyle = `rgba(${v},${v},${v},${a * r()})`; const q = r() * s + .5; g.fillRect(r() * w, r() * h, q, q); }
}
function blotch(g, w, h, r, n, col, a, rad) {
  for (let i = 0; i < n; i++) {
    const x = r() * w, y = r() * h, R = rad * (.4 + r());
    for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) {
      if (x + ox + R < 0 || x + ox - R > w || y + oy + R < 0 || y + oy - R > h) continue;
      const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, R); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = q; g.fillRect(x + ox - R, y + oy - R, R * 2, R * 2);
    }
  }
}
const rgb = (r, g, b) => `rgb(${clamp(r, 0, 255) | 0},${clamp(g, 0, 255) | 0},${clamp(b, 0, 255) | 0})`;

function brick() {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), hc = canvas(S, S), k = hc.getContext('2d'), r = mulberry(5);
  g.fillStyle = '#b9ada3'; g.fillRect(0, 0, S, S); k.fillStyle = '#555'; k.fillRect(0, 0, S, S);
  const rows = 32, bh = S / rows, cols = 10, bw = S / cols;
  for (let y = 0; y < rows; y++) for (let x = 0; x <= cols; x++) {
    const v = 190 + r() * 62 - (r() < .12 ? 62 : 0), ox = (y % 2) * bw / 2, X = x * bw - ox;
    g.fillStyle = rgb(v, v * (.93 + r() * .08), v * (.9 + r() * .08)); g.fillRect(X + 1, y * bh + 1, bw - 2.4, bh - 2.4);
    if (x === 0 && ox) g.fillRect(X + S + 1, y * bh + 1, bw - 2.4, bh - 2.4);
    const q = 190 + r() * 50; k.fillStyle = rgb(q, q, q); k.fillRect(X + 1.2, y * bh + 1.2, bw - 2.8, bh - 2.8); if (x === 0 && ox) k.fillRect(X + S + 1.2, y * bh + 1.2, bw - 2.8, bh - 2.8);
  }
  blotch(g, S, S, r, 14, '40,25,20', .16, 120); speckle(g, S, S, r, 3500, .1);
  return { map: tex(c), normalMap: normalFrom(hc, 1.6) };
}
function slate(tile) {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), hc = canvas(S, S), k = hc.getContext('2d'), r = mulberry(tile ? 8 : 7);
  g.fillStyle = '#777'; g.fillRect(0, 0, S, S);
  const rows = 16, cols = 16, bh = S / rows, bw = S / cols;
  for (let y = 0; y < rows; y++) for (let x = 0; x <= cols; x++) {
    const v = 175 + r() * 70, ox = (y % 2) * bw / 2;
    for (const X of [x * bw - ox]) {
      g.fillStyle = rgb(v, v, v); g.fillRect(X, y * bh, bw - 1.5, bh);
      const q = k.createLinearGradient(0, y * bh, 0, (y + 1) * bh); q.addColorStop(0, '#333'); q.addColorStop(.92, '#ddd'); q.addColorStop(1, '#111'); k.fillStyle = q; k.fillRect(X, y * bh, bw - 1.5, bh);
      g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(X, (y + 1) * bh - 3, bw, 3); g.fillRect(X + bw - 2, y * bh, 2, bh);
    }
  }
  blotch(g, S, S, r, 10, '30,30,34', .2, 110);
  return { map: tex(c), normalMap: normalFrom(hc, 1.4) };
}
// stylised timber: long dark flame streaks on flat colour, like the video's mahogany
function wood(planks, streak = 1, seed = 3) {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), hc = canvas(S, S), k = hc.getContext('2d'), r = mulberry(seed);
  g.fillStyle = '#e4dcd6'; g.fillRect(0, 0, S, S); k.fillStyle = '#ccc'; k.fillRect(0, 0, S, S);
  const ph = S / planks;
  for (let p = 0; p < planks; p++) {
    const v = 205 + r() * 48; g.fillStyle = rgb(v, v, v); g.fillRect(0, p * ph, S, ph);
    g.save(); g.beginPath(); g.rect(0, p * ph, S, ph); g.clip();
    for (let i = 0; i < 9 * streak; i++) {
      const x = r() * S, y = (p + r()) * ph, L = 60 + r() * 220, h = 1 + r() * ph * .13;
      g.fillStyle = `rgba(38,16,10,${.15 + r() * .3})`;
      for (const ox of [-S, 0, S]) { g.beginPath(); g.moveTo(x + ox, y); g.quadraticCurveTo(x + ox + L * .5, y - h, x + ox + L, y); g.quadraticCurveTo(x + ox + L * .5, y + h, x + ox, y); g.fill(); }
    }
    g.restore();
    g.fillStyle = 'rgba(15,8,5,.75)'; g.fillRect(0, p * ph, S, 2.2); k.fillStyle = '#000'; k.fillRect(0, p * ph - 1, S, 4);
    const bx = r() * S; g.fillStyle = 'rgba(15,8,5,.6)'; g.fillRect(bx, p * ph, 2, ph);
  }
  return { map: tex(c), normalMap: normalFrom(hc, 1.2) };
}
function rock() {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), r = mulberry(11);
  g.fillStyle = '#c9c4bf'; g.fillRect(0, 0, S, S);
  blotch(g, S, S, r, 60, '70,60,52', .22, 70); blotch(g, S, S, r, 50, '255,250,240', .16, 50);
  for (let i = 0; i < 240; i++) { const x = r() * S; g.fillStyle = `rgba(${r() > .6 ? '255,250,240' : '30,24,20'},${r() * .16})`; g.fillRect(x, r() * S - 80, 1 + r() * 3, 60 + r() * 260); }
  speckle(g, S, S, r, 5000, .14, 3);
  return { map: tex(c), normalMap: normalFrom(c, 1.5) };
}
function rust() {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), r = mulberry(21);
  g.fillStyle = '#7a3517'; g.fillRect(0, 0, S, S);
  blotch(g, S, S, r, 60, '32,12,8', .5, 60); blotch(g, S, S, r, 50, '176,82,30', .42, 46); blotch(g, S, S, r, 18, '40,52,40', .34, 60);
  for (let i = 0; i < 190; i++) { g.fillStyle = `rgba(${r() > .5 ? '190,92,40' : '24,8,6'},${r() * .34})`; g.fillRect(r() * S, r() * S - 60, 1 + r() * 4, 40 + r() * 190); }
  // flaked paint islands with crisp edges
  for (let i = 0; i < 90; i++) { const x = r() * S, y = r() * S; g.fillStyle = r() > .45 ? '#2a1410' : r() > .5 ? '#9c9187' : '#8d3f1c'; g.beginPath(); for (let a = 0; a < 9; a++) { const q = a / 9 * 6.28, R = 3 + r() * 15; g.lineTo(x + Math.cos(q) * R, y + Math.sin(q) * R * 1.4); } g.fill(); }
  for (let y = 0; y < 4; y++) { g.fillStyle = 'rgba(15,5,3,.7)'; g.fillRect(0, y * 128, S, 2.5); for (let x = 0; x < 32; x++) { g.fillStyle = 'rgba(20,8,5,.8)'; g.beginPath(); g.arc(x * 16 + 8, y * 128 + 9, 2.2, 0, 7); g.fill(); } }
  speckle(g, S, S, r, 6000, .22, 3);
  return { map: tex(c), normalMap: normalFrom(c, 1.4) };
}
function concrete() {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), r = mulberry(31);
  g.fillStyle = '#dcd9d4'; g.fillRect(0, 0, S, S); blotch(g, S, S, r, 26, '90,86,80', .08, 110); speckle(g, S, S, r, 9000, .11);
  g.fillStyle = 'rgba(50,46,42,.55)'; g.fillRect(0, 0, S, 3); g.fillRect(0, 0, 3, S);
  return { map: tex(c), normalMap: normalFrom(c, .8) };
}
// voronoi-ish pebbles for the quay, setts for the street
function cobble(setts) {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), hc = canvas(S, S), k = hc.getContext('2d'), r = mulberry(setts ? 41 : 42);
  g.fillStyle = setts ? '#5b554f' : '#8b8781'; g.fillRect(0, 0, S, S); k.fillStyle = '#000'; k.fillRect(0, 0, S, S);
  const blob = (x, y, w, h, v) => {
    for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) {
      const X = x + ox, Y = y + oy; if (X + w < 0 || X > S || Y + h < 0 || Y > S) continue;
      const pr = Math.min(w, h) * .32; g.fillStyle = rgb(v, v * .985, v * .96); g.beginPath(); g.roundRect(X, Y, w, h, pr); g.fill();
      const q = k.createRadialGradient(X + w / 2, Y + h / 2, 0, X + w / 2, Y + h / 2, Math.max(w, h) * .62); q.addColorStop(0, '#fff'); q.addColorStop(.6, '#bbb'); q.addColorStop(1, '#333'); k.fillStyle = q; k.beginPath(); k.roundRect(X, Y, w, h, pr); k.fill();
    }
  };
  if (setts) { const rows = 16, bh = S / rows; for (let y = 0; y < rows; y++) { let x = r() * 20; const x0 = x; while (x < S + x0 - 20) { const w = Math.min(30 + r() * 22, S + x0 - x); blob(x + 1.5, y * bh + 1.5, w - 3, bh - 3, 120 + r() * 85); x += w; } } }
  else { const n = 26, q = S / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) blob(x * q + r() * 5 + (y % 2) * q * .5, y * q + r() * 5, q * (.66 + r() * .3), q * (.62 + r() * .3), 158 + r() * 85); }
  return { map: tex(c), normalMap: normalFrom(hc, 1.6) };
}
function grass() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d'), r = mulberry(51);
  g.fillStyle = '#d5dcc2'; g.fillRect(0, 0, S, S); blotch(g, S, S, r, 30, '100,110,60', .25, 50); speckle(g, S, S, r, 7000, .25, 2);
  return { map: tex(c) };
}
function corrugated() {
  const S = 256, c = canvas(S, S), g = c.getContext('2d'), hc = canvas(S, S), k = hc.getContext('2d'), r = mulberry(61);
  g.fillStyle = '#eee'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 8; i++) { const x = i * 32; g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x + 18, 0, 11, S); k.fillStyle = '#fff'; k.fillRect(x, 0, 32, S); k.fillStyle = '#000'; k.fillRect(x + 18, 0, 11, S); }
  blotch(g, S, S, r, 16, '70,40,26', .22, 30); speckle(g, S, S, r, 1500, .16);
  return { map: tex(c), normalMap: normalFrom(hc, 1) };
}
function rope() {
  const S = 128, c = canvas(S, S), g = c.getContext('2d');
  g.fillStyle = '#4d443a'; g.fillRect(0, 0, S, S);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = (x + y) % 2 ? '#dcd0ba' : '#b5a68c'; g.beginPath(); g.ellipse(x * 16 + 8, y * 16 + 8, 9, 5, (x + y) % 2 ? .7 : -.7, 0, 7); g.fill(); }
  return { map: tex(c), normalMap: normalFrom(c, 1.4) };
}
function paintTex() {
  const S = 512, c = canvas(S, S), g = c.getContext('2d'), r = mulberry(71);
  g.fillStyle = '#f3f3f3'; g.fillRect(0, 0, S, S); blotch(g, S, S, r, 20, '90,80,70', .07, 90);
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(70,45,30,${r() * .13})`; g.fillRect(r() * S, r() * S, 1 + r() * 2, 30 + r() * 130); }
  for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(35,22,16,${.2 + r() * .5})`; g.fillRect(r() * S, r() * S, 1 + r() * 3, 1 + r() * 4); }
  return { map: tex(c) };
}

function city() { const S = 256, c = canvas(S, S), g = c.getContext('2d'), r = mulberry(81); g.fillStyle = '#f2efe9'; g.fillRect(0, 0, S, S); for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const v = 90 + r() * 90; g.fillStyle = rgb(v * .92, v * .97, v * 1.06); g.fillRect(x * 16 + 4, y * 16 + 3, 8, 10); } return { map: tex(c) }; }

/** Signs share one atlas so every shopfront and nameplate is a single draw call. */
export class SignAtlas {
  constructor() { this.S = 4096; this.c = canvas(this.S, this.S); this.g = this.c.getContext('2d'); this.x = 4; this.y = 4; this.row = 0; this.cache = new Map(); this.tex = tex(this.c, { repeat: false }); }
  alloc(w, h, draw, key) {
    if (key && this.cache.has(key)) return this.cache.get(key);
    if (this.x + w + 4 > this.S) { this.x = 4; this.y += this.row + 6; this.row = 0; }
    const x = this.x, y = this.y; this.x += w + 6; this.row = Math.max(this.row, h);
    const g = this.g; g.save(); g.translate(x, y); g.beginPath(); g.rect(-1, -1, w + 2, h + 2); g.clip(); draw(g, w, h); g.restore(); this.tex.needsUpdate = true;
    const S = this.S, uv = [(x + .5) / S, 1 - (y + h - .5) / S, (x + w - .5) / S, 1 - (y + .5) / S];
    if (key) this.cache.set(key, uv); return uv;
  }
  text(txt, { bg = null, fg = '#e8d9a8', w = 512, h = 64, font = 'Georgia, serif', weight = 'bold', size = .62, border = null, italic = false, spacing = 2 } = {}) {
    return this.alloc(w, h, (g) => {
      if (bg) { g.fillStyle = bg; g.fillRect(-1, -1, w + 2, h + 2); }
      if (border) { g.strokeStyle = border; g.lineWidth = Math.max(2, h * .05); g.strokeRect(h * .08, h * .08, w - h * .16, h - h * .16); }
      let s = h * size; g.letterSpacing = spacing + 'px'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = fg;
      const set = () => { g.font = `${italic ? 'italic ' : ''}${weight} ${s}px ${font}`; }; set();
      while (g.measureText(txt).width > w * .92 && s > 6) { s *= .95; set(); }
      g.fillText(txt, w / 2, h * .54);
    }, txt + bg + fg + w + 'x' + h + font + italic);
  }
}

export let MAT = {};
export let SIGNS = null;
export function buildMaterials() {
  SIGNS = new SignAtlas();
  const std = (o) => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .85, metalness: 0, envMapIntensity: 1, ...o });
  const N = (s) => new THREE.Vector2(s, s);
  const b = brick(), ro = rock(), ru = rust();
  MAT = {
    paint: std({ ...paintTex(), roughness: .5 }), matte: std({ roughness: .92 }), metal: std({ roughness: .42, metalness: .75 }),
    brass: std({ color: 0xd9a441, roughness: .28, metalness: 1 }),
    brick: std({ ...b, normalScale: N(.8), roughness: .93 }), slate: std({ ...slate(false), roughness: .7, normalScale: N(.7) }), tile: std({ ...slate(true), roughness: .85, normalScale: N(.8) }),
    wood: std({ ...wood(6, 1.7, 3), roughness: .55, normalScale: N(.5) }), deck: std({ ...wood(12, .7, 9), roughness: .8, normalScale: N(.6) }),
    rust: std({ ...ru, roughness: .9, normalScale: N(1.2) }), rock: std({ ...ro, roughness: .95, normalScale: N(1.1) }),
    concrete: std({ ...concrete(), roughness: .92, normalScale: N(.5) }), cobble: std({ ...cobble(false), roughness: .9, normalScale: N(.8) }), setts: std({ ...cobble(true), roughness: .72, normalScale: N(1.1) }),
    grass: std({ ...grass(), roughness: 1 }), corr: std({ ...corrugated(), roughness: .6, normalScale: N(.9) }), rope: std({ ...rope(), roughness: 1, normalScale: N(1) }),
    glass: std({ color: 0x1b242c, roughness: .08, metalness: .3 }),
    winLit: std({ color: 0x2a323a, roughness: .15, emissive: 0xffb45a, emissiveIntensity: 0 }),
    shopGlass: std({ color: 0xbfd0d8, roughness: .05, transparent: true, opacity: .18, depthWrite: false }),
    lamp: new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
    sign: new THREE.MeshStandardMaterial({ map: SIGNS.tex, roughness: .7, transparent: true, alphaTest: .04, depthWrite: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexColors: true }),
    city: std({ ...city(), roughness: .8 }),
    cloth: std({ roughness: 1, side: THREE.DoubleSide }),
  };
  for (const k in MAT) MAT[k].name = k;
  return MAT;
}
// metres covered by one repeat of each texture
export const TILE = { brick: 2.3, slate: 3.6, tile: 3.4, wood: 1.5, deck: 2.2, rust: 5, rock: 11, concrete: 9, cobble: 3.2, setts: 2.6, grass: 14, corr: 2.4, rope: .55, paint: 6, city: 56 };

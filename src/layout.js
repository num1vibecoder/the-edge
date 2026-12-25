import { pointInPoly, closestOnSeg, clamp, smooth } from './util.js';
// The edge is z = 0. Sea is z < 0. x runs along the edge.
export const ISLAND = [[-14, 16], [14, 16], [24, 2], [30, -40], [52, -80], [72, -130], [78, -200], [80, -300], [84, -420], [88, -520], [80, -600], [40, -650], [-30, -655], [-75, -600], [-84, -480], [-80, -340], [-72, -200], [-55, -110], [-32, -50], [-24, 2]];
export const ISLAND_Y = 24;
export const QUAY = [[70, -228], [128, -240], [128, -560], [80, -562]];
export const QUAY_Y = 2.4;
export const POINT = [[80, -558], [138, -560], [150, -645], [70, -672], [30, -652]];
export const BREAKWATER = [[72, -138], [130, -122], [200, -125], [270, -150], [330, -200], [368, -270], [382, -350], [380, -430]];
export const BW_W = 9;
export const RESORT = [[-1490, -8], [-1365, -10], [-1335, -10], [-1235, -14], [-1200, -60], [-1225, -120], [-1330, -150], [-1460, -135], [-1505, -70]];
export const STACKS = [ // x, z, r, h
  { x: -80, z: -30, r: 15, h: 22, moor: 1 }, { x: 84, z: -32, r: 15, h: 22, moor: 1 },
  { x: 815, z: -190, r: 27, h: 32 }, { x: 990, z: -265, r: 20, h: 27 }, { x: 430, z: -760, r: 18, h: 22 }, { x: -420, z: -330, r: 23, h: 29 }, { x: 610, z: -520, r: 14, h: 18 }, { x: 1270, z: -420, r: 25, h: 31 }, { x: -900, z: -210, r: 20, h: 24 }, { x: 1480, z: -160, r: 17, h: 20 }, { x: -240, z: -820, r: 13, h: 15 },
];
export const CHURCH = { x: -620, z: -880, r: 72, h: 11 };
export const SMUG = { x: 900, z: -5, x0: 889, x1: 911 };
export const DOCK = { x: 136, z: -400, h: Math.PI }; // alongside the quay
export const DOCK_ZONE = { x0: 128, x1: 200, z0: -545, z1: -250 };
export const SLIP = { x: 96, z: -196 };
export const BOUNDS = { x0: -1900, x1: 1900, z0: -1700 };
// dry gaps in the falls
export const GAPS = [[-25, 25], [SMUG.x0, SMUG.x1], [-1363, -1337]];
const POLYS = [ISLAND, QUAY, POINT, RESORT];

function polyDist(x, z, p) { let m = 1e9; for (let i = 0; i < p.length; i++) { const c = closestOnSeg(x, z, p[i], p[(i + 1) % p.length]), d = Math.hypot(x - c[0], z - c[1]); if (d < m) m = d; } return pointInPoly(x, z, p) ? -m : m; }
/** signed distance to the nearest land */
export function landDist(x, z) {
  let m = 1e9; for (const p of POLYS) m = Math.min(m, polyDist(x, z, p));
  for (let i = 1; i < BREAKWATER.length; i++) { const c = closestOnSeg(x, z, BREAKWATER[i - 1], BREAKWATER[i]); m = Math.min(m, Math.hypot(x - c[0], z - c[1]) - BW_W / 2 - 1.5); }
  for (const s of STACKS) m = Math.min(m, Math.hypot(x - s.x, z - s.z) - s.r); m = Math.min(m, Math.hypot(x - CHURCH.x, z - CHURCH.z) - CHURCH.r); return m;
}
export function landNormal(x, z) { const e = .6, a = landDist(x + e, z) - landDist(x - e, z), b = landDist(x, z + e) - landDist(x, z - e), l = Math.hypot(a, b) || 1; return [a / l, b / l]; }
/** 1 in open water, near 0 inside the harbour arms */
export function openness(x, z) { const dx = (x - 235) / 140, dz = (z + 330) / 185; return smooth(.72, 1.18, Math.sqrt(dx * dx + dz * dz)); }
/** current towards the edge, m/s */
export function current(x, z) { const d = Math.max(0, -z), base = .55 + 1.2 * Math.exp(-d / 170) + 4.6 * Math.exp(-d / 34); return base * (0.04 + .96 * openness(x, z)) * (1 - .7 * Math.exp(-((x - SMUG.x) ** 2 + (z + 26) ** 2) / 900)); }
export const inHarbour = (x, z) => openness(x, z) < .5 && x > 100;
export { clamp };

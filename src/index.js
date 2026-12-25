import { Game } from './game.js';
import { $ } from './ui.js';
const boot = () => {
  let g; try { g = new Game(); } catch (e) { $('loadmsg').textContent = 'Could not start 3D graphics: ' + e.message; throw e; }
  if (location.search.includes('dev')) window.EDGE = g; g.titleScreen(); const loop = (t) => { requestAnimationFrame(loop); if (!g.manual) g.frame(t); }; g.frame(performance.now()); requestAnimationFrame(loop); setTimeout(() => $('load').classList.add('off'), 350); setTimeout(() => $('load').remove(), 1500);
};
// normally start right after the loading card is painted; don't hang if the window is covered or the display is asleep
let begun = false; const begin = () => { if (!begun) { begun = true; setTimeout(boot, 60); } }; requestAnimationFrame(begin); setTimeout(begin, 1500);

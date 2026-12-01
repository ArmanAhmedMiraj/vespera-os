// Entry point. Commit 3: runs the simulation engine and keeps the top bar
// (three time-zone clocks and national status) in sync with it.
import './styles/main.css';
import { engine } from './engine/engine.js';
import { updateTopBar } from './ui/topbar.js';

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  engine.step(dt);
  updateTopBar();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

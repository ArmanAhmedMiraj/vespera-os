// Entry point. Commit 4: adds the 3D archipelago, drawn from the live engine every frame.
import './styles/main.css';
import { engine } from './engine/engine.js';
import { updateTopBar } from './ui/topbar.js';
import { Archipelago3D } from './scene/archipelago.js';

const stage3D = new Archipelago3D(
  document.getElementById('canvas-3d'),
  document.getElementById('canvas-2d')
);
window.addEventListener('resize', () => stage3D.resize());

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  engine.step(dt);
  stage3D.render(now * 0.001);
  updateTopBar();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

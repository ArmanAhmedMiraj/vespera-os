// Entry point: loads the styles, creates the 3D stage and the UI, then runs one loop that
// steps the simulation, draws the map and refreshes the panels.
import './styles/main.css';
import { engine } from './engine/engine.js';
import { Archipelago3D } from './scene/archipelago.js';
import { VesperaUI } from './ui/ui.js';
import { initMapWindow } from './ui/mapwindow.js';
import { Guide } from './ui/guide.js';

let ui = null;
const stage3D = new Archipelago3D(
  document.getElementById('canvas-3d'),
  document.getElementById('canvas-2d'),
  {
    onIslandClick: id => ui && ui.selectIsland(id),
    onFacilityClick: id => ui && ui.selectFacility(id),
    selectedFacility: () => ui && ui.selectedFacility,
    focusIsland: () => ui && ui.focusIsland(),
    isExplain: () => !!(ui && ui.explainMode)
  }
);
ui = new VesperaUI(stage3D);
// Tide, the on-screen guide: welcome tour and spoken narration of every demo
ui.guide = new Guide(ui);
window.addEventListener('resize', () => stage3D.resize());
// The map lives in a window that can be docked, floated, resized or made full screen;
// whenever its size changes, the 3D renderer is resized to match.
initMapWindow(() => stage3D.resize());
new ResizeObserver(() => stage3D.resize()).observe(document.getElementById('stage'));

let last = performance.now();
let panelTimer = 0;
function loop(now) {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  engine.step(dt);
  stage3D.render(now * 0.001);
  ui.updateTopBar();
  panelTimer += dt;
  if (panelTimer > 0.45) { // panels refresh about twice a second
    panelTimer = 0;
    ui.renderInspector();
  }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// Entry point: loads the styles, creates the 3D stage and the UI, then runs one loop that
// steps the simulation, draws the map and refreshes the panels.
import './styles/main.css';
import { engine } from './engine/engine.js';
import { Archipelago3D } from './scene/archipelago.js';
import { VesperaUI } from './ui/ui.js';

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
window.addEventListener('resize', () => stage3D.resize());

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

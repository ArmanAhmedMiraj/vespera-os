// Top bar: the three time-zone clocks (with day/night icon) and the national status pill.
import { engine } from '../engine/engine.js';

export function updateTopBar() {
  // Keep the season and speed keys in step with the simulation (demos change them too)
  document.querySelectorAll('[data-season]').forEach(b => b.classList.toggle('active', b.dataset.season === engine.time.season));
  document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('active', Number(b.dataset.speed) === engine.time.speed));
  const setClock = (id, icon, offset) => {
    document.getElementById(id).textContent = engine.formatClock(offset);
    const h = (engine.time.central + offset + 24) % 24;
    document.getElementById(icon).textContent = (h >= 6 && h < 18) ? '☀' : '☾';
  };
  setClock('clk-w', 'ico-w', -1);
  setClock('clk-c', 'ico-c', 0);
  setClock('clk-e', 'ico-e', 1);

  const crisis = engine.islands.some(i => i.mode === 'critical' || !i.linked);
  const warn = engine.islands.some(i => i.mode === 'saver' || i.water < 35);
  const pill = document.getElementById('national-status');
  pill.className = 'status-pill' + (crisis ? ' crisis' : (warn ? ' degraded' : ''));
  document.getElementById('national-status-text').textContent = crisis ? 'Crisis' : (warn ? 'Degraded' : 'Nominal');
}

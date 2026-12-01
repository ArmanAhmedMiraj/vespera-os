// The 3D map as a window inside the workspace. Modes:
//   split  – docked beside the open module; drag the divider to change its width
//   float  – a free window: drag its title bar, resize from any edge or corner
//   max    – fills the whole workspace
//   full   – browser full screen
//   min    – hidden; a "Show 3D map" button brings it back
// The chosen mode, size and position are remembered between tabs and visits.

const KEY = 'vespera-map-window';

export function initMapWindow(onResize) {
  const ws = document.getElementById('workspace');
  const win = document.getElementById('map-window');
  const bar = document.getElementById('mw-bar');
  const split = document.getElementById('mw-split');
  const restore = document.getElementById('mw-restore');

  let st = { mode: 'split', splitW: 0.46, x: 0.5, y: 0.08, w: 0.46, h: 0.62, prev: 'split' };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage unavailable */ }
  if (st.mode === 'full') st.mode = st.prev || 'split';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage unavailable */ } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function apply() {
    const W = ws.clientWidth, H = ws.clientHeight;
    ws.dataset.map = st.mode;
    win.style.cssText = '';
    if (st.mode === 'split') {
      const px = clamp(st.splitW * W, 320, Math.max(320, W - 460));
      ws.style.setProperty('--mapw', px + 'px');
    } else if (st.mode === 'float') {
      const w = clamp(st.w * W, 300, W), h = clamp(st.h * H, 220, H);
      const x = clamp(st.x * W, 0, W - w), y = clamp(st.y * H, 0, H - h);
      Object.assign(win.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px' });
    }
    document.querySelectorAll('[data-mw]').forEach(b => b.classList.toggle('on', b.dataset.mw === st.mode));
    save();
    requestAnimationFrame(onResize);
  }

  function setMode(m) {
    if (m === 'full') {
      st.prev = st.mode === 'full' ? st.prev : st.mode;
      const req = win.requestFullscreen || win.webkitRequestFullscreen;
      if (req) req.call(win).then(() => { st.mode = 'full'; apply(); }).catch(() => { st.mode = 'max'; apply(); });
      else { st.mode = 'max'; apply(); }
      return;
    }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    st.mode = m;
    apply();
  }

  document.querySelectorAll('[data-mw]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); setMode(b.dataset.mw); }));
  restore.addEventListener('click', () => setMode(st.prev && st.prev !== 'min' ? st.prev : 'split'));
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && st.mode === 'full') { st.mode = st.prev || 'split'; apply(); }
  });
  // Double-click the title bar: toggle between large and the previous mode
  bar.addEventListener('dblclick', () => setMode(st.mode === 'max' ? (st.prev || 'split') : (st.prev = st.mode, 'max')));

  // Generic pointer drag helper
  const drag = (el, onMove) => el.addEventListener('pointerdown', e => {
    if (e.target.closest('button')) return;
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    const r0 = win.getBoundingClientRect(), w0 = ws.getBoundingClientRect();
    const start = { x: e.clientX, y: e.clientY };
    document.body.classList.add('mw-dragging');
    const move = ev => onMove(ev.clientX - start.x, ev.clientY - start.y, r0, w0);
    const up = () => { el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); document.body.classList.remove('mw-dragging'); save(); onResize(); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
  });

  // Move the floating window by its title bar (from docked/large it detaches into floating)
  drag(bar, (dx, dy, r0, w0) => {
    if (st.mode !== 'float') {
      if (Math.hypot(dx, dy) < 12) return;
      st.w = Math.min(0.55, r0.width / w0.width); st.h = Math.min(0.7, r0.height / w0.height);
      st.mode = 'float';
    }
    st.x = (r0.left - w0.left + dx) / w0.width;
    st.y = (r0.top - w0.top + dy) / w0.height;
    apply();
  });

  // Resize the floating window from any edge or corner
  win.querySelectorAll('.mw-h').forEach(h => drag(h, (dx, dy, r0, w0) => {
    if (st.mode !== 'float') return;
    const d = h.dataset.h;
    let x = r0.left - w0.left, y = r0.top - w0.top, w = r0.width, hh = r0.height;
    if (d.includes('e')) w = r0.width + dx;
    if (d.includes('s')) hh = r0.height + dy;
    if (d.includes('w')) { w = r0.width - dx; x = r0.left - w0.left + dx; }
    if (d.includes('n')) { hh = r0.height - dy; y = r0.top - w0.top + dy; }
    if (w < 300) { if (d.includes('w')) x -= 300 - w; w = 300; }
    if (hh < 220) { if (d.includes('n')) y -= 220 - hh; hh = 220; }
    st.x = x / w0.width; st.y = y / w0.height; st.w = w / w0.width; st.h = hh / w0.height;
    apply();
  }));

  // Drag the divider to change the docked map's width
  drag(split, (dx, dy, r0, w0) => {
    if (st.mode !== 'split') return;
    st.splitW = clamp((r0.width - dx) / w0.width, 0.25, 0.75);
    apply();
  });

  window.addEventListener('resize', apply);
  apply();
  return { setMode };
}

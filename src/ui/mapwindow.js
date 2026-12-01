// The 3D map panel inside the workspace. It is always docked, never floating over content:
//   right – docked on the right side; drag the divider to change its width
//   top   – docked along the top; drag the divider to change its height
//   max   – fills the whole workspace
//   full  – browser full screen
//   min   – hidden; a "Show 3D map" button brings it back
// The chosen position and size are remembered between tabs and visits.

const KEY = 'vespera-map-dock';

export function initMapWindow(onResize) {
  const ws = document.getElementById('workspace');
  const win = document.getElementById('map-window');
  const bar = document.getElementById('mw-bar');
  const split = document.getElementById('mw-split');
  const restore = document.getElementById('mw-restore');

  let st = { mode: 'right', rightW: 0.46, topH: 0.48, prev: 'right' };
  try { Object.assign(st, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { /* storage unavailable */ }
  if (!['right', 'top', 'max', 'min'].includes(st.mode)) st.mode = 'right';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage unavailable */ } };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  function apply() {
    const W = ws.clientWidth, H = ws.clientHeight;
    ws.dataset.map = st.mode;
    ws.style.setProperty('--mapw', clamp(st.rightW * W, 340, Math.max(340, W - 480)) + 'px');
    ws.style.setProperty('--maph', clamp(st.topH * H, 240, Math.max(240, H - 240)) + 'px');
    document.querySelectorAll('[data-mw]').forEach(b => b.classList.toggle('on', b.dataset.mw === st.mode));
    save();
    requestAnimationFrame(onResize);
  }

  function setMode(m) {
    if (m === 'full') {
      if (st.mode !== 'full') st.prev = st.mode;
      const req = win.requestFullscreen || win.webkitRequestFullscreen;
      if (req) req.call(win).then(() => { st.mode = 'full'; apply(); }).catch(() => { st.mode = 'max'; apply(); });
      else { st.mode = 'max'; apply(); }
      return;
    }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (m === 'max' || m === 'min') { if (st.mode === 'right' || st.mode === 'top') st.prev = st.mode; }
    st.mode = m;
    apply();
  }

  document.querySelectorAll('[data-mw]').forEach(b => b.addEventListener('click', () => setMode(b.dataset.mw)));
  restore.addEventListener('click', () => setMode(st.prev === 'top' ? 'top' : 'right'));
  document.addEventListener('fullscreenchange', () => {
    if (!document.fullscreenElement && st.mode === 'full') { st.mode = st.prev || 'right'; apply(); }
  });
  bar.addEventListener('dblclick', e => {
    if (e.target.closest('button')) return;
    setMode(st.mode === 'max' ? (st.prev || 'right') : 'max');
  });

  // Drag the divider: changes width when docked on the side, height when docked on top
  split.addEventListener('pointerdown', e => {
    if (st.mode !== 'right' && st.mode !== 'top') return;
    e.preventDefault();
    split.setPointerCapture(e.pointerId);
    const w0 = ws.getBoundingClientRect();
    document.body.classList.add('mw-dragging');
    const move = ev => {
      if (st.mode === 'right') st.rightW = clamp((w0.right - ev.clientX) / w0.width, 0.25, 0.75);
      else st.topH = clamp((ev.clientY - w0.top) / w0.height, 0.25, 0.8);
      apply();
    };
    const up = () => {
      split.removeEventListener('pointermove', move);
      split.removeEventListener('pointerup', up);
      document.body.classList.remove('mw-dragging');
      save(); onResize();
    };
    split.addEventListener('pointermove', move);
    split.addEventListener('pointerup', up);
  });

  window.addEventListener('resize', apply);
  apply();
  return { setMode };
}

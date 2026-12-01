// The 3D map panel inside the workspace. It is always docked, never floating over content:
//   right – fixed on the right side of the workspace
//   top   – fixed along the top of the workspace
//   max   – fills the whole workspace
//   full  – browser full screen
//   min   – hidden; a "Show 3D map" button brings it back
// The chosen position is remembered between tabs and visits.

const KEY = 'vespera-map-dock';

export function initMapWindow(onResize) {
  const ws = document.getElementById('workspace');
  const win = document.getElementById('map-window');
  const bar = document.getElementById('mw-bar');
  const restore = document.getElementById('mw-restore');

  let st = { mode: 'right', prev: 'right' };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || '{}');
    if (saved.mode) st.mode = saved.mode;
    if (saved.prev) st.prev = saved.prev;
  } catch (e) { /* storage unavailable */ }
  if (!['right', 'top', 'max', 'min'].includes(st.mode)) st.mode = 'right';
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { /* storage unavailable */ } };

  function apply() {
    ws.dataset.map = st.mode;
    document.querySelectorAll('[data-mw]').forEach(b => b.classList.toggle('on', b.dataset.mw === st.mode));
    save();
    requestAnimationFrame(onResize);
  }

  function setMode(m) {
    if (m === 'full') {
      if (st.mode !== 'full') st.prev = st.mode === 'top' ? 'top' : 'right';
      const req = win.requestFullscreen || win.webkitRequestFullscreen;
      if (req) req.call(win).then(() => { st.mode = 'full'; apply(); }).catch(() => { st.mode = 'max'; apply(); });
      else { st.mode = 'max'; apply(); }
      return;
    }
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    if (m === 'right' || m === 'top') st.prev = m;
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

  // Guided demo strip: arrow buttons and mouse wheel scroll it sideways
  const rail = document.getElementById('scenario-rail');
  const prev = document.getElementById('rail-prev');
  const next = document.getElementById('rail-next');
  const step = () => Math.max(200, rail.clientWidth * 0.8);
  const arrows = () => {
    const max = rail.scrollWidth - rail.clientWidth;
    prev.disabled = rail.scrollLeft <= 2;
    next.disabled = rail.scrollLeft >= max - 2;
    prev.parentElement.classList.toggle('no-scroll', max <= 2);
  };
  prev.addEventListener('click', () => rail.scrollBy({ left: -step(), behavior: 'smooth' }));
  next.addEventListener('click', () => rail.scrollBy({ left: step(), behavior: 'smooth' }));
  rail.addEventListener('scroll', arrows, { passive: true });
  new ResizeObserver(arrows).observe(rail);
  setTimeout(arrows, 300);

  window.addEventListener('resize', () => requestAnimationFrame(onResize));
  apply();
  return { setMode };
}

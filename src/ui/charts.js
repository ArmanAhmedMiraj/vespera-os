// Small SVG visual building blocks used by the module panels. Every chart is drawn from
// live engine data passed in by the caller, so what you see is what the simulation is doing.
import { engine } from '../engine/engine.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Section wrapper with a status tag: live data, history, something to try, or an explanation.
export const TAGS = {
  live: '<span class="stag live">● LIVE</span>',
  hist: '<span class="stag hist">HISTORY</span>',
  try: '<span class="stag try">TRY IT</span>',
  how: '<span class="stag how">EXPLAINED</span>',
  sim: '<span class="stag sim">SIMULATION</span>'
};
export function section(title, tag, body, note = '') {
  return `<section class="psec"><div class="psec-h"><h3>${title}</h3>${tag ? TAGS[tag] : ''}</div>${note ? `<p class="psec-note">${note}</p>` : ''}${body}</section>`;
}

// Headline figures: [label, value, unit, alert?, hint]
export function figs(items) {
  return `<div class="fig-grid">${items.map(([l, v, u, a, hint]) => `
    <div class="fig-tile ${a ? 'alert' : ''}" ${hint ? `title="${esc(hint)}"` : ''}><div class="fig-label">${l}</div><div class="fig-val">${v}${u ? `<span class="fig-unit">${u}</span>` : ''}</div></div>`).join('')}</div>`;
}

export function legend(items) {
  return `<div class="mini-legend">${items.map(([c, l]) => `<span><i style="background:${c}"></i>${l}</span>`).join('')}</div>`;
}

// Schematic map of the archipelago. Options choose which layers to draw and how to colour islands.
export function mapSVG(o = {}) {
  const W = 'var(--edge-strong)';
  const isl = id => engine.getIsland(id);
  const linkCol = { active: '#45D6C4', degraded: '#F3C25A', disrupted: '#FF6A48', restored: '#7BDC8A' };
  const riskCol = { open: 'rgba(242,239,230,.45)', caution: '#F3C25A', closed: '#FF6A48' };
  let s = `<svg class="schem" viewBox="70 60 880 450" role="img" aria-label="Map of Vespera">`;
  s += `<rect x="70" y="60" width="880" height="450" fill="var(--sea)" rx="14"/>`;
  [370, 660].forEach(x => { s += `<line x1="${x}" y1="60" x2="${x}" y2="510" stroke="rgba(243,194,90,.25)" stroke-dasharray="6 6"/>`; });
  s += `<text x="90" y="92" class="sz">West UTC−1</text><text x="390" y="92" class="sz">Capital UTC±0</text><text x="680" y="92" class="sz">East UTC+1</text>`;
  for (const st of engine.storms) s += `<circle cx="${st.x}" cy="${st.y}" r="${st.r}" fill="rgba(148,163,184,.22)" stroke="rgba(255,106,72,.55)" stroke-dasharray="5 5"/>`;
  if (o.lanes) for (const ln of engine.lanes) {
    const a = isl(ln.a), b = isl(ln.b);
    s += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${riskCol[ln.risk]}" stroke-width="${ln.risk === 'open' ? 2 : 4}" stroke-dasharray="3 7"/>`;
  }
  if (o.links) for (const lk of engine.links) {
    const a = isl(lk.a), b = isl(lk.b);
    s += `<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${linkCol[lk.state] || W}" stroke-width="${lk.state === 'active' ? 3 : 5}" ${lk.up ? '' : 'stroke-dasharray="10 8"'} opacity=".85"/>`;
  }
  if (o.blocked) for (const b of o.blocked) {
    const A = isl(b.a), B = isl(b.b);
    s += `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" stroke="#FF6A48" stroke-width="9" opacity=".7"/>`;
  }
  if (o.path && o.path.length > 1) {
    const pts = o.path.map(id => `${isl(id).x},${isl(id).y}`).join(' ');
    s += `<polyline points="${pts}" fill="none" stroke="#FFD166" stroke-width="10" stroke-linecap="round" stroke-linejoin="round" class="flow-dash" opacity=".95"/>`;
  }
  if (o.mover) s += `<circle cx="${o.mover.x}" cy="${o.mover.y}" r="13" fill="#FFD166" stroke="#111" stroke-width="3"/>`;
  if (o.ferries) for (const f of engine.ferries) {
    const ln = engine.lanes.find(l => l.id === f.laneId);
    const a = isl(ln.a), b = isl(ln.b);
    const x = a.x + (b.x - a.x) * f.pos, y = a.y + (b.y - a.y) * f.pos;
    const c = f.held ? '#FF6A48' : f.water ? '#6AA6FF' : f.cargo ? '#45D6C4' : '#F2EFE6';
    s += `<rect x="${x - 9}" y="${y - 6}" width="18" height="12" rx="3" fill="${c}" stroke="#111" stroke-width="2"/>`;
    if (f.cargo) s += `<text x="${x}" y="${y - 12}" class="sl" fill="#45D6C4">📦${f.cargo}</text>`;
  }
  for (const i of engine.islands) {
    const r = i.radius * 0.62;
    const fill = o.fill ? o.fill(i) : '#2D6A4F';
    const attr = o.click ? `data-${o.click}="${i.id}" style="cursor:pointer"` : '';
    s += `<g ${attr}>`;
    if (!i.linked) s += `<circle cx="${i.x}" cy="${i.y}" r="${r + 12}" fill="none" stroke="#F3C25A" stroke-width="3" stroke-dasharray="4 4"/>`;
    if (o.select === i.id) s += `<circle cx="${i.x}" cy="${i.y}" r="${r + 20}" fill="none" stroke="var(--hub)" stroke-width="5"/>`;
    s += `<circle cx="${i.x}" cy="${i.y}" r="${r}" fill="${fill}" stroke="#D2BC8D" stroke-width="3"/>`;
    if (o.ring) {
      const { pct, color } = o.ring(i);
      const C = 2 * Math.PI * (r + 5);
      s += `<circle cx="${i.x}" cy="${i.y}" r="${r + 5}" fill="none" stroke="${color}" stroke-width="6" stroke-dasharray="${(C * pct / 100).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 ${i.x} ${i.y})"/>`;
    }
    s += `<text x="${i.x}" y="${i.y - r - 10}" class="sn">${i.name}</text>`;
    if (o.label) s += `<text x="${i.x}" y="${i.y + 6}" class="sv">${esc(o.label(i))}</text>`;
    s += `</g>`;
  }
  return s + `</svg>`;
}

// Line chart of one or more series (arrays of numbers) with an optional threshold line.
export function lineChart(series, o = {}) {
  const w = 360, h = o.h || 120, pad = 22;
  const all = series.flatMap(x => x.data);
  const max = o.max || Math.max(1, ...all) * 1.1, n = Math.max(2, ...series.map(x => x.data.length));
  const X = i => pad + (i / (n - 1)) * (w - pad - 6), Y = v => h - 16 - (v / max) * (h - 28);
  let s = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}">`;
  [0, 0.5, 1].forEach(f => { s += `<line x1="${pad}" x2="${w - 6}" y1="${Y(max * f)}" y2="${Y(max * f)}" stroke="var(--edge)"/><text x="${pad - 4}" y="${Y(max * f) + 3}" class="ax" text-anchor="end">${Math.round(max * f)}</text>`; });
  if (o.threshold !== undefined) s += `<line x1="${pad}" x2="${w - 6}" y1="${Y(o.threshold)}" y2="${Y(o.threshold)}" stroke="#FF6A48" stroke-dasharray="4 4"/>`;
  for (const ser of series) {
    if (ser.data.length < 2) continue;
    const pts = ser.data.map((v, i) => `${X(i).toFixed(1)},${Y(v).toFixed(1)}`).join(' ');
    if (ser.fill) s += `<polygon points="${X(0)},${Y(0)} ${pts} ${X(ser.data.length - 1)},${Y(0)}" fill="${ser.color}" opacity=".15"/>`;
    s += `<polyline points="${pts}" fill="none" stroke="${ser.color}" stroke-width="2.2" stroke-linejoin="round"/>`;
  }
  if (o.xl) s += `<text x="${pad}" y="${h - 3}" class="ax">${o.xl[0]}</text><text x="${w - 6}" y="${h - 3}" class="ax" text-anchor="end">${o.xl[1]}</text>`;
  return s + `</svg>${series.length > 1 ? legend(series.map(x => [x.color, x.name])) : ''}`;
}

// Left-to-right flow of boxes joined by animated arrows. nodes: [{label, value, color, off}]
export function flow(nodes) {
  const w = 360, h = 74, bw = (w - (nodes.length - 1) * 22) / nodes.length;
  let s = `<svg class="chart-svg" viewBox="0 0 ${w} ${h}">`;
  nodes.forEach((n, i) => {
    const x = i * (bw + 22);
    s += `<rect x="${x + 1}" y="8" width="${bw - 2}" height="58" rx="8" fill="var(--panel-2)" stroke="${n.off ? '#FF6A48' : n.color}" stroke-width="${n.off ? 2.5 : 1.5}" ${n.off ? 'stroke-dasharray="5 4"' : ''}/>`;
    s += `<text x="${x + bw / 2}" y="30" class="fl" text-anchor="middle">${n.label}</text>`;
    s += `<text x="${x + bw / 2}" y="51" class="fv" text-anchor="middle" fill="${n.off ? '#FF6A48' : n.color}">${n.value}</text>`;
    if (i < nodes.length - 1) {
      const off = n.off || nodes[i + 1].off;
      s += `<line x1="${x + bw}" y1="37" x2="${x + bw + 20}" y2="37" stroke="${off ? '#FF6A48' : n.color}" stroke-width="2.5" ${off ? 'stroke-dasharray="2 4"' : 'class="flow-dash"'}/>`;
      s += `<path d="M${x + bw + 15} 32 L${x + bw + 21} 37 L${x + bw + 15} 42" fill="none" stroke="${off ? '#FF6A48' : n.color}" stroke-width="2"/>`;
    }
  });
  return s + `</svg>`;
}

// Row of vertical tanks. items: [{label, pct, color, note, id}]
export function tanks(items, click) {
  return `<div class="tank-row">${items.map(t => `
    <button class="vtank ${t.alert ? 'low' : ''}" ${click ? `data-act="${click}" data-arg="${t.id}"` : ''} title="${esc(t.label)}: ${Math.round(t.pct)}%">
      <div class="vt-body"><i style="height:${Math.max(3, t.pct)}%;background:${t.color}"></i><span>${Math.round(t.pct)}%</span></div>
      <b>${t.label}</b>${t.note ? `<em>${t.note}</em>` : ''}
    </button>`).join('')}</div>`;
}

// Battery scale 0-100 with critical / saver / normal bands and a marker per island.
export function batteryScale(pick) {
  const w = 360, x = v => 10 + v * 3.4;
  let s = `<svg class="chart-svg" viewBox="0 0 ${w} 96">`;
  s += `<rect x="${x(0)}" y="40" width="${x(18) - x(0)}" height="14" fill="#FF6A48" opacity=".75"/>`;
  s += `<rect x="${x(18)}" y="40" width="${x(35) - x(18)}" height="14" fill="#F59E0B" opacity=".75"/>`;
  s += `<rect x="${x(35)}" y="40" width="${x(100) - x(35)}" height="14" fill="#F3C25A" opacity=".55"/>`;
  s += `<text x="${x(9)}" y="70" class="ax" text-anchor="middle">critical</text><text x="${x(26.5)}" y="70" class="ax" text-anchor="middle">saver</text><text x="${x(67)}" y="70" class="ax" text-anchor="middle">normal</text>`;
  s += `<text x="${x(18)}" y="84" class="ax" text-anchor="middle">18%</text><text x="${x(35)}" y="84" class="ax" text-anchor="middle">35%</text>`;
  engine.islands.forEach((i, k) => {
    const cx = x(i.battery), y = 10 + (k % 3) * 9;
    s += `<line x1="${cx}" x2="${cx}" y1="${y + 4}" y2="40" stroke="var(--mute)" stroke-width="1"/>`;
    s += `<circle cx="${cx}" cy="${y}" r="${i.id === pick ? 5 : 3.5}" fill="${i.id === pick ? 'var(--hub)' : 'var(--ink)'}"/>`;
    if (i.id === pick) s += `<text x="${Math.min(cx + 7, 300)}" y="${y + 3}" class="ax" fill="var(--hub)">${i.name} ${Math.round(i.battery)}%</text>`;
  });
  return s + `</svg>`;
}

// Half-circle gauge for a percentage.
export function gauge(pct, label, color) {
  const a = Math.PI * (1 - Math.min(1.2, pct / 100) / 1.2);
  const ex = 90 + 70 * Math.cos(a), ey = 90 - 70 * Math.sin(a);
  return `<svg class="chart-svg gauge" viewBox="0 0 180 104">
    <path d="M20 90 A70 70 0 0 1 160 90" fill="none" stroke="var(--edge)" stroke-width="14" stroke-linecap="round"/>
    <path d="M20 90 A70 70 0 0 1 ${ex.toFixed(1)} ${ey.toFixed(1)}" fill="none" stroke="${color}" stroke-width="14" stroke-linecap="round"/>
    <text x="90" y="80" text-anchor="middle" class="gv">${Math.round(pct)}%</text>
    <text x="90" y="99" text-anchor="middle" class="ax">${label}</text></svg>`;
}

// Sun position across the three time zones: an arc per zone with the sun drawn where it is now.
export function sunZones() {
  const zones = [['West', -1], ['Capital', 0], ['East', 1]];
  let s = `<svg class="chart-svg" viewBox="0 0 360 96">`;
  zones.forEach(([n, off], k) => {
    const cx = 60 + k * 120, h = (engine.time.central + off + 24) % 24;
    const t = (h - 6) / 12, up = t >= 0 && t <= 1;
    const ang = Math.PI * (1 - Math.max(0, Math.min(1, t)));
    const sx = cx + 46 * Math.cos(ang), sy = 70 - 46 * Math.sin(ang);
    s += `<path d="M${cx - 46} 70 A46 46 0 0 1 ${cx + 46} 70" fill="none" stroke="var(--edge-strong)" stroke-dasharray="3 4"/>`;
    s += `<line x1="${cx - 52}" x2="${cx + 52}" y1="70" y2="70" stroke="var(--edge-strong)"/>`;
    s += up ? `<circle cx="${sx}" cy="${sy}" r="8" fill="#F3C25A"/>` : `<circle cx="${cx}" cy="82" r="6" fill="#8A9BB8"/>`;
    s += `<text x="${cx}" y="94" text-anchor="middle" class="ax">${n} ${engine.formatClock(off)} ${up ? '☀' : '☾'}</text>`;
  });
  return s + `</svg>`;
}

// Salt pile per vault: size follows tonnes; drops show humidity loss.
export function saltVaults() {
  const vaults = engine.islands.filter(i => i.hasSalt);
  return `<div class="vault-row">${vaults.map(v => {
    const sc = Math.max(0.35, Math.min(1, v.saltTonnes / 700)), wet = v.humidity > 72;
    return `<div class="vault2">
      <svg viewBox="0 0 120 80" class="chart-svg"><polygon points="${60 - 50 * sc},72 60,${72 - 58 * sc} ${60 + 50 * sc},72" fill="#F2EFE6" stroke="#D2BC8D" stroke-width="2"/>
      <polygon points="60,${72 - 58 * sc} ${60 + 50 * sc},72 60,72" fill="#D9D2C0"/>
      ${wet ? '<circle cx="28" cy="62" r="4" fill="#6AA6FF"/><circle cx="96" cy="58" r="4" fill="#6AA6FF"/><circle cx="74" cy="66" r="3" fill="#6AA6FF"/>' : ''}
      ${v.dehumsOn ? '<rect x="4" y="4" width="112" height="72" rx="8" fill="none" stroke="#7BDC8A" stroke-width="2" stroke-dasharray="5 4"/>' : ''}</svg>
      <b>${v.name}</b><span class="mono">${Math.round(v.saltTonnes)} t</span>
      <em style="color:${wet ? 'var(--alert)' : 'var(--mute)'}">Humidity ${Math.round(v.humidity)}% ${wet ? '· dissolving' : ''}</em>
      <button class="mini-btn ${v.dehumsOn ? 'on' : ''}" data-seal="${v.id}">${v.dehumsOn ? '✓ Sealed (dehumidifiers on)' : 'Seal with dehumidifiers'}</button>
    </div>`;
  }).join('')}</div>`;
}

// Vertical stepper for the warning escalation ladder.
export function stepper(steps) {
  return `<div class="stepper">${steps.map((s, i) => `
    <div class="st ${s.state}">
      <div class="st-dot">${s.state === 'sent' ? '✓' : s.state === 'failed' ? '✕' : i + 1}</div>
      <div><b>${s.name}</b><span>Needs: ${s.req}</span></div>
      <span class="badge ${s.state === 'sent' ? 'ok' : s.state === 'failed' ? 'alert' : ''}">${s.state.toUpperCase()}</span>
    </div>`).join('')}</div>`;
}

// Island picker chips for "Try it" sections.
export function islandPicker(act, current, note) {
  return `<div class="island-pick">${engine.islands.map(i => `<button data-act="${act}" data-arg="${i.id}" class="${i.id === current ? 'on' : ''} ${i.linked ? '' : 'indep'}">${i.name}</button>`).join('')}</div>${note ? `<p class="psec-note">${note}</p>` : ''}`;
}

// "How it connects" chips: [moduleId, direction, text]
export function connects(items, names) {
  return `<div class="list-stack">${items.map(([id, dir, text]) => `
    <button class="connect-chip" data-jump="${id}"><strong>${dir} ${names[id]}</strong><span style="color:var(--mute)">${text}</span></button>`).join('')}</div>`;
}

// Real-world use cases: [title, text]
export function useCases(items) {
  return `<div class="cases">${items.map(([t, d]) => `<div class="case"><b>${t}</b><span>${d}</span></div>`).join('')}</div>`;
}

export function demoButtons(items) {
  return `<div class="btn-row">${items.map(([id, label]) => `<button class="act-btn hub" data-demo="${id}">▶ ${label}</button>`).join('')}</div>`;
}

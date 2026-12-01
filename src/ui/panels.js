// Module panels. Every module has the same anatomy:
//   intro (what it does + why it matters) → sub-tabs → a main visual drawn from live data →
//   feature sections → "Try it" controls and guided demos → "How it works" (rules, connections, use cases).
// Section tags tell the viewer what they are looking at: LIVE data, HISTORY, TRY IT, EXPLAINED.
import { engine } from '../engine/engine.js';
import { MODULES } from '../engine/modules.js';
import { SCENARIOS } from '../scenarios.js';
import {
  section, figs, legend, mapSVG, lineChart, flow, tanks, batteryScale, gauge, sunZones,
  saltVaults, stepper, islandPicker, connects, useCases, demoButtons
} from './charts.js';

const NAMES = Object.fromEntries(MODULES.map(m => [m.id, m.name]));
const isl = id => engine.getIsland(id);
const avg = f => engine.islands.reduce((s, i) => s + f(i), 0) / engine.islands.length;
const modeCol = m => m === 'critical' ? '#FF6A48' : m === 'saver' ? '#F59E0B' : '#F3C25A';

export const SUBTABS = {
  story: [['chapters', 'The 9 problems']],
  nation: [['status', 'Live status'], ['systems', 'Systems'], ['log', 'Event log'], ['start', 'Start here']],
  layers: [['layers', 'Seven layers'], ['how', 'How it works']],
  tideline: [['live', 'Live network'], ['queues', 'Queues & ferries'], ['try', 'Try it'], ['how', 'How it works']],
  sunbank: [['live', 'Live grid'], ['islands', 'Islands'], ['try', 'Try it'], ['how', 'How it works']],
  aqua: [['live', 'Live water'], ['islands', 'Islands'], ['try', 'Try it'], ['how', 'How it works']],
  brine: [['reserve', 'Salt reserve'], ['payments', 'Payments'], ['try', 'Try it'], ['how', 'How it works']],
  pass: [['pass', 'The pass'], ['verify', 'Verify'], ['how', 'How it works']],
  hubs: [['status', 'Island status'], ['send', 'Send & reroute'], ['timeline', 'Timeline'], ['how', 'How it works']],
  sentinel: [['weather', 'Weather & sea'], ['rescue', 'Rescue'], ['shelters', 'Shelters'], ['how', 'How it works']]
};

export const INTRO = {
  story: ['The control room of an island nation where internet, power and sea travel all fail.', 'Vespera has nine hard problems. Each card below shows the problem, what VESPERA OS does about it, live numbers proving it is working right now, and a ▶ Show me button that plays it on the map.'],
  nation: ['The whole country on one screen.', 'See at a glance which islands are healthy, which are cut off, and what every system is doing right now.'],
  layers: ['Seven ways VESPERA OS keeps working when the internet does not.', 'Unreliable connectivity is Vespera\'s biggest problem. Each layer below answers it differently, and each can be demonstrated on the map.'],
  tideline: ['Moves messages, health records, payments and alerts between islands, even when links fail.', 'Every other service rides on this network. When radio links break, Tideline reroutes, queues or sends data by ferry.'],
  sunbank: ['Runs every island\'s solar microgrid and batteries.', 'Power decides what else can run. As batteries fall, the OS switches off less important loads to keep hospitals and radios alive.'],
  aqua: ['Turns seawater into drinking water and keeps reservoirs above the danger line.', 'Desalination needs electricity. When power fails, water becomes a countdown, and Aqua acts before taps run dry.'],
  brine: ['A national currency backed by sea salt that works offline.', 'Islands can be cut off for days and people still need to buy food. Payments are signed on the spot and settle when a route opens.'],
  pass: ['A national ID any official can check with no internet.', 'A fisher stopped at a remote harbour during a storm can still prove who they are, and a forged licence is caught instantly.'],
  hubs: ['Every island runs on its own hub; the national network routes around damage.', 'If one island is cut off, its hospital, shops and homes keep running, and messages between other islands find another way.'],
  sentinel: ['Storm tracking, safe sea lanes, rescue and shelters.', 'With monsoons half the year, travel between islands is dangerous. Sentinel decides when boats sail and how warnings reach people.']
};


// ---------------------------------------------------------------- Story (start here)
// Seven problems of Vespera. Each card: the problem, what the OS does, a simple picture,
// live numbers that prove it is working, and a button that plays a demo on the map.
const T = (x, y, t, o = '') => `<text x="${x}" y="${y}" ${o}>${t}</text>`;
const ART = {
  1: () => `<line x1="38" y1="62" x2="120" y2="32" class="a-bad"/><line x1="120" y1="32" x2="202" y2="62" class="a-bad"/>
    <path d="M38 62 Q80 96 120 88 Q160 96 202 62" class="a-good"/>${T(120, 54, '✕', 'class="a-x"')}
    <circle cx="38" cy="62" r="11" class="a-isl"/><circle cx="202" cy="62" r="11" class="a-isl"/><circle cx="120" cy="88" r="9" class="a-isl"/>
    <circle cx="120" cy="32" r="11" class="a-isl"/><path d="M104 34 A16 16 0 0 1 136 34" class="a-dome"/>
    ${T(38, 86, 'Velo', 'class="a-t"')}${T(202, 86, 'Saltmere', 'class="a-t"')}${T(120, 11, 'Kestrel: cut off, runs alone', 'class="a-t"')}${T(170, 104, 'new route (gold)', 'class="a-t gold"')}`,
  2: () => `<circle cx="32" cy="34" r="12" class="a-sun"/>${T(32, 66, 'solar', 'class="a-t"')}<path d="M48 36 H78" class="a-arrow"/>
    <rect x="82" y="16" width="34" height="56" rx="5" class="a-box"/><rect x="86" y="52" width="26" height="16" rx="2" class="a-low"/>${T(99, 86, 'battery 14%', 'class="a-t"')}
    <path d="M120 44 H146" class="a-arrow"/>${T(190, 26, '✚ Hospital ON', 'class="a-t ok"')}${T(190, 46, '📡 Radio ON', 'class="a-t ok"')}${T(190, 66, '💡 Lights OFF', 'class="a-t bad"')}${T(186, 92, '⚙ generator · 🔋 ferry', 'class="a-t gold"')}`,
  3: () => `<path d="M8 70 q12 -8 24 0 t24 0" class="a-wave"/>${T(32, 92, 'sea', 'class="a-t"')}<path d="M60 64 H82" class="a-arrow"/>
    <rect x="86" y="40" width="46" height="36" rx="5" class="a-box"/>${T(109, 62, '⚡ desal', 'class="a-t"')}<path d="M136 58 H158" class="a-arrow"/>
    <rect x="162" y="28" width="30" height="48" rx="4" class="a-box"/><rect x="166" y="60" width="22" height="12" rx="2" class="a-water"/>${T(177, 92, 'tank 28%', 'class="a-t bad"')}${T(214, 40, '⛴💧', 'class="a-t"')}${T(214, 56, 'ferry', 'class="a-t gold"')}`,
  4: () => `<path d="M30 30 q0 -14 16 -14 q6 -10 18 -4 q14 -4 16 10 q10 4 4 14 h-50 q-10 0 -4 -6z" class="a-cloud"/>${T(56, 50, '⚡', 'class="a-t"')}
    <line x1="10" y1="68" x2="120" y2="68" class="a-bad"/>${T(64, 84, 'lane closed', 'class="a-t bad"')}${T(18, 62, '⛴', 'class="a-t"')}
    <circle cx="180" cy="44" r="18" class="a-ring"/>${T(180, 49, '🚤', 'class="a-t"')}${T(180, 76, 'boat lost', 'class="a-t bad"')}<path d="M136 98 Q146 74 162 58" class="a-good"/>${T(112, 100, 'rescue', 'class="a-t ok"')}`,
  5: () => `<rect x="8" y="20" width="46" height="58" rx="6" class="a-box"/>${T(31, 44, '🧂 25', 'class="a-t"')}${T(31, 62, '✍ signed', 'class="a-t"')}
    <path d="M54 48 H120" class="a-wait"/>${T(87, 40, 'waits / ferry', 'class="a-t"')}<rect x="124" y="26" width="60" height="44" rx="6" class="a-box"/>${T(154, 46, 'Calder', 'class="a-t"')}${T(154, 62, 'ledger ✓', 'class="a-t ok"')}
    ${T(214, 40, 'copy', 'class="a-t"')}${T(214, 60, '✕ #18', 'class="a-t bad"')}${T(120, 96, '1 t salt = 1,000 SALT', 'class="a-t gold"')}`,
  6: () => `<rect x="14" y="18" width="80" height="52" rx="7" class="a-box"/><circle cx="34" cy="40" r="9" class="a-isl"/><line x1="50" y1="34" x2="84" y2="34" class="a-line"/><line x1="50" y1="46" x2="78" y2="46" class="a-line"/>
    ${T(54, 88, '✓ valid · 2 ms · offline', 'class="a-t ok"')}<rect x="140" y="18" width="80" height="52" rx="7" class="a-box bad"/><circle cx="160" cy="40" r="9" class="a-isl"/><line x1="176" y1="34" x2="210" y2="34" class="a-line"/>
    ${T(180, 88, '✕ forged licence', 'class="a-t bad"')}`,
  8: () => `<line x1="40" y1="70" x2="200" y2="70" class="a-bad"/><path d="M40 70 Q90 10 140 30 Q180 40 200 70" class="a-good"/>
    <circle cx="40" cy="70" r="13" class="a-isl"/>${T(40, 75, '✚', 'class="a-t ok"')}${T(40, 98, 'Tamsin hospital', 'class="a-t"')}<circle cx="200" cy="70" r="11" class="a-isl"/>${T(200, 98, 'Velo', 'class="a-t"')}
    <path d="M104 62 q0 -10 12 -10 q4 -8 14 -3 q10 -2 12 8 q8 3 2 10 h-36 q-8 0 -4 -5z" class="a-cloud"/>${T(122, 88, 'lane closed', 'class="a-t bad"')}${T(140, 22, '⛴ safe route', 'class="a-t gold"')}`,
  9: () => [['Saltmere', 44], ['Brackwater', 120], ['Calder', 196]].map(([n, x]) => {
    const I = engine.islands.find(i => i.name === n); const h = Math.min(54, I.saltTonnes / 14);
    return `<rect x="${x - 26}" y="18" width="52" height="60" rx="6" class="a-box"/><rect x="${x - 22}" y="${74 - h}" width="44" height="${h}" rx="3" class="a-salt"/>${T(x, 92, n, 'class="a-t"')}${T(x, 104, I.dehumsOn ? '🌀 sealed' : I.humidity > 72 ? '💧 dissolving' : 'dry', `class="a-t ${I.dehumsOn ? 'ok' : I.humidity > 72 ? 'bad' : ''}"`)}`; }).join(''),
  7: () => [['West', -1, 40], ['Capital', 0, 120], ['East', 1, 200]].map(([n, z, x]) => {
    const h = (engine.time.central + z + 24) % 24; const sun = Math.max(0, Math.sin(((h - 6) / 12) * Math.PI));
    return `<circle cx="${x}" cy="48" r="22" class="a-box"/>${T(x, 53, engine.formatClock(z), 'class="a-t"')}${T(x, 88, `${n} ${z > 0 ? '+1' : z < 0 ? '−1' : '0'}`, 'class="a-t"')}<circle cx="${x + 24}" cy="${30 - sun * 14}" r="6" class="${sun > 0 ? 'a-sun' : 'a-moon'}"/>`; }).join('')
};
const chip = (v, l, tone = '') => `<span class="pchip ${tone}"><b>${v}</b> ${l}</span>`;
const PROOF = {
  1: () => { const up = engine.links.filter(l => l.up).length, own = engine.islands.filter(i => !i.linked).length;
    return chip(`${up}/12`, 'radio links up', up < 12 ? 'warn' : 'ok') + chip(own, 'islands running alone', own ? 'warn' : '') + chip(engine.tideline.delivered.toLocaleString(), 'messages delivered') + chip(engine.tideline.ferryDelivered || 0, 'carried by ferry') + chip(engine.stats.hf, 'alerts by HF radio'); },
  2: () => { const saving = engine.islands.filter(i => i.mode !== 'normal').length, gens = engine.islands.filter(i => i.genset).length;
    return chip(engine.islands.reduce((s, i) => s + i.gen, 0).toFixed(1) + ' MW', 'solar now') + chip(Math.round(avg(i => i.battery)) + '%', 'average battery') + chip(saving, 'islands saving power', saving ? 'warn' : '') + chip(gens, 'generators running', gens ? 'warn' : '') + chip(engine.stats.batteryBanks, 'battery banks delivered'); },
  3: () => { const plants = engine.islands.filter(i => i.desalOn && !i.desalBroken).length, low = engine.islands.filter(i => i.water < 30).length;
    return chip(Math.round(avg(i => i.water)) + '%', 'water in reserve') + chip(`${plants}/8`, 'plants running', plants < 8 ? 'warn' : 'ok') + chip(low, 'islands below 30%', low ? 'warn' : '') + chip(engine.stats.waterRuns, 'water deliveries'); },
  4: () => { const closed = engine.lanes.filter(l => l.risk === 'closed').length, held = engine.ferries.filter(f => f.held).length;
    return chip(engine.storms.length, 'storms now', engine.storms.length ? 'warn' : '') + chip(closed, 'sea lanes closed', closed ? 'warn' : '') + chip(held, 'ferries held safe') + chip(engine.stats.reroutes, 'ferry re-routes') + chip(engine.stats.rescues, 'crews rescued', engine.stats.rescues ? 'ok' : ''); },
  5: () => { const wait = engine.brine.pending.filter(t => t.waiting || t.onFerry).length;
    return chip(engine.brine.backing + '%', 'backed by salt', engine.brine.backing >= 100 ? 'ok' : 'warn') + chip(engine.stats.trades, 'payments made') + chip(wait, 'waiting for a route', wait ? 'warn' : '') + chip(engine.brine.settled, 'settled') + chip(engine.brine.conflicts, 'frauds caught'); },
  6: () => { const v = engine.pass.verified;
    return chip(v === null ? '—' : v ? 'VALID' : 'REJECTED', 'last ID check', v === null ? '' : v ? 'ok' : 'warn') + chip(engine.pass.verifyMs ? engine.pass.verifyMs + ' ms' : '—', 'to verify') + chip('0', 'internet needed', 'ok') + chip(engine.stats.forgeries, 'forgeries rejected'); },
  8: () => { const t = engine.getIsland('tamsin');
    return chip(t.mode === 'normal' ? 'ON' : t.mode.toUpperCase(), 'Tamsin hospital power', t.mode === 'normal' ? 'ok' : 'warn') + chip(engine.islands.reduce((a, i) => a + i.qp[1], 0), 'health records waiting') + chip(engine.tracesDelivered, 'urgent deliveries routed') + chip(engine.stats.medDeliveries, 'medical shipments delivered'); },
  9: () => { const salt = engine.islands.filter(i => i.hasSalt), sealed = salt.filter(i => i.dehumsOn).length, wet = salt.filter(i => i.humidity > 72 && !i.dehumsOn).length;
    return chip(engine.brine.backing + '%', 'money backed by salt', engine.brine.backing >= 100 ? 'ok' : 'warn') + chip(Math.round(salt.reduce((a, i) => a + i.saltTonnes, 0)) + ' t', 'salt in the vaults') + chip(`${sealed}/3`, 'vaults sealed', sealed ? 'ok' : '') + chip(wet, 'vaults dissolving', wet ? 'warn' : '') + chip(engine.stats.saltSeals, 'automatic seals'); },
  7: () => chip(engine.formatClock(-1), 'West') + chip(engine.formatClock(0), 'Capital') + chip(engine.formatClock(1), 'East') + chip(engine.islands.filter(i => i.gen > 0).length + '/8', 'islands in sunlight')
};
const CHAPTERS = [
  { n: 1, demo: 'st-net', jump: 'layers', title: 'The internet is unreliable', wrong: 'Storms and outages cut radio links; islands can be cut off for days.',
    does: ['Every island has its own hub, so it keeps running alone', 'Messages take another route around broken links', 'If there is no route, they wait safely and ferries carry them; emergency alerts go at once by HF radio'] },
  { n: 2, demo: 'st-power', jump: 'sunbank', title: 'Electricity is limited', wrong: 'Each island lives on solar and batteries; at night or when equipment fails, power runs out.',
    does: ['Less important loads switch off first; the hospital and radio never do', 'The backup generator starts automatically', 'A ferry brings a battery bank from the island with the most charge'] },
  { n: 3, demo: 'st-water', jump: 'aqua', title: 'Drinking water can run out', wrong: 'Water is made from seawater, which needs working pumps and power.',
    does: ['Reservoirs are watched on every island', 'Below 30%, a ferry brings water from the island with the most', 'Water is protected before taps run dry'] },
  { n: 4, demo: 'st-sea', jump: 'sentinel', title: 'Sea travel is dangerous in the monsoon', wrong: 'Cyclones make some sea lanes deadly; boats can go missing.',
    does: ['Lanes under storms close; ferries wait or re-route', 'Boats file float plans; overdue boats trigger a search', 'Warnings escalate until one gets through, then a rescue launch goes'] },
  { n: 5, demo: 'st-money', jump: 'brine', title: 'Trade must work without internet', wrong: 'Shops on a cut-off island still need to sell, and money must be trusted.',
    does: ['SALT money is backed by real salt in the vaults', 'Payments are signed on the phone and settle later at Calder', 'Spending the same money twice is caught at the ledger'] },
  { n: 6, demo: 'st-id', jump: 'pass', title: 'Proving who you are, offline', wrong: 'Officials on remote islands must check IDs and licences with no connection.',
    does: ['The ID carries the ministry\'s digital signature', 'Any device checks it locally in about 2 ms', 'A forged licence fails at once; people can hide details they don\'t need to share'] },
  { n: 7, demo: 'st-time', jump: 'sunbank', title: 'Three time zones', wrong: 'West, capital and east are an hour apart, so the sun and schedules differ.',
    does: ['Every island runs on its own local clock', 'Solar forecasts follow each island\'s own sun', 'Alerts and receipts carry local time'] },
  { n: 8, demo: 'st-health', jump: 'hubs', title: 'Medical emergencies across the sea', wrong: 'Only Tamsin has a hospital; patients, records and medicine must cross dangerous water.',
    does: ['Health records travel as priority P1, ahead of payments and messages', 'Medical supply ships are routed over open sea lanes only', 'The hospital is never switched off, even in a power crisis'] },
  { n: 9, demo: 'st-salt', jump: 'brine', title: 'Monsoon damp can melt the money', wrong: 'The currency is backed by salt, and salt dissolves when the air is too humid.',
    does: ['Humidity in every salt vault is watched', 'Above 72%, the vault dehumidifiers switch on automatically', 'The backing of every SALT coin is shown live'] }
];
function story(ui) {
  const run = ui.activeScenario && ui.activeScenario.chapter ? ui.activeScenario : null;
  return `<div class="story-howto">
      <div><b>① Pick a problem</b><span>Each card is one of Vespera's problems.</span></div>
      <div><b>② Press ▶ Show me</b><span>It plays on the 3D map with captions.</span></div>
      <div><b>③ Check the live numbers</b><span>They change as the OS works.</span></div>
    </div>
    <div class="ch-list">${CHAPTERS.map(c => {
      const on = run && run.chapter === c.n;
      const st = on ? run.steps[ui.scStep] : null;
      return `<article class="ch-card ${on ? 'running' : ''}" style="--cc:${SCENARIOS.find(s => s.id === c.demo).color}">
        <div class="ch-head"><span class="ch-n">${c.n}</span><div><h3>${c.title}</h3><p class="ch-wrong">${c.wrong}</p></div></div>
        <div class="ch-body">
          <svg class="ch-art" viewBox="0 0 240 108" role="img" aria-label="${c.title}">${ART[c.n]()}</svg>
          <div class="ch-does"><div class="ch-k">What VESPERA OS does</div><ul>${c.does.map(d => `<li>${d}</li>`).join('')}</ul></div>
        </div>
        <div class="ch-k">Live proof, right now</div>
        <div class="ch-proof">${PROOF[c.n]()}</div>
        ${on ? `<div class="ch-now"><div class="ch-steps">${run.steps.map((s, i) => `<span class="${i < ui.scStep ? 'done' : i === ui.scStep ? 'cur' : ''}"></span>`).join('')}</div><b>Step ${ui.scStep + 1} of ${run.steps.length}:</b> ${st.title}</div>` : ''}
        <div class="ch-actions"><button class="act-btn hub" data-demo="${c.demo}">${on ? '↻ Restart' : '▶ Show me'}</button><button class="link-btn" data-jump="${c.jump}">All details →</button></div>
      </article>`; }).join('')}</div>`;
}

// ---------------------------------------------------------------- Overview
// The autopilot: every problem the OS is handling on its own, newest first
function autopilotSection(ui) {
  const open = engine.responses.filter(r => r.status !== 'done');
  const done = engine.responses.filter(r => r.status === 'done').slice(0, Math.max(0, 4 - open.length));
  const head = `<div class="ap-head"><span class="ap-state ${engine.autopilotOn ? 'on' : ''}">${engine.autopilotOn ? '🤖 Autopilot on' : '⏸ Autopilot off'}</span>
    <span class="ap-sum">${open.length} problem${open.length === 1 ? '' : 's'} being handled · ${engine.responses.filter(r => r.status === 'done').length} resolved</span>
    <button class="act-btn" data-act="autopilot">${engine.autopilotOn ? 'Turn autopilot off' : 'Turn autopilot on'}</button></div>`;
  const body = !engine.autopilotOn ? '<p class="psec-text">Autopilot is off: problems are reported but nothing is fixed automatically. Turn it on to let the OS act.</p>'
    : (open.length || done.length) ? ui.responsesHTML([...open, ...done])
    : '<p class="psec-text">All islands are within safe limits. When a battery goes critical, water runs low or an island is cut off, the OS acts here on its own: it sheds loads, ships battery banks and water by ferry, sends ferries to collect stranded messages, and broadcasts emergency alerts by HF radio.</p>';
  return section('What the OS is doing on its own', 'live', head + body,
    'No operator needed: every second the OS checks each island and takes action. Try it: open Energy → Try it and drag an island\'s battery below 18%, or cut an island off in Islands.');
}

function nation(ui, sub) {
  const linked = engine.islands.filter(i => i.linked).length;
  if (sub === 'status') return figs([
    ['Islands on the network', `${linked}/8`, '', linked < 8, 'Islands with at least one working radio link'],
    ['Average battery', Math.round(avg(i => i.battery)), '%'],
    ['Water in reserve', Math.round(avg(i => i.water)), '%'],
    ['Money backed by salt', engine.brine.backing, '%']
  ]) + autopilotSection(ui) + section('National health map', 'live', mapSVG({
    links: true, ferries: true, click: 'fly',
    fill: i => i.mode === 'critical' ? '#7f2a1c' : !i.linked ? '#6b5418' : '#2D6A4F',
    ring: i => ({ pct: i.battery, color: modeCol(i.mode) }),
    label: i => `${Math.round(i.battery)}% · ${Math.round(i.water)}%💧`
  }) + legend([['#2D6A4F', 'Healthy'], ['#6b5418', 'Cut off (own hub)'], ['#7f2a1c', 'Critical power'], ['#F3C25A', 'Ring = battery']]),
  'Each circle is an island; the ring is its battery, the text shows battery and water. Click an island for its full status.')
  + section('Island health matrix', 'live', `<div class="hm-grid">${engine.islands.map(i => `
      <button class="hm-cell ${i.mode === 'critical' || !i.linked ? 'crit' : ''}" data-fly="${i.id}">
        <div class="hm-top"><span>${i.name}</span><span style="color:${i.linked ? 'var(--ok)' : 'var(--sun)'}">${i.linked ? '● linked' : '◐ own hub'}</span></div>
        <div class="hm-bars">⚡<div class="mini-bar"><div class="mini-fill" style="width:${i.battery}%;background:${modeCol(i.mode)}"></div></div>💧<div class="mini-bar"><div class="mini-fill" style="width:${i.water}%;background:${i.water < 30 ? 'var(--alert)' : 'var(--water)'}"></div></div></div>
      </button>`).join('')}</div>`);

  if (sub === 'systems') {
    const lines = {
      layers: `${engine.islands.filter(i => !i.linked).length} islands on their own hub`,
      tideline: `${engine.links.filter(l => l.up).length}/12 links up · ${Math.round(avg(i => i.queue) * 8)} waiting`,
      sunbank: `${engine.islands.reduce((s, i) => s + i.gen, 0).toFixed(1)} MW solar · ${engine.islands.filter(i => i.mode !== 'normal').length} islands saving power`,
      aqua: `${Math.round(avg(i => i.water))}% water · ${engine.islands.filter(i => !i.desalOn).length} plants paused`,
      brine: `${engine.brine.backing}% backed · ${engine.brine.pending.length} payments waiting`,
      pass: engine.pass.verified === null ? 'Ready to verify offline' : engine.pass.verified ? 'Last check: valid' : 'Last check: forgery caught',
      hubs: engine.trace ? `${engine.trace.what}: ${engine.trace.status}` : 'Ready to route between hubs',
      sentinel: `${engine.storms.length} storms · ${engine.lanes.filter(l => l.risk === 'closed').length} sea lanes closed`
    };
    return section('Every system, one line each', 'live', `<div class="sys-grid">${MODULES.filter(m => m.id !== 'nation' && m.id !== 'story').map(m => `
      <button class="sys-card" data-jump="${m.id}" style="--mc:${m.color}"><span class="sys-ic" style="color:${m.color}">${m.icon}</span>
      <span><b>${m.name}</b><em>${m.brand}</em><span class="sys-l">${lines[m.id]}</span></span></button>`).join('')}</div>`,
      'Click a system to open it. The System map (top bar) shows how they talk to each other.');
  }

  if (sub === 'log') {
    const f = ui.logFilter;
    const rows = engine.log.filter(l => f === 'all' || l.source === f).slice(0, 25);
    return section('National event log', 'hist', `
      <div class="chip-filter">${['all', 'tideline', 'sunbank', 'aqua', 'brine', 'pass', 'sentinel'].map(k => `<button data-act="logf" data-arg="${k}" class="${f === k ? 'on' : ''}">${k === 'all' ? 'All' : NAMES[k]}</button>`).join('')}</div>
      <div class="list-stack">${rows.map(l => `<button class="row-item log-row ${l.level === 'major' ? 'major' : ''}" data-fly="${l.islandId}"><span class="mono" style="color:var(--mute);font-size:10.5px">${l.time}</span><span style="flex:1">${l.icon ? l.icon + ' ' : ''}${l.text}</span></button>`).join('') || '<p class="psec-note">Nothing yet for this system.</p>'}</div>`,
      'Every event any module sends on the national bus, newest first. Click one to fly to its island.');
  }

  // Start here
  return section('How to explore VESPERA OS', 'how', `
    <ol class="howto">
      <li><b>Look at the map.</b> Drag to rotate, scroll to zoom, double-click to reset. Click an island or a building to inspect it.</li>
      <li><b>Open a system</b> from the left: Network, Energy, Water, Money, Identity, Islands, Safety. Each has a <em>Try it</em> tab where you change conditions yourself.</li>
      <li><b>Run a guided story</b> from the bar at the bottom of the map, or prove each resilience layer in <em>Resilience</em>.</li>
    </ol>
    ${['live', 'hist', 'try', 'how'].map(t => `<span class="tag-explain">${{ live: '<span class="stag live">● LIVE</span> current state of the simulation', hist: '<span class="stag hist">HISTORY</span> what already happened', try: '<span class="stag try">TRY IT</span> controls you can use', how: '<span class="stag how">EXPLAINED</span> how and why it works' }[t]}</span>`).join('')}`)
    + section('Guided stories', 'try', demoButtons(SCENARIOS.filter(s => !s.hidden).map(s => [s.id, s.name])),
      'Each story changes the live simulation step by step. Press End on the caption to stop.')
    + section('Keyboard', 'how', `<div class="kbd-list"><span><kbd>1</kbd>–<kbd>9</kbd> open systems</span><span><kbd>E</kbd> explain labels</span><span><kbd>M</kbd> system map</span><span><kbd>Esc</kbd> back / end story</span><span><kbd>Space</kbd> pause</span></div>`);
}

// ---------------------------------------------------------------- Resilience
function layers(ui, sub) {
  if (sub === 'how') return section('Why seven layers', 'how', `<p class="psec-text">No single technology can make an island nation\'s internet reliable. VESPERA OS stacks several independent defences: if one fails, the next takes over. Islands keep running alone (1); traffic finds other paths (2); when there is no path, data waits (3) or travels by ferry (4); what matters most goes first (5); key services never needed the network (6); and warnings fall back to ever simpler channels (7).</p>`)
    + section('Where each layer lives', 'how', connects([['hubs', 'Layers 1–2 in', 'Island hubs, independent mode and rerouting'], ['tideline', 'Layers 3–5 in', 'Queues, ferry data and priorities'], ['pass', 'Layer 6 in', 'Offline identity checks'], ['brine', 'Layer 6 in', 'Offline payments'], ['sentinel', 'Layer 7 in', 'Warning escalation and rescue']], NAMES));
  const indep = engine.islands.filter(i => !i.linked).length;
  const waiting = Math.round(engine.islands.reduce((a, i) => a + i.queue, 0));
  const atSea = engine.ferries.reduce((a, f) => a + f.cargo, 0);
  const ladder = engine.sentinel.ladder.map(l => l.state === 'sent' ? '✓' : l.state === 'failed' ? '✕' : '·').join(' ');
  const L = [
    ['Each island works on its own', 'Every island runs its own hub, power, water, clinic and market, so local life continues when it is cut off.', indep ? `${indep} island(s) running on their own hub` : 'All 8 hubs connected', indep > 0, [['layer1', 'Show me']]],
    ['Many paths, not one', '12 radio links join the 8 islands like a web. When one fails, the shortest route over working links is used.', `${engine.links.filter(l => l.up).length}/12 links up`, engine.links.some(l => !l.up), [['layer2', 'Show me']]],
    ['Store, then forward', 'With no path at all, nothing is lost: messages wait in the island hub and leave the moment a link returns.', `${waiting} messages waiting in hubs`, waiting > 0, [['layer3', 'Show me']]],
    ['Ferries carry data', 'When radio is gone, ferries load the waiting data at the dock and deliver it to the next island.', `${atSea} at sea · ${engine.tideline.ferryDelivered || 0} delivered by ferry`, atSea > 0, [['layer4', 'Show me']]],
    ['Most important first', 'P0 alerts, P1 health, P2 payments, P3 messages. Low power or bandwidth: alerts first, the rest waits.', `${engine.islands.filter(i => i.mode !== 'normal').length} islands rationing`, engine.islands.some(i => i.mode !== 'normal'), [['layer5', 'Show me']]],
    ['Services that need no internet', 'IDs are checked with a key already on the island; payments are signed offline and settle later.', `${engine.brine.offlineSigned} payments signed offline`, false, [['offlineid', 'Offline ID'], ['doublespend', 'Offline payments']]],
    ['Backup channels for warnings', 'App push → SMS → HF radio → rescue boat: each needs less infrastructure than the one before.', `Ladder ${ladder}`, engine.sentinel.ladder.some(l => l.state !== 'standby'), [['overdue', 'Show me']]]
  ];
  const sel = Math.min(6, Math.max(0, ui.layerSel || 0));
  const [t, d, live, active, demos] = L[sel];
  return `<div class="layer-stack" role="tablist" aria-label="Seven layers">${L.map(([lt, , , la], i) => `<button role="tab" class="ls-row ${la ? 'active' : ''} ${i === sel ? 'sel' : ''}" data-lsel="${i}" style="width:${100 - i * 6}%"><span>${i + 1}</span>${lt}${la ? '<em>● working now</em>' : ''}</button>`).join('')}</div>
    <p class="psec-note">Click any layer to see what it does, its live status and a demo. Layers marked <b>● working now</b> are active on the map at this moment.</p>
    <div class="layer-card big ${active ? 'active' : ''}">
      <div class="lc-top"><span><span class="lc-n">LAYER ${sel + 1} OF 7</span><div class="lc-t">${t}</div></span><span class="stag live">● ${active ? 'WORKING NOW' : 'READY'}</span></div>
      <div class="lc-d">${d}</div>
      <div class="lc-live"><b>Live:</b> ${live}</div>
      ${demoButtons(demos)}
      <div class="lc-nav"><button class="link-btn" data-lsel="${(sel + 6) % 7}">← Layer ${((sel + 6) % 7) + 1}</button><button class="link-btn" data-lsel="${(sel + 1) % 7}">Layer ${((sel + 1) % 7) + 1} →</button></div>
    </div>`;
}

// ---------------------------------------------------------------- Network (Tideline)
export function priorityQueues() {
  const cols = ['var(--alert)', 'var(--ok)', 'var(--salt)', 'var(--tide)'];
  const rows = engine.islands.filter(i => i.queue >= 1);
  return rows.length ? rows.map(i => `<div class="pq"><span>${i.name}</span><div class="pq-bar">${i.qp.map((v, k) => `<i style="width:${(v / 60) * 100}%;background:${cols[k]}"></i>`).join('')}</div><span class="meter-val">${Math.round(i.queue)}</span></div>
    <div class="pq-rule">${engine.sendPolicy(i).text}</div>`).join('') : '<p class="psec-note">All queues are empty: every island can send right now.</p>';
}
export function ferryMules() {
  return `<div class="list-stack">${engine.ferries.map(f => {
    const to = isl(f.dir > 0 ? f.b : f.a).name;
    const st = f.held ? '<span class="badge alert">HELD BY STORM</span>' : f.water ? `<span class="badge" style="color:var(--water);border-color:var(--water)">💧 TANKER → ${isl(f.waterTo || f.b).name}</span>` : f.cargo ? `<span class="badge" style="color:var(--tide);border-color:var(--tide)">📦 ${f.cargo} → ${to}</span>` : `<span class="badge">sailing → ${to}</span>`;
    return `<div class="row-item"><span>⛴ ${f.name} <span style="color:var(--mute);font-size:10.5px">${isl(f.a).name}–${isl(f.b).name}</span></span>${st}</div>`;
  }).join('')}</div>`;
}
function tideline(ui, sub) {
  const waiting = Math.round(engine.islands.reduce((a, i) => a + i.queue, 0));
  if (sub === 'live') return figs([
    ['Messages delivered', engine.tideline.delivered], ['Waiting in hubs', waiting, '', waiting > 10],
    ['Carried by ferry now', engine.tideline.onFerries], ['Median delivery', engine.tideline.medianMs, 'ms']
  ]) + section('Radio network', 'live', mapSVG({ links: true, ferries: true, click: 'fly', label: i => i.queue >= 1 ? `📦${Math.round(i.queue)}` : '' })
    + legend([['#45D6C4', 'Active'], ['#F3C25A', 'Degraded'], ['#FF6A48', 'Disrupted'], ['#7BDC8A', 'Restored'], ['#45D6C4', '📦 waiting']]),
    'Lines are the 12 radio links between island hubs. Rectangles are ferries; teal ones are carrying data.')
    + section('Throughput', 'live', lineChart([{ name: 'Bundles per tick', data: engine.tideline.throughput, color: '#45D6C4', fill: true }], { h: 100 }))
    + section('All 12 links', 'live', `<div class="list-stack">${engine.links.map(l => `<div class="row-item"><span>${isl(l.a).name} – ${isl(l.b).name}</span><span class="badge ${l.state === 'disrupted' ? 'alert' : l.state === 'degraded' ? 'warn' : 'ok'}">${l.state.toUpperCase()}</span></div>`).join('')}</div>`);
  if (sub === 'queues') return section('Store-and-forward queues', 'live', `${legend([['var(--alert)', 'P0 alerts'], ['var(--ok)', 'P1 health'], ['var(--salt)', 'P2 payments'], ['var(--tide)', 'P3 messages']])}${priorityQueues()}`,
      'Messages that cannot leave yet wait in their island\'s hub, sorted by priority. The line under each bar is the rule that island is following.')
    + section('Ferries carrying data', 'live', ferryMules(), `${engine.tideline.ferryDelivered || 0} bundles delivered by sea so far. A ferry docking at a cut-off island loads its waiting data.`)
    + section('Priority lanes', 'how', `<div class="list-stack">
        <div class="row-item"><span>P0 Emergency alerts</span><span class="badge alert">ALWAYS SENT</span></div>
        <div class="row-item"><span>P1 Health records</span><span class="badge ok">SENT IN SAVER MODE</span></div>
        <div class="row-item"><span>P2 Payments</span><span class="badge">WAITS ON LOW POWER</span></div>
        <div class="row-item"><span>P3 Messages</span><span class="badge">WAITS FIRST</span></div></div>`);
  if (sub === 'try') {
    const p = ui.pick.tideline;
    const I = isl(p);
    return section('1 · Pick an island', 'try', islandPicker('pick', p, `${I.name}: ${I.linked ? 'connected' : 'cut off'} · ${Math.round(I.queue)} waiting · ${engine.sendPolicy(I).text}`))
      + section('2 · Break or fix its connection', 'try', `<div class="btn-row">
          <button class="act-btn hub" data-isl-act="cut" data-isl="${p}">✂ Radio outage on ${I.name}</button>
          <button class="act-btn hub" data-isl-act="storm" data-isl="${p}">⛈ Storm over ${I.name}</button>
          <button class="act-btn" data-isl-act="restore" data-isl="${p}">↺ Restore</button></div>
        <div class="btn-row"><button class="act-btn danger" data-alert="${p}">🚨 Send a P0 emergency alert from ${I.name}</button></div>`,
        'Cut it off and watch its 📦 counter grow on the map; if a ferry serves it, the ferry will carry the data. Send an alert to see P0 jump the queue.')
      + section('3 · Use the map', 'try', `<div class="btn-row"><button class="act-btn ${ui.stage.paintStormMode ? 'danger' : ''}" data-act="paint">⛈ ${ui.stage.paintStormMode ? 'Painting: click the ocean' : 'Paint a storm on the map'}</button><button class="act-btn" data-act="clear">☀ Clear all storms</button></div>`)
      + section('Guided demos', 'try', demoButtons([['layer2', 'Reroute'], ['layer3', 'Store & forward'], ['layer4', 'Ferry data'], ['layer5', 'Priorities'], ['cyclone', 'Cyclone']]));
  }
  return section('How Tideline decides', 'how', `<ol class="howto">
      <li>Every island hub keeps a queue sorted by priority.</li>
      <li>It sends over the shortest path of radio links that are up (breadth-first search over the live network).</li>
      <li>If a link fails mid-way, the bundle returns to the sender\'s queue and is re-routed.</li>
      <li>If no path exists, it waits; a ferry docking at that island takes the waiting data by sea.</li>
      <li>Power mode limits what leaves: normal = everything at full speed, saver = everything more slowly (alerts first), critical = only P0 alerts and P1 health records.</li></ol>`)
    + section('How it connects', 'how', connects([['sunbank', 'Listens to', 'Power mode sets how much each island may send'], ['sentinel', 'Listens to', 'Storms cut links; ferry lanes decide where data can sail'], ['brine', 'Tells', 'Delivers offline-signed payments to the Calder ledger'], ['hubs', 'Shows in', 'Message tracing and rerouting between island hubs']], NAMES))
    + section('Real use cases', 'how', useCases([['A clinic on Velo', 'Sends a patient record to Tamsin hospital while the direct link is down: it goes round via Neris.'], ['A cyclone week', 'Saltmere is cut off for two days; messages ride the ferry Gull to Calder.'], ['Battery running low', 'A remote island keeps sending emergency alerts while holding back ordinary chat.']]));
}

// ---------------------------------------------------------------- Energy (Sunbank)
function loadsFor(I) {
  const crit = I.mode === 'critical', sav = I.mode !== 'normal';
  return [['Hospital & clinic', 'ALWAYS ON', true], ['Radio hub', 'ALWAYS ON', true], ['Homes', crit ? 'REDUCED' : 'ON', !crit],
    ['Salt dehumidifiers', I.dehumsOn ? 'ON' : sav ? 'SHED (<35%)' : 'OFF', I.dehumsOn], ['Desalination', I.desalOn ? 'ON' : 'SHED (<18%)', I.desalOn], ['Street lighting', sav ? 'SHED' : 'ON', !sav]];
}
function sunbank(ui, sub) {
  const gen = engine.islands.reduce((s, i) => s + i.gen, 0), dem = engine.islands.reduce((s, i) => s + i.demand + (i.dehumsOn ? 0.7 : 0), 0);
  if (sub === 'live') return figs([
    ['Solar generation now', gen.toFixed(1), 'MW'], ['Demand now', dem.toFixed(1), 'MW'],
    ['Islands saving power', engine.islands.filter(i => i.mode === 'saver').length, '', engine.islands.some(i => i.mode === 'saver')],
    ['Islands critical', engine.islands.filter(i => i.mode === 'critical').length, '', engine.islands.some(i => i.mode === 'critical')]
  ]) + section('The sun across three time zones', 'live', sunZones(), 'The east sees sunrise two hours before the west, so solar charging moves across the country during the day.')
    + section('Energy flow', 'live', flow([
      { label: 'Solar', value: `${gen.toFixed(1)} MW`, color: '#F3C25A', off: gen < 0.5 },
      { label: 'Batteries', value: `${Math.round(avg(i => i.battery))}%`, color: '#F3C25A' },
      { label: 'Priority loads', value: `${dem.toFixed(1)} MW`, color: '#7BDC8A' }]), gen < dem ? 'Batteries are discharging: demand is higher than generation.' : 'Batteries are charging: generation is higher than demand.')
    + section('Generation vs demand', 'hist', lineChart([
      { name: 'Generation (MW)', data: engine.hist.map(h => h.gen), color: '#F3C25A', fill: true },
      { name: 'Demand (MW)', data: engine.hist.map(h => h.dem), color: '#6AA6FF' }], { xl: ['earlier', 'now'] }));
  if (sub === 'islands') return section('Where every island sits', 'live', batteryScale(ui.pick.sunbank), 'Each dot is an island\'s battery (the highlighted one is picked in Try it). Falling into the amber or red band changes what that island is allowed to run.')
    + section('Battery per island', 'live', tanks(engine.islands.map(i => ({ id: i.id, label: i.name, pct: i.battery, color: modeCol(i.mode), alert: i.mode === 'critical', note: i.fault ? 'fault' : i.mode })), 'pick'))
    + section('Generation and demand by island', 'live', `<div class="list-stack">${engine.islands.map(i => `<div class="row-item"><span>${i.name}</span><span class="mono" style="font-size:11px">☀ ${i.gen.toFixed(1)} · ⚡ ${(i.demand + (i.dehumsOn ? 0.7 : 0)).toFixed(1)} MW</span></div>`).join('')}</div>`);
  if (sub === 'try') {
    const p = ui.pick.sunbank, I = isl(p);
    return section('1 · Pick an island', 'try', islandPicker('pick', p))
      + section(`2 · Change ${I.name}'s power`, 'try', `
        <label class="slider-l"><span>Battery <b>${Math.round(I.battery)}%</b> · ${I.mode.toUpperCase()} mode</span>
          <input type="range" min="5" max="100" value="${Math.round(I.battery)}" data-act="battery" data-arg="${p}"></label>
        <div class="btn-row"><button class="act-btn danger" data-act="fault" data-arg="${p}">${I.fault ? '☀ Repair the inverter' : '⚡ Inverter fault (solar lost)'}</button></div>`,
        'Drag below 35% for saver mode or below 18% for critical, and watch the switchboard, the map column and the Network and Water tabs react.')
      + section(`${I.name} switchboard`, 'live', `<div class="switchboard">${loadsFor(I).map(([n, s, on]) => `<div class="sw ${on ? 'on' : 'off'}"><span class="sw-led"></span><span>${n}</span><b>${s}</b></div>`).join('')}</div>`)
      + section('Season', 'try', `<div class="btn-row"><button class="act-btn ${engine.time.season === 'dry' ? 'hub' : ''}" data-act="season" data-arg="dry">☀ Dry season</button><button class="act-btn ${engine.time.season === 'monsoon' ? 'hub' : ''}" data-act="season" data-arg="monsoon">🌧 Monsoon</button></div>`, 'Monsoon cloud cuts solar output to about half.')
      + section('Guided demos', 'try', demoButtons([['blackout', 'Blackout on Velo'], ['layer5', 'Alerts first on low power']]));
  }
  return section('The rules', 'how', `<ol class="howto"><li>Solar output follows each island\'s local sun, cut by monsoon cloud and storms overhead.</li><li>Battery above 35% = normal. 18–35% = saver: dehumidifiers and street lights are shed. Below 18% = critical: desalination stops too.</li><li>Hospitals and radio hubs are never shed.</li></ol>`)
    + section('How it connects', 'how', connects([['tideline', 'Tells', 'Saver and critical modes limit what each island may send'], ['aqua', 'Tells', 'Critical mode stops desalination'], ['brine', 'Tells', 'Saver mode switches off salt dehumidifiers']], NAMES))
    + section('Real use cases', 'how', useCases([['A cloudy week', 'Batteries drain; street lights go off first, the hospital never does.'], ['Inverter failure on Velo', 'The OS sheds loads and books water and a repair crew by ferry.']]));
}

// ---------------------------------------------------------------- Water (Aqua)
function aqua(ui, sub) {
  const plants = engine.islands.filter(i => i.desalOn).length, short = engine.islands.filter(i => i.water < 30);
  const dry = i => { const h = engine.tapsDryHours(i); return h === null ? '' : `dry in ${Math.round(h)}h`; };
  if (sub === 'live') return figs([
    ['National reserve', Math.round(avg(i => i.water)), '%'], ['Desalination running', `${plants}/8`, '', plants < 8],
    ['Islands short of water', short.length, '', short.length > 0], ['Tankers at sea', engine.ferries.filter(f => f.water).length]
  ]) + section('From sea to tap', 'live', flow([
      { label: 'Ocean', value: 'unlimited', color: '#6AA6FF' },
      { label: 'Desalination', value: `${plants}/8 on`, color: '#F3C25A', off: plants < 8 },
      { label: 'Reservoirs', value: `${Math.round(avg(i => i.water))}%`, color: '#6AA6FF', off: short.length > 0 },
      { label: 'Homes', value: short.length ? `${short.length} short` : 'supplied', color: '#7BDC8A', off: short.length > 0 }]),
      'Desalination needs electricity from Energy. A red box means part of the chain is stopped somewhere.')
    + section('Reservoirs', 'live', tanks(engine.islands.map(i => ({ id: i.id, label: i.name, pct: i.water, color: i.water < 30 ? '#FF6A48' : '#6AA6FF', alert: i.water < 30, note: i.desalOn ? 'desal on' : dry(i) })), 'pick'), 'A countdown appears when an island\'s plant is paused.')
    + section('Water on the map', 'live', mapSVG({ lanes: true, ferries: true, click: 'fly', fill: i => i.water < 30 ? '#7f2a1c' : '#1e4f7a', ring: i => ({ pct: i.water, color: i.water < 30 ? '#FF6A48' : '#6AA6FF' }), label: i => `${Math.round(i.water)}%` }) + legend([['#6AA6FF', 'Ring = reservoir'], ['#6AA6FF', 'Blue ferry = tanker']]));
  if (sub === 'islands') return section('Every island\'s water', 'live', `<div class="list-stack">${engine.islands.map(i => `
      <div class="row-item"><span>${i.name}<br><span style="color:var(--mute);font-size:10.5px">Plant ${i.desalOn ? 'running' : 'PAUSED'} · power ${i.mode}</span></span>
      <span class="badge ${i.water < 30 ? 'alert' : i.desalOn ? 'ok' : 'warn'}">${Math.round(i.water)}% ${dry(i)}</span></div>`).join('')}</div>`);
  if (sub === 'try') {
    const p = ui.pick.aqua, I = isl(p);
    const ferry = engine.ferries.find(f => f.a === p || f.b === p);
    return section('1 · Pick an island', 'try', islandPicker('pick', p, `${I.name}: reservoir ${Math.round(I.water)}%, plant ${I.desalOn ? 'running' : 'paused'}${engine.tapsDryHours(I) !== null ? `, taps dry in ${Math.round(engine.tapsDryHours(I))} h` : ''}.`))
      + section('2 · Cause a shortage', 'try', `<div class="btn-row"><button class="act-btn danger" data-act="fault" data-arg="${p}">${I.fault ? '☀ Repair power' : '⚡ Power fault on ' + I.name}</button>
          <button class="act-btn" data-act="battery-set" data-arg="${p}" data-v="12">Drop battery to 12%</button></div>`, 'Critical power stops the plant; the reservoir then falls and the countdown starts.')
      + section('3 · Respond', 'try', `<div class="btn-row"><button class="act-btn hub" data-act="tanker" data-arg="${p}">💧 Send a water tanker to ${I.name}</button></div>`,
        ferry ? `Ferry ${ferry.name} serves ${I.name}; it will carry the tanker (+38% on arrival). Watch the blue ferry on the map.` : `No ferry route serves ${I.name} directly.`)
      + section('Guided demo', 'try', demoButtons([['blackout', 'Blackout on Velo']]));
  }
  return section('The rules', 'how', `<ol class="howto"><li>Each island\'s plant fills its reservoir while the island has power.</li><li>In critical power mode the plant stops and the reservoir drains about 8% per hour.</li><li>Aqua shows how long until taps run dry and can book a tanker on the ferry serving that island.</li></ol>`)
    + section('How it connects', 'how', connects([['sunbank', 'Listens to', 'Critical power pauses desalination'], ['sentinel', 'Uses', 'Tankers only sail on safe sea lanes'], ['tideline', 'Shares', 'The same ferries also carry data']], NAMES))
    + section('Real use cases', 'how', useCases([['Velo blackout', 'Plant stops, 14 hours of water left, a tanker and repair crew arrive by ferry.'], ['Dry season', 'All plants run at full power from the strong sun.']]));
}

// ---------------------------------------------------------------- Money (Brine)
function brine(ui, sub) {
  const tonnes = engine.islands.reduce((s, i) => s + (i.hasSalt ? i.saltTonnes : 0), 0);
  if (sub === 'reserve') return figs([
    ['Salt in reserve', Math.round(tonnes), 't'], ['Money in circulation', (engine.circulation / 1e6).toFixed(2), 'M SALT'],
    ['Backing', engine.brine.backing, '%', engine.brine.backing < 100], ['Signed offline', engine.brine.offlineSigned]
  ]) + section('Reserve backing', 'live', `<div class="gauge-wrap">${gauge(engine.brine.backing, '1 tonne backs 1,000 SALT', engine.brine.backing >= 100 ? '#7BDC8A' : '#F3C25A')}</div>`, 'Below 100% the currency is not fully backed by physical salt.')
    + section('The three salt vaults', 'live', saltVaults(), 'Salt dissolves in monsoon humidity. Sealing a vault with dehumidifiers protects it but uses power (and is shed in saver mode).');
  if (sub === 'payments') {
    const p = engine.brine.pending, r = engine.brine.recent;
    return section('How a payment travels', 'live', flow([
      { label: 'Signed', value: `${engine.brine.offlineSigned}`, color: '#F2EFE6' },
      { label: 'Waiting', value: `${p.filter(t => t.waiting).length}`, color: '#F3C25A', off: p.some(t => t.waiting) },
      { label: 'On the way', value: `${p.filter(t => !t.waiting).length}`, color: '#45D6C4' },
      { label: 'Settled', value: `${engine.brine.settled}`, color: '#7BDC8A' }]), 'Signed on the island → waits if there is no route → travels the network → settles at the Calder ledger.')
      + section('Payments in progress', 'live', p.length ? `<div class="list-stack">${p.map(t => `<div class="tx-row"><b>${t.amount} SALT</b> ${t.island} → ${t.merchant}<span class="badge ${t.waiting ? 'warn' : ''}">${t.waiting ? 'WAITING FOR ROUTE' : 'ON THE WAY'}</span><code>sig ${t.sig.slice(0, 26)}…</code></div>`).join('')}</div>` : '<p class="psec-note">None right now. Make one in Try it.</p>')
      + section('Recently settled', 'hist', r.length ? `<div class="list-stack">${r.map(t => `<div class="tx-row"><b>${t.amount} SALT</b> ${t.island} → ${t.merchant}<span class="badge ok">SETTLED ${t.settledAt}</span></div>`).join('')}</div>` : '<p class="psec-note">No settlements yet this session.</p>')
      + (engine.brine.conflictPair ? section('Double-spend comparison', 'hist', `<div class="tx-pair">${engine.brine.conflictPair.map(tx => `<div class="tx-card" style="border-color:${tx.status === 'conflict' ? 'var(--alert)' : tx.status === 'settled' ? 'var(--ok)' : 'var(--edge)'}"><b>${tx.merchant}</b><div>${tx.amount} SALT · nonce #${tx.nonce} · ${tx.island}</div><code>sig ${tx.sig ? tx.sig.slice(0, 22) + '…' : '—'}</code><span class="badge ${tx.status === 'conflict' ? 'alert' : tx.status === 'settled' ? 'ok' : 'warn'}">${tx.status.toUpperCase()}</span></div>`).join('')}</div>`, 'Same wallet, same nonce, two islands: the ledger keeps the first and flags the second.') : '');
  }
  if (sub === 'try') {
    const p = ui.pick.brine, I = isl(p);
    return section('1 · Where are you paying?', 'try', islandPicker('pick', p, `${I.name} is ${I.linked ? 'connected: the payment settles in seconds.' : 'cut off: the payment is signed now and settles when a route opens.'}`))
      + section('2 · Pay a local shop', 'try', `<div class="field-row">
          <label class="field">Amount<select data-field="payAmount">${[10, 25, 45].map(a => `<option value="${a}" ${ui.payAmount === a ? 'selected' : ''}>${a} SALT</option>`).join('')}</select></label>
          <label class="field">&nbsp;<button class="act-btn hub" data-act="pay" data-arg="${p}" style="min-height:36px">🧂 Pay ${I.name} Market</button></label></div>
        <div class="btn-row"><button class="act-btn" data-isl-act="cut" data-isl="${p}">✂ Cut ${I.name} off first</button><button class="act-btn" data-isl-act="restore" data-isl="${p}">↺ Reconnect</button></div>`,
        'Every payment is signed with a real ECDSA P-256 key in your browser. Watch it in the Payments tab.')
      + section('Guided demo', 'try', demoButtons([['doublespend', 'Double-spend attempt']]));
  }
  return section('The rules', 'how', `<ol class="howto"><li>1 tonne of reserve salt backs 1,000 SALT.</li><li>A wallet may spend up to 50 SALT with no connection; each payment carries the wallet\'s next nonce.</li><li>The Calder ledger settles payments as they arrive. A repeated nonce is a double-spend: the first wins, the wallet is frozen, the merchant is paid from a guarantee fund.</li><li>Salt is harvested in the dry season and dissolves above 72% humidity.</li></ol>`)
    + section('How it connects', 'how', connects([['tideline', 'Travels on', 'Payments ride the network to Calder'], ['sunbank', 'Depends on', 'Dehumidifiers need power and are shed in saver mode'], ['sentinel', 'Affected by', 'Storms raise humidity around the vaults']], NAMES))
    + section('Real use cases', 'how', useCases([['Fish market during a storm', 'Neris is cut off; stalls keep taking payments that settle two days later.'], ['Cloned phone', 'The same 45 SALT is spent on two islands; caught at settlement.']]));
}

// ---------------------------------------------------------------- Identity (Harbor Pass)
function pass(ui, sub) {
  const p = engine.pass;
  if (sub === 'pass') return section('Lina Marrow\'s Harbor Pass', 'live', `
    <div class="pass-wrap"><div class="pass-card ${ui.passFlipped ? 'flipped' : ''}">
      <div class="pass-face"><div class="scan-line ${performance.now() < ui.scan.until ? ui.scan.cls : ''}"></div>
        <div style="display:flex;justify-content:space-between;align-items:center"><strong style="font-family:'Bricolage Grotesque',sans-serif;font-size:14px">REPUBLIC OF VESPERA • PASS</strong>
        <span class="badge ${p.verified === true ? 'ok' : p.verified === false ? 'alert' : ''}">${p.verified === true ? 'VERIFIED' : p.verified === false ? 'REJECTED' : 'READY'}</span></div>
        <div class="list-stack" style="margin:6px 0">${p.claims.map((c, i) => `<div class="claim-row"><span>${c.label}</span><span>${c.hidden ? '••••••••' : c.key === 'licence' && p.forged ? '<b style="color:var(--alert)">FORGED-9999</b>' : c.value}</span></div>`).join('')}</div>
        <div class="mono" style="font-size:10px;color:var(--mute)">Ministry key ${p.keyFp}</div></div>
      <div class="pass-face pass-back"><strong style="font-size:12.5px">Signature on every claim (ECDSA P-256)</strong>
        <div class="mono" style="font-size:10.5px;color:var(--mute);line-height:1.6">${p.claims.map(c => `${c.key}: ${c.key === 'licence' && p.forged ? '<span style="color:var(--alert)">MISMATCH</span>' : p.sigHex[c.key] ? p.sigHex[c.key].slice(0, 22) + '…' : 'signing…'}`).join('<br>')}</div>
        <div style="font-size:11px;color:var(--ok)">Checked locally with WebCrypto</div></div>
    </div></div>
    <div class="btn-row"><button class="act-btn" data-act="flip">↻ Flip card</button><button class="act-btn hub" data-jump-sub="verify">Verify it →</button></div>`)
    + section('Choose what to show', 'try', `<div class="switch-list">${p.claims.map((c, i) => `<button class="toggle ${c.hidden ? '' : 'on'}" data-hide="${i}"><span class="tg"></span>${c.label}<em>${c.hidden ? 'hidden' : 'shown'}</em></button>`).join('')}</div>`,
      'Each claim is signed separately, so Lina can hide her birth year or wallet and the rest still verifies (selective disclosure).');
  if (sub === 'verify') {
    const where = isl(p.checkIsland);
    return section('Where is the check happening?', 'try', islandPicker('pick', p.checkIsland, `${where.name} is ${where.linked ? 'online' : 'OFFLINE'} — the check works the same either way.`))
      + section('How verification works', 'live', flow([
        { label: 'Ministry key', value: 'cached', color: '#7BDC8A' },
        { label: `${where.name} hub`, value: where.linked ? 'online' : 'offline', color: '#45D6C4', off: !where.linked },
        { label: 'Officer device', value: 'checks sig', color: '#F3C25A' },
        { label: 'Result', value: p.verified === null ? '—' : p.verified ? 'VALID' : 'FORGED', color: p.verified === false ? '#FF6A48' : '#7BDC8A', off: p.verified === false }]), 'The hub already holds the ministry\'s public key, so no network call is made. Even an offline (red) hub can verify.')
      + section('Check the pass', 'try', `<div class="btn-row"><button class="act-btn hub" data-act="verify">✓ Verify offline</button><button class="act-btn danger" data-act="forge">${p.forged ? '↺ Restore the real licence' : '✎ Forge the licence'}</button></div>
        ${p.verified !== null ? `<div class="result-big ${p.verified ? 'ok' : 'bad'}">${p.verified ? '✓ VALID' : '✕ REJECTED'}<span>${p.verified ? `${p.claims.filter(c => !c.hidden).length} claims checked in ${p.verifyMs} ms with no network` : 'The licence was changed after the ministry signed it'}</span></div>` : ''}`)
      + section('Check history', 'hist', p.history.length ? `<div class="list-stack">${p.history.map(h => `<div class="row-item"><span>${h.time} · ${h.island} ${h.offline ? '(offline)' : ''}<br><span style="color:var(--mute);font-size:10.5px">${h.shown} claims shown${h.forged ? ' · forged licence' : ''}</span></span><span class="badge ${h.ok ? 'ok' : 'alert'}">${h.ok ? 'VALID' : 'REJECTED'} ${h.ms} ms</span></div>`).join('')}</div>` : '<p class="psec-note">No checks yet.</p>')
      + section('Guided demo', 'try', demoButtons([['offlineid', 'Offline ID check'], ['medevac', 'Medical evacuation']]));
  }
  return section('The rules', 'how', `<ol class="howto"><li>The Ministry signs each claim on the pass with its private key.</li><li>Every island hub stores the Ministry\'s public key, so any official can verify without a connection.</li><li>Changing one character of a claim breaks its signature.</li><li>Citizens can hide claims they do not need to share.</li></ol>`)
    + section('How it connects', 'how', connects([['brine', 'Links to', 'Every Brine wallet belongs to a pass'], ['sentinel', 'Used by', 'Harbour officers check crews before they sail'], ['hubs', 'Cached on', 'Every island hub holds the verification key']], NAMES))
    + section('Real use cases', 'how', useCases([['Patient transfer', 'Velo dock checks patient and escort offline before the medical ferry leaves.'], ['Fishing licence', 'A forged licence is rejected on the spot at a cut-off harbour.']]));
}

// ---------------------------------------------------------------- Islands (Hubs)
function hubs(ui, sub) {
  const I = isl(ui.hubSel), tr = engine.trace;
  if (sub === 'status') return figs([
    ['Islands on their own hub', engine.islands.filter(i => !i.linked).length, '', engine.islands.some(i => !i.linked)],
    ['Links disrupted', engine.links.filter(l => l.state === 'disrupted').length, '/12', engine.links.some(l => !l.up)],
    ['Links degraded', engine.links.filter(l => l.state === 'degraded').length], ['Deliveries completed', engine.tracesDelivered]
  ]) + section('1 · Choose an island', 'try', islandPicker('hubsel', ui.hubSel) + mapSVG({ links: true, click: 'hubsel', select: ui.hubSel, label: i => i.linked ? '' : 'own hub' }))
    + ui.hubBanner(I) + section(`2 · Test ${I.name}`, 'try', ui.islandActionsHTML(I), 'Put a storm over it or cut it off, then look at the list below: local services keep running.')
    + ui.facilityListHTML(I);
  if (sub === 'send') {
    const opt = cur => engine.islands.map(i => `<option value="${i.id}" ${i.id === cur ? 'selected' : ''}>${i.name}</option>`).join('');
    let mover = null;
    if (tr && tr.status === 'in-transit' && tr.path[tr.hop + 1]) {
      const a = isl(tr.path[tr.hop]), b = isl(tr.path[tr.hop + 1]);
      mover = { x: a.x + (b.x - a.x) * tr.t, y: a.y + (b.y - a.y) * tr.t };
    } else if (tr) mover = { x: isl(tr.at).x, y: isl(tr.at).y };
    const status = !tr ? '' : tr.status === 'delivered' ? '<span class="badge ok">DELIVERED</span>' : tr.status === 'waiting' ? '<span class="badge warn">WAITING — NO PATH</span>' : '<span class="badge" style="color:var(--hub);border-color:var(--hub)">IN TRANSIT</span>';
    return section('1 · What, from where, to where', 'try', `
        <div class="field-row"><label class="field">From hub<select data-field="sendFrom">${opt(ui.sendFrom)}</select></label><label class="field">To hub<select data-field="sendTo">${opt(ui.sendTo)}</select></label></div>
        <div class="field-row" style="margin-top:7px"><label class="field">What<select data-field="sendKind"><option value="message" ${ui.sendKind === 'message' ? 'selected' : ''}>Emergency message (radio)</option><option value="supplies" ${ui.sendKind === 'supplies' ? 'selected' : ''}>Medical supplies (by sea)</option></select></label>
        <label class="field">&nbsp;<button class="act-btn hub" data-act="send" style="min-height:36px">Send ➜</button></label></div>`,
        'Tip: first put a storm over an island in between (Island status tab), then send across it.')
      + section('2 · Watch the route', 'live', mapSVG({ links: !(tr && tr.sea), lanes: !!(tr && tr.sea), ferries: false, path: tr ? tr.path.slice(tr.hop) : null, blocked: tr ? tr.blocked : null, mover })
        + legend([['#FFD166', 'Chosen route'], ['#FF6A48', 'Blocked normal route'], ['#F3C25A', 'Dashed ring = island on own hub']]))
      + (tr ? section(`${tr.what}: ${isl(tr.from).name} → ${isl(tr.to).name} ${status}`, 'live', `
        ${tr.blocked.length ? `<div class="fig-label" style="margin:2px 0 3px">Normal route (blocked)</div>${ui.routeLine(tr.normal, { blocked: true })}` : ''}
        <div class="fig-label" style="margin:8px 0 3px">${tr.blocked.length ? 'Alternative route chosen' : 'Route'}</div>${ui.routeLine(tr.path, { hop: tr.hop, done: tr.status === 'delivered' })}
        <div class="why-box" style="margin-top:8px"><b>Why this route:</b> ${tr.why}</div>
        <div class="tl" style="margin-top:8px">${tr.events.slice(-7).map(ev => `<div class="tl-row"><time>${ev.time}</time><span class="tl-dot ${ev.kind}"></span><span>${ev.text}</span></div>`).join('')}</div>`) : '')
      + section('Guided demos', 'try', demoButtons([['layer2', 'Reroute around a storm'], ['independence', 'Island independence']]));
  }
  if (sub === 'timeline') return section('Disruption and recovery timeline', 'hist', `<div class="tl">${engine.timeline.length ? engine.timeline.map(ev => `<div class="tl-row"><time>${ev.time}</time><span class="tl-dot ${ev.kind}"></span><span>${ev.text}</span></div>`).join('') : '<p class="psec-note">Nothing yet. Put a storm over an island or cut one off to start.</p>'}</div>`, 'Red: something failed. Green: something recovered. Orange: a route was chosen.');
  return section('How it works', 'how', `<ol class="howto"><li>Every island has its own operations hub, power, water, clinic and market.</li><li>When all its links fail, the hub switches to independent mode: local services carry on; national services queue.</li><li>Messages between hubs take the shortest route over working radio links (Dijkstra). Medical supplies take the shortest route over open sea lanes.</li><li>If a link fails mid-route, the message is rerouted from where it is; if no route exists, it waits.</li></ol>`)
    + section('How it connects', 'how', connects([['tideline', 'Built on', 'The radio links and queues'], ['sentinel', 'Uses', 'Storms and sea-lane risk'], ['layers', 'Proves', 'Resilience layers 1 and 2']], NAMES))
    + section('Real use cases', 'how', useCases([['Kestrel in a storm', 'Its clinic keeps working; Velo\'s message to Saltmere goes round via Neris and Calder.'], ['Medicine for Saltmere', 'Supplies take open sea lanes when the direct lane is closed.']]));
}

// ---------------------------------------------------------------- Safety (Sentinel)
function sentinel(ui, sub) {
  if (sub === 'weather') {
    const near = st => engine.islands.reduce((m, i) => Math.hypot(i.x - st.x, i.y - st.y) < Math.hypot(m.x - st.x, m.y - st.y) ? i : m);
    return figs([
      ['Sea lanes closed', engine.lanes.filter(l => l.risk === 'closed').length, `/${engine.lanes.length}`, engine.lanes.some(l => l.risk === 'closed')],
      ['Ferries held', engine.ferries.filter(f => f.held).length, '', engine.ferries.some(f => f.held)],
      ['Active storms', engine.storms.length, '', engine.storms.length > 0], ['Season', engine.time.season === 'monsoon' ? 'Monsoon' : 'Dry']
    ]) + section('Storms and sea lanes', 'live', mapSVG({ lanes: true, ferries: true, click: 'fly' }) + legend([['rgba(242,239,230,.6)', 'Open lane'], ['#F3C25A', 'Caution'], ['#FF6A48', 'Closed / held'], ['rgba(148,163,184,.6)', 'Storm']]),
      'Dotted lines are ferry lanes coloured by risk. Grey circles are storms; ferries on a closed lane wait in harbour.')
      + section('Active storms', 'live', engine.storms.length ? `<div class="list-stack">${engine.storms.map(st => `<div class="row-item"><span>${st.cyclone ? '🌀 Cyclone' : '⛈ Storm'} near ${near(st).name}</span><span class="badge warn">radius ${Math.round(st.r)} · ${st.vx || st.vy ? 'moving' : 'stationary'}</span></div>`).join('')}</div>` : '<p class="psec-note">Clear skies.</p>')
      + section('Make weather', 'try', `<div class="btn-row"><button class="act-btn ${ui.stage.paintStormMode ? 'danger' : ''}" data-act="paint">⛈ ${ui.stage.paintStormMode ? 'Painting: click the ocean' : 'Paint a storm'}</button><button class="act-btn" data-act="clear">☀ Clear skies</button></div>
        <div class="btn-row"><button class="act-btn ${engine.time.season === 'dry' ? 'hub' : ''}" data-act="season" data-arg="dry">☀ Dry season</button><button class="act-btn ${engine.time.season === 'monsoon' ? 'hub' : ''}" data-act="season" data-arg="monsoon">🌧 Monsoon (brings a cyclone)</button></div>`)
      + section('Sea-lane risk', 'live', `<div class="list-stack">${engine.lanes.map(l => `<div class="row-item"><span>${isl(l.a).name} – ${isl(l.b).name}</span><span class="badge ${l.risk === 'closed' ? 'alert' : l.risk === 'caution' ? 'warn' : 'ok'}">${l.risk.toUpperCase()}</span></div>`).join('')}</div>`);
  }
  if (sub === 'rescue') {
    const b = engine.boats[0];
    const state = b.lost ? 'CONTACT LOST' : b.rescueActive ? 'RESCUE UNDER WAY' : 'TRACKED';
    return section('Warning escalation ladder', 'live', stepper(engine.sentinel.ladder), 'If the first channel cannot reach people, Sentinel tries the next. Each step needs less infrastructure than the one before.')
      + section('Fishing boat Marlin', 'live', `<div class="boat-card ${b.lost ? 'lost' : ''}"><span class="boat-ic">⛵</span><div><b>Marlin · 4 crew · home port ${isl(b.home).name}</b><span>${state}</span></div></div>`)
      + section('Try it', 'try', `<div class="btn-row"><button class="act-btn" data-act="floatplan">📝 File a float plan for Marlin</button></div>`, 'A float plan tells Sentinel where a boat is going and when it should be back.')
      + section('Guided demo', 'try', demoButtons([['overdue', 'Boat overdue'], ['cyclone', 'Monsoon landfall']]));
  }
  if (sub === 'shelters') return section('Shelter readiness', 'live', `<div class="list-stack">${engine.islands.map(i => `<div class="meter-row"><span>${i.name}</span><div class="meter-track"><div class="meter-fill" style="width:${i.shelter}%;background:${i.shelter < 80 ? 'var(--sun)' : 'var(--ok)'}"></div></div><span class="meter-val">${i.shelter}%</span></div>`).join('')}</div>`,
    'Share of each island\'s storm shelters stocked and staffed. Shelters run on the island hub, so they work in independent mode.');
  return section('The rules', 'how', `<ol class="howto"><li>Storms close sea lanes that pass close to them; ferries wait in harbour until the lane reopens.</li><li>Boats file float plans; an overdue boat starts the escalation ladder.</li><li>Warnings fall back from app push to SMS to HF radio to a rescue launch.</li></ol>`)
    + section('How it connects', 'how', connects([['tideline', 'Tells', 'Storms cut radio links'], ['aqua', 'Tells', 'Which lanes tankers may use'], ['hubs', 'Tells', 'Which islands are cut off']], NAMES))
    + section('Real use cases', 'how', useCases([['Cyclone season', 'Ferries are held, warnings go out by radio when the network is down.'], ['A missing boat', 'App and SMS fail in a squall; HF radio and a rescue launch bring the crew home.']]));
}

const RENDER = { story, nation, layers, tideline, sunbank, aqua, brine, pass, hubs, sentinel };
export function renderModule(ui, mod, sub) { return RENDER[mod](ui, sub); }

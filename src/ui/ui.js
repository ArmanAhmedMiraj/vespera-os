// UI controller: dock, scenario rail, inspector panels for the seven modules, island
// inspector, system map, toasts and keyboard shortcuts. Reads the engine; changes it
// only through engine.act() and the scenario steps.
import { engine, FACILITY_TYPES } from '../engine/engine.js';
import { MODULES } from '../engine/modules.js';
import { SCENARIOS } from '../scenarios.js';
import { morph } from './morph.js';
import { renderModule, SUBTABS, INTRO } from './panels.js';
import { updateTopBar } from './topbar.js';

export class VesperaUI {
  constructor(stage3D) {
    this.stage = stage3D;
    this.scan = { cls: '', until: 0 };
    this.selectedFacility = null;   // building opened in the facility inspector
    this.sub = {};                  // open sub-tab per module
    this.pick = { tideline: 'saltmere', sunbank: 'velo', aqua: 'velo', brine: 'neris' }; // island chosen in each "Try it"
    this.logFilter = 'all';
    this.payAmount = 25;
    this.wide = false;
    this.hubSel = 'kestrel';        // island shown in the Hubs module
    this.sendFrom = 'velo';
    this.sendTo = 'saltmere';
    this.sendKind = 'message';
    this.activeMod = 'story';
    this.selectedIsland = null;
    this.explainMode = false;
    this.activeScenario = null;
    this.scStep = 0;
    this.scPaused = false;
    this.scTimer = null;
    this.passFlipped = false;

    this.buildDock();
    this.buildScenarioRail();
    this.bindControls();
    engine.on(evt => this.onBusEvent(evt));
    this.bindInspector();
    this.renderInspector();
    this.renderLegend();
  }

  buildDock() {
    const dock = document.getElementById('dock');
    MODULES.forEach((m, idx) => {
      const btn = document.createElement('button');
      btn.className = 'dock-btn' + (m.id === this.activeMod ? ' active' : '');
      btn.dataset.mod = m.id;
      btn.style.setProperty('--mod-color', m.color);
      btn.title = `${m.name} (${idx + 1})`;
      btn.innerHTML = `${m.icon}<span>${m.name.split(' ')[0]}</span>`;
      btn.onclick = () => this.openModule(m.id);
      dock.appendChild(btn);
    });
  }

  buildScenarioRail() {
    const rail = document.getElementById('scenario-rail');
    SCENARIOS.filter(sc => !sc.hidden).forEach(sc => {
      const card = document.createElement('button');
      card.className = 'sc-card';
      card.dataset.sc = sc.id;
      card.style.setProperty('--sc-c', sc.color);
      card.innerHTML = `<div class="sc-name">${sc.name}</div><div class="sc-desc">${sc.desc}</div>`;
      card.onclick = () => this.startScenario(sc.id);
      rail.appendChild(card);
    });
  }

  bindControls() {
    // 4-Theme Live Switcher
    // Two themes: Abyssal (dark) and Alabaster (light), switched by one toggle
    const setTheme = t => {
      document.documentElement.setAttribute('data-theme', t);
      this.stage.applyTheme(t);
      try { localStorage.setItem('vespera-theme', t); } catch (e) { /* storage unavailable */ }
    };
    let saved = 'abyssal';
    try { saved = localStorage.getItem('vespera-theme') || 'abyssal'; } catch (e) { /* storage unavailable */ }
    setTheme(saved === 'alabaster' ? 'alabaster' : 'abyssal');
    document.getElementById('theme-toggle').onclick = () =>
      setTheme(document.documentElement.getAttribute('data-theme') === 'alabaster' ? 'abyssal' : 'alabaster');

    // Season & Speed
    document.querySelectorAll('[data-season]').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('[data-season]').forEach(b => b.classList.toggle('active', b === btn));
        engine.act('season.set', btn.dataset.season);
      };
    });
    document.querySelectorAll('[data-speed]').forEach(btn => {
      btn.onclick = () => {
        document.querySelectorAll('[data-speed]').forEach(b => b.classList.toggle('active', b === btn));
        engine.act('speed.set', Number(btn.dataset.speed));
      };
    });

    // Layer Chips
    document.querySelectorAll('[data-layer]').forEach(btn => {
      btn.onclick = () => {
        const k = btn.dataset.layer;
        this.stage.layers[k] = !this.stage.layers[k];
        btn.classList.toggle('active', this.stage.layers[k]);
      };
    });

    // Camera Presets & Map Tools
    document.getElementById('cam-national').onclick = () => this.stage.flyTo(0, 10, 640, 0.08, 0.92);
    document.getElementById('cam-capital').onclick = () => this.stage.flyToIsland('calder');
    document.getElementById('cam-harbour').onclick = () => this.stage.flyTo(-275, 120, 210, -0.35, 0.98);
    document.getElementById('btn-reset-cam').onclick = () => this.stage.flyTo(0, 10, 640, 0.08, 0.92);

    const paintBtn = document.getElementById('btn-paint-storm');
    paintBtn.onclick = () => {
      this.stage.paintStormMode = !this.stage.paintStormMode;
      paintBtn.classList.toggle('active', this.stage.paintStormMode);
    };
    document.getElementById('btn-clear-skies').onclick = () => engine.act('storm.clear');

    const btn2d = document.getElementById('btn-toggle-2d');
    btn2d.onclick = () => {
      this.stage.set2DMode(!this.stage.use2D);
      btn2d.textContent = this.stage.use2D ? '3D Map' : '2D Map';
    };

    // Explain & System Map
    const expBtn = document.getElementById('btn-explain');
    expBtn.onclick = () => {
      this.explainMode = !this.explainMode;
      expBtn.classList.toggle('active', this.explainMode);
    };
    document.getElementById('btn-sysmap').onclick = () => this.toggleSystemMap(true);
    document.getElementById('btn-close-sysmap').onclick = () => this.toggleSystemMap(false);

    // Scenario Caption Controls
    document.getElementById('cap-pause').onclick = () => {
      this.scPaused = !this.scPaused;
      document.getElementById('cap-pause').textContent = this.scPaused ? 'Resume' : 'Pause';
      if (this.guide) { if (this.scPaused) this.guide.hush(); else this.guide.narrate(this.activeScenario, this.activeScenario.steps[this.scStep], this.scStep); }
    };
    document.getElementById('cap-next').onclick = () => this.advanceScenario();
    document.getElementById('cap-end').onclick = () => this.endScenario();

    // Keyboard shortcuts
    window.addEventListener('keydown', e => {
      const n = Number(e.key);
      if (e.key.length === 1 && n >= 1 && n <= Math.min(9, MODULES.length) && !e.target.closest('input, select, textarea')) this.openModule(MODULES[n - 1].id);
      else if (e.key === 'Escape') {
        if (document.getElementById('sysmap-overlay').classList.contains('open')) this.toggleSystemMap(false);
        else if (this.activeScenario) this.endScenario();
        else if (this.selectedFacility) { this.selectedFacility = null; this.renderInspector(); }
        else if (this.selectedIsland) { this.selectedIsland = null; this.renderInspector(); }
      } else if (e.key === 'e' || e.key === 'E') expBtn.click();
      else if (e.key === 'm' || e.key === 'M') this.toggleSystemMap();
    });
  }

  // Each module is a "lens" on the same 3D map: opening it switches on the map layers that
  // belong to it (you can still toggle layers with the chips).
  applyLens(id) {
    const L = { radio: 1, power: 1, water: 1, sea: 1, weather: 1 };
    const lens = {
      tideline: { power: 0, water: 0 }, sunbank: { radio: 0, water: 0, sea: 0 }, aqua: { radio: 0, power: 0 },
      brine: { power: 0, water: 0 }, pass: { power: 0, water: 0, sea: 0 }, hubs: { power: 0, water: 0 }, sentinel: { radio: 0, power: 0, water: 0 }
    }[id] || {};
    Object.assign(L, lens);
    for (const k in L) {
      this.stage.layers[k] = !!L[k];
      const chip = document.querySelector(`[data-layer="${k}"]`);
      if (chip) chip.classList.toggle('active', !!L[k]);
    }
  }

  openModule(id, sub) {
    if (id !== this.activeMod) this.applyLens(id);
    this.activeMod = id;
    if (sub) this.sub[id] = sub;
    this.selectedIsland = null;
    this.selectedFacility = null;
    document.getElementById('inspector').scrollTop = 0;
    document.querySelectorAll('.dock-btn').forEach(b => b.classList.toggle('active', b.dataset.mod === id));
    this.renderInspector();
    this.renderLegend();
  }

  selectIsland(id) {
    this.selectedFacility = null;
    if (this.activeMod === 'hubs') { this.hubSel = id; this.selectedIsland = null; }
    else this.selectedIsland = id;
    this.renderInspector();
  }

  selectFacility(id) {
    this.selectedFacility = id;
    this.renderInspector();
  }

  // Island whose building labels should show on the map
  focusIsland() {
    if (this.selectedFacility) return engine.facilities.find(f => f.id === this.selectedFacility).islandId;
    if (this.selectedIsland) return this.selectedIsland;
    return this.activeMod === 'hubs' ? this.hubSel : null;
  }

  onBusEvent(evt) {
    // Toast
    const stack = document.getElementById('toast-stack');
    const mod = MODULES.find(m => m.id === evt.source) || MODULES[0];
    const t = document.createElement('div');
    const major = evt.level === 'major';
    t.className = 'toast' + (major ? ' major' : '');
    t.style.setProperty('--toast-c', mod.color);
    if (major) {
      const ic = document.createElement('span'); ic.className = 'ti'; ic.textContent = evt.icon || '●';
      const tx = document.createElement('span'); tx.textContent = evt.text;
      t.append(ic, tx);
    } else t.textContent = evt.text;
    t.onclick = () => { this.stage.flyToIsland(evt.islandId); this.selectIsland(evt.islandId); };
    stack.prepend(t);
    while (stack.children.length > 4) stack.lastChild.remove();
    setTimeout(() => t.remove(), major ? 7000 : 4500);

    // Dock pulse animation
    const pulse = document.getElementById('dock-pulse');
    const fromIdx = MODULES.findIndex(m => m.id === evt.source);
    const toIdx = MODULES.findIndex(m => m.id === evt.target);
    if (fromIdx >= 0 && toIdx >= 0 && fromIdx !== toIdx) {
      pulse.style.transition = 'none';
      pulse.style.top = (28 + fromIdx * 60) + 'px';
      pulse.style.opacity = '1';
      requestAnimationFrame(() => {
        pulse.style.transition = 'top 420ms ease, opacity 420ms ease';
        pulse.style.top = (28 + toIdx * 60) + 'px';
        pulse.style.opacity = '0';
      });
    }
  }

  startScenario(id) {
    this.endScenario();
    this.activeScenario = SCENARIOS.find(s => s.id === id);
    this.scStep = 0; this.scPaused = false;
    document.querySelectorAll('.sc-card').forEach(c => c.classList.toggle('running', c.dataset.sc === id));
    this.runScenarioStep();
    // A step advances after its duration (default 6.5 s) and, if it has an until() condition,
    // only once that condition is true (for example: the ferry has actually arrived).
    this.scTimer = setInterval(() => {
      if (this.scPaused || !this.activeScenario) return;
      const st = this.activeScenario.steps[this.scStep];
      if (typeof st.follow === 'function' && !this.stage.follow) this.stage.follow = st.follow() || null;
      const age = performance.now() - this.stepStart;
      const ready = !st.until || st.until() || age > 40000;
      // While Tide is still reading the step aloud, wait for the sentence to finish
      const talking = this.guide && this.guide.speaking && age < 30000;
      if (age >= (st.dur || 6500) && ready && !talking) this.advanceScenario();
    }, 300);
  }

  runScenarioStep() {
    const sc = this.activeScenario;
    if (!sc) return;
    const st = sc.steps[this.scStep];
    this.stepStart = performance.now();
    this.stage.follow = (typeof st.follow === 'function' ? st.follow() : st.follow) || null;
    st.run();
    this.openModule(st.mod, st.sub);
    if (st.ui) st.ui(this);
    if (st.cam) this.stage.flyTo(st.cam[0], st.cam[1], st.cam[2]);
    if (this.guide) this.guide.narrate(sc, st, this.scStep);
    if (sc.chapter) requestAnimationFrame(() => { const c = document.querySelector('.ch-card.running'); if (c) c.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
    const card = document.getElementById('caption-card');
    card.classList.add('visible');
    document.getElementById('stage').classList.add('story');
    document.getElementById('cap-sc-name').textContent = sc.name;
    document.getElementById('cap-step-count').textContent = `Step ${this.scStep + 1} of ${sc.steps.length}`;
    document.getElementById('cap-title').textContent = st.title;
    document.getElementById('cap-body').textContent = st.body;
    document.getElementById('cap-pips').innerHTML = sc.steps.map((_, i) => `<span class="cap-pip ${i <= this.scStep ? 'done' : ''}"></span>`).join('');
  }

  advanceScenario() {
    if (!this.activeScenario) return;
    if (this.scStep + 1 < this.activeScenario.steps.length) {
      this.scStep++; this.runScenarioStep();
    } else {
      this.endScenario();
    }
  }

  endScenario() {
    clearInterval(this.scTimer);
    if (this.guide && this.activeScenario) this.guide.endNarration();
    this.activeScenario = null;
    this.stage.follow = null;
    document.getElementById('caption-card').classList.remove('visible');
    document.getElementById('stage').classList.remove('story');
    document.querySelectorAll('.sc-card').forEach(c => c.classList.remove('running'));
  }

  renderLegend() {
    const map = {
      nation:   [['#2D6A4F','Sculpted islands (8)'], ['#45D6C4','Active radio arcs'], ['#F3C25A','Solar battery columns'], ['#FF6A48','Alert / critical state']],
      tideline: [['#FF6A48','P0 Emergency alerts'], ['#7BDC8A','P1 Health records'], ['#F2EFE6','P2 Salt payments'], ['#45D6C4','P3 Messages & queues']],
      layers:   [['#F3C25A','Dome = island running on its own hub'], ['#45D6C4','Crates on a ferry = data at sea'], ['#F3F0E8','📦 label = messages waiting'], ['#7BDC8A','✉ pop-up = messages delivered'], ['#FFD166','Gold = chosen route']],
      hubs:     [['#F3C25A','Independence dome = island on its own hub'], ['#45D6C4','Link active'], ['#F3C25A','Link degraded'], ['#FF6A48','Link disrupted'], ['#7BDC8A','Link restored'], ['#FFD166','Chosen route & message'], ['#FF9F43','Medical supply ship']],
      sunbank:  [['#F3C25A','Normal power (>35%)'], ['#F59E0B','Saver mode (18–35%)'], ['#FF6A48','Critical (<18%)'], ['#1D4ED8','Tilted solar farms']],
      aqua:     [['#6AA6FF','Reservoir (>30%)'], ['#FF6A48','Low water (<30%)'], ['#6AA6FF','Blue hull = Water tanker']],
      brine:    [['#EAE4D3','Salt ponds & vault'], ['#F2EFE6','Offline payment packets'], ['#FF6A48','Nonce conflict']],
      pass:     [['#7BDC8A','Verified ECDSA P-256'], ['#FF6A48','Forged signature'], ['#45D6C4','Offline local check']],
      sentinel: [['#F2EFE6','Open sea lane'], ['#F3C25A','Caution lane'], ['#FF6A48','Closed lane / held ferry'], ['#7BDC8A','Rescue launch']]
    };
    const items = map[this.activeMod] || map.nation;
    document.getElementById('visual-legend').innerHTML =
      `<div class="vl-title">Map key · ${MODULES.find(m => m.id === this.activeMod).name}</div><div class="vl-items">` +
      items.map(([c, l]) => `<div class="vl-item"><span class="vl-swatch" style="background:${c}"></span><span>${l}</span></div>`).join('') +
      `</div>`;
  }

  renderInspector() {
    const el = document.getElementById('inspector');
    if (this.selectedFacility) { this.renderFacilityInspector(el); return; }
    if (this.selectedIsland) { this.renderIslandInspector(el); return; }
    const mod = MODULES.find(m => m.id === this.activeMod);
    const tabs = SUBTABS[mod.id];
    if (!tabs.some(t => t[0] === this.sub[mod.id])) this.sub[mod.id] = tabs[0][0];
    const sub = this.sub[mod.id];
    const [what, why] = INTRO[mod.id];
    morph(el, `
      <div class="mod-hero" style="--mc:${mod.color}">
        <div class="breadcrumb"><button data-jump="nation">Overview</button> › <span>${mod.name}</span>
</div>
        <div class="mod-header">
          <div class="mod-icon" style="color:${mod.color}">${mod.icon}</div>
          <div><div class="mod-title">${mod.name} <span class="mod-brand">${mod.brand}</span></div><div class="mod-purpose">${what}</div></div>
        </div>
        <p class="mod-why"><b>Why it matters:</b> ${why}</p>
        <button class="tide-explain" data-tide="${mod.id}"><span class="te-face">◕‿◕</span>Explain ${mod.name} with Tide</button>
      </div>
      <div class="subtabs" role="tablist">${tabs.map(([k, label]) => `<button role="tab" data-sub="${k}" class="${k === sub ? 'on' : ''}" style="--mc:${mod.color}">${label}</button>`).join('')}</div>
      <div class="mod-body">${renderModule(this, mod.id, sub)}</div>`);
  }

  // One click / input / change handler for everything inside the inspector. Elements are patched
  // in place by morph(), so delegation keeps every control working between refreshes.
  bindInspector() {
    const el = document.getElementById('inspector');
    el.addEventListener('click', e => {
      const t = e.target.closest('button, g[data-fly], g[data-hubsel]');
      if (!t || !el.contains(t)) return;
      const d = t.dataset;
      const arg = d.arg;
      if (d.tide) { if (this.guide) this.guide.tourModule(d.tide); return; }
      else if (d.lsel !== undefined) { this.layerSel = Number(d.lsel); }
      else if (d.sub) { this.sub[this.activeMod] = d.sub; el.scrollTop = 0; }
      else if (d.jumpSub) { this.sub[this.activeMod] = d.jumpSub; el.scrollTop = 0; }
      else if (d.jump) { this.openModule(d.jump); return; }
      else if (d.fly) { this.stage.flyToIsland(d.fly); this.selectIsland(d.fly); return; }
      else if (d.hubsel) { this.hubSel = d.hubsel; this.stage.flyToIsland(d.hubsel); }
      else if (d.fac) { this.stage.flyToFacility(d.fac); this.selectFacility(d.fac); return; }
      else if (d.demo) { this.startScenario(d.demo); return; }
      else if (d.alert) { engine.act('alert.send', d.alert); }
      else if (d.seal) { engine.act('brine.seal', d.seal); }
      else if (d.hide !== undefined) { const c = engine.pass.claims[Number(d.hide)]; c.hidden = !c.hidden; engine.pass.verified = null; }
      else if (d.islAct) {
        engine.act(d.islAct === 'storm' ? 'island.storm' : d.islAct === 'cut' ? 'island.cut' : 'island.restore', d.isl);
        if (d.islAct !== 'restore') { const I = engine.getIsland(d.isl); this.stage.flyTo(I.x - 500, I.y - 300, 330, this.stage.goalSpherical.theta, 0.9); }
      } else if (d.act) this.doAction(d.act, arg, t);
      this.renderInspector();
    });
    el.addEventListener('change', e => {
      const f = e.target.dataset.field;
      if (f) this[f] = f === 'payAmount' ? Number(e.target.value) : e.target.value;
    });
    el.addEventListener('input', e => {
      if (e.target.dataset.act === 'battery') engine.act('island.battery', { id: e.target.dataset.arg, value: Number(e.target.value) });
    });
  }

  doAction(act, arg, t) {
    const mod = this.activeMod;
    switch (act) {
      case 'pick': case 'hubsel':
        if (act === 'hubsel' || mod === 'hubs') this.hubSel = arg;
        else if (mod === 'pass') engine.pass.checkIsland = arg;
        else this.pick[mod] = arg;
        this.stage.flyToIsland(arg);
        break;
      case 'fault': engine.act('island.fault', arg); break;
      case 'autopilot': engine.act('autopilot.toggle'); break;
      case 'battery-set': engine.act('island.battery', { id: arg, value: Number(t.dataset.v) }); break;
      case 'season':
        engine.act('season.set', arg);
        document.querySelectorAll('[data-season]').forEach(b => b.classList.toggle('active', b.dataset.season === arg));
        break;
      case 'tanker': engine.act('aqua.tanker', arg); this.stage.flyTo(0, 10, 640, 0.08, 0.92); break;
      case 'pay': engine.act('brine.pay', { from: arg, amount: this.payAmount, merchant: `${engine.getIsland(arg).name} Market` }); break;
      case 'paint': document.getElementById('btn-paint-storm').click(); break;
      case 'clear': engine.act('storm.clear'); break;
      case 'floatplan': engine.act('sentinel.floatplan'); break;
      case 'logf': this.logFilter = arg; break;
      case 'flip': this.passFlipped = !this.passFlipped; break;
      case 'verify': engine.verifyPass().then(ok => { this.scan = { cls: 'scanning' + (ok ? '' : ' fail'), until: performance.now() + 750 }; this.renderInspector(); }); break;
      case 'forge': engine.pass.forged = !engine.pass.forged; engine.verifyPass().then(() => this.renderInspector()); break;
      case 'wide':
        this.wide = !this.wide;
        document.querySelector('.shell').classList.toggle('wide', this.wide);
        setTimeout(() => this.stage.resize(), 50);
        break;
      case 'send':
        if (this.sendFrom === this.sendTo) { engine.emit('tideline', 'nation', 'Pick two different islands to send between', this.sendFrom); break; }
        engine.act('trace.send', { kind: this.sendKind, from: this.sendFrom, to: this.sendTo });
        this.stage.flyTo(0, 10, 640, 0.08, 0.92);
        break;
    }
  }

  renderIslandInspector(el) {
    const isl = engine.getIsland(this.selectedIsland);
    if (!isl) return;
    morph(el, `<div class="mod-body">
      <div class="breadcrumb"><button id="isl-back">← Back to ${this.activeMod}</button> › <span>${isl.name}</span></div>
      <div class="mod-header">
        <div class="mod-icon" style="color:var(--accent)">🏝</div>
        <div><div class="mod-title">${isl.name}</div><div class="mod-purpose">${isl.role} • Pop ${isl.pop.toLocaleString()}</div></div>
      </div>
      <div class="fig-grid">
        <div class="fig-tile ${isl.mode==='critical'?'alert':''}"><div class="fig-label">Battery (${isl.mode})</div><div class="fig-val">${Math.round(isl.battery)}<span class="fig-unit">%</span></div></div>
        <div class="fig-tile ${isl.water<30?'alert':''}"><div class="fig-label">Water reserve</div><div class="fig-val">${Math.round(isl.water)}<span class="fig-unit">%</span></div></div>
        <div class="fig-tile ${!isl.linked?'alert':''}"><div class="fig-label">Hub mode</div><div class="fig-val" style="font-size:15px">${isl.linked ? 'CONNECTED' : 'INDEPENDENT'}</div></div>
        <div class="fig-tile"><div class="fig-label">Queued bundles</div><div class="fig-val">${Math.round(isl.queue)}</div></div>
      </div>
      ${this.autopilotBox(isl)}
      <div class="sig-box">
        <div class="sec-title">Active System Effects</div>
        <div class="list-stack">
          <div class="row-item"><span>Local Time (UTC${isl.zone>=0?'+'+isl.zone:isl.zone})</span><span class="badge">${engine.formatClock(isl.zone)}</span></div>
          <div class="row-item"><span>Solar Generation</span><span class="badge">${isl.gen} MW</span></div>
          <div class="row-item"><span>Backup generator</span><span class="badge ${isl.genset ? 'warn' : ''}">${isl.genset ? `RUNNING · fuel ${Math.round(isl.fuel)}%` : `STANDBY · fuel ${Math.round(isl.fuel)}%`}</span></div>
          <div class="row-item"><span>Desalination Plant</span><span class="badge ${isl.desalOn?'ok':'alert'}">${isl.desalOn?'RUNNING':'PAUSED'}</span></div>
          <div class="row-item"><span>Humidity</span><span class="badge">${Math.round(isl.humidity)}%</span></div>
        </div>
      </div>
      ${this.facilityListHTML(isl)}
      ${this.islandActionsHTML(isl)}
      <div class="btn-row">
        <button class="act-btn danger" id="btn-isl-fault">${isl.fault ? 'Repair Solar Inverter' : 'Simulate Power Fault'}</button>
      </div></div>`);
    document.getElementById('isl-back').onclick = () => { this.selectedIsland = null; this.renderInspector(); };
    document.getElementById('btn-isl-fault').onclick = () => {
      isl.fault = !isl.fault;
      if (isl.fault) isl.battery = Math.min(isl.battery, 22);
      else isl.battery = 75;
      engine.emit('sunbank', 'nation', `${isl.name} solar inverter ${isl.fault ? 'FAULTED' : 'REPAIRED'}`, isl.id);
      this.renderInspector();
    };
  }

  // ---------- Autopilot: what the OS is doing about problems ----------
  responsesHTML(list) {
    const lbl = { active: 'IN PROGRESS', waiting: 'WAITING', done: 'RESOLVED' };
    return `<div class="resp-list">${list.map(r => {
      const f = r.status !== 'done' && engine.missionFor(r.key);
      const m = f && f.mission;
      const next = m && engine.getIsland(f.dir > 0 ? f.b : f.a);
      const isl = engine.getIsland(r.island);
      return `<div class="resp ${r.status}">
        <div class="resp-h"><span class="resp-ic">${r.icon}</span><span class="resp-p">${r.problem}</span><span class="rs-badge ${r.status}">${lbl[r.status]}</span></div>
        <ol class="resp-steps">${r.steps.map(t => `<li>${t}</li>`).join('')}</ol>
        ${m ? `<div class="resp-ferry">⛴ Ferry <b>${f.name}</b> ${m.loaded ? 'carrying the load' : 'on its way to load'} · next harbour <b>${next.name}</b> · route ${engine.names(m.path)}</div>` : ''}
        <div class="resp-foot"><span>${isl.name} · ${r.at}</span><button class="link-btn" data-fly="${isl.id}">Show on map</button></div>
      </div>`; }).join('')}</div>`;
  }

  autopilotBox(isl) {
    const mine = engine.responses.filter(r => r.island === isl.id);
    const open = mine.filter(r => r.status !== 'done');
    const done = mine.filter(r => r.status === 'done').slice(0, 2);
    const issues = [isl.mode === 'critical' && 'battery critical', isl.water < 30 && 'water low', !isl.linked && 'cut off from the radio network'].filter(Boolean);
    let body;
    if (!engine.autopilotOn) body = `<p class="psec-text">Autopilot is <b>off</b>: problems are reported but nothing is fixed automatically.${issues.length ? ` ${isl.name} has: ${issues.join(', ')}.` : ''}</p>`;
    else if (!open.length && !done.length) body = `<p class="psec-text">Nothing needs fixing on ${isl.name} right now. The OS checks every island every second and acts the moment a battery, water tank or radio link fails.</p>`;
    else body = this.responsesHTML([...open, ...done]);
    return `<div class="sig-box ap-box">
      <div class="sec-title">🤖 What VESPERA OS is doing <span class="ap-state ${engine.autopilotOn ? 'on' : ''}">${engine.autopilotOn ? 'Autopilot on' : 'Autopilot off'}</span>
        <button class="link-btn" data-act="autopilot">${engine.autopilotOn ? 'Turn off' : 'Turn on'}</button></div>
      ${body}
    </div>`;
  }

  // ---------- Resilience: the seven layers against an unreliable internet ----------
  // ---------- Island Hubs & Routing ----------
  hubBanner(isl) {
    const up = engine.links.filter(l => l.up && (l.a === isl.id || l.b === isl.id)).length;
    const all = engine.links.filter(l => l.a === isl.id || l.b === isl.id).length;
    return isl.linked
      ? `<div class="mode-banner">● ${isl.name} hub: connected to the national network (${up}/${all} links up)</div>`
      : `<div class="mode-banner indep">⚡ ${isl.name} hub: INDEPENDENT MODE since ${isl.independentSince || '—'} — local services keep running</div>`;
  }

  facilityListHTML(isl) {
    const facs = engine.facilities.filter(f => f.islandId === isl.id);
    const ext = [...new Set(facs.flatMap(f => FACILITY_TYPES[f.type].external))];
    return `
      <div class="sig-box">
        <div class="sec-title">Running on the island <span class="sec-sub">Click a facility to inspect it</span></div>
        <div class="list-stack">
          ${facs.map(f => { const st = engine.facilityStatus(f); return `<button class="row-item" data-fac="${f.id}"><span>${f.name}</span><span class="badge ${st.state === 'ok' ? 'ok' : 'warn'}">${st.state === 'ok' ? (isl.linked ? 'RUNNING' : 'LOCAL') : 'REDUCED'}</span></button>`; }).join('')}
        </div>
      </div>
      <div class="sig-box">
        <div class="sec-title">Needs the national network</div>
        ${ext.map(n => `<div class="svc"><span>${n}</span><span class="badge ${isl.linked ? 'ok' : 'warn'}">${isl.linked ? 'AVAILABLE' : 'QUEUED'}</span></div>`).join('')}
      </div>`;
  }

  islandActionsHTML(isl) {
    return `
      <div class="btn-row">
        <button class="act-btn hub" data-isl-act="storm" data-isl="${isl.id}">⛈ Storm over ${isl.name}</button>
        <button class="act-btn hub" data-isl-act="cut" data-isl="${isl.id}">✂ Cut ${isl.name} off</button>
        <button class="act-btn" data-isl-act="restore" data-isl="${isl.id}">↺ Restore</button>
      </div>`;
  }

  routeLine(path, opts = {}) {
    if (!path || !path.length) return '<span style="color:var(--mute);font-size:11.5px">No route</span>';
    return `<div class="route-line ${opts.blocked ? 'blocked' : ''}">${path.map((id, i) => {
      const cls = opts.hop === undefined ? '' : (opts.done || i < opts.hop ? 'done' : (i === opts.hop ? 'here' : ''));
      return `<span class="route-node ${cls}">${engine.getIsland(id).name}</span>${i < path.length - 1 ? '<span>→</span>' : ''}`;
    }).join('')}</div>`;
  }

  renderFacilityInspector(el) {
    const f = engine.facilities.find(x => x.id === this.selectedFacility);
    if (!f) { this.selectedFacility = null; return; }
    const isl = engine.getIsland(f.islandId);
    const st = engine.facilityStatus(f);
    morph(el, `<div class="mod-body">
      <div class="breadcrumb"><button id="fac-back">← ${isl.name}</button> › <span>${f.name}</span></div>
      <div class="mod-header">
        <div class="mod-icon" style="color:var(--hub)">🏢</div>
        <div><div class="mod-title">${f.name}</div><div class="mod-purpose">${FACILITY_TYPES[f.type].label} on ${isl.name} · ${isl.role}</div></div>
      </div>
      <div class="mode-banner ${st.state === 'ok' && isl.linked ? '' : 'indep'}">${st.state === 'ok' ? '●' : '▲'} ${st.label}</div>
      <div class="fig-grid">
        <div class="fig-tile ${isl.mode === 'critical' ? 'alert' : ''}"><div class="fig-label">Island power (${isl.mode})</div><div class="fig-val">${Math.round(isl.battery)}<span class="fig-unit">%</span></div></div>
        <div class="fig-tile ${isl.water < 30 ? 'alert' : ''}"><div class="fig-label">Island water</div><div class="fig-val">${Math.round(isl.water)}<span class="fig-unit">%</span></div></div>
      </div>
      <div class="sig-box">
        <div class="sec-title">Keeps running on its own</div>
        ${st.local.map(n => `<div class="svc"><span>${n}</span><span class="badge ok">LOCAL</span></div>`).join('')}
      </div>
      ${st.external.length ? `<div class="sig-box">
        <div class="sec-title">Needs the national network</div>
        ${st.external.map(x => `<div class="svc"><span>${x.name}</span><span class="badge ${x.available ? 'ok' : 'warn'}">${x.available ? 'AVAILABLE' : 'QUEUED UNTIL RECONNECTED'}</span></div>`).join('')}
      </div>` : ''}
      <div class="guide-box">Runs on the ${isl.name} solar microgrid and reservoir. When ${isl.name} is cut off, anything marked LOCAL carries on; anything needing the national network waits in the ${isl.name} hub queue and syncs on reconnect.</div>
      ${this.islandActionsHTML(isl)}</div>`);
    el.querySelector('#fac-back').onclick = () => { this.selectedFacility = null; this.selectedIsland = this.activeMod === 'hubs' ? null : isl.id; this.renderInspector(); };
  }

  toggleSystemMap(force) {
    const ov = document.getElementById('sysmap-overlay');
    const open = force !== undefined ? force : !ov.classList.contains('open');
    ov.classList.toggle('open', open);
    if (open) this.renderSystemMap();
  }

  renderSystemMap() {
    const box = document.getElementById('sysmap-canvas');
    box.innerHTML = `
      <svg width="100%" height="100%" viewBox="0 0 860 440">
        <g stroke="var(--edge-strong)" stroke-width="2" fill="none">
          <path d="M430,72 L210,160" class="flow-dash"/><path d="M430,72 L430,160" class="flow-dash"/><path d="M430,72 L650,160" class="flow-dash"/>
          <path d="M210,218 L140,305" stroke="var(--sun)" class="flow-dash"/>
          <path d="M210,218 L330,305" stroke="var(--sun)" class="flow-dash"/>
          <path d="M430,218 L330,305" stroke="var(--tide)" class="flow-dash"/>
          <path d="M430,218 L530,305" stroke="var(--tide)" class="flow-dash"/>
          <path d="M650,218 L720,305" stroke="var(--alert)" class="flow-dash"/>
          <path d="M560,189 L520,189" stroke="var(--alert)" class="flow-dash"/>
        </g>
        <g style="cursor:pointer" font-family="'Bricolage Grotesque', sans-serif" font-size="13" font-weight="600">
          <rect x="280" y="22" width="300" height="50" rx="9" fill="var(--panel-2)" stroke="var(--accent)"/>
          <text x="430" y="52" text-anchor="middle" fill="var(--ink)">CORE: Clock • World Model • Event Bus</text>

          <g data-sm="sunbank"><rect x="120" y="160" width="180" height="58" rx="9" fill="var(--panel-2)" stroke="var(--sun)"/><text x="210" y="194" text-anchor="middle" fill="var(--sun)">Sunbank (Energy)</text></g>
          <g data-sm="tideline"><rect x="340" y="160" width="180" height="58" rx="9" fill="var(--panel-2)" stroke="var(--tide)"/><text x="430" y="194" text-anchor="middle" fill="var(--tide)">Tideline (Backbone)</text></g>
          <g data-sm="sentinel"><rect x="560" y="160" width="180" height="58" rx="9" fill="var(--panel-2)" stroke="var(--alert)"/><text x="650" y="194" text-anchor="middle" fill="var(--alert)">Weather &amp; Sentinel</text></g>

          <g data-sm="aqua"><rect x="60" y="305" width="160" height="58" rx="9" fill="var(--panel-2)" stroke="var(--water)"/><text x="140" y="339" text-anchor="middle" fill="var(--water)">Aqua (Water)</text></g>
          <g data-sm="brine"><rect x="250" y="305" width="160" height="58" rx="9" fill="var(--panel-2)" stroke="var(--salt)"/><text x="330" y="339" text-anchor="middle" fill="var(--salt)">Brine (Currency)</text></g>
          <g data-sm="pass"><rect x="450" y="305" width="160" height="58" rx="9" fill="var(--panel-2)" stroke="var(--ok)"/><text x="530" y="339" text-anchor="middle" fill="var(--ok)">Harbor Pass (ID)</text></g>
          <g data-sm="nation"><rect x="640" y="305" width="160" height="58" rx="9" fill="var(--panel-2)" stroke="var(--accent)"/><text x="720" y="339" text-anchor="middle" fill="var(--accent)">Nation (Shell)</text></g>
        </g>
      </svg>`;
    const count = id => Object.entries(engine.busCounts).filter(([k]) => k.startsWith(id + '->')).reduce((s, [, v]) => s + v, 0);
    const boxes = { sunbank: [210, 212], tideline: [430, 212], sentinel: [650, 212], aqua: [140, 357], brine: [330, 357], pass: [530, 357], nation: [720, 357] };
    box.querySelector('svg').insertAdjacentHTML('beforeend', Object.entries(boxes).map(([id, [x, y]]) =>
      `<text x="${x}" y="${y}" text-anchor="middle" fill="var(--mute)" font-size="11" font-family="'Instrument Sans', sans-serif">${count(id)} events sent</text>`).join(''));
    box.querySelectorAll('[data-sm]').forEach(g => g.onclick = () => {
      this.toggleSystemMap(false);
      this.openModule(g.dataset.sm);
    });
  }

  updateTopBar() { updateTopBar(); }
}

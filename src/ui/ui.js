// UI controller: dock, scenario rail, inspector panels for the seven modules, island
// inspector, system map, toasts and keyboard shortcuts. Reads the engine; changes it
// only through engine.act() and the scenario steps.
import { engine, FACILITY_TYPES } from '../engine/engine.js';
import { MODULES } from '../engine/modules.js';
import { SCENARIOS } from '../scenarios.js';
import { morph } from './morph.js';
import { updateTopBar } from './topbar.js';

export class VesperaUI {
  constructor(stage3D) {
    this.stage = stage3D;
    this.scan = { cls: '', until: 0 };
    this.selectedFacility = null;   // building opened in the facility inspector
    this.hubSel = 'kestrel';        // island shown in the Hubs module
    this.sendFrom = 'velo';
    this.sendTo = 'saltmere';
    this.sendKind = 'message';
    this.activeMod = 'nation';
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
    document.querySelectorAll('[data-theme-btn]').forEach(btn => {
      btn.onclick = () => {
        const t = btn.dataset.themeBtn;
        document.documentElement.setAttribute('data-theme', t);
        document.querySelectorAll('[data-theme-btn]').forEach(b => b.classList.toggle('active', b === btn));
        this.stage.applyTheme(t);
      };
    });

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
    };
    document.getElementById('cap-next').onclick = () => this.advanceScenario();
    document.getElementById('cap-end').onclick = () => this.endScenario();

    // Keyboard shortcuts
    window.addEventListener('keydown', e => {
      if (e.key >= '1' && e.key <= String(MODULES.length)) this.openModule(MODULES[Number(e.key) - 1].id);
      else if (e.key === 'Escape') {
        if (document.getElementById('sysmap-overlay').classList.contains('open')) this.toggleSystemMap(false);
        else if (this.activeScenario) this.endScenario();
        else if (this.selectedFacility) { this.selectedFacility = null; this.renderInspector(); }
        else if (this.selectedIsland) { this.selectedIsland = null; this.renderInspector(); }
      } else if (e.key === 'e' || e.key === 'E') expBtn.click();
      else if (e.key === 'm' || e.key === 'M') this.toggleSystemMap();
    });
  }

  openModule(id) {
    this.activeMod = id;
    this.selectedIsland = null;
    this.selectedFacility = null;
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
      const age = performance.now() - this.stepStart;
      const ready = !st.until || st.until() || age > 40000;
      if (age >= (st.dur || 6500) && ready) this.advanceScenario();
    }, 300);
  }

  runScenarioStep() {
    const sc = this.activeScenario;
    if (!sc) return;
    const st = sc.steps[this.scStep];
    this.stepStart = performance.now();
    this.stage.follow = st.follow || null;
    st.run();
    this.openModule(st.mod);
    if (st.ui) st.ui(this);
    if (st.cam) this.stage.flyTo(st.cam[0], st.cam[1], st.cam[2]);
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
      `<div class="vl-title">3D Map Legend • ${this.activeMod.toUpperCase()}</div><div class="vl-items">` +
      items.map(([c, l]) => `<div class="vl-item"><span class="vl-swatch" style="background:${c}"></span><span>${l}</span></div>`).join('') +
      `</div>`;
  }

  renderInspector() {
    const el = document.getElementById('inspector');
    if (this.selectedFacility) { this.renderFacilityInspector(el); return; }
    if (this.selectedIsland) { this.renderIslandInspector(el); return; }

    const mod = MODULES.find(m => m.id === this.activeMod);
    const linkedCount = engine.islands.filter(i => i.linked).length;
    const avgBat = Math.round(engine.islands.reduce((a, i) => a + i.battery, 0) / 8);
    const avgWat = Math.round(engine.islands.reduce((a, i) => a + i.water, 0) / 8);
    const totalQueue = Math.round(engine.islands.reduce((a, i) => a + i.queue, 0));

    let body = '';
    if (this.activeMod === 'nation') {
      body = `
        <div class="fig-grid">
          <div class="fig-tile ${linkedCount < 8 ? 'alert' : ''}"><div class="fig-label">Islands linked</div><div class="fig-val">${linkedCount}/8</div></div>
          <div class="fig-tile"><div class="fig-label">Avg battery</div><div class="fig-val">${avgBat}<span class="fig-unit">%</span></div></div>
          <div class="fig-tile"><div class="fig-label">Water reserve</div><div class="fig-val">${avgWat}<span class="fig-unit">%</span></div></div>
          <div class="fig-tile"><div class="fig-label">Salt backing</div><div class="fig-val">${engine.brine.backing}<span class="fig-unit">%</span></div></div>
        </div>
        <div>
          <div class="sec-title">8-Island Health Matrix <span class="sec-sub">Click any island</span></div>
          <div class="hm-grid">
            ${engine.islands.map(i => `
              <button class="hm-cell ${i.mode === 'critical' || !i.linked ? 'crit' : ''}" data-fly="${i.id}">
                <div class="hm-top"><span>${i.name}</span><span style="color:${i.linked ? 'var(--ok)' : 'var(--alert)'}">●</span></div>
                <div class="hm-bars">⚡<div class="mini-bar"><div class="mini-fill" style="width:${i.battery}%;background:${i.mode==='critical'?'var(--alert)':'var(--sun)'}"></div></div>💧<div class="mini-bar"><div class="mini-fill" style="width:${i.water}%;background:${i.water<30?'var(--alert)':'var(--water)'}"></div></div></div>
              </button>`).join('')}
          </div>
        </div>
        <div>
          <div class="sec-title">Live National Event Log</div>
          <div class="list-stack">
            ${engine.log.slice(0, 6).map(l => `<button class="row-item" data-fly="${l.islandId}"><span style="font-family:'JetBrains Mono',monospace;color:var(--mute);font-size:10.5px">${l.time}</span><span style="flex:1">${l.text}</span></button>`).join('')}
          </div>
        </div>`;
    } else if (this.activeMod === 'tideline') {
      const pts = engine.tideline.throughput.map((v, i) => `${i * 22},${44 - Math.min(40, v)}`).join(' ');
      body = `
        <div class="fig-grid">
          <div class="fig-tile"><div class="fig-label">Delivered</div><div class="fig-val">${engine.tideline.delivered}</div></div>
          <div class="fig-tile ${totalQueue > 10 ? 'alert' : ''}"><div class="fig-label">Queued</div><div class="fig-val">${totalQueue}</div></div>
          <div class="fig-tile"><div class="fig-label">On ferries</div><div class="fig-val">${engine.tideline.onFerries}</div></div>
          <div class="fig-tile"><div class="fig-label">Median latency</div><div class="fig-val">${engine.tideline.medianMs}<span class="fig-unit">ms</span></div></div>
        </div>
        <div class="sig-box">
          <div class="sec-title">Live Throughput & P0–P3 Priority Triage</div>
          <svg width="100%" height="50" viewBox="0 0 330 48"><polyline fill="none" stroke="var(--tide)" stroke-width="2" points="${pts}" /></svg>
          <div class="list-stack" style="margin-top:6px">
            <div class="row-item"><span>P0 Emergency Alerts</span><span class="badge alert">Always Sent</span></div>
            <div class="row-item"><span>P1 Health Records</span><span class="badge ok">High Priority</span></div>
            <div class="row-item"><span>P2 Brine Payments</span><span class="badge">Queued if Cutoff</span></div>
            <div class="row-item"><span>P3 General Messages</span><span class="badge">Throttled First</span></div>
          </div>
        </div>
        ${this.priorityQueuesHTML()}
        ${this.ferryMulesHTML()}
        <div class="guide-box"><b>How Tideline works:</b> When storms sever radio arcs, bundles wait in coastal queues and hitch a ride on the next safe ferry.<div class="guide-ex">Example: If Saltmere is cut off, emergency alerts still go first the moment any link returns.</div></div>
        <div><div class="sec-title">How it connects</div>
          <button class="connect-chip" data-jump="sunbank"><strong>Listens to Sunbank</strong><span style="color:var(--mute)">Throttles radio traffic when an island enters Saver/Critical power</span></button>
          <button class="connect-chip" data-jump="brine" style="margin-top:5px"><strong>Tells Brine</strong><span style="color:var(--mute)">Delivers offline-signed payments to Calder for settlement</span></button>
        </div>`;
    } else if (this.activeMod === 'sunbank') {
      const gen = engine.islands.reduce((a, i) => a + i.gen, 0).toFixed(1);
      const dem = engine.islands.reduce((a, i) => a + i.demand, 0).toFixed(1);
      const crit = engine.islands.filter(i => i.mode === 'critical').length;
      const sav = engine.islands.filter(i => i.mode === 'saver').length;
      body = `
        <div class="fig-grid">
          <div class="fig-tile"><div class="fig-label">Solar generation</div><div class="fig-val">${gen}<span class="fig-unit">MW</span></div></div>
          <div class="fig-tile"><div class="fig-label">National demand</div><div class="fig-val">${dem}<span class="fig-unit">MW</span></div></div>
          <div class="fig-tile ${sav ? 'alert' : ''}"><div class="fig-label">Saver mode</div><div class="fig-val">${sav}</div></div>
          <div class="fig-tile ${crit ? 'alert' : ''}"><div class="fig-label">Critical</div><div class="fig-val">${crit}</div></div>
        </div>
        <div class="sig-box">
          <div class="sec-title">Animated Solar Energy Flow</div>
          <svg width="100%" height="58" viewBox="0 0 330 58">
            <rect x="4" y="14" width="66" height="30" rx="6" fill="var(--panel-2)" stroke="var(--sun)"/>
            <text x="37" y="33" text-anchor="middle" fill="var(--ink)" font-size="10">Solar</text>
            <line x1="70" y1="29" x2="122" y2="29" stroke="var(--sun)" stroke-width="2" class="flow-dash"/>
            <rect x="122" y="14" width="76" height="30" rx="6" fill="var(--panel-2)" stroke="var(--accent)"/>
            <text x="160" y="33" text-anchor="middle" fill="var(--ink)" font-size="10">Battery</text>
            <line x1="198" y1="29" x2="250" y2="29" stroke="var(--ok)" stroke-width="2" class="flow-dash"/>
            <rect x="250" y="14" width="74" height="30" rx="6" fill="var(--panel-2)" stroke="var(--ok)"/>
            <text x="287" y="33" text-anchor="middle" fill="var(--ink)" font-size="10">Priority</text>
          </svg>
          <div class="list-stack" style="margin-top:6px">
            <div class="row-item"><span>Hospital Theatre (Tamsin)</span><span class="badge ok">ALWAYS ON</span></div>
            <div class="row-item"><span>Radio Relay Hub</span><span class="badge ok">ON</span></div>
            <div class="row-item"><span>Salt Dehumidifiers</span><span class="badge ${sav+crit?'warn':'ok'}">Cuts &lt;35%</span></div>
            <div class="row-item"><span>Desalination Plants</span><span class="badge ${crit?'alert':'ok'}">Cuts &lt;18%</span></div>
          </div>
        </div>
        <div class="list-stack">
          ${engine.islands.map(i => `<div class="meter-row"><span>${i.name}</span><div class="meter-track"><div class="meter-fill" style="width:${i.battery}%;background:${i.mode==='critical'?'var(--alert)':'var(--sun)'}"></div></div><span class="meter-val">${Math.round(i.battery)}%</span></div>`).join('')}
        </div>
        <div class="guide-box"><b>How Sunbank works:</b> East islands enter sunrise 2 hours before West islands. When batteries drop, software automatically sheds non-essential loads to keep hospitals and radios alive.</div>`;
    } else if (this.activeMod === 'aqua') {
      const desalOn = engine.islands.filter(i => i.desalOn).length;
      const short = engine.islands.filter(i => i.water < 30).length;
      const tankers = engine.ferries.filter(f => f.water).length;
      body = `
        <div class="fig-grid">
          <div class="fig-tile"><div class="fig-label">National reserve</div><div class="fig-val">${avgWat}<span class="fig-unit">%</span></div></div>
          <div class="fig-tile"><div class="fig-label">Desal running</div><div class="fig-val">${desalOn}/8</div></div>
          <div class="fig-tile ${short ? 'alert' : ''}"><div class="fig-label">Short of water</div><div class="fig-val">${short}</div></div>
          <div class="fig-tile"><div class="fig-label">Tankers at sea</div><div class="fig-val">${tankers}</div></div>
        </div>
        <div class="sig-box">
          <div class="sec-title">Hydrological Flow & Reservoir Gauges</div>
          <svg width="100%" height="52" viewBox="0 0 330 52">
            <rect x="4" y="10" width="70" height="28" rx="6" fill="var(--panel-2)" stroke="var(--water)"/>
            <text x="39" y="28" text-anchor="middle" fill="var(--ink)" font-size="10">Ocean</text>
            <line x1="74" y1="24" x2="122" y2="24" stroke="var(--water)" stroke-width="2" class="flow-dash"/>
            <rect x="122" y="10" width="80" height="28" rx="6" fill="var(--panel-2)" stroke="var(--sun)"/>
            <text x="162" y="28" text-anchor="middle" fill="var(--ink)" font-size="10">Desal Plant</text>
            <line x1="202" y1="24" x2="248" y2="24" stroke="var(--water)" stroke-width="2" class="flow-dash"/>
            <rect x="248" y="10" width="76" height="28" rx="6" fill="var(--panel-2)" stroke="var(--water)"/>
            <text x="286" y="28" text-anchor="middle" fill="var(--ink)" font-size="10">Reservoir</text>
          </svg>
          <div class="list-stack" style="margin-top:8px">
            ${engine.islands.map(i => `<div class="meter-row"><span>${i.name}</span><div class="meter-track"><div class="meter-fill" style="width:${i.water}%;background:${i.water<30?'var(--alert)':'var(--water)'}"></div></div><span class="meter-val" style="color:${i.water<30?'var(--alert)':'inherit'}">${engine.tapsDryHours(i) !== null && i.water < 40 ? Math.round(engine.tapsDryHours(i)) + 'h' : Math.round(i.water) + '%'}</span></div>`).join('')}
          </div>
        </div>
        <div class="guide-box"><b>How Aqua works:</b> Desalination requires electricity from Sunbank. If a blackout stops desalination, Aqua calculates when taps run dry and books a water-tanker ferry.</div>`;
    } else if (this.activeMod === 'brine') {
      const vaults = engine.islands.filter(i => i.hasSalt);
      body = `
        <div class="fig-grid">
          <div class="fig-tile"><div class="fig-label">Settled tx</div><div class="fig-val">${engine.brine.settled}</div></div>
          <div class="fig-tile"><div class="fig-label">Signed offline</div><div class="fig-val">${engine.brine.offlineSigned}</div></div>
          <div class="fig-tile"><div class="fig-label">Salt backing</div><div class="fig-val">${engine.brine.backing}<span class="fig-unit">%</span></div></div>
          <div class="fig-tile ${engine.brine.conflicts ? 'alert' : ''}"><div class="fig-label">Conflicts caught</div><div class="fig-val">${engine.brine.conflicts}</div></div>
        </div>
        <div class="vault-grid">
          ${vaults.map(v => `
            <div class="vault-card">
              <div style="font-weight:600;font-size:12px">${v.name}</div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:15px;margin:3px 0">${Math.round(v.saltTonnes)}t</div>
              <div style="font-size:10.5px;color:${v.humidity>70?'var(--alert)':'var(--mute)'}">Hum ${Math.round(v.humidity)}%</div>
              <button class="cam-btn" data-seal="${v.id}" style="margin-top:6px;width:100%">${v.dehumsOn ? 'Sealed ✓' : 'Seal'}</button>
            </div>`).join('')}
        </div>
        ${engine.brine.conflictPair ? `
          <div>
            <div class="sec-title" style="color:var(--alert)">${engine.brine.conflictPair.some(t => t.status === 'conflict') ? 'Double-Spend Caught (Nonce #18)' : 'Two Offline Payments, Same Nonce #18'}</div>
            <div class="tx-pair">
              ${engine.brine.conflictPair.map(tx => `
                <div class="tx-card" style="border-color:${tx.status==='conflict'?'var(--alert)':(tx.status==='settled'?'var(--ok)':'var(--edge)')}">
                  <div style="font-weight:600">${tx.merchant}</div>
                  <div>${tx.amount} SALT • nonce #${tx.nonce} • ${tx.island}</div>
                  <div style="font-family:'JetBrains Mono',monospace;font-size:10px;color:var(--mute);margin-top:3px;overflow-wrap:anywhere">sig ${tx.sig ? tx.sig.slice(0, 28) + '…' : '—'}</div>
                  <span class="badge ${tx.status==='conflict'?'alert':(tx.status==='settled'?'ok':'warn')}" style="display:inline-block;margin-top:4px">${tx.status.toUpperCase()}</span>
                </div>`).join('')}
            </div>
          </div>` : ''}
        <div class="guide-box"><b>How Brine works:</b> Currency is backed by physical sea salt. Wallets spend up to 50 SALT offline using sequential nonces; duplicate nonces are caught at Calder settlement.</div>`;
    } else if (this.activeMod === 'pass') {
      const p = engine.pass;
      body = `
        <div class="fig-grid">
          <div class="fig-tile"><div class="fig-label">Network</div><div class="fig-val" style="font-size:15px">OFFLINE OK</div></div>
          <div class="fig-tile"><div class="fig-label">Verify time</div><div class="fig-val">${p.verifyMs}<span class="fig-unit">ms</span></div></div>
        </div>
        <div class="pass-wrap">
          <div class="pass-card ${this.passFlipped ? 'flipped' : ''}" id="pass-card">
            <div class="pass-face">
              <div class="scan-line ${performance.now() < this.scan.until ? this.scan.cls : ''}" id="pass-scan"></div>
              <div style="display:flex;justify-content:space-between;align-items:center">
                <strong style="font-family:'Sora',sans-serif;font-size:14px">REPUBLIC OF VESPERA • PASS</strong>
                <span class="badge ${p.verified===true?'ok':(p.verified===false?'alert':'')}">${p.verified===true?'VERIFIED':(p.verified===false?'REJECTED':'READY')}</span>
              </div>
              <div class="list-stack" style="margin:6px 0">
                ${p.claims.map((c, idx) => `
                  <div style="display:flex;justify-content:space-between;font-size:11.5px">
                    <span style="color:var(--mute)">${c.label}:</span>
                    <span>${c.hidden ? '••••••••' : (c.key==='licence'&&p.forged ? '<span style="color:var(--alert)">FORGED-9999</span>' : c.value)} <button data-hide="${idx}" style="color:var(--accent);font-size:10.5px;margin-left:4px">${c.hidden?'Show':'Hide'}</button></span>
                  </div>`).join('')}
              </div>
              <div style="font-family:'JetBrains Mono',monospace;font-size:10px;color:var(--mute)">Cached Key: ${p.keyFp}</div>
            </div>
            <div class="pass-face pass-back">
              <strong style="font-size:12.5px">ECDSA P-256 Claim Signatures</strong>
              <div style="font-family:'JetBrains Mono',monospace;font-size:10.5px;color:var(--mute);line-height:1.6">
                ${p.claims.map(c => `${c.key}: ${c.key === 'licence' && p.forged ? '<span style="color:var(--alert)">MISMATCH (TAMPERED)</span>' : (p.sigHex[c.key] ? p.sigHex[c.key].slice(0, 22) + '…' : 'signing…')}`).join('<br>')}
              </div>
              <div style="font-size:11px;color:var(--ok)">Verified locally via WebCrypto SubtleCrypto</div>
            </div>
          </div>
        </div>
        <div class="btn-row">
          <button class="act-btn" id="btn-verify-pass">Verify Offline</button>
          <button class="act-btn" id="btn-flip-pass">Flip Card</button>
          <button class="act-btn danger" id="btn-forge-pass">${p.forged ? 'Restore Valid' : 'Forge Licence'}</button>
        </div>
        <div class="guide-box"><b>How Harbor Pass works:</b> Every island hub caches the Ministry public key. Officials verify identity in ~2 ms with zero internet, and citizens can hide sensitive fields (selective disclosure).</div>`;
    } else if (this.activeMod === 'layers') {
      body = this.layersBody();
    } else if (this.activeMod === 'hubs') {
      body = this.hubsBody();
    } else if (this.activeMod === 'sentinel') {
      const closed = engine.lanes.filter(l => l.risk === 'closed').length;
      const held = engine.ferries.filter(f => f.held).length;
      body = `
        <div class="fig-grid">
          <div class="fig-tile ${closed ? 'alert' : ''}"><div class="fig-label">Unsafe lanes</div><div class="fig-val">${closed}</div></div>
          <div class="fig-tile ${held ? 'alert' : ''}"><div class="fig-label">Ferries held</div><div class="fig-val">${held}</div></div>
          <div class="fig-tile"><div class="fig-label">Active storms</div><div class="fig-val">${engine.storms.length}</div></div>
          <div class="fig-tile"><div class="fig-label">Boats tracked</div><div class="fig-val">${engine.boats.length}</div></div>
        </div>
        <div class="sig-box">
          <div class="sec-title">4-Step Alert Escalation Ladder</div>
          <div class="list-stack">
            ${engine.sentinel.ladder.map(s => `
              <div class="row-item">
                <span><strong>${s.step}. ${s.name}</strong> <span style="color:var(--mute);font-size:10.5px">(${s.req})</span></span>
                <span class="badge ${s.state==='sent'?'ok':(s.state==='failed'?'alert':'')}">${s.state.toUpperCase()}</span>
              </div>`).join('')}
          </div>
        </div>
        <div class="btn-row">
          <button class="act-btn" id="btn-float-plan">File Float Plan (Marlin)</button>
        </div>
        <div class="guide-box"><b>How Sentinel works:</b> Each rescue step requires less infrastructure than the one before—falling back from App Push → SMS → HF Radio → physical Rescue Launch.</div>`;
    }

    morph(el, `
      <div class="breadcrumb"><button data-jump="nation">Nation</button> › <span>${mod.name}</span></div>
      <div class="mod-header">
        <div class="mod-icon" style="color:${mod.color}">${mod.icon}</div>
        <div><div class="mod-title">${mod.name}</div><div class="mod-purpose">${mod.purpose}</div></div>
      </div>
      ${body}`);

    // Bind dynamic buttons inside inspector
    el.querySelectorAll('[data-fly]').forEach(b => b.onclick = () => { this.stage.flyToIsland(b.dataset.fly); this.selectIsland(b.dataset.fly); });
    el.querySelectorAll('[data-jump]').forEach(b => b.onclick = () => this.openModule(b.dataset.jump));
    el.querySelectorAll('[data-seal]').forEach(b => b.onclick = () => { engine.act('brine.seal', b.dataset.seal); this.renderInspector(); });
    this.bindHubControls(el);
    el.querySelectorAll('[data-demo]').forEach(b => b.onclick = () => this.startScenario(b.dataset.demo));
    el.querySelectorAll('[data-alert]').forEach(b => b.onclick = () => { engine.act('alert.send', b.dataset.alert); this.renderInspector(); });
    el.querySelectorAll('[data-hide]').forEach(b => b.onclick = () => { const c = engine.pass.claims[Number(b.dataset.hide)]; c.hidden = !c.hidden; this.renderInspector(); });

    const vBtn = document.getElementById('btn-verify-pass');
    if (vBtn) vBtn.onclick = async () => {
      const ok = await engine.verifyPass();
      this.renderInspector();
      this.scan = { cls: 'scanning' + (ok ? '' : ' fail'), until: performance.now() + 750 };
      this.renderInspector();
    };
    const fBtn = document.getElementById('btn-flip-pass');
    if (fBtn) fBtn.onclick = () => { this.passFlipped = !this.passFlipped; this.renderInspector(); };
    const fgBtn = document.getElementById('btn-forge-pass');
    if (fgBtn) fgBtn.onclick = () => { engine.pass.forged = !engine.pass.forged; engine.verifyPass().then(() => this.renderInspector()); };
    const fpBtn = document.getElementById('btn-float-plan');
    if (fpBtn) fpBtn.onclick = () => { engine.act('sentinel.floatplan'); this.renderInspector(); };
  }

  renderIslandInspector(el) {
    const isl = engine.getIsland(this.selectedIsland);
    if (!isl) return;
    morph(el, `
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
      <div class="sig-box">
        <div class="sec-title">Active System Effects</div>
        <div class="list-stack">
          <div class="row-item"><span>Local Time (UTC${isl.zone>=0?'+'+isl.zone:isl.zone})</span><span class="badge">${engine.formatClock(isl.zone)}</span></div>
          <div class="row-item"><span>Solar Generation</span><span class="badge">${isl.gen} MW</span></div>
          <div class="row-item"><span>Desalination Plant</span><span class="badge ${isl.desalOn?'ok':'alert'}">${isl.desalOn?'RUNNING':'PAUSED'}</span></div>
          <div class="row-item"><span>Humidity</span><span class="badge">${Math.round(isl.humidity)}%</span></div>
        </div>
      </div>
      ${this.facilityListHTML(isl)}
      ${this.islandActionsHTML(isl)}
      <div class="btn-row">
        <button class="act-btn danger" id="btn-isl-fault">${isl.fault ? 'Repair Solar Inverter' : 'Simulate Power Fault'}</button>
      </div>`);
    document.getElementById('isl-back').onclick = () => { this.selectedIsland = null; this.renderInspector(); };
    this.bindHubControls(el);
    document.getElementById('btn-isl-fault').onclick = () => {
      isl.fault = !isl.fault;
      if (isl.fault) isl.battery = Math.min(isl.battery, 22);
      else isl.battery = 75;
      engine.emit('sunbank', 'nation', `${isl.name} solar inverter ${isl.fault ? 'FAULTED' : 'REPAIRED'}`, isl.id);
      this.renderInspector();
    };
  }

  // ---------- Resilience: the seven layers against an unreliable internet ----------
  priorityQueuesHTML() {
    const cols = ['var(--alert)', 'var(--ok)', 'var(--salt)', 'var(--tide)'];
    const rows = engine.islands.filter(i => i.queue >= 1);
    return `<div class="sig-box">
      <div class="sec-title">Store-and-forward queues <span class="sec-sub"><b style="color:var(--alert)">P0</b> <b style="color:var(--ok)">P1</b> <b style="color:var(--salt)">P2</b> <b style="color:var(--tide)">P3</b></span></div>
      ${rows.length ? rows.map(i => `<div class="pq"><span>${i.name}</span><div class="pq-bar">${i.qp.map((v, k) => `<i style="width:${(v / 60) * 100}%;background:${cols[k]}"></i>`).join('')}</div><span class="meter-val">${Math.round(i.queue)}</span></div>
        <div style="font-size:10.5px;color:var(--mute);margin:-2px 0 4px 76px">${engine.sendPolicy(i).text}</div>`).join('')
        : '<div style="font-size:11.5px;color:var(--mute)">All queues empty: every island can send right now.</div>'}
    </div>`;
  }

  ferryMulesHTML() {
    return `<div class="sig-box">
      <div class="sec-title">Ferries carrying data <span class="sec-sub">${engine.tideline.ferryDelivered || 0} bundles delivered by sea</span></div>
      <div class="list-stack">${engine.ferries.map(f => {
        const to = engine.getIsland(f.dir > 0 ? f.b : f.a).name;
        const st = f.held ? '<span class="badge alert">HELD</span>' : f.cargo ? `<span class="badge" style="color:var(--tide);border-color:var(--tide)">📦 ${f.cargo} → ${to}</span>` : '<span class="badge">EMPTY</span>';
        return `<div class="row-item"><span>⛴ ${f.name} <span style="color:var(--mute);font-size:10.5px">${engine.getIsland(f.a).name}–${engine.getIsland(f.b).name}</span></span>${st}</div>`;
      }).join('')}</div>
    </div>`;
  }

  layersBody() {
    const indep = engine.islands.filter(i => !i.linked).length;
    const up = engine.links.filter(l => l.up).length;
    const waiting = Math.round(engine.islands.reduce((a, i) => a + i.queue, 0));
    const atSea = engine.ferries.reduce((a, f) => a + f.cargo, 0);
    const saver = engine.islands.filter(i => i.mode === 'saver').length, crit = engine.islands.filter(i => i.mode === 'critical').length;
    const ladder = engine.sentinel.ladder.map(l => l.state === 'sent' ? '✓' : l.state === 'failed' ? '✕' : '·').join(' ');
    const L = [
      ['Each island works on its own', 'Every island runs its own hub, power, water, clinic and market, so local services keep running when it is cut off.', indep ? `${indep} island${indep > 1 ? 's' : ''} in independent mode` : 'All 8 hubs connected', [['layer1', 'Show me']]],
      ['Many paths, not one', `12 radio links connect the 8 islands like a web. When one fails, the shortest route over working links is used.`, `${up}/12 links up`, [['layer2', 'Show me']]],
      ['Store, then forward', 'With no path at all, nothing is lost: messages wait in the island hub and leave the moment a link returns.', `${waiting} bundles waiting in hub queues`, [['layer3', 'Show me']]],
      ['Ferries carry data', 'When radio is gone, ferries load queued data at the dock and deliver it to the next island. The boats become the network.', `${atSea} bundles at sea · ${engine.tideline.ferryDelivered || 0} delivered by ferry`, [['layer4', 'Show me']]],
      ['Most important first', 'P0 alerts, P1 health, P2 payments, P3 messages. Low power or bandwidth: alerts go first, ordinary messages wait.', `${saver} saver · ${crit} critical`, [['layer5', 'Show me']]],
      ['Services that need no internet', 'Harbor Pass verifies IDs with a key already on the island; Brine payments are signed offline and settle later.', `${engine.brine.offlineSigned} payments signed offline`, [['offlineid', 'Offline ID'], ['doublespend', 'Offline payments']]],
      ['Backup channels for warnings', 'App push → SMS → HF radio → rescue boat. Each step needs less infrastructure than the one before.', `Ladder ${ladder}`, [['overdue', 'Show me']]]
    ];
    return `
      <div class="guide-box"><b>Vespera's internet will fail.</b> These are the seven ways VESPERA OS keeps the country working when it does. Press <b>Show me</b> on any layer for a short guided demo on the map.</div>
      ${L.map(([t, d, live, demos], i) => `
        <div class="layer-card">
          <div class="lc-top"><span><span class="lc-n">LAYER ${i + 1}</span><div class="lc-t">${t}</div></span></div>
          <div class="lc-d">${d}</div>
          <div class="lc-live">● ${live}</div>
          <div class="btn-row">${demos.map(([id, label]) => `<button class="act-btn hub" data-demo="${id}">▶ ${label}</button>`).join('')}</div>
        </div>`).join('')}`;
  }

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

  hubsBody() {
    const isl = engine.getIsland(this.hubSel);
    const indep = engine.islands.filter(i => !i.linked).length;
    const disrupted = engine.links.filter(l => l.state === 'disrupted').length;
    const degraded = engine.links.filter(l => l.state === 'degraded').length;
    const tr = engine.trace;
    const opt = (v, cur) => engine.islands.map(i => `<option value="${i.id}" ${i.id === cur ? 'selected' : ''}>${i.name}</option>`).join('');
    const status = !tr ? '' : tr.status === 'delivered' ? '<span class="badge ok">DELIVERED</span>'
      : tr.status === 'waiting' ? '<span class="badge warn">WAITING — NO PATH</span>' : '<span class="badge" style="color:var(--hub);border-color:var(--hub)">IN TRANSIT</span>';
    return `
      <div class="fig-grid">
        <div class="fig-tile ${indep ? 'alert' : ''}"><div class="fig-label">Islands in independent mode</div><div class="fig-val">${indep}</div></div>
        <div class="fig-tile ${disrupted ? 'alert' : ''}"><div class="fig-label">Links disrupted</div><div class="fig-val">${disrupted}<span class="fig-unit">/ ${engine.links.length}</span></div></div>
        <div class="fig-tile"><div class="fig-label">Links degraded</div><div class="fig-val">${degraded}</div></div>
        <div class="fig-tile"><div class="fig-label">Deliveries completed</div><div class="fig-val">${engine.tracesDelivered}</div></div>
      </div>
      <div>
        <div class="sec-title">1 · Choose an island <span class="sec-sub">or click one on the map</span></div>
        <div class="island-pick">${engine.islands.map(i => `<button data-hubsel="${i.id}" class="${i.id === this.hubSel ? 'on' : ''} ${i.linked ? '' : 'indep'}">${i.name}</button>`).join('')}</div>
      </div>
      ${this.hubBanner(isl)}
      ${this.islandActionsHTML(isl)}
      <div class="sig-box">
        <div class="sec-title">2 · Send across the network</div>
        <div class="field-row">
          <label class="field">From hub<select id="send-from">${opt('from', this.sendFrom)}</select></label>
          <label class="field">To hub<select id="send-to">${opt('to', this.sendTo)}</select></label>
        </div>
        <div class="field-row" style="margin-top:7px">
          <label class="field">What<select id="send-kind">
            <option value="message" ${this.sendKind === 'message' ? 'selected' : ''}>Emergency message (radio)</option>
            <option value="supplies" ${this.sendKind === 'supplies' ? 'selected' : ''}>Medical supplies (by sea)</option>
          </select></label>
          <label class="field">&nbsp;<button class="act-btn hub" id="btn-send" style="min-height:36px">Send ➜</button></label>
        </div>
      </div>
      ${tr ? `
      <div class="sig-box">
        <div class="sec-title">${tr.what}: ${engine.getIsland(tr.from).name} → ${engine.getIsland(tr.to).name} ${status}</div>
        ${tr.blocked.length ? `<div class="fig-label" style="margin:4px 0 3px">Normal route (blocked)</div>${this.routeLine(tr.normal, { blocked: true })}` : ''}
        <div class="fig-label" style="margin:8px 0 3px">${tr.blocked.length ? 'Alternative route chosen' : 'Route'}</div>
        ${this.routeLine(tr.path, { hop: tr.hop, done: tr.status === 'delivered' })}
        <div class="why-box" style="margin-top:8px"><b>Why this route:</b> ${tr.why}</div>
        <div class="tl" style="margin-top:8px">${tr.events.slice(-6).map(ev => `<div class="tl-row"><time>${ev.time}</time><span class="tl-dot ${ev.kind}"></span><span>${ev.text}</span></div>`).join('')}</div>
      </div>` : ''}
      ${this.facilityListHTML(isl)}
      <div>
        <div class="sec-title">Disruption & recovery timeline</div>
        <div class="tl">${engine.timeline.length ? engine.timeline.slice(0, 10).map(ev => `<div class="tl-row"><time>${ev.time}</time><span class="tl-dot ${ev.kind}"></span><span>${ev.text}</span></div>`).join('') : '<span style="color:var(--mute);font-size:11.5px">Nothing yet. Put a storm over an island or cut one off to start.</span>'}</div>
      </div>
      <div class="guide-box"><b>How it works:</b> every island runs its own hub, power, water, clinic and market, so a cut-off island keeps working. Hubs talk over radio links; when a link fails, VESPERA OS finds the shortest route over the links that still work. If none exist, the message waits in the hub and leaves the moment a path opens.
        <div class="guide-ex">Try it: Storm over Kestrel → send Velo → Saltmere and watch it go round through Neris and Calder.</div></div>`;
  }

  bindHubControls(el) {
    el.querySelectorAll('[data-hubsel]').forEach(b => b.onclick = () => { this.hubSel = b.dataset.hubsel; this.stage.flyToIsland(this.hubSel); this.renderInspector(); });
    el.querySelectorAll('[data-fac]').forEach(b => b.onclick = () => { this.stage.flyToFacility(b.dataset.fac); this.selectFacility(b.dataset.fac); });
    el.querySelectorAll('[data-isl-act]').forEach(b => b.onclick = () => {
      const id = b.dataset.isl, act = b.dataset.islAct;
      engine.act(act === 'storm' ? 'island.storm' : act === 'cut' ? 'island.cut' : 'island.restore', id);
      if (act !== 'restore') this.stage.flyTo(engine.getIsland(id).x - 500, engine.getIsland(id).y - 300, 330, this.stage.goalSpherical.theta, 0.9);
      this.renderInspector();
    });
    const from = el.querySelector('#send-from'), to = el.querySelector('#send-to'), kind = el.querySelector('#send-kind');
    if (from) from.onchange = () => { this.sendFrom = from.value; };
    if (to) to.onchange = () => { this.sendTo = to.value; };
    if (kind) kind.onchange = () => { this.sendKind = kind.value; };
    const send = el.querySelector('#btn-send');
    if (send) send.onclick = () => {
      if (this.sendFrom === this.sendTo) { engine.emit('tideline', 'nation', 'Pick two different islands to send between', this.sendFrom); return; }
      engine.act('trace.send', { kind: this.sendKind, from: this.sendFrom, to: this.sendTo });
      this.stage.flyTo(0, 10, 640, 0.08, 0.92);
      this.renderInspector();
    };
  }

  renderFacilityInspector(el) {
    const f = engine.facilities.find(x => x.id === this.selectedFacility);
    if (!f) { this.selectedFacility = null; return; }
    const isl = engine.getIsland(f.islandId);
    const st = engine.facilityStatus(f);
    morph(el, `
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
      ${this.islandActionsHTML(isl)}`);
    el.querySelector('#fac-back').onclick = () => { this.selectedFacility = null; this.selectedIsland = this.activeMod === 'hubs' ? null : isl.id; this.renderInspector(); };
    this.bindHubControls(el);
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
        <g style="cursor:pointer" font-family="Sora, sans-serif" font-size="13" font-weight="600">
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
      `<text x="${x}" y="${y}" text-anchor="middle" fill="var(--mute)" font-size="11" font-family="Inter, sans-serif">${count(id)} events sent</text>`).join(''));
    box.querySelectorAll('[data-sm]').forEach(g => g.onclick = () => {
      this.toggleSystemMap(false);
      this.openModule(g.dataset.sm);
    });
  }

  updateTopBar() { updateTopBar(); }
}

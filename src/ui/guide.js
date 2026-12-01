// Tide, the on-screen guide. A small floating sea-drop robot that:
//  - greets people when the app opens and offers a short guided tour,
//  - flies to each part of the screen, highlights it and explains what it does (text + voice),
//  - sits beside the caption during every demo and reads each step aloud.
// Voice uses the browser's built-in speech synthesis (no network needed). It can be muted.

const MASCOT = `
<svg class="tide-svg" viewBox="0 0 120 140" aria-hidden="true">
  <defs>
    <radialGradient id="tideBody" cx="40%" cy="35%" r="70%">
      <stop offset="0%" stop-color="#9FF5EA"/><stop offset="55%" stop-color="#45D6C4"/><stop offset="100%" stop-color="#1B8F8A"/>
    </radialGradient>
    <linearGradient id="tideFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#0E2A33"/><stop offset="100%" stop-color="#06161C"/></linearGradient>
  </defs>
  <ellipse class="tide-shadow" cx="60" cy="134" rx="26" ry="5"/>
  <g class="tide-bob">
    <line x1="60" y1="30" x2="60" y2="12" stroke="#1B8F8A" stroke-width="3" stroke-linecap="round"/>
    <circle class="tide-light" cx="60" cy="10" r="6"/>
    <path class="tide-fin tide-fin-l" d="M22 76 q-16 4 -14 20 q10 -2 18 -10z" fill="#2BB5A8"/>
    <path class="tide-fin tide-fin-r" d="M98 76 q16 4 14 20 q-10 -2 -18 -10z" fill="#2BB5A8"/>
    <path d="M60 26 C88 52 100 70 100 88 a40 40 0 0 1 -80 0 C20 70 32 52 60 26z" fill="url(#tideBody)" stroke="#0E5E5A" stroke-width="2"/>
    <ellipse cx="46" cy="58" rx="8" ry="5" fill="#fff" opacity=".35"/>
    <rect x="32" y="70" width="56" height="34" rx="16" fill="url(#tideFace)"/>
    <g class="tide-eyes"><ellipse cx="48" cy="85" rx="5" ry="6.5" fill="#9FF5EA"/><ellipse cx="72" cy="85" rx="5" ry="6.5" fill="#9FF5EA"/></g>
    <path class="tide-mouth" d="M52 96 q8 6 16 0" stroke="#9FF5EA" stroke-width="2.5" fill="none" stroke-linecap="round"/>
    <circle cx="38" cy="96" r="3" fill="#FF9F8A" opacity=".55"/><circle cx="82" cy="96" r="3" fill="#FF9F8A" opacity=".55"/>
  </g>
</svg>`;

// The tour: what to highlight and what to say about it.
const TOUR = [
  { sel: '.brand', title: 'Welcome to VESPERA OS', text: 'This is the control room of Vespera, an island nation where the internet, electricity and sea travel can all fail. VESPERA OS keeps the country running anyway.' },
  { sel: '.zone-clocks', title: 'Three time zones', text: 'Vespera spans three time zones: West, the Capital and East. Each island runs on its own local time and its own sun.' },
  { sel: '#theme-toggle', title: 'Dark or light', text: 'Switch between the dark and light look of the whole system here.' },
  { sel: '[data-season="dry"]', up: 1, title: 'Dry season or monsoon', text: 'Choose the season. Monsoon brings clouds and cyclones, so you can see how the country copes.' },
  { sel: '[data-speed="1"]', up: 1, title: 'Simulation speed', text: 'Pause time, or speed it up four or twelve times to watch a whole day pass in minutes.' },
  { sel: '#btn-sysmap', title: 'System map', text: 'Opens a diagram of how all nine systems talk to each other.' },
  { sel: '#btn-explain', title: 'Explain mode', text: 'Adds plain labels to the map, such as each island\'s battery and water.' },
  { sel: '#national-status', title: 'National status', text: 'Shows Nominal when everything is fine, and Crisis when an island needs help.' },
  { sel: '#dock', title: 'The nine systems', text: 'Each icon opens one system of the country: network, energy, water, money, identity, islands and safety. Story, at the top, is the best place to start.' },
  { sel: '.tide-explain', title: 'Ask me about any system', text: 'Every system has this button. Press it and I will walk you through that system part by part: what each number means and how to try it.', prep: ui => ui.openModule('story') },
  { sel: '.ch-card', title: 'The nine problems', text: 'Every card is one of Vespera\'s problems. It shows what goes wrong, what the OS does, and live numbers that prove it is working. Press Show me to see it on the map.', prep: ui => ui.openModule('story') },
  { sel: '.mw-bar', title: 'The live 3D map', text: 'This is the whole country, live. Keep the map on the side or on top, make it large or full screen, or hide it.' },
  { sel: '#layer-chips', title: 'Map layers', text: 'Turn map layers on or off: radio links, solar batteries, water, shipping and storms.' },
  { sel: '.tb-seg', title: 'Camera views', text: 'Jump to the whole nation, the capital, or the main harbour.' },
  { sel: '.map-tools', title: 'Map tools', text: 'Paint a storm anywhere with the mouse, clear the skies, or switch to a flat 2D map.' },
  { sel: '.cam-ctl', title: 'Camera controls', text: 'Zoom, rotate and tilt the map. You can also scroll or pinch on the map; only the map zooms, never the page.' },
  { sel: '#stage', title: 'Click any island', text: 'Click an island to see its battery, water, its hub, and what the OS is doing for it. Drag to rotate the view.' },
  { sel: '.mw-demos', title: 'Guided demos', text: 'One click plays each problem as a short story on the map. I will read every step to you.' },
  { sel: null, title: 'You are ready', text: 'Start with problem one, the internet, and press Show me. You can call me again any time by clicking me in the corner.' }
];

// Part-by-part walkthroughs of each system. `sec` finds a panel section by its heading.
const MODULE_TOURS = {
  story: [
    { sel: '.story-howto', title: 'How this page works', text: 'Pick a problem, press Show me, and check the live numbers. That is all you need.' },
    { sel: '.ch-card', title: 'One problem per card', text: 'Each card says what goes wrong on Vespera and what the OS does about it, with a simple picture.' },
    { sel: '.ch-proof', title: 'Live proof', text: 'These numbers come straight from the running simulation. When the OS acts, they change.' },
    { sel: '.ch-actions .act-btn', title: 'Show me', text: 'Plays the problem on the 3D map, step by step, and I read every step aloud.' }
  ],
  nation: [
    { sub: 'status', sel: '.mod-body .fig-grid', title: 'The country in four numbers', text: 'How many islands are on the network, the average battery, the water in reserve, and how much of the money is backed by salt.' },
    { sub: 'status', sec: 'What the OS is doing', title: 'The autopilot', text: 'Every problem the OS is fixing by itself appears here, with each step it took and whether it is still in progress.' },
    { sub: 'status', sec: 'National health map', title: 'Health map', text: 'Each circle is an island. The ring is its battery and the numbers show battery and water. Click an island to inspect it.' },
    { sub: 'status', sec: 'Island health matrix', title: 'All islands side by side', text: 'One row per island with power and water bars, and whether it is linked or running on its own hub.' },
    { sub: 'systems', sec: 'Every system, one line each', title: 'Every system in one line', text: 'A one-line live status for each of the systems. Click one to open it.' },
    { sub: 'log', sec: 'National event log', title: 'Event log', text: 'Everything any system reports, newest first. Click an event to fly to its island.' }
  ],
  layers: [
    { sub: 'layers', sel: '.layer-stack', title: 'Seven layers of defence', text: 'The internet on Vespera is unreliable, so there are seven separate defences. If one fails, the next one takes over.' },
    { sub: 'layers', sel: '.layer-stack .ls-row:nth-child(4)', title: 'Pick a layer', text: 'Click any layer, for example layer four, ferries carry data.', prep: ui => { ui.layerSel = 3; } },
    { sub: 'layers', sel: '.layer-card.big', title: 'What it does, live', text: 'The card explains the layer, shows its live status, and has a Show me button for a demo.' }
  ],
  tideline: [
    { sub: 'live', sel: '.mod-body .fig-grid', title: 'Network at a glance', text: 'Links up, messages delivered, how long delivery takes, and how much is waiting.' },
    { sub: 'live', sec: 'Radio network', title: 'The radio web', text: 'Twelve radio links join the eight islands. Red links are broken; traffic goes around them.' },
    { sub: 'queues', sec: 'Store-and-forward', title: 'Waiting messages', text: 'When an island cannot send, messages wait here, sorted by priority: alerts, health, payments, then ordinary messages.' },
    { sub: 'queues', sec: 'Ferries carrying data', title: 'Ferries as data carriers', text: 'When the radio is down, ferries load the waiting data and carry it to a connected island.' },
    { sub: 'try', sec: 'Break or fix', title: 'Try it yourself', text: 'Cut an island off or put a storm over it, then watch the map and the queues react.' }
  ],
  sunbank: [
    { sub: 'live', sec: 'The sun across three time zones', title: 'Sun in three time zones', text: 'Each zone sees the sun at a different hour, so each island charges at its own time.' },
    { sub: 'live', sec: 'Energy flow', title: 'Where the power goes', text: 'Solar charges the batteries, and the batteries run homes, the hospital, water plants and radio.' },
    { sub: 'live', sec: 'Generation vs demand', title: 'Supply against demand', text: 'This chart compares power made with power used through the day.' },
    { sub: 'islands', sec: 'Where every island sits', title: 'Power modes', text: 'Above 35 percent is normal. Between 18 and 35 is saver mode. Below 18 is critical, and only essential services stay on.' },
    { sub: 'try', sec: 'Pick an island', title: 'Try it yourself', text: 'Pick an island and drag its battery down to see loads switch off and the autopilot respond.' }
  ],
  aqua: [
    { sub: 'live', sec: 'From sea to tap', title: 'From sea to tap', text: 'Seawater becomes drinking water in desalination plants, which need electricity. If any step stops, the chain shows it in red.' },
    { sub: 'live', sec: 'Reservoirs', title: 'Reservoirs', text: 'How full each island\'s water tank is. Below 30 percent the OS sends water by ferry.' },
    { sub: 'try', sec: 'Cause a shortage', title: 'Cause a shortage', text: 'Break an island\'s power to stop its water plant and watch the reservoir fall.' },
    { sub: 'try', sec: 'Respond', title: 'Respond', text: 'Book a water tanker yourself, or let the autopilot do it.' }
  ],
  brine: [
    { sub: 'reserve', sel: '.mod-body .fig-grid', title: 'Money you can trust', text: 'Vespera\'s money, SALT, is backed by real salt. These numbers show the salt in the vaults, the money in circulation, how fully it is backed, and how many payments were signed offline.' },
    { sub: 'reserve', sec: 'Reserve backing', title: 'Backing gauge', text: 'One tonne of salt backs one thousand SALT. At 100 percent or more, every coin is fully backed.' },
    { sub: 'reserve', sec: 'The three salt vaults', title: 'The salt vaults', text: 'Salt dissolves in damp monsoon air. Dehumidifiers seal the vaults, and the autopilot turns them on when humidity passes 72 percent.' },
    { sub: 'payments', sec: 'How a payment travels', title: 'How a payment travels', text: 'A payment is signed on the phone with a digital signature. If there is no connection it waits, or rides a ferry, then settles at the national ledger in Calder.' },
    { sub: 'payments', sec: 'Payments in progress', title: 'Payments on their way', text: 'Every payment that is waiting or travelling, with its signature. Islands trade all day, so this keeps changing.' },
    { sub: 'payments', sec: 'Recently settled', title: 'Settled payments', text: 'Payments the Calder ledger has accepted. The seller is paid.' },
    { sub: 'try', sec: 'Where are you paying', title: 'Make a payment', text: 'Choose an island, cut it off if you like, and pay a local shop. Then open Payments to watch it settle when the route returns.' },
    { sub: 'how', sec: 'The rules', title: 'The rules', text: 'Up to 50 SALT can be spent offline. Each payment carries a number; if the same number is used twice, the second payment is caught and the wallet is frozen.' }
  ],
  pass: [
    { sub: 'pass', sec: 'Harbor Pass', title: 'The digital ID', text: 'This is Lina\'s Harbor Pass: her name, birth year, fishing licence and wallet, each signed by the ministry.' },
    { sub: 'pass', sec: 'Choose what to show', title: 'Share only what is needed', text: 'Lina can hide details, like her birth year, and the rest still verifies. Privacy and trust together.' },
    { sub: 'verify', sec: 'Where is the check', title: 'Where the check happens', text: 'Pick the island where the officer is. It works the same on a cut-off island.' },
    { sub: 'verify', sec: 'How verification works', title: 'How it works offline', text: 'The officer\'s device already holds the ministry\'s public key, so it can check the signature locally in about two milliseconds, with no internet.' },
    { sub: 'verify', sec: 'Check the pass', title: 'Check, or try a forgery', text: 'Verify the pass, or forge the licence. Changing even one character breaks the signature and the pass is rejected.' },
    { sub: 'verify', sec: 'Check history', title: 'Check history', text: 'Every check is logged with the island, time, result and how long it took.' }
  ],
  hubs: [
    { sub: 'status', sel: '.mod-body .fig-grid', title: 'Island hubs', text: 'Every island has its own operations hub. These numbers show how many are running alone and how many links are down.' },
    { sub: 'status', sec: 'Choose an island', title: 'Look inside an island', text: 'Pick an island to see its facilities. When it is cut off, local services keep running and only national services wait.' },
    { sub: 'send', sec: 'What, from where', title: 'Send something', text: 'Send an emergency message by radio or medical supplies by sea between any two islands.' },
    { sub: 'send', sec: 'Watch the route', title: 'Why this route', text: 'The OS explains the route it chose and which parts of the normal route were blocked.' },
    { sub: 'timeline', sec: 'Disruption and recovery', title: 'Timeline', text: 'Every failure, reroute and recovery, in order.' }
  ],
  sentinel: [
    { sub: 'weather', sec: 'Storms and sea lanes', title: 'Storms and sea lanes', text: 'Storms move across the map. Lanes under a storm close, and ferries wait in harbour.' },
    { sub: 'weather', sec: 'Make weather', title: 'Make weather', text: 'Paint a storm yourself or switch to monsoon season to test the country.' },
    { sub: 'rescue', sec: 'Warning escalation ladder', title: 'Warnings that always get through', text: 'App alert, then SMS, then HF radio, then a rescue boat. Each step needs less infrastructure than the last.' },
    { sub: 'rescue', sec: 'Fishing boat Marlin', title: 'Boat tracking', text: 'Boats file a float plan before they sail. If one goes quiet, the search starts at once.' },
    { sub: 'shelters', sec: 'Shelter readiness', title: 'Storm shelters', text: 'How ready each island\'s shelters are before a cyclone arrives.' }
  ]
};
const NAMES = { story: 'the Story page', nation: 'the Overview', layers: 'Resilience', tideline: 'the Network', sunbank: 'Energy', aqua: 'Water', brine: 'Money', pass: 'Identity', hubs: 'the Island hubs', sentinel: 'Safety' };
const findSec = t => [...document.querySelectorAll('.mod-body .psec')].find(x => (x.querySelector('h3') || {}).textContent && x.querySelector('h3').textContent.includes(t)) || null;

export class Guide {
  constructor(ui) {
    this.ui = ui;
    this.i = -1;
    this.mode = 'idle';           // idle | welcome | tour | narrate
    this.speaking = false;
    try { this.muted = localStorage.getItem('vespera-guide-muted') === '1'; } catch (e) { this.muted = false; }
    this.build();
    this.pickVoice();
    if (window.speechSynthesis) window.speechSynthesis.onvoiceschanged = () => this.pickVoice();
    setInterval(() => this.place(), 250);
    window.addEventListener('resize', () => this.place());
    setTimeout(() => this.welcome(), 900);
  }

  build() {
    const host = document.createElement('div');
    host.className = 'tide-host';
    host.innerHTML = `
      <div class="tide-spot" id="tide-spot"></div>
      <div class="tide-bubble" id="tide-bubble" role="dialog" aria-live="polite">
        <div class="tb-head"><span class="tb-name">Tide · your guide</span><span class="tb-count" id="tide-count"></span>
          <button class="tb-icon" id="tide-mute" title="Voice on or off"></button><button class="tb-icon" id="tide-close" title="Close">✕</button></div>
        <div class="tb-title" id="tide-title"></div>
        <div class="tb-text" id="tide-text"></div>
        <div class="tb-actions" id="tide-actions"></div>
      </div>
      <button class="tide-bot" id="tide-bot" aria-label="Tide, your guide: click for the tour">${MASCOT}</button>`;
    document.body.appendChild(host);
    this.el = {
      spot: host.querySelector('#tide-spot'), bubble: host.querySelector('#tide-bubble'), bot: host.querySelector('#tide-bot'),
      title: host.querySelector('#tide-title'), text: host.querySelector('#tide-text'), actions: host.querySelector('#tide-actions'),
      count: host.querySelector('#tide-count'), mute: host.querySelector('#tide-mute'), close: host.querySelector('#tide-close')
    };
    this.el.bot.onclick = () => { if (this.mode === 'idle') this.welcome(true); };
    this.el.close.onclick = () => this.stop();
    this.el.mute.onclick = () => this.setMuted(!this.muted);
    this.el.actions.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      const a = b.dataset.g;
      if (a === 'start') this.startTour();
      else if (a === 'next') this.go(this.i + 1);
      else if (a === 'back') this.go(this.i - 1);
      else if (a === 'skip') this.stop();
      else if (a === 'demo') { this.stop(); this.ui.openModule('story'); this.ui.startScenario('st-net'); }
    });
    window.addEventListener('keydown', e => {
      if (this.mode !== 'tour') return;
      if (e.key === 'ArrowRight') this.go(this.i + 1);
      else if (e.key === 'ArrowLeft') this.go(this.i - 1);
    });
    this.setMuted(this.muted);
  }

  // ---------- voice ----------
  pickVoice() {
    if (!window.speechSynthesis) return;
    const vs = window.speechSynthesis.getVoices();
    const pref = ['Microsoft Aria', 'Microsoft Jenny', 'Microsoft Zira', 'Samantha', 'Google UK English Female', 'Google US English'];
    this.voice = pref.map(n => vs.find(v => v.name.includes(n))).find(Boolean) || vs.find(v => v.lang && v.lang.startsWith('en')) || null;
  }
  say(text, onEnd) {
    this.hush();
    if (this.muted || !window.speechSynthesis) { if (onEnd) this.sayTimer = setTimeout(onEnd, 400); return; }
    const clean = text.replace(/→/g, ' to ').replace(/[^\p{L}\p{N}\s.,:;'’!?()%+\-]/gu, ' ').replace(/\s+/g, ' ').trim();
    // One utterance per sentence: some browser voices stop after ~15 seconds of continuous speech
    const parts = clean.match(/[^.!?]+[.!?]*/g) || [clean];
    const token = (this.token = (this.token || 0) + 1);
    const done = () => {
      if (token !== this.token) return;
      clearTimeout(this.sayTimer);
      this.speaking = false; this.el.bot.classList.remove('talking');
      if (onEnd) onEnd();
    };
    parts.forEach((p, k) => {
      const u = new SpeechSynthesisUtterance(p.trim());
      if (this.voice) u.voice = this.voice;
      u.rate = 1.02; u.pitch = 1.1;
      u.onstart = () => { if (token === this.token) this.el.bot.classList.add('talking'); };
      if (k === parts.length - 1) { u.onend = done; u.onerror = done; }
      window.speechSynthesis.speak(u);
    });
    this.speaking = true;
    // Safety net in case the browser never reports the end of speech
    this.sayTimer = setTimeout(done, 2500 + clean.split(' ').length * 430);
  }
  hush() {
    clearTimeout(this.sayTimer);
    this.token = (this.token || 0) + 1;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    this.speaking = false;
    this.el.bot.classList.remove('talking');
  }
  setMuted(m) {
    this.muted = m;
    try { localStorage.setItem('vespera-guide-muted', m ? '1' : '0'); } catch (e) { /* storage unavailable */ }
    this.el.mute.textContent = m ? '🔇' : '🔊';
    this.el.mute.title = m ? 'Voice is off: click to turn it on' : 'Voice is on: click to mute';
    if (m) this.hush();
  }

  // ---------- welcome and tour ----------
  welcome(again = false) {
    if (this.ui.activeScenario) return;
    this.mode = 'welcome'; this.target = null; this.finder = null;
    this.show('Hi, I\'m Tide!', again
      ? 'Want me to walk you through the screen again? It takes about a minute, and I will read everything aloud.'
      : 'I\'m your guide to VESPERA OS. Can I show you around? It takes about a minute, and I will read everything aloud.',
      `<button class="tb-btn primary" data-g="start">▶ Start the tour</button><button class="tb-btn" data-g="demo">Jump to a demo</button><button class="tb-btn ghost" data-g="skip">Not now</button>`, '');
    this.el.bot.classList.add('wave');
    setTimeout(() => this.el.bot.classList.remove('wave'), 2400);
  }
  startTour() { this.mode = 'tour'; this.steps = TOUR; this.ui.endScenario(); this.go(0); }
  tourModule(id) {
    const steps = MODULE_TOURS[id];
    if (!steps) return;
    this.ui.endScenario();
    this.mode = 'tour';
    this.steps = steps.map(st => ({ ...st, mod: id }));
    this.go(0);
  }
  go(i) {
    const steps = this.steps || TOUR;
    if (i < 0) i = 0;
    if (i >= steps.length) { this.stop(); return; }
    this.i = i;
    const s = steps[i];
    if (s.mod && (this.ui.activeMod !== s.mod || (s.sub && this.ui.sub[s.mod] !== s.sub) || this.ui.selectedIsland || this.ui.selectedFacility)) this.ui.openModule(s.mod, s.sub);
    if (s.prep) { s.prep(this.ui); this.ui.renderInspector(); }
    const find = () => {
      const el = s.sec ? findSec(s.sec) : s.sel ? document.querySelector(s.sel) : null;
      return el && el.offsetParent !== null ? (s.up ? el.parentElement : el) : null;
    };
    this.finder = find;
    this.target = find();
    if (this.target && this.target.closest('.inspector')) this.target.scrollIntoView({ block: 'center', behavior: 'smooth' });
    const last = i === steps.length - 1;
    const isMain = steps === TOUR;
    this.show(s.title, s.text,
      `${i > 0 ? '<button class="tb-btn ghost" data-g="back">← Back</button>' : ''}<button class="tb-btn primary" data-g="next">${last ? 'Finish' : 'Next →'}</button>${last && isMain ? '<button class="tb-btn" data-g="demo">▶ Play problem 1</button>' : last ? '' : '<button class="tb-btn ghost" data-g="skip">Skip</button>'}`,
      `${isMain ? '' : (NAMES[s.mod] || '') + ' · '}${i + 1} / ${steps.length}`);
    this.say(`${s.title}. ${s.text}`);
  }
  stop() {
    this.hush();
    this.mode = 'idle'; this.target = null; this.finder = null;
    this.el.bubble.classList.remove('open');
    this.el.spot.classList.remove('on');
    this.el.bot.classList.remove('flying');
    this.place();
  }
  show(title, text, actions, count) {
    this.el.title.textContent = title;
    this.el.text.textContent = text;
    this.el.actions.innerHTML = actions;
    this.el.count.textContent = count;
    this.el.bubble.classList.add('open');
    this.place();
  }

  // ---------- demo narration ----------
  narrate(sc, st, n) {
    this.mode = 'narrate'; this.target = null; this.finder = null;
    this.el.bubble.classList.remove('open');
    this.el.spot.classList.remove('on');
    this.say(`${n === 0 ? sc.name.replace(/^\d+\s*·\s*/, '') + '. ' : ''}${st.title}. ${st.body}`);
    this.place();
  }
  endNarration() { if (this.mode === 'narrate') { this.hush(); this.mode = 'idle'; this.place(); } }

  // ---------- layout: highlight, bubble and mascot positions ----------
  place() {
    const { spot, bubble, bot } = this.el;
    const W = window.innerWidth, H = window.innerHeight;
    const BW = Math.min(360, W - 24), BOT = 96;
    bot.classList.toggle('mini', this.mode === 'idle');

    if (this.mode === 'idle') {
      // Park in the gap between the open panel and the map, out of the way of content
      const mw = document.getElementById('map-window');
      const mr = mw && mw.offsetParent !== null ? mw.getBoundingClientRect() : null;
      const side = mr && W > 900 && mr.left > 300 && mr.top < 200;
      const big = mr && !side && W > 900 && mr.top < 140 && mr.height > H * 0.7;
      bot.style.left = (side ? mr.left - 70 : big ? mr.right - 150 : W - 84) + 'px';
      bot.style.top = (big ? H - 190 : H - 118) + 'px';
      return;
    }

    if (this.mode === 'narrate') {
      const cap = document.getElementById('caption-card');
      const r = cap && cap.classList.contains('visible') ? cap.getBoundingClientRect() : null;
      if (r && r.width) {
        const x = r.left - BOT - 6 >= 0 ? r.left - BOT - 6 : r.right + 6;
        bot.style.left = Math.min(W - BOT - 6, x) + 'px'; bot.style.top = Math.max(70, r.top) + 'px';
      }
      return;
    }

    // Welcome and tour: highlight the target and place the bubble next to it
    if (this.mode === 'tour' && this.finder) this.target = this.finder();
    const r = this.target ? this.target.getBoundingClientRect() : null;
    if (r && r.width) {
      spot.classList.add('on');
      Object.assign(spot.style, { left: r.left - 6 + 'px', top: r.top - 6 + 'px', width: r.width + 12 + 'px', height: r.height + 12 + 'px' });
    } else spot.classList.remove('on');

    const bh = bubble.offsetHeight || 200;
    let bx, by;
    if (!r) { bx = (W - BW) / 2; by = (H - bh) / 2; }
    else if (r.right + 24 + BW + BOT < W) { bx = r.right + 24 + BOT * 0.6; by = r.top + r.height / 2 - bh / 2; }
    else if (r.left - 24 - BW - BOT > 0) { bx = r.left - 24 - BW; by = r.top + r.height / 2 - bh / 2; }
    else if (r.bottom + 20 + bh < H) { bx = r.left + r.width / 2 - BW / 2; by = r.bottom + 20; }
    else { bx = r.left + r.width / 2 - BW / 2; by = r.top - 20 - bh; }
    bx = Math.max(12, Math.min(W - BW - 12, bx)); by = Math.max(72, Math.min(H - bh - 12, by));
    Object.assign(bubble.style, { left: bx + 'px', top: by + 'px', width: BW + 'px' });

    // The mascot hovers at the bubble's top corner nearest the highlighted part
    let mx = bx - BOT + 14, my = by - 34;
    if (r && r.left > bx + BW / 2) mx = bx + BW - 14;
    if (mx < 4) mx = bx + BW - 14;
    if (mx + BOT > W) mx = bx - BOT + 14;
    if (W < 700) { mx = bx + BW - BOT + 6; my = by - BOT - 6; } // small screens: perch on top of the bubble
    bot.style.left = Math.max(4, Math.min(W - BOT - 4, mx)) + 'px';
    bot.style.top = Math.max(4, my) + 'px';
  }
}

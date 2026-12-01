// VESPERA OS simulation engine: the single source of truth for every view.
// The 3D map, the panels and the log all read this state; the UI changes it only through act().

// Distance from point (px, py) to the segment a-b, in map units.
const segDist = (px, py, ax, ay, bx, by) => {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / l));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
};

// What each kind of facility keeps running on its own, and what it needs the national network for.
export const FACILITY_TYPES = {
  hub:       { label: 'Operations Hub',      local: ['Coordinates island services', 'Local data cache and queue', 'Island emergency command'], external: ['National data sync', 'Inter-island messaging'] },
  hospital:  { label: 'Hospital',            local: ['Emergency care', 'Surgery theatre on priority power', 'Local patient records'], external: ['Specialist tele-consult', 'National health record sync'] },
  clinic:    { label: 'Clinic',              local: ['Primary care', 'First aid and triage', 'Medicine store'], external: ['Referrals to Tamsin hospital'] },
  market:    { label: 'Market',              local: ['Food and essentials sales', 'Offline Brine payments (up to 50 SALT)'], external: ['Payment settlement at Calder', 'Restock orders'] },
  homes:     { label: 'Homes',               local: ['Power from the island microgrid', 'Water from the island reservoir', 'Local alerts'], external: ['Messages to other islands'] },
  school:    { label: 'School',              local: ['Classes with cached lessons'], external: ['New lesson downloads'] },
  police:    { label: 'Police Station',      local: ['Patrol and response', 'HF radio to national command'], external: ['National records lookup'] },
  fire:      { label: 'Fire Station',        local: ['Fire and rescue response'], external: ['Mutual aid from other islands'] },
  gov:       { label: 'Government Office',   local: ['ID checks with the cached key', 'Local permits'], external: ['National registry updates'] },
  solar:     { label: 'Solar Farm',          local: ['Solar generation', 'Battery storage'], external: [] },
  water:     { label: 'Water Works',         local: ['Desalination', 'Reservoir storage'], external: ['Water tanker by ferry'] },
  port:      { label: 'Port',                local: ['Harbour operations', 'Float plans'], external: ['Ferry schedules from Sentinel'] },
  saltworks: { label: 'Salt Works',          local: ['Salt harvest and storage'], external: ['Reserve audit at Calder'] },
  relay:     { label: 'Radio Relay Mast',    local: ['Relays radio for neighbouring islands'], external: ['Backbone traffic'] }
};

const FACILITY_PLAN = {
  saltmere:   ['homes', 'market', 'clinic', 'saltworks', 'homes', 'solar', 'water'],
  brackwater: ['homes', 'market', 'clinic', 'saltworks', 'solar', 'water'],
  kestrel:    ['relay', 'homes', 'clinic', 'solar', 'water'],
  calder:     ['gov', 'hospital', 'homes', 'market', 'school', 'police', 'fire', 'homes', 'solar', 'water'],
  tamsin:     ['hospital', 'homes', 'market', 'solar', 'water'],
  orrin:      ['school', 'homes', 'market', 'clinic', 'solar', 'water'],
  neris:      ['market', 'homes', 'clinic', 'police', 'market', 'homes', 'solar', 'water'],
  velo:       ['homes', 'clinic', 'market', 'solar', 'water']
};

// Places every island's facilities: the hub on the summit, the port on the east coast,
// everything else on two rings around the hub. Offsets are in map units from the island centre.
function buildFacilities(islands) {
  const list = [];
  for (const isl of islands) {
    const plan = FACILITY_PLAN[isl.id] || [];
    const name = t => t === 'hospital' && isl.isHospital ? `${isl.name} National Hospital` : `${isl.name} ${FACILITY_TYPES[t].label}`;
    list.push({ id: `${isl.id}-hub`, islandId: isl.id, type: 'hub', name: name('hub'), dx: 0, dz: 0 });
    list.push({ id: `${isl.id}-port`, islandId: isl.id, type: 'port', name: name('port'), dx: isl.radius * 0.86, dz: isl.radius * 0.18 });
    const seen = {};
    plan.forEach((t, i) => {
      seen[t] = (seen[t] || 0) + 1;
      const ang = 0.9 + (i / plan.length) * Math.PI * 1.75;
      const rad = isl.radius * (i % 2 ? 0.6 : 0.4);
      list.push({ id: `${isl.id}-${t}-${seen[t]}`, islandId: isl.id, type: t, name: name(t) + (seen[t] > 1 ? ' II' : ''), dx: Math.cos(ang) * rad, dz: Math.sin(ang) * rad });
    });
  }
  return list;
}

const toHex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');

export class VesperaEngine {
  constructor() {
    this.listeners = [];
    this.time = { central: 11.2, season: 'dry', speed: 1 };
    this.tickCount = 0;
    this.log = [];
    this.busCounts = { 'weather->tideline': 3, 'weather->sentinel': 2, 'sunbank->tideline': 1, 'sunbank->aqua': 1, 'sunbank->brine': 1, 'tideline->brine': 4, 'sentinel->aqua': 1 };

    this.islands = [
      { id: 'saltmere',   name: 'Saltmere',   x: 135, y: 235, zone: -1, pop: 14200, role: 'Salt ponds & western port', radius: 46, battery: 78, mode: 'normal', gen: 4.8, demand: 3.1, water: 76, desalOn: true, queue: 0, linked: true, humidity: 48, saltTonnes: 420, dehumsOn: false, fault: false, shelter: 88, hasSalt: true },
      { id: 'brackwater', name: 'Brackwater', x: 225, y: 420, zone: -1, pop: 9600,  role: 'Fishing harbour & salt flats', radius: 40, battery: 72, mode: 'normal', gen: 3.4, demand: 2.3, water: 70, desalOn: true, queue: 0, linked: true, humidity: 52, saltTonnes: 310, dehumsOn: false, fault: false, shelter: 80, hasSalt: true },
      { id: 'calder',     name: 'Calder',     x: 470, y: 280, zone: 0,  pop: 42500, role: 'Capital, national ledger & vault', radius: 58, battery: 86, mode: 'normal', gen: 11.2, demand: 8.6, water: 84, desalOn: true, queue: 0, linked: true, humidity: 46, saltTonnes: 680, dehumsOn: true, fault: false, shelter: 94, isCapital: true, hasSalt: true },
      { id: 'kestrel',    name: 'Kestrel',    x: 455, y: 120, zone: 0,  pop: 4100,  role: 'Northern radio relay ridge', radius: 34, battery: 82, mode: 'normal', gen: 2.6, demand: 1.4, water: 72, desalOn: true, queue: 0, linked: true, humidity: 44, saltTonnes: 0, dehumsOn: false, fault: false, shelter: 76 },
      { id: 'tamsin',     name: 'Tamsin',     x: 545, y: 445, zone: 0,  pop: 11800, role: 'National hospital island', radius: 42, battery: 88, mode: 'normal', gen: 5.5, demand: 4.2, water: 82, desalOn: true, queue: 0, linked: true, humidity: 50, saltTonnes: 0, dehumsOn: false, fault: false, shelter: 96, isHospital: true },
      { id: 'orrin',      name: 'Orrin',      x: 725, y: 165, zone: 1,  pop: 8400,  role: 'Terraced farms & sea school', radius: 40, battery: 84, mode: 'normal', gen: 4.1, demand: 2.5, water: 78, desalOn: true, queue: 0, linked: true, humidity: 45, saltTonnes: 0, dehumsOn: false, fault: false, shelter: 84 },
      { id: 'neris',      name: 'Neris',      x: 775, y: 345, zone: 1,  pop: 16300, role: 'Eastern market town & depot', radius: 44, battery: 79, mode: 'normal', gen: 5.8, demand: 4.1, water: 74, desalOn: true, queue: 0, linked: true, humidity: 49, saltTonnes: 0, dehumsOn: false, fault: false, shelter: 82 },
      { id: 'velo',       name: 'Velo',       x: 890, y: 245, zone: 1,  pop: 3200,  role: 'Remote eastern outpost', radius: 32, battery: 68, mode: 'normal', gen: 2.1, demand: 1.5, water: 66, desalOn: true, queue: 0, linked: true, humidity: 51, saltTonnes: 0, dehumsOn: false, fault: false, shelter: 72 }
    ];

    this.links = [
      { a: 'saltmere', b: 'brackwater', up: true, load: 0.32 },
      { a: 'saltmere', b: 'kestrel',    up: true, load: 0.44 },
      { a: 'saltmere', b: 'calder',     up: true, load: 0.58 },
      { a: 'brackwater', b: 'calder',   up: true, load: 0.40 },
      { a: 'brackwater', b: 'tamsin',   up: true, load: 0.25 },
      { a: 'kestrel', b: 'calder',      up: true, load: 0.51 },
      { a: 'kestrel', b: 'orrin',       up: true, load: 0.36 },
      { a: 'calder', b: 'tamsin',       up: true, load: 0.48 },
      { a: 'calder', b: 'neris',        up: true, load: 0.62 },
      { a: 'orrin', b: 'neris',         up: true, load: 0.30 },
      { a: 'orrin', b: 'velo',          up: true, load: 0.22 },
      { a: 'neris', b: 'velo',          up: true, load: 0.38 }
    ];

    this.lanes = [
      { id: 'l1', a: 'saltmere', b: 'calder',     risk: 'open' },
      { id: 'l2', a: 'brackwater', b: 'calder',   risk: 'open' },
      { id: 'l3', a: 'calder', b: 'tamsin',       risk: 'open' },
      { id: 'l4', a: 'calder', b: 'neris',        risk: 'open' },
      { id: 'l5', a: 'neris', b: 'velo',          risk: 'open' },
      { id: 'l6', a: 'orrin', b: 'neris',         risk: 'open' },
      { id: 'l7', a: 'saltmere', b: 'brackwater', risk: 'open' },
      { id: 'l8', a: 'brackwater', b: 'tamsin',   risk: 'open' },
      { id: 'l9', a: 'tamsin', b: 'neris',        risk: 'open' },
      { id: 'l10', a: 'kestrel', b: 'calder',     risk: 'open' },
      { id: 'l11', a: 'kestrel', b: 'orrin',      risk: 'open' },
      { id: 'l12', a: 'orrin', b: 'velo',         risk: 'open' },
      { id: 'l13', a: 'saltmere', b: 'kestrel',   risk: 'open' }
    ];

    this.ferries = [
      { name: 'Gull',    laneId: 'l1', a: 'saltmere',   b: 'calder', pos: 0.35, dir: 1, held: false, cargo: 0, water: false },
      { name: 'Tern',    laneId: 'l2', a: 'brackwater', b: 'calder', pos: 0.65, dir: -1, held: false, cargo: 0, water: false },
      { name: 'Petrel',  laneId: 'l3', a: 'calder',     b: 'tamsin', pos: 0.50, dir: 1, held: false, cargo: 0, water: false },
      { name: 'Osprey',  laneId: 'l4', a: 'calder',     b: 'neris',  pos: 0.28, dir: 1, held: false, cargo: 0, water: false },
      { name: 'Skua',    laneId: 'l5', a: 'neris',      b: 'velo',   pos: 0.20, dir: 1, held: false, cargo: 0, water: false }
    ];

    this.packets = [];
    this.storms = [];
    this.boats = [
      { name: 'Marlin', x: 245, y: 505, home: 'brackwater', crew: 4, lost: false, saved: false, rescueX: 225, rescueY: 420, rescueActive: false }
    ];

    this.tideline = { delivered: 184, onFerries: 0, medianMs: 0, latencies: [], throughput: [24,26,28,25,30,32,29,31,34,30,28,33] };
    // Brine money supply: 1 tonne of reserve salt backs 1,000 SALT.
    this.circulation = 1410000;
    this.brine = {
      settled: 142, offlineSigned: 4, conflicts: 0, backing: 100,
      txs: [
        { id: 'tx-101', wallet: 'VP-884A', merchant: 'Calder Spice Co', amount: 18, nonce: 17, island: 'Calder', status: 'settled', sig: '3045022100a8f1...9c4e' },
        { id: 'tx-102', wallet: 'VP-312C', merchant: 'Saltmere Dock', amount: 32, nonce: 9, island: 'Saltmere', status: 'settled', sig: '304402207b2d...11a9' }
      ],
      conflictPair: null
    };
    this.sentinel = {
      ladder: [
        { step: 1, name: 'App Push', req: 'Tideline Backbone', state: 'standby' },
        { step: 2, name: 'SMS Relay', req: 'Any Radio Link', state: 'standby' },
        { step: 3, name: 'HF Radio Broadcast', req: 'Hub Battery Only', state: 'standby' },
        { step: 4, name: 'Rescue Launch', req: 'Harbour Crew & Vessel', state: 'standby' }
      ]
    };

    this.pass = {
      holder: 'Lina Marrow', role: 'Licensed Fisher', island: 'Saltmere',
      claims: [
        { key: 'name', label: 'Full Name', value: 'Lina Marrow', hidden: false },
        { key: 'birth', label: 'Birth Year', value: '1994', hidden: false },
        { key: 'licence', label: 'Fishing Licence', value: 'VSP-FSH-4409', hidden: false },
        { key: 'wallet', label: 'Brine Wallet', value: 'VP-312C-99A1', hidden: false }
      ],
      forged: false, verified: null, verifyMs: 0, keyFp: 'generating…',
      cryptoKey: null, signatures: {}, sigHex: {}
    };
    this.facilities = buildFacilities(this.islands);
    // Store-and-forward queues: waiting bundles per island by priority [P0 alerts, P1 health, P2 payments, P3 messages]
    this.islands.forEach(i => { i.qp = [0, 0, 0, 0]; i.qAcc = 0; i.drainAcc = 0; i.genset = false; i.fuel = 100; });
    this.pops = [];
    this.hist = [];          // 24-hour energy history: { h, gen, dem, bat } sampled through the day
    this.brine.pending = []; // offline-signed payments waiting to reach the Calder ledger
    this.brine.recent = [];  // recently settled payments
    this.pass.history = [];  // identity checks: where, when, result
    this.pass.checkIsland = 'velo';          // short "delivered" pop-ups shown on the 3D map
    this.links.forEach(l => { l.state = 'active'; l.restoredAt = 0; });
    this.timeline = [];      // disruption and recovery timeline shown in the Hubs module
    this.trace = null;       // the message or supply run currently being routed
    this.traceVersion = 0;   // bumps whenever the planned route changes (the 3D overlay redraws)
    this.tracesDelivered = 0;
    // Autopilot: the OS detects problems and acts on its own (ships batteries and water,
    // sends ferries to collect stranded messages, broadcasts alerts by HF radio).
    this.autopilotOn = true;
    this.stats = { saltSeals: 0, saltSaved: 0, medDeliveries: 0, hf: 0, batteryBanks: 0, waterRuns: 0, reroutes: 0, rescues: 0, forgeries: 0, ferryPayments: 0, trades: 0 };
    this.responses = [];
    this.respSeq = 0;
    this.apAcc = 0;
    this.ferries.forEach(f => { f.home = f.laneId; f.mission = null; });
    this.initCrypto();
    this.emit('core', 'nation', 'VESPERA OS initialized — 8 islands online across 3 time zones', 'calder');
  }

  async initCrypto() {
    try {
      if (window.crypto && window.crypto.subtle) {
        this.pass.cryptoKey = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
        for (const c of this.pass.claims) {
          const data = new TextEncoder().encode(c.key + ':' + c.value);
          const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.pass.cryptoKey.privateKey, data);
          this.pass.signatures[c.key] = sig;
          this.pass.sigHex[c.key] = toHex(sig);
        }
        const spki = await crypto.subtle.exportKey('spki', this.pass.cryptoKey.publicKey);
        const fp = toHex(await crypto.subtle.digest('SHA-256', spki)).slice(0, 12).toUpperCase();
        this.pass.keyFp = 'ECDSA-P256:' + fp.match(/.{4}/g).join(':');
      }
    } catch (e) { /* Fallback to deterministic verification if subtle crypto is restricted */ }
  }

  async verifyPass() {
    const t0 = performance.now();
    let ok = !this.pass.forged;
    try {
      if (this.pass.cryptoKey && window.crypto && window.crypto.subtle) {
        for (const c of this.pass.claims) {
          if (c.hidden) continue;
          const val = (c.key === 'licence' && this.pass.forged) ? 'VSP-FSH-9999-FORGED' : c.value;
          const data = new TextEncoder().encode(c.key + ':' + val);
          const valid = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, this.pass.cryptoKey.publicKey, this.pass.signatures[c.key], data);
          if (!valid) ok = false;
        }
      }
    } catch (e) { ok = !this.pass.forged; }
    this.pass.verifyMs = Math.max(1.2, +(performance.now() - t0).toFixed(1));
    this.pass.verified = ok;
    if (!ok) this.stats.forgeries++;
    const where = this.getIsland(this.pass.checkIsland || 'velo');
    this.pass.history.unshift({ time: this.formatClock(where.zone), island: where.name, ok, ms: this.pass.verifyMs, offline: !where.linked, forged: this.pass.forged, shown: this.pass.claims.filter(c => !c.hidden).length });
    if (this.pass.history.length > 8) this.pass.history.pop();
    this.emit('pass', 'nation', ok ? `Harbor Pass verified offline (${this.pass.verifyMs} ms)` : 'Harbor Pass REJECTED — forged licence signature', 'velo');
    return ok;
  }

  // Signs a Brine payment with the national test key so the double-spend demo shows real signatures.
  async signTx(tx) {
    try {
      if (this.pass.cryptoKey) {
        const data = new TextEncoder().encode([tx.wallet, tx.merchant, tx.amount, tx.nonce].join('|'));
        const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, this.pass.cryptoKey.privateKey, data);
        tx.sig = toHex(sig);
        return tx;
      }
    } catch (e) { /* signature shown as unavailable */ }
    tx.sig = 'unavailable';
    return tx;
  }

  // Hours until an island's taps run dry while desalination is paused (null when it is running).
  tapsDryHours(isl) {
    if (isl.desalOn) return null;
    const perHour = 0.45 / 0.055; // water % lost per in-game hour
    return Math.max(0, (isl.water - 8) / perHour);
  }

  // Shortest path over radio links that are up (breadth-first search). Returns island ids or null.
  route(fromId, toId) {
    const prev = { [fromId]: null };
    const queue = [fromId];
    while (queue.length) {
      const cur = queue.shift();
      if (cur === toId) break;
      for (const lk of this.links) {
        if (!lk.up) continue;
        const nxt = lk.a === cur ? lk.b : lk.b === cur ? lk.a : null;
        if (nxt && !(nxt in prev)) { prev[nxt] = cur; queue.push(nxt); }
      }
    }
    if (!(toId in prev)) return null;
    const path = [];
    for (let n = toId; n; n = prev[n]) path.unshift(n);
    return path;
  }

  addTimeline(kind, text) {
    this.timeline.unshift({ time: this.formatClock(0), kind, text });
    if (this.timeline.length > 30) this.timeline.pop();
  }

  // Facility status: what keeps running on the island and what needs the national network.
  facilityStatus(f) {
    const isl = this.getIsland(f.islandId);
    const meta = FACILITY_TYPES[f.type];
    let state = 'ok', label = isl.linked ? 'Running · connected' : 'Running locally · independent mode';
    if (f.type === 'water' && !isl.desalOn) { state = 'degraded'; label = 'Desalination paused · battery critical'; }
    else if (isl.mode === 'critical' && ['school', 'market', 'saltworks'].includes(f.type)) { state = 'degraded'; label = 'Reduced hours · battery critical'; }
    else if (f.type === 'hub' && !isl.linked) label = 'Independent mode · coordinating locally';
    return {
      state, label,
      local: meta.local,
      external: meta.external.map(name => ({ name, available: isl.linked }))
    };
  }

  // Dijkstra shortest path over radio links or sea lanes. usable(edge) decides which edges count.
  shortestPath(edges, fromId, toId, usable) {
    const dist = { [fromId]: 0 }, prev = {}, done = new Set();
    while (true) {
      let cur = null;
      for (const id in dist) if (!done.has(id) && (cur === null || dist[id] < dist[cur])) cur = id;
      if (cur === null) return null;
      if (cur === toId) break;
      done.add(cur);
      for (const e of edges) {
        if (!usable(e)) continue;
        const nxt = e.a === cur ? e.b : e.b === cur ? e.a : null;
        if (!nxt || done.has(nxt)) continue;
        const a = this.getIsland(e.a), b = this.getIsland(e.b);
        const nd = dist[cur] + Math.hypot(a.x - b.x, a.y - b.y);
        if (dist[nxt] === undefined || nd < dist[nxt]) { dist[nxt] = nd; prev[nxt] = cur; }
      }
    }
    const path = [];
    for (let n = toId; n !== undefined; n = prev[n]) path.unshift(n);
    return { path, length: dist[toId] };
  }

  edgeBetween(edges, a, b) { return edges.find(e => (e.a === a && e.b === b) || (e.a === b && e.b === a)); }

  // Plain-language reason an edge is unusable.
  blockReason(e, sea) {
    const a = this.getIsland(e.a), b = this.getIsland(e.b);
    if (!sea && (a.cutOff || b.cutOff)) return `${(a.cutOff ? a : b).name} is cut off`;
    let best = null, bd = Infinity;
    for (const st of this.storms) {
      const d = segDist(st.x, st.y, a.x, a.y, b.x, b.y);
      if (d < bd) { bd = d; best = st; }
    }
    if (!best) return 'link unavailable';
    const near = this.islands.reduce((m, i) => Math.hypot(i.x - best.x, i.y - best.y) < Math.hypot(m.x - best.x, m.y - best.y) ? i : m);
    return `storm over ${near.name}`;
  }

  names(path) { return path.map(id => this.getIsland(id).name).join(' → '); }
  routeText(path) { return path.length > 1 ? this.names(path) : `straight to ${this.getIsland(path[0]).name}`; }

  // Starts a message (over radio links, hub to hub) or a medical supply run (over sea lanes).
  sendTrace(kind, fromId, toId) {
    if (fromId === toId) return;
    const sea = kind === 'supplies';
    const edges = sea ? this.lanes : this.links;
    const usable = sea ? (e => e.risk !== 'closed') : (e => e.up);
    const normal = this.shortestPath(edges, fromId, toId, () => true);
    const alt = this.shortestPath(edges, fromId, toId, usable);
    const blocked = [];
    if (normal) for (let i = 0; i < normal.path.length - 1; i++) {
      const e = this.edgeBetween(edges, normal.path[i], normal.path[i + 1]);
      if (e && !usable(e)) blocked.push({ a: e.a, b: e.b, reason: this.blockReason(e, sea) });
    }
    const what = sea ? 'Medical supplies' : 'Emergency message';
    const via = sea ? 'sea lanes' : 'radio links';
    let why;
    if (!alt) why = `No working ${via} reach ${this.getIsland(toId).name} right now. The ${sea ? 'cargo waits in port' : 'message is stored in the hub queue'} at ${this.getIsland(fromId).name} and leaves the moment a path opens.`;
    else if (!blocked.length) why = `The normal route is clear: ${this.names(alt.path)}, ${alt.path.length - 1} hop${alt.path.length > 2 ? 's' : ''} over working ${via}.`;
    else {
      const extra = Math.round((alt.length / normal.length - 1) * 100);
      why = `The normal route ${this.names(normal.path)} is blocked at ${blocked.map(b => `${this.getIsland(b.a).name}–${this.getIsland(b.b).name} (${b.reason})`).join(', ')}. VESPERA OS chose ${this.names(alt.path)} instead: the shortest route that uses only working ${via}, ${alt.path.length - 1} hops, ${extra}% longer.`;
    }
    this.trace = {
      kind, sea, what, from: fromId, to: toId,
      normal: normal ? normal.path : [], blocked,
      path: alt ? alt.path : [fromId], hop: 0, t: 0, at: fromId,
      status: alt ? 'in-transit' : 'waiting', why,
      startedAt: performance.now(), deliveredAt: 0, reroutes: 0, events: []
    };
    this.traceVersion++;
    const tr = this.trace;
    this.traceEvent(`${what} sent: ${this.getIsland(fromId).name} hub → ${this.getIsland(toId).name} hub`);
    if (blocked.length) this.traceEvent(`Normal route blocked: ${[...new Set(blocked.map(b => b.reason))].join(', ')}`, 'down');
    if (alt) this.traceEvent(blocked.length ? `Alternative route chosen: ${this.names(alt.path)}` : `Route: ${this.names(alt.path)}`, 'route');
    else { this.traceEvent(`No path: held at ${this.getIsland(fromId).name} (store-and-forward)`, 'down'); this.emit('tideline', 'nation', `${what} stored at ${this.getIsland(fromId).name} hub — no working path yet`, fromId, { level: 'major', icon: '⏸' }); }
    this.emit('tideline', 'nation', tr.why.split('.')[0], toId);
  }

  traceEvent(text, kind = 'info') {
    const tr = this.trace;
    tr.events.push({ time: this.formatClock(0), text, kind });
    this.addTimeline(kind, text);
  }

  // Moves the traced message or ship one step; reroutes if a link fails on the way.
  stepTrace(dt) {
    const tr = this.trace;
    if (!tr || tr.status === 'delivered') return;
    const edges = tr.sea ? this.lanes : this.links;
    const usable = tr.sea ? (e => e.risk !== 'closed') : (e => e.up);
    if (tr.status === 'waiting') {
      const alt = this.shortestPath(edges, tr.at, tr.to, usable);
      if (alt) {
        tr.path = alt.path; tr.hop = 0; tr.t = 0; tr.status = 'in-transit'; this.traceVersion++;
        this.traceEvent(`Path reopened from ${this.getIsland(tr.at).name}: ${this.names(alt.path)}`, 'up');
      }
      return;
    }
    const a = tr.path[tr.hop], b = tr.path[tr.hop + 1];
    const e = this.edgeBetween(edges, a, b);
    if (!e || !usable(e)) {
      const alt = this.shortestPath(edges, a, tr.to, usable);
      tr.at = a; tr.reroutes++;
      if (alt) {
        tr.path = alt.path; tr.hop = 0; tr.t = 0;
        this.traceEvent(`${this.getIsland(a).name}–${this.getIsland(b).name} failed mid-route; rerouted: ${this.names(alt.path)}`, 'route');
      } else {
        tr.status = 'waiting';
        this.emit('tideline', 'nation', `${tr.what} held at ${this.getIsland(a).name} hub — no working path, it will leave when one opens`, a, { level: 'major', icon: '⏸' });
        this.traceEvent(`${this.getIsland(a).name}–${this.getIsland(b).name} failed; held at ${this.getIsland(a).name} hub until a path opens`, 'down');
      }
      this.traceVersion++;
      return;
    }
    tr.t += dt / (tr.sea ? 2.4 : 1.3);
    if (tr.t >= 1) {
      tr.hop++; tr.t = 0; tr.at = tr.path[tr.hop];
      if (tr.hop >= tr.path.length - 1) {
        tr.status = 'delivered';
        tr.deliveredAt = performance.now();
        this.tracesDelivered++; if (this.trace && this.trace.sea) this.stats.medDeliveries++;
        const secs = ((tr.deliveredAt - tr.startedAt) / 1000).toFixed(1);
        this.traceEvent(`Delivered to ${this.getIsland(tr.to).name} hub · ${tr.path.length - 1} hops · ${secs} s${tr.reroutes ? ` · rerouted ${tr.reroutes}×` : ''}`, 'up');
        this.emit('tideline', 'nation', `${tr.what} delivered to ${this.getIsland(tr.to).name} hub — received`, tr.to, { level: 'major', icon: '✅' });
        this.addPop(tr.to, `✅ ${tr.what} received`, '#FFD166');
      } else {
        this.traceEvent(`Passed through ${this.getIsland(tr.at).name} hub`);
      }
    }
  }

  // A citizen pays a merchant. The payment is signed on the island (real ECDSA) and settles
  // at the Calder ledger as soon as the island has a working route there.
  async makePayment(fromId, amount, merchant, auto = false) {
    const isl = this.getIsland(fromId);
    const tx = { auto, wallet: 'VP-' + Math.floor(1000 + Math.random() * 9000), merchant, amount, nonce: Math.floor(10 + Math.random() * 80), island: isl.name, islandId: isl.id, status: 'pending', signedAt: this.formatClock(isl.zone) };
    await this.signTx(tx);
    this.brine.pending.push(tx);
    this.brine.offlineSigned++;
    this.stats.trades++;
    const online = !!this.route(isl.id, 'calder');
    if (auto) return;
    this.emit('brine', 'tideline', `${amount} SALT paid to ${merchant} on ${isl.name} — signed ${online ? 'and sent to Calder' : 'offline, waiting for a route to Calder'}`, isl.id, { level: 'major', icon: '🧂' });
    this.addPop(isl.id, `🧂 ${amount} SALT signed`, '#F2EFE6');
  }

  settlePayments() {
    for (let i = this.brine.pending.length - 1; i >= 0; i--) {
      const tx = this.brine.pending[i];
      if (tx.onFerry) { tx.waiting = false; continue; }
      const path = tx.islandId === 'calder' ? ['calder'] : this.route(tx.islandId, 'calder');
      tx.waiting = !path;
      if (!path) continue;
      tx.age = (tx.age || 0) + 1;
      if (tx.age < 40) continue; // short visible trip across the network
      tx.status = 'settled'; tx.settledAt = this.formatClock(0); tx.via = path;
      this.brine.pending.splice(i, 1);
      this.brine.recent.unshift(tx);
      if (this.brine.recent.length > 6) this.brine.recent.pop();
      this.brine.settled++;
      if (!tx.auto) this.emit('brine', 'nation', `Payment of ${tx.amount} SALT from ${tx.island} settled on the Calder ledger${tx.viaFerry ? ` (carried by ferry ${tx.viaFerry})` : ''}`, 'calder', { level: 'major', icon: '✅' });
      this.addPop('calder', `✅ ${tx.amount} SALT settled`, '#F2EFE6');
    }
  }

  on(fn) { this.listeners.push(fn); }
  // opts.level 'major' makes the UI show a prominent notification; opts.icon is shown beside it.
  emit(source, target, text, islandId, opts = {}) {
    const evt = { source, target, text, islandId: islandId || 'calder', time: this.formatClock(0), level: opts.level || 'info', icon: opts.icon || '' };
    this.log.unshift(evt);
    if (this.log.length > 40) this.log.pop();
    const k = `${source}->${target}`;
    this.busCounts[k] = (this.busCounts[k] || 0) + 1;
    for (const fn of this.listeners) fn(evt);
  }

  getIsland(id) { return this.islands.find(i => i.id === id); }
  formatClock(offset) {
    let h = (this.time.central + offset + 24) % 24;
    const hh = Math.floor(h), mm = Math.floor((h - hh) * 60);
    return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  act(type, payload) {
    if (type === 'season.set') {
      this.time.season = payload;
      this.emit('sentinel', 'sunbank', `Season switched to ${payload.toUpperCase()}`, 'calder');
      if (payload === 'monsoon' && this.storms.length === 0) this.act('storm.paint', { x: 240, y: 270, r: 95, cyclone: true });
    } else if (type === 'speed.set') {
      this.time.speed = payload;
    } else if (type === 'storm.paint') {
      this.storms.push({ x: payload.x, y: payload.y, r: payload.r || 85, vx: payload.vx ?? 5.5, vy: payload.vy ?? 0.6, rot: 0, cyclone: !!payload.cyclone });
      if (this.storms.length > 6) this.storms.shift();
      this.emit('sentinel', 'tideline', `Storm cell spawned at (${Math.round(payload.x)}, ${Math.round(payload.y)})`, 'saltmere');
    } else if (type === 'storm.clear') {
      this.storms = [];
      this.emit('sentinel', 'nation', 'Skies cleared — all weather advisories lifted', 'calder');
    } else if (type === 'brine.seal') {
      const isl = this.getIsland(payload);
      if (isl) {
        isl.dehumsOn = !isl.dehumsOn;
        this.emit('brine', 'sunbank', `${isl.name} salt warehouse dehumidifiers ${isl.dehumsOn ? 'ON' : 'OFF'}`, isl.id);
      }
    } else if (type === 'island.storm') {
      const isl = this.getIsland(payload);
      this.storms = this.storms.filter(s => !(s.parked && s.island === payload));
      this.storms.push({ x: isl.x, y: isl.y, r: isl.radius * 2.1, vx: 0, vy: 0, rot: 0, cyclone: true, parked: true, island: payload });
      if (this.storms.length > 6) this.storms.shift();
      this.emit('sentinel', 'tideline', `Severe storm parked over ${isl.name}`, isl.id);
      this.addTimeline('info', `Severe storm over ${isl.name}`);
    } else if (type === 'island.cut') {
      const isl = this.getIsland(payload);
      isl.cutOff = true;
      this.addTimeline('info', `Operator cut ${isl.name} off from the national network`);
    } else if (type === 'island.restore') {
      const isl = this.getIsland(payload);
      isl.cutOff = false;
      this.storms = this.storms.filter(s => Math.hypot(s.x - isl.x, s.y - isl.y) > isl.radius * 2);
      this.addTimeline('info', `${isl.name}: storm cleared and connection restored`);
    } else if (type === 'island.battery') {
      const isl = this.getIsland(payload.id);
      isl.battery = Math.max(5, Math.min(100, payload.value));
    } else if (type === 'island.fault') {
      const isl = this.getIsland(payload);
      isl.fault = !isl.fault;
      if (isl.fault) isl.battery = Math.min(isl.battery, 30); else isl.battery = Math.max(isl.battery, 70);
      this.emit('sunbank', 'nation', `${isl.name} solar inverter ${isl.fault ? 'FAULT — generation lost' : 'repaired — generation back'}`, isl.id, { level: 'major', icon: isl.fault ? '⚡' : '☀' });
    } else if (type === 'aqua.tanker') {
      const isl = this.getIsland(payload);
      const f = this.ferries.find(x => x.b === isl.id && !x.water) || this.ferries.find(x => x.a === isl.id && !x.water);
      if (!f) {
        this.emit('aqua', 'nation', `No ferry serves ${isl.name} directly — tanker cannot be booked`, isl.id, { level: 'major', icon: '💧' });
      } else {
        f.water = true; f.waterTo = isl.id;
        this.emit('aqua', 'sentinel', `Water tanker booked on ferry ${f.name} → ${isl.name} (+38% reservoir on arrival)`, isl.id, { level: 'major', icon: '💧' });
        this.addTimeline('route', `Water tanker on ferry ${f.name} heading to ${isl.name}`);
      }
    } else if (type === 'brine.pay') {
      this.makePayment(payload.from, payload.amount, payload.merchant);
    } else if (type === 'alert.send') {
      this.sendAlert(payload);
    } else if (type === 'queue.seed') {
      const isl = this.getIsland(payload.id);
      for (let i = 0; i < payload.n; i++) this.addBundle(isl);
    } else if (type === 'trace.send') {
      this.sendTrace(payload.kind, payload.from, payload.to);
    } else if (type === 'autopilot.toggle') {
      this.autopilotOn = !this.autopilotOn;
      this.emit('core', 'nation', `Autopilot ${this.autopilotOn ? 'ON: the OS will respond to problems on its own' : 'OFF: problems are only reported'}`, 'calder', { level: 'major', icon: this.autopilotOn ? '🤖' : '⏸' });
    } else if (type === 'sentinel.floatplan') {
      const b = this.boats[0];
      b.lost = false; b.saved = false; b.rescueActive = false; b.x = 245; b.y = 505; b.rescueX = 225; b.rescueY = 420;
      this.emit('sentinel', 'nation', 'Float plan filed for fishing vessel Marlin (4 crew)', 'brackwater');
    }
  }

  // A ferry reaching harbour unloads the data bundles it carries and picks up bundles
  // from islands that have no working radio link (the ferry acts as a "data mule").
  // ---------- store-and-forward queue helpers ----------
  syncQueue(isl) { isl.queue = isl.qp.reduce((s, v) => s + v, 0); }
  addBundle(isl, pri) {
    if (pri === undefined) { const r = Math.random(); pri = r < 0.06 ? 0 : r < 0.2 ? 1 : r < 0.55 ? 2 : 3; }
    if (isl.queue < 60) isl.qp[pri]++;
    this.syncQueue(isl);
  }
  // Removes up to n bundles, highest priority first, never below maxPri. Returns how many.
  takeBundles(isl, n, maxPri = 3) {
    let took = 0;
    for (let p = 0; p <= maxPri && took < n; p++) {
      const k = Math.min(isl.qp[p], n - took);
      isl.qp[p] -= k; took += k;
    }
    this.syncQueue(isl);
    return took;
  }
  // What an island may send right now, from its power mode
  sendPolicy(isl) {
    if (!isl.linked) return { maxPri: -1, rate: 0, text: 'No working link: everything waits (ferries may carry it)' };
    if (isl.mode === 'critical') return { maxPri: 1, rate: 0.8, text: 'Critical power: only P0 alerts and P1 health records are sent; the rest waits safely' };
    if (isl.mode === 'saver') return { maxPri: 3, rate: 1.4, text: 'Saver power: everything is sent, more slowly, alerts and health first' };
    return { maxPri: 3, rate: 2.2, text: 'Normal: all priorities sent, P0 first' };
  }
  addPop(islandId, text, color = '#7BDC8A') {
    this.pops.push({ islandId, text, color, t0: performance.now() });
    if (this.pops.length > 8) this.pops.shift();
  }
  // Sends an emergency alert from an island: P0 jumps the queue and goes even on critical power.
  sendAlert(islandId) {
    const isl = this.getIsland(islandId);
    if (isl.linked) {
      this.tideline.delivered++;
      this.emit('tideline', 'nation', `P0 emergency alert from ${isl.name} sent immediately — it jumps every queue, even on ${isl.mode} power`, isl.id, { level: 'major', icon: '🚨' });
      this.addPop(isl.id, '🚨 P0 alert sent', '#FF6A48');
    } else {
      this.addBundle(isl, 0);
      this.emit('tideline', 'nation', `P0 alert from ${isl.name} queued first in line — no working link yet`, isl.id, { level: 'major', icon: '🚨' });
    }
  }

  ferryDock(f, islandId) {
    const isl = this.getIsland(islandId);
    if (!isl) return;
    if (f.water && islandId === (f.waterTo || f.b)) {
      isl.water = Math.min(95, isl.water + 38); f.water = false; f.waterTo = null;
      this.emit('aqua', 'nation', `Ferry ${f.name} delivered a water tanker to ${isl.name} — reservoir +38%`, isl.id, { level: 'major', icon: '💧' });
      this.addPop(isl.id, '💧 Water tanker delivered', '#6AA6FF');
    }
    if (f.cargo > 0 && isl.linked) {
      this.tideline.delivered += f.cargo;
      this.tideline.ferryDelivered = (this.tideline.ferryDelivered || 0) + f.cargo;
      this.emit('tideline', 'nation', `Ferry ${f.name} delivered ${f.cargo} data bundles at ${isl.name} — the messages reach people`, isl.id, { level: 'major', icon: '✉' });
      this.addPop(isl.id, `✉ ${f.cargo} messages delivered by ferry ${f.name}`, '#7BDC8A');
      this.addTimeline('up', `Ferry ${f.name} delivered ${f.cargo} bundles at ${isl.name}`);
      const dr = f.cargoFrom && this.responses.find(x => x.key === 'data-' + f.cargoFrom);
      if (dr) this.respStep(dr, `Ferry ${f.name} delivered ${f.cargo} messages at ${isl.name}: they are on the network and reach people now`);
      // Signed payments that rode the ferry continue from this harbour to the Calder ledger
      this.brine.pending.filter(t => t.onFerry === f.name).forEach(t => { t.onFerry = null; t.islandId = isl.id; t.viaFerry = f.name; this.stats.ferryPayments++; });
      f.cargo = 0; f.cargoFrom = null;
    }
    if (!isl.linked && isl.queue >= 1 && f.cargo < 40) {
      const load = this.takeBundles(isl, f.mission && f.mission.kind === 'data' ? 40 - f.cargo : Math.min(10, 40 - f.cargo), 3);
      const txs = this.brine.pending.filter(t => t.islandId === isl.id && !t.onFerry);
      txs.forEach(t => { t.onFerry = f.name; });
      f.cargo += load; f.cargoFrom = isl.id;
      this.emit('tideline', 'nation', `Radio is down on ${isl.name}: ferry ${f.name} loaded ${load} data bundles and carries them by sea`, isl.id, { level: 'major', icon: '⛴' });
      this.addPop(isl.id, `⛴ ${load} bundles loaded on ${f.name}`, '#45D6C4');
      this.addTimeline('route', `Ferry ${f.name} loaded ${load} bundles at ${isl.name}`);
    }
    if (f.mission) this.missionDock(f, isl);
  }

  // ---------- Autopilot ----------
  // A response is one problem the OS is handling: what it saw, each step it took, and its status.
  respond(key, isl, icon, problem) {
    let r = this.responses.find(x => x.key === key && x.status !== 'done');
    if (!r) {
      r = { id: ++this.respSeq, key, island: isl.id, icon, problem, status: 'active', at: this.formatClock(isl.zone), steps: [] };
      this.responses.unshift(r);
      if (this.responses.length > 40) this.responses.pop();
    }
    r.problem = problem;
    return r;
  }
  respStep(r, text) { if (!r.steps.includes(text)) r.steps.push(text); if (r.steps.length > 7) r.steps.shift(); }
  finishResponse(key, text) {
    const r = this.responses.find(x => x.key === key && x.status !== 'done');
    if (r) { r.status = 'done'; this.respStep(r, text); r.doneAt = this.formatClock(0); }
  }
  missionFor(key) { return this.ferries.find(f => f.mission && f.mission.key === key); }
  seaPath(from, to) { return from === to ? { path: [from], length: 0 } : this.shortestPath(this.lanes, from, to, l => l.risk !== 'closed'); }

  // Plans a sea route [start, ..., (via), ..., target] for a ferry from the harbour it is heading to.
  planRoute(start, stops) {
    let path = [start], len = 0, cur = start;
    for (const s of stops) {
      const p = this.seaPath(cur, s);
      if (!p) return null;
      path = path.concat(p.path.slice(1)); len += p.length; cur = s;
    }
    return { path, len };
  }

  // Picks the free ferry that can finish the job soonest and gives it the mission.
  dispatchFerry(kind, targetId, key, viaId = null) {
    let best = null;
    for (const f of this.ferries) {
      if (f.mission && f.mission.kind !== 'return') continue;
      if (f.water || f.held) continue;
      const start = f.dir > 0 ? f.b : f.a;
      const plan = this.planRoute(start, viaId ? [viaId, targetId] : [targetId]);
      if (!plan) continue;
      const ln = this.lanes.find(l => l.id === f.laneId);
      const toStart = ln ? Math.hypot(this.getIsland(ln.a).x - this.getIsland(ln.b).x, this.getIsland(ln.a).y - this.getIsland(ln.b).y) * (f.dir > 0 ? 1 - f.pos : f.pos) : 0;
      const total = plan.len + toStart;
      if (!best || total < best.total) best = { f, plan, total };
    }
    if (!best) return null;
    const f = best.f;
    f.mission = { kind, to: targetId, via: viaId, path: best.plan.path, idx: 0, key, loaded: !viaId };
    return f;
  }

  // Moves a ferry onto the lane between two islands, sitting in harbour at `fromId`.
  putOnLane(f, fromId, toId) {
    const ln = this.edgeBetween(this.lanes, fromId, toId);
    if (!ln) return false;
    f.laneId = ln.id; f.a = ln.a; f.b = ln.b;
    if (ln.a === fromId) { f.pos = 0; f.dir = 1; } else { f.pos = 1; f.dir = -1; }
    return true;
  }

  missionDock(f, isl) {
    const m = f.mission;
    const what = { power: 'battery bank', water: 'water tanks', data: 'message pickup' }[m.kind];
    if (m.kind !== 'return') {
      if (!m.loaded && isl.id === m.via) {
        m.loaded = true;
        if (m.kind === 'power') { isl.battery = Math.max(20, isl.battery - 12); this.addPop(isl.id, `🔋 Battery bank loaded on ${f.name}`, '#FFD166'); }
        if (m.kind === 'water') { isl.water = Math.max(20, isl.water - 10); this.addPop(isl.id, `💧 Water tanks filled on ${f.name}`, '#6AA6FF'); }
        const r = this.responses.find(x => x.key === m.key && x.status !== 'done');
        if (r) this.respStep(r, `Ferry ${f.name} loaded the ${what} at ${isl.name} and is sailing on`);
      }
      if (isl.id === m.to && m.loaded) {
        const tgt = isl;
        if (m.kind === 'power') {
          tgt.battery = Math.min(100, tgt.battery + 35); tgt.fuel = 100; this.stats.batteryBanks++;
          this.emit('sunbank', 'nation', `Autopilot: ferry ${f.name} delivered a battery bank and generator fuel to ${tgt.name}, battery +35%`, tgt.id, { level: 'major', icon: '🔋' });
          this.addPop(tgt.id, `🔋 +35% battery delivered by ${f.name}`, '#FFD166');
          this.finishResponse(m.key, `Battery bank delivered by ferry ${f.name}: ${tgt.name} is back to ${Math.round(tgt.battery)}%`);
        } else if (m.kind === 'water') {
          tgt.water = Math.min(95, tgt.water + 38); this.stats.waterRuns++;
          this.emit('aqua', 'nation', `Autopilot: ferry ${f.name} delivered water to ${tgt.name}, reservoir +38%`, tgt.id, { level: 'major', icon: '💧' });
          this.addPop(tgt.id, `💧 +38% water delivered by ${f.name}`, '#6AA6FF');
          this.finishResponse(m.key, `Water delivered by ferry ${f.name}: reservoir at ${Math.round(tgt.water)}%`);
        } else if (m.kind === 'data') {
          const r = this.responses.find(x => x.key === m.key && x.status !== 'done');
          if (r) this.respStep(r, `Trip ${r.trips || 1}: ferry ${f.name} collected ${f.cargo} messages; it delivers them at the first connected harbour`);
        }
        // Job done: head back to the home route
        const home = this.lanes.find(l => l.id === f.home);
        const pa = this.seaPath(isl.id, home.a), pb = this.seaPath(isl.id, home.b);
        const back = !pa ? pb : !pb ? pa : (pa.length <= pb.length ? pa : pb);
        f.mission = back ? { kind: 'return', path: back.path, idx: 0, key: null, homeEnd: back.path[back.path.length - 1] } : null;
        if (back && back.path.length === 1) { this.putOnLane(f, isl.id, isl.id === home.a ? home.b : home.a); f.mission = null; return; }
        if (!back) return;
      }
    } else if (isl.id === m.homeEnd) {
      const home = this.lanes.find(l => l.id === f.home);
      this.putOnLane(f, isl.id, isl.id === home.a ? home.b : home.a);
      f.mission = null;
      return;
    }
    // Continue to the next harbour on the planned route; re-plan if the route closed.
    const mm = f.mission;
    let i = mm.path.indexOf(isl.id, mm.idx);
    if (i < 0) i = mm.path.indexOf(isl.id);
    let next = mm.path[i + 1];
    const lane = next && this.edgeBetween(this.lanes, isl.id, next);
    if (!next || !lane || lane.risk === 'closed') {
      const stops = mm.kind === 'return' ? [mm.homeEnd] : (!mm.loaded ? [mm.via, mm.to] : [mm.to]);
      const plan = this.planRoute(isl.id, stops);
      if (!plan || plan.path.length < 2) return; // nothing open: wait in harbour, try again next arrival
      mm.path = plan.path; i = 0; next = plan.path[1];
      const r = mm.key && this.responses.find(x => x.key === mm.key && x.status !== 'done');
      this.stats.reroutes++;
      if (r) this.respStep(r, `Sea lane closed: ferry ${f.name} re-routed ${this.names(plan.path)}`);
    }
    mm.idx = i + 1;
    this.putOnLane(f, isl.id, next);
  }

  waitReason(isl) {
    const open = this.lanes.some(l => (l.a === isl.id || l.b === isl.id) && l.risk !== 'closed');
    return open ? 'All ferries are busy; the next free ferry will be sent automatically'
      : `Every sea lane into ${isl.name} is closed by the storm; a ferry leaves the moment one reopens`;
  }

  autopilot() {
    for (const isl of this.islands) {
      // 1. Critical power: shed loads at once, then ship a battery bank from the healthiest island
      const pk = 'power-' + isl.id;
      if (isl.mode === 'critical' && !this.missionFor(pk)) {
        const r = this.respond(pk, isl, '🔋', `${isl.name} battery critical (${Math.round(isl.battery)}%)`);
        this.respStep(r, 'Shed non-essential loads: desalination and dehumidifiers paused; hospital, clinic, radio hub and lights stay on');
        if (!isl.genset && isl.fuel > 5) {
          isl.genset = true;
          this.respStep(r, `Backup generator started at the ${isl.name} hub: +${(isl.demand * 1.2).toFixed(1)} MW straight away (fuel ${Math.round(isl.fuel)}%)`);
          this.emit('sunbank', 'nation', `Autopilot: ${isl.name} battery critical, so the backup generator started (+${(isl.demand * 1.2).toFixed(1)} MW)`, isl.id, { level: 'major', icon: '🤖' });
          this.addPop(isl.id, '⚙ Backup generator started', '#FFD166');
        }
        const donors = this.islands.filter(d => d.id !== isl.id && d.mode === 'normal' && d.battery >= 45 && d.battery - isl.battery >= 25)
          .map(d => ({ d, p: this.seaPath(d.id, isl.id) })).filter(x => x.p).sort((a, b) => a.p.length - b.p.length);
        const f = donors.length ? this.dispatchFerry('power', isl.id, pk, donors[0].d.id) : null;
        if (f) {
          r.status = 'active';
          this.respStep(r, `Ferry ${f.name} dispatched: collect a battery bank at ${donors[0].d.name}, then sail ${this.routeText(f.mission.path)}`);
          this.emit('sunbank', 'nation', `Autopilot: ${isl.name} at ${Math.round(isl.battery)}%: ferry ${f.name} sent with a battery bank from ${donors[0].d.name}`, isl.id, { level: 'major', icon: '🤖' });
          this.addPop(isl.id, `🤖 Battery bank on the way (${f.name})`, '#FFD166');
        } else if (donors.length) { this.respStep(r, this.waitReason(isl)); r.status = isl.genset ? 'active' : 'waiting'; }
        else { this.respStep(r, 'No other island has spare charge to ship right now, so the generator carries the essential loads until the battery recovers'); r.status = isl.genset ? 'active' : 'waiting'; }
      } else if (isl.mode === 'normal' && !isl.genset && !this.missionFor(pk)) this.finishResponse(pk, `${isl.name} power recovered (${Math.round(isl.battery)}%)`);

      // 2. Low water: send a water tanker from the island with the most water
      const wk = 'water-' + isl.id;
      if (isl.water < 30 && !this.missionFor(wk) && !this.ferries.some(f => f.water && f.waterTo === isl.id)) {
        const r = this.respond(wk, isl, '💧', `${isl.name} water low (${Math.round(isl.water)}%)`);
        const donors = this.islands.filter(d => d.id !== isl.id && d.water >= 55)
          .map(d => ({ d, p: this.seaPath(d.id, isl.id) })).filter(x => x.p).sort((a, b) => a.p.length - b.p.length);
        const f = donors.length ? this.dispatchFerry('water', isl.id, wk, donors[0].d.id) : null;
        if (f) {
          r.status = 'active';
          this.respStep(r, `Ferry ${f.name} dispatched: fill water tanks at ${donors[0].d.name}, then sail ${this.routeText(f.mission.path)}`);
          this.emit('aqua', 'nation', `Autopilot: ${isl.name} water at ${Math.round(isl.water)}%: ferry ${f.name} sent with water from ${donors[0].d.name}`, isl.id, { level: 'major', icon: '🤖' });
        } else { r.status = 'waiting'; this.respStep(r, this.waitReason(isl)); }
      } else if (isl.water >= 30 && !this.missionFor(wk)) this.finishResponse(wk, `${isl.name} water back above the danger line`);

      // 3. Cut off: emergency alerts go out at once by HF radio (needs only the hub battery)
      const hk = 'hf-' + isl.id;
      if (!isl.linked && isl.qp[0] > 0) {
        const n = isl.qp[0];
        isl.qp[0] = 0; this.syncQueue(isl);
        this.tideline.delivered += n; this.stats.hf += n;
        const r = this.respond(hk, isl, '📻', `${isl.name} cut off: emergency alerts cannot use the radio network`);
        const first = !r.hf;
        r.hf = (r.hf || 0) + n;
        r.steps = [`HF radio broadcast has sent ${r.hf} P0 emergency alert${r.hf > 1 ? 's' : ''} directly, without the network; it keeps doing so while ${isl.name} is cut off`];
        if (first) this.emit('sentinel', 'nation', `Autopilot: ${isl.name} is cut off, so emergency alerts now go out by HF radio broadcast`, isl.id, { level: 'major', icon: '📻' });
        this.addPop(isl.id, `📻 HF broadcast: ${n} alert${n > 1 ? 's' : ''} sent`, '#FF6A48');
      } else if (isl.linked) this.finishResponse(hk, 'Radio network back: alerts use normal links again');

      // 5. Monsoon humidity dissolving the salt reserve: switch on the vault dehumidifiers
      const sk = 'salt-' + isl.id;
      if (isl.hasSalt && isl.humidity > 72 && !isl.dehumsOn) {
        isl.wetT = (isl.wetT || 0) + 1;
        if (isl.wetT >= 5 && isl.mode !== 'critical') {
          isl.dehumsOn = true; isl.wetT = 0; this.stats.saltSeals++;
          const r = this.respond(sk, isl, '🧂', `${isl.name} salt vault: humidity ${Math.round(isl.humidity)}% is dissolving the reserve`);
          this.respStep(r, `Vault dehumidifiers switched on at ${isl.name}: humidity drops below the 72% danger line and the salt stops dissolving`);
          r.status = 'done';
          this.emit('brine', 'nation', `Autopilot: ${isl.name} salt vault sealed against monsoon humidity`, isl.id, { level: 'major', icon: '🧂' });
          this.addPop(isl.id, '🧂 Salt vault sealed', '#EEF3EC');
        }
      } else isl.wetT = 0;

      // 4. Cut off with messages piling up: keep sending ferries to collect them until the radio is back
      const dk = 'data-' + isl.id;
      if (!isl.linked && (isl.queue >= 8 || this.responses.some(x => x.key === dk && x.status !== 'done'))) {
        const r = this.respond(dk, isl, '⛴', `${isl.name} cut off from the radio network: messages carried by ferry`);
        if (!this.missionFor(dk) && isl.queue >= 8) {
          const f = this.dispatchFerry('data', isl.id, dk);
          if (f) {
            r.status = 'active'; r.trips = (r.trips || 0) + 1;
            this.respStep(r, `Trip ${r.trips}: ferry ${f.name} sent for ${Math.round(isl.queue)} waiting messages, route ${this.routeText(f.mission.path)}`);
            if (r.trips === 1) this.emit('tideline', 'nation', `Autopilot: ferry ${f.name} sent to collect ${Math.round(isl.queue)} stranded messages from ${isl.name}`, isl.id, { level: 'major', icon: '🤖' });
            this.addPop(isl.id, `🤖 Ferry ${f.name} coming for the messages`, '#45D6C4');
          } else { r.status = 'waiting'; this.respStep(r, this.waitReason(isl)); }
        }
      } else if (isl.linked && !this.missionFor(dk)) {
        const r = this.responses.find(x => x.key === dk && x.status !== 'done');
        if (r) this.finishResponse(dk, `Radio link back: the remaining queue is sending over radio, alerts first`);
      }
    }
  }

  step(dt) {
    if (this.time.speed === 0) return;
    const sDt = dt * this.time.speed;
    this.tickCount++;
    this.time.central = (this.time.central + sDt * 0.055) % 24;

    // Move storms
    for (let i = this.storms.length - 1; i >= 0; i--) {
      const st = this.storms[i];
      st.x += st.vx * sDt;
      st.y += st.vy * sDt;
      st.rot += sDt * (st.cyclone ? 1.4 : 0.7);
      if (st.x > 1120 || st.x < -120) this.storms.splice(i, 1);
    }

    // Radio links: down if a storm sits on the link or an operator cut an end island off.
    // States: active, degraded (storm nearby or an end island low on power), disrupted, restored.
    const nowMs = performance.now();
    for (const lk of this.links) {
      const a = this.getIsland(lk.a), b = this.getIsland(lk.b);
      let hit = false, near = false;
      for (const st of this.storms) {
        const d = segDist(st.x, st.y, a.x, a.y, b.x, b.y);
        if (d < st.r * 0.7) hit = true;
        else if (d < st.r * 1.25) near = true;
      }
      const cut = a.cutOff || b.cutOff;
      const up = !hit && !cut;
      if (lk.up && !up) {
        lk.up = false;
        const why = cut ? `${(a.cutOff ? a : b).name} cut off` : 'storm';
        this.emit('sentinel', 'tideline', `Radio link ${a.name}–${b.name} disrupted (${why})`, a.id);
        this.addTimeline('down', `Link ${a.name}–${b.name} disrupted (${why})`);
      } else if (!lk.up && up) {
        lk.up = true;
        lk.restoredAt = nowMs;
        this.emit('tideline', 'nation', `Radio link ${a.name}–${b.name} restored`, a.id);
        this.addTimeline('up', `Link ${a.name}–${b.name} restored`);
      }
      lk.state = !lk.up ? 'disrupted'
        : (nowMs - lk.restoredAt < 5000 ? 'restored'
        : ((near || a.mode !== 'normal' || b.mode !== 'normal') ? 'degraded' : 'active'));
    }

    // Update islands (solar, battery, mode, water, humidity, connectivity)
    for (const isl of this.islands) {
      const localH = (this.time.central + isl.zone + 24) % 24;
      const sunElev = Math.max(0, Math.sin(((localH - 6) / 12) * Math.PI));
      let cloud = this.time.season === 'monsoon' ? 0.55 : 0.95;
      let stormNear = false;
      for (const st of this.storms) {
        const d = Math.hypot(isl.x - st.x, isl.y - st.y);
        if (d < st.r * 1.3) { cloud *= 0.25; stormNear = true; }
      }
      isl.gen = isl.fault ? 0 : +(sunElev * isl.demand * 4 * cloud).toFixed(1);
      const extraLoad = isl.dehumsOn ? 0.7 : 0;
      // Load shedding: saver mode drops street lights, critical keeps only essential services
      const shed = isl.mode === 'critical' ? 0.5 : isl.mode === 'saver' ? 0.8 : 1;
      // Backup diesel generator at the hub (started by the autopilot when the battery is critical)
      if (isl.genset) {
        isl.fuel = Math.max(0, isl.fuel - sDt * 0.5);
        if (isl.fuel <= 0 || isl.battery >= 45) {
          isl.genset = false;
          this.finishResponse('power-' + isl.id, isl.fuel <= 0 ? `Generator out of fuel at ${isl.name}` : `${isl.name} battery back to ${Math.round(isl.battery)}%: backup generator stopped to save fuel`);
        }
      }
      const genset = isl.genset ? +(isl.demand * 1.2).toFixed(1) : 0;
      const netPower = isl.gen + genset - (isl.demand * shed + extraLoad);
      isl.battery = Math.max(5, Math.min(100, isl.battery + (netPower / isl.demand) * sDt * 0.155)); // bigger islands have bigger batteries

      const prevMode = isl.mode;
      isl.mode = isl.battery < 18 ? 'critical' : (isl.battery < 35 ? 'saver' : 'normal');
      if (isl.mode !== prevMode) {
        this.emit('sunbank', 'tideline', `${isl.name} power entered ${isl.mode.toUpperCase()} (${Math.round(isl.battery)}%)`, isl.id);
        if (isl.mode === 'saver' && isl.dehumsOn) {
          isl.dehumsOn = false;
          this.emit('sunbank', 'brine', `${isl.name} salt dehumidifiers shed — saver mode`, isl.id);
        }
        if (isl.mode === 'critical') {
          isl.desalOn = false; isl.dehumsOn = false;
          this.emit('sunbank', 'aqua', `${isl.name} desalination paused — critical battery`, isl.id);
        } else if (isl.mode === 'normal') {
          isl.desalOn = true;
        }
      }

      // Water dynamics
      const wDelta = (isl.desalOn && !isl.desalBroken) ? 0.12 : -0.45;
      isl.water = Math.max(8, Math.min(100, isl.water + wDelta * sDt));

      // Connectivity check
      const hasUpLink = this.links.some(l => l.up && (l.a === isl.id || l.b === isl.id));
      if (isl.linked && !hasUpLink) {
        isl.independentSince = this.formatClock(isl.zone);
        this.emit('tideline', 'nation', `Radio lost on ${isl.name}: hub in independent mode, messages now stored and forwarded`, isl.id, { level: 'major', icon: '📡' });
        this.addTimeline('down', `${isl.name} hub in independent mode: local services running, national sync paused`);
      } else if (!isl.linked && hasUpLink) {
        this.emit('tideline', 'nation', `${isl.name} back online — sending ${Math.round(isl.queue)} waiting bundles, alerts first`, isl.id, { level: 'major', icon: '📶' });
        if (isl.queue >= 1) this.addPop(isl.id, `📶 ${Math.round(isl.queue)} waiting messages released`, '#7BDC8A');
        this.addTimeline('up', `${isl.name} hub reconnected, syncing ${Math.round(isl.queue)} queued bundles`);
      }
      isl.linked = hasUpLink;
      // Store-and-forward: new bundles pile up while an island cannot send them all;
      // the send policy drains them in priority order (P0 first) as power and links allow.
      const pol = this.sendPolicy(isl);
      if (!hasUpLink || isl.mode === 'critical') {
        isl.qAcc += sDt * 0.5;
        while (isl.qAcc >= 1) { isl.qAcc -= 1; this.addBundle(isl); }
        if (!hasUpLink && Math.random() < 0.02 * sDt) this.brine.offlineSigned++;
      }
      if (pol.maxPri >= 0 && isl.queue > 0) {
        isl.drainAcc += sDt * pol.rate;
        const n = Math.floor(isl.drainAcc);
        if (n > 0) {
          isl.drainAcc -= n;
          const sent = this.takeBundles(isl, n, pol.maxPri);
          this.tideline.delivered += sent;
        }
      }

      // Salt humidity
      isl.humidity = Math.min(96, Math.max(35, (this.time.season === 'monsoon' ? 82 : 46) + (stormNear ? 14 : 0) - (isl.dehumsOn ? 22 : 0)));
      if (isl.hasSalt) {
        if (isl.humidity > 72) isl.saltTonnes = Math.max(80, isl.saltTonnes - sDt * 0.12);
        else if (this.time.season === 'dry') isl.saltTonnes = Math.min(800, isl.saltTonnes + sDt * 0.04);
      }
    }

    // Update Sea Lanes & Ferries
    for (const ln of this.lanes) {
      const a = this.getIsland(ln.a), b = this.getIsland(ln.b);
      let risk = 'open';
      for (const st of this.storms) {
        const d = segDist(st.x, st.y, a.x, a.y, b.x, b.y);
        if (d < st.r * 0.7) risk = 'closed';
        else if (d < st.r * 1.2 && risk !== 'closed') risk = 'caution';
      }
      ln.risk = risk;
    }
    for (const f of this.ferries) {
      const ln = this.lanes.find(l => l.id === f.laneId);
      f.held = ln && ln.risk === 'closed';
      if (!f.held) {
        f.pos += f.dir * sDt * (f.mission ? 0.05 : 0.032); // ferries on a mission make a priority run
        if (f.pos >= 1 || f.pos <= 0) {
          const at = f.pos >= 1 ? f.b : f.a;
          if (f.pos >= 1) { f.pos = 1; f.dir = -1; } else { f.pos = 0; f.dir = 1; }
          this.ferryDock(f, at); // may move the ferry onto another lane
        }
      }
    }

    // Spawn packets between random linked islands and route them hop by hop
    if (this.packets.length < 42 && Math.random() < 0.35) {
      const src = this.islands[Math.floor(Math.random() * this.islands.length)];
      const dst = this.islands[Math.floor(Math.random() * this.islands.length)];
      const path = src !== dst ? this.route(src.id, dst.id) : null;
      if (path && path.length > 1) {
        const kinds = ['P0', 'P1', 'P2', 'P3', 'P3', 'P2'];
        this.packets.push({ path, hop: 0, from: path[0], to: path[1], t: 0, kind: kinds[Math.floor(Math.random() * kinds.length)], born: performance.now() });
      } else if (src !== dst) {
        this.addBundle(src, ['P0', 'P1', 'P2', 'P3'].indexOf(['P0', 'P1', 'P2', 'P3', 'P3', 'P2'][Math.floor(Math.random() * 6)])); // no route: the bundle waits on the island
      }
    }
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const pk = this.packets[i];
      const lk = this.links.find(l => (l.a === pk.from && l.b === pk.to) || (l.b === pk.from && l.a === pk.to));
      if (!lk || !lk.up) { // link died mid-flight: the bundle falls back into the sender's queue
        const isl = this.getIsland(pk.from);
        this.addBundle(isl, Number(pk.kind.slice(1)));
        this.packets.splice(i, 1);
        continue;
      }
      pk.t += sDt * 0.24;
      if (pk.t >= 1) {
        pk.hop++;
        if (pk.hop >= pk.path.length - 1) {
          this.packets.splice(i, 1);
          this.tideline.delivered++;
          this.tideline.latencies.push(performance.now() - pk.born);
          if (this.tideline.latencies.length > 40) this.tideline.latencies.shift();
        } else {
          pk.from = pk.path[pk.hop]; pk.to = pk.path[pk.hop + 1]; pk.t = 0;
        }
      }
    }
    const lat = [...this.tideline.latencies].sort((x, y) => x - y);
    this.tideline.medianMs = lat.length ? Math.round(lat[Math.floor(lat.length / 2)]) : 0;
    this.tideline.onFerries = this.ferries.reduce((s, f) => s + f.cargo, 0);
    const tonnes = this.islands.reduce((s, isl) => s + (isl.hasSalt ? isl.saltTonnes : 0), 0);
    this.brine.backing = Math.round((tonnes * 1000 / this.circulation) * 100);

    // Boat rescue movement
    const b = this.boats[0];
    if (b.rescueActive) {
      b.rescueX += (b.x - b.rescueX) * Math.min(1, sDt * 0.35);
      b.rescueY += (b.y - b.rescueY) * Math.min(1, sDt * 0.35);
      if (!b.saved && Math.hypot(b.x - b.rescueX, b.y - b.rescueY) < 4) {
        b.saved = true; this.stats.rescues++;
        this.emit('sentinel', 'nation', `Rescue launch reached fishing boat ${b.name}: all ${b.crew} crew safe`, b.home, { level: 'major', icon: '🛟' });
        this.addPop(b.home, `🛟 ${b.name}: ${b.crew} crew rescued`, '#7BDC8A');
      }
    }

    this.stepTrace(dt);

    // Everyday trade across the islands: salt, fish and food bought and sold in SALT
    this.tradeAcc = (this.tradeAcc || 0) + sDt;
    if (this.tradeAcc >= 6) {
      this.tradeAcc = 0;
      const buyer = this.islands[Math.floor(Math.random() * this.islands.length)];
      const goods = ['Salt Co-op', 'Fish Market', 'Grain Store', 'Fuel Depot'][Math.floor(Math.random() * 4)];
      this.makePayment(buyer.id, [5, 8, 12, 20][Math.floor(Math.random() * 4)], `${buyer.name} ${goods}`, true);
    }
    this.apAcc += sDt;
    if (this.autopilotOn && this.apAcc >= 1) { this.apAcc = 0; this.autopilot(); }

    this.settlePayments();
    if (this.tickCount % 20 === 0) {
      this.hist.push({ h: this.time.central, gen: this.islands.reduce((s, i) => s + i.gen, 0), dem: this.islands.reduce((s, i) => s + i.demand + (i.dehumsOn ? 0.7 : 0), 0), bat: this.islands.reduce((s, i) => s + i.battery, 0) / 8 });
      if (this.hist.length > 120) this.hist.shift();
    }
    if (this.tickCount % 30 === 0) {
      const activeLinks = this.links.filter(l => l.up).length;
      this.tideline.throughput.push(Math.max(4, Math.round(activeLinks * 2.6 + (Math.random() * 5 - 2))));
      if (this.tideline.throughput.length > 16) this.tideline.throughput.shift();
    }
  }
}

export const engine = new VesperaEngine();

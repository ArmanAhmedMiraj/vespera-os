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
    this.islands.forEach(i => { i.qp = [0, 0, 0, 0]; i.qAcc = 0; i.drainAcc = 0; });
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
        this.tracesDelivered++;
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
  async makePayment(fromId, amount, merchant) {
    const isl = this.getIsland(fromId);
    const tx = { wallet: 'VP-' + Math.floor(1000 + Math.random() * 9000), merchant, amount, nonce: Math.floor(10 + Math.random() * 80), island: isl.name, islandId: isl.id, status: 'pending', signedAt: this.formatClock(isl.zone) };
    await this.signTx(tx);
    this.brine.pending.push(tx);
    this.brine.offlineSigned++;
    const online = !!this.route(isl.id, 'calder');
    this.emit('brine', 'tideline', `${amount} SALT paid to ${merchant} on ${isl.name} — signed ${online ? 'and sent to Calder' : 'offline, waiting for a route to Calder'}`, isl.id, { level: 'major', icon: '🧂' });
    this.addPop(isl.id, `🧂 ${amount} SALT signed`, '#F2EFE6');
  }

  settlePayments() {
    for (let i = this.brine.pending.length - 1; i >= 0; i--) {
      const tx = this.brine.pending[i];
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
      this.emit('brine', 'nation', `Payment of ${tx.amount} SALT from ${tx.island} settled on the Calder ledger`, 'calder', { level: 'major', icon: '✅' });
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
    } else if (type === 'sentinel.floatplan') {
      const b = this.boats[0];
      b.lost = false; b.saved = false; b.rescueActive = false; b.x = 245; b.y = 505;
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
    if (isl.mode === 'critical') return { maxPri: 0, rate: 0.6, text: 'Critical power: only P0 alerts are sent' };
    if (isl.mode === 'saver') return { maxPri: 1, rate: 1.0, text: 'Saver power: P0 alerts and P1 health first; P2–P3 wait' };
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
    if (f.cargo > 0) {
      this.tideline.delivered += f.cargo;
      this.tideline.ferryDelivered = (this.tideline.ferryDelivered || 0) + f.cargo;
      this.emit('tideline', 'nation', `Ferry ${f.name} delivered ${f.cargo} data bundles at ${isl.name} — the messages reach people`, isl.id, { level: 'major', icon: '✉' });
      this.addPop(isl.id, `✉ ${f.cargo} messages delivered by ferry ${f.name}`, '#7BDC8A');
      this.addTimeline('up', `Ferry ${f.name} delivered ${f.cargo} bundles at ${isl.name}`);
      f.cargo = 0; f.cargoFrom = null;
    }
    if (!isl.linked && isl.queue >= 1) {
      const load = this.takeBundles(isl, 10, 3);
      f.cargo += load; f.cargoFrom = isl.id;
      this.emit('tideline', 'nation', `Radio is down on ${isl.name}: ferry ${f.name} loaded ${load} data bundles and carries them by sea`, isl.id, { level: 'major', icon: '⛴' });
      this.addPop(isl.id, `⛴ ${load} bundles loaded on ${f.name}`, '#45D6C4');
      this.addTimeline('route', `Ferry ${f.name} loaded ${load} bundles at ${isl.name}`);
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
      isl.gen = isl.fault ? 0 : +(sunElev * (isl.isCapital ? 12.5 : 5.6) * cloud).toFixed(1);
      const extraLoad = isl.dehumsOn ? 0.7 : 0;
      const netPower = isl.gen - (isl.demand + extraLoad);
      isl.battery = Math.max(5, Math.min(100, isl.battery + netPower * sDt * 0.18));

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
      const wDelta = isl.desalOn ? 0.12 : -0.45;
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
      if (!hasUpLink || isl.mode !== 'normal') {
        isl.qAcc += sDt * 0.65;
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
        f.pos += f.dir * sDt * 0.032;
        if (f.pos >= 1 || f.pos <= 0) this.ferryDock(f, f.pos >= 1 ? f.b : f.a);
        if (f.pos >= 1) {
          f.pos = 1; f.dir = -1;
        } else if (f.pos <= 0) { f.pos = 0; f.dir = 1; }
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
    }

    this.stepTrace(dt);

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

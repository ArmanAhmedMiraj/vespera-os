// VESPERA OS simulation engine: the single source of truth for every view.
// The 3D map, the panels and the log all read this state; the UI changes it only through act().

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
      { id: 'l6', a: 'orrin', b: 'neris',         risk: 'open' }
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

  on(fn) { this.listeners.push(fn); }
  emit(source, target, text, islandId) {
    const evt = { source, target, text, islandId: islandId || 'calder', time: this.formatClock(0) };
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
    } else if (type === 'sentinel.floatplan') {
      const b = this.boats[0];
      b.lost = false; b.saved = false; b.rescueActive = false; b.x = 245; b.y = 505;
      this.emit('sentinel', 'nation', 'Float plan filed for fishing vessel Marlin (4 crew)', 'brackwater');
    }
  }

  // A ferry reaching harbour unloads the data bundles it carries and picks up bundles
  // from islands that have no working radio link (the ferry acts as a "data mule").
  ferryDock(f, islandId) {
    const isl = this.getIsland(islandId);
    if (!isl) return;
    if (f.cargo > 0) {
      this.tideline.delivered += f.cargo;
      f.cargo = 0;
    }
    if (!isl.linked && isl.queue >= 1) {
      const load = Math.min(8, Math.floor(isl.queue));
      isl.queue -= load;
      f.cargo += load;
      this.emit('tideline', 'nation', `Ferry ${f.name} carries ${load} bundles from ${isl.name} by sea`, isl.id);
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

    // Update radio links against storms
    for (const lk of this.links) {
      const a = this.getIsland(lk.a), b = this.getIsland(lk.b);
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      let hit = false;
      for (const st of this.storms) {
        if (Math.hypot(mx - st.x, my - st.y) < st.r * 0.95) { hit = true; break; }
      }
      if (lk.up && hit) {
        lk.up = false;
        this.emit('sentinel', 'tideline', `Radio link ${a.name}–${b.name} severed by storm`, a.id);
      } else if (!lk.up && !hit) {
        lk.up = true;
        this.emit('tideline', 'nation', `Radio link ${a.name}–${b.name} restored`, a.id);
      }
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
      isl.linked = hasUpLink;
      if (!hasUpLink || isl.mode !== 'normal') {
        isl.queue = Math.min(48, isl.queue + sDt * 0.65);
        if (!hasUpLink && Math.random() < 0.02 * sDt) this.brine.offlineSigned++;
      } else if (isl.queue > 0) {
        isl.queue = Math.max(0, isl.queue - sDt * 2.2);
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
      const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      let risk = 'open';
      for (const st of this.storms) {
        const d = Math.hypot(mx - st.x, my - st.y);
        if (d < st.r * 0.9) risk = 'closed';
        else if (d < st.r * 1.4 && risk !== 'closed') risk = 'caution';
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
          if (f.water) {
            const dest = this.getIsland(f.b);
            if (dest) { dest.water = Math.min(95, dest.water + 38); f.water = false; this.emit('aqua', 'nation', `Ferry ${f.name} delivered water tanker to ${dest.name}`, dest.id); }
          }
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
        src.queue = Math.min(48, src.queue + 1); // no route: the bundle waits on the island
      }
    }
    for (let i = this.packets.length - 1; i >= 0; i--) {
      const pk = this.packets[i];
      const lk = this.links.find(l => (l.a === pk.from && l.b === pk.to) || (l.b === pk.from && l.a === pk.to));
      if (!lk || !lk.up) { // link died mid-flight: the bundle falls back into the sender's queue
        const isl = this.getIsland(pk.from);
        isl.queue = Math.min(48, isl.queue + 1);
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

    if (this.tickCount % 30 === 0) {
      const activeLinks = this.links.filter(l => l.up).length;
      this.tideline.throughput.push(Math.max(4, Math.round(activeLinks * 2.6 + (Math.random() * 5 - 2))));
      if (this.tideline.throughput.length > 16) this.tideline.throughput.shift();
    }
  }
}

export const engine = new VesperaEngine();

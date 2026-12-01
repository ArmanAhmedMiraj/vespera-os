// The six guided crisis scenarios. Each step changes the live engine, opens a module
// and moves the camera; the UI advances through the steps automatically.
import { engine } from './engine/engine.js';

export const SCENARIOS = [
  { id: 'independence', name: 'Island independence', desc: 'Storm cuts Kestrel off; message reroutes', color: 'var(--hub)', steps: [
    { title: 'A severe storm parks over Kestrel', body: 'Every radio link to Kestrel fails. Its hub detects it is cut off and switches to independent mode: the amber dome shows the island now runs on its own.', mod: 'hubs', sub: 'status', cam: [-45, -180, 330], run: () => { engine.act('speed.set', 1); engine.act('island.storm', 'kestrel'); } },
    { title: 'Kestrel keeps working on its own', body: 'Homes, the clinic, solar and water keep running on local infrastructure. Only national sync and inter-island messages wait in the hub queue.', mod: 'hubs', sub: 'status', cam: [-45, -180, 170], run: () => {} },
    { title: 'Velo sends an emergency message to Saltmere', body: 'The normal route runs through Kestrel. VESPERA OS sees that route is blocked and picks the shortest path over links that still work: Velo → Neris → Calder → Saltmere.', mod: 'hubs', sub: 'send', cam: [0, 10, 640], run: () => { engine.act('trace.send', { kind: 'message', from: 'velo', to: 'saltmere' }); } },
    { title: 'Delivered around the storm', body: 'The message hops hub to hub along the gold route and arrives at Saltmere. The panel shows why the route was chosen and every hop it took.', mod: 'hubs', sub: 'send', cam: [0, 10, 640], run: () => {} },
    { title: 'Storm clears, Kestrel reconnects', body: 'Links turn green as they come back, Kestrel leaves independent mode and its queued bundles sync with the rest of the nation.', mod: 'hubs', sub: 'status', cam: [-45, -180, 330], run: () => { engine.act('island.restore', 'kestrel'); } }
  ]},
  { id: 'cyclone', name: 'Monsoon landfall', desc: 'Cyclone severs links & holds ferries', color: 'var(--tide)', steps: [
    { title: 'Cyclone enters western sea', body: 'A rotating cyclone forms west of Saltmere. Speed shifts to 4× as storm clouds darken the ocean.', mod: 'sentinel', sub: 'weather', cam: [-340, -60, 340], run: () => { engine.act('speed.set', 4); engine.act('season.set', 'monsoon'); engine.act('storm.paint', { x: 165, y: 245, r: 105, vx: 6.5, cyclone: true }); } },
    { title: 'Radio links sever — Tideline reroutes', body: 'Links snap red as the cyclone crosses Saltmere. Packets reroute automatically via Kestrel while Saltmere queues bundles.', mod: 'tideline', sub: 'live', cam: [-220, -40, 390], run: () => {} },
    { title: 'Ferries held in harbour', body: 'Sentinel closes the Calder–Saltmere sea lane. Ferry Gull turns red and holds safely at dock.', mod: 'sentinel', sub: 'weather', cam: [-180, -20, 420], run: () => {} },
    { title: 'Offline commerce continues', body: 'Even while Saltmere is cut off, Brine signs local salt-backed payments offline. Nothing is lost.', mod: 'brine', sub: 'payments', cam: [-340, -60, 260], run: () => { engine.brine.offlineSigned += 5; } },
    { title: 'Storm clears — priority drain', body: 'Skies clear, western links restore, and queued bundles drain in strict P0→P3 priority order.', mod: 'nation', sub: 'status', cam: [0, 10, 640], run: () => { engine.act('storm.clear'); engine.act('speed.set', 1); } }
  ]},
  { id: 'blackout', name: 'Blackout on Velo', desc: 'Inverter fault triggers water tanker', color: 'var(--sun)', steps: [
    { title: 'Inverter fault on Velo', body: 'Velo loses solar generation. Battery drops rapidly toward the 35% Saver threshold.', mod: 'sunbank', sub: 'islands', cam: [390, -55, 220], run: () => { const v = engine.getIsland('velo'); v.fault = true; v.battery = 38; } },
    { title: 'Saver mode throttles Tideline', body: 'Sunbank emits power.mode → Tideline throttles Velo to 1 bundle/tick to conserve battery.', mod: 'tideline', sub: 'queues', cam: [390, -55, 240], run: () => { const v = engine.getIsland('velo'); v.battery = 26; } },
    { title: 'Critical mode pauses desalination', body: 'Below 18%, Sunbank sheds desalination. Velo’s reservoir disc drops into the red zone.', mod: 'aqua', sub: 'live', cam: [390, -55, 220], run: () => { const v = engine.getIsland('velo'); v.battery = 14; v.water = 24; } },
    { title: 'Aqua dispatches water tanker', body: 'Aqua books Ferry Skua from Neris with emergency water and a repair crew.', mod: 'aqua', sub: 'live', cam: [330, 0, 310], run: () => { const sk = engine.ferries.find(f => f.name === 'Skua'); if (sk) { sk.water = true; sk.pos = 0.25; sk.dir = 1; } engine.emit('aqua', 'sentinel', 'Water tanker booked on Ferry Skua → Velo', 'velo'); } },
    { title: 'Power & water restored', body: 'Skua arrives, reservoir refills, and Velo returns to normal solar operation.', mod: 'nation', sub: 'status', cam: [0, 10, 640], run: () => { const v = engine.getIsland('velo'); v.fault = false; v.battery = 74; v.water = 72; } }
  ]},
  { id: 'overdue', name: 'Boat overdue', desc: '4-step rescue escalation ladder', color: 'var(--alert)', steps: [
    { title: 'Float plan filed on Brackwater', body: 'Fishing boat Marlin (4 crew) departs Brackwater for the southern grounds.', mod: 'sentinel', sub: 'rescue', cam: [-255, 190, 260], run: () => { engine.act('sentinel.floatplan'); } },
    { title: 'Squall hits — contact lost', body: 'A squall forms over the grounds. Marlin’s beacon turns red with a pulsing search ring.', mod: 'sentinel', sub: 'rescue', cam: [-255, 200, 250], run: () => { engine.boats[0].lost = true; engine.act('storm.paint', { x: 245, y: 505, r: 70, vx: 1.5 }); } },
    { title: 'Escalation ladder activates', body: 'App Push & SMS fail in the storm, so Sentinel falls back to Step 3: HF Radio Broadcast on hub battery.', mod: 'sentinel', sub: 'rescue', cam: [-255, 180, 280], run: () => { engine.sentinel.ladder[0].state = 'failed'; engine.sentinel.ladder[1].state = 'failed'; engine.sentinel.ladder[2].state = 'sent'; } },
    { title: 'Rescue launch dispatched', body: 'Step 4 triggers: a green rescue launch speeds from Brackwater harbour to escort Marlin home.', mod: 'sentinel', sub: 'rescue', cam: [-255, 180, 260], run: () => { engine.sentinel.ladder[3].state = 'sent'; engine.boats[0].rescueActive = true; engine.boats[0].lost = false; engine.act('storm.clear'); } }
  ]},
  { id: 'medevac', name: 'Medical evacuation', desc: 'P1 health transfer Velo → Tamsin', color: 'var(--ok)', steps: [
    { title: 'P1 health record jumps the queue', body: 'Velo clinic sends a P1 surgical record to Tamsin Hospital—overtaking payments and messages.', mod: 'tideline', sub: 'queues', cam: [220, 60, 420], run: () => { engine.emit('tideline', 'nation', 'P1 Medical Record prioritized: Velo → Tamsin', 'tamsin'); } },
    { title: 'Offline dock ID check', body: 'Harbor Pass verifies the patient and escort locally at Velo dock in ~2 ms.', mod: 'pass', sub: 'verify', cam: [390, -55, 230], run: () => { engine.verifyPass(); } },
    { title: 'Tamsin Hospital theatre ready', body: 'Tamsin’s Sunbank locks the operating theatre to [Always On] as the transfer completes.', mod: 'sunbank', sub: 'islands', cam: [45, 145, 230], run: () => { engine.emit('sunbank', 'nation', 'Tamsin Hospital Theatre locked on Priority Load', 'tamsin'); } }
  ]},
  { id: 'doublespend', name: 'Double-spend attempt', desc: 'Offline nonce #18 fraud caught', color: 'var(--salt)', steps: [
    { title: 'Eastern islands isolated', body: 'A storm isolates Neris and Velo from the national ledger at Calder.', mod: 'brine', sub: 'payments', cam: [310, 10, 330], run: () => { engine.act('storm.paint', { x: 825, y: 295, r: 95, vx: 1.5 }); } },
    { title: 'Same wallet spends twice offline', body: 'Wallet VP-902E signs 45 SALT on Neris and 45 SALT on Velo—both using nonce #18. Both phones accept: each is under the 50 SALT offline limit.', mod: 'brine', sub: 'payments', cam: [310, 10, 330], run: async () => {
      const pair = [
        { wallet: 'VP-902E', merchant: 'Neris Fish Market', amount: 45, nonce: 18, island: 'Neris', status: 'pending' },
        { wallet: 'VP-902E', merchant: 'Velo Supply Co', amount: 45, nonce: 18, island: 'Velo', status: 'pending' }
      ];
      for (const tx of pair) await engine.signTx(tx);
      engine.brine.conflictPair = pair;
      engine.brine.offlineSigned += 2;
      engine.emit('brine', 'tideline', 'Two payments signed offline with nonce #18 — queued for Calder', 'neris');
    }},
    { title: 'Caught at Calder settlement', body: 'Storm clears; Calder settles #1, flags #2, freezes the wallet, and reimburses the merchant.', mod: 'brine', sub: 'payments', cam: [-30, -20, 260], run: () => {
      engine.act('storm.clear');
      const pair = engine.brine.conflictPair;
      if (pair) { pair[0].status = 'settled'; pair[1].status = 'conflict'; engine.brine.settled++; engine.brine.conflicts++; }
      engine.emit('brine', 'nation', 'Nonce #18 collision caught at Calder — wallet VP-902E frozen, merchant paid from guarantee fund', 'calder');
    } }
  ]},
  { id: 'offlineid', name: 'Offline ID check', desc: 'ECDSA P-256 verify & forgery test', color: 'var(--ok)', steps: [
    { title: 'Verify Lina Marrow offline', body: 'Harbor officer checks Lina’s pass against the cached ministry key with zero network.', mod: 'pass', sub: 'verify', cam: [390, -55, 230], run: () => { engine.pass.forged = false; engine.verifyPass(); } },
    { title: 'Forge licence — instant rejection', body: 'Tampering with a single byte of the licence fails ECDSA verification immediately.', mod: 'pass', sub: 'verify', cam: [390, -55, 230], run: () => { engine.pass.forged = true; engine.verifyPass(); } },
    { title: 'Selective disclosure', body: 'Lina restores her valid pass and hides Birth Year & Wallet—the licence still verifies cleanly.', mod: 'pass', sub: 'verify', cam: [390, -55, 230], run: () => { engine.pass.forged = false; engine.pass.claims[1].hidden = true; engine.pass.claims[3].hidden = true; engine.verifyPass(); } }
  ]},

  // ---------- Resilience layer demos (launched from the Resilience tab) ----------
  { id: 'layer1', hidden: true, name: 'Layer 1 · Each island works on its own', desc: '', color: 'var(--hub)', steps: [
    { title: 'Radio outage on Saltmere', body: 'Every radio link to Saltmere drops. Its hub notices it is cut off and switches to independent mode: watch the amber dome rise and the notification arrive.', mod: 'hubs', sub: 'status', cam: [-365, -65, 300], run: () => { engine.act('speed.set', 1); engine.act('island.cut', 'saltmere'); }, ui: u => { u.hubSel = 'saltmere'; } },
    { title: 'The clinic keeps treating patients', body: 'Saltmere Clinic runs on the island microgrid and local records. Primary care, triage and the medicine store are LOCAL; only referrals to Tamsin are queued.', mod: 'hubs', sub: 'status', cam: [-365, -65, 140], run: () => {}, ui: u => { u.selectedFacility = 'saltmere-clinic-1'; } },
    { title: 'Shops and homes carry on', body: 'The market keeps selling and takes offline Brine payments; homes keep power and water. Only national settlement and inter-island messages wait.', mod: 'hubs', sub: 'status', cam: [-365, -65, 160], run: () => {}, ui: u => { u.selectedFacility = 'saltmere-market-1'; } },
    { title: 'Radio restored, Saltmere rejoins', body: 'The hub reconnects, its links flash green and the queued messages are released, alerts first.', mod: 'hubs', sub: 'status', cam: [-365, -65, 300], run: () => { engine.act('island.restore', 'saltmere'); }, ui: u => { u.hubSel = 'saltmere'; } }
  ]},
  { id: 'layer2', hidden: true, name: 'Layer 2 · Many paths, not one', desc: '', color: 'var(--hub)', steps: [
    { title: 'A storm sits on Kestrel', body: 'The radio links through Kestrel go red. Kestrel is a relay on the normal route from the east to the west.', mod: 'hubs', sub: 'status', cam: [-45, -180, 330], run: () => { engine.act('speed.set', 1); engine.act('island.storm', 'kestrel'); }, ui: u => { u.hubSel = 'kestrel'; } },
    { title: 'Velo sends an emergency message to Saltmere', body: 'The normal route goes through Kestrel and is blocked (red). VESPERA OS picks the shortest route over links that still work (gold): Velo → Neris → Calder → Saltmere.', mod: 'hubs', sub: 'send', cam: [0, 10, 640], run: () => { engine.act('trace.send', { kind: 'message', from: 'velo', to: 'saltmere' }); } },
    { title: 'Hub to hub, around the storm', body: 'Watch the gold message hop through Neris and Calder. The panel shows the reason the route was chosen.', mod: 'hubs', sub: 'send', cam: [0, 10, 640], run: () => {}, until: () => engine.trace && engine.trace.status === 'delivered' },
    { title: 'Received at Saltmere', body: 'Delivered with no internet backbone at all, only island-to-island radio. Clearing the storm now restores the normal route.', mod: 'hubs', sub: 'send', cam: [0, 10, 640], run: () => { engine.act('island.restore', 'kestrel'); } }
  ]},
  { id: 'layer3', hidden: true, name: 'Layer 3 · Store, then forward', desc: '', color: 'var(--hub)', steps: [
    { title: 'Velo loses every link', body: 'A radio outage cuts Velo off completely. Messages created on Velo now pile up in its hub: watch the 📦 counter above the island grow.', mod: 'tideline', sub: 'queues', cam: [390, -55, 300], run: () => { engine.act('speed.set', 1); engine.act('island.cut', 'velo'); engine.act('queue.seed', { id: 'velo', n: 6 }); } },
    { title: 'A message for Velo has nowhere to go', body: 'Saltmere sends an emergency message to Velo. There is no working path, so it is stored at the Saltmere hub instead of being lost.', mod: 'hubs', sub: 'send', cam: [0, 10, 640], run: () => { engine.act('trace.send', { kind: 'message', from: 'saltmere', to: 'velo' }); } },
    { title: 'Nothing is lost while it waits', body: 'Both queues hold their messages safely, sorted by priority. The Tideline panel shows exactly what is waiting on each island.', mod: 'tideline', sub: 'queues', cam: [390, -55, 300], run: () => {} },
    { title: 'Link returns: everything goes out', body: 'Velo reconnects. Its queue drains alerts first, and the stored message leaves Saltmere at once.', mod: 'hubs', sub: 'send', cam: [0, 10, 640], run: () => { engine.act('island.restore', 'velo'); }, until: () => engine.trace && engine.trace.status === 'delivered' },
    { title: 'Delivered late, but delivered', body: 'Store-and-forward turned a broken network into a slow one. For an island nation, slow beats lost.', mod: 'tideline', sub: 'queues', cam: [390, -55, 300], run: () => {} }
  ]},
  { id: 'layer4', hidden: true, name: 'Layer 4 · Ferries carry data', desc: '', color: 'var(--hub)', steps: [
    { title: 'Saltmere radio goes down', body: 'All of Saltmere\'s radio links fail, but the sea is calm. Its messages start waiting in the hub queue.', mod: 'tideline', sub: 'queues', cam: [-365, -65, 260], run: () => {
      engine.act('speed.set', 2); engine.act('island.cut', 'saltmere'); engine.act('queue.seed', { id: 'saltmere', n: 10 });
      const g = engine.ferries.find(f => f.name === 'Gull'); g.pos = 0.3; g.dir = -1; g.cargo = 0;
    } },
    { title: 'Ferry Gull loads the data', body: 'Gull docks at Saltmere and its hub hands over the waiting bundles, highest priority first. Look for the glowing crates on deck and the cargo label.', mod: 'tideline', sub: 'queues', cam: [-330, -60, 200], follow: 'Gull', run: () => {}, until: () => engine.ferries.find(f => f.name === 'Gull').cargo > 0 },
    { title: 'Data at sea', body: 'The ferry is now part of the network. It carries the messages across to Calder, where the radio still works.', mod: 'tideline', sub: 'queues', cam: [-198, -43, 230], follow: 'Gull', run: () => {}, until: () => engine.ferries.find(f => f.name === 'Gull').cargo === 0 },
    { title: 'Delivered at Calder', body: 'Gull unloads at Calder and the messages go straight onto the working network. People on other islands receive them.', mod: 'tideline', sub: 'queues', cam: [-30, -20, 260], run: () => {} },
    { title: 'Radio restored', body: 'Saltmere\'s radio comes back and its remaining queue drains, alerts first.', mod: 'tideline', sub: 'queues', cam: [0, 10, 640], run: () => { engine.act('island.restore', 'saltmere'); engine.act('speed.set', 1); } }
  ]},
  { id: 'layer5', hidden: true, name: 'Layer 5 · Most important first', desc: '', color: 'var(--hub)', steps: [
    { title: 'Velo\'s battery drops into saver mode', body: 'Sunbank tells Tideline that power is low. Velo now sends only P0 alerts and P1 health records; payments and messages wait.', mod: 'tideline', sub: 'queues', cam: [390, -55, 260], run: () => { engine.act('speed.set', 1); const v = engine.getIsland('velo'); v.fault = true; v.battery = 30; engine.act('queue.seed', { id: 'velo', n: 14 }); } },
    { title: 'P2 and P3 wait their turn', body: 'In the queue bars, red P0 and green P1 drain while white P2 and teal P3 stay. The panel states the rule Velo is following.', mod: 'tideline', sub: 'queues', cam: [390, -55, 260], run: () => {} },
    { title: 'Critical: alerts only', body: 'Below 18% battery, Velo sends nothing but P0 emergency alerts. Everything else is kept safe in the queue.', mod: 'tideline', sub: 'queues', cam: [390, -55, 260], run: () => { engine.getIsland('velo').battery = 15; } },
    { title: 'An emergency alert still goes out at once', body: 'A P0 alert from Velo jumps every queue and leaves immediately, even on critical power.', mod: 'tideline', sub: 'queues', cam: [390, -55, 260], run: () => { engine.act('alert.send', 'velo'); } },
    { title: 'Power back: the rest follows in order', body: 'The inverter is fixed. Velo returns to normal mode and drains the waiting bundles: P0, then P1, P2, P3.', mod: 'tideline', sub: 'queues', cam: [390, -55, 260], run: () => { const v = engine.getIsland('velo'); v.fault = false; v.battery = 80; } }
  ]}
];

// The six guided crisis scenarios. Each step changes the live engine, opens a module
// and moves the camera; the UI advances through the steps automatically.
import { engine } from './engine/engine.js';

export const SCENARIOS = [
  { id: 'independence', hidden: true, name: 'Island independence', desc: 'Storm cuts Kestrel off; message reroutes', color: 'var(--hub)', steps: [
    { title: 'A severe storm parks over Kestrel', body: 'Every radio link to Kestrel fails. Its hub detects it is cut off and switches to independent mode: the amber dome shows the island now runs on its own.', mod: 'hubs', sub: 'status', cam: [-45, -180, 330], run: () => { engine.act('speed.set', 1); engine.act('island.storm', 'kestrel'); } },
    { title: 'Kestrel keeps working on its own', body: 'Homes, the clinic, solar and water keep running on local infrastructure. Only national sync and inter-island messages wait in the hub queue.', mod: 'hubs', sub: 'status', cam: [-45, -180, 170], run: () => {} },
    { title: 'Velo sends an emergency message to Saltmere', body: 'The normal route runs through Kestrel. VESPERA OS sees that route is blocked and picks the shortest path over links that still work: Velo → Neris → Calder → Saltmere.', mod: 'hubs', sub: 'send', cam: [0, 10, 640], run: () => { engine.act('trace.send', { kind: 'message', from: 'velo', to: 'saltmere' }); } },
    { title: 'Delivered around the storm', body: 'The message hops hub to hub along the gold route and arrives at Saltmere. The panel shows why the route was chosen and every hop it took.', mod: 'hubs', sub: 'send', cam: [0, 10, 640], run: () => {} },
    { title: 'Storm clears, Kestrel reconnects', body: 'Links turn green as they come back, Kestrel leaves independent mode and its queued bundles sync with the rest of the nation.', mod: 'hubs', sub: 'status', cam: [-45, -180, 330], run: () => { engine.act('island.restore', 'kestrel'); } }
  ]},
  { id: 'cyclone', hidden: true, name: 'Monsoon landfall', desc: 'Cyclone severs links & holds ferries', color: 'var(--tide)', steps: [
    { title: 'Cyclone enters western sea', body: 'A rotating cyclone forms west of Saltmere. Speed shifts to 4× as storm clouds darken the ocean.', mod: 'sentinel', sub: 'weather', cam: [-340, -60, 340], run: () => { engine.act('speed.set', 4); engine.act('season.set', 'monsoon'); engine.act('storm.paint', { x: 165, y: 245, r: 105, vx: 6.5, cyclone: true }); } },
    { title: 'Radio links sever — Tideline reroutes', body: 'Links snap red as the cyclone crosses Saltmere. Packets reroute automatically via Kestrel while Saltmere queues bundles.', mod: 'tideline', sub: 'live', cam: [-220, -40, 390], run: () => {} },
    { title: 'Ferries held in harbour', body: 'Sentinel closes the Calder–Saltmere sea lane. Ferry Gull turns red and holds safely at dock.', mod: 'sentinel', sub: 'weather', cam: [-180, -20, 420], run: () => {} },
    { title: 'Offline commerce continues', body: 'Even while Saltmere is cut off, Brine signs local salt-backed payments offline. Nothing is lost.', mod: 'brine', sub: 'payments', cam: [-340, -60, 260], run: () => { engine.brine.offlineSigned += 5; } },
    { title: 'Storm clears — priority drain', body: 'Skies clear, western links restore, and queued bundles drain in strict P0→P3 priority order.', mod: 'nation', sub: 'status', cam: [0, 10, 640], run: () => { engine.act('storm.clear'); engine.act('speed.set', 1); } }
  ]},
  { id: 'blackout', hidden: true, name: 'Blackout on Velo', desc: 'Inverter fault triggers water tanker', color: 'var(--sun)', steps: [
    { title: 'Inverter fault on Velo', body: 'Velo loses solar generation. Battery drops rapidly toward the 35% Saver threshold.', mod: 'sunbank', sub: 'islands', cam: [390, -55, 220], run: () => { const v = engine.getIsland('velo'); v.fault = true; v.battery = 38; } },
    { title: 'Saver mode throttles Tideline', body: 'Sunbank emits power.mode → Tideline throttles Velo to 1 bundle/tick to conserve battery.', mod: 'tideline', sub: 'queues', cam: [390, -55, 240], run: () => { const v = engine.getIsland('velo'); v.battery = 26; } },
    { title: 'Critical mode pauses desalination', body: 'Below 18%, Sunbank sheds desalination. Velo’s reservoir disc drops into the red zone.', mod: 'aqua', sub: 'live', cam: [390, -55, 220], run: () => { const v = engine.getIsland('velo'); v.battery = 14; v.water = 24; } },
    { title: 'Aqua dispatches water tanker', body: 'Aqua books Ferry Skua from Neris with emergency water and a repair crew.', mod: 'aqua', sub: 'live', cam: [330, 0, 310], run: () => { const sk = engine.ferries.find(f => f.name === 'Skua'); if (sk) { sk.water = true; sk.pos = 0.25; sk.dir = 1; } engine.emit('aqua', 'sentinel', 'Water tanker booked on Ferry Skua → Velo', 'velo'); } },
    { title: 'Power & water restored', body: 'Skua arrives, reservoir refills, and Velo returns to normal solar operation.', mod: 'nation', sub: 'status', cam: [0, 10, 640], run: () => { const v = engine.getIsland('velo'); v.fault = false; v.battery = 74; v.water = 72; } }
  ]},
  { id: 'overdue', hidden: true, name: 'Boat overdue', desc: '4-step rescue escalation ladder', color: 'var(--alert)', steps: [
    { title: 'Float plan filed on Brackwater', body: 'Fishing boat Marlin (4 crew) departs Brackwater for the southern grounds.', mod: 'sentinel', sub: 'rescue', cam: [-255, 190, 260], run: () => { engine.act('sentinel.floatplan'); } },
    { title: 'Squall hits — contact lost', body: 'A squall forms over the grounds. Marlin’s beacon turns red with a pulsing search ring.', mod: 'sentinel', sub: 'rescue', cam: [-255, 200, 250], run: () => { engine.boats[0].lost = true; engine.act('storm.paint', { x: 245, y: 505, r: 70, vx: 1.5 }); } },
    { title: 'Escalation ladder activates', body: 'App Push & SMS fail in the storm, so Sentinel falls back to Step 3: HF Radio Broadcast on hub battery.', mod: 'sentinel', sub: 'rescue', cam: [-255, 180, 280], run: () => { engine.sentinel.ladder[0].state = 'failed'; engine.sentinel.ladder[1].state = 'failed'; engine.sentinel.ladder[2].state = 'sent'; } },
    { title: 'Rescue launch dispatched', body: 'Step 4 triggers: a green rescue launch speeds from Brackwater harbour to escort Marlin home.', mod: 'sentinel', sub: 'rescue', cam: [-255, 180, 260], run: () => { engine.sentinel.ladder[3].state = 'sent'; engine.boats[0].rescueActive = true; engine.boats[0].lost = false; engine.act('storm.clear'); } }
  ]},
  { id: 'medevac', hidden: true, name: 'Medical evacuation', desc: 'P1 health transfer Velo → Tamsin', color: 'var(--ok)', steps: [
    { title: 'P1 health record jumps the queue', body: 'Velo clinic sends a P1 surgical record to Tamsin Hospital—overtaking payments and messages.', mod: 'tideline', sub: 'queues', cam: [220, 60, 420], run: () => { engine.emit('tideline', 'nation', 'P1 Medical Record prioritized: Velo → Tamsin', 'tamsin'); } },
    { title: 'Offline dock ID check', body: 'Harbor Pass verifies the patient and escort locally at Velo dock in ~2 ms.', mod: 'pass', sub: 'verify', cam: [390, -55, 230], run: () => { engine.verifyPass(); } },
    { title: 'Tamsin Hospital theatre ready', body: 'Tamsin’s Sunbank locks the operating theatre to [Always On] as the transfer completes.', mod: 'sunbank', sub: 'islands', cam: [45, 145, 230], run: () => { engine.emit('sunbank', 'nation', 'Tamsin Hospital Theatre locked on Priority Load', 'tamsin'); } }
  ]},
  { id: 'doublespend', hidden: true, name: 'Double-spend attempt', desc: 'Offline nonce #18 fraud caught', color: 'var(--salt)', steps: [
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
  { id: 'offlineid', hidden: true, name: 'Offline ID check', desc: 'ECDSA P-256 verify & forgery test', color: 'var(--ok)', steps: [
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
    { title: 'Velo\'s battery drops into saver mode', body: 'Sunbank tells Tideline that power is low. Velo still sends everything, but more slowly: P0 alerts and P1 health records always leave first.', mod: 'tideline', sub: 'queues', cam: [390, -55, 260], run: () => { engine.act('speed.set', 1); const v = engine.getIsland('velo'); v.fault = true; v.battery = 30; engine.act('queue.seed', { id: 'velo', n: 14 }); } },
    { title: 'Alerts first, the rest after', body: 'In the queue bars, red P0 and green P1 drain first; white P2 payments and teal P3 messages follow behind them. The panel states the rule Velo is following.', mod: 'tideline', sub: 'queues', cam: [390, -55, 260], run: () => {} },
    { title: 'Critical: alerts and health only', body: 'Below 18% battery, Velo sends only P0 emergency alerts and P1 health records. Payments and messages are kept safe in the queue.', mod: 'tideline', sub: 'queues', cam: [390, -55, 260], run: () => { engine.getIsland('velo').battery = 15; } },
    { title: 'An emergency alert still goes out at once', body: 'A P0 alert from Velo jumps every queue and leaves immediately, even on critical power.', mod: 'tideline', sub: 'queues', cam: [390, -55, 260], run: () => { engine.act('alert.send', 'velo'); } },
    { title: 'Power back: the rest follows in order', body: 'The inverter is fixed. Velo returns to normal mode and drains the waiting bundles: P0, then P1, P2, P3.', mod: 'tideline', sub: 'queues', cam: [390, -55, 260], run: () => { const v = engine.getIsland('velo'); v.fault = false; v.battery = 80; } }
  ]}
];

// ---------- The story: one demo per Vespera problem (shown in the Guided demos strip) ----------
const C = { saltmere: [-365, -65], brackwater: [-275, 120], calder: [-30, -20], kestrel: [-45, -180], tamsin: [45, 145], orrin: [225, -135], neris: [275, 45], velo: [390, -55] };
const cam = (id, r) => [C[id][0], C[id][1], r];
const NATION = [0, 10, 640];
// Puts the country back to a calm, normal state before a story starts
export function calm() {
  engine.act('storm.clear');
  engine.time.season = 'dry';
  engine.autopilotOn = true;
  engine.act('speed.set', 1);
  for (const i of engine.islands) {
    i.cutOff = false; i.fault = false; i.desalBroken = false; i.genset = false;
    if (i.battery < 60) i.battery = 70 + Math.random() * 15;
    if (i.water < 60) i.water = 70 + Math.random() * 10;
  }
}
const ferryFor = key => { const f = engine.missionFor(key); return f ? f.name : null; };
const ferryWithCargoFrom = id => { const f = engine.ferries.find(x => x.cargoFrom === id && x.cargo > 0); return f ? f.name : null; };

export const STORY = [
  { id: 'st-net', chapter: 1, name: '1 · Internet fails', desc: 'Islands run alone; messages find a way', color: 'var(--hub)', steps: [
    { title: 'A normal day: messages hop by radio', body: 'Each glowing dot is a message travelling island to island over radio links. There is no single internet cable; every island has its own hub.', mod: 'story', cam: NATION, dur: 5000, run: () => { calm(); } },
    { title: 'A storm knocks out Kestrel\'s radio', body: 'Look at the amber dome: Kestrel is cut off, so its hub switches to independent mode. Its clinic, shops, power and water keep working on their own.', mod: 'story', cam: cam('kestrel', 300), dur: 7000, run: () => { engine.act('island.storm', 'kestrel'); } },
    { title: 'A message still gets through, another way', body: 'Velo sends an emergency message to Saltmere. The normal path through Kestrel is blocked (red), so the OS picks the shortest working path (gold): Velo → Neris → Calder → Saltmere.', mod: 'story', cam: NATION, run: () => { engine.act('trace.send', { kind: 'message', from: 'velo', to: 'saltmere' }); }, until: () => engine.trace && engine.trace.status === 'delivered' },
    { title: 'Saltmere loses every radio link', body: 'Now there is no path at all. Look at the 📦 counter: messages are stored safely, not lost. Emergency alerts don\'t wait: they go out at once by HF radio (red pop-up).', mod: 'story', cam: cam('saltmere', 300), dur: 7000, run: () => { engine.act('island.cut', 'saltmere'); engine.act('queue.seed', { id: 'saltmere', n: 14 }); engine.getIsland('saltmere').qp[0] += 2; engine.syncQueue(engine.getIsland('saltmere')); } },
    { title: 'A ferry comes to carry the messages', body: 'The OS sends the nearest free ferry (teal hull, 🤖 label). At Saltmere it loads the waiting messages, and any signed payments, on board.', mod: 'story', cam: cam('saltmere', 330), follow: () => ferryFor('data-saltmere'), run: () => { engine.act('speed.set', 3); }, until: () => !!ferryWithCargoFrom('saltmere') },
    { title: 'Data at sea, delivered at Calder', body: 'The ferry is now part of the network. When it docks at a connected island, the messages go onto the radio network and reach people.', mod: 'story', follow: () => ferryWithCargoFrom('saltmere'), run: () => {}, until: () => !ferryWithCargoFrom('saltmere') },
    { title: 'Radio back: everything syncs', body: 'Links return and the rest of the queue goes out, alerts first. Result: nothing was lost, and urgent messages never waited.', mod: 'story', cam: NATION, run: () => { engine.act('speed.set', 1); engine.act('island.restore', 'saltmere'); engine.act('island.restore', 'kestrel'); } }
  ]},
  { id: 'st-power', chapter: 2, name: '2 · Power runs low', desc: 'Load shedding, generator, battery ferry', color: 'var(--sun)', steps: [
    { title: 'Every island makes its own solar power', body: 'Yellow columns beside each island are its batteries. Solar charges them by day; at night they power homes, the hospital and the radio hub.', mod: 'story', cam: NATION, dur: 5500, run: () => { calm(); } },
    { title: 'Velo\'s solar inverter breaks', body: 'Velo now makes no power. As the battery falls below 35% it enters saver mode: street lights and dehumidifiers switch off first. The hospital and radio never switch off.', mod: 'story', cam: cam('velo', 260), dur: 7000, run: () => { const v = engine.getIsland('velo'); v.fault = true; v.battery = 30; } },
    { title: 'Battery critical: the OS acts in one second', body: 'Below 18%, desalination pauses too. With no operator, the OS starts Velo\'s backup generator and sends a ferry (gold hull) to fetch a battery bank from the island with the most charge.', mod: 'story', cam: cam('velo', 300), dur: 7000, run: () => { engine.getIsland('velo').battery = 14; } },
    { title: 'Battery bank on its way', body: 'Follow the gold ferry: it collects the battery bank, then sails to Velo. If a sea lane closes, it re-routes on its own.', mod: 'story', follow: () => ferryFor('power-velo'), run: () => { engine.act('speed.set', 3); }, until: () => !engine.missionFor('power-velo') || (engine.missionFor('power-velo').mission.kind === 'return') },
    { title: 'Power restored', body: 'Delivered: Velo jumps back above 35%. The inverter is repaired, the generator stops to save fuel, and every service is back on.', mod: 'story', cam: cam('velo', 260), run: () => { engine.act('speed.set', 1); const v = engine.getIsland('velo'); v.fault = false; v.battery = Math.max(v.battery, 55); } }
  ]},
  { id: 'st-water', chapter: 3, name: '3 · Water runs out', desc: 'Desalination fails; water by ferry', color: 'var(--water)', steps: [
    { title: 'Drinking water comes from the sea', body: 'Each island turns seawater into drinking water with a desalination plant, which needs electricity. The blue discs show each island\'s reservoir.', mod: 'story', cam: NATION, dur: 5500, run: () => { calm(); } },
    { title: 'Brackwater\'s desalination pump breaks', body: 'No new water is made, and the reservoir starts to fall. Watch the blue disc on Brackwater drop.', mod: 'story', cam: cam('brackwater', 260), dur: 6000, run: () => { const b = engine.getIsland('brackwater'); b.desalBroken = true; b.water = 33; } },
    { title: 'Below 30%: the OS sends water by ferry', body: 'Without being asked, the OS sends a ferry (blue hull) to fill water tanks at the island with the most water and bring them to Brackwater.', mod: 'story', follow: () => ferryFor('water-brackwater'), run: () => { engine.getIsland('brackwater').water = 28; engine.act('speed.set', 3); }, until: () => !engine.missionFor('water-brackwater') || engine.missionFor('water-brackwater').mission.kind === 'return' },
    { title: 'Water delivered, pump repaired', body: 'The reservoir jumps by 38%. People never ran out of drinking water.', mod: 'story', cam: cam('brackwater', 260), run: () => { engine.act('speed.set', 1); engine.getIsland('brackwater').desalBroken = false; } }
  ]},
  { id: 'st-sea', chapter: 4, name: '4 · Storms at sea', desc: 'Lanes close, ferries hold, boat rescued', color: 'var(--alert)', steps: [
    { title: 'Monsoon season: a cyclone forms in the west', body: 'Monsoon clouds cut solar power and a cyclone moves across the western sea.', mod: 'story', cam: [-250, 0, 520], dur: 6000, run: () => { calm(); engine.act('season.set', 'dry'); engine.act('storm.paint', { x: 150, y: 300, r: 100, vx: 4, cyclone: true }); engine.time.season = 'monsoon'; } },
    { title: 'Dangerous sea lanes close', body: 'Lanes under the storm turn red: closed. Ferries on them turn red and wait safely in harbour. Ferries already on a job take another lane.', mod: 'story', cam: [-250, 0, 520], dur: 7000, run: () => {} },
    { title: 'A fishing boat stops answering', body: 'Marlin (4 crew) filed a float plan before leaving Brackwater. A squall hits and contact is lost: the red ring is the search area.', mod: 'story', cam: cam('brackwater', 300), dur: 6000, run: () => { engine.act('sentinel.floatplan'); engine.boats[0].lost = true; engine.act('storm.paint', { x: 245, y: 505, r: 60, vx: 0.8 }); } },
    { title: 'Warnings escalate until one gets through', body: 'Phone alert fails, SMS fails, so the OS falls back to an HF radio broadcast that needs only the hub battery, then sends a rescue launch (green).', mod: 'story', cam: cam('brackwater', 300), run: () => { const L = engine.sentinel.ladder; L[0].state = 'failed'; L[1].state = 'failed'; L[2].state = 'sent'; L[3].state = 'sent'; engine.boats[0].rescueActive = true; }, until: () => engine.boats[0].saved },
    { title: 'Crew safe, skies clear', body: 'The launch reaches Marlin and all 4 crew are safe. The storm passes, the lanes reopen and the ferries sail again.', mod: 'story', cam: NATION, run: () => { engine.boats[0].lost = false; engine.act('storm.clear'); engine.time.season = 'dry'; } }
  ]},
  { id: 'st-money', chapter: 5, name: '5 · Trade without internet', desc: 'Salt money, offline payments, fraud caught', color: 'var(--salt)', steps: [
    { title: 'Salt is Vespera\'s money', body: 'Every SALT coin is backed by real salt in the island vaults: 1 tonne backs 1,000 SALT. Islands buy and sell salt, fish and food all day.', mod: 'story', cam: cam('saltmere', 300), dur: 6000, run: () => { calm(); } },
    { title: 'Neris is cut off, but the market keeps selling', body: 'A fisher pays 25 SALT at Neris Fish Market. The phone signs the payment with a real digital signature on the spot, so no internet is needed to trust it.', mod: 'story', cam: cam('neris', 280), dur: 7000, run: () => { engine.act('island.cut', 'neris'); engine.act('brine.pay', { from: 'neris', amount: 25, merchant: 'Neris Fish Market' }); } },
    { title: 'The payment waits, then travels', body: 'The signed payment waits safely on Neris. As soon as the radio returns (or a ferry carries it), it travels to the national ledger in Calder.', mod: 'story', cam: NATION, run: () => { engine.act('island.restore', 'neris'); }, until: () => !engine.brine.pending.some(t => t.island === 'Neris' && !t.auto) },
    { title: 'Settled at Calder', body: 'The ledger checks the signature and settles the payment. The fish seller is paid.', mod: 'story', cam: cam('calder', 300), dur: 5000, run: () => {} },
    { title: 'Someone spends the same money twice', body: 'A cloned phone pays 45 SALT on Neris and 45 SALT on Velo while both are offline, with the same payment number (#18).', mod: 'story', cam: [330, -5, 330], dur: 6500, run: async () => {
      const pair = [
        { wallet: 'VP-902E', merchant: 'Neris Fish Market', amount: 45, nonce: 18, island: 'Neris', status: 'pending' },
        { wallet: 'VP-902E', merchant: 'Velo Supply Co', amount: 45, nonce: 18, island: 'Velo', status: 'pending' }
      ];
      for (const tx of pair) await engine.signTx(tx);
      engine.brine.conflictPair = pair; engine.brine.offlineSigned += 2;
      engine.emit('brine', 'nation', 'Two offline payments signed with the same number #18', 'neris', { level: 'major', icon: '🧂' });
    } },
    { title: 'Fraud caught at the ledger', body: 'Calder accepts the first payment, rejects the copy, freezes the wallet and pays the second shop from a guarantee fund.', mod: 'story', cam: cam('calder', 300), run: () => {
      const pair = engine.brine.conflictPair;
      if (pair) { pair[0].status = 'settled'; pair[1].status = 'conflict'; engine.brine.settled++; engine.brine.conflicts++; }
      engine.emit('brine', 'nation', 'Double-spend caught at Calder: wallet VP-902E frozen, shop paid from the guarantee fund', 'calder', { level: 'major', icon: '🛑' });
    } }
  ]},
  { id: 'st-id', chapter: 6, name: '6 · ID without internet', desc: 'Offline check in 2 ms; forgery rejected', color: 'var(--ok)', steps: [
    { title: 'A harbour officer checks a fisher\'s ID', body: 'Lina shows her Harbor Pass at remote Velo, which has no connection. The officer\'s device checks the ministry\'s digital signature locally.', mod: 'story', cam: cam('velo', 240), dur: 6000, run: () => { calm(); engine.act('island.cut', 'velo'); engine.pass.checkIsland = 'velo'; engine.pass.forged = false; engine.pass.claims.forEach(c => { c.hidden = false; }); engine.verifyPass(); } },
    { title: 'A forged licence is rejected instantly', body: 'Change a single character of the licence and the signature no longer matches. Rejected, still with no internet.', mod: 'story', cam: cam('velo', 240), dur: 6000, run: () => { engine.pass.forged = true; engine.verifyPass(); } },
    { title: 'Show only what is needed', body: 'Lina hides her birth year and wallet. The licence still verifies: privacy and trust together.', mod: 'story', cam: cam('velo', 240), run: () => { engine.pass.forged = false; engine.pass.claims[1].hidden = true; engine.pass.claims[3].hidden = true; engine.verifyPass(); engine.act('island.restore', 'velo'); } }
  ]},
  { id: 'st-time', chapter: 7, name: '7 · Three time zones', desc: 'Each island runs on its own local time', color: 'var(--tide)', steps: [
    { title: 'One country, three clocks', body: 'West is one hour behind the capital, East is one hour ahead. Look at the three clocks in the top bar.', mod: 'story', cam: NATION, dur: 6000, run: () => { calm(); engine.time.central = 5.2; } },
    { title: 'Sunrise reaches the east first', body: 'Time speeds up. Solar power on each island follows its own local sun, so eastern islands start charging an hour before the west.', mod: 'story', cam: NATION, dur: 9000, run: () => { engine.act('speed.set', 12); } },
    { title: 'Everything uses local time', body: 'Battery forecasts, alerts and payment receipts all carry the island\'s local time, so nobody is confused across zones.', mod: 'story', cam: NATION, run: () => { engine.act('speed.set', 1); } }
  ]},
  { id: 'st-health', chapter: 8, name: '8 · Medical emergency', desc: 'Health data first; supplies by the safe sea route', color: 'var(--ok)', steps: [
    { title: 'Only one island has a hospital', body: 'Tamsin runs the national hospital. Every other island has a clinic, so serious cases need records, doctors and medicine moved fast between islands.', mod: 'story', cam: cam('tamsin', 320), dur: 6000, run: () => { calm(); } },
    { title: 'A patient on Velo needs surgery', body: 'Velo\'s clinic sends the patient\'s health record to Tamsin. Health records are priority P1: they overtake payments and ordinary messages in every queue.', mod: 'story', cam: NATION, run: () => { engine.act('trace.send', { kind: 'message', from: 'velo', to: 'tamsin' }); }, until: () => engine.trace && engine.trace.status === 'delivered' },
    { title: 'A squall closes the direct sea lane', body: 'Tamsin must ship blood and medicine to Velo, but a squall sits on the Tamsin to Neris lane. That lane turns red: closed.', mod: 'story', cam: [200, 120, 520], dur: 6000, run: () => { engine.act('storm.paint', { x: 660, y: 395, r: 55, vx: 0, vy: 0 }); } },
    { title: 'The supply ship takes the safe route', body: 'The OS plans the ship over open lanes only: Tamsin → Calder → Neris → Velo. Follow the orange ship and the gold route.', mod: 'story', cam: [200, 40, 560], run: () => { engine.act('speed.set', 2); engine.act('trace.send', { kind: 'supplies', from: 'tamsin', to: 'velo' }); }, until: () => engine.trace && engine.trace.status === 'delivered' },
    { title: 'Medicine delivered safely', body: 'The supplies reach Velo without crossing the storm. The patient is stabilised and transferred when the sea is calm.', mod: 'story', cam: cam('velo', 280), run: () => { engine.act('speed.set', 1); engine.act('storm.clear'); } }
  ]},
  { id: 'st-salt', chapter: 9, name: '9 · Salt money melts', desc: 'Monsoon humidity vs the salt reserve', color: 'var(--salt)', steps: [
    { title: 'The money is backed by real salt', body: 'Saltmere, Brackwater and Calder keep the national salt reserve. One tonne backs one thousand SALT, so the reserve must be protected.', mod: 'story', cam: [-250, 60, 480], dur: 6000, run: () => { calm(); for (const i of engine.islands) if (i.hasSalt) { i.dehumsOn = false; i.saltTonnes = Math.max(i.saltTonnes, 300); } } },
    { title: 'Monsoon air reaches 82% humidity', body: 'Salt starts to dissolve above 72% humidity. Watch the backing number in the card fall as the vaults lose salt.', mod: 'story', cam: [-250, 60, 480], dur: 8000, run: () => { engine.time.season = 'monsoon'; engine.act('speed.set', 4); } },
    { title: 'The OS seals the vaults by itself', body: 'After a few seconds of damp air, the autopilot switches on the vault dehumidifiers. Humidity inside drops below the danger line and the salt is safe.', mod: 'story', cam: [-250, 60, 480], run: () => {}, until: () => engine.islands.filter(i => i.hasSalt).every(i => i.dehumsOn) },
    { title: 'Money stays trustworthy', body: 'The reserve stops shrinking, so every SALT coin stays backed. When the dry season returns, the salt ponds refill the vaults.', mod: 'story', cam: NATION, run: () => { engine.act('speed.set', 1); engine.time.season = 'dry'; } }
  ]}
];


SCENARIOS.push(...STORY);

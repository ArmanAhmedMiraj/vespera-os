// The six guided crisis scenarios. Each step changes the live engine, opens a module
// and moves the camera; the UI advances through the steps automatically.
import { engine } from './engine/engine.js';

export const SCENARIOS = [
  { id: 'cyclone', name: 'Monsoon landfall', desc: 'Cyclone severs links & holds ferries', color: 'var(--tide)', steps: [
    { title: 'Cyclone enters western sea', body: 'A rotating cyclone forms west of Saltmere. Speed shifts to 4× as storm clouds darken the ocean.', mod: 'sentinel', cam: [-340, -60, 340], run: () => { engine.act('speed.set', 4); engine.act('season.set', 'monsoon'); engine.act('storm.paint', { x: 165, y: 245, r: 105, vx: 6.5, cyclone: true }); } },
    { title: 'Radio links sever — Tideline reroutes', body: 'Links snap red as the cyclone crosses Saltmere. Packets reroute automatically via Kestrel while Saltmere queues bundles.', mod: 'tideline', cam: [-220, -40, 390], run: () => {} },
    { title: 'Ferries held in harbour', body: 'Sentinel closes the Calder–Saltmere sea lane. Ferry Gull turns red and holds safely at dock.', mod: 'sentinel', cam: [-180, -20, 420], run: () => {} },
    { title: 'Offline commerce continues', body: 'Even while Saltmere is cut off, Brine signs local salt-backed payments offline. Nothing is lost.', mod: 'brine', cam: [-340, -60, 260], run: () => { engine.brine.offlineSigned += 5; } },
    { title: 'Storm clears — priority drain', body: 'Skies clear, western links restore, and queued bundles drain in strict P0→P3 priority order.', mod: 'nation', cam: [0, 10, 640], run: () => { engine.act('storm.clear'); engine.act('speed.set', 1); } }
  ]},
  { id: 'blackout', name: 'Blackout on Velo', desc: 'Inverter fault triggers water tanker', color: 'var(--sun)', steps: [
    { title: 'Inverter fault on Velo', body: 'Velo loses solar generation. Battery drops rapidly toward the 35% Saver threshold.', mod: 'sunbank', cam: [390, -55, 220], run: () => { const v = engine.getIsland('velo'); v.fault = true; v.battery = 38; } },
    { title: 'Saver mode throttles Tideline', body: 'Sunbank emits power.mode → Tideline throttles Velo to 1 bundle/tick to conserve battery.', mod: 'tideline', cam: [390, -55, 240], run: () => { const v = engine.getIsland('velo'); v.battery = 26; } },
    { title: 'Critical mode pauses desalination', body: 'Below 18%, Sunbank sheds desalination. Velo’s reservoir disc drops into the red zone.', mod: 'aqua', cam: [390, -55, 220], run: () => { const v = engine.getIsland('velo'); v.battery = 14; v.water = 24; } },
    { title: 'Aqua dispatches water tanker', body: 'Aqua books Ferry Skua from Neris with emergency water and a repair crew.', mod: 'aqua', cam: [330, 0, 310], run: () => { const sk = engine.ferries.find(f => f.name === 'Skua'); if (sk) { sk.water = true; sk.pos = 0.25; sk.dir = 1; } engine.emit('aqua', 'sentinel', 'Water tanker booked on Ferry Skua → Velo', 'velo'); } },
    { title: 'Power & water restored', body: 'Skua arrives, reservoir refills, and Velo returns to normal solar operation.', mod: 'nation', cam: [0, 10, 640], run: () => { const v = engine.getIsland('velo'); v.fault = false; v.battery = 74; v.water = 72; } }
  ]},
  { id: 'overdue', name: 'Boat overdue', desc: '4-step rescue escalation ladder', color: 'var(--alert)', steps: [
    { title: 'Float plan filed on Brackwater', body: 'Fishing boat Marlin (4 crew) departs Brackwater for the southern grounds.', mod: 'sentinel', cam: [-255, 190, 260], run: () => { engine.act('sentinel.floatplan'); } },
    { title: 'Squall hits — contact lost', body: 'A squall forms over the grounds. Marlin’s beacon turns red with a pulsing search ring.', mod: 'sentinel', cam: [-255, 200, 250], run: () => { engine.boats[0].lost = true; engine.act('storm.paint', { x: 245, y: 505, r: 70, vx: 1.5 }); } },
    { title: 'Escalation ladder activates', body: 'App Push & SMS fail in the storm, so Sentinel falls back to Step 3: HF Radio Broadcast on hub battery.', mod: 'sentinel', cam: [-255, 180, 280], run: () => { engine.sentinel.ladder[0].state = 'failed'; engine.sentinel.ladder[1].state = 'failed'; engine.sentinel.ladder[2].state = 'sent'; } },
    { title: 'Rescue launch dispatched', body: 'Step 4 triggers: a green rescue launch speeds from Brackwater harbour to escort Marlin home.', mod: 'sentinel', cam: [-255, 180, 260], run: () => { engine.sentinel.ladder[3].state = 'sent'; engine.boats[0].rescueActive = true; engine.boats[0].lost = false; engine.act('storm.clear'); } }
  ]},
  { id: 'medevac', name: 'Medical evacuation', desc: 'P1 health transfer Velo → Tamsin', color: 'var(--ok)', steps: [
    { title: 'P1 health record jumps the queue', body: 'Velo clinic sends a P1 surgical record to Tamsin Hospital—overtaking payments and messages.', mod: 'tideline', cam: [220, 60, 420], run: () => { engine.emit('tideline', 'nation', 'P1 Medical Record prioritized: Velo → Tamsin', 'tamsin'); } },
    { title: 'Offline dock ID check', body: 'Harbor Pass verifies the patient and escort locally at Velo dock in ~2 ms.', mod: 'pass', cam: [390, -55, 230], run: () => { engine.verifyPass(); } },
    { title: 'Tamsin Hospital theatre ready', body: 'Tamsin’s Sunbank locks the operating theatre to [Always On] as the transfer completes.', mod: 'sunbank', cam: [45, 145, 230], run: () => { engine.emit('sunbank', 'nation', 'Tamsin Hospital Theatre locked on Priority Load', 'tamsin'); } }
  ]},
  { id: 'doublespend', name: 'Double-spend attempt', desc: 'Offline nonce #18 fraud caught', color: 'var(--salt)', steps: [
    { title: 'Eastern islands isolated', body: 'A storm isolates Neris and Velo from the national ledger at Calder.', mod: 'brine', cam: [310, 10, 330], run: () => { engine.act('storm.paint', { x: 825, y: 295, r: 95, vx: 1.5 }); } },
    { title: 'Same wallet spends twice offline', body: 'Wallet VP-902E signs 45 SALT on Neris and 45 SALT on Velo—both using nonce #18. Both phones accept: each is under the 50 SALT offline limit.', mod: 'brine', cam: [310, 10, 330], run: async () => {
      const pair = [
        { wallet: 'VP-902E', merchant: 'Neris Fish Market', amount: 45, nonce: 18, island: 'Neris', status: 'pending' },
        { wallet: 'VP-902E', merchant: 'Velo Supply Co', amount: 45, nonce: 18, island: 'Velo', status: 'pending' }
      ];
      for (const tx of pair) await engine.signTx(tx);
      engine.brine.conflictPair = pair;
      engine.brine.offlineSigned += 2;
      engine.emit('brine', 'tideline', 'Two payments signed offline with nonce #18 — queued for Calder', 'neris');
    }},
    { title: 'Caught at Calder settlement', body: 'Storm clears; Calder settles #1, flags #2, freezes the wallet, and reimburses the merchant.', mod: 'brine', cam: [-30, -20, 260], run: () => {
      engine.act('storm.clear');
      const pair = engine.brine.conflictPair;
      if (pair) { pair[0].status = 'settled'; pair[1].status = 'conflict'; engine.brine.settled++; engine.brine.conflicts++; }
      engine.emit('brine', 'nation', 'Nonce #18 collision caught at Calder — wallet VP-902E frozen, merchant paid from guarantee fund', 'calder');
    } }
  ]},
  { id: 'offlineid', name: 'Offline ID check', desc: 'ECDSA P-256 verify & forgery test', color: 'var(--ok)', steps: [
    { title: 'Verify Lina Marrow offline', body: 'Harbor officer checks Lina’s pass against the cached ministry key with zero network.', mod: 'pass', cam: [390, -55, 230], run: () => { engine.pass.forged = false; engine.verifyPass(); } },
    { title: 'Forge licence — instant rejection', body: 'Tampering with a single byte of the licence fails ECDSA verification immediately.', mod: 'pass', cam: [390, -55, 230], run: () => { engine.pass.forged = true; engine.verifyPass(); } },
    { title: 'Selective disclosure', body: 'Lina restores her valid pass and hides Birth Year & Wallet—the licence still verifies cleanly.', mod: 'pass', cam: [390, -55, 230], run: () => { engine.pass.forged = false; engine.pass.claims[1].hidden = true; engine.pass.claims[3].hidden = true; engine.verifyPass(); } }
  ]}
];

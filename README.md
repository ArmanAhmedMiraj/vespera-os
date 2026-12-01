<p align="center"><img src="public/vespera-lockup.svg" alt="VESPERA OS" width="520"></p>

# VESPERA OS

**A national operating system for the Republic of Vespera** — built for DIU Dev Meetup 2026, theme 1: *Tech for a Fictional Island*.

> If you could design technology for a country starting from zero, what would you build first, and why?

**Answer: the backbone first.** Before any app, Vespera needs a way to keep data, power, money, identity and safety working when the monsoon breaks things. VESPERA OS is that backbone, shown as a live 3D digital twin of the archipelago.

## The problem

Vespera is a new island nation with no legacy infrastructure. Its brief gives it hard constraints, and every part of VESPERA OS answers at least one of them:

| Vespera constraint | How VESPERA OS responds |
| --- | --- |
| Unreliable internet | Every island runs its own **hub**, so local services survive a cut-off; **Tideline** routes data hop by hop over radio links; when no route exists, bundles queue and ferries carry them by sea |
| Limited electricity in remote regions | **Sunbank** tracks solar and batteries per island and sheds loads (dehumidifiers below 35%, desalination below 18%) |
| Dangerous inter-island travel in extreme weather | **Sentinel** scores sea-lane risk, holds ferries in harbour and runs a 4-step rescue escalation |
| Monsoon for nearly half the year | Dry / monsoon season switch changes solar output, humidity and storms |
| Economy backed by sea salt | **Brine** is salt-backed money that works offline; salt reserves dissolve in humidity, so backing is live |
| Three time zones | Three clocks; the sun rises in the east two hours before the west and solar charging follows it |

## What it does

- **3D archipelago (Three.js):** 8 sculpted islands, radio arcs with moving data packets, battery columns, reservoir discs, ferries, storms with rain, and a custom ocean shader. Orbit, pan, zoom, click islands, paint storms. 2D fallback when WebGL is unavailable.
- **Resilience tab: seven layers against an unreliable internet, each with its own guided demo.** (1) every island runs on its own hub, (2) many paths: rerouting around failed links, (3) store-and-forward queues, (4) ferries carry data when radio is gone, with crates on deck and delivery notifications, (5) priority P0–P3: alerts first on low power, (6) services that need no internet (offline ID and payments), (7) backup warning channels. Notifications announce radio loss, ferry loading, delivery and reconnection; the map shows waiting messages, data at sea and messages delivered.
- **Independent island hubs (signature feature):** every island has real 3D facilities: operations hub, homes, hospital or clinic, market, school, police, fire, government office, solar farm, water works, port, salt works. Put a storm over an island or cut it off and its hub switches to independent mode: local services keep running, national services queue. Send an emergency message (radio) or medical supplies (by sea) between any two hubs and watch VESPERA OS detect the blocked route, explain why, and take the shortest working alternative.
- **Nine modules:** Nation, Resilience, Tideline, Sunbank, Aqua, Brine, Harbor Pass, Hubs, Sentinel. Each has its own panel, live figures, a legend for its map layer, and a "how it works" explanation.
- **Real cryptography:** Harbor Pass signs every ID claim with ECDSA P-256 (browser WebCrypto) and verifies offline in about 2 ms; forging a claim fails verification. Double-spend payments are signed the same way.
- **Seven guided scenarios:** Island independence, Monsoon landfall, Blackout on Velo, Boat overdue, Medical evacuation, Double-spend attempt, Offline ID check.
- **System map:** the live event bus between modules, with event counts.
- **Two themes:** Dark (Abyssal) and Light (Alabaster), one toggle in the top bar.
- **Look and feel:** a harbour-master's chart-table console. Panels are deep-ocean glass with brass edges over faint depth-contour lines; every button is a raised 3D console key that presses in when clicked, and active controls light up in sea-glass. Two themes (dark Abyssal, light Alabaster); type set in Bricolage Grotesque and Instrument Sans.
- **Tide, the on-screen guide:** a small floating sea-drop robot greets people when the app opens and offers a one-minute tour. It flies to each part of the screen, highlights it with a spotlight, explains it in a speech bubble and reads it aloud (browser speech synthesis, works offline, can be muted). During every demo it sits beside the caption and narrates each step, and the demo waits for it to finish speaking. Click Tide in the corner to replay the tour. Every system also has an "Explain with Tide" button: Tide walks through that system part by part (for example how a payment is signed, waits, rides a ferry and settles; or how an ID is checked offline and a forgery is caught).
- **Story (start here):** the app opens on the nine problems of Vespera, one card each: what goes wrong, what VESPERA OS does, a simple picture, live numbers that prove it is working right now, and a ▶ Show me button that plays the example on the 3D map with step-by-step captions:
  1. The internet is unreliable: islands run alone, messages re-route, wait safely, travel by ferry; alerts go by HF radio.
  2. Electricity is limited: load shedding, automatic backup generator, battery bank delivered by ferry.
  3. Drinking water can run out: a ferry brings water before taps run dry.
  4. Sea travel is dangerous in the monsoon: lanes close, ferries hold or re-route, an overdue boat is found and rescued.
  5. Trade must work without internet: salt-backed SALT money, payments signed offline that settle later (by radio or ferry), double-spending caught.
  6. Proving who you are offline: ID checked by digital signature in about 2 ms; forgeries rejected.
  7. Three time zones: every island runs on its own local clock and sun.
  8. Medical emergencies across the sea: health records travel as priority P1; medical supply ships take open sea lanes only.
  9. Monsoon damp can melt the money: vault humidity is watched and dehumidifiers switch on automatically above 72%.
- **Autopilot (the OS acts on its own):** every second the OS checks each island and responds without an operator:
  - Battery critical: sheds non-essential loads, starts the hub's backup generator, and sends the nearest free ferry to collect a battery bank from the healthiest island and deliver it.
  - Water low: sends a ferry to fill water tanks at the island with the most water and deliver them.
  - Cut off from the radio network: emergency (P0) alerts go out at once by HF radio broadcast, and ferries are sent trip after trip to collect waiting messages and deliver them at the first connected harbour.
  - Every response is listed with its steps and status (in progress, waiting, resolved) on the Overview and on each island; mission ferries change colour and are labelled on the 3D map. Ferries re-route if a sea lane closes, then return to their home route. The autopilot can be switched off to compare.
- **Living 3D sea:** layered wave trains with sun glitter, sky reflections and shoreline foam; storms are dark spiralling cloud bands with rain and lightning over rough, white-capped water. Day and night follow each time zone: the sea darkens zone by zone, islands dim at their own local night and town lights come on; banners on the map show each zone's local time and whether it is day, sunset or night.
- **Zoom where you point:** the mouse wheel and pinch zoom toward the spot under the cursor or fingers, not the centre of the map.
- **Map dock:** the 3D map stays in one fixed place, either on the right side or across the top of the workspace, so it never covers the open system. It can also fill the workspace (Large), go full screen, or be hidden. The chosen position is remembered.
- **Organised map panel:** a toolbar above the map groups the controls into Layers, View and Tools; a strip below the map holds the guided demos with arrow buttons. Only small overlays sit on the map itself: notifications, the scenario caption, the legend and the camera controls.
- **Independent map camera:** mouse wheel, trackpad pinch and touch pinch zoom only the map, never the page. Drag to rotate, right-drag or Shift-drag to pan, two fingers to pan on touch, and use the on-map buttons for zoom, rotate, tilt and reset. The camera keeps the whole archipelago framed whatever shape the map panel has.

## How the interface is organised

Nine systems sit in the left dock with plain names: **Overview, Resilience, Network, Energy, Water, Money, Identity, Islands, Safety** (the system names Tideline, Sunbank, Aqua, Brine, Harbor Pass, Island Hubs and Monsoon Sentinel appear as subtitles). Every system panel follows the same structure:

1. **What it does and why it matters**, in one sentence each.
2. **Sub-tabs** for its features (for example Energy: Live grid · Islands · Try it · How it works).
3. **A main visual drawn from live data**: schematic maps, energy flow, sun across the three time zones, battery scale, reservoir tanks, salt vaults, payment flow, verification flow, escalation ladder.
4. **Try it** controls: pick an island, drag its battery, cause a fault, send a water tanker, make a payment, cut an island off, verify or forge an ID, file a float plan, paint storms.
5. **How it works**: the rules, how it connects to other systems, and real use cases.

Every section is tagged **LIVE** (current state), **HISTORY** (what happened), **TRY IT** (controls) or **EXPLAINED**. Opening a system also switches the 3D map to that system's layers, and each system fills the workspace with large, multi-column sections.

## Architecture

```
Core       simulation clock · world model · event bus          (src/engine/engine.js)
Backbone   Tideline (routing, ferry data mules) · Sunbank · Weather
Services   Aqua · Brine · Harbor Pass · Sentinel
Shell      3D map (src/scene) · panels, system map, scenarios (src/ui, src/scenarios.js)
```

The engine is the single source of truth. The 3D map and the panels only read its state; the UI changes it only through `engine.act()` and scenario steps. Modules communicate through events (`engine.emit`), which feed the national log, toasts, dock pulses and the system map.

## Technical decisions

| Decision | Why |
| --- | --- |
| Vite + plain JavaScript modules | Fast to build and run; no framework re-render cost in a 60 fps loop |
| Three.js 0.128 (pinned) | Mature 3D library; pinned so lighting and colours stay exactly as designed |
| No backend | Nothing to crash during judging; fits the offline-first story |
| Breadth-first routing over live links | Packets genuinely reroute when a storm cuts a link |
| Dijkstra over working links / open sea lanes | Traced messages and supply ships take the shortest route that actually works, with the reason shown |
| DOM patching for panels (`src/ui/morph.js`) | Panels refresh twice a second without destroying buttons under the cursor |
| WebCrypto ECDSA P-256 | Real signatures with zero dependencies |

## Run it

Requires Node.js 20.19 or newer.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

**Keyboard:** 1–9 open modules · E explain mode · M system map · Esc closes / ends a scenario.

## Honest limits

This is a simulation. Islands, sensors and radios are modelled in the browser; the routing, load shedding, ledger rules and signatures are real logic running on that model.

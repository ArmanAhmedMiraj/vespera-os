<p align="center"><img src="public/vespera-lockup.svg" alt="VESPERA OS" width="520"></p>

<h3 align="center">The operating system for an island nation where the internet, the power grid and the sea can all fail</h3>

<p align="center">
Built solo by <b>Arman Ahmed Miraj</b> · DIU Dev Meetup 2026 Hackathon (Data Science Club, Daffodil International University)<br>
Theme: <b>Tech for a Fictional Island: Vespera</b>
</p>

<p align="center"><img src="docs/screenshots/01-story.jpg" alt="VESPERA OS: the Story screen and the live 3D map of Vespera" width="100%"></p>

---

## Contents

1. [The idea in one minute](#the-idea-in-one-minute)
2. [Vespera's problems and what VESPERA OS does about each](#vesperas-problems-and-what-vespera-os-does-about-each)
3. [The nine problems, one by one (with screenshots)](#the-nine-problems-one-by-one)
4. [Tide: the on-screen guide agent](#tide-the-on-screen-guide-agent)
5. [Autopilot: the response agent that fixes problems by itself](#autopilot-the-response-agent)
6. [The nine systems and every function inside them](#the-nine-systems-and-every-function-inside-them)
7. [The live 3D digital twin](#the-live-3d-digital-twin)
8. [Interface and design](#interface-and-design)
9. [How to judge it in three minutes](#how-to-judge-it-in-three-minutes)
10. [Architecture and algorithms](#architecture-and-algorithms)
11. [Run it](#run-it)
12. [Honest limits](#honest-limits)
13. [About the builder](#about-the-builder)

---

## The idea in one minute

The hackathon asks: *if you could design technology for a country starting from zero, what would you build first, and why?*

**My answer is the backbone.** Before any single app, Vespera needs one system that keeps messages, electricity, drinking water, money, identity and safety working when the monsoon breaks things. VESPERA OS is that backbone. It is shown as a live 3D digital twin of the whole archipelago: eight islands, three time zones, radio links, ferries, storms, day and night.

Three ideas make it more than a dashboard:

- **Every island can run on its own.** Each island has its own operations hub, power, water, clinic and market. When it is cut off, local life continues and only national services wait.
- **The OS acts by itself.** An autopilot checks every island every second and responds: it sheds loads, starts generators, sends ferries with batteries, water or stranded messages, broadcasts alerts by HF radio and seals the salt vaults.
- **Anyone can understand it.** The app opens on the nine problems of Vespera. Each problem has a ▶ Show me button that plays it on the map, and a talking guide called Tide explains every part of the screen.

---

## Vespera's problems and what VESPERA OS does about each

| # | Vespera's problem | What VESPERA OS does | Where to see it |
|---|---|---|---|
| 1 | **The internet is unreliable** | Island hubs run alone; messages re-route around broken links; with no route they wait safely; ferries carry data; emergency alerts go by HF radio | Story 1 · Resilience · Network · Islands |
| 2 | **Electricity is limited** | Solar plus batteries per island; less important loads switch off first; backup generator starts automatically; a ferry brings a battery bank | Story 2 · Energy · Autopilot |
| 3 | **Drinking water can run out** | Reservoirs watched on every island; below 30% a ferry brings water from the island with the most | Story 3 · Water · Autopilot |
| 4 | **Sea travel is dangerous in the monsoon** | Lanes under storms close; ferries wait or take another route; boats file float plans; warnings escalate until one gets through; rescue launch | Story 4 · Safety |
| 5 | **Trade must work without internet** | SALT money backed by real salt; payments signed on the phone, settled later by radio or by ferry; double-spending caught | Story 5 · Money |
| 6 | **Proving who you are, offline** | ID signed by the ministry; any device verifies it locally in about 2 ms; forgeries rejected; people hide details they don't need to share | Story 6 · Identity |
| 7 | **Three time zones** | Every island runs on its own local clock and sun; day and night sweep across the map zone by zone | Story 7 · Energy · the map |
| 8 | **Medical emergencies across the sea** | Health records travel as priority P1; medical supply ships take open sea lanes only; the hospital is never switched off | Story 8 · Islands |
| 9 | **Monsoon damp can melt the money** | Vault humidity watched; above 72% dehumidifiers switch on automatically; backing of every coin shown live | Story 9 · Money · Autopilot |

---

## The nine problems, one by one

Each problem is a card on the **Story** screen. A card shows what goes wrong, what the OS does, a simple picture, **live numbers that prove it is working right now**, and a **▶ Show me** button that plays the example on the 3D map with step-by-step captions read aloud by Tide.

### 1 · The internet is unreliable

A storm cuts Kestrel off. Its hub switches to **independent mode** (the amber dome): homes, the clinic, solar and water keep running. A message from Velo to Saltmere finds another way: the blocked route is drawn in red, the chosen route in gold. Then Saltmere loses every radio link: messages are stored safely (📦 counter), emergency alerts go out at once by **HF radio**, and a ferry comes to **carry the messages by sea** and delivers them at Calder.

<p align="center"><img src="docs/screenshots/05-internet-reroute.jpg" alt="A message re-routed around a storm" width="49%"> <img src="docs/screenshots/04-internet-ferry.jpg" alt="A ferry collects stranded messages" width="49%"></p>

### 2 · Electricity is limited

Velo's solar inverter breaks. In **saver mode** street lights and dehumidifiers switch off first; the hospital and radio never do. Below 18% the OS reacts within a second: **backup generator on**, and a ferry (gold hull) is sent to fetch a **battery bank** from the island with the most charge.

<p align="center"><img src="docs/screenshots/06-power-autopilot.jpg" alt="Battery bank on its way by ferry" width="80%"></p>

### 3 · Drinking water can run out

Brackwater's desalination pump breaks and the reservoir falls. Below 30% the OS sends a ferry (blue hull) to fill water tanks at the island with the most water and bring them over.

<p align="center"><img src="docs/screenshots/07-water-ferry.jpg" alt="Water delivered by ferry" width="80%"></p>

### 4 · Sea travel is dangerous in the monsoon

A cyclone crosses the western sea. Lanes under the storm turn red and close; ferries wait safely in harbour or take another lane. A fishing boat goes quiet: the warning ladder escalates (phone alert → SMS → HF radio → rescue launch) until the crew is safe.

<p align="center"><img src="docs/screenshots/08-storm-lanes.jpg" alt="Closed sea lanes under a cyclone" width="80%"></p>

### 5 · Trade must work without internet

Neris is cut off but the fish market keeps selling. The payment is **signed on the phone with a real digital signature**, waits, then settles at the national ledger in Calder. A cloned phone spends the same 45 SALT twice offline with the same payment number; the ledger **accepts the first, rejects the copy and freezes the wallet**.

<p align="center"><img src="docs/screenshots/10-money-fraud.jpg" alt="Double-spend caught at the ledger" width="80%"></p>

### 6 · Proving who you are, offline

A harbour officer on remote Velo checks a fisher's ID with no connection. The device checks the ministry's signature locally in about **2 ms**. Change one character of the licence and it is **rejected instantly**. Lina can hide her birth year and wallet and the licence still verifies.

<p align="center"><img src="docs/screenshots/13-identity.jpg" alt="Offline ID check and forgery rejected" width="80%"></p>

### 7 · Three time zones

West is one hour behind the capital, East one hour ahead. On the map, **day and night move zone by zone**: the sea darkens, islands dim at their own local night and town lights come on. Banners show each zone's local time and whether it is day, sunset or night.

<p align="center"><img src="docs/screenshots/17-time-zones-map.jpg" alt="West in daylight while the east is already night" width="80%"></p>

### 8 · Medical emergencies across the sea

Only Tamsin has a hospital. A patient's record travels from Velo as **priority P1**. A squall closes the direct sea lane, so the medical supply ship is routed over open lanes only: Tamsin → Calder → Neris → Velo.

<p align="center"><img src="docs/screenshots/09-medical-route.jpg" alt="Medical supply ship on the safe route" width="80%"></p>

### 9 · Monsoon damp can melt the money

SALT money is backed by salt, and salt dissolves above 72% humidity. In the monsoon the OS **seals the vaults by itself** with dehumidifiers, and the backing of every coin stays visible.

<p align="center"><img src="docs/screenshots/11-salt-vaults.jpg" alt="The OS seals the salt vaults" width="80%"></p>

---

## Tide: the on-screen guide agent

Tide is a small floating sea-drop robot I designed for this project. It makes a complex system understandable in a minute, without reading anything.

<p align="center"><img src="docs/screenshots/02-tide-welcome.jpg" alt="Tide greets the visitor" width="49%"> <img src="docs/screenshots/03-tide-tour.jpg" alt="Tide highlights a part of the screen" width="49%"></p>

| What Tide does | How |
|---|---|
| **Greets** people when the app opens | Floats in, waves, offers *Start the tour*, *Jump to a demo* or *Not now* |
| **Gives a guided tour** of the whole screen (19 stops) | Flies to each part, puts a glowing spotlight on it, explains it in a bubble and **reads it aloud**; Back / Next or the arrow keys |
| **Explains any system part by part** | Every system has an *Explain … with Tide* button: Tide switches to the right tab and walks through each section (e.g. Money: backing, vaults, how a payment travels, settlement, the rules; Identity: the digital ID, selective disclosure, offline verification, forgery test) |
| **Narrates every demo** | Sits beside the caption and reads each step; the demo waits until Tide finishes speaking |
| **Stays out of the way** | Parks small in the corner between the panel and the map; click it to replay the tour; 🔊 mutes the voice |

<p align="center"><img src="docs/screenshots/12-money-walkthrough.jpg" alt="Tide explaining how a payment travels" width="80%"></p>

The voice uses the browser's built-in speech synthesis, so it needs no internet and no external service. Tide is a scripted guide (it does not call a language model), which keeps it fast, predictable and usable offline.

---

## Autopilot: the response agent

Every second, the autopilot checks every island and **acts without an operator**. Each response is listed with its steps and its status (*in progress*, *waiting* or *resolved*) on the Overview and on each island. Ferries on a mission change colour and are labelled on the map. The autopilot can be switched off to compare.

| Situation it detects | What it does by itself |
|---|---|
| Battery below 18% | Sheds non-essential loads, starts the hub's backup generator, sends the nearest free ferry to collect a battery bank from the island with the most charge and deliver it |
| Water below 30% | Sends a ferry to fill water tanks at the island with the most water and deliver them |
| Island cut off with emergency alerts waiting | Broadcasts every P0 alert at once by HF radio, which needs only the hub battery |
| Island cut off with messages piling up | Sends ferries trip after trip to collect messages (and signed payments) and deliver them at the first connected harbour |
| Salt vault humidity above 72% | Switches on the vault dehumidifiers so the reserve stops dissolving |
| A sea lane closes during a mission | Re-routes the ferry over open lanes; if none is open, it waits and says why |

<p align="center"><img src="docs/screenshots/15-island-autopilot.jpg" alt="What VESPERA OS is doing for Saltmere" width="49%"> <img src="docs/screenshots/16-overview-autopilot.jpg" alt="Autopilot list on the Overview" width="49%"></p>

The autopilot is a rule-based decision engine with shortest-path routing (described below). It runs entirely in the browser.

---

## The nine systems and every function inside them

The left dock opens each system. Every system panel has the same anatomy: what it does and why it matters → sub-tabs → a main visual drawn from live data → *Try it* controls → *How it works*. Opening a system also switches the 3D map to that system's layers.

### Story (start here)
| Function | Solves |
|---|---|
| Nine problem cards with picture, live proof numbers and ▶ Show me | Makes the whole project understandable at a glance |
| Live step progress on the card while its demo plays | Shows exactly where the story is |

### Overview
| Function | Solves |
|---|---|
| Country in four numbers: islands online, average battery, water reserve, salt backing | National situation at a glance |
| *What the OS is doing on its own* (autopilot list) | Shows every automatic response and its steps |
| National health map and island health matrix | Which island is healthy, cut off or critical |
| Every system in one line; national event log (click to fly to the island) | One place for all activity |

### Resilience: seven layers against an unreliable internet
<p align="center"><img src="docs/screenshots/14-resilience.jpg" alt="Seven resilience layers, layer 4 selected" width="80%"></p>

| Layer | Function | Solves |
|---|---|---|
| 1 | Each island works on its own hub | Local life continues when cut off |
| 2 | Many paths, not one (shortest working route) | Single link failures |
| 3 | Store, then forward | Nothing is lost when there is no path |
| 4 | Ferries carry data | Radio completely down |
| 5 | Most important first (P0 alerts, P1 health, P2 payments, P3 messages) | Low power or bandwidth |
| 6 | Services that need no internet (offline ID, offline payments) | Long outages |
| 7 | Backup channels for warnings (app → SMS → HF radio → rescue boat) | Warnings must always get through |

Each layer is a selectable button with its own live status and guided demo.

### Network (Tideline)
| Function | Solves |
|---|---|
| Radio web of 12 links with live states (active, degraded, disrupted, restored) | Problem 1 |
| Moving data packets, routed hop by hop; packets fall back to the queue if a link dies mid-flight | Problem 1 |
| Store-and-forward priority queues per island | Problem 1 |
| Ferries carrying data, with crates on deck and delivery pop-ups | Problem 1 |
| Try it: cut an island off or put a storm over it | Lets judges break the network |

### Energy (Sunbank)
| Function | Solves |
|---|---|
| Solar output follows each island's own sun, cut by monsoon cloud and storms | Problems 2 and 7 |
| Battery per island with normal (>35%), saver (18–35%) and critical (<18%) modes | Problem 2 |
| Load shedding: dehumidifiers and street lights first, desalination at critical; hospital and radio never | Problem 2 |
| Energy flow, generation vs demand chart, sun across three time zones | Problems 2 and 7 |
| Backup generator with fuel level (started by the autopilot) | Problem 2 |
| Try it: drag a battery, cause an inverter fault | Lets judges cause a blackout |

### Water (Aqua)
| Function | Solves |
|---|---|
| From sea to tap chain (shows where it breaks) | Problem 3 |
| Reservoir per island with a 30% danger line | Problem 3 |
| Water tanker by ferry (manual or automatic) | Problem 3 |
| Try it: cause a shortage, then respond | Lets judges test it |

### Money (Brine)
| Function | Solves |
|---|---|
| SALT money: 1 tonne of reserve salt backs 1,000 SALT; live backing gauge | Problem 5 |
| Three salt vaults; salt dissolves above 72% humidity; dehumidifiers seal them | Problem 9 |
| Everyday trade between islands (salt, fish, grain, fuel) signed and settled continuously | Problem 5 |
| Payments signed with ECDSA P-256; waiting → on the way (radio or ferry) → settled at Calder | Problem 5 |
| Offline limit of 50 SALT and per-wallet payment numbers; double-spend caught, wallet frozen, shop paid from a guarantee fund | Problem 5 |
| Try it: pick an island, cut it off, pay a local shop | Lets judges trade offline |

### Identity (Harbor Pass)
| Function | Solves |
|---|---|
| Digital ID with name, birth year, fishing licence and wallet, each signed by the ministry | Problem 6 |
| Selective disclosure: hide claims you don't need to share | Problem 6 |
| Offline verification with the ministry's public key in about 2 ms | Problem 6 |
| Forge the licence: the signature fails and the pass is rejected | Problem 6 |
| Check history with island, time, result and speed | Problem 6 |

### Islands (Island Hubs)
| Function | Solves |
|---|---|
| Every island has real 3D facilities: operations hub, homes, hospital or clinic, market, school, police, fire, government office, solar farm, water works, port, salt works | Problems 1 and 8 |
| Independent mode: local services keep running, national services queue | Problem 1 |
| Send an emergency message (radio) or medical supplies (sea) between any two islands; the OS explains the route it chose and what was blocked | Problems 1, 4 and 8 |
| Disruption and recovery timeline | Accountability |

### Safety (Monsoon Sentinel)
| Function | Solves |
|---|---|
| Moving storms and cyclones; paint a storm anywhere with the mouse | Problem 4 |
| Sea-lane risk: open, caution, closed; ferries held in harbour | Problem 4 |
| Warning escalation ladder and boat float plans with search and rescue | Problem 4 |
| Shelter readiness per island | Problem 4 |

---

## The live 3D digital twin

<p align="center"><img src="docs/screenshots/18-monsoon-storm.jpg" alt="Monsoon storm with rain over the western sea" width="49%"> <img src="docs/screenshots/19-map-top-dock.jpg" alt="Map docked along the top" width="49%"></p>

- **Eight sculpted islands** with terrain, trees and every facility, radio arcs with moving packets, battery columns, reservoir discs, ferries, a fishing boat and a rescue launch.
- **A living sea:** five wave trains, sun glitter, sky reflections, deeper water away from the coasts and shoreline foam.
- **Real-looking storms:** spiralling cloud bands, rain under every storm, lightning, and rough white-capped water.
- **Day and night by time zone:** the sea darkens zone by zone, islands dim at their local night and town lights switch on; dashed lines mark the zone borders.
- **Map layers:** radio, solar, water, shipping and storms; each system switches on the layers that matter to it.
- **Camera:** drag to rotate, right-drag or Shift-drag to move, scroll or pinch to **zoom toward the point under the cursor**; zoom, rotate, tilt and reset buttons; views for the nation, the capital and the harbour. Zooming the map never zooms the page.
- **Fixed dock:** keep the map on the side or along the top, make it large or full screen, or hide it; the choice is remembered.
- **2D fallback** when WebGL is unavailable, and automatic quality reduction on slow devices.

---

## Interface and design

<p align="center"><img src="docs/screenshots/20-light-theme.jpg" alt="Light theme" width="66%"> <img src="docs/screenshots/21-mobile.jpg" alt="Phone layout" width="24%"></p>

- **A harbour-master's console.** Vespera lives by the sea, so the interface looks like a chart-table console: deep-ocean glass panels with brass edges over faint depth-contour lines.
- **3D console keys.** Every button is raised and presses in when clicked; active controls glow in sea-glass; the chosen tab or mode looks like a pressed key with a small light.
- **Two themes:** dark (Abyssal) and light (Alabaster), one toggle.
- **The logo:** *Vesper* is the evening star sailors steer by. The mark is a faceted brass compass star over three waves, one for each time zone.
- **Type:** Bricolage Grotesque for titles, Instrument Sans for text, JetBrains Mono for live numbers.
- **Responsive** from wide screens to phones, visible keyboard focus, reduced motion respected.

---

## How to judge it in three minutes

1. Open the app. **Tide** greets you; press *Start the tour* (about a minute, with voice) or *Not now*.
2. On **Story**, press **▶ Show me** on problem 1 (internet), then problem 2 (power). Watch the map and the live numbers.
3. Break something yourself: click **Saltmere** on the map, press **Cut Saltmere off** and **Simulate Power Fault**, set speed to **12×**. Watch the *What VESPERA OS is doing* box fill with automatic actions.
4. Open **Money** and press **Explain Money with Tide**.
5. Press **Monsoon** in the top bar, then **12×**, and watch storms, closed lanes and night moving across the three time zones.

**Keyboard:** 1–9 open systems · E explain mode · M system map · Esc ends a demo · ← → move through Tide's tour.

---

## Architecture and algorithms

```
Core       simulation clock · world model · event bus · autopilot      src/engine/engine.js
Systems    Network · Energy · Water · Money · Identity · Safety        (state and rules in the engine)
Stories    nine problem demos + seven resilience layer demos           src/scenarios.js
Shell      3D map (Three.js)                                           src/scene/archipelago.js, facilities.js
           panels, Story cards, charts                                 src/ui/panels.js, charts.js, ui.js
           Tide guide agent                                            src/ui/guide.js
           map dock and camera                                         src/ui/mapwindow.js
```

**One source of truth.** The engine holds the whole country. The 3D map and the panels only read it; the interface changes it only through `engine.act()`. Systems talk through events (`engine.emit`), which feed the event log, the notifications and the system map.

| Algorithm or technique | Used for |
|---|---|
| Breadth-first search over working radio links | Everyday packets re-route the moment a storm cuts a link |
| Dijkstra shortest path over working links or open sea lanes | Traced messages, medical ships and autopilot ferry missions; the blocked part of the normal route is reported |
| Store-and-forward queues with four priorities (P0–P3) | Nothing is lost; alerts and health records always go first |
| Power-mode send policy | Normal sends everything; saver sends everything more slowly; critical sends only alerts and health records |
| Energy model per island | Solar from local sun angle × season × storms; battery sized to each island; load shedding by mode |
| Rule-based autopilot with mission ferries | Picks the free ferry that can finish soonest, plans multi-stop routes (donor → target), re-plans if a lane closes, returns home |
| WebCrypto ECDSA P-256 | Real signatures for ID claims and payments; offline verification |
| Per-wallet payment numbers (nonces) | Double-spend detection at the ledger |
| Custom GLSL ocean shader | Waves with analytic slopes, sun glitter, storms and per-time-zone day and night |
| DOM patching (`src/ui/morph.js`) | Panels refresh twice a second without breaking buttons under the cursor |
| Browser speech synthesis | Tide's voice, offline |

**Tech stack:** Vite · plain JavaScript modules · Three.js 0.128 (pinned) · WebCrypto · Web Speech API · no backend, no framework, one runtime dependency.

---

## Run it

Requires Node.js 20.19 or newer.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # production build in dist/
```

---

## Honest limits

- This is a **simulation**. Islands, sensors, radios and ferries are modelled in the browser; the routing, priorities, load shedding, autopilot rules, ledger rules and signatures are real logic running on that model.
- Tide is a **scripted guide** and the autopilot is a **rule-based** agent; neither uses a language model or an external service.
- Tide's voice depends on the voices installed in the browser; it can be muted.
- The 3D map needs WebGL; without it the app switches to a 2D map.

---

## About the builder

**Arman Ahmed Miraj** designed and built VESPERA OS on his own for the DIU Dev Meetup 2026 hackathon: the idea, the simulation engine, the 3D digital twin, the autopilot, the Tide guide, the interface and the logo.

Computer Science and Engineering student at **Daffodil International University**, Dhaka, Bangladesh.

GitHub: [@ArmanAhmedMiraj](https://github.com/ArmanAhmedMiraj)

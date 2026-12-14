# Chop & Build the Sky Tower 3D — CrazyGames Submission Kit

## Basic Info
- **Game Title:** Chop & Build the Sky Tower 3D
- **Short Tagline:** Chop blocky trees with a floating mech axe and build a 100-floor clockwork sky tower into space!
- **Category / Genre:** Clicker / Incremental / 3D / Tycoon / Casual
- **Tags:** `3d`, `clicker`, `idle`, `incremental`, `tycoon`, `building`, `roblox`, `chopping`, `woodcutting`, `tower`, `upgrade`, `casual`, `mobile`
- **Supported Platforms:** Desktop (16:9) & Mobile/Tablet (Portrait & Landscape, Touch + Virtual Joystick)
- **Language:** English
- **Orientation:** Responsive (Landscape & Portrait supported)

## Short Description (Card / Meta)
Pilot a floating mechanical axe across a bright blocky island, chop chunky trees with juicy physics, and watch logs fly magnetically into your crane to construct a 100-floor Mechanical Clockwork Sky Tower into space!

## Full Description (Game Page)
Welcome to **Chop & Build the Sky Tower 3D** — a vibrant, Roblox-style 3D woodcutting and sky-tower incremental game!

Start beside a sunny island grove and Floor 1 of your clockwork construction pad. Within seconds, your hovering Mech Axe carves voxel bites out of chunky Oak trees, sends timber toppling to the ground, and launches logs magnetically straight into the tower crane to build Floor 2 and start earning passive coins every second.

### Escalating 100+ Floor Architecture
Watch your tower evolve floor by floor across 6 distinct visual eras:
- **Timber Era (F1–10):** Chunky wooden workshops, spinning brass gears, and ticking 3D clock faces.
- **Stone Era (F11–25):** Chiseled masonry battlements and rising scaffolds.
- **Steel Era (F26–45):** Riveted industrial panels and radar beacons.
- **Glass Era (F46–65):** Gleaming sky-reflecting towers piercing the clouds.
- **Golden Crystal Era (F66–85):** Faceted gold & amethyst spires.
- **Orbital Spire (F86–100+):** High-tech orbital architecture rising into starry space!

### Unlock Biomes, Island Machines & Sky Landmarks
- **4 Island Biomes:** Unlock mechanical archway gates to **Birch & Cherry Meadow (F6)**, **Crystal Quarry (F20)**, and **Golden Redwood Ridge (F40)**.
- **4 Active Island Machines:** Automatically build **Sawmill Turbo (F5)**, **Wind-Turbine Bank (F10)**, **Magnet Spire (F18)**, and **Solar Relay (F30)** around your pad.
- **4 Colossal Sky Landmarks:** Climb past the **Cloud Dock (F15)**, pierce the **Stratosphere Ring (F35)** and **Clockwork Moon Gate (F60)**, and dock with the **Orbital Space Station (F100)**!

### Juicy Active Gameplay & Deep Progression
- **Evolving Tools & Drones:** Upgrade from **Mech Axe → Chainsaw → Plasma Cutter** and deploy up to 8 **Auto-Lumberjack Drones**.
- **Combo Meter & Overdrive Spin:** Chain felled trees up to a **×2.5 Combo**, collect **Golden Gear Orbs** to trigger **Sawmill Overclock**, and press **Space (Spin)** for a 360° Whirlwind Spin!
- **Mini-Events & Timed Rushes:** Hunt **Giant Ancient Trees**, **Keystone Monoliths**, parachuting **Sky Crates**, and 45-second **Timber Rush** contracts.
- **Prestige Layers & Daily Retention:** Perform **Sky Rebirth** at Floor 25 for permanent **Sky Gear** skills (including an expandable **Offline Clockwork Vault** up to 12h), complete rotating **Daily Contracts** for **Blueprint Stars** & Trail VFX, and reach Floor 100 for **Orbital Ascension**!

## Controls
- **Desktop:**
  - `W A S D` / `Arrow Keys` — Fly tool around the island
  - `Left Click` (ground or tree) — Auto-fly to target
  - `Click & Drag` — Orbit camera
  - `Mouse Wheel` — Zoom in / out
  - `Space` — Activate Overdrive 360° Spin (when charged)
  - `U` — Open Workshop (Upgrades / Sky Gears / Skins & Trails)
  - `V` — Toggle Tower View (with Elevator Floor Slider & Photo Mode)
  - `P` / `Esc` — Pause & Tower Overview
- **Mobile / Tablet:**
  - `Left Thumb` — Virtual Joystick
  - `Right Drag` — Orbit camera
  - `Pinch` — Zoom in / out
  - `Tap Tree / Ground` — Fly to target (auto-chop triggers automatically in reach)

## Included Files in `marketing/crazygames/`
- `cover_landscape_1920x1080.png` — 16:9 Landscape Cover (`1920×1080`, full-bleed, title only)
- `cover_portrait_800x1200.png` — 2:3 Portrait Cover (`800×1200`, full-bleed, title only)
- `cover_square_800x800.png` — 1:1 Square Cover (`800×800`, full-bleed, title only)
- `preview_landscape_16x9.mp4` — 16:9 Silent Gameplay Preview (`1920×1080`, H.264, <= 20s, no audio, no cursor)
- `preview_portrait_2x3.mp4` — 2:3 Silent Gameplay Preview (`1080×1620`, H.264, <= 20s, no audio, no cursor)
- `../../chop-and-build-sky-tower-3d-crazygames.zip` — Production Build Zip (`~0.71 MB`)

## CrazyGames QA Checklist
- [x] CrazyGames SDK v3 loaded (`https://sdk.crazygames.com/crazygames-sdk-v3.js`) with safe local fallback
- [x] `loadingStart` / `loadingStop`, `gameplayStart` / `gameplayStop`, `happytime()` integrated
- [x] `requestAd("rewarded")` & `requestAd("midgame")` mute audio & pause loop on `adStarted`
- [x] Cloud Save (`SDK.data`) + reliable `localStorage` auto-save
- [x] Zero external links, zero login walls, < 1s load time, responsive Desktop & Mobile HUD
- [x] 100% inanimate subjects only, zero music (pure procedural Web Audio foley)

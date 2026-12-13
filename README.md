# Chop & Build the Sky Tower 3D

A Roblox-style 3D chopping and sky-tower incremental game built with **Three.js**, **Vite**, and **CrazyGames SDK v3** by **F7 Developer**.

## Features
- **Vibrant Blocky 3D Island:** Oak, Birch, Cherry, Crystal Pine, and Golden Redwood trees surrounding a central mechanical clockwork construction pad.
- **Tactile Chopping Juice:** Floating mechanical tool (Mech Axe -> Chainsaw -> Plasma Cutter), hit-squash, flying wood chips, timber toppling physics, and logs flying magnetically into the tower crane.
- **100+ Escalating Tower Floors:** Timber -> Stone -> Steel -> Glass -> Golden Crystal -> Orbital Spire into space, with an external glass elevator and Tower View camera.
- **9 Upgrades (`1x / 10x / Max`):** Tool Power, Swing Speed, Multi-Tree Cleave, Magnet Radius, Auto-Lumberjack Drones, Crane Build Speed, Timber Quality, Rare Crystal Trees, and Golden Timber Frenzy.
- **Retention & Progression:** Sky Rebirth (Sky Gears prestige), Auto-Save (`localStorage` + backup slot), Offline Tower Earnings, 22 Achievements, and 7-Day Daily Rewards.
- **100% Inanimate & Zero Music:** Only tools, trees, logs, cranes, gears, windmills, and tower floors — pure procedural Web Audio foley (wood chops, chainsaw buzz, tree crashes, crane ratchets, construction snaps, soft wind).
- **CrazyGames SDK v3 Ready:** `loadingStart/Stop`, `gameplayStart/Stop`, `happytime`, `requestAd("rewarded" | "midgame")` with strict audio mute + loop freeze on `adStarted` and safe local fallback.

## Development
```bash
npm install
npm run dev      # local dev server
npm run build    # production build to dist/
npm run sim      # run economy pacing simulator
npm run zip      # create CrazyGames upload zip from dist/
```

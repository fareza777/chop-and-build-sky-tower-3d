# Chop & Build the Sky Tower 3D

A super-juicy, Roblox-style 3D chopping and sky-tower incremental game built with **Three.js**, **Vite**, and **CrazyGames SDK v3**.

## Features
- **Vibrant 4-Biome Blocky Island:** Oak Grove, Birch & Cherry Meadow, Crystal Quarry, and Golden Redwood Ridge — complete with mechanical biome gates, terraced hills, a wooden pier, a spinning sawmill, and layered sky clouds & airships.
- **Tactile Chopping Juice:** Floating mechanical tool (**Mech Axe -> Chainsaw -> Plasma Cutter**), directional **Voxel Bite Marks**, bright tree stumps, 3D slash trails, micro hit-stop, **Combo Multiplier (up to ×2.5)**, **Overdrive 360° Whirlwind Spin (`Space`)**, and logs arcing magnetically into the crane.
- **100+ Escalating Clockwork Floors:** Timber -> Stone -> Steel -> Glass -> Golden Crystal -> Orbital Spire into space, featuring working 3D rotating clock faces, tiered roofs, golden completion beams, and an interactive **Tower View** elevator slider + Photo Mode.
- **Deep Progression & Retention:** 9 Upgrades (`1× / 10× / Max`), **Giant Ancient Tree** & **Sky Crate** mini-events, 1-line **Mini-Quest Tracker**, **Sky Rebirth** + **Sky Gear Skill Tree (5 permanent nodes)**, 4 milestone **Tool & Crane Skins**, 25 Achievements, 7-Day Daily Rewards, Auto-Save + **CrazyGames Cloud Save**, and Offline Tower Earnings.
- **100% Inanimate & Zero Music:** Only mechanical tools, trees, logs, cranes, gears, clocks, windmills, and tower floors — pure procedural Web Audio foley only.
- **CrazyGames SDK v3 Compliant:** Fast < 1s boot, `loadingStart/Stop`, `gameplayStart/Stop`, `happytime()`, `requestAd("rewarded" | "midgame")` with strict audio mute & loop freeze on `adStarted`.

## Development
```bash
npm install
npm run dev      # local dev server
npm run build    # production build to dist/
npm run sim      # run economy pacing simulator
npm run zip      # create CrazyGames upload zip (~0.7 MB) from dist/
```

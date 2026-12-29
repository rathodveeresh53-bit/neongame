# NEON RUSH — Cyber Runner 2099

A playable 3D cyberpunk endless runner built with **Three.js**, **React 18**, **TypeScript**, **Vite**, and the **Web Audio API**.

## Features

- **3D Futuristic Metropolis**: Infinite recycled 3-lane wet asphalt highway, neon skyscrapers, holographic billboards, traffic-light gantries, elevated sky-lane traffic, orbiting patrol drones, horizon synth sun, stage-reactive fog/lighting, and an AI security hunter drone chasing behind the runner.
- **Articulated 3D Runner & 4 Unlockable Characters**: Procedural cyberpunk runner with smooth running, jumping, sliding, lane-banking, idle, and crash animations. Unlock **VEX-01**, **NOVA-X**, **SOLAR-9**, and **APEX-7** with collected coins.
- **7 Obstacle Types**: Road barriers, moving cyber vehicles, overhead laser gates (slide under), armored roadblocks, electric barriers (jump over), construction rigs, and hovering security drones (slide under).
- **Power-Ups & Combo Scoring**: Energy coins with combo multipliers (`x1`–`x5`), **Magnet**, **Shield**, **Overdrive (Speed Boost)**, and **2x Coins**.
- **5 Distance-Based Stages**: *Neon Streets*, *Cyber Highway*, *Industrial Zone*, *Digital District*, and *AI Core City* with progressive speed, obstacle density, and atmospheric lighting transitions.
- **Procedural Synthwave Audio**: Real-time Web Audio API background music (scaling with stage) and synthesized sound effects with independent Music/SFX volume sliders and mute toggle.
- **Persistence & Quality Settings**: LocalStorage saves top-10 high scores, total coins, unlocked characters, and graphics quality (**Low / Medium / High** bloom & shadows).
- **Desktop & Mobile Controls**:
  - `ArrowLeft` / `A` or Swipe Left — Move Left
  - `ArrowRight` / `D` or Swipe Right — Move Right
  - `ArrowUp` / `W` / `Space` or Swipe Up — Jump
  - `ArrowDown` / `S` or Swipe Down — Slide (fast-drop slide when mid-air)
  - `Escape` / `P` — Pause / Resume

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## Tech Stack

- Three.js (`EffectComposer` + `UnrealBloomPass`)
- React 18 + TypeScript
- Vite
- Web Audio API
- LocalStorage

# Evermore — Retro Top-Down Action RPG

A retro 16-bit top-down Action RPG built with **Phaser JS** (locally bundled via Vite + TypeScript), inspired by *Secret of Evermore*.

## Features
- **Local Phaser JS + procedural 16-bit pixel art & Web Audio SFX** — zero external CDN dependencies, crisp integer `2×` nearest-neighbor rendering (`640×400`).
- **Goudvis the Cat Companion** — follows you through Prehistoria, sniffs and digs up hidden alchemy ingredients (`E`), helps fight enemies, and can be controlled directly (`Tab`).
- **Weapon Leveling & Hold-to-Charge (`Botknots Lv.1–3`)** — hold `Space` to charge up to your current weapon level (*Krachtslag*, 360° *Wervelslag*, *Oerknal-Sprong*).
- **Two Playfields** — clear all 6 enemies in **Prehistoria-Dal** to unlock the ruins portal to **Spinnenburcht** and face the giant top-of-screen ribcage spider boss **Pantser-Spin Thraxx**.
- **Main Menu, Pause Overlay & Fullscreen Toggle**.

## Controls
- **WASD / Arrow Keys**: Move
- **Space** (tap / hold): Attack / Charge Weapon
- **E**: Command Goudvis to sniff / Read signposts
- **Tab**: Switch between Hero and Goudvis
- **1 / 2**: Alchemy (*Vuurbal*: As + Was, *Genezing*: Wortel + Water)
- **P / Esc**: Pause menu
- **F**: Fullscreen toggle
- **M**: Mute/unmute retro SFX

## Run Locally
```bash
npm install
npm run dev
```

Build for production:
```bash
npm run build
```

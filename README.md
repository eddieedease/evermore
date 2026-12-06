# Evermore — Retro Top-Down Action RPG

A retro 16-bit top-down Action RPG built with **Phaser JS** (locally bundled via Vite + TypeScript), inspired by *Secret of Evermore*. Title: **Evermore | Legend of Goudvis**.

## Features
- **Local Phaser JS + procedural 16-bit pixel art & Web Audio SFX** — zero external CDN dependencies, 1280×800 canvas with integer 4× world zoom and a pixel-exact bitmap-style font.
- **Goudvis the Cat Companion** — follows you through Prehistoria, sniffs and digs up hidden alchemy ingredients (`E`), helps fight enemies, and can be controlled directly (`Tab`).
- **Weapon Leveling & Hold-to-Charge (`Botknots Lv.1–3`)** — hold `Space` to charge up to your current weapon level (*Krachtslag*, 360° *Wervelslag*, *Oerknal-Sprong*).
- **Four Playfields** — clear all 6 enemies in **Prehistoria-Dal** to unlock the ruins portal to **Spinnenburcht** and face the giant top-of-screen ribcage spider boss **Pantser-Spin Thraxx**.
- **Field 3 — Schemergewelf (Shadow Crypt)**: a pitch-dark crypt with real Phaser 4 dynamic lighting. Your lantern slowly runs out of oil; light the 4 fire bowls with a *charged* strike or a Vuurbal. Shadow wraiths are untouchable in the dark — lure them into the firelight to burn and hit them. Switch to Goudvis (`Tab`) for cat night vision.
- **Field 4 — Vorstmeer (Frost Lake)**: momentum-based sliding on lake ice, open water that dumps you back on the shore, and thin ice that cracks under the hero but carries the light-footed cat. Gather 5 Zonnescherven (sun shards) to melt the ice gate and reach the Sun Altar, while frost wisps fire chilling icicles.
- **Procedural eerie background music** — a different Web Audio mood per area (title, valley, spider lair, crypt, frost lake, ending), no audio files.
- **Main Menu, Pause Menu (fullscreen, sound, controls overview)**.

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

## Credits
- Font: **BoldsPixels** by [YukiPixels](https://yukipixels.itch.io/boldpixels), licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

# Evermore — Retro Top-Down Action RPG

A retro 16-bit top-down Action RPG built with **Phaser JS** (locally bundled via Vite + TypeScript), inspired by *Secret of Evermore*. Title: **Evermore | Legend of Goudvis**.

## Features
- **Local Phaser JS + procedural 16-bit pixel art & Web Audio SFX** — zero external CDN dependencies, 1280×800 canvas with integer 4× world zoom and a pixel-exact bitmap-style font.
- **Goudvis the Cat Companion** — follows you through Prehistoria, sniffs and digs up hidden alchemy ingredients (`E`), helps fight enemies, and can be controlled directly (`Tab`).
- **Weapon Leveling & Hold-to-Charge (`Botknots Lv.1–3`)** — hold `Space` to charge up to your current weapon level (*Krachtslag*, 360° *Wervelslag*, *Oerknal-Sprong*).
- **A small story across 3 villages** — start in **Klaverhoeve**: the sun is growing cold and the Sun Stone lies shattered on the Frost Lake. Talk to Grandma Brem, get the Botknots from Smith Joris and herbs from Lies. After the spider lair you reach **Mosgrond** (lantern from Sexton Ward for the crypt), and after the crypt **Rijpdal** (Ziener Vera and ice-fisher Olaf). Enter houses, talk to NPCs (`E`), read books and signs. Villages are safe and heal you; quest markers (`!`) and the HUD objective show what to do next. Story flags and stats carry over everywhere.
- **Four Playfields with 5 escalating waves each** — every wave is announced, spawn points are telegraphed, and enemies get +16% HP, +8% damage and +5% speed per wave. Survive 5 waves in **Prehistoria-Dal** (wild boars that charge, spit plants, giant slimes that split) to open the ruins portal to **Spinnenburcht**, where 4 waves of scarabs and venom-spitting spiders guard the sleeping spider boss **Pantser-Spin Thraxx**, who wakes up in wave 5.
- **New enemy patterns** — chargers (telegraph, then dash), shooters (seed fans, slowing venom), swoopers (crypt bats that circle and dive), slammers (frost golems with a telegraphed ground slam) and splitters.
- **Field 3 — Schemergewelf (Shadow Crypt)**: a pitch-dark crypt with real Phaser 4 dynamic lighting. Your lantern slowly runs out of oil; light the 4 fire bowls with a *charged* strike or a Vuurbal. Shadow wraiths are untouchable in the dark — lure them into the firelight to burn and hit them. Waves of skeletons, bats and wraiths; the exit opens once all bowls burn and all 5 waves are beaten. Switch to Goudvis (`Tab`) for cat night vision.
- **Field 4 — Vorstmeer (Frost Lake)**: momentum-based sliding on lake ice, open water that dumps you back on the shore, and thin ice that cracks under the hero but carries the light-footed cat. Gather 5 Zonnescherven (sun shards) and beat 5 waves of frost wolves, ice golems, wisps and snow slimes to melt the ice gate and reach the Sun Altar.
- **Procedural eerie background music** — a different Web Audio mood per area (title, valley, spider lair, crypt, frost lake, ending), no audio files.
- **Main Menu, Pause Menu (fullscreen, sound, controls overview)**.

## Controls
- **WASD / Arrow Keys**: Move
- **Space** (tap / hold): Attack / Charge Weapon
- **E**: Talk / read / command Goudvis to sniff (also advances dialogue)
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

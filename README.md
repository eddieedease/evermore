# Evermore | Legend of Goudvis

A retro top-down action RPG inspired by *Secret of Evermore* (SNES), about the adventures of a hero and Goudvis, a tuxedo cat. Built with **Phaser 4**, **TypeScript** and **Vite**.

The sun is growing cold. The Sunstone lies shattered on Frost Lake, and you and Goudvis travel north to gather its five shards.

![Title screen: the hero and Goudvis by the water](docs/screenshots/title.png)

| | |
|---|---|
| ![Cloverstead village](docs/screenshots/village.png) | ![Frost Lake](docs/screenshots/lake.png) |
| ![Vorgrim, the Sun Eater](docs/screenshots/vorgrim.png) | ![Goudvis alone in the dark](docs/screenshots/dark.png) |

<details>
<summary>One more, from late in the final battle (spoiler)</summary>

![Goudvis leaps back with the Sunstone](docs/screenshots/leap.png)

</details>

## Run it

```bash
npm install
npm run dev
```

`npm run build` makes a production build in `dist/`, and `npm run typecheck` only checks types. To put the game online, upload the contents of `dist/` to any static web host; a subfolder works too. Opening `dist/index.html` straight from disk does not work, because browsers block that.

## Controls

| Key | Action |
|---|---|
| WASD / arrows | Move |
| Space (tap / hold) | Attack / charge the weapon |
| E | Talk, read, or send Goudvis sniffing for ingredients |
| Q | Open the magic ring |
| Tab | Switch between the hero and Goudvis |
| P / Esc | Pause menu |
| F / M | Fullscreen / mute |

In the magic ring: arrows or A/D turn it, Space, Enter or E casts the spell at the top, and Q or Esc closes it. The game is frozen while the ring is open.

## The journey

| # | Area | What happens |
|---|---|---|
| 1 | Cloverstead (village) | Gran Brem sends you off, Blacksmith Joris gives you the Bone Club |
| 2 | Prehistoria Valley | 5 waves unseal the ruins |
| 3 | Spider Lair | 3 waves, then the boss Thraxx: hit his heart when the ribcage opens |
| 4 | Mossvale (village) | Mayor Ida and Sexton Ward: get the lantern |
| 5 | Twilight Crypt | 5 waves in the dark; light 4 braziers with a charged swing or Fireball |
| 6 | Frosthollow (village) | Seer Vera and Ice Fisher Olaf prepare you for the ice |
| 7 | Frost Lake | 5 waves and 5 sun shards; only Goudvis can cross thin ice |
| 8 | Sunless Summit | The final battle against Vorgrim, the Sun Eater, in three acts |

## Systems

- **Weapon:** the Bone Club levels from 1 to 3 through use. Each level adds a charge tier: Power, Whirlwind, Quake.
- **Magic:** Fireball (Ash + Wax) and Heal (Root + Water). Goudvis digs up the ingredients.
- **Waves:** enemies gain 16% HP, 8% damage and 5% speed per wave.
- **Saving:** 3 slots, stored in the browser (`localStorage`).
  - The game autosaves when you enter an area and after story conversations.
  - In villages you can also save from the pause menu, exactly where you stand.
  - Action areas restart from their entrance when loaded.

## Where things live

| Path | Contents |
|---|---|
| `src/scenes/` | Boot, main menu, game and HUD scenes |
| `src/zones/` | Logic for villages, crypt, frost lake and the final battle |
| `src/world/` | Maps, waves, villages, NPCs and dialogue |
| `src/combat/`, `src/entities/` | Enemies, projectiles, Goudvis, Thraxx, Vorgrim |
| `src/magic/spells.ts` | Spell list: names, costs, icons |
| `src/ui/RingMenu.ts` | The ring menu |
| `src/state/` | Story flags and save slots |
| `src/assets/` | Loads the art below; only small icons and effects are still drawn in code |
| `src/assets/sprites/` | PNG sprite sheets: Goudvis, the hero and villagers (made by the scripts in `tools/`) |
| `src/assets/scenery/` | PNG houses, trees, props and furniture (made by `tools/draw_scenery.py`) |
| `src/assets/enemies/` | PNG enemy animations and projectiles (made by `tools/draw_enemies.py`) |
| `src/assets/lair/` | PNG parts of Thraxx, webs and cave props (made by `tools/draw_lair.py`) |
| `src/assets/realms/` | PNG props of the crypt and Frost Lake (made by `tools/draw_realms.py`) |
| `src/assets/finale/` | PNG parts of Vorgrim, the summit and its skies (made by `tools/draw_finale.py`) |
| `src/world/cave.ts`, `src/world/crypt.ts` | Paint the Spider Lair and the crypt |
| `src/combat/enemyAnimation.ts` | Chooses when an enemy walks, winds up, attacks or flinches |
| `src/world/outdoors.ts` | Paints grass, paths, shores and ice for everything outdoors, and plants the trees |
| `src/audio/` | Sound effects and music, generated with Web Audio |

To jump straight to a later area, run `npm run dev` and enter this in the browser console on the title screen. Nothing is saved in that mode.

```js
__game.scene.getScene('MenuScene').startAdventure('frost_lake') // or boss_arena, shadow_crypt, sun_summit
```

## Credits

Font: **BoldsPixels** by [YukiPixels](https://yukipixels.itch.io/boldpixels), licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).

import type { IngredientType } from '../types';
import { GridBuilder } from './gridBuilder';

/**
 * Field 2: Spider Lair ("Spinnenburcht")
 * A vertical ascending cavern dungeon with genuine buildup before Thraxx:
 *  - Rows 35..39: Southern Ruin Entry (just descended from Prehistoria Valley)
 *  - Rows 21..34: Webbed Approach Cavern (fight 3 escalating brood waves)
 *  - Row 17:      Sealed Web Barrier archway (opens once brood waves are cleared)
 *  - Rows 1..16:  Inner Sanctum (walk north to awaken Armored Spider Thraxx!)
 *  - Row 0 (cols 10..13): Crumbling northern exit leading directly into Mossvale
 *
 * Tile legend:
 *  '#' = obsidian cavern wall (solid)
 *  '.' = cavern stone floor
 *  'R' = mossy ruin entrance stone (walkable)
 */
export const ARENA_COLS = 24;
export const ARENA_ROWS = 40;

export const ARENA_LAYOUT: string[] = new GridBuilder(ARENA_COLS, ARENA_ROWS, '#')
  // Upper Boss Chamber (rows 1..16, cols 1..22)
  .rect(1, 1, 22, 16, '.')
  // Narrow vaulted archway between Approach Cavern and Boss Chamber (rows 17..20)
  .rect(10, 17, 13, 20, '.')
  // Lower Webbed Approach Hall (rows 21..34, cols 2..21)
  .rect(2, 21, 21, 34, '.')
  // Side alcoves in the lower cavern
  .rect(1, 25, 2, 29, '.')
  .rect(21, 25, 22, 29, '.')
  // Obsidian rock pillars for tactical cover in the approach hall
  .rect(6, 24, 7, 25, '#')
  .rect(16, 24, 17, 25, '#')
  .rect(6, 30, 7, 31, '#')
  .rect(16, 30, 17, 31, '#')
  // Southern Ruin Entry Passage (rows 35..38)
  .rect(9, 35, 14, 38, 'R')
  .build();

/** Purely for looks, along the walls. x and y are the bottom centre, in tiles. */
export const ARENA_DECOR: Array<{ tex: string; col: number; row: number; flip?: boolean }> = [
  // Entry and approach hall
  { tex: 'prop-stairs', col: 12, row: 39.6 },
  { tex: 'prop-mushrooms-0', col: 10, row: 36.2 },
  { tex: 'prop-bones', col: 13.6, row: 35.9 },
  { tex: 'prop-stalagmite-0', col: 3, row: 34.6 },
  { tex: 'prop-stalagmite-1', col: 21, row: 34.6 },
  { tex: 'prop-mushrooms-1', col: 5.6, row: 34.2 },
  { tex: 'prop-eggs', col: 19, row: 34.4 },
  { tex: 'prop-cocoon', col: 3.4, row: 23.4 },
  { tex: 'prop-cocoon', col: 19.4, row: 23.2, flip: true },
  { tex: 'prop-eggs', col: 21.8, row: 27.2, flip: true },
  { tex: 'prop-bones', col: 2, row: 28.6 },
  { tex: 'prop-mushrooms-0', col: 22, row: 29.6 },
  { tex: 'prop-mushrooms-1', col: 8.8, row: 22.6 },
  { tex: 'prop-mushrooms-0', col: 8.6, row: 32.4 },
  { tex: 'prop-bones', col: 15.3, row: 26.8, flip: true },
  // Thraxx's sanctum
  { tex: 'prop-stalagmite-1', col: 1.9, row: 9.2 },
  { tex: 'prop-stalagmite-0', col: 22.1, row: 9 },
  { tex: 'prop-eggs', col: 2.4, row: 11.8 },
  { tex: 'prop-eggs', col: 21.4, row: 11.6, flip: true },
  { tex: 'prop-bones', col: 5, row: 15.8 },
  { tex: 'prop-bones', col: 19.2, row: 15.6, flip: true },
  { tex: 'prop-mushrooms-1', col: 2, row: 16.4 },
  { tex: 'prop-mushrooms-0', col: 22, row: 16.4 },
];

/** Cobwebs in the upper corners of the rooms: left edge (or right, when flipped) and top, in tiles. */
export const ARENA_WEBS: Array<{ col: number; row: number; flip?: boolean }> = [
  { col: 1, row: 0.9 },
  { col: 23, row: 0.9, flip: true },
  { col: 2, row: 20.8 },
  { col: 22, row: 20.8, flip: true },
  { col: 9, row: 34.8 },
];

/** Spawn at the bottom of the cavern stairs coming from Prehistoria Valley. */
export const ARENA_HERO_SPAWN = { col: 11.5, row: 37 };
export const ARENA_DOG_SPAWN = { col: 10, row: 37.5 };

/** Armored Spider Thraxx looms across the top of the upper Boss Chamber. */
export const ARENA_BOSS_POS = { col: 12, row: 4.0 };

/** Web barrier archway separating the approach hall from Thraxx's inner chamber. */
export const ARENA_WEB_GATE_ROW = 17;
export const ARENA_WEB_GATE_COLS = [10, 11, 12, 13];

/** Stepping north past this row triggers the dramatic Thraxx boss reveal! */
export const ARENA_BOSS_TRIGGER_ROW = 15.2;

/** Northern wall cols that crumble open into sunlit Mossvale after defeating Thraxx. */
export const ARENA_NORTH_EXIT_COLS = [10, 11, 12, 13];

/** Hidden alchemy ingredients in both the approach hall and boss sanctum corners. */
export const ARENA_SNIFF_SPOTS: Array<{
  col: number;
  row: number;
  ingredient: IngredientType;
}> = [
  // Approach cavern alcoves
  { col: 2, row: 27, ingredient: 'ash' },
  { col: 21, row: 27, ingredient: 'wax' },
  { col: 4, row: 33, ingredient: 'root' },
  { col: 19, row: 33, ingredient: 'water' },
  // Boss chamber corners
  { col: 3, row: 14, ingredient: 'root' },
  { col: 20, row: 14, ingredient: 'water' },
  { col: 3, row: 9, ingredient: 'ash' },
  { col: 20, row: 9, ingredient: 'wax' },
];

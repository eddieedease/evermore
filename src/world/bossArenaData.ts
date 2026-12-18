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

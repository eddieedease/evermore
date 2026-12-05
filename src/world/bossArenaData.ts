import type { IngredientType } from '../types';

export const ARENA_COLS = 22;
export const ARENA_ROWS = 17;

/**
 * Field 2: Spider Lair Boss Chamber ("Spinnenburcht")
 * Compact, dramatic SNES arena where the Giant Ribcage Spider Boss
 * looms across the entire top of the chamber!
 *  '#' = obsidian cavern wall (solid)
 *  '.' = cavern floor
 */
export const ARENA_LAYOUT: string[] = [
  '######################',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '#....................#',
  '######################',
];

export const ARENA_HERO_SPAWN = { col: 11, row: 13 };
export const ARENA_DOG_SPAWN = { col: 9, row: 13 };
export const ARENA_BOSS_POS = { col: 11, row: 3.6 };

// Hidden alchemy ingredients in the arena corners so your dog can forage mid-fight!
export const ARENA_SNIFF_SPOTS: Array<{
  col: number;
  row: number;
  ingredient: IngredientType;
}> = [
  { col: 3, row: 14, ingredient: 'root' },
  { col: 18, row: 14, ingredient: 'water' },
  { col: 3, row: 9, ingredient: 'ash' },
  { col: 18, row: 9, ingredient: 'wax' },
];

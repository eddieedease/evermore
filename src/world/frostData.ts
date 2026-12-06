import type { IngredientType } from '../types';
import { GridBuilder } from './gridBuilder';

/**
 * Field 4: "Vorstmeer" — a frozen lake.
 *  '#' = snowy boulder (solid)
 *  '.' = packed snow (normal footing)
 *  'i' = lake ice (hero slides with momentum)
 *  't' = thin ice (holds the cat, breaks under the hero)
 *  '~' = open water (hero falls in; blocks the cat & monsters)
 *  'G' = frozen gate (solid until all sun shards are found)
 */
export const FROST_COLS = 40;
export const FROST_ROWS = 28;

export const FROST_LAYOUT: string[] = new GridBuilder(FROST_COLS, FROST_ROWS, '.')
  .border('#')
  // The big lake
  .rect(5, 3, 31, 23, 'i')
  // NW shard island ringed by thin ice
  .rect(6, 3, 14, 11, 't')
  .rect(9, 6, 11, 8, '.')
  // SE shard island ringed by thin ice
  .rect(25, 16, 31, 22, 't')
  .rect(28, 18, 29, 19, '.')
  // Open water holes — mind your momentum!
  .rect(15, 8, 17, 10, '~')
  .rect(22, 17, 24, 18, '~')
  .rect(12, 17, 13, 20, '~')
  .rect(26, 8, 27, 11, '~')
  .rect(19, 21, 21, 23, '~')
  // Boulders on the ice to stop a slide
  .set(20, 5, '#')
  .set(24, 6, '#')
  .set(18, 14, '#')
  .set(23, 13, '#')
  .set(16, 15, '#')
  .set(30, 5, '#')
  .set(8, 16, '#')
  .set(10, 21, '#')
  // Altar chamber behind the frozen gate (north-east)
  .rect(33, 1, 33, 7, '#')
  .rect(33, 7, 38, 7, '#')
  .rect(35, 7, 37, 7, 'G')
  // Snowy rock outcrops on the shore
  .rect(1, 9, 3, 10, '#')
  .rect(35, 14, 37, 15, '#')
  .rect(14, 25, 16, 26, '#')
  .build();

export const FROST_HERO_SPAWN = { col: 3, row: 25 };
export const FROST_DOG_SPAWN = { col: 5, row: 25 };
export const FROST_ALTAR_POS = { col: 36, row: 3 };

export const FROST_SHARDS: Array<{ col: number; row: number }> = [
  { col: 10, row: 7 }, // NW island — only the cat can reach it
  { col: 28.5, row: 18.5 }, // SE island — only the cat can reach it
  { col: 21, row: 12 }, // middle of the lake, between water holes
  { col: 32, row: 4 }, // north-east corner of the lake
  { col: 37, row: 22 }, // east shore, guarded by frost wisps
];

export const FROST_ENEMIES: Array<{ col: number; row: number; kind: 'wisp' | 'snowslime' }> = [
  { col: 20, row: 8, kind: 'wisp' },
  { col: 35, row: 20, kind: 'wisp' },
  { col: 9, row: 19, kind: 'wisp' },
  { col: 36, row: 11, kind: 'snowslime' },
  { col: 24, row: 25, kind: 'snowslime' },
  { col: 9, row: 25, kind: 'snowslime' },
  { col: 3, row: 14, kind: 'snowslime' },
];

export const FROST_SNIFF_SPOTS: Array<{ col: number; row: number; ingredient: IngredientType }> = [
  { col: 2, row: 15, ingredient: 'root' },
  { col: 38, row: 25, ingredient: 'water' },
  { col: 27, row: 26, ingredient: 'ash' },
  { col: 3, row: 5, ingredient: 'wax' },
  { col: 34, row: 10, ingredient: 'water' },
  { col: 18, row: 25, ingredient: 'root' },
];

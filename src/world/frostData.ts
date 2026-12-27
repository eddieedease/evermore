import type { IngredientType } from '../types';
import { GridBuilder } from './gridBuilder';

/**
 * Field 4: Frost Lake
 * Connects directly from Frosthollow's northern road (south gap cols 15-16).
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
  // Southern snow trail entrance aligned with Frosthollow's northern exit
  .rect(15, 27, 16, 27, '.')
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
  .rect(9, 25, 11, 26, '#')
  .build();

// Arrive from Frosthollow's north road onto the southern snow shore!
export const FROST_HERO_SPAWN = { col: 15.5, row: 25 };
export const FROST_DOG_SPAWN = { col: 17.5, row: 25 };
export const FROST_ALTAR_POS = { col: 36, row: 3 };

export const FROST_SHARDS: Array<{ col: number; row: number }> = [
  { col: 10, row: 7 }, // NW island — only the cat can reach it
  { col: 28.5, row: 18.5 }, // SE island — only the cat can reach it
  { col: 21, row: 12 }, // middle of the lake, between water holes
  { col: 32, row: 4 }, // north-east corner of the lake
  { col: 37, row: 22 }, // east shore, guarded by frost wisps
];

export const FROST_SNIFF_SPOTS: Array<{ col: number; row: number; ingredient: IngredientType }> = [
  { col: 2, row: 15, ingredient: 'root' },
  { col: 38, row: 25, ingredient: 'water' },
  { col: 27, row: 26, ingredient: 'ash' },
  { col: 3, row: 5, ingredient: 'wax' },
  { col: 34, row: 10, ingredient: 'water' },
  { col: 18, row: 25, ingredient: 'root' },
];

/** The same map for painting the ground: boulders and the gate stand on snow, or on the ice around them. */
export const FROST_GROUND: string[] = FROST_LAYOUT.map((line, row) =>
  line.replace(/[#G]/g, (_, col: number) => (row >= 3 && row <= 23 && col >= 5 && col <= 31 ? 'i' : '.')),
);

/** Along the shore; x and y are the bottom centre, in tiles. */
export const FROST_DECOR: Array<{ tex: string; col: number; row: number; solid?: [number, number] }> = [
  { tex: 'prop-snowcat', col: 20.6, row: 25.6, solid: [14, 7] },
  { tex: 'bush-snow-0', col: 3, row: 13.4, solid: [20, 8] },
  { tex: 'bush-snow-1', col: 24, row: 26.4, solid: [20, 8] },
  { tex: 'bush-snow-1', col: 34.6, row: 18, solid: [20, 8] },
  { tex: 'crystals-0', col: 34.3, row: 2.4, solid: [20, 7] },
  { tex: 'crystals-1', col: 38.2, row: 2.4, solid: [20, 7] },
  { tex: 'crystals-1', col: 2.4, row: 21.6, solid: [20, 7] },
  { tex: 'crystals-0', col: 38, row: 17.8, solid: [20, 7] },
  { tex: 'tree-snow-0', col: 3, row: 18.4, solid: [12, 8] },
  { tex: 'tree-snow-1', col: 6, row: 26.6, solid: [12, 8] },
  { tex: 'tree-snow-0', col: 33.4, row: 25.8, solid: [12, 8] },
  { tex: 'tree-snow-1', col: 34, row: 22.4, solid: [12, 8] },
];

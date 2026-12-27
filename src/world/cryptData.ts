import type { IngredientType } from '../types';
import { GridBuilder } from './gridBuilder';

/**
 * Field 3: "Schemergewelf" — a pitch-dark crypt.
 *  '#' = crypt wall (solid)
 *  '.' = flagstone floor
 */
export const CRYPT_COLS = 36;
export const CRYPT_ROWS = 26;

export const CRYPT_LAYOUT: string[] = new GridBuilder(CRYPT_COLS, CRYPT_ROWS, '#')
  // Four brazier chambers in the corners
  .rect(1, 1, 9, 7, '.')
  .rect(26, 1, 34, 7, '.')
  .rect(1, 17, 9, 24, '.')
  .rect(26, 17, 34, 24, '.')
  // North exit hall, central hall, southern entry hall
  .rect(13, 1, 22, 5, '.')
  .rect(11, 9, 24, 15, '.')
  .rect(13, 18, 22, 24, '.')
  // Corridors
  .rect(17, 16, 18, 17, '.')
  .rect(17, 6, 18, 8, '.')
  .rect(4, 8, 5, 16, '.')
  .rect(6, 12, 10, 13, '.')
  .rect(30, 8, 31, 16, '.')
  .rect(25, 12, 29, 13, '.')
  // Pillars in the central hall
  .set(14, 11, '#')
  .set(21, 11, '#')
  .set(14, 13, '#')
  .set(21, 13, '#')
  .build();

export const CRYPT_HERO_SPAWN = { col: 17, row: 22 };
export const CRYPT_DOG_SPAWN = { col: 15, row: 22 };
export const CRYPT_EXIT_POS = { col: 17.5, row: 2.5 };

export const CRYPT_BRAZIERS: Array<{ col: number; row: number }> = [
  { col: 4, row: 3 },
  { col: 31, row: 3 },
  { col: 4, row: 21 },
  { col: 31, row: 21 },
];


export const CRYPT_SNIFF_SPOTS: Array<{ col: number; row: number; ingredient: IngredientType }> = [
  { col: 2, row: 6, ingredient: 'ash' },
  { col: 33, row: 6, ingredient: 'wax' },
  { col: 2, row: 23, ingredient: 'ash' },
  { col: 33, row: 23, ingredient: 'wax' },
  { col: 12, row: 14, ingredient: 'root' },
  { col: 23, row: 10, ingredient: 'water' },
  { col: 20, row: 23, ingredient: 'root' },
  { col: 15, row: 2, ingredient: 'water' },
];

/** Columns in the central hall (each stands on one solid '#'). */
export const CRYPT_PILLARS: Array<{ col: number; row: number; broken?: boolean }> = [
  { col: 14, row: 11 },
  { col: 21, row: 11 },
  { col: 14, row: 13, broken: true },
  { col: 21, row: 13, broken: true },
];

/**
 * Props: x and y are the bottom centre, in tiles; solid is the size of the part
 * you bump into, in pixels. Things hanging on a wall end where its face does.
 */
export const CRYPT_DECOR: Array<{ tex: string; col: number; row: number; solid?: [number, number]; flip?: boolean }> = [
  // Entry hall
  { tex: 'prop-statue', col: 14, row: 19.2, solid: [18, 8] },
  { tex: 'prop-statue', col: 22, row: 19.2, solid: [18, 8], flip: true },
  { tex: 'prop-banner', col: 15.7, row: 17.8 },
  { tex: 'prop-banner', col: 20.3, row: 17.8 },
  { tex: 'prop-urn-0', col: 13.7, row: 24.7, solid: [11, 6] },
  { tex: 'prop-urn-1', col: 14.7, row: 24.8, solid: [11, 6] },
  { tex: 'prop-skulls', col: 22, row: 24.7, solid: [22, 7] },
  // Central hall
  { tex: 'prop-coffin', col: 12, row: 9.3 },
  { tex: 'prop-coffin', col: 13.5, row: 9.3, flip: true },
  { tex: 'prop-coffin', col: 24, row: 9.3 },
  { tex: 'prop-banner', col: 15.6, row: 8.8 },
  { tex: 'prop-banner', col: 20.4, row: 8.8 },
  { tex: 'prop-niche', col: 22, row: 8.7 },
  { tex: 'prop-bones', col: 23.6, row: 15.8, flip: true },
  { tex: 'prop-urn-1', col: 11.6, row: 11, solid: [11, 6] },
  // North hall
  { tex: 'prop-statue', col: 13.9, row: 3.1, solid: [18, 8] },
  { tex: 'prop-statue', col: 22.1, row: 3.1, solid: [18, 8], flip: true },
  { tex: 'prop-skulls', col: 14, row: 5.8, solid: [22, 7] },
  { tex: 'prop-urn-0', col: 22.4, row: 5.8, solid: [11, 6] },
  // Brazier chambers
  { tex: 'prop-sarcophagus', col: 8, row: 2.8, solid: [44, 12] },
  { tex: 'prop-sarcophagus', col: 28, row: 2.8, solid: [44, 12], flip: true },
  { tex: 'prop-sarcophagus', col: 7.8, row: 24.5, solid: [44, 12] },
  { tex: 'prop-sarcophagus', col: 28.2, row: 24.5, solid: [44, 12], flip: true },
  { tex: 'prop-coffin', col: 2, row: 17.3 },
  { tex: 'prop-coffin', col: 34, row: 17.3, flip: true },
  { tex: 'prop-niche', col: 8, row: 16.7 },
  { tex: 'prop-niche', col: 9.2, row: 16.7 },
  { tex: 'prop-niche', col: 27.5, row: 16.7 },
  { tex: 'prop-niche', col: 28.7, row: 16.7 },
  { tex: 'prop-bones', col: 9, row: 7.7 },
  { tex: 'prop-bones', col: 27.2, row: 7.7, flip: true },
  { tex: 'prop-urn-0', col: 34.3, row: 1.9, solid: [11, 6] },
  { tex: 'prop-urn-1', col: 1.7, row: 1.9, solid: [11, 6] },
];

/** Cobwebs: left edge (or right, when flipped) and top, in tiles. */
export const CRYPT_WEBS: Array<{ col: number; row: number; flip?: boolean }> = [
  { col: 11, row: 8.9 },
  { col: 35, row: 0.9, flip: true },
  { col: 10, row: 16.9, flip: true },
  { col: 23, row: 0.9, flip: true },
];

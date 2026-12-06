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

export const CRYPT_WRAITHS: Array<{ col: number; row: number }> = [
  { col: 7, row: 6 },
  { col: 28, row: 6 },
  { col: 7, row: 19 },
  { col: 28, row: 19 },
  { col: 17, row: 12 },
  { col: 5, row: 10 },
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

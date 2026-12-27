import type { IngredientType } from '../types';

export const TILE_SIZE = 16;
export const MAP_COLS = 40;
export const MAP_ROWS = 28;

/**
 * Field 1: Prehistoria Valley
 * Connects directly from Cloverstead's northern road (south gap cols 19-20)
 * up to the northeast Ancient Ruins stairway descending into the Spider Lair.
 *
 * Tile legend:
 *  '.' = lush grass
 *  ',' = dirt path
 *  '~' = water (solid collider)
 *  '=' = wooden bridge (walkable over water)
 *  'R' = ancient ruin stone floor
 *  '#' = mossy stone ruin wall (solid collider)
 *  'T' = jungle tree on grass (solid collider)
 *  'f' = decorative fern on grass (walkable)
 */
export const MAP_LAYOUT: string[] = [
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
  'TT....f.......T........#####R#####....TT',
  'T....f......TT.........#RRRRRRRRR#.....T',
  'T..f..,,,,,............#RR....RRR#..f..T',
  'T....,,,,,,,...........#R......RR#.....T',
  'T...,,,...,,,....f.....#RR....RRR#..T..T',
  'T...,,.....,,,.........##RR..RR###.....T',
  'T...,,......,,,,........,,,RR,,,.......T',
  'T..f,,........,,,,.....,,,,..,,,...f...T',
  'T...,,..........,,,,,,,,,......,,,.....T',
  'T...,,,....f.....,,,,,..........,,,....T',
  'T....,,,,.........,,,....f.......,,....T',
  'T.....,,,,.......,,,.............,,,...T',
  'T..f...,,,,,,..,,,,....~~~~~......,,...T',
  'T........,,,,,,,,,....~~~~~~~.....,,...T',
  'T....T......,,,......~~~~~~~~~....,,...T',
  'T...........,,,.....~~~~~~~~~~~...,,...T',
  'T..f.......,,,,=====~~~~~~~~~~~===,,...T',
  'T..........,,,,=====~~~~~~~~~~~===,,...T',
  'T..........,,,......~~~~~~~~~~~...,,...T',
  'T....f.....,,,.......~~~~~~~~~....,,...T',
  'T..........,,,,.......~~~~~~~....,,,...T',
  'T..T........,,,,.......~~~~~....,,,..f.T',
  'T............,,,,,.............,,,,....T',
  'T...f...........,,,,,,,,,,,,,,,........T',
  'T.......f..........,,,,,,,,,......f....T',
  'TT..f........T.....,,.............T...TT',
  'TTTTTTTTTTTTTTTTTTT,,TTTTTTTTTTTTTTTTTTT',
];

export interface SniffSpotDef {
  col: number;
  row: number;
  ingredient: IngredientType;
}

export interface SignDef {
  col: number;
  row: number;
  text: string;
}

// Arrive from Cloverstead's northern road!
export const HERO_SPAWN = { col: 19, row: 25 };
export const DOG_SPAWN = { col: 21, row: 25 };
export const RUINS_PORTAL_POS = { col: 28, row: 2.5 };

export const SIGN_POSTS: SignDef[] = [
  {
    col: 17,
    row: 23,
    text: 'PREHISTORIA VALLEY — Hold [Space] to charge your Bone Club and press [E] for Goudvis to sniff hidden herbs. Clear all 5 waves to unseal the ruins stairway!',
  },
  {
    col: 27,
    row: 8,
    text: 'ANCIENT RUINS — Beneath these stones lies the Spider Lair. Clear the valley to break the seal! [Q] Magic ring: Fireball (Ash+Wax) · Heal (Root+Water).',
  },
];

export const SNIFF_SPOTS: SniffSpotDef[] = [
  { col: 7, row: 7, ingredient: 'ash' },
  { col: 14, row: 5, ingredient: 'wax' },
  { col: 6, row: 15, ingredient: 'root' },
  { col: 18, row: 14, ingredient: 'water' },
  { col: 21, row: 22, ingredient: 'water' },
  { col: 13, row: 22, ingredient: 'root' },
  { col: 28, row: 4, ingredient: 'ash' },
  { col: 30, row: 4, ingredient: 'wax' },
  { col: 35, row: 11, ingredient: 'ash' },
  { col: 34, row: 21, ingredient: 'wax' },
  { col: 16, row: 24, ingredient: 'root' },
  { col: 27, row: 24, ingredient: 'water' },
];

import type { IngredientType } from '../types';

export const TILE_SIZE = 16;
export const MAP_COLS = 40;
export const MAP_ROWS = 28;

/**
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
  'TT..f........T....................T...TT',
  'TTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTTT',
];

export interface SniffSpotDef {
  col: number;
  row: number;
  ingredient: IngredientType;
}

export interface EnemySpawnDef {
  col: number;
  row: number;
  kind: 'slime' | 'beetle';
}

export interface SignDef {
  col: number;
  row: number;
  text: string;
}

export const HERO_SPAWN = { col: 10, row: 11 };
export const DOG_SPAWN = { col: 8, row: 12 };
export const RUINS_PORTAL_POS = { col: 28, row: 2.5 };

export const SIGN_POSTS: SignDef[] = [
  {
    col: 12,
    row: 9,
    text: 'PREHISTORIA-DAL — Houd [Spatie] ingedrukt om je Botknots op te laden en druk op [E] zodat Goudvis ingrediënten opsnuffelt! Versla alle 6 monsters voor de Ruïnepoort.',
  },
  {
    col: 27,
    row: 8,
    text: 'OUDE RUÏNE — Versla alle vijanden in het dal om het portaal naar de Spinnenburcht te openen! [1] Vuurbal (As+Was) · [2] Genezing (Wortel+Water).',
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

export const ENEMY_SPAWNS: EnemySpawnDef[] = [
  { col: 6, row: 20, kind: 'slime' },
  { col: 16, row: 6, kind: 'slime' },
  { col: 23, row: 10, kind: 'slime' },
  { col: 29, row: 5, kind: 'beetle' },
  { col: 34, row: 14, kind: 'beetle' },
  { col: 30, row: 23, kind: 'slime' },
];

import Phaser from 'phaser';
import { TILE_SIZE } from './mapData';

/** Shared by the painted maps: repeatable randomness and free-flowing tile edges. */

export function hash(x: number, y: number, seed = 0): number {
  let n = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 144269)) | 0;
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) & 0xffff) / 0xffff;
}

export function noise(x: number, y: number, seed = 0): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const sx = (x - ix) ** 2 * (3 - 2 * (x - ix));
  const sy = (y - iy) ** 2 * (3 - 2 * (y - iy));
  const top = hash(ix, iy, seed) * (1 - sx) + hash(ix + 1, iy, seed) * sx;
  const low = hash(ix, iy + 1, seed) * (1 - sx) + hash(ix + 1, iy + 1, seed) * sx;
  return top * (1 - sy) + low * sy;
}

/** Two rings of points, 6 and 13 pixels out, plus the middle. */
const AROUND: Array<[number, number]> = [
  [0, 0],
  ...[6, 13].flatMap((r) =>
    Array.from({ length: 8 }, (_, i): [number, number] => [
      Math.cos((i * Math.PI) / 4) * r,
      Math.sin((i * Math.PI) / 4) * r,
    ]),
  ),
];

export interface MaterialMap<M> {
  at(x: number, y: number): M;
  /** Is there any m exactly r pixels left, right, up or down? */
  touches(x: number, y: number, m: M, r: number): boolean;
}

/** Turns a tile layout into one material per pixel, with wandering edges and rounded corners. */
export function sampleMaterials<M extends string>(layout: string[], materialOf: (ch: string) => M): MaterialMap<M> {
  const w = layout[0].length * TILE_SIZE;
  const h = layout.length * TILE_SIZE;
  const cell = (x: number, y: number) =>
    layout[Phaser.Math.Clamp(Math.floor(y / TILE_SIZE), 0, layout.length - 1)][
      Phaser.Math.Clamp(Math.floor(x / TILE_SIZE), 0, layout[0].length - 1)
    ];
  const materials: M[] = new Array<M>(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const dx = (noise(x / 13, y / 13, 1) - 0.5) * 13 + (noise(x / 4, y / 4, 2) - 0.5) * 4;
      const dy = (noise(x / 13, y / 13, 3) - 0.5) * 13 + (noise(x / 4, y / 4, 4) - 0.5) * 4;
      const own = cell(x, y);
      // Whatever covers most of the surroundings wins, which rounds off corners
      const votes = new Map<M, number>();
      let best = materialOf(own);
      for (const [ox, oy] of AROUND) {
        const near = cell(x + dx + ox, y + dy + oy);
        // The land at either end of a bridge stays put
        const m = materialOf(near === '=' ? own : near);
        const n = (votes.get(m) ?? 0) + 1;
        votes.set(m, n);
        if (n > (votes.get(best) ?? 0)) best = m;
      }
      materials[y * w + x] = best;
    }
  }
  const at = (x: number, y: number) =>
    materials[Phaser.Math.Clamp(y, 0, h - 1) * w + Phaser.Math.Clamp(x, 0, w - 1)];
  return {
    at,
    touches: (x, y, m, r) => at(x - r, y) === m || at(x + r, y) === m || at(x, y - r) === m || at(x, y + r) === m,
  };
}

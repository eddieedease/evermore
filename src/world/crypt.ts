import Phaser from 'phaser';
import { TILE_SIZE } from './mapData';
import { hash, noise } from './groundPaint';

/**
 * Paints a whole crypt as one picture: flagstones, brick faces on every wall
 * that stands behind the floor, dark wall tops with a lit edge, and a worn carpet.
 * '#' wall · anything else floor.
 */
const FLOOR = ['#282d3d', '#3a4155', '#495167', '#566078', '#6d7891'];
const BRICK = ['#1f2333', '#363d52', '#4c556e', '#5d6883', '#8290aa'];
const TOP = ['#10121c', '#161926', '#1d2131'];
const RIM = ['#2e3448', '#58627c', '#8492ac'];
const MOSS = ['#38503f', '#4d6b4b'];
const CARPET = ['#4a1c31', '#6d2740', '#87324a', '#a14255'];
const GOLD = ['#8a6234', '#c79a4e'];

/** Pixels. The carpet runs south to north; the seal lies in the middle of the main hall. */
export interface CryptDecor {
  carpet: { x: number; y: number; w: number; h: number };
  seal: { x: number; y: number; r: number };
}

export function paintCrypt(scene: Phaser.Scene, key: string, layout: string[], decor: CryptDecor): string {
  if (scene.textures.exists(key)) return key;
  const w = layout[0].length * TILE_SIZE;
  const h = layout.length * TILE_SIZE;
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) return key;
  const ctx = texture.getContext();
  const solid = (x: number, y: number) => (layout[Math.floor(y / TILE_SIZE)]?.[Math.floor(x / TILE_SIZE)] ?? '#') === '#';
  const { carpet, seal } = decor;

  const wallTone = (x: number, y: number): string => {
    // How far down to the floor, if this is part of a brick face
    let below = 1;
    while (below <= 24 && solid(x, y + below)) below++;
    if (below <= 24 && y + below < h) {
      const tall = y - (24 - below) > 0 && solid(x, y + below - 24) ? 24 : 15;
      const up = below - 1;
      if (up < tall) {
        if (up === tall - 1) return RIM[2];
        if (up === tall - 2) return RIM[1];
        if (up === tall - 3 || up === 0) return BRICK[0];
        if (up < 4) return BRICK[up === 3 ? 4 : 2];
        const row = Math.floor(up / 5);
        const u = (x + (row % 2) * 6) % 12;
        const v = up % 5;
        if (v === 0 || u === 11) return BRICK[0];
        const stone = hash(Math.floor((x + (row % 2) * 6) / 12), row + Math.floor((y + below) / TILE_SIZE) * 9, 51);
        if (noise(x / 8, up / 6, 52) > 0.7) return MOSS[v === 4 ? 1 : 0];
        return BRICK[(v === 4 ? 1 : 0) + (stone > 0.7 ? 3 : stone > 0.25 ? 2 : 1)];
      }
    }
    // A lit coping along every edge of the wall
    const edge = (r: number) =>
      !solid(x, y - r) || !solid(x - r, y) || !solid(x + r, y) || !solid(x - r, y - r) || !solid(x + r, y - r);
    if (edge(1)) return RIM[2];
    if (edge(2) || edge(3)) return RIM[1];
    if (edge(4)) return RIM[0];
    return TOP[noise(x / 11, y / 9, 53) > 0.58 ? 2 : noise(x / 5, y / 5, 54) > 0.5 ? 1 : 0];
  };

  const slabTone = (x: number, y: number): number => {
    // Flagstones of two sizes, staggered row by row
    const row = Math.floor(y / 16);
    const sx = x + (row % 2) * 13;
    let col = Math.floor(sx / 26);
    let [u, v, sw, sh] = [sx % 26, y % 16, 26, 16];
    if (hash(col, row, 55) > 0.55) {
      const half = u >= 13 ? 1 : 0;
      u -= half * 13;
      sw = 13;
      col = col * 2 + half + 1000;
    }
    if (u === sw - 1 || v === sh - 1) return 0;
    const pick = hash(col, row, 56);
    let tone = pick > 0.72 ? 3 : pick > 0.22 ? 2 : 1;
    if (u === 0 || v === 0) tone += 1;
    else if (hash(x, y, 57) > 0.965) tone -= 1;
    // Some slabs are cracked right across
    if (pick > 0.86 && Math.abs(u - v * 0.8 - noise(v / 3, col, 58) * 5) < 0.7) return 0;
    return tone;
  };

  const floorTone = (x: number, y: number): string => {
    const shade = solid(x, y - 3) || solid(x - 2, y) ? 2 : solid(x, y - 8) || solid(x - 5, y) ? 1 : 0;
    const [cx, cy] = [x - carpet.x, y - carpet.y];
    const fray = noise(x / 3, y / 3, 59) * 3;
    const worn = noise(x / 8, y / 8, 60) > 0.76;
    if (cx >= 0 && cx < carpet.w && cy > fray && cy < carpet.h - fray && !worn) {
      const side = Math.min(cx, carpet.w - 1 - cx);
      if (side === 0) return CARPET[0];
      if (side === 2 || side === 3) return GOLD[(y >> 1) % 4 === 0 || shade ? 0 : 1];
      const diamond = Math.abs(cx - (carpet.w - 1) / 2) + Math.abs((cy % 24) - 12);
      const tone = diamond < 3 ? 3 : diamond < 6 ? 0 : diamond < 7.5 ? 3 : (x + y) % 5 === 0 ? 1 : 2;
      return CARPET[Math.max(0, tone - (shade ? 1 : 0))];
    }
    let tone = slabTone(x, y);
    const r = Math.hypot(x + 0.5 - seal.x, y + 0.5 - seal.y);
    if (r < seal.r) {
      // An old seal: rings of brass, with rays between them
      if (Math.abs(r - seal.r + 2) < 1 || Math.abs(r - seal.r * 0.62) < 0.8) return GOLD[shade || noise(x / 4, y / 4, 61) > 0.62 ? 0 : 1];
      const ray = Math.abs(Math.sin(Math.atan2(y + 0.5 - seal.y, x + 0.5 - seal.x) * 6));
      if (r > seal.r * 0.62 && r < seal.r - 4 && ray < 0.17) return GOLD[0];
      tone = r > seal.r - 1 ? 0 : 1 + (hash(x >> 1, y >> 1, 62) > 0.85 ? 1 : 0);
    } else if (tone === 0 && noise(x / 15, y / 12, 63) > 0.6) return MOSS[shade ? 0 : 1];
    return FLOOR[Math.max(0, Math.min(4, tone) - shade)];
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      ctx.fillStyle = solid(x, y) ? wallTone(x, y) : floorTone(x, y);
      ctx.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return key;
}

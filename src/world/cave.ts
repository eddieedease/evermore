import Phaser from 'phaser';
import { TILE_SIZE } from './mapData';
import { hash, noise, sampleMaterials } from './groundPaint';

/**
 * Paints a whole cave as one picture: rough floor, dark rock, and a lit cliff
 * face wherever rock stands behind the floor. Collisions stay on whole tiles.
 * '#' rock · 'R' old ruin paving · 'G' grass in daylight · anything else floor.
 */
type Material = 'rock' | 'floor' | 'ruin' | 'day';

const FLOOR = ['#1f1830', '#2a2140', '#342a4c', '#3f3459', '#54476f'];
const FACE = ['#1a1329', '#2d223f', '#403155', '#56456c', '#7a668f'];
const TOP = ['#0d0916', '#130e1f', '#1a1429'];
const RUIN = ['#2f3340', '#4b515b', '#5e6569', '#717a78', '#8d968c'];
const MOSS = '#4c7548';
const DAY = ['#4b6b41', '#5c7b45', '#7d9450', '#a3b862'];
const FACE_HEIGHT = 17;

function materialOf(ch: string): Material {
  if (ch === '#') return 'rock';
  if (ch === 'R') return 'ruin';
  return ch === 'G' ? 'day' : 'floor';
}

export function paintCave(scene: Phaser.Scene, key: string, layout: string[]): string {
  if (scene.textures.exists(key)) return key;
  const w = layout[0].length * TILE_SIZE;
  const h = layout.length * TILE_SIZE;
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) return key;
  const { at, touches } = sampleMaterials(layout, materialOf);
  const ctx = texture.getContext();
  const open = (x: number, y: number) => at(x, y) !== 'rock';

  /** Free-standing rock gets a lit top, or it would look like a pit. */
  const reaches = (x: number, y: number, dx: number, dy: number): boolean => {
    for (let d = 1; d <= 40; d++) {
      const [px, py] = [x + dx * d, y + dy * d];
      if (px < 0 || py < 0 || px >= w || py >= h) return false;
      if (open(px, py)) return true;
    }
    return false;
  };
  const freeStanding = (x: number, y: number) =>
    reaches(x, y, -1, 0) && reaches(x, y, 1, 0) && reaches(x, y, 0, -1) && reaches(x, y, 0, 1);

  const floorTone = (x: number, y: number): string => {
    // Rock throws a shadow down and to the right
    const shade = !open(x, y - 2) || !open(x - 2, y) ? 2 : !open(x, y - 6) || !open(x - 4, y - 2) ? 1 : 0;
    const patch = noise(x / 30, y / 22, 31) * 0.65 + noise(x / 7, y / 5, 32) * 0.35;
    let tone = patch < 0.38 ? 1 : patch < 0.64 ? 2 : 3;
    // Long wandering cracks
    if (Math.abs(noise(x / 24, y / 17, 33) - 0.5) < 0.011) tone = 0;
    else if (Math.abs(noise(x / 24, (y - 1) / 17, 33) - 0.5) < 0.011) tone += 1;
    // Loose stones
    const gx = Math.floor(x / 13);
    const gy = Math.floor(y / 11);
    if (hash(gx, gy, 34) > 0.68) {
      const tx = x - gx * 13 - Math.floor(hash(gx, gy, 35) * 8);
      const ty = y - gy * 11 - Math.floor(hash(gx, gy, 36) * 7);
      const wide = 2 + Math.floor(hash(gx, gy, 37) * 3);
      if (ty === 0 && tx > 0 && tx < wide) return FLOOR[Math.max(0, 4 - shade)];
      if (ty === 1 && tx >= 0 && tx <= wide) return FLOOR[Math.max(0, 3 - shade)];
      if (ty === 2 && tx >= 0 && tx <= wide) return FLOOR[0];
    }
    return FLOOR[Math.max(0, Math.min(4, tone) - shade)];
  };

  const faceTone = (x: number, y: number, below: number): string => {
    if (!open(x, y + below + 1) || below === 1) return FACE[0];
    const height = FACE_HEIGHT - below;
    if (height === 0) return FACE[4];
    if (height === 1) return FACE[3];
    // Upright slabs of rock, each lit on its left edge
    const slab = x + Math.floor(noise(x / 5, y / 9, 41) * 5);
    const edge = slab % 9;
    let tone = below < 5 ? 1 : 2;
    if (edge === 0) tone = 0;
    else if (edge === 1) tone += 1;
    else if (noise(x / 6, y / 4, 42) > 0.66) tone -= 1;
    return FACE[Math.max(0, tone)];
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const m = at(x, y);
      let color: string;
      if (m === 'rock') {
        let below = 1;
        while (below <= FACE_HEIGHT && !open(x, y + below)) below++;
        if (below <= FACE_HEIGHT && y + below < h) color = faceTone(x, y, below);
        else if (touches(x, y, 'floor', 1) || touches(x, y, 'ruin', 1)) color = FACE[3];
        else if (touches(x, y, 'floor', 2)) color = FACE[1];
        else if (freeStanding(x, y)) color = FACE[noise(x / 6, y / 4, 48) > 0.55 ? 4 : 3];
        else color = TOP[noise(x / 14, y / 10, 43) > 0.6 ? 2 : noise(x / 5, y / 5, 44) > 0.55 ? 1 : 0];
      } else if (m === 'ruin') {
        const row = Math.floor(y / 8);
        const u = (x + (row % 2) * 6) % 12;
        const v = y % 8;
        const shade = !open(x, y - 3) || !open(x - 2, y) ? 1 : 0;
        const stone = hash(Math.floor((x + (row % 2) * 6) / 12), row, 45);
        let tone = u === 11 || v === 7 ? 0 : v === 0 ? 4 : stone > 0.5 ? 3 : 2;
        if (tone === 0 && noise(x / 9, y / 9, 46) > 0.55) color = MOSS;
        else {
          tone = Math.max(0, tone - shade);
          color = RUIN[tone];
        }
      } else if (m === 'day') {
        color = DAY[Math.min(3, Math.floor(noise(x / 6, y / 4, 47) * 3 + (y < 6 ? 1 : 0)))];
      } else color = floorTone(x, y);
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return key;
}

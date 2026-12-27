import Phaser from 'phaser';
import { TILE_SIZE } from './mapData';
import { hash, noise, sampleMaterials, type MaterialMap } from './groundPaint';

/**
 * Outdoor maps: paints one seamless ground picture per layout, so paths and
 * shores wander freely instead of following the tile grid, then plants it.
 * Collisions stay on whole tiles.
 */
export type OutdoorTheme = 'green' | 'moss' | 'jungle' | 'snow';

interface Tones {
  /** Dark to light. */
  grass: string[];
  path: string[];
  bank: string[];
}

const TONES: Record<OutdoorTheme, Tones> = {
  green: {
    grass: ['#2c5a3c', '#376c42', '#437d47', '#528d4c', '#6ea455'],
    path: ['#6d5140', '#8a6a4c', '#a07f59', '#b39267', '#c9ac7e'],
    bank: ['#3b2e35', '#5a4540', '#7b5f4c'],
  },
  moss: {
    grass: ['#2f4a38', '#3d5b3c', '#4b6b41', '#5c7b45', '#7d9450'],
    path: ['#54463f', '#6d5c4b', '#817059', '#938268', '#aa9a7c'],
    bank: ['#332c35', '#4c413f', '#675848'],
  },
  jungle: {
    grass: ['#214c3c', '#2a5d42', '#347046', '#43824a', '#61994f'],
    path: ['#5f473c', '#7b5c45', '#927150', '#a6845c', '#bf9f72'],
    bank: ['#33293a', '#523f3f', '#71574a'],
  },
  snow: {
    grass: ['#a9bbd8', '#c6d4e8', '#dae5f2', '#e8f0f8', '#fafdff'],
    path: ['#8794b3', '#a5b0c8', '#b6c0d4', '#c4cddd', '#d6deea'],
    bank: ['#5a6b92', '#7a8db3', '#9db0d0'],
  },
};
const ICE = ['#7fb2d4', '#97c5e0', '#a9d2e8', '#bfe0f0', '#e6f7fd'];

type Material = 'grass' | 'path' | 'water' | 'ice' | 'thin';

function materialOf(ch: string): Material {
  if (ch === ',') return 'path';
  if (ch === '~' || ch === '=') return 'water';
  if (ch === 't') return 'thin';
  return ch === 'i' ? 'ice' : 'grass';
}

const maps = new WeakMap<string[], MaterialMap<Material>>();

/** What each pixel of a layout is painted as, edges and all. */
export function outdoorMaterials(layout: string[]): MaterialMap<Material> {
  let map = maps.get(layout);
  if (!map) maps.set(layout, (map = sampleMaterials(layout, materialOf)));
  return map;
}

/** Paints the ground texture for a layout; water is left see-through. */
export function paintGround(scene: Phaser.Scene, key: string, layout: string[], theme: OutdoorTheme): string {
  if (scene.textures.exists(key)) return key;
  const w = layout[0].length * TILE_SIZE;
  const h = layout.length * TILE_SIZE;
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) return key;

  const { at, touches } = outdoorMaterials(layout);

  const { grass, path, bank } = TONES[theme];
  const snow = theme === 'snow';
  const ctx = texture.getContext();

  const grassTone = (x: number, y: number): string => {
    const patch = noise(x / 26, y / 20, 5) * 0.7 + noise(x / 7, y / 5, 6) * 0.3;
    let tone = patch < 0.36 ? 1 : patch < 0.66 ? 2 : 3;
    if (snow) return hash(x, y, 9) > 0.996 ? grass[4] : grass[tone];
    // Little tufts: two blades with a dark foot, scattered on a jittered grid
    const gx = Math.floor(x / 9);
    const gy = Math.floor(y / 7);
    if (hash(gx, gy, 7) > 0.45) {
      const tx = x - gx * 9 - Math.floor(hash(gx, gy, 8) * 5);
      const ty = y - gy * 7 - Math.floor(hash(gx, gy, 9) * 4);
      if ((tx === 0 || tx === 3) && ty === 0) tone += 1;
      else if ((tx === 1 || tx === 2) && ty === 1) tone += 1;
      else if ((tx === 1 || tx === 2) && ty === 2) tone -= 1;
    }
    return grass[tone];
  };

  const pathTone = (x: number, y: number): string => {
    if (at(x, y - 1) === 'grass' || at(x, y - 2) === 'grass') return path[0];
    if (touches(x, y, 'grass', 1)) return path[1];
    const gx = Math.floor(x / 11);
    const gy = Math.floor(y / 9);
    if (hash(gx, gy, 11) > 0.6) {
      const tx = x - gx * 11 - Math.floor(hash(gx, gy, 12) * 7);
      const ty = y - gy * 9 - Math.floor(hash(gx, gy, 13) * 6);
      if (ty === 0 && (tx === 0 || tx === 1)) return path[4];
      if (ty === 1 && tx >= 0 && tx <= 2) return path[1];
    }
    const patch = noise(x / 15, y / 8, 10);
    return path[patch < 0.38 ? 1 : patch < 0.7 ? 2 : 3];
  };

  const iceTone = (x: number, y: number): string => {
    if (at(x, y - 1) === 'grass' || at(x, y - 3) === 'grass') return ICE[0];
    if (touches(x, y, 'grass', 1)) return ICE[4];
    if (at(x, y + 1) === 'water' || at(x, y + 1) === 'thin') return ICE[4];
    // Snow blown across the ice, thinning out in the wind
    const drift = noise(x / 26, y / 7, 17) * 0.7 + noise(x / 7, y / 4, 18) * 0.3;
    if (drift > 0.74) return grass[3];
    if (drift > 0.7) return grass[1];
    // Long white fractures with a dark side, and bubbles frozen beneath
    const seam = (dy: number) => Math.abs(noise(x / 34, (y + dy) / 23, 19) - 0.5);
    if (seam(0) < 0.008) return ICE[4];
    if (seam(-1) < 0.008) return ICE[0];
    const bubble = Math.hypot((x % 23) - 5 - hash(Math.floor(x / 23), Math.floor(y / 19), 24) * 12, (y % 19) - 9);
    if (hash(Math.floor(x / 23), Math.floor(y / 19), 25) > 0.72 && bubble < 2) return bubble < 1 ? ICE[4] : ICE[3];
    const glint = (x + y * 2 + Math.floor(noise(x / 20, y / 20, 14) * 30)) % 46;
    if (glint < 2 && noise(x / 9, y / 9, 15) > 0.5) return ICE[4];
    const depth = noise(x / 22, y / 12, 16);
    return ICE[depth > 0.64 ? 3 : depth > 0.4 ? 2 : 1];
  };

  // Thin ice is a separate layer, so that it can break: here it is open water
  const wet = (x: number, y: number) => at(x, y) === 'water' || at(x, y) === 'thin';
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const m = at(x, y);
      let color: string | null;
      if (wet(x, y)) {
        // The far shore shows its earth; the near one only a line of foam
        if (!wet(x, y - 1)) color = bank[2];
        else if (!wet(x, y - 3)) color = bank[1];
        else if (!wet(x, y - 5)) color = bank[0];
        else if (!wet(x, y - 6) || touches(x, y, 'grass', 1) || touches(x, y, 'path', 1)) color = '#9fd3dc';
        else color = null;
      } else if (m === 'path') color = pathTone(x, y);
      else if (m === 'ice') color = iceTone(x, y);
      else if (touches(x, y, 'water', 1) || at(x, y + 1) === 'path') color = grass[4];
      else if (touches(x, y, 'path', 1) || at(x, y + 1) === 'ice') color = grass[snow ? 4 : 0];
      else color = grassTone(x, y);
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  return key;
}

/** Thin ice for a whole layout, see-through elsewhere, with one frame per tile (row * columns + column). */
export function paintThinIce(scene: Phaser.Scene, key: string, layout: string[]): string {
  if (scene.textures.exists(key)) return key;
  const cols = layout[0].length;
  const w = cols * TILE_SIZE;
  const h = layout.length * TILE_SIZE;
  const texture = scene.textures.createCanvas(key, w, h);
  if (!texture) return key;
  const { at } = outdoorMaterials(layout);
  const ctx = texture.getContext();
  const tones = ['#356f96', '#3f80a6', '#4b91b6', '#86c3da', '#d9f3fa'];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (at(x, y) !== 'thin') continue;
      const edge = [-1, 1].some((d) => at(x + d, y) !== 'thin' || at(x, y + d) !== 'thin');
      // A web of hairline cracks says: do not step here
      const cracked = (s: number) => Math.abs(noise(x / 13, y / 10, s) - 0.5) < 0.017;
      const dark = noise(x / 9, y / 6, 73);
      const tone = edge ? 4 : cracked(71) || cracked(72) ? 3 : dark > 0.62 ? 0 : dark > 0.4 ? 1 : 2;
      ctx.fillStyle = tones[tone];
      ctx.fillRect(x, y, 1, 1);
    }
  }
  texture.refresh();
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  for (let i = 0; i < cols * layout.length; i++) {
    texture.add(i, 0, (i % cols) * TILE_SIZE, Math.floor(i / cols) * TILE_SIZE, TILE_SIZE, TILE_SIZE);
  }
  return key;
}

/** An invisible wall, centred on (x, y). */
export function addBlocker(solids: Phaser.Physics.Arcade.StaticGroup, x: number, y: number, w: number, h: number): void {
  const b = solids.create(x, y) as Phaser.Physics.Arcade.Sprite;
  b.setVisible(false);
  b.setSize(w, h);
  b.refreshBody();
}

const canopies = new WeakMap<Phaser.Scene, Phaser.GameObjects.Image[]>();

/** Lets these trees fade when someone walks behind them (see fadeTrees). */
export function registerTrees(scene: Phaser.Scene, trees: Phaser.GameObjects.Image[]): void {
  canopies.set(scene, trees);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => canopies.delete(scene));
}

/** Trees turn see-through while someone is behind them. */
export function fadeTrees(scene: Phaser.Scene, actors: Array<{ x: number; y: number }>, dt: number): void {
  for (const tree of canopies.get(scene) ?? []) {
    const hides = actors.some((a) => Math.abs(a.x - tree.x) < 24 && a.y < tree.y - 10 && a.y > tree.y - 62);
    tree.setAlpha(Phaser.Math.Linear(tree.alpha, hides ? 0.45 : 1, Math.min(1, dt * 0.012)));
  }
}

/**
 * Ground, water, trees and flowers. '.' ground · ',' path · '~' water (solid)
 * · '=' bridge · 'i' ice · 'T' tree · 'b' bush (both solid) · 'f' flowers or ferns.
 */
export function buildOutdoors(
  scene: Phaser.Scene,
  solids: Phaser.Physics.Arcade.StaticGroup,
  key: string,
  layout: string[],
  theme: OutdoorTheme,
): void {
  const rows = layout.length;
  const cols = layout[0].length;
  const at = (col: number, row: number) => layout[row]?.[col] ?? 'T';
  scene.add.image(0, 0, paintGround(scene, `ground-${key}`, layout, theme)).setOrigin(0).setDepth(-20);

  const trees: Phaser.GameObjects.Image[] = [];
  registerTrees(scene, trees);
  const plant = (kind: 'tree' | 'bush', col: number, row: number, x: number, bottom: number) => {
    const image = scene.add
      .image(x, bottom, `${kind}-${theme}-${hash(col, row, 21) > 0.5 ? 1 : 0}`)
      .setOrigin(0.5, 1)
      .setFlipX(hash(col, row, 22) > 0.5)
      .setDepth(bottom - 3);
    if (kind === 'tree') trees.push(image);
  };

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const ch = at(col, row);
      const cx = col * TILE_SIZE + TILE_SIZE / 2;
      const cy = row * TILE_SIZE + TILE_SIZE / 2;
      const nearWater = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => '~='.includes(at(col + dx, row + dy))));
      if (nearWater) scene.add.sprite(cx, cy, 'tile-water', 0).setDepth(-22).anims.play('water-shimmer');

      if (ch === '~') addBlocker(solids, cx, cy, TILE_SIZE, TILE_SIZE);
      else if (ch === '=') scene.add.image(cx, cy, 'tile-bridge').setDepth(-15);
      else if (ch === 'f') {
        if (theme === 'jungle') scene.add.image(cx, cy + 9, 'prop-fern').setOrigin(0.5, 1).setDepth(cy + 5);
        else scene.add.image(cx, cy, 'prop-flowers').setDepth(-10);
      } else if (ch === 'b') {
        addBlocker(solids, cx, cy + 3, 20, 9);
        plant('bush', col, row, cx, cy + 11);
      } else if (ch === 'T') {
        addBlocker(solids, cx, cy + 2, 14, 12);
        const sway = Math.round((hash(col, row, 23) - 0.5) * 5);
        const topOrBottom = row === 0 || row === rows - 1;
        // A map edge is a hedge with trees along the sides...
        const bush = topOrBottom || ((col === 0 || col === cols - 1) && row % 2 === 0);
        plant(bush ? 'bush' : 'tree', col, row, cx + sway, cy + 11);
        // ...and treetops peeking in from beyond the bottom, clear of the road
        const clear = [-2, -1, 0, 1, 2].every((d) => at(col + d, row) === 'T');
        if (row === rows - 1 && col % 2 === 0 && clear) plant('tree', col, row, cx + sway, cy + 42);
      }
    }
  }
}

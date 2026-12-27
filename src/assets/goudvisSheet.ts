import Phaser from 'phaser';
import type { Direction } from '../types';
import sheetUrl from './sprites/goudvis.png';

/** Goudvis' sprite sheet, drawn by tools/draw_goudvis.py: 32x32 frames, 6 per row. */
const KEY = 'dog';

export const GOUDVIS_STAND: Record<Direction, number> = { down: 24, up: 25, left: 26, right: 27 };
/** Head-only frame for the HUD. */
export const GOUDVIS_PORTRAIT = 'portrait';

export function preloadGoudvis(scene: Phaser.Scene): void {
  scene.load.spritesheet(KEY, sheetUrl, { frameWidth: 32, frameHeight: 32 });
}

export function createGoudvisAnimations(scene: Phaser.Scene): void {
  const texture = scene.textures.get(KEY);
  texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
  texture.add(GOUDVIS_PORTRAIT, 0, 10, 5 * 32 + 4, 13, 13);

  const anim = (key: string, frames: number[], frameRate: number, repeat = -1) =>
    scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(KEY, { frames }), frameRate, repeat });

  anim('dog-walk-down', [0, 1, 2, 3, 4, 5], 12);
  anim('dog-walk-up', [6, 7, 8, 9, 10, 11], 12);
  anim('dog-walk-left', [12, 13, 14, 15, 16, 17], 12);
  anim('dog-walk-right', [18, 19, 20, 21, 22, 23], 12);

  // Sitting: sway the tail, blink, and now and then wash a paw
  const sway = [30, 30, 31, 32, 32, 31];
  const wash = [34, 35, 34, 35, 34, 35];
  anim('dog-sit', [...sway, ...sway, 33, ...sway, ...sway, 33, 30, ...wash, 30, 33], 5);

  anim('dog-dig-left', [36, 37], 10);
  anim('dog-dig-right', [38, 39], 10);
  anim('dog-sleep', [40, 41], 1.2);
  anim('dog-pounce-left', [42, 43, 43, 44], 14, 0);
  anim('dog-pounce-right', [45, 46, 46, 47], 14, 0);
}

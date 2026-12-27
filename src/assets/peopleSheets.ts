import Phaser from 'phaser';
import type { Direction } from '../types';
import heroUrl from './sprites/hero.png';
import clubUrl from './sprites/club.png';
import villagersUrl from './sprites/villagers.png';

/** Hero and villager sheets, drawn by tools/draw_people.py: 48x48 frames. */
const FRAME = { frameWidth: 48, frameHeight: 48 };

export const HERO_STAND: Record<Direction, number> = { down: 24, up: 25, left: 26, right: 27 };
/** Club raised, held while charging. */
export const HERO_WINDUP: Record<Direction, number> = { down: 30, up: 36, left: 42, right: 48 };
/** Head-only frame for the HUD. */
export const HERO_PORTRAIT = 'portrait';

/** One row per villager in villagers.png. */
export const NPC_LOOKS = ['brem', 'joris', 'lies', 'pim', 'bas', 'ida', 'ward', 'mina', 'web', 'olaf', 'vera', 'sled'];

export function preloadPeople(scene: Phaser.Scene): void {
  scene.load.spritesheet('hero', heroUrl, FRAME);
  scene.load.image('weapon-club', clubUrl);
  scene.load.spritesheet('villagers', villagersUrl, FRAME);
}

/** First frame (standing, eyes open) of a villager. */
export function npcFrame(look: string): number {
  return Math.max(0, NPC_LOOKS.indexOf(look)) * 3;
}

export function createPeopleAnimations(scene: Phaser.Scene): void {
  for (const key of ['hero', 'villagers', 'weapon-club']) {
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
  scene.textures.get('hero').add(HERO_PORTRAIT, 0, 15, 4 * 48 + 1, 17, 17);

  const anim = (key: string, sheet: string, frames: number[], frameRate: number, repeat = -1) =>
    scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(sheet, { frames }), frameRate, repeat });

  (['down', 'up', 'left', 'right'] as const).forEach((dir, row) => {
    const walk = row * 6;
    anim(`hero-walk-${dir}`, 'hero', [0, 1, 2, 3, 4, 5].map((i) => walk + i), 11);
    const carry = 54 + row * 6;
    anim(`hero-carry-${dir}`, 'hero', [0, 1, 2, 3, 4, 5].map((i) => carry + i), 11);
    const swing = HERO_WINDUP[dir];
    anim(`hero-swing-${dir}`, 'hero', [swing, swing + 1, swing + 2, swing + 2, swing + 3], 18, 0);
  });

  for (const look of NPC_LOOKS) {
    const f = npcFrame(look);
    anim(`npc-${look}-idle`, 'villagers', [f, f, f + 1, f + 1, f, f, f + 1, f + 1, f, f + 2], 2.5);
  }
}

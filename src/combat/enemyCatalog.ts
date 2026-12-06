import type { EnemyKind } from '../zones/types';

/**
 * Behaviour archetypes:
 *  - chase:   walks straight at the active character (classic)
 *  - charger: stops, flashes a warning, then dashes in a straight line
 *  - shooter: keeps its distance and fires projectiles (rooted = never moves)
 *  - swooper: flies in circles around you, then dives
 *  - slammer: slow; telegraphs a ground slam with an area of effect
 *  - custom:  movement owned by a zone controller (wraith, wisp)
 */
export type Behavior = 'chase' | 'charger' | 'shooter' | 'swooper' | 'slammer' | 'custom';

export interface ProjectileSpec {
  texture: string;
  speed: number;
  damage: number;
  /** Number of projectiles fired in a fan. */
  spread: number;
  cooldownMs: number;
  range: number;
  /** Slows the hero (ms) on hit. */
  slowMs?: number;
  tint?: number;
}

export interface EnemySpec {
  tex: string;
  anim: string;
  hp: number;
  damage: number;
  speed: number;
  xp: number;
  /** Colour of the death sparkle burst. */
  burst: number;
  behavior: Behavior;
  scale?: number;
  tint?: number;
  /** Flies over walls. */
  ghost?: boolean;
  /** Never knocked back / never walks. */
  rooted?: boolean;
  /** Heavy: knockback is mostly ignored. */
  heavy?: boolean;
  aggroRange?: number;
  projectile?: ProjectileSpec;
  /** On death, splits into these enemies. */
  splitsInto?: { kind: EnemyKind; count: number };
}

export const ENEMY_CATALOG: Record<EnemyKind, EnemySpec> = {
  slime: { tex: 'enemy-slime', anim: 'slime-idle', hp: 24, damage: 9, speed: 34, xp: 18, burst: 0xc792ff, behavior: 'chase' },
  beetle: { tex: 'enemy-beetle', anim: 'beetle-idle', hp: 38, damage: 14, speed: 48, xp: 28, burst: 0xff935c, behavior: 'chase' },
  spiderling: { tex: 'enemy-spiderling', anim: 'spiderling-walk', hp: 20, damage: 10, speed: 56, xp: 14, burst: 0xc792ff, behavior: 'chase', aggroRange: 240 },
  wraith: { tex: 'enemy-wraith', anim: 'wraith-float', hp: 36, damage: 10, speed: 30, xp: 26, burst: 0x9effe8, behavior: 'custom', ghost: true },
  wisp: { tex: 'enemy-wisp', anim: 'wisp-pulse', hp: 30, damage: 8, speed: 44, xp: 24, burst: 0xbfe9ff, behavior: 'custom', ghost: true },
  snowslime: { tex: 'enemy-snowslime', anim: 'snowslime-idle', hp: 32, damage: 10, speed: 36, xp: 20, burst: 0xe6f7ff, behavior: 'chase' },

  // --- Prehistoria waves
  boar: { tex: 'enemy-boar', anim: 'boar-run', hp: 34, damage: 13, speed: 40, xp: 24, burst: 0xd8a070, behavior: 'charger' },
  spitplant: {
    tex: 'enemy-spitplant', anim: 'spitplant-idle', hp: 30, damage: 8, speed: 0, xp: 22, burst: 0xc46bd8,
    behavior: 'shooter', rooted: true,
    projectile: { texture: 'fx-seed', speed: 92, damage: 8, spread: 3, cooldownMs: 2600, range: 150 },
  },
  bigslime: {
    tex: 'enemy-slime', anim: 'slime-idle', hp: 48, damage: 11, speed: 28, xp: 26, burst: 0xc792ff,
    behavior: 'chase', scale: 1.5, splitsInto: { kind: 'slime', count: 2 },
  },

  // --- Spinnenburcht waves
  scarab: { tex: 'enemy-beetle', anim: 'beetle-idle', hp: 42, damage: 14, speed: 44, xp: 26, burst: 0x5fe0c8, behavior: 'charger', tint: 0x6ef0d0 },
  webspitter: {
    tex: 'enemy-spiderling', anim: 'spiderling-walk', hp: 28, damage: 8, speed: 40, xp: 22, burst: 0x9dff6b,
    behavior: 'shooter', scale: 1.3, tint: 0xa8ff7a, aggroRange: 240,
    projectile: { texture: 'fx-venom', speed: 84, damage: 7, spread: 1, cooldownMs: 2000, range: 170, slowMs: 1400 },
  },

  // --- Schemergewelf waves
  skeleton: { tex: 'enemy-skeleton', anim: 'skeleton-walk', hp: 52, damage: 12, speed: 36, xp: 26, burst: 0xe6dfcc, behavior: 'chase', aggroRange: 200 },
  bat: { tex: 'enemy-bat', anim: 'bat-flap', hp: 16, damage: 8, speed: 60, xp: 16, burst: 0x9a7ad0, behavior: 'swooper', ghost: true },

  // --- Vorstmeer waves
  wolf: { tex: 'enemy-wolf', anim: 'wolf-run', hp: 44, damage: 14, speed: 50, xp: 28, burst: 0xc4d3e2, behavior: 'charger', aggroRange: 200 },
  golem: { tex: 'enemy-golem', anim: 'golem-stomp', hp: 110, damage: 12, speed: 20, xp: 50, burst: 0x9cc3e0, behavior: 'slammer', heavy: true, aggroRange: 220 },
};

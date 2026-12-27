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
  hp: number;
  damage: number;
  speed: number;
  xp: number;
  /** Colour of the death sparkle burst. */
  burst: number;
  behavior: Behavior;
  /** Walk animation speed in frames per second. */
  fps: number;
  /** Pixels from the middle of the sprite up to the top of its head. */
  tall: number;
  /** Width of the solid part, 10 by default. */
  girth?: number;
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
  slime: { fps: 6, tall: 12, hp: 24, damage: 9, speed: 34, xp: 18, burst: 0xc792ff, behavior: 'chase' },
  beetle: { fps: 12, tall: 10, hp: 38, damage: 14, speed: 48, xp: 28, burst: 0xff935c, behavior: 'chase' },
  spiderling: { fps: 14, tall: 10, hp: 20, damage: 10, speed: 56, xp: 14, burst: 0xc792ff, behavior: 'chase', aggroRange: 240 },
  wraith: { fps: 5, tall: 20, hp: 36, damage: 10, speed: 30, xp: 26, burst: 0x9effe8, behavior: 'custom', ghost: true },
  wisp: { fps: 8, tall: 16, hp: 30, damage: 8, speed: 44, xp: 24, burst: 0xbfe9ff, behavior: 'custom', ghost: true },
  snowslime: { fps: 6, tall: 10, hp: 32, damage: 10, speed: 36, xp: 20, burst: 0xe6f7ff, behavior: 'chase' },

  // --- Prehistoria waves
  boar: { fps: 9, tall: 14, hp: 34, damage: 13, speed: 40, xp: 24, burst: 0xd8a070, behavior: 'charger' },
  spitplant: {
    fps: 4, tall: 22, hp: 30, damage: 8, speed: 0, xp: 22, burst: 0xc46bd8,
    behavior: 'shooter', rooted: true,
    projectile: { texture: 'fx-seed', speed: 92, damage: 8, spread: 3, cooldownMs: 2600, range: 150 },
  },
  bigslime: {
    fps: 5, tall: 20, girth: 22, hp: 48, damage: 11, speed: 28, xp: 26, burst: 0xc792ff,
    behavior: 'chase', splitsInto: { kind: 'slime', count: 2 },
  },

  // --- Spinnenburcht waves
  scarab: { fps: 12, tall: 12, hp: 42, damage: 14, speed: 44, xp: 26, burst: 0x5fe0c8, behavior: 'charger' },
  webspitter: {
    fps: 11, tall: 14, girth: 14, hp: 28, damage: 8, speed: 40, xp: 22, burst: 0x9dff6b,
    behavior: 'shooter', aggroRange: 240,
    projectile: { texture: 'fx-venom', speed: 84, damage: 7, spread: 1, cooldownMs: 2000, range: 170, slowMs: 1400 },
  },

  // --- Schemergewelf waves
  skeleton: { fps: 7, tall: 24, hp: 52, damage: 12, speed: 36, xp: 26, burst: 0xe6dfcc, behavior: 'chase', aggroRange: 200 },
  bat: { fps: 12, tall: 18, hp: 16, damage: 8, speed: 60, xp: 16, burst: 0x9a7ad0, behavior: 'swooper', ghost: true },

  // --- Vorstmeer waves
  wolf: { fps: 11, tall: 18, hp: 44, damage: 14, speed: 50, xp: 28, burst: 0xc4d3e2, behavior: 'charger', aggroRange: 200 },
  golem: { fps: 4, tall: 34, girth: 26, hp: 110, damage: 12, speed: 20, xp: 50, burst: 0x9cc3e0, behavior: 'slammer', heavy: true, aggroRange: 220 },
};

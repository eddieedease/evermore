import type { ZoneId } from '../types';
import type { EnemyKind } from '../zones/types';

export interface WaveSpawn {
  kind: EnemyKind;
  count: number;
  /** points: spread over the level's spawn points · ring: around you · cluster: one pack */
  formation?: 'points' | 'ring' | 'cluster';
}

export interface WaveDef {
  spawns: WaveSpawn[];
  /** Optional subtitle on the wave banner. */
  title?: string;
}

export interface LevelWaves {
  waves: WaveDef[];
  /** Candidate spawn tiles; unwalkable or too-close ones are skipped at runtime. */
  spawnPoints: Array<{ col: number; row: number }>;
}

/**
 * Escalating waves per action level. Enemy stats scale per wave
 * (see WaveDirector.scalingFor): +16% HP, +8% damage, +5% speed each wave.
 */
export const LEVEL_WAVES: Partial<Record<ZoneId, LevelWaves>> = {
  valley: {
    spawnPoints: [
      { col: 6, row: 20 }, { col: 16, row: 6 }, { col: 23, row: 10 }, { col: 29, row: 5 },
      { col: 34, row: 14 }, { col: 30, row: 23 }, { col: 5, row: 4 }, { col: 36, row: 4 },
      { col: 20, row: 24 }, { col: 9, row: 15 }, { col: 3, row: 11 }, { col: 36, row: 20 },
    ],
    waves: [
      { spawns: [{ kind: 'slime', count: 4 }] },
      { spawns: [{ kind: 'slime', count: 3 }, { kind: 'beetle', count: 2 }] },
      { spawns: [{ kind: 'boar', count: 2, formation: 'ring' }, { kind: 'slime', count: 3 }], title: 'Wild Boars — dodge their charge!' },
      { spawns: [{ kind: 'spitplant', count: 2 }, { kind: 'beetle', count: 2 }, { kind: 'boar', count: 1 }], title: 'Spitplants ahead!' },
      {
        spawns: [
          { kind: 'bigslime', count: 2, formation: 'ring' },
          { kind: 'boar', count: 2 },
          { kind: 'spitplant', count: 2 },
          { kind: 'beetle', count: 1 },
        ],
        title: 'Final Valley Wave!',
      },
    ],
  },

  // 3 buildup brood waves in the lower webbed approach cavern before unsealing Thraxx's sanctum!
  boss_arena: {
    spawnPoints: [
      { col: 4, row: 23 }, { col: 19, row: 23 }, { col: 11, row: 23 },
      { col: 3, row: 28 }, { col: 20, row: 28 }, { col: 12, row: 27 },
      { col: 4, row: 32 }, { col: 19, row: 32 }, { col: 11, row: 33 },
    ],
    waves: [
      {
        spawns: [{ kind: 'spiderling', count: 5, formation: 'points' }],
        title: 'The brood senses intruders...',
      },
      {
        spawns: [{ kind: 'scarab', count: 2 }, { kind: 'spiderling', count: 4 }],
        title: 'Something huge stirs up north...',
      },
      {
        spawns: [{ kind: 'webspitter', count: 2 }, { kind: 'scarab', count: 2 }, { kind: 'spiderling', count: 2 }],
        title: 'Webspitters! Break the barrier!',
      },
    ],
  },

  shadow_crypt: {
    spawnPoints: [
      { col: 5, row: 4 }, { col: 30, row: 4 }, { col: 5, row: 20 }, { col: 30, row: 20 },
      { col: 17, row: 12 }, { col: 12, row: 10 }, { col: 23, row: 14 }, { col: 17, row: 3 },
      { col: 20, row: 3 }, { col: 4, row: 12 }, { col: 31, row: 12 },
    ],
    waves: [
      { spawns: [{ kind: 'skeleton', count: 3 }, { kind: 'bat', count: 2 }] },
      { spawns: [{ kind: 'skeleton', count: 3 }, { kind: 'bat', count: 3, formation: 'cluster' }] },
      { spawns: [{ kind: 'wraith', count: 2 }, { kind: 'skeleton', count: 2 }, { kind: 'bat', count: 2 }], title: 'Wraiths — lure them into firelight!' },
      { spawns: [{ kind: 'skeleton', count: 4, formation: 'ring' }, { kind: 'bat', count: 4 }] },
      { spawns: [{ kind: 'wraith', count: 3 }, { kind: 'skeleton', count: 3 }, { kind: 'bat', count: 3, formation: 'ring' }], title: 'Final Crypt Wave!' },
    ],
  },

  frost_lake: {
    spawnPoints: [
      { col: 3, row: 6 }, { col: 3, row: 18 }, { col: 36, row: 12 }, { col: 36, row: 24 },
      { col: 20, row: 25 }, { col: 10, row: 24 }, { col: 18, row: 6 }, { col: 24, row: 14 },
      { col: 30, row: 24 }, { col: 8, row: 14 }, { col: 34, row: 9 },
    ],
    waves: [
      { spawns: [{ kind: 'snowslime', count: 3 }, { kind: 'wisp', count: 1 }] },
      { spawns: [{ kind: 'wolf', count: 2 }, { kind: 'snowslime', count: 3 }], title: 'Frost Wolves — watch their lunge!' },
      { spawns: [{ kind: 'wisp', count: 2 }, { kind: 'wolf', count: 2 }, { kind: 'golem', count: 1 }], title: 'Ice Golem — stay clear of its slam!' },
      { spawns: [{ kind: 'golem', count: 2 }, { kind: 'wolf', count: 3, formation: 'ring' }] },
      {
        spawns: [
          { kind: 'golem', count: 2 },
          { kind: 'wolf', count: 3, formation: 'ring' },
          { kind: 'wisp', count: 2 },
          { kind: 'snowslime', count: 2 },
        ],
        title: 'Final Frost Wave!',
      },
    ],
  },
};

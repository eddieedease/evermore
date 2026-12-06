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
 * Five escalating waves per action level. Enemy stats also scale per wave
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
      { spawns: [{ kind: 'boar', count: 2, formation: 'ring' }, { kind: 'slime', count: 3 }], title: 'Wilde zwijnen — ontwijk de stormloop!' },
      { spawns: [{ kind: 'spitplant', count: 2 }, { kind: 'beetle', count: 2 }, { kind: 'boar', count: 1 }], title: 'Spuwplanten!' },
      {
        spawns: [
          { kind: 'bigslime', count: 2, formation: 'ring' },
          { kind: 'boar', count: 2 },
          { kind: 'spitplant', count: 2 },
          { kind: 'beetle', count: 1 },
        ],
      },
    ],
  },

  boss_arena: {
    spawnPoints: [
      { col: 2, row: 8 }, { col: 19, row: 8 }, { col: 2, row: 14 }, { col: 19, row: 14 },
      { col: 6, row: 15 }, { col: 15, row: 15 }, { col: 11, row: 10 }, { col: 4, row: 11 }, { col: 17, row: 11 },
    ],
    waves: [
      { spawns: [{ kind: 'spiderling', count: 5, formation: 'ring' }], title: 'Thraxx slaapt nog...' },
      { spawns: [{ kind: 'scarab', count: 2 }, { kind: 'spiderling', count: 3 }] },
      { spawns: [{ kind: 'webspitter', count: 2 }, { kind: 'spiderling', count: 4 }], title: 'Webspuwers — hun gif vertraagt je!' },
      { spawns: [{ kind: 'scarab', count: 3, formation: 'ring' }, { kind: 'webspitter', count: 2 }] },
      { spawns: [{ kind: 'spiderling', count: 2 }], title: 'PANTSER-SPIN THRAXX ONTWAAKT!' },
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
      { spawns: [{ kind: 'wraith', count: 2 }, { kind: 'skeleton', count: 2 }, { kind: 'bat', count: 2 }], title: 'Schimmen — lok ze naar het vuur!' },
      { spawns: [{ kind: 'skeleton', count: 4, formation: 'ring' }, { kind: 'bat', count: 4 }] },
      { spawns: [{ kind: 'wraith', count: 3 }, { kind: 'skeleton', count: 3 }, { kind: 'bat', count: 3, formation: 'ring' }] },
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
      { spawns: [{ kind: 'wolf', count: 2 }, { kind: 'snowslime', count: 3 }], title: 'IJswolven — ze stormen op je af!' },
      { spawns: [{ kind: 'wisp', count: 2 }, { kind: 'wolf', count: 2 }, { kind: 'golem', count: 1 }], title: 'Een ijsgolem — blijf uit zijn klap!' },
      { spawns: [{ kind: 'golem', count: 2 }, { kind: 'wolf', count: 3, formation: 'ring' }] },
      {
        spawns: [
          { kind: 'golem', count: 2 },
          { kind: 'wolf', count: 3, formation: 'ring' },
          { kind: 'wisp', count: 2 },
          { kind: 'snowslime', count: 2 },
        ],
      },
    ],
  },
};

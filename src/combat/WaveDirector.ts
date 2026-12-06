import Phaser from 'phaser';
import type { EnemyEntity, EnemyKind } from '../zones/types';
import { retroAudio } from '../audio/retroAudio';
import type { LevelWaves } from '../world/waveData';
import { TILE_SIZE } from '../world/mapData';

export interface WaveScaling {
  hpMult: number;
  damageMult: number;
  speedMult: number;
}

export interface WaveDirectorHost {
  scene: Phaser.Scene;
  focus(): { x: number; y: number };
  isSpawnable(x: number, y: number): boolean;
  spawn(x: number, y: number, kind: EnemyKind, scaling: WaveScaling, wave: number): EnemyEntity;
  banner(title: string, subtitle: string): void;
  onWaveStart(index: number): void;
  onAllCleared(): void;
  refreshHud(): void;
}

type DirectorState = 'waiting' | 'active' | 'break' | 'done';

const BREAK_MS = 3800;
const TELEGRAPH_MS = 750;
const MIN_SPAWN_DIST = 72;

/**
 * Runs the 5 waves of an action level: announces each wave, telegraphs every
 * spawn point, scales enemy stats per wave and reports when all are cleared.
 */
export class WaveDirector {
  private state: DirectorState = 'waiting';
  private index = -1;
  private timer: number;
  private tracked: EnemyEntity[] = [];
  private pending = 0;

  constructor(
    private readonly host: WaveDirectorHost,
    private readonly level: LevelWaves,
    firstDelayMs = 2600,
  ) {
    this.timer = firstDelayMs;
  }

  public get total(): number {
    return this.level.waves.length;
  }

  public get isDone(): boolean {
    return this.state === 'done';
  }

  /** 1-based wave number currently running (0 before the first). */
  public get waveNumber(): number {
    return this.index + 1;
  }

  public remaining(): number {
    return this.tracked.filter((e) => e.alive).length + this.pending;
  }

  /** Extra enemies that belong to the current wave (e.g. split slimes). */
  public track(e: EnemyEntity): void {
    this.tracked.push(e);
  }

  public scalingFor(index: number): WaveScaling {
    return {
      hpMult: 1 + 0.16 * index,
      damageMult: 1 + 0.08 * index,
      speedMult: 1 + 0.05 * index,
    };
  }

  public currentScaling(): WaveScaling {
    return this.scalingFor(Math.max(0, this.index));
  }

  public statusText(): string {
    if (this.state === 'done') return 'ALLE GOLVEN VERSLAGEN';
    if (this.index < 0) return `GOLF 1/${this.total} KOMT ERAAN...`;
    if (this.state === 'break') return `GOLF ${this.index + 2}/${this.total} KOMT ERAAN...`;
    return `GOLF ${this.index + 1}/${this.total} · ${this.remaining()} OVER`;
  }

  public update(dt: number): void {
    if (this.state === 'done') return;

    if (this.state === 'waiting' || this.state === 'break') {
      this.timer -= dt;
      if (this.timer <= 0) this.startNextWave();
      return;
    }

    // active
    if (this.remaining() === 0) {
      if (this.index >= this.total - 1) {
        this.state = 'done';
        retroAudio.portalOpen();
        this.host.banner('ALLE GOLVEN VERSLAGEN!', '');
        this.host.onAllCleared();
      } else {
        this.state = 'break';
        this.timer = BREAK_MS;
        retroAudio.levelUp();
        this.host.banner(`GOLF ${this.index + 1} GEHAALD`, 'Even op adem komen...');
      }
      this.host.refreshHud();
    }
  }

  private startNextWave(): void {
    this.index += 1;
    this.state = 'active';
    this.tracked = this.tracked.filter((e) => e.alive);
    const def = this.level.waves[this.index];
    const last = this.index === this.total - 1;
    this.host.banner(`GOLF ${this.index + 1}/${this.total}`, def.title ?? (last ? 'De laatste golf!' : ''));
    retroAudio.bossChestOpen();
    this.host.onWaveStart(this.index);

    const scaling = this.scalingFor(this.index);
    let delay = 0;
    for (const group of def.spawns) {
      const positions = this.pickPositions(group.count, group.formation ?? 'points');
      for (const pos of positions) {
        this.pending += 1;
        this.telegraphSpawn(pos.x, pos.y, delay, () => {
          this.pending -= 1;
          const e = this.host.spawn(pos.x, pos.y, group.kind, scaling, this.index + 1);
          this.tracked.push(e);
          this.host.refreshHud();
        });
        delay += 140;
      }
    }
    this.host.refreshHud();
  }

  private telegraphSpawn(x: number, y: number, delay: number, spawn: () => void): void {
    const scene = this.host.scene;
    scene.time.delayedCall(delay, () => {
      const ring = scene.add.image(x, y + 3, 'fx-telegraph');
      ring.setTint(0xc792ff);
      ring.setScale(0.5);
      ring.setDepth(y - 1);
      scene.tweens.add({ targets: ring, scale: 0.9, alpha: 0.4, duration: TELEGRAPH_MS / 3, yoyo: true, repeat: 1 });
      for (let i = 0; i < 5; i++) {
        const sp = scene.add.image(x + Phaser.Math.Between(-8, 8), y + Phaser.Math.Between(-4, 6), 'fx-sparkle');
        sp.setTint(0xc792ff).setScale(0.5).setDepth(y + 10);
        scene.tweens.add({ targets: sp, y: sp.y - 14, alpha: 0, duration: TELEGRAPH_MS, onComplete: () => sp.destroy() });
      }
      scene.time.delayedCall(TELEGRAPH_MS, () => {
        ring.destroy();
        spawn();
      });
    });
  }

  private pickPositions(count: number, formation: 'points' | 'ring' | 'cluster'): Array<{ x: number; y: number }> {
    const focus = this.host.focus();
    const points = Phaser.Utils.Array.Shuffle(
      this.level.spawnPoints.map((p) => ({ x: p.col * TILE_SIZE + TILE_SIZE / 2, y: p.row * TILE_SIZE + TILE_SIZE / 2 })),
    );
    const far = points.filter(
      (p) => Phaser.Math.Distance.Between(p.x, p.y, focus.x, focus.y) >= MIN_SPAWN_DIST && this.host.isSpawnable(p.x, p.y),
    );
    const pool = far.length > 0 ? far : points;
    const out: Array<{ x: number; y: number }> = [];

    const jittered = (p: { x: number; y: number }, spread: number) => {
      for (let tries = 0; tries < 6; tries++) {
        const c = { x: p.x + Phaser.Math.Between(-spread, spread), y: p.y + Phaser.Math.Between(-spread, spread) };
        if (this.host.isSpawnable(c.x, c.y)) return c;
      }
      return p;
    };

    if (formation === 'ring') {
      const start = Math.random() * Math.PI * 2;
      for (let i = 0; i < count; i++) {
        let placed: { x: number; y: number } | null = null;
        for (let tries = 0; tries < 10 && !placed; tries++) {
          const a = start + (Math.PI * 2 * i) / count + tries * 0.31;
          const r = 84 + tries * 6;
          const c = { x: focus.x + Math.cos(a) * r, y: focus.y + Math.sin(a) * r };
          if (this.host.isSpawnable(c.x, c.y)) placed = c;
        }
        out.push(placed ?? jittered(pool[i % pool.length], 8));
      }
      return out;
    }

    if (formation === 'cluster') {
      const base = pool[0];
      for (let i = 0; i < count; i++) out.push(jittered(base, 14));
      return out;
    }

    for (let i = 0; i < count; i++) out.push(jittered(pool[i % pool.length], 6));
    return out;
  }
}

/**
 * Central, scene-independent game progress: story flags that persist across
 * every field, village and house. Stats travel with each transition as a
 * CarryState snapshot (see GameScene.buildCarry), and the last snapshot is
 * mirrored here so any scene can read it.
 */
import type { CarryState } from '../scenes/GameScene';
import type { ZoneId } from '../types';

class Progress {
  private flags = new Set<string>();
  /** Last known stats (level, XP, Botknots, HP, ingredients). */
  public stats: CarryState | null = null;

  public has(flag: string): boolean {
    return this.flags.has(flag);
  }

  public set(flag: string): void {
    this.flags.add(flag);
  }

  /** Start a brand-new adventure. */
  public reset(): void {
    this.flags.clear();
    this.stats = null;
  }
}

export const progress = new Progress();

/** Where a brand-new adventure begins: the home village. */
export const STORY_START_ZONE: ZoneId = 'village_home';

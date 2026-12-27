/**
 * Central, scene-independent game progress: story flags that persist across
 * every field, village and house. Stats travel with each transition as a
 * CarryState snapshot (see GameScene.buildCarry), and the last snapshot is
 * mirrored here so any scene can read it.
 */
import type { CarryState } from '../scenes/GameScene';
import type { ZoneId } from '../types';
import type { SaveSlot } from './saveGame';

/** Story flag: the sun has been restored on this slot. */
export const COMPLETED_FLAG = 'game_completed';

class Progress {
  private flags = new Set<string>();
  /** Last known stats (level, XP, Botknots, HP, ingredients). */
  public stats: CarryState | null = null;
  /** Slot this adventure saves to; null = never saved (dev zone jumps). */
  public slot: SaveSlot | null = null;

  public has(flag: string): boolean {
    return this.flags.has(flag);
  }

  public set(flag: string): void {
    this.flags.add(flag);
  }

  public allFlags(): string[] {
    return [...this.flags];
  }

  /** Start a brand-new adventure, or resume one with its saved flags. */
  public begin(slot: SaveSlot | null, flags: string[] = []): void {
    this.flags = new Set(flags);
    this.stats = null;
    this.slot = slot;
  }
}

export const progress = new Progress();

/** Where a brand-new adventure begins: the home village. */
export const STORY_START_ZONE: ZoneId = 'village_home';

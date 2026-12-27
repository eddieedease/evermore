/**
 * Save slots in localStorage.
 *
 * Villages save exactly where you stand. Action areas save a checkpoint at
 * their entrance: waves and bosses always restart from the beginning.
 */
import type { CarryState, SpawnOverride } from '../scenes/GameScene';
import type { ZoneId } from '../types';
import { VILLAGES, isVillageId } from '../world/villageData';

export const SAVE_SLOTS = [1, 2, 3] as const;
export type SaveSlot = (typeof SAVE_SLOTS)[number];

/** Bump when the shape changes, and convert older saves in `readSave`. */
const SAVE_VERSION = 1;

export interface SaveData {
  version: number;
  /** Epoch ms. */
  savedAt: number;
  zone: ZoneId;
  interior?: string;
  village?: ZoneId;
  spawn?: SpawnOverride;
  carry: CarryState;
  flags: string[];
}

/** Story flag: the sun has been restored on this slot. */
export const COMPLETED_FLAG = 'game_completed';

const FIELD_NAMES: Partial<Record<ZoneId, string>> = {
  valley: 'Prehistoria Valley',
  boss_arena: 'Spider Lair',
  shadow_crypt: 'Twilight Crypt',
  frost_lake: 'Frost Lake',
};

const STAT_KEYS = [
  'heroHp', 'heroMaxHp', 'dogHp', 'dogMaxHp', 'level', 'xp', 'xpToNext',
  'weaponLevel', 'weaponXp', 'weaponXpToNext',
] as const;

const keyFor = (slot: SaveSlot): string => `evermore.save.${slot}`;

function isValid(d: SaveData | null): d is SaveData {
  if (!d || d.version !== SAVE_VERSION || !Array.isArray(d.flags)) return false;
  if (!Number.isFinite(d.savedAt)) return false;
  if (d.zone === 'interior') {
    if (!d.village || !isVillageId(d.village)) return false;
  } else if (!isVillageId(d.zone) && !FIELD_NAMES[d.zone]) {
    return false;
  }
  const c = d.carry;
  if (!c?.inventory || !STAT_KEYS.every((k) => Number.isFinite(c[k]))) return false;
  return (['ash', 'wax', 'root', 'water'] as const).every((k) => Number.isFinite(c.inventory[k]));
}

/** Returns null for an empty or unreadable slot. */
export function readSave(slot: SaveSlot): SaveData | null {
  try {
    const raw = localStorage.getItem(keyFor(slot));
    const data = raw ? (JSON.parse(raw) as SaveData) : null;
    return isValid(data) ? data : null;
  } catch {
    return null;
  }
}

/** Returns false when the browser refuses to store it (private mode, full disk, ...). */
export function writeSave(slot: SaveSlot, data: Omit<SaveData, 'version' | 'savedAt'>): boolean {
  try {
    const full: SaveData = { ...data, version: SAVE_VERSION, savedAt: Date.now() };
    localStorage.setItem(keyFor(slot), JSON.stringify(full));
    return true;
  } catch {
    return false;
  }
}

export function latestSlot(): SaveSlot | null {
  let best: { slot: SaveSlot; at: number } | null = null;
  for (const slot of SAVE_SLOTS) {
    const s = readSave(slot);
    if (s && (!best || s.savedAt > best.at)) best = { slot, at: s.savedAt };
  }
  return best?.slot ?? null;
}

/** e.g. "Mossvale · Lv.3" */
export function describeSave(s: SaveData): string {
  const zone = s.zone === 'interior' && s.village ? s.village : s.zone;
  const place = isVillageId(zone) ? VILLAGES[zone].name : FIELD_NAMES[zone] ?? zone;
  return `${place} · Lv.${s.carry.level}${s.flags.includes(COMPLETED_FLAG) ? ' · COMPLETE' : ''}`;
}

export type Direction = 'down' | 'up' | 'left' | 'right';

export type IngredientType = 'ash' | 'wax' | 'root' | 'water';

export type ActiveCharacter = 'hero' | 'dog';

export type DogState = 'follow' | 'sniff' | 'dig' | 'attack' | 'controlled';

export type ZoneId =
  | 'valley'
  | 'boss_arena'
  | 'shadow_crypt'
  | 'frost_lake'
  | 'sun_summit'
  | 'village_home'
  | 'village_moss'
  | 'village_snow'
  | 'interior';

export interface Inventory {
  ash: number;
  wax: number;
  root: number;
  water: number;
}

export interface BossHudInfo {
  name: string;
  hp: number;
  maxHp: number;
  chestOpen: boolean;
  status?: string;
  defeated: boolean;
}

export interface HudState {
  zone: ZoneId;
  heroHp: number;
  heroMaxHp: number;
  dogHp: number;
  dogMaxHp: number;
  stamina: number; // 0..100
  hasWeapon: boolean;
  weaponName: string;
  weaponLevel: number; // 1..3
  weaponXp: number;
  weaponXpToNext: number;
  isCharging: boolean;
  chargeLevel: number; // 0..weaponLevel
  chargeProgress: number; // 0..1 within current charge step (or 1 when maxed)
  level: number;
  xp: number;
  xpToNext: number;
  /** Wave status line, e.g. "WAVE 2/5 · 4 LEFT" (null outside action levels). */
  waveText: string | null;
  portalOpen: boolean;
  /** Objective line shown in the alchemy panel. */
  objectiveText: string | null;
  objectiveColor: string;
  boss: BossHudInfo | null;
  activeChar: ActiveCharacter;
  dogState: DogState;
  inventory: Inventory;
  muted: boolean;
  gameOver: boolean;
  victory: boolean;
  /** Manual saving is possible here (villages). */
  canSave: boolean;
}

export const INGREDIENT_META: Record<
  IngredientType,
  { label: string; color: string; hex: number }
> = {
  ash: { label: 'Ash', color: '#c4c9d4', hex: 0xc4c9d4 },
  wax: { label: 'Wax', color: '#f3d06b', hex: 0xf3d06b },
  root: { label: 'Root', color: '#8ad46b', hex: 0x8ad46b },
  water: { label: 'Water', color: '#6bc7f3', hex: 0x6bc7f3 },
};

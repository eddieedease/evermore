import type Phaser from 'phaser';
import type { CombatTarget, DogCompanion } from '../entities/DogCompanion';
import type { BossHitResult } from '../entities/SpiderBoss';
import type { Direction, IngredientType, ZoneId } from '../types';

export type EnemyKind =
  | 'slime'
  | 'beetle'
  | 'spiderling'
  | 'wraith'
  | 'wisp'
  | 'snowslime'
  // wave enemies
  | 'boar'
  | 'spitplant'
  | 'bigslime'
  | 'scarab'
  | 'webspitter'
  | 'skeleton'
  | 'bat'
  | 'wolf'
  | 'golem';

/** Per-enemy scratch state for the behaviour archetypes (charger, shooter, ...). */
export interface EnemyAiState {
  mode: string;
  timer: number;
  dirX: number;
  dirY: number;
  cooldown: number;
  marker?: Phaser.GameObjects.Image | null;
}

export interface EnemyEntity extends CombatTarget {
  kind: EnemyKind;
  maxHp: number;
  damage: number;
  speed: number;
  homeX: number;
  homeY: number;
  wanderTimer: number;
  wanderVx: number;
  wanderVy: number;
  knockbackTimer: number;
  temporary?: boolean;
  /** Movement handled by the zone controller instead of the generic chase AI. */
  customAI?: boolean;
  /** Floats through walls (no solid collider). */
  ghost?: boolean;
  /** Throttle for "immune" floating text. */
  immuneTextCd?: number;
  /** Free-use timer for zone AI (e.g. ranged attack cooldown). */
  attackTimer?: number;
  /** Time left in the attack pose after firing something. */
  attackPoseMs?: number;
  /** Behaviour archetype state (set for wave enemies with a special pattern). */
  ai?: EnemyAiState;
  /** Spawned by the wave director (counts towards clearing the wave). */
  wave?: number;
}

export type HitSource = 'weapon' | 'fire' | 'dog';

/** A boss as the hero's blows, Goudvis and the boss bar see it. */
export interface BossTarget {
  readonly name: string;
  readonly hp: number;
  readonly maxHp: number;
  /** Open to attack: Goudvis joins in at (heartX, heartY + 34). */
  readonly chestOpen: boolean;
  readonly defeated: boolean;
  readonly heartX: number;
  readonly heartY: number;
  /** Text at the end of the boss bar. */
  readonly status?: string;
  tryHit(hitX: number, hitY: number, radius: number, damage: number, chargeTier: number): BossHitResult;
}

/** What a zone controller may ask of the GameScene. */
export interface ZoneHost {
  readonly scene: Phaser.Scene;
  readonly hero: Phaser.Physics.Arcade.Sprite;
  readonly dog: DogCompanion;
  readonly solids: Phaser.Physics.Arcade.StaticGroup;
  activeActor(): Phaser.Physics.Arcade.Sprite;
  isHeroActive(): boolean;
  spawnEnemy(
    x: number,
    y: number,
    kind: EnemyKind,
    opts?: { ghost?: boolean; customAI?: boolean },
  ): EnemyEntity;
  getEnemies(): EnemyEntity[];
  damageEnemy(enemy: EnemyEntity, amount: number, fromX: number, fromY: number): void;
  damageHero(amount: number, fromX: number, fromY: number): void;
  damageDog(amount: number, fromX: number, fromY: number): void;
  floatText(x: number, y: number, text: string, color: string): void;
  message(text: string, durationMs: number): void;
  refreshHud(): void;
  openPortal(x: number, y: number, target: ZoneId, text: string): void;
  winGame(text: string): void;
  /** True once all 5 waves of this level have been beaten. */
  wavesCleared(): boolean;

  // --- village / story helpers
  /** Show a dialogue line with a speaker tag (stays until hideDialogue). */
  say(speaker: string, text: string): void;
  hideDialogue(): void;
  banner(title: string, subtitle: string): void;
  /** Fade out and continue in another zone, keeping all stats. */
  goTo(zone: ZoneId, opts?: { interior?: string; village?: ZoneId; spawn?: { x: number; y: number } }): void;
  /** A conversation ended (flags or items may have changed): autosave. */
  storyAdvanced(): void;
  healParty(): void;
  /** Give both some health back. */
  heal(amount: number): void;
  /** Hand the controls to the hero or to Goudvis. */
  setActive(who: 'hero' | 'dog'): void;
  addIngredients(delta: Partial<Record<IngredientType, number>>): void;
}

export interface ZoneController {
  readonly cols: number;
  readonly rows: number;
  readonly heroSpawn: { col: number; row: number };
  readonly dogSpawn: { col: number; row: number };
  readonly heroFacing: Direction;
  readonly sniffSpots: Array<{ col: number; row: number; ingredient: IngredientType }>;
  readonly introMessage: string;
  readonly deathMessage: string;

  /** Tiles & props, before hero/dog exist. */
  buildMap(): void;
  /** Enemies, colliders and lights, after hero/dog exist. */
  spawnContent(): void;
  update(dt: number): void;
  objective(): { text: string; color: string };

  canDamageEnemy?(enemy: EnemyEntity): boolean;
  /** Called before damage is applied for any weapon swing / fireball blast. */
  onAreaHit?(x: number, y: number, radius: number, tier: number, source: HitSource): void;
  /** [E] pressed by the active character: return true if the zone handled it. */
  interact?(actor: { x: number; y: number }): boolean;
  /** While true the player can't move or attack (dialogue); [E]/[Space] call advanceDialogue. */
  isInputLocked?(): boolean;
  advanceDialogue?(): void;
  /** A boss fight run by the zone itself. */
  readonly boss?: BossTarget;
  /** May [Tab] switch characters right now? (default: yes) */
  canSwitch?(): boolean;
  /** The hero can neither walk nor follow Goudvis. */
  readonly heroFrozen?: boolean;
  /** World pixels the camera looks further north. */
  readonly cameraLift?: number;
  /** Whole number; lower shows more of the world (default: WORLD_ZOOM). */
  readonly cameraZoom?: number;
  /** World pixels the camera may look past the map, sideways and north. */
  readonly cameraMargin?: { x: number; y: number };
  /** Camera background colour (e.g. black void around small interiors). */
  readonly cameraBackground?: string;
  /** Called when the last wave of the level is beaten. */
  onWavesCleared?(): void;
  /** Called for every enemy spawned mid-level (lighting, extra colliders, ...). */
  onEnemySpawned?(enemy: EnemyEntity): void;
  /** Extra spawn-position check (e.g. not on open water). */
  isSpawnable?(x: number, y: number): boolean;
  /** Preferred fireball target (e.g. an unlit fire bowl), or null for default targeting. */
  fireballTarget?(originX: number, originY: number): { x: number; y: number } | null;
  /** Lets the zone reshape hero movement (ice, slows, hazard avoidance). */
  adjustHeroVelocity?(
    vx: number,
    vy: number,
    dt: number,
    playerControlled: boolean,
  ): { vx: number; vy: number };
}

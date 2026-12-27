import Phaser from 'phaser';
import {
  MAP_COLS,
  MAP_LAYOUT,
  MAP_ROWS,
  TILE_SIZE,
  HERO_SPAWN,
  DOG_SPAWN,
  RUINS_PORTAL_POS,
  SIGN_POSTS,
  SNIFF_SPOTS,
  type SignDef,
} from '../world/mapData';
import { buildOutdoors, fadeTrees } from '../world/outdoors';
import { paintCave } from '../world/cave';
import {
  ARENA_COLS,
  ARENA_ROWS,
  ARENA_LAYOUT,
  ARENA_HERO_SPAWN,
  ARENA_DOG_SPAWN,
  ARENA_BOSS_POS,
  ARENA_SNIFF_SPOTS,
  ARENA_WEB_GATE_ROW,
  ARENA_WEB_GATE_COLS,
  ARENA_BOSS_TRIGGER_ROW,
  ARENA_NORTH_EXIT_COLS,
  ARENA_DECOR,
  ARENA_WEBS,
} from '../world/bossArenaData';
import { DogCompanion, type SniffSpot } from '../entities/DogCompanion';
import { Breadcrumbs } from '../entities/Breadcrumbs';
import { SpiderBoss } from '../entities/SpiderBoss';
import {
  INGREDIENT_META,
  type ActiveCharacter,
  type Direction,
  type HudState,
  type IngredientType,
  type Inventory,
  type ZoneId,
} from '../types';
import { retroAudio } from '../audio/retroAudio';
import type { MusicTrackId } from '../audio/retroMusic';
import { PIXEL_FONT } from '../ui/fonts';
import { GAME_HEIGHT, GAME_WIDTH, UI_ZOOM, WORLD_ZOOM } from '../ui/display';
import { TownZone } from '../zones/TownZone';
import { isVillageId, type VillageId } from '../world/villageData';
import { COMPLETED_FLAG, progress } from '../state/progress';
import { STORY_START_ZONE } from '../state/progress';
import { readSave, writeSave } from '../state/saveGame';
import { HERO_STAND, HERO_WINDUP } from '../assets/peopleSheets';
import { animateEnemy, collapseEnemy, enemyTexture } from '../combat/enemyAnimation';
import { SPELLS, canAfford, payCost, type SpellId } from '../magic/spells';
import type { RingOpenPayload } from '../ui/RingMenu';
import { ENEMY_CATALOG } from '../combat/enemyCatalog';
import { destroyBehaviorFx, updateBehavior } from '../combat/EnemyBehaviors';
import { EnemyProjectiles } from '../combat/Projectiles';
import { WaveDirector, type WaveScaling } from '../combat/WaveDirector';
import { LEVEL_WAVES } from '../world/waveData';
import type { BossTarget, EnemyEntity, EnemyKind, ZoneController, ZoneHost } from '../zones/types';
import { SunSummitZone } from '../zones/SunSummitZone';
import { ShadowCryptZone } from '../zones/ShadowCryptZone';
import { FrostLakeZone } from '../zones/FrostLakeZone';

interface SignWorldObj {
  x: number;
  y: number;
  def: SignDef;
}

export interface CarryState {
  heroHp: number;
  heroMaxHp: number;
  dogHp: number;
  dogMaxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  weaponLevel: number;
  weaponXp: number;
  weaponXpToNext: number;
  inventory: Inventory;
}

export interface SpawnOverride {
  x: number;
  y: number;
  /** Goudvis' position; defaults to right beside the hero. */
  dogX?: number;
  dogY?: number;
}

export interface GameSceneInitData {
  zone?: ZoneId;
  carry?: CarryState;
  /** For zone "interior": which house, and the village it belongs to. */
  interior?: string;
  village?: ZoneId;
  /** Override the spawn position (e.g. just outside a door). */
  spawn?: SpawnOverride;
}

const WEAPON_MAX_LEVEL = 3;
const WEAPON_XP_LV2 = 140;
const WEAPON_XP_LV3 = 320;
const CHARGE_TIME_PER_TIER_MS = 680;

/** Background music per field (boss_arena starts eerie, shifts to 'boss' when Thraxx awakens). */
const ZONE_MUSIC: Record<ZoneId, MusicTrackId> = {
  valley: 'valley',
  boss_arena: 'crypt',
  shadow_crypt: 'crypt',
  frost_lake: 'frost',
  sun_summit: 'frost',
  village_home: 'village',
  village_moss: 'village',
  village_snow: 'village',
  interior: 'village',
};

const ENEMY_STATS = ENEMY_CATALOG;
const NO_SCALING: WaveScaling = { hpMult: 1, damageMult: 1, speedMult: 1 };

export class GameScene extends Phaser.Scene {
  private zone: ZoneId = 'valley';
  private transitioning = false;

  private hero!: Phaser.Physics.Arcade.Sprite;
  private dog!: DogCompanion;
  /** Goudvis' footsteps, followed by the hero while you control the cat. */
  private readonly heroTrail = new Breadcrumbs();
  private heroFollowSampleMs = 0;
  private heroFollowSample = { x: 0, y: 0 };
  private heroFollowStrikes = 0;
  private solids!: Phaser.Physics.Arcade.StaticGroup;
  private chargeAura!: Phaser.GameObjects.Arc;

  private heroFacing: Direction = 'down';
  private heroHp = 100;
  private heroMaxHp = 100;
  private heroInvulnTimer = 0;
  private stamina = 100;
  private attackLockTimer = 0;
  /** While > 0 the club swing animation plays. */
  private heroSwingMs = 0;

  // Secret of Evermore Weapon Leveling & Hold-to-Charge!
  private readonly weaponName = 'Bone Club';
  private weaponLevel = 1;
  private weaponXp = 0;
  private weaponXpToNext = WEAPON_XP_LV2;

  private isCharging = false;
  private chargeHoldMs = 0;
  private chargeLevel = 0; // 0..weaponLevel
  private chargeParticleTimer = 0;

  private level = 1;
  private xp = 0;
  private xpToNext = 50;

  private activeChar: ActiveCharacter = 'hero';
  private gameOver = false;
  private victory = false;

  private inventory: Inventory = {
    ash: 1,
    wax: 1,
    root: 1,
    water: 1,
  };

  private sniffSpots: SniffSpot[] = [];
  private enemies: EnemyEntity[] = [];
  private signs: SignWorldObj[] = [];

  // Portal to the next field
  private portalOpen = false;
  private portalSprite: Phaser.GameObjects.Sprite | null = null;
  private portalX = 0;
  private portalY = 0;
  private portalTarget: ZoneId = 'boss_arena';

  // Field 2 Giant Spider Boss & Webbed Approach Cavern
  private boss: SpiderBoss | null = null;
  private webGateSprites: Phaser.Physics.Arcade.Sprite[] = [];
  private webGateOpen = false;
  /** Looks further north during the boss fight, so all of Thraxx is in view. */
  private cameraLift = 0;
  private caveGround?: Phaser.GameObjects.Image;
  private arenaNorthExitWalls: Phaser.Physics.Arcade.Sprite[] = [];
  private northExitOpen = false;
  /** Stats the player entered the current field with (used for retries). */
  private entryCarry: CarryState | null = null;

  // Fields 3 & 4 are driven by self-contained zone controllers
  private zoneCtl: ZoneController | null = null;
  private interiorId: string | undefined;
  private villageId: ZoneId | undefined;
  private spawnOverride: SpawnOverride | undefined;

  // Waves, enemy bullets & status effects
  private waves: WaveDirector | null = null;
  private projectiles!: EnemyProjectiles;
  private heroSlowTimer = 0;
  private bossAwake = false;
  private bossSleepTextCd = 0;
  private unarmedHintCd = 0;

  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;
  private keys!: {
    w: Phaser.Input.Keyboard.Key;
    a: Phaser.Input.Keyboard.Key;
    s: Phaser.Input.Keyboard.Key;
    d: Phaser.Input.Keyboard.Key;
    space: Phaser.Input.Keyboard.Key;
    e: Phaser.Input.Keyboard.Key;
    tab: Phaser.Input.Keyboard.Key;
    r: Phaser.Input.Keyboard.Key;
  };

  private hudSyncAccum = 0;
  /** [Q] was pressed; handled in the next update. */
  private ringRequested = false;

  constructor() {
    super({ key: 'GameScene' });
  }

  public init(data?: GameSceneInitData): void {
    this.zone = data?.zone ?? STORY_START_ZONE;
    this.interiorId = data?.interior;
    this.villageId = data?.village;
    this.spawnOverride = data?.spawn;
    this.transitioning = false;
    this.ringRequested = false;
    this.gameOver = false;
    this.victory = false;
    this.portalOpen = false;
    this.portalSprite = null;
    this.portalTarget = 'boss_arena';
    this.boss = null;
    this.webGateSprites = [];
    this.webGateOpen = false;
    this.cameraLift = 0;
    this.arenaNorthExitWalls = [];
    this.northExitOpen = false;
    this.zoneCtl = null;
    this.waves = null;
    this.heroSlowTimer = 0;
    this.bossAwake = false;
    this.bossSleepTextCd = 0;
    this.unarmedHintCd = 0;
    // If jumping straight into a later zone (e.g. dev shortcut), ensure the weapon is unlocked
    const isStartVillage =
      this.zone === 'village_home' ||
      (this.zone === 'interior' && (!this.villageId || this.villageId === 'village_home'));
    if (!isStartVillage) {
      progress.set('got_club');
    }
    this.heroTrail.clear();
    this.sniffSpots = [];
    this.enemies = [];
    this.signs = [];
    this.isCharging = false;
    this.chargeHoldMs = 0;
    this.chargeLevel = 0;
    this.stamina = 100;
    this.attackLockTimer = 0;
    this.heroSwingMs = 0;
    this.heroInvulnTimer = 0;
    this.activeChar = 'hero';
    this.heroFacing = 'up';

    if (data?.carry) {
      const c = data.carry;
      this.heroMaxHp = c.heroMaxHp;
      this.heroHp = c.heroHp;
      this.level = c.level;
      this.xp = c.xp;
      this.xpToNext = c.xpToNext;
      this.weaponLevel = c.weaponLevel;
      this.weaponXp = c.weaponXp;
      this.weaponXpToNext = c.weaponXpToNext;
      this.inventory = { ...c.inventory };
      this.entryCarry = {
        ...c,
        heroHp: c.heroMaxHp,
        dogHp: c.dogMaxHp,
        inventory: { ...c.inventory },
      };
    } else {
      this.heroMaxHp = 100;
      this.heroHp = 100;
      this.level = 1;
      this.xp = 0;
      this.xpToNext = 50;
      this.weaponLevel = 1;
      this.weaponXp = 0;
      this.weaponXpToNext = WEAPON_XP_LV2;
      this.inventory = { ash: 1, wax: 1, root: 1, water: 1 };
      this.entryCarry = null;
    }
  }

  public create(): void {
    if (this.zone === 'shadow_crypt') {
      this.zoneCtl = new ShadowCryptZone(this.makeZoneHost());
    } else if (this.zone === 'frost_lake') {
      this.zoneCtl = new FrostLakeZone(this.makeZoneHost());
    } else if (this.zone === 'sun_summit') {
      this.zoneCtl = new SunSummitZone(this.makeZoneHost());
    } else if (isVillageId(this.zone)) {
      this.zoneCtl = new TownZone(this.makeZoneHost(), this.zone);
    } else if (this.zone === 'interior') {
      const village = this.villageId && isVillageId(this.villageId) ? this.villageId : 'village_home';
      this.zoneCtl = new TownZone(this.makeZoneHost(), village as VillageId, this.interiorId);
    }

    const cols = this.zoneCtl
      ? this.zoneCtl.cols
      : this.zone === 'valley'
        ? MAP_COLS
        : ARENA_COLS;
    const rows = this.zoneCtl
      ? this.zoneCtl.rows
      : this.zone === 'valley'
        ? MAP_ROWS
        : ARENA_ROWS;
    const worldW = cols * TILE_SIZE;
    const worldH = rows * TILE_SIZE;

    this.physics.world.setBounds(0, 0, worldW, worldH);
    this.solids = this.physics.add.staticGroup();
    // Only the crypt uses dynamic lighting; make sure it never leaks into other fields
    this.lights.disable();

    if (this.zoneCtl) {
      this.heroFacing = this.zoneCtl.heroFacing;
      this.zoneCtl.buildMap();
      this.createSniffSpots(this.zoneCtl.sniffSpots);
      this.createHeroAndDog(this.zoneCtl.heroSpawn, this.zoneCtl.dogSpawn);
      if (this.spawnOverride) {
        this.hero.setPosition(this.spawnOverride.x, this.spawnOverride.y);
        this.dog.sprite.setPosition(
          this.spawnOverride.dogX ?? this.spawnOverride.x - 14,
          this.spawnOverride.dogY ?? this.spawnOverride.y + 4,
        );
        this.heroFacing = 'down';
        this.hero.setFrame(HERO_STAND.down);
      }
    } else if (this.zone === 'valley') {
      this.buildValleyMap();
      this.createSniffSpots(SNIFF_SPOTS);
      this.createHeroAndDog(HERO_SPAWN, DOG_SPAWN);
    } else {
      this.buildBossArenaMap();
      this.createSniffSpots(ARENA_SNIFF_SPOTS);
      this.createHeroAndDog(ARENA_HERO_SPAWN, ARENA_DOG_SPAWN);
      this.spawnSpiderBoss();
    }

    // Restore carried dog HP when arriving from a previous field
    if (this.entryCarry && this.zone !== 'valley') {
      this.dog.maxHp = this.entryCarry.dogMaxHp;
      this.dog.hp = Math.max(
        Math.ceil(this.dog.maxHp * 0.6),
        this.entryCarry.dogHp,
      );
    }

    this.setupCollisions();
    this.zoneCtl?.spawnContent();
    this.projectiles = new EnemyProjectiles(this);
    this.setupWaves();
    this.cameraLift = this.zoneCtl?.cameraLift ?? 0;
    this.setupCamera(worldW, worldH);
    this.setupControls();

    this.cameras.main.fadeIn(350, 12, 10, 18);
    retroAudio.playMusic(ZONE_MUSIC[this.zone]);

    this.input.once('pointerdown', () => retroAudio.unlock());
    this.input.keyboard?.once('keydown', () => retroAudio.unlock());

    // Listen for pause-menu restart requests
    this.game.events.on('request-restart-field', this.onRestartFieldRequest, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off('request-restart-field', this.onRestartFieldRequest, this);
      this.game.events.off('request-save', this.saveGame, this);
      this.game.events.off('ring-cast', this.castSpell, this);
    });
    this.game.events.on('request-save', this.saveGame, this);
    this.game.events.on('ring-cast', this.castSpell, this);

    this.emitHudState();
    this.saveGame();

    if (this.zoneCtl) {
      // Villages show their own intro (first visit only); fields always do
      if (this.zoneCtl.introMessage) this.emitMessage(this.zoneCtl.introMessage, 7000);
    } else if (this.zone === 'valley') {
      this.game.events.emit('hud-banner', { title: 'PREHISTORIA VALLEY', subtitle: 'Clear 5 waves to unseal the ruins' });
      this.emitMessage(
        'PREHISTORIA VALLEY: Hold [Space] to charge your Bone Club! Survive 5 waves to unseal the ancient ruins stairway in the northeast.',
        6000,
      );
    } else {
      this.game.events.emit('hud-banner', { title: 'SPIDER LAIR', subtitle: 'Descend through the webbed cavern' });
      this.emitMessage(
        'SPIDER LAIR: You descend beneath the Prehistoria ruins. Clear the brood blocking the webbed cavern to reach the inner sanctum!',
        6400,
      );
    }
  }

  private buildValleyMap(): void {
    buildOutdoors(this, this.solids, 'valley', MAP_LAYOUT, 'jungle');
    for (let row = 0; row < MAP_ROWS; row++) {
      for (let col = 0; col < MAP_COLS; col++) {
        const ch = MAP_LAYOUT[row][col];
        if (ch !== 'R' && ch !== '#') continue;
        const cx = col * TILE_SIZE + TILE_SIZE / 2;
        const cy = row * TILE_SIZE + TILE_SIZE / 2;
        this.add.image(cx, cy, 'tile-ruin-floor').setDepth(-19);
        if (ch === '#') {
          const wall = this.solids.create(cx, cy, 'tile-wall') as Phaser.Physics.Arcade.Sprite;
          wall.setDepth(cy);
          wall.refreshBody();
        }
      }
    }

    for (const def of SIGN_POSTS) {
      const x = def.col * TILE_SIZE + TILE_SIZE / 2;
      const y = def.row * TILE_SIZE + TILE_SIZE / 2;
      const sign = this.solids.create(
        x,
        y,
        'prop-sign',
      ) as Phaser.Physics.Arcade.Sprite;
      sign.setDepth(y);
      const body = sign.body as Phaser.Physics.Arcade.StaticBody;
      body.setSize(12, 8);
      body.setOffset(5, 14);
      this.signs.push({ x, y, def });
    }

    this.portalX = RUINS_PORTAL_POS.col * TILE_SIZE + TILE_SIZE / 2;
    this.portalY = RUINS_PORTAL_POS.row * TILE_SIZE + TILE_SIZE / 2;

    // Visible ancient stone ruin stairway descending into the Spider Lair
    const ruinsDoor = this.add.image(this.portalX, this.portalY + 10, 'prop-crypt-door').setOrigin(0.5, 1);
    ruinsDoor.setDepth(this.portalY - 6);
    ruinsDoor.setTint(0x7c8a96);
  }

  private buildBossArenaMap(): void {
    this.caveGround = this.add.image(0, 0, paintCave(this, 'cave-lair', ARENA_LAYOUT)).setOrigin(0).setDepth(-20);
    for (let row = 0; row < ARENA_ROWS; row++) {
      for (let col = 0; col < ARENA_COLS; col++) {
        if (ARENA_LAYOUT[row][col] !== '#') continue;
        const wall = this.solids.create(
          col * TILE_SIZE + TILE_SIZE / 2,
          row * TILE_SIZE + TILE_SIZE / 2,
        ) as Phaser.Physics.Arcade.Sprite;
        wall.setVisible(false).setSize(TILE_SIZE, TILE_SIZE).refreshBody();
        if (row === 0 && ARENA_NORTH_EXIT_COLS.includes(col)) this.arenaNorthExitWalls.push(wall);
      }
    }
    for (const d of ARENA_DECOR) {
      const flat = d.tex === 'prop-stairs' || d.tex === 'prop-bones';
      this.add
        .image(d.col * TILE_SIZE, d.row * TILE_SIZE, d.tex)
        .setOrigin(0.5, 1)
        .setFlipX(!!d.flip)
        .setDepth(flat ? -15 : d.row * TILE_SIZE - 10);
    }
    for (const web of ARENA_WEBS) {
      this.add
        .image(web.col * TILE_SIZE, web.row * TILE_SIZE, 'prop-web')
        .setOrigin(web.flip ? 1 : 0, 0)
        .setFlipX(!!web.flip)
        .setDepth(-14);
    }
    // Daylight from the valley on the stairs you came down
    this.add.image(12 * TILE_SIZE, 41 * TILE_SIZE, 'fx-sunbeam').setOrigin(0.5, 1).setFlipY(true).setDepth(900);

    // Seal the archway between the Approach Cavern and Thraxx's Boss Chamber with spider webbing
    this.sealWebGate();
  }

  private sealWebGate(): void {
    this.clearWebGate();
    const gy = ARENA_WEB_GATE_ROW * TILE_SIZE + TILE_SIZE / 2;
    ARENA_WEB_GATE_COLS.forEach((col, i) => {
      const gx = col * TILE_SIZE + TILE_SIZE / 2;
      const gate = this.solids.create(gx, gy, 'prop-webgate', i) as Phaser.Physics.Arcade.Sprite;
      gate.setDepth(gy + 4);
      const body = gate.body as Phaser.Physics.Arcade.StaticBody;
      body.setSize(TILE_SIZE, TILE_SIZE);
      body.position.set(gx - TILE_SIZE / 2, gy - TILE_SIZE / 2);
      body.updateCenter();
      this.webGateSprites.push(gate);
    });
  }

  private clearWebGate(): void {
    for (const g of this.webGateSprites) {
      for (let i = 0; i < 4; i++) {
        const sp = this.add.image(
          g.x + Phaser.Math.Between(-6, 6),
          g.y + Phaser.Math.Between(-4, 4),
          'fx-sparkle',
        );
        sp.setTint(i % 2 === 0 ? 0xe4d6ff : 0xffe680).setDepth(9000);
        this.tweens.add({
          targets: sp,
          y: sp.y - 16,
          alpha: 0,
          duration: 550,
          onComplete: () => sp.destroy(),
        });
      }
      g.destroy();
    }
    this.webGateSprites = [];
  }

  private createSniffSpots(
    defs: Array<{ col: number; row: number; ingredient: IngredientType }>,
  ): void {
    this.sniffSpots = defs.map((s, idx) => {
      const x = s.col * TILE_SIZE + TILE_SIZE / 2;
      const y = s.row * TILE_SIZE + TILE_SIZE / 2;
      const mound = this.add.image(x, y, 'sniff-mound');
      mound.setDepth(-10);
      mound.setAlpha(0.32);
      return {
        id: idx,
        x,
        y,
        ingredient: s.ingredient,
        discovered: false,
        respawnTimer: 0,
        mound,
      };
    });
  }

  private createHeroAndDog(
    heroPos: { col: number; row: number },
    dogPos: { col: number; row: number },
  ): void {
    const hx = heroPos.col * TILE_SIZE + TILE_SIZE / 2;
    const hy = heroPos.row * TILE_SIZE + TILE_SIZE / 2;
    this.hero = this.physics.add.sprite(
      hx,
      hy,
      'hero',
      HERO_STAND[this.heroFacing],
    );
    this.hero.setCollideWorldBounds(true);

    const heroBody = this.hero.body as Phaser.Physics.Arcade.Body;
    heroBody.setSize(10, 8);
    heroBody.setOffset(19, 24);

    // Glowing aura ring shown while holding Space to charge the Bone Club
    this.chargeAura = this.add.circle(hx, hy + 5, 11, 0xffd24c, 0.25);
    this.chargeAura.setStrokeStyle(1.5, 0xfff5a8, 0.9);
    this.chargeAura.setVisible(false);

    const dx = dogPos.col * TILE_SIZE + TILE_SIZE / 2;
    const dy = dogPos.row * TILE_SIZE + TILE_SIZE / 2;
    this.dog = new DogCompanion(this, dx, dy);
  }

  private spawnEnemyAt(
    x: number,
    y: number,
    kind: EnemyKind,
    temporary: boolean,
    opts?: { ghost?: boolean; customAI?: boolean },
    scaling: WaveScaling = NO_SCALING,
    wave?: number,
  ): EnemyEntity {
    const stats = ENEMY_STATS[kind];

    const sprite = this.physics.add.sprite(x, y, enemyTexture(kind), 0);
    sprite.setCollideWorldBounds(true);
    sprite.anims.play(`${kind}-move`);

    const body = sprite.body as Phaser.Physics.Arcade.Body;
    const girth = stats.girth ?? 10;
    body.setSize(girth, 8);
    body.setOffset((sprite.width - girth) / 2, sprite.height / 2);
    if (stats.rooted) body.setImmovable(true);

    const hp = Math.round(stats.hp * scaling.hpMult);
    const entity: EnemyEntity = {
      sprite,
      kind,
      hp,
      maxHp: hp,
      damage: Math.round(stats.damage * scaling.damageMult),
      speed: stats.speed * scaling.speedMult,
      homeX: x,
      homeY: y,
      alive: true,
      wanderTimer: Phaser.Math.Between(500, 1800),
      wanderVx: 0,
      wanderVy: 0,
      knockbackTimer: 0,
      temporary,
      ghost: opts?.ghost ?? stats.ghost,
      customAI: opts?.customAI ?? stats.behavior === 'custom',
      wave,
    };

    if (temporary) {
      this.bindEnemyCollisions(entity);
      this.enemies.push(entity);
      this.zoneCtl?.onEnemySpawned?.(entity);
    }

    return entity;
  }

  /** Spawn-position check used by the wave director. */
  private isSpawnable(x: number, y: number): boolean {
    const b = this.physics.world.bounds;
    if (x < b.x + 12 || y < b.y + 12 || x > b.right - 12 || y > b.bottom - 12) return false;
    if (this.isSolidAt(x, y, 6)) return false;
    return this.zoneCtl?.isSpawnable?.(x, y) ?? true;
  }

  /** True if a wall / tree / water blocker overlaps this point. */
  private isSolidAt(x: number, y: number, half = 2): boolean {
    const bodies = this.physics.overlapRect(x - half, y - half, half * 2, half * 2, false, true);
    return bodies.some((body) => {
      const go = (body as Phaser.Physics.Arcade.StaticBody).gameObject;
      return !!go && this.solids.contains(go);
    });
  }

  private setupWaves(): void {
    const level = LEVEL_WAVES[this.zone];
    if (!level) return;
    this.waves = new WaveDirector(
      {
        scene: this,
        focus: () => (this.activeChar === 'hero' ? this.hero : this.dog.sprite),
        isSpawnable: (x, y) => this.isSpawnable(x, y),
        spawn: (x, y, kind, scaling, wave) => this.spawnEnemyAt(x, y, kind, true, undefined, scaling, wave),
        banner: (title, subtitle) => this.game.events.emit('hud-banner', { title, subtitle }),
        onWaveStart: (index) => this.onWaveStart(index),
        onAllCleared: () => this.onAllWavesCleared(),
        refreshHud: () => this.emitHudState(),
      },
      level,
    );
  }

  private onWaveStart(index: number): void {
    if (this.zone === 'boss_arena' && index >= 1 && !this.bossAwake) {
      // Distant rumble from deeper in the cavern to build dread before the boss room!
      retroAudio.bossSlam();
      this.cameras.main.shake(220, 0.004);
    }
  }

  private onAllWavesCleared(): void {
    if (this.zone === 'valley') {
      this.openRuinsPortal();
    } else if (this.zone === 'boss_arena' && !this.webGateOpen) {
      this.webGateOpen = true;
      this.clearWebGate();
      retroAudio.bossChestOpen();
      this.cameras.main.shake(300, 0.006);
      this.game.events.emit('hud-banner', {
        title: 'WEB BARRIER BROKEN!',
        subtitle: 'Enter Thraxx\'s Sanctum to the north',
      });
      this.emitMessage(
        'The web barrier tears open! Walk north through the archway into the Spider Sanctum.',
        5600,
      );
    }
    this.zoneCtl?.onWavesCleared?.();
    this.emitHudState();
  }

  /** Narrow API handed to the field 3/4 zone controllers. */
  private makeZoneHost(): ZoneHost {
    // eslint-disable-next-line @typescript-eslint/no-this-alias
    const self = this;
    return {
      scene: this,
      get hero() {
        return self.hero;
      },
      get dog() {
        return self.dog;
      },
      get solids() {
        return self.solids;
      },
      activeActor: () => (this.activeChar === 'hero' ? this.hero : this.dog.sprite),
      isHeroActive: () => this.activeChar === 'hero',
      spawnEnemy: (x, y, kind, opts) => this.spawnEnemyAt(x, y, kind, true, opts),
      getEnemies: () => this.enemies,
      damageEnemy: (enemy, amount, fromX, fromY) =>
        this.damageEnemy(enemy, amount, fromX, fromY, false, false),
      damageHero: (amount, fromX, fromY) => this.damageHero(amount, fromX, fromY),
      damageDog: (amount, fromX, fromY) => {
        if (this.dog.hp <= 0) return;
        if (this.dog.takeDamage(amount, fromX, fromY)) {
          this.spawnFloatingText(this.dog.sprite.x, this.dog.sprite.y - 10, `-${amount}`, '#ff9e80');
          this.emitHudState();
        }
      },
      floatText: (x, y, text, color) => this.spawnFloatingText(x, y, text, color),
      message: (text, ms) => this.emitMessage(text, ms),
      refreshHud: () => this.emitHudState(),
      openPortal: (x, y, target, text) => this.openPortalAt(x, y, target, text),
      winGame: (text) => this.winGame(text),
      wavesCleared: () => this.waves?.isDone ?? true,
      say: (speaker, text) => this.game.events.emit('hud-message', { text, durationMs: 0, speaker }),
      hideDialogue: () => this.game.events.emit('hud-message-hide'),
      banner: (title, subtitle) => this.game.events.emit('hud-banner', { title, subtitle }),
      goTo: (zone, opts) => this.travel(zone, opts),
      heal: (amount) => {
        this.heroHp = Math.min(this.heroMaxHp, this.heroHp + amount);
        this.dog.heal(amount);
        this.emitHudState();
      },
      setActive: (who) => {
        this.cancelCharge();
        if (this.activeChar !== who) this.switchTo(who);
      },
      healParty: () => {
        this.heroHp = this.heroMaxHp;
        this.dog.hp = this.dog.maxHp;
        this.emitHudState();
      },
      storyAdvanced: () => this.saveGame(),
      addIngredients: (delta) => {
        for (const [k, v] of Object.entries(delta) as Array<[IngredientType, number]>) {
          this.inventory[k] += v;
        }
        this.emitHudState();
      },
    };
  }

  private spawnSpiderBoss(): void {
    const bx = ARENA_BOSS_POS.col * TILE_SIZE;
    const by = ARENA_BOSS_POS.row * TILE_SIZE;
    this.boss = new SpiderBoss(this, bx, by, this.solids);
  }

  private setupCollisions(): void {
    this.physics.add.collider(this.hero, this.solids);
    this.physics.add.collider(this.dog.sprite, this.solids);

    for (const enemy of this.enemies) {
      this.bindEnemyCollisions(enemy);
    }
  }

  private bindEnemyCollisions(enemy: EnemyEntity): void {
    if (!enemy.ghost) {
      this.physics.add.collider(enemy.sprite, this.solids);
    }

    this.physics.add.overlap(this.hero, enemy.sprite, () => {
      if (!enemy.alive || this.gameOver || this.victory) return;
      this.damageHero(enemy.damage, enemy.sprite.x, enemy.sprite.y);
    });

    this.physics.add.overlap(this.dog.sprite, enemy.sprite, () => {
      if (!enemy.alive || this.gameOver || this.victory) return;
      if (this.dog.hp <= 0) return;
      const dmg = Math.max(4, Math.floor(enemy.damage * 0.7));
      const hurt = this.dog.takeDamage(dmg, enemy.sprite.x, enemy.sprite.y);
      if (hurt) {
        this.spawnFloatingText(
          this.dog.sprite.x,
          this.dog.sprite.y - 10,
          `-${dmg}`,
          '#ff9e80',
        );
        if (this.dog.hp <= 0) {
          this.emitMessage(
            'Goudvis is exhausted! Cast Heal [Q] to get her right back on her paws.',
            3600,
          );
        }
        this.emitHudState();
      }
    });
  }

  private setupCamera(worldW: number, worldH: number): void {
    const cam = this.cameras.main;
    const zoom = this.zoneCtl?.cameraZoom ?? WORLD_ZOOM;
    const margin = this.zoneCtl?.cameraMargin ?? { x: 0, y: 0 };
    // Rooms smaller than the view (320x200 at the usual zoom) are centred in a dark void
    const w = Math.max(worldW + margin.x * 2, GAME_WIDTH / zoom);
    const h = Math.max(worldH + margin.y, GAME_HEIGHT / zoom);
    const bx = Math.min(-margin.x, -Math.floor((w - worldW) / 2));
    const by = margin.y ? -margin.y : -Math.floor((h - worldH) / 2);
    cam.setBounds(bx, by, w, h);
    if (this.zoneCtl?.cameraBackground) cam.setBackgroundColor(this.zoneCtl.cameraBackground);
    // Integer zoom on the 1280x800 canvas -> 320x200 world viewport, razor-sharp 4x4 pixel blocks
    cam.setZoom(zoom);
    cam.setRoundPixels(true);
    cam.startFollow(this.hero, true, 0.14, 0.14, 0, this.cameraLift);
  }

  private setupControls(): void {
    const kb = this.input.keyboard;
    if (!kb) return;

    this.cursors = kb.createCursorKeys();
    this.keys = {
      w: kb.addKey(Phaser.Input.Keyboard.KeyCodes.W),
      a: kb.addKey(Phaser.Input.Keyboard.KeyCodes.A),
      s: kb.addKey(Phaser.Input.Keyboard.KeyCodes.S),
      d: kb.addKey(Phaser.Input.Keyboard.KeyCodes.D),
      space: kb.addKey(Phaser.Input.Keyboard.KeyCodes.SPACE),
      e: kb.addKey(Phaser.Input.Keyboard.KeyCodes.E),
      tab: kb.addKey(Phaser.Input.Keyboard.KeyCodes.TAB),
      r: kb.addKey(Phaser.Input.Keyboard.KeyCodes.R),
    };

    // An event rather than JustDown: holding Q must not reopen the ring via key repeat
    kb.on('keydown-Q', (ev: KeyboardEvent) => {
      if (!ev.repeat) this.ringRequested = true;
    });

    kb.addCapture([
      Phaser.Input.Keyboard.KeyCodes.TAB,
      Phaser.Input.Keyboard.KeyCodes.SPACE,
      Phaser.Input.Keyboard.KeyCodes.UP,
      Phaser.Input.Keyboard.KeyCodes.DOWN,
      Phaser.Input.Keyboard.KeyCodes.LEFT,
      Phaser.Input.Keyboard.KeyCodes.RIGHT,
    ]);
  }

  public update(_time: number, delta: number): void {
    const dt = Math.min(delta, 50);
    const ringRequested = this.ringRequested;
    this.ringRequested = false;

    if (this.transitioning) return;

    if (this.gameOver || this.victory) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.r)) {
        this.handleRestartKey();
      }
      return;
    }

    // Core timers
    if (this.heroInvulnTimer > 0) {
      this.heroInvulnTimer = Math.max(0, this.heroInvulnTimer - dt);
      this.hero.setAlpha(this.heroInvulnTimer > 0 ? 0.65 : 1);
    }
    this.heroSwingMs = Math.max(0, this.heroSwingMs - dt);
    if (this.attackLockTimer > 0) {
      this.attackLockTimer = Math.max(0, this.attackLockTimer - dt);
    }
    if (this.stamina < 100 && !this.isCharging) {
      this.stamina = Math.min(100, this.stamina + dt * 0.09);
    }

    // In conversation: stand still, [E] / [Space] advance the dialogue
    if (this.zoneCtl?.isInputLocked?.()) {
      this.cancelCharge();
      this.hero.setVelocity(0, 0);
      this.updateHeroAnim(0, 0);
      this.dog.wait(dt);
      if (Phaser.Input.Keyboard.JustDown(this.keys.e) || Phaser.Input.Keyboard.JustDown(this.keys.space)) {
        this.zoneCtl.advanceDialogue?.();
      }
      this.zoneCtl.update(dt);
      this.hero.setDepth(this.hero.y);
      return;
    }

    if (ringRequested) {
      this.openMagicRing();
      return;
    }

    // Character switch
    if (Phaser.Input.Keyboard.JustDown(this.keys.tab) && this.zoneCtl?.canSwitch?.() !== false) {
      this.cancelCharge();
      this.toggleActiveCharacter();
    }

    // Weapon Attack & Hold-to-Charge!
    this.updateAttackAndChargeInput(dt);

    // Other actions
    if (Phaser.Input.Keyboard.JustDown(this.keys.e)) {
      this.performInteractOrSniff();
    }

    // Entities
    this.updateCharacters(dt);
    this.updateEnemies(dt);
    this.updateSniffSpots(dt);
    this.updateBoss(dt);
    this.zoneCtl?.update(dt);
    this.waves?.update(dt);
    this.updateProjectiles(dt);
    if (this.heroSlowTimer > 0) {
      this.heroSlowTimer = Math.max(0, this.heroSlowTimer - dt);
      if (this.heroSlowTimer === 0) this.hero.clearTint();
    }
    this.bossSleepTextCd = Math.max(0, this.bossSleepTextCd - dt);
    this.unarmedHintCd = Math.max(0, this.unarmedHintCd - dt);
    this.checkBossSanctumTrigger();
    this.checkPortalEntry();

    // Depth sort hero & overlays
    this.hero.setDepth(this.hero.y);
    fadeTrees(this, [this.hero, this.dog.sprite, ...this.enemies.filter((e) => e.alive).map((e) => e.sprite)], dt);
    this.chargeAura.setPosition(this.hero.x, this.hero.y + 5);
    this.chargeAura.setDepth(this.hero.y - 1);

    this.hudSyncAccum += dt;
    if (this.hudSyncAccum >= 70) {
      this.hudSyncAccum = 0;
      this.emitHudState();
    }
  }

  private hasWeapon(): boolean {
    return progress.has('got_club');
  }

  private updateAttackAndChargeInput(dt: number): void {
    // Dog attacks immediately on Space press
    if (this.activeChar === 'dog') {
      if (Phaser.Input.Keyboard.JustDown(this.keys.space)) {
        this.performStandardAttack();
      }
      return;
    }

    // Hero cannot swing or charge until Blacksmith Joris gives the Bone Club!
    if (!this.hasWeapon()) {
      if (Phaser.Input.Keyboard.JustDown(this.keys.space) && this.unarmedHintCd <= 0) {
        this.unarmedHintCd = 1400;
        retroAudio.armorClink();
        this.spawnFloatingText(this.hero.x, this.hero.y - 26, 'No weapon yet!', '#cbd5e1');
      }
      return;
    }

    // Hero: press Space -> begin holding to charge; quick tap -> normal swing; hold -> Lv.1..Lv.3 Charge!
    if (Phaser.Input.Keyboard.JustDown(this.keys.space) && this.attackLockTimer <= 0) {
      this.isCharging = true;
      this.chargeHoldMs = 0;
      this.chargeLevel = 0;
      this.chargeParticleTimer = 0;
    }

    if (this.isCharging && this.keys.space.isDown) {
      this.chargeHoldMs += dt;
      const maxHold = this.weaponLevel * CHARGE_TIME_PER_TIER_MS;
      const clampedHold = Math.min(this.chargeHoldMs, maxHold);

      // Show charging visuals after a short 160ms grace window so taps feel snappy
      if (clampedHold >= 160) {
        const newTier = Math.min(
          this.weaponLevel,
          Math.floor(clampedHold / CHARGE_TIME_PER_TIER_MS),
        );

        if (newTier > this.chargeLevel) {
          this.chargeLevel = newTier;
          retroAudio.chargeReady(newTier);
          const labels = ['', 'POWER LV.1!', 'WHIRLWIND LV.2!', 'QUAKE LV.3!'];
          const colors = ['', '#ffe26a', '#6ef3ff', '#ff7b47'];
          this.spawnFloatingText(
            this.hero.x,
            this.hero.y - 28,
            labels[newTier],
            colors[newTier],
          );
        }

        // Visual aura color escalates with charge tier
        const auraColors = [0xaed9ff, 0xffd24c, 0x5cecff, 0xff643b];
        const col = auraColors[this.chargeLevel];
        this.chargeAura.setVisible(true);
        this.chargeAura.setFillStyle(col, 0.28);
        this.chargeAura.setStrokeStyle(1.5, col, 0.95);
        const pulse = 1 + Math.sin(this.chargeHoldMs * 0.025) * 0.16;
        this.chargeAura.setScale(pulse + this.chargeLevel * 0.14);

        // Swirling charge sparks
        this.chargeParticleTimer += dt;
        if (this.chargeParticleTimer >= Math.max(90, 200 - this.chargeLevel * 35)) {
          this.chargeParticleTimer = 0;
          const sp = this.add.image(
            this.hero.x + Phaser.Math.Between(-12, 12),
            this.hero.y + Phaser.Math.Between(-6, 8),
            'fx-sparkle',
          );
          sp.setTint(col);
          sp.setScale(0.75);
          sp.setDepth(this.hero.y + 15);
          this.tweens.add({
            targets: sp,
            x: this.hero.x,
            y: this.hero.y - 10,
            alpha: 0,
            duration: 260,
            onComplete: () => sp.destroy(),
          });
        }
      }
    }

    if (this.isCharging && !this.keys.space.isDown) {
      const releaseTier = this.chargeLevel;
      this.cancelCharge();
      if (releaseTier >= 1) {
        this.performChargedAttack(releaseTier);
      } else {
        this.performStandardAttack();
      }
    }
  }

  private cancelCharge(): void {
    this.isCharging = false;
    this.chargeHoldMs = 0;
    this.chargeLevel = 0;
    this.chargeAura.setVisible(false);
  }

  private getInputVector(): { x: number; y: number } {
    let x = 0;
    let y = 0;
    if (this.cursors.left.isDown || this.keys.a.isDown) x -= 1;
    if (this.cursors.right.isDown || this.keys.d.isDown) x += 1;
    if (this.cursors.up.isDown || this.keys.w.isDown) y -= 1;
    if (this.cursors.down.isDown || this.keys.s.isDown) y += 1;
    if (x !== 0 && y !== 0) {
      const inv = 1 / Math.SQRT2;
      x *= inv;
      y *= inv;
    }
    return { x, y };
  }

  private updateCharacters(dt: number): void {
    const input = this.getInputVector();
    const boss = this.bossTarget();
    const bossHeart = boss && !boss.defeated ? { x: boss.heartX, y: boss.heartY, open: boss.chestOpen } : null;

    if (this.activeChar === 'hero') {
      const slow = this.heroSlowTimer > 0 ? 0.55 : 1;
      const speed =
        (this.attackLockTimer > 0 ? 32 : this.isCharging && this.chargeHoldMs > 160 ? 48 : 88) * slow;
      let vx = input.x * speed;
      let vy = input.y * speed;
      if (this.zoneCtl?.adjustHeroVelocity) {
        ({ vx, vy } = this.zoneCtl.adjustHeroVelocity(vx, vy, dt, true));
      }
      this.hero.setVelocity(vx, vy);
      this.updateHeroAnim(input.x !== 0 || input.y !== 0 ? vx : 0, input.x !== 0 || input.y !== 0 ? vy : 0);

      this.dog.updateAI(
        dt,
        this.hero,
        this.enemies,
        (spot) => this.collectSniffSpot(spot),
        (enemy, dmg) =>
          this.damageEnemy(
            enemy as EnemyEntity,
            dmg,
            this.dog.sprite.x,
            this.dog.sprite.y,
            false,
            false,
          ),
        bossHeart,
        (dmg) => this.tryHitBoss(this.dog.sprite.x, this.dog.sprite.y - 12, 22, dmg, 1, false),
      );
    } else {
      const speed = 102;
      this.dog.updateManual(input.x * speed, input.y * speed, dt);
      // Cat's feet sit 3px higher than the hero's: shift so the footprints line up
      this.heroTrail.record(this.dog.sprite.x, this.dog.sprite.y - 3);
      if (this.zoneCtl?.heroFrozen) {
        this.heroTrail.clear();
        this.hero.setVelocity(0, 0);
        this.updateHeroAnim(0, 0);
        return;
      }
      this.detectHeroFollowStuck(dt);

      const dist = Phaser.Math.Distance.Between(
        this.hero.x,
        this.hero.y,
        this.dog.sprite.x,
        this.dog.sprite.y,
      );
      if (dist > 28) {
        // Follow Goudvis' footsteps rather than a straight line through walls
        const waypoint = this.heroTrail.next(this.hero.x, this.hero.y) ?? this.dog.sprite;
        const angle = Phaser.Math.Angle.Between(
          this.hero.x,
          this.hero.y,
          waypoint.x,
          waypoint.y,
        );
        const followSpeed = dist > 80 ? 96 : 74;
        let vx = Math.cos(angle) * followSpeed;
        let vy = Math.sin(angle) * followSpeed;
        if (this.zoneCtl?.adjustHeroVelocity) {
          ({ vx, vy } = this.zoneCtl.adjustHeroVelocity(vx, vy, dt, false));
        }
        this.hero.setVelocity(vx, vy);
        this.updateHeroAnim(vx, vy);
      } else {
        this.hero.setVelocity(0, 0);
        this.updateHeroAnim(0, 0);
      }
    }
  }

  /** While the cat is controlled: if the following hero is wedged, hop it along the trail. */
  private detectHeroFollowStuck(dt: number): void {
    this.heroFollowSampleMs += dt;
    if (this.heroFollowSampleMs < 300) return;
    this.heroFollowSampleMs = 0;

    const moved = Phaser.Math.Distance.Between(
      this.hero.x,
      this.hero.y,
      this.heroFollowSample.x,
      this.heroFollowSample.y,
    );
    this.heroFollowSample = { x: this.hero.x, y: this.hero.y };
    const wantsToMove =
      Phaser.Math.Distance.Between(this.hero.x, this.hero.y, this.dog.sprite.x, this.dog.sprite.y) > 40;

    this.heroFollowStrikes = wantsToMove && moved < 5 ? this.heroFollowStrikes + 1 : 0;
    if (this.heroFollowStrikes < 3) return;
    this.heroFollowStrikes = 0;

    const spot = this.heroTrail.behindLeader(3);
    if (!spot) return;
    this.hero.setPosition(spot.x, spot.y);
    this.hero.setVelocity(0, 0);
    this.heroFollowSample = { x: spot.x, y: spot.y };
    this.spawnFloatingText(this.hero.x, this.hero.y - 24, '...', '#d8e2eb');
  }

  private swingClub(): void {
    this.heroSwingMs = 280;
    this.hero.anims.play(`hero-swing-${this.heroFacing}`);
  }

  private updateHeroAnim(vx: number, vy: number): void {
    if (this.heroSwingMs > 0) return;
    const charging = this.isCharging && this.chargeHoldMs >= 160;
    if (Math.abs(vx) < 2 && Math.abs(vy) < 2) {
      this.hero.anims.stop();
      this.hero.setFrame((charging ? HERO_WINDUP : HERO_STAND)[this.heroFacing]);
      return;
    }

    if (Math.abs(vx) > Math.abs(vy)) {
      this.heroFacing = vx < 0 ? 'left' : 'right';
    } else {
      this.heroFacing = vy < 0 ? 'up' : 'down';
    }
    this.hero.anims.play(`hero-${charging ? 'carry' : 'walk'}-${this.heroFacing}`, true);
  }

  private toggleActiveCharacter(): void {
    if (this.activeChar === 'hero' && this.dog.hp <= 0) {
      this.emitMessage('Goudvis needs to recover before you can switch to her.', 2400);
      return;
    }

    this.switchTo(this.activeChar === 'hero' ? 'dog' : 'hero');
  }

  private switchTo(who: ActiveCharacter): void {
    retroAudio.switchChar();
    this.activeChar = who;
    this.dog.setControlled(this.activeChar === 'dog');
    this.heroTrail.clear();

    const target = this.activeChar === 'hero' ? this.hero : this.dog.sprite;
    this.cameras.main.startFollow(target, true, 0.14, 0.14, 0, this.cameraLift);
    this.spawnFloatingText(
      target.x,
      target.y - 16,
      this.activeChar === 'hero' ? 'HERO' : 'GOUDVIS',
      '#ffe27a',
    );
    this.emitHudState();
  }

  private getDirectionOffset(facing: Direction): { x: number; y: number; rot: number } {
    const map: Record<Direction, { x: number; y: number; rot: number }> = {
      down: { x: 0, y: 16, rot: Math.PI * 0.75 },
      up: { x: 0, y: -16, rot: -Math.PI * 0.25 },
      left: { x: -16, y: 0, rot: -Math.PI * 0.75 },
      right: { x: 16, y: 0, rot: Math.PI * 0.25 },
    };
    return map[facing];
  }

  private performStandardAttack(): void {
    if (this.attackLockTimer > 0) return;

    const actor = this.activeChar === 'hero' ? this.hero : this.dog.sprite;
    const facing = this.activeChar === 'hero' ? this.heroFacing : this.dog.facing;

    const fullPower = this.stamina >= 85;
    const baseDmg =
      this.activeChar === 'hero'
        ? 12 + (this.level - 1) * 3 + (this.weaponLevel - 1) * 3
        : 10 + (this.level - 1) * 2;
    const damage = fullPower
      ? baseDmg
      : Math.max(3, Math.round(baseDmg * Math.max(0.25, this.stamina / 100)));

    this.stamina = Math.max(0, this.stamina - (fullPower ? 100 : 45));
    this.attackLockTimer = 200;

    if (this.activeChar === 'dog') {
      retroAudio.bark();
      this.dog.pounce();
    } else {
      retroAudio.swing(fullPower);
      this.swingClub();
    }

    const offset = this.getDirectionOffset(facing);
    const hitX = actor.x + offset.x;
    const hitY = actor.y + offset.y;

    this.flashSlash(hitX, hitY, offset.rot, fullPower ? 1.15 : 0.85, fullPower ? 0xffe680 : 0xffffff);

    const hitRadius = fullPower ? 24 : 18;
    const fromHeroWeapon = this.activeChar === 'hero';
    this.applyWeaponHitArea(hitX, hitY, hitRadius, damage, fullPower ? 1 : 0, fromHeroWeapon);
    this.emitHudState();
  }

  private performChargedAttack(tier: number): void {
    this.stamina = 0;
    this.attackLockTimer = tier >= 3 ? 340 : 270;
    retroAudio.chargeRelease(tier);
    this.swingClub();

    const baseDmg = 12 + (this.level - 1) * 3 + (this.weaponLevel - 1) * 3;
    const mult = tier === 1 ? 1.85 : tier === 2 ? 2.6 : 3.6;
    const damage = Math.round(baseDmg * mult);

    const offset = this.getDirectionOffset(this.heroFacing);

    if (tier === 1) {
      // Lv.1 Krachtslag: Heavy directional Bone Club smash
      const hitX = this.hero.x + offset.x * 1.15;
      const hitY = this.hero.y + offset.y * 1.15;
      this.flashSlash(hitX, hitY, offset.rot, 1.5, 0xffd84d);
      this.cameras.main.shake(90, 0.004);
      this.applyWeaponHitArea(hitX, hitY, 30, damage, 1, true, true);
    } else if (tier === 2) {
      // Lv.2 Wervelslag: 360° Spinning Shockwave around the hero!
      const wave = this.add.image(this.hero.x, this.hero.y, 'fx-shockwave');
      wave.setTint(0x6cf3ff);
      wave.setScale(0.45);
      wave.setDepth(this.hero.y + 30);
      this.tweens.add({
        targets: wave,
        scale: 1.75,
        angle: 180,
        alpha: 0,
        duration: 320,
        ease: 'Quad.easeOut',
        onComplete: () => wave.destroy(),
      });
      this.cameras.main.shake(130, 0.006);
      this.applyWeaponHitArea(this.hero.x, this.hero.y, 46, damage, 2, true, true);
    } else {
      // Lv.3 Oerknal-Sprong: Massive fiery shockwave + forward mega slam!
      const hitX = this.hero.x + offset.x * 1.1;
      const hitY = this.hero.y + offset.y * 1.1;
      for (let r = 0; r < 2; r++) {
        const wave = this.add.image(hitX, hitY, 'fx-shockwave');
        wave.setTint(r === 0 ? 0xff5933 : 0xffe869);
        wave.setScale(0.4 + r * 0.25);
        wave.setDepth(this.hero.y + 32);
        this.tweens.add({
          targets: wave,
          scale: 2.25 - r * 0.35,
          angle: r === 0 ? 220 : -180,
          alpha: 0,
          duration: 380,
          ease: 'Cubic.easeOut',
          onComplete: () => wave.destroy(),
        });
      }
      this.cameras.main.shake(180, 0.009);
      this.applyWeaponHitArea(hitX, hitY, 58, damage, 3, true, true);
    }

    this.emitHudState();
  }

  private flashSlash(
    x: number,
    y: number,
    rot: number,
    scale: number,
    tint: number,
  ): void {
    const slash = this.add.image(x, y, 'fx-slash');
    slash.setRotation(rot);
    slash.setDepth(this.hero.y + 30);
    slash.setScale(scale);
    slash.setTint(tint);
    this.tweens.add({
      targets: slash,
      angle: slash.angle + 70,
      alpha: 0,
      duration: 190,
      onComplete: () => slash.destroy(),
    });
  }

  private applyWeaponHitArea(
    hitX: number,
    hitY: number,
    radius: number,
    damage: number,
    chargeTier: number,
    fromHeroWeapon: boolean,
    chargedRelease = false,
  ): void {
    let hitAny = false;

    // Zones only see a charge tier for genuine hold-to-charge releases,
    // not for full-stamina standard swings (which reuse tier 1 for knockback).
    this.zoneCtl?.onAreaHit?.(
      hitX,
      hitY,
      radius,
      chargedRelease ? chargeTier : 0,
      fromHeroWeapon ? 'weapon' : 'dog',
    );

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;
      const d = Phaser.Math.Distance.Between(
        hitX,
        hitY,
        enemy.sprite.x,
        enemy.sprite.y,
      );
      if (d <= radius) {
        hitAny = true;
        this.damageEnemy(
          enemy,
          damage,
          this.hero.x,
          this.hero.y,
          chargeTier >= 1,
          fromHeroWeapon,
        );
      }
    }

    // Check Giant Spider Boss hit in Field 2!
    if (this.bossTarget()) {
      const res = this.tryHitBoss(
        hitX,
        hitY,
        radius,
        damage,
        chargeTier,
        fromHeroWeapon,
      );
      if (res) hitAny = true;
    }

    if (hitAny && fromHeroWeapon) {
      this.grantWeaponXp(chargeTier >= 1 ? 5 : 3);
    }
  }

  /** Thraxx, or the boss of the current zone. */
  private bossTarget(): BossTarget | null {
    return this.boss ?? this.zoneCtl?.boss ?? null;
  }

  private tryHitBoss(
    hitX: number,
    hitY: number,
    radius: number,
    damage: number,
    chargeTier: number,
    fromHeroWeapon: boolean,
  ): boolean {
    const boss = this.bossTarget();
    if (!boss || boss.defeated) return false;
    if (boss === this.boss && !this.bossAwake) {
      if (this.bossSleepTextCd <= 0) {
        this.bossSleepTextCd = 1200;
        this.spawnFloatingText(boss.heartX, boss.heartY + 18, 'DORMANT...', '#cbd5e1');
      }
      return false;
    }

    const result = boss.tryHit(hitX, hitY, radius, damage, chargeTier);
    if (!result.hit) return false;

    if (result.blocked) {
      this.spawnFloatingText(
        boss.heartX,
        boss.heartY + 18,
        'ARMORED!',
        '#cbd5e1',
      );
      return false;
    }

    this.spawnFloatingText(
      boss.heartX + Phaser.Math.Between(-16, 16),
      boss.heartY + 12,
      result.critical ? `CRIT ${result.damageDealt}!` : `${result.damageDealt}`,
      result.critical ? '#ff6996' : '#ffe36e',
    );

    if (fromHeroWeapon && result.critical) {
      this.grantWeaponXp(4);
    }

    if (result.defeated && boss === this.boss) {
      this.handleBossVictory();
    }

    this.emitHudState();
    return true;
  }

  private grantWeaponXp(amount: number): void {
    if (this.weaponLevel >= WEAPON_MAX_LEVEL) return;

    this.weaponXp += amount;
    while (
      this.weaponXp >= this.weaponXpToNext &&
      this.weaponLevel < WEAPON_MAX_LEVEL
    ) {
      this.weaponXp -= this.weaponXpToNext;
      this.weaponLevel += 1;
      this.weaponXpToNext = this.weaponLevel === 2 ? WEAPON_XP_LV3 : 999;

      retroAudio.weaponLevelUp();
      this.spawnFloatingText(
        this.hero.x,
        this.hero.y - 36,
        `${this.weaponName.toUpperCase()} LV.${this.weaponLevel}!`,
        '#6cf3ff',
      );

      if (this.weaponLevel === 2) {
        this.emitMessage(
          'Bone Club Level 2! Hold [Space] longer to unleash the 360° Whirlwind Spin (even cracks boss armor)!',
          5200,
        );
      } else if (this.weaponLevel === 3) {
        this.emitMessage(
          'Bone Club MAX Level 3! Hold [Space] to full charge for the devastating Quake Slam!',
          5200,
        );
      }
    }
    this.emitHudState();
  }

  private performInteractOrSniff(): void {
    const actor = this.activeChar === 'hero' ? this.hero : this.dog.sprite;

    // Villages: talk to people, read books & signs
    if (this.zoneCtl?.interact?.(actor)) return;

    for (const s of this.signs) {
      const dist = Phaser.Math.Distance.Between(actor.x, actor.y, s.x, s.y);
      if (dist <= 30) {
        retroAudio.switchChar();
        this.emitMessage(s.def.text, 6200);
        return;
      }
    }

    if (this.activeChar === 'dog') {
      let nearest: SniffSpot | null = null;
      let bestDist = 42;
      for (const spot of this.sniffSpots) {
        if (spot.discovered) continue;
        const d = Phaser.Math.Distance.Between(actor.x, actor.y, spot.x, spot.y);
        if (d < bestDist) {
          bestDist = d;
          nearest = spot;
        }
      }
      if (nearest) {
        this.collectSniffSpot(nearest);
      } else {
        retroAudio.sniff();
        this.spawnFloatingText(actor.x, actor.y - 12, 'Sniff...', '#c7f2ff');
      }
      return;
    }

    if (this.dog.hp <= 0) {
      this.emitMessage('Goudvis is too tired to sniff. Cast Heal [Q]!', 2600);
      return;
    }

    const found = this.dog.commandSniff(
      this.sniffSpots,
      this.hero.x,
      this.hero.y,
      () => {
        this.spawnFloatingText(
          this.dog.sprite.x,
          this.dog.sprite.y - 14,
          'Nothing nearby',
          '#d8e2eb',
        );
      },
    );
    if (found) {
      this.spawnFloatingText(
        this.dog.sprite.x,
        this.dog.sprite.y - 14,
        'Meow! Found it!',
        '#ffe484',
      );
    }
    this.emitHudState();
  }

  private collectSniffSpot(spot: SniffSpot): void {
    if (spot.discovered) return;
    spot.discovered = true;
    spot.respawnTimer = this.zone === 'boss_arena' ? 20000 : 28000;
    spot.mound.setVisible(false);

    this.inventory[spot.ingredient] += 1;
    retroAudio.digFound();

    const meta = INGREDIENT_META[spot.ingredient];
    const icon = this.add.image(spot.x, spot.y, `item-${spot.ingredient}`);
    icon.setDepth(spot.y + 40);
    this.tweens.add({
      targets: icon,
      y: spot.y - 20,
      alpha: 0,
      duration: 750,
      ease: 'Cubic.easeOut',
      onComplete: () => icon.destroy(),
    });

    this.spawnFloatingText(spot.x, spot.y - 10, `+1 ${meta.label}`, meta.color);
    this.emitHudState();
  }

  /** Freeze the world and let the HUD show the ring around the active character. */
  private openMagicRing(): void {
    this.cancelCharge();
    const actor = this.activeChar === 'hero' ? this.hero : this.dog.sprite;
    const view = this.cameras.main.worldView;
    const toUi = this.cameras.main.zoom / UI_ZOOM;
    this.game.events.emit('ring-open', {
      x: (actor.x - view.x) * toUi,
      y: (actor.y - view.y) * toUi,
      inventory: { ...this.inventory },
    } satisfies RingOpenPayload);
    this.scene.pause();
  }

  private castSpell(id: SpellId): void {
    const spell = SPELLS.find((s) => s.id === id);
    if (!spell || !canAfford(this.inventory, spell)) return;
    payCost(this.inventory, spell);
    if (id === 'fireball') this.castFireball();
    else this.castHeal();
  }

  private castFireball(): void {
    retroAudio.castFire();

    const origin = this.activeChar === 'hero' ? this.hero : this.dog.sprite;

    // Target boss heart directly if in Field 2 and no closer spiderling!
    let targetX: number;
    let targetY: number;

    let targetEnemy: EnemyEntity | null = null;
    let bestDist = 180;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const d = Phaser.Math.Distance.Between(origin.x, origin.y, e.sprite.x, e.sprite.y);
      if (d < bestDist) {
        bestDist = d;
        targetEnemy = e;
      }
    }

    const zoneTarget = this.zoneCtl?.fireballTarget?.(origin.x, origin.y) ?? null;

    if (zoneTarget) {
      targetX = zoneTarget.x;
      targetY = zoneTarget.y;
    } else if (this.boss && !this.boss.defeated && (!targetEnemy || this.boss.chestOpen)) {
      targetX = this.boss.heartX;
      targetY = this.boss.heartY + 14;
    } else if (targetEnemy) {
      targetX = targetEnemy.sprite.x;
      targetY = targetEnemy.sprite.y;
    } else {
      const f = this.activeChar === 'hero' ? this.heroFacing : this.dog.facing;
      const angle =
        f === 'right' ? 0 : f === 'down' ? Math.PI / 2 : f === 'left' ? Math.PI : -Math.PI / 2;
      targetX = origin.x + Math.cos(angle) * 120;
      targetY = origin.y + Math.sin(angle) * 120;
    }

    const fireball = this.add.image(origin.x, origin.y - 4, 'fx-fireball');
    fireball.setDepth(origin.y + 40);

    this.tweens.add({
      targets: fireball,
      x: targetX,
      y: targetY,
      duration: 280,
      onComplete: () => {
        for (let i = 0; i < 8; i++) {
          const sp = this.add.image(targetX, targetY, 'fx-sparkle');
          sp.setTint(i % 2 === 0 ? 0xff7b29 : 0xffe46b);
          sp.setDepth(targetY + 45);
          const a = (Math.PI * 2 * i) / 8;
          this.tweens.add({
            targets: sp,
            x: targetX + Math.cos(a) * 24,
            y: targetY + Math.sin(a) * 24,
            alpha: 0,
            scale: 0.3,
            duration: 320,
            onComplete: () => sp.destroy(),
          });
        }

        const blastDmg = 30 + (this.level - 1) * 5;
        this.zoneCtl?.onAreaHit?.(targetX, targetY, 36, 2, 'fire');
        for (const e of this.enemies) {
          if (!e.alive) continue;
          const d = Phaser.Math.Distance.Between(targetX, targetY, e.sprite.x, e.sprite.y);
          if (d <= 36) {
            this.damageEnemy(e, blastDmg, targetX, targetY, true, false);
          }
        }
        if (this.bossTarget()) {
          this.tryHitBoss(targetX, targetY, 34, blastDmg, 2, false);
        }
        fireball.destroy();
      },
    });

    this.emitHudState();
  }

  private castHeal(): void {
    retroAudio.castHeal();

    const heroHeal = 50;
    const dogHeal = 40;
    this.heroHp = Math.min(this.heroMaxHp, this.heroHp + heroHeal);
    this.dog.heal(dogHeal);

    for (const target of [this.hero, this.dog.sprite]) {
      for (let i = 0; i < 6; i++) {
        const sp = this.add.image(
          target.x + Phaser.Math.Between(-9, 9),
          target.y + Phaser.Math.Between(-6, 6),
          'fx-sparkle',
        );
        sp.setTint(0x7cf584);
        sp.setDepth(target.y + 40);
        this.tweens.add({
          targets: sp,
          y: sp.y - 18,
          alpha: 0,
          duration: 550,
          onComplete: () => sp.destroy(),
        });
      }
    }

    this.spawnFloatingText(this.hero.x, this.hero.y - 26, `+${heroHeal} HP`, '#7cf584');
    this.spawnFloatingText(this.dog.sprite.x, this.dog.sprite.y - 14, `+${dogHeal} HP`, '#7cf584');
    this.emitHudState();
  }

  private damageEnemy(
    enemy: EnemyEntity,
    amount: number,
    fromX: number,
    fromY: number,
    heavy: boolean,
    fromHeroWeapon: boolean,
  ): void {
    if (!enemy.alive) return;
    if (this.zoneCtl?.canDamageEnemy && !this.zoneCtl.canDamageEnemy(enemy)) return;

    enemy.hp -= amount;
    const spec = ENEMY_STATS[enemy.kind];
    // Rooted enemies never budge; heavy ones barely flinch
    const kbScale = spec.rooted ? 0 : spec.heavy ? 0.25 : 1;
    enemy.knockbackTimer = (heavy ? 220 : 140) * (spec.rooted ? 0 : spec.heavy ? 0.4 : 1);
    retroAudio.hit();

    const angle = Phaser.Math.Angle.Between(
      fromX,
      fromY,
      enemy.sprite.x,
      enemy.sprite.y,
    );
    const force = (heavy ? 140 : 85) * kbScale;
    enemy.sprite.setVelocity(Math.cos(angle) * force, Math.sin(angle) * force);
    enemy.sprite.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.time.delayedCall(70, () => {
      if (enemy.alive) enemy.sprite.clearTint();
    });

    if (heavy) {
      this.cameras.main.shake(90, 0.004);
    }

    this.spawnFloatingText(
      enemy.sprite.x,
      enemy.sprite.y - spec.tall,
      `${amount}`,
      heavy ? '#ffe36e' : '#ffffff',
    );

    if (enemy.hp <= 0) {
      this.defeatEnemy(enemy, fromHeroWeapon);
    }
  }

  private defeatEnemy(enemy: EnemyEntity, fromHeroWeapon: boolean): void {
    enemy.alive = false;
    enemy.sprite.setVisible(false);
    enemy.sprite.setVelocity(0, 0);
    const body = enemy.sprite.body as Phaser.Physics.Arcade.Body;
    body.enable = false;

    retroAudio.enemyDefeat();
    collapseEnemy(this, enemy);

    for (let i = 0; i < 6; i++) {
      const sp = this.add.image(enemy.sprite.x, enemy.sprite.y, 'fx-sparkle');
      sp.setTint(ENEMY_STATS[enemy.kind].burst);
      sp.setDepth(enemy.sprite.y + 30);
      const a = (Math.PI * 2 * i) / 6;
      this.tweens.add({
        targets: sp,
        x: enemy.sprite.x + Math.cos(a) * 16,
        y: enemy.sprite.y + Math.sin(a) * 16,
        alpha: 0,
        duration: 340,
        onComplete: () => sp.destroy(),
      });
    }

    // Waves bring many more enemies: scale XP down so leveling keeps pace with the difficulty
    const xpMult = enemy.wave !== undefined ? 0.35 : 1;
    this.grantXp(Math.max(1, Math.round(ENEMY_STATS[enemy.kind].xp * xpMult)));

    if (fromHeroWeapon) {
      this.grantWeaponXp(5);
    }

    destroyBehaviorFx(enemy);

    // Giant slimes burst into smaller ones that still belong to the wave
    const split = ENEMY_STATS[enemy.kind].splitsInto;
    if (split && this.waves) {
      const scaling = this.waves.currentScaling();
      for (let i = 0; i < split.count; i++) {
        const a = (Math.PI * 2 * i) / split.count + Math.random();
        const child = this.spawnEnemyAt(
          enemy.sprite.x + Math.cos(a) * 8,
          enemy.sprite.y + Math.sin(a) * 6,
          split.kind,
          true,
          undefined,
          scaling,
          enemy.wave,
        );
        child.knockbackTimer = 200;
        child.sprite.setVelocity(Math.cos(a) * 90, Math.sin(a) * 90);
        this.waves.track(child);
      }
    }

    this.emitHudState();
  }

  private openRuinsPortal(): void {
    this.openPortalAt(
      this.portalX,
      this.portalY,
      'boss_arena',
      'PREHISTORIA VALLEY CLEARED! The seal on the northeast ruins stairway shatters — descend into the Spider Lair!',
    );
  }

  private openPortalAt(x: number, y: number, target: ZoneId, text: string): void {
    this.portalOpen = true;
    this.portalTarget = target;
    this.portalX = x;
    this.portalY = y;
    retroAudio.portalOpen();
    this.cameras.main.shake(220, 0.005);

    this.portalSprite = this.add.sprite(
      this.portalX,
      this.portalY,
      'prop-portal',
      0,
    );
    this.portalSprite.anims.play('portal-swirl');
    this.portalSprite.setDepth(this.portalY);
    this.portalSprite.setScale(0.2);

    this.tweens.add({
      targets: this.portalSprite,
      scale: 1.25,
      duration: 600,
      ease: 'Back.easeOut',
    });

    this.emitMessage(text, 7500);
  }

  /** Entering Thraxx's upper sanctum after clearing the approach cavern triggers the boss fight! */
  private checkBossSanctumTrigger(): void {
    if (this.zone !== 'boss_arena' || !this.boss || this.boss.defeated) return;

    if (!this.bossAwake && this.webGateOpen) {
      const actor = this.activeChar === 'hero' ? this.hero : this.dog.sprite;
      if (actor.y <= ARENA_BOSS_TRIGGER_ROW * TILE_SIZE) {
        this.bossAwake = true;
        this.cameraLift = 45;
        this.cameras.main.setFollowOffset(0, this.cameraLift);
        // Pull companion inside the chamber if still behind the archway
        if (this.hero.y > 16 * TILE_SIZE) {
          this.hero.setPosition(12 * TILE_SIZE, 14.5 * TILE_SIZE);
        }
        if (this.dog.sprite.y > 16 * TILE_SIZE) {
          this.dog.sprite.setPosition(10.5 * TILE_SIZE, 14.5 * TILE_SIZE);
        }
        // Seal the webs behind you for the showdown!
        this.sealWebGate();
        retroAudio.playMusic('boss');
        retroAudio.bossSlam();
        this.cameras.main.shake(500, 0.008);
        this.game.events.emit('hud-banner', {
          title: 'ARMORED SPIDER THRAXX',
          subtitle: 'Strike his heart when the ribcage opens!',
        });
        this.emitMessage(
          'ARMORED SPIDER THRAXX AWAKENS! Dodge his claws and wait for his RIBCAGE TO OPEN — then smash his glowing heart with charged attacks!',
          6400,
        );
        this.emitHudState();
      }
    }
  }

  private checkPortalEntry(): void {
    if (this.transitioning) return;

    // Spider Lair northern sunlight exit after defeating Thraxx
    if (this.zone === 'boss_arena' && this.northExitOpen) {
      const actor = this.activeChar === 'hero' ? this.hero : this.dog.sprite;
      if (
        actor.y <= 1.8 * TILE_SIZE &&
        actor.x >= ARENA_NORTH_EXIT_COLS[0] * TILE_SIZE &&
        actor.x <= (ARENA_NORTH_EXIT_COLS[ARENA_NORTH_EXIT_COLS.length - 1] + 1) * TILE_SIZE
      ) {
        retroAudio.portalOpen();
        this.travel('village_moss');
        return;
      }
    }

    if (!this.portalOpen) return;

    const actor = this.activeChar === 'hero' ? this.hero : this.dog.sprite;
    const dist = Phaser.Math.Distance.Between(
      actor.x,
      actor.y,
      this.portalX,
      this.portalY,
    );
    if (dist <= 18) {
      retroAudio.portalOpen();
      this.travel(this.portalTarget);
    }
  }

  /** Snapshot of everything that carries over between areas. */
  private buildCarry(): CarryState {
    return {
      heroHp: Math.max(Math.ceil(this.heroMaxHp * 0.75), this.heroHp),
      heroMaxHp: this.heroMaxHp,
      dogHp: Math.max(Math.ceil(this.dog.maxHp * 0.75), this.dog.hp),
      dogMaxHp: this.dog.maxHp,
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext,
      weaponLevel: this.weaponLevel,
      weaponXp: this.weaponXp,
      weaponXpToNext: this.weaponXpToNext,
      inventory: { ...this.inventory },
    };
  }

  private inTown(): boolean {
    return isVillageId(this.zone) || this.zone === 'interior';
  }

  /**
   * Save to the current slot. Called on entering any area, after every village
   * conversation, and from the pause menu (villages only: fields restart from
   * their entrance, so their one save is the checkpoint made on arrival).
   */
  private saveGame(): void {
    if (progress.slot === null || this.transitioning) return;
    const ok = writeSave(progress.slot, {
      zone: this.zone,
      interior: this.interiorId,
      village: this.villageId,
      spawn: this.inTown()
        ? { x: this.hero.x, y: this.hero.y, dogX: this.dog.sprite.x, dogY: this.dog.sprite.y }
        : undefined,
      carry: this.buildCarry(),
      flags: progress.allFlags(),
    });
    this.game.events.emit('save-result', ok);
  }

  /** Fade out and continue in another area with all stats intact. */
  private travel(
    zone: ZoneId,
    opts: { interior?: string; village?: ZoneId; spawn?: SpawnOverride } = {},
  ): void {
    if (this.transitioning) return;
    this.transitioning = true;
    this.cancelCharge();
    this.hero.setVelocity(0, 0);
    this.dog.sprite.setVelocity(0, 0);

    const carry = this.buildCarry();
    progress.stats = carry;
    this.game.events.emit('hud-message-hide');

    this.cameras.main.fadeOut(350, 12, 10, 18);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      this.scene.restart({ zone, carry, ...opts } satisfies GameSceneInitData);
    });
  }

  private updateBoss(dt: number): void {
    if (!this.boss || this.boss.defeated || !this.bossAwake) return;

    const focus = this.activeChar === 'hero' ? this.hero : this.dog.sprite;

    this.boss.update(
      dt,
      focus.x,
      focus.y,
      (ix, iy, radius, dmg) => {
        if (
          Phaser.Math.Distance.Between(this.hero.x, this.hero.y, ix, iy) <= radius
        ) {
          this.damageHero(dmg, ix, iy);
        }
        if (
          this.dog.hp > 0 &&
          Phaser.Math.Distance.Between(this.dog.sprite.x, this.dog.sprite.y, ix, iy) <=
            radius
        ) {
          this.dog.takeDamage(Math.round(dmg * 0.7), ix, iy);
        }
      },
      (sx, sy) => {
        const activeSpiders = this.enemies.filter((e) => e.alive).length;
        if (activeSpiders < 2) {
          this.spawnEnemyAt(sx, sy, 'spiderling', true);
        }
      },
      (open) => {
        if (open) {
          this.spawnFloatingText(
            this.boss!.heartX,
            this.boss!.heartY + 18,
            'RIBCAGE OPEN!',
            '#ff6b94',
          );
        }
        this.emitHudState();
      },
    );

    // Check Venom Orb collisions with hero & dog
    for (let i = this.boss.venomOrbs.length - 1; i >= 0; i--) {
      const orb = this.boss.venomOrbs[i];
      const dHero = Phaser.Math.Distance.Between(
        this.hero.x,
        this.hero.y,
        orb.sprite.x,
        orb.sprite.y,
      );
      if (dHero <= 11) {
        this.damageHero(10, orb.sprite.x, orb.sprite.y);
        orb.sprite.destroy();
        this.boss.venomOrbs.splice(i, 1);
        continue;
      }

      if (this.dog.hp > 0) {
        const dDog = Phaser.Math.Distance.Between(
          this.dog.sprite.x,
          this.dog.sprite.y,
          orb.sprite.x,
          orb.sprite.y,
        );
        if (dDog <= 10) {
          this.dog.takeDamage(7, orb.sprite.x, orb.sprite.y);
          orb.sprite.destroy();
          this.boss.venomOrbs.splice(i, 1);
        }
      }
    }
  }

  private handleBossVictory(): void {
    // Clear remaining spiderlings
    for (const e of this.enemies) {
      if (e.alive) {
        e.alive = false;
        e.sprite.setVisible(false);
        (e.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
      }
    }

    this.emitHudState();

    // Thraxx defeated -> crumble open the northern cavern wall into sunlit Mossvale!
    this.time.delayedCall(1400, () => {
      if (this.gameOver) return;
      this.northExitOpen = true;
      this.cameraLift = 0;
      this.cameras.main.setFollowOffset(0, 0);
      for (const wall of this.arenaNorthExitWalls) {
        for (let i = 0; i < 4; i++) {
          const sp = this.add.image(
            wall.x + Phaser.Math.Between(-6, 6),
            wall.y + Phaser.Math.Between(-4, 6),
            'fx-sparkle',
          );
          sp.setTint(i % 2 === 0 ? 0xffe680 : 0x8ef5a8).setDepth(9000);
          this.tweens.add({
            targets: sp,
            y: sp.y - 16,
            alpha: 0,
            duration: 700,
            onComplete: () => sp.destroy(),
          });
        }
        wall.destroy();
      }
      this.arenaNorthExitWalls = [];
      const [from, to] = [ARENA_NORTH_EXIT_COLS[0], ARENA_NORTH_EXIT_COLS.length];
      const opened = [
        ARENA_LAYOUT[0].slice(0, from) + 'G'.repeat(to) + ARENA_LAYOUT[0].slice(from + to),
        ...ARENA_LAYOUT.slice(1),
      ];
      this.caveGround?.setTexture(paintCave(this, 'cave-lair-open', opened));

      // Warm daylight beacon marking the exit tunnel to Mossvale
      const exitX = 12 * TILE_SIZE;
      const glow = this.add.image(exitX, 0, 'fx-sunbeam').setOrigin(0.5, 0).setDepth(900);
      this.tweens.add({
        targets: glow,
        alpha: 0.55,
        duration: 600,
        yoyo: true,
        repeat: -1,
      });

      retroAudio.portalOpen();
      this.cameras.main.shake(260, 0.005);
      this.game.events.emit('hud-banner', {
        title: 'THRAXX DEFEATED!',
        subtitle: 'Walk north into sunlit Mossvale',
      });
      this.emitMessage(
        'VICTORY! Thraxx is defeated! Sunlight breaks through the crumbling northern cavern wall — walk north to reach Mossvale!',
        7500,
      );
      this.emitHudState();
    });
  }

  private winGame(text: string): void {
    this.victory = true;
    // Keep the lake checkpoint, so a finished slot can replay the finale
    progress.set(COMPLETED_FLAG);
    const save = progress.slot === null ? null : readSave(progress.slot);
    if (progress.slot !== null && save) writeSave(progress.slot, { ...save, flags: progress.allFlags() });
    this.cancelCharge();
    this.hero.setVelocity(0, 0);
    retroAudio.victoryFanfare();
    retroAudio.playMusic('victory');
    retroAudio.victoryFanfare();
    this.cameras.main.flash(600, 255, 236, 170);
    this.emitHudState();
    this.emitMessage(text, 0);
  }

  private grantXp(amount: number): void {
    this.xp += amount;
    this.spawnFloatingText(this.hero.x, this.hero.y - 32, `+${amount} XP`, '#8be4ff');

    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level += 1;
      this.xpToNext = Math.round(this.xpToNext * 1.45);
      this.heroMaxHp += 15;
      this.heroHp = this.heroMaxHp;
      this.dog.maxHp += 10;
      this.dog.hp = this.dog.maxHp;

      retroAudio.levelUp();
      this.spawnFloatingText(
        this.hero.x,
        this.hero.y - 40,
        `LEVEL ${this.level}!`,
        '#ffe36e',
      );
      this.emitMessage(
        `Level ${this.level} reached! Max HP and attack power increased for you and Goudvis!`,
        3800,
      );
    }
  }

  private damageHero(amount: number, fromX: number, fromY: number): void {
    if (this.heroInvulnTimer > 0) return;

    this.heroHp = Math.max(0, this.heroHp - amount);
    this.heroInvulnTimer = 950;
    retroAudio.hurt();
    this.cameras.main.shake(120, 0.006);

    const angle = Phaser.Math.Angle.Between(
      fromX,
      fromY,
      this.hero.x,
      this.hero.y,
    );
    this.hero.setVelocity(Math.cos(angle) * 120, Math.sin(angle) * 120);
    this.hero.setTint(0xff6b6b);
    this.time.delayedCall(140, () => this.hero.clearTint());

    this.spawnFloatingText(this.hero.x, this.hero.y - 24, `-${amount}`, '#ff6b6b');

    if (this.heroHp <= 0) {
      this.gameOver = true;
      this.cancelCharge();
      this.hero.setVelocity(0, 0);
      this.dog.sprite.setVelocity(0, 0);
      this.emitMessage(
        this.zoneCtl
          ? this.zoneCtl.deathMessage
          : this.zone === 'boss_arena'
            ? 'Defeated in the Spider Lair... Press [R] to try again!'
            : 'Defeated in Prehistoria Valley... Press [R] to try again!',
        0,
      );
    }

    this.emitHudState();
  }

  /** Area damage to hero & cat (golem slam). */
  private slamAt(x: number, y: number, radius: number, damage: number): void {
    if (Phaser.Math.Distance.Between(this.hero.x, this.hero.y, x, y) <= radius) {
      this.damageHero(damage, x, y);
    }
    if (this.dog.hp > 0 && Phaser.Math.Distance.Between(this.dog.sprite.x, this.dog.sprite.y, x, y) <= radius) {
      if (this.dog.takeDamage(Math.round(damage * 0.7), x, y)) {
        this.spawnFloatingText(this.dog.sprite.x, this.dog.sprite.y - 10, `-${Math.round(damage * 0.7)}`, '#ff9e80');
      }
    }
  }

  private updateProjectiles(dt: number): void {
    this.projectiles.update(dt, {
      hero: this.hero,
      dogSprite: this.dog.sprite,
      dogAlive: this.dog.hp > 0,
      isSolidAt: (x, y) => this.isSolidAt(x, y),
      hitHero: (damage, fromX, fromY, slowMs) => {
        this.damageHero(damage, fromX, fromY);
        if (slowMs > 0) {
          if (this.heroSlowTimer <= 0) this.spawnFloatingText(this.hero.x, this.hero.y - 30, 'SLOWED!', '#a8ff7a');
          this.heroSlowTimer = slowMs;
          this.hero.setTint(0xa8ff7a);
        }
      },
      hitDog: (damage, fromX, fromY) => {
        if (this.dog.takeDamage(damage, fromX, fromY)) {
          this.spawnFloatingText(this.dog.sprite.x, this.dog.sprite.y - 10, `-${damage}`, '#ff9e80');
          this.emitHudState();
        }
      },
    });
  }

  private updateEnemies(dt: number): void {
    const focusTarget = this.activeChar === 'hero' ? this.hero : this.dog.sprite;

    for (const enemy of this.enemies) {
      if (!enemy.alive) continue;

      enemy.sprite.setDepth(enemy.sprite.y);
      animateEnemy(enemy, ENEMY_STATS[enemy.kind], focusTarget, dt);

      if (enemy.knockbackTimer > 0) {
        enemy.knockbackTimer = Math.max(0, enemy.knockbackTimer - dt);
        continue;
      }
      if (enemy.customAI) continue;

      const spec = ENEMY_STATS[enemy.kind];
      if (
        updateBehavior(enemy, spec, dt, {
          scene: this,
          target: focusTarget,
          projectiles: this.projectiles,
          slamAt: (x, y, radius, damage) => this.slamAt(x, y, radius, damage),
        })
      ) {
        continue;
      }

      const distToPlayer = Phaser.Math.Distance.Between(
        enemy.sprite.x,
        enemy.sprite.y,
        focusTarget.x,
        focusTarget.y,
      );
      const distFromHome = Phaser.Math.Distance.Between(
        enemy.sprite.x,
        enemy.sprite.y,
        enemy.homeX,
        enemy.homeY,
      );

      // Wave enemies always hunt you down; placed enemies guard their home
      const hunting = enemy.wave !== undefined;
      const aggroRange = hunting ? Infinity : spec.aggroRange ?? 92;
      const leashRange = hunting ? Infinity : (spec.aggroRange ?? 92) + 60;

      if (distToPlayer < aggroRange && distFromHome < leashRange) {
        const angle = Phaser.Math.Angle.Between(
          enemy.sprite.x,
          enemy.sprite.y,
          focusTarget.x,
          focusTarget.y,
        );
        enemy.sprite.setVelocity(
          Math.cos(angle) * enemy.speed,
          Math.sin(angle) * enemy.speed,
        );
      } else {
        enemy.wanderTimer -= dt;
        if (enemy.wanderTimer <= 0) {
          enemy.wanderTimer = Phaser.Math.Between(900, 2200);
          if (distFromHome > 44) {
            const back = Phaser.Math.Angle.Between(
              enemy.sprite.x,
              enemy.sprite.y,
              enemy.homeX,
              enemy.homeY,
            );
            enemy.wanderVx = Math.cos(back) * (enemy.speed * 0.65);
            enemy.wanderVy = Math.sin(back) * (enemy.speed * 0.65);
          } else if (Math.random() < 0.45) {
            enemy.wanderVx = 0;
            enemy.wanderVy = 0;
          } else {
            const a = Math.random() * Math.PI * 2;
            enemy.wanderVx = Math.cos(a) * (enemy.speed * 0.55);
            enemy.wanderVy = Math.sin(a) * (enemy.speed * 0.55);
          }
        }
        enemy.sprite.setVelocity(enemy.wanderVx, enemy.wanderVy);
      }
    }
  }

  private updateSniffSpots(dt: number): void {
    for (const spot of this.sniffSpots) {
      if (spot.discovered) {
        spot.respawnTimer -= dt;
        if (spot.respawnTimer <= 0) {
          spot.discovered = false;
          spot.mound.setVisible(true);
        }
        continue;
      }

      const dDog = Phaser.Math.Distance.Between(
        this.dog.sprite.x,
        this.dog.sprite.y,
        spot.x,
        spot.y,
      );
      spot.mound.setAlpha(dDog < 56 ? 0.85 : 0.28);
    }
  }

  private spawnFloatingText(
    x: number,
    y: number,
    text: string,
    color: string,
  ): void {
    const label = this.add.text(x, y, text, {
      fontFamily: PIXEL_FONT,
      fontSize: '8px',
      resolution: 2, // 8px font, 2x raster, world zoom 4 -> 2 canvas px per font pixel (crisp)
      color,
      stroke: '#101418',
      strokeThickness: 3,
    });
    label.setOrigin(0.5);
    label.setDepth(9999);
    this.tweens.add({
      targets: label,
      y: y - 16,
      alpha: 0,
      duration: 780,
      ease: 'Quad.easeOut',
      onComplete: () => label.destroy(),
    });
  }

  /** Retry the current area with the stats the player entered it with (story flags are kept). */
  private restartCurrentField(): void {
    this.scene.restart({
      zone: this.zone,
      // Villages have nothing to retry: keep gifts received since arriving
      carry: this.inTown() ? this.buildCarry() : this.entryCarry
        ? { ...this.entryCarry, inventory: { ...this.entryCarry.inventory } }
        : undefined,
      interior: this.interiorId,
      village: this.villageId,
    } satisfies GameSceneInitData);
  }

  private onRestartFieldRequest(): void {
    this.cancelCharge();
    this.restartCurrentField();
  }

  private handleRestartKey(): void {
    if (this.victory) {
      // The story is over, the adventures are not
      this.travel('village_home');
    } else {
      this.restartCurrentField();
    }
  }

  private emitHudState(): void {
    const maxHold = this.weaponLevel * CHARGE_TIME_PER_TIER_MS;
    const chargeProgress = this.isCharging
      ? Phaser.Math.Clamp(this.chargeHoldMs / maxHold, 0, 1)
      : 0;

    const boss = this.bossTarget();
    const state: HudState = {
      zone: this.zone,
      heroHp: Math.ceil(this.heroHp),
      heroMaxHp: this.heroMaxHp,
      dogHp: Math.ceil(this.dog.hp),
      dogMaxHp: this.dog.maxHp,
      stamina: Math.round(this.stamina),
      hasWeapon: this.hasWeapon(),
      weaponName: this.weaponName,
      weaponLevel: this.weaponLevel,
      weaponXp: this.weaponXp,
      weaponXpToNext: this.weaponXpToNext,
      isCharging: this.isCharging && this.chargeHoldMs >= 160,
      chargeLevel: this.chargeLevel,
      chargeProgress,
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext,
      waveText: this.waves && !this.bossAwake ? this.waves.statusText() : null,
      portalOpen: this.portalOpen,
      ...this.currentObjective(),
      boss: boss && (boss !== this.boss || this.bossAwake)
        ? {
            name: boss.name,
            hp: Math.ceil(boss.hp),
            maxHp: boss.maxHp,
            chestOpen: boss.chestOpen,
            status: boss.status,
            defeated: boss.defeated,
          }
        : null,
      activeChar: this.activeChar,
      dogState: this.dog.state,
      inventory: { ...this.inventory },
      muted: retroAudio.isMuted(),
      gameOver: this.gameOver,
      victory: this.victory,
      canSave: this.inTown() && progress.slot !== null,
    };
    this.game.events.emit('hud-update', state);
  }

  private currentObjective(): { objectiveText: string; objectiveColor: string } {
    if (this.zoneCtl) {
      const o = this.zoneCtl.objective();
      return { objectiveText: o.text, objectiveColor: o.color };
    }
    if (this.portalOpen) {
      return {
        objectiveText: 'STAIRS OPEN (NE Ruins!)',
        objectiveColor: '#c792ff',
      };
    }
    if (this.zone === 'valley') {
      return { objectiveText: 'Survive 5 waves', objectiveColor: '#e5d483' };
    }
    if (this.northExitOpen) {
      return { objectiveText: 'EXIT NORTH → Mossvale', objectiveColor: '#8ef5a8' };
    }
    if (this.bossAwake) {
      return { objectiveText: 'Defeat Thraxx!', objectiveColor: '#ff8aa8' };
    }
    if (this.webGateOpen) {
      return { objectiveText: 'Enter Sanctum (North)', objectiveColor: '#ffe066' };
    }
    return {
      objectiveText: 'Clear webbed cavern',
      objectiveColor: '#d8b4ff',
    };
  }

  private emitMessage(text: string, durationMs: number): void {
    this.game.events.emit('hud-message', { text, durationMs });
  }
}

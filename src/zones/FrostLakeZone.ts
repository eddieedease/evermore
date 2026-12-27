import Phaser from 'phaser';
import { TILE_SIZE } from '../world/mapData';
import {
  FROST_ALTAR_POS,
  FROST_COLS,
  FROST_DECOR,
  FROST_DOG_SPAWN,
  FROST_GROUND,
  FROST_HERO_SPAWN,
  FROST_LAYOUT,
  FROST_ROWS,
  FROST_SHARDS,
  FROST_SNIFF_SPOTS,
} from '../world/frostData';
import { hash } from '../world/groundPaint';
import { addBlocker, outdoorMaterials, paintGround, paintThinIce, registerTrees } from '../world/outdoors';
import { retroAudio } from '../audio/retroAudio';
import { resetSummit } from './SunSummitZone';
import type { EnemyEntity, ZoneController, ZoneHost } from './types';

interface ThinIceTile {
  image: Phaser.GameObjects.Image;
  cracks: Phaser.GameObjects.Image;
  blocker: Phaser.Physics.Arcade.Sprite | null;
  state: 'intact' | 'cracking' | 'broken';
  timer: number;
}

interface Shard {
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Sprite;
  taken: boolean;
}

interface Icicle {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
}

const ICE_ACCEL = 0.0026; // per ms, while steering
const ICE_GLIDE = 0.00045; // per ms, coasting without input
const ICE_MAX_SPEED = 120;
const CRACK_MS = 140;
const REFREEZE_MS = 8000;
const CHILL_MS = 1500;

/**
 * Field 4 — Vorstmeer.
 * Mechanics: momentum-based sliding on ice, open water that drops you back to
 * the last safe snow, thin ice that only the light cat can cross, collecting
 * sun shards to melt the gate, and frost wisps whose icicles chill you.
 */
export class FrostLakeZone implements ZoneController {
  public readonly cols = FROST_COLS;
  public readonly rows = FROST_ROWS;
  public readonly heroSpawn = FROST_HERO_SPAWN;
  public readonly dogSpawn = FROST_DOG_SPAWN;
  public readonly heroFacing = 'up' as const;
  public readonly sniffSpots = FROST_SNIFF_SPOTS;
  public readonly introMessage =
    'FROST LAKE: You slide on lake ice — steer early and watch for open water! Thin ice breaks beneath you, but holds light-footed Goudvis ([Tab]). Gather all 5 Sun Shards to melt the ice gate.';
  public readonly deathMessage =
    'Frozen on Frost Lake... Press [R] to try again!';

  private readonly host: ZoneHost;
  private tiles: string[][] = [];
  private thinIce = new Map<number, ThinIceTile>();
  private waterBlockers!: Phaser.Physics.Arcade.StaticGroup;
  private gateBlocks: Array<{ gate: Phaser.GameObjects.Image; body: Phaser.Physics.Arcade.Sprite }> = [];
  private shards: Shard[] = [];
  private icicles: Icicle[] = [];
  private flakes: Array<{ sprite: Phaser.GameObjects.Image; rx: number; ry: number; vx: number; vy: number }> = [];
  private gateOpen = false;
  private won = false;
  private lines: Array<[string, string]> = [];
  private afterLines: (() => void) | null = null;
  private lastSafe = { x: 0, y: 0 };
  private chillTimer = 0;
  private chillVisual = false;
  private fallCooldown = 0;
  private dogRescueCd = 0;
  private altarX = 0;
  private altarY = 0;
  private altar!: Phaser.GameObjects.Sprite;
  private iceHintShown = false;

  constructor(host: ZoneHost) {
    this.host = host;
  }

  public buildMap(): void {
    const { scene, solids } = this.host;
    this.waterBlockers = scene.physics.add.staticGroup();
    this.tiles = FROST_LAYOUT.map((r) => r.split(''));

    scene.add.image(0, 0, paintGround(scene, 'ground-frost', FROST_GROUND, 'snow')).setOrigin(0).setDepth(-20);
    const thinIce = paintThinIce(scene, 'ground-thin-ice', FROST_GROUND);
    const trees: Phaser.GameObjects.Image[] = [];
    const at = (col: number, row: number) => this.tiles[row]?.[col] ?? '#';

    for (let row = 0; row < FROST_ROWS; row++) {
      for (let col = 0; col < FROST_COLS; col++) {
        const ch = at(col, row);
        const cx = col * TILE_SIZE + TILE_SIZE / 2;
        const cy = row * TILE_SIZE + TILE_SIZE / 2;
        if ([-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => '~t'.includes(at(col + dx, row + dy))))) {
          scene.add.sprite(cx, cy, 'tile-water', 0).setDepth(-22).setTint(0x8aa6e0).anims.play('water-shimmer');
        }

        // The wandering rim of the thin ice, where it spills over other tiles
        if (ch !== 't' && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(col + dx, row + dy) === 't')) {
          scene.add.image(cx, cy, thinIce, row * FROST_COLS + col).setDepth(-19);
        }
        if (ch === '~') this.addWaterBlocker(cx, cy);
        else if (ch === 't') {
          const index = row * FROST_COLS + col;
          this.thinIce.set(index, {
            image: scene.add.image(cx, cy, thinIce, index).setDepth(-19),
            cracks: scene.add.image(cx, cy, 'fx-cracks').setDepth(-18).setVisible(false),
            blocker: null,
            state: 'intact',
            timer: 0,
          });
        } else if (ch === '#') {
          addBlocker(solids, cx, cy, TILE_SIZE, TILE_SIZE);
          const pick = hash(col, row, 81);
          const border = row === 0 || row === FROST_ROWS - 1 || col === 0 || col === FROST_COLS - 1;
          // Pines and boulders around the edge, crystals and boulders inside
          // (not along the bottom, where tall trees would hide the shore)
          const pine = border && row > 0 && row < FROST_ROWS - 1 && pick > 0.45;
          const tex = pine
            ? `tree-snow-${pick > 0.72 ? 1 : 0}`
            : !border && pick > 0.72
              ? `crystals-${pick > 0.86 ? 1 : 0}`
              : `boulder-${Math.floor(pick * 97) % 3}`;
          const image = scene.add
            .image(cx + Math.round((hash(col, row, 82) - 0.5) * 4), cy + 11, tex)
            .setOrigin(0.5, 1)
            .setFlipX(hash(col, row, 83) > 0.5)
            .setDepth(cy);
          if (pine) trees.push(image);
        } else if (ch === 'G') {
          const gate = scene.add.image(cx, cy + 10, 'prop-icegate', this.gateBlocks.length).setOrigin(0.5, 1).setDepth(cy);
          const body = solids.create(cx, cy) as Phaser.Physics.Arcade.Sprite;
          body.setVisible(false).setSize(TILE_SIZE, TILE_SIZE).refreshBody();
          this.gateBlocks.push({ gate, body });
        }
      }
    }
    for (const d of FROST_DECOR) {
      const [x, bottom] = [d.col * TILE_SIZE, d.row * TILE_SIZE];
      const image = scene.add.image(x, bottom, d.tex).setOrigin(0.5, 1).setDepth(bottom - 10);
      if (d.tex.startsWith('tree')) trees.push(image);
      if (d.solid) addBlocker(solids, x, bottom - 3 - d.solid[1] / 2, d.solid[0], d.solid[1]);
    }
    registerTrees(scene, trees);

    this.altarX = FROST_ALTAR_POS.col * TILE_SIZE + TILE_SIZE / 2;
    this.altarY = FROST_ALTAR_POS.row * TILE_SIZE + TILE_SIZE / 2;
    // Sleeps until the gate melts
    this.altar = scene.add.sprite(this.altarX, this.altarY + 10, 'prop-altar', 0).setOrigin(0.5, 1).setDepth(this.altarY);

    this.shards = FROST_SHARDS.map((s) => {
      const x = s.col * TILE_SIZE + TILE_SIZE / 2;
      const y = s.row * TILE_SIZE + TILE_SIZE / 2;
      const sprite = scene.add.sprite(x, y, 'prop-shard', 0);
      sprite.anims.play('shard-glint');
      sprite.setDepth(y);
      scene.tweens.add({
        targets: sprite,
        y: y - 3,
        duration: 700,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
      return { x, y, sprite, taken: false };
    });

    // Gentle snowfall: world-space flakes that wrap around the visible view
    for (let i = 0; i < 40; i++) {
      const sprite = scene.add.image(0, 0, 'fx-flake');
      sprite.setScale(i % 3 === 0 ? 1 : 0.6).setAlpha(0.85).setDepth(9000);
      this.flakes.push({
        sprite,
        // position relative to the camera view, in world units
        rx: Phaser.Math.Between(0, 320),
        ry: Phaser.Math.Between(0, 200),
        vx: -Phaser.Math.FloatBetween(2, 6),
        vy: Phaser.Math.FloatBetween(18, 34),
      });
    }
  }

  private updateSnow(dt: number): void {
    const view = this.host.scene.cameras.main.worldView;
    for (const f of this.flakes) {
      f.rx += (f.vx * dt) / 1000;
      f.ry += (f.vy * dt) / 1000;
      if (f.ry > view.height + 4) {
        f.ry = -4;
        f.rx = Phaser.Math.Between(0, Math.round(view.width) + 20);
      }
      if (f.rx < -4) f.rx += view.width + 8;
      f.sprite.setPosition(Math.round(view.x + f.rx), Math.round(view.y + f.ry));
    }
  }

  public spawnContent(): void {
    const { scene, dog, hero } = this.host;
    scene.physics.add.collider(dog.sprite, this.waterBlockers);
    this.lastSafe = { x: hero.x, y: hero.y };
    // Enemies arrive in waves (see world/waveData.ts) — nothing placed here.
  }

  public onEnemySpawned(enemy: EnemyEntity): void {
    if (enemy.kind === 'wisp') {
      enemy.attackTimer = Phaser.Math.Between(800, 2000);
    } else if (!enemy.ghost) {
      this.host.scene.physics.add.collider(enemy.sprite, this.waterBlockers);
    }
  }

  /** Only spawn on solid snow or lake ice — never in water or on thin ice. */
  public isSpawnable(x: number, y: number): boolean {
    const t = this.tileKeyAt(x, y);
    return t.ch === '.' || t.ch === 'i';
  }

  public onWavesCleared(): void {
    if (this.gateOpen) return;
    if (this.shards.every((s) => s.taken)) {
      this.meltGate();
    } else {
      const n = this.shards.filter((s) => s.taken).length;
      this.host.message(`Waves cleared! Collect ${this.shards.length - n} more Sun Shards to melt the ice gate.`, 4200);
    }
  }

  private addWaterBlocker(cx: number, cy: number): Phaser.Physics.Arcade.Sprite {
    const blocker = this.waterBlockers.create(cx, cy) as Phaser.Physics.Arcade.Sprite;
    blocker.setVisible(false);
    blocker.setSize(TILE_SIZE, TILE_SIZE);
    blocker.refreshBody();
    return blocker;
  }

  private tileKeyAt(x: number, y: number): { ch: string; col: number; row: number } {
    const col = Math.floor(x / TILE_SIZE);
    const row = Math.floor(y / TILE_SIZE);
    if (row < 0 || row >= FROST_ROWS || col < 0 || col >= FROST_COLS) {
      return { ch: '#', col, row };
    }
    let ch = this.tiles[row][col];
    if (ch === 't') {
      const t = this.thinIce.get(row * FROST_COLS + col);
      if (t?.state === 'broken') ch = '~';
    }
    return { ch, col, row };
  }

  /**
   * What the hero stands on as it is painted, since the edges of the ice and
   * the holes wander across the tiles.
   */
  private footing(x: number, y: number): { ch: string; col: number; row: number } {
    const tile = this.tileKeyAt(x, y);
    if (tile.ch === '#' || tile.ch === 'G') return tile;
    const painted = outdoorMaterials(FROST_GROUND).at(Math.floor(x), Math.floor(y));
    if (painted === 'grass') return { ...tile, ch: '.' };
    if (painted === 'water') return { ...tile, ch: '~' };
    // Thin ice only breaks tile by tile; its rim over a neighbouring tile holds
    if (painted === 'thin' && this.tiles[tile.row][tile.col] === 't') return tile;
    return { ...tile, ch: 'i' };
  }

  public adjustHeroVelocity(
    vx: number,
    vy: number,
    dt: number,
    playerControlled: boolean,
  ): { vx: number; vy: number } {
    const { hero } = this.host;
    const chill = this.chillTimer > 0 ? 0.55 : 1;
    vx *= chill;
    vy *= chill;

    if (!playerControlled) {
      // Following the cat: refuse to step onto thin ice or open water
      const ahead = this.footing(hero.x + vx * 0.18, hero.y + 5 + vy * 0.18);
      if (ahead.ch === 't' || ahead.ch === '~') return { vx: 0, vy: 0 };
      return { vx, vy };
    }

    const foot = this.footing(hero.x, hero.y + 5);
    if (foot.ch !== 'i') return { vx, vy };

    const body = hero.body as Phaser.Physics.Arcade.Body;
    const steering = vx !== 0 || vy !== 0;
    const k = Math.min(1, dt * (steering ? ICE_ACCEL : ICE_GLIDE));
    let nx = body.velocity.x + (vx - body.velocity.x) * k;
    let ny = body.velocity.y + (vy - body.velocity.y) * k;
    const speed = Math.hypot(nx, ny);
    if (speed > ICE_MAX_SPEED) {
      nx = (nx / speed) * ICE_MAX_SPEED;
      ny = (ny / speed) * ICE_MAX_SPEED;
    }
    if (!this.iceHintShown && speed > 40) {
      this.iceHintShown = true;
      this.host.floatText(hero.x, hero.y - 28, 'SLIPPERY!', '#bfe9ff');
    }
    return { vx: nx, vy: ny };
  }

  public update(dt: number): void {
    const { hero } = this.host;
    this.chillTimer = Math.max(0, this.chillTimer - dt);
    this.fallCooldown = Math.max(0, this.fallCooldown - dt);
    this.dogRescueCd = Math.max(0, this.dogRescueCd - dt);
    if (this.chillTimer > 0 && !this.chillVisual) {
      this.chillVisual = true;
      hero.setTint(0x9fdcff);
    } else if (this.chillTimer <= 0 && this.chillVisual) {
      this.chillVisual = false;
      hero.clearTint();
    }

    this.updateSnow(dt);
    this.updateThinIce(dt);
    this.checkHeroFooting();
    this.checkDogFooting();
    this.updateShards();
    this.updateWisps(dt);
    this.updateIcicles(dt);

    if (this.gateOpen && !this.won) {
      const actor = this.host.activeActor();
      if (Phaser.Math.Distance.Between(actor.x, actor.y, this.altarX, this.altarY) < 22) {
        this.won = true;
        const light = this.host.scene.add.image(this.altarX, this.altarY + 40, 'fx-sunbeam');
        light.setOrigin(0.5, 1).setDepth(this.altarY + 1).setAlpha(0).setTint(0xffb638);
        this.host.scene.tweens.add({ targets: light, alpha: 1, duration: 1200 });
        this.stolenSun();
      }
    }
  }

  public isInputLocked(): boolean {
    return this.won;
  }

  public advanceDialogue(): void {
    const next = this.lines.shift();
    if (next) {
      this.host.say(next[0], next[1]);
      return;
    }
    const then = this.afterLines;
    this.afterLines = null;
    then?.();
  }

  private talk(lines: Array<[string, string]>, then: () => void): void {
    this.lines = lines;
    this.afterLines = () => {
      this.host.hideDialogue();
      then();
    };
    this.advanceDialogue();
  }

  /** The Sunstone is whole for one heartbeat... */
  private stolenSun(): void {
    const { scene } = this.host;
    resetSummit();
    const stone = scene.add.sprite(this.altarX, this.altarY - 6, 'prop-sunstone', 0).setDepth(8100).setScale(0.2);
    stone.anims.play('sunstone-turn');
    retroAudio.portalOpen();
    scene.tweens.add({ targets: stone, scale: 1, y: stone.y - 4, duration: 900, ease: 'Back.easeOut' });
    this.talk([['', 'You lay the five Sun Shards in the altar. They melt together, and for one heartbeat the Sunstone is whole again.']], () => {
      retroAudio.stopMusic();
      retroAudio.vorgrimRoar();
      scene.cameras.main.shake(1300, 0.003);
      const { centerX, centerY, width, height } = scene.cameras.main.worldView;
      const night = scene.add.rectangle(centerX, centerY, width + 60, height + 60, 0x090720).setDepth(8000).setAlpha(0);
      scene.tweens.add({ targets: night, alpha: 0.72, duration: 1100 });
      const hand = scene.add.image(this.altarX, this.altarY - 220, 'vorgrim-hand', 0).setDepth(8200);
      scene.tweens.add({
        targets: hand,
        y: this.altarY - 14,
        delay: 900,
        duration: 420,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          hand.setFrame(1);
          retroAudio.bossSlam();
          scene.cameras.main.shake(260, 0.005);
          scene.tweens.add({ targets: [hand, stone], y: '-=230', delay: 500, duration: 900, ease: 'Cubic.easeIn' });
          scene.time.delayedCall(1500, () =>
            this.talk(
              [
                ['???', 'At last. A hundred winters I have waited for someone to put it back together for me.'],
                ['???', 'I am Vorgrim. I ate the last summer. Tonight, I eat the sun.'],
                ['', 'The sky goes black. Beyond the altar, a stair of ice climbs up into the stars. Goudvis is already on the first step, looking back at you.'],
              ],
              () => this.host.goTo('sun_summit'),
            ),
          );
        },
      });
    });
  }

  private updateThinIce(dt: number): void {
    for (const t of this.thinIce.values()) {
      if (t.state === 'cracking') {
        t.timer -= dt;
        if (t.timer <= 0) {
          t.state = 'broken';
          t.timer = REFREEZE_MS;
          t.image.setVisible(false);
          t.cracks.setVisible(false);
          t.blocker = this.addWaterBlocker(t.image.x, t.image.y);
          retroAudio.hit();
          this.splash(t.image.x, t.image.y);
        }
      } else if (t.state === 'broken') {
        t.timer -= dt;
        if (t.timer <= 0) {
          // Only refreeze once nobody is standing in the hole
          const { dog } = this.host;
          if (Phaser.Math.Distance.Between(dog.sprite.x, dog.sprite.y, t.image.x, t.image.y) < 12) {
            t.timer = 500;
            continue;
          }
          t.state = 'intact';
          t.image.setVisible(true);
          t.blocker?.destroy();
          t.blocker = null;
        }
      }
    }
  }

  private checkHeroFooting(): void {
    const { hero } = this.host;
    const foot = this.footing(hero.x, hero.y + 5);

    if (foot.ch === '.') {
      this.lastSafe = { x: hero.x, y: hero.y };
      return;
    }

    if (foot.ch === 't') {
      const t = this.thinIce.get(foot.row * FROST_COLS + foot.col);
      if (t && t.state === 'intact') {
        t.state = 'cracking';
        t.timer = CRACK_MS;
        t.cracks.setVisible(true);
        retroAudio.armorClink();
        this.host.floatText(hero.x, hero.y - 26, 'CRACK!', '#e6f7ff');
      }
      return;
    }

    if (foot.ch === '~' && this.fallCooldown <= 0) {
      this.fallCooldown = 600;
      this.splash(hero.x, hero.y + 4);
      hero.setVelocity(0, 0);
      hero.setPosition(this.lastSafe.x, this.lastSafe.y);
      this.host.damageHero(10, hero.x, hero.y);
      this.host.floatText(hero.x, hero.y - 32, 'SPLASH!', '#8fd0ef');
    }
  }

  private checkDogFooting(): void {
    const { dog, hero } = this.host;
    if (this.dogRescueCd > 0) return;
    const foot = this.tileKeyAt(dog.sprite.x, dog.sprite.y + 4);
    if (foot.ch === '~') {
      // A broken floe opened under the cat: she scrambles back to the hero
      this.dogRescueCd = 800;
      this.splash(dog.sprite.x, dog.sprite.y);
      dog.sprite.setPosition(hero.x - 10, hero.y + 4);
      dog.sprite.setVelocity(0, 0);
      this.host.floatText(dog.sprite.x, dog.sprite.y - 14, 'Brrr! Wet!', '#8fd0ef');
    }
  }

  private updateShards(): void {
    const { hero, dog } = this.host;
    for (const s of this.shards) {
      if (s.taken) continue;
      const byHero = Phaser.Math.Distance.Between(hero.x, hero.y, s.x, s.y) < 12;
      const byDog = Phaser.Math.Distance.Between(dog.sprite.x, dog.sprite.y, s.x, s.y) < 12;
      if (!byHero && !byDog) continue;

      s.taken = true;
      this.host.scene.tweens.killTweensOf(s.sprite);
      this.host.scene.tweens.add({
        targets: s.sprite,
        y: s.y - 24,
        alpha: 0,
        scale: 1.6,
        duration: 600,
        onComplete: () => s.sprite.destroy(),
      });
      retroAudio.digFound();
      const count = this.shards.filter((x) => x.taken).length;
      this.host.floatText(s.x, s.y - 12, `SUN SHARD ${count}/5`, '#ffd23c');

      if (count === this.shards.length) {
        if (this.host.wavesCleared()) this.meltGate();
        else this.host.message('All 5 Sun Shards collected! Clear the remaining waves to melt the ice gate.', 3800);
      } else if (byDog && !byHero) {
        this.host.message(`Goudvis grabbed a Sun Shard! (${count}/5)`, 2600);
      }
      this.host.refreshHud();
    }
  }

  private meltGate(): void {
    this.gateOpen = true;
    retroAudio.portalOpen();
    this.host.scene.cameras.main.shake(260, 0.004);
    this.altar.anims.play('altar-glow');
    for (const { gate: g, body } of this.gateBlocks) {
      for (let i = 0; i < 5; i++) {
        const sp = this.host.scene.add.image(g.x, g.y, 'fx-sparkle');
        sp.setTint(i % 2 ? 0xffd23c : 0xbfe9ff);
        sp.setDepth(g.y + 20);
        this.host.scene.tweens.add({
          targets: sp,
          x: g.x + Phaser.Math.Between(-14, 14),
          y: g.y - Phaser.Math.Between(8, 22),
          alpha: 0,
          duration: 700,
          onComplete: () => sp.destroy(),
        });
      }
      g.destroy();
      body.destroy();
    }
    this.gateBlocks = [];
    this.host.message(
      'All 5 Sun Shards gathered! The northeast ice gate melts away — carry the shards to the Sun Altar!',
      6000,
    );
  }

  private updateWisps(dt: number): void {
    const target = this.host.activeActor();
    for (const e of this.host.getEnemies()) {
      if (!e.alive || e.kind !== 'wisp' || e.knockbackTimer > 0) continue;
      const dist = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, target.x, target.y);
      const angle = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, target.x, target.y);
      const homeDist = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, e.homeX, e.homeY);

      if (dist > 150 || homeDist > 130) {
        const back = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, e.homeX, e.homeY);
        const s = homeDist > 8 ? e.speed * 0.6 : 0;
        e.sprite.setVelocity(Math.cos(back) * s, Math.sin(back) * s);
      } else if (dist < 64) {
        e.sprite.setVelocity(-Math.cos(angle) * e.speed, -Math.sin(angle) * e.speed);
      } else {
        // Circle-strafe the target
        e.sprite.setVelocity(
          -Math.sin(angle) * e.speed * 0.7,
          Math.cos(angle) * e.speed * 0.7,
        );
      }

      e.attackTimer = (e.attackTimer ?? 2000) - dt;
      if (dist < 150 && e.attackTimer <= 0) {
        e.attackTimer = 2300;
        e.attackPoseMs = 320;
        this.fireIcicle(e, angle);
      }
    }
  }

  private fireIcicle(e: EnemyEntity, angle: number): void {
    const sprite = this.host.scene.add.image(e.sprite.x, e.sprite.y, 'fx-icicle');
    sprite.setRotation(angle);
    sprite.setDepth(e.sprite.y + 20);
    retroAudio.bossSpit();
    this.icicles.push({
      sprite,
      vx: Math.cos(angle) * 96,
      vy: Math.sin(angle) * 96,
      life: 2600,
    });
  }

  private updateIcicles(dt: number): void {
    const { hero, dog } = this.host;
    for (let i = this.icicles.length - 1; i >= 0; i--) {
      const ic = this.icicles[i];
      ic.life -= dt;
      ic.sprite.x += (ic.vx * dt) / 1000;
      ic.sprite.y += (ic.vy * dt) / 1000;
      ic.sprite.setDepth(ic.sprite.y + 20);

      let remove = ic.life <= 0 || this.tileKeyAt(ic.sprite.x, ic.sprite.y).ch === '#';
      if (!remove && Phaser.Math.Distance.Between(hero.x, hero.y, ic.sprite.x, ic.sprite.y) < 9) {
        this.host.damageHero(9, ic.sprite.x, ic.sprite.y);
        if (this.chillTimer <= 0) {
          this.host.floatText(hero.x, hero.y - 30, 'CHILLED!', '#9fdcff');
        }
        this.chillTimer = CHILL_MS;
        remove = true;
      }
      if (
        !remove &&
        dog.hp > 0 &&
        Phaser.Math.Distance.Between(dog.sprite.x, dog.sprite.y, ic.sprite.x, ic.sprite.y) < 8
      ) {
        this.host.damageDog(6, ic.sprite.x, ic.sprite.y);
        remove = true;
      }
      if (remove) {
        ic.sprite.destroy();
        this.icicles.splice(i, 1);
      }
    }
  }

  private splash(x: number, y: number): void {
    for (let i = 0; i < 6; i++) {
      const sp = this.host.scene.add.image(x, y, 'fx-sparkle');
      sp.setTint(0x8fd0ef);
      sp.setScale(0.6);
      sp.setDepth(y + 30);
      const a = (Math.PI * 2 * i) / 6;
      this.host.scene.tweens.add({
        targets: sp,
        x: x + Math.cos(a) * 12,
        y: y + Math.sin(a) * 8 - 6,
        alpha: 0,
        duration: 380,
        onComplete: () => sp.destroy(),
      });
    }
  }

  public objective(): { text: string; color: string } {
    if (this.gateOpen) return { text: 'GATE OPEN → Sun Altar!', color: '#ffd23c' };
    const n = this.shards.filter((s) => s.taken).length;
    return { text: `Sun Shards ${n}/${this.shards.length}`, color: '#bfe9ff' };
  }
}

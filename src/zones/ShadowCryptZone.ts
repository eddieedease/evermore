import Phaser from 'phaser';
import { TILE_SIZE } from '../world/mapData';
import {
  CRYPT_BRAZIERS,
  CRYPT_COLS,
  CRYPT_DOG_SPAWN,
  CRYPT_EXIT_POS,
  CRYPT_HERO_SPAWN,
  CRYPT_LAYOUT,
  CRYPT_ROWS,
  CRYPT_SNIFF_SPOTS,
} from '../world/cryptData';
import { retroAudio } from '../audio/retroAudio';
import type { EnemyEntity, HitSource, ZoneController, ZoneHost } from './types';

interface Brazier {
  x: number;
  y: number;
  sprite: Phaser.Physics.Arcade.Sprite;
  lit: boolean;
  light: Phaser.GameObjects.Light | null;
}

interface LightFlash {
  x: number;
  y: number;
  radius: number;
  ttl: number;
  light: Phaser.GameObjects.Light;
}

const BRAZIER_SAFE_RADIUS = 64;
const OIL_DRAIN_PER_SEC = 2.2;
const OIL_REFILL_PER_SEC = 32;
const AMBIENT_DARK = 0x16141f;
const AMBIENT_NIGHT_VISION = 0x4a4466;
const AMBIENT_ALL_LIT = 0x3a3346;

/**
 * Field 3 — Schemergewelf.
 * Mechanics: darkness + a draining lantern, lighting fire bowls with charged
 * strikes / fireballs, and wraiths that can only be hurt inside firelight.
 * Goudvis (a cat) has night vision: controlling her reveals the wraiths.
 */
export class ShadowCryptZone implements ZoneController {
  public readonly cols = CRYPT_COLS;
  public readonly rows = CRYPT_ROWS;
  public readonly heroSpawn = CRYPT_HERO_SPAWN;
  public readonly dogSpawn = CRYPT_DOG_SPAWN;
  public readonly heroFacing = 'up' as const;
  public readonly sniffSpots = CRYPT_SNIFF_SPOTS;
  public readonly introMessage =
    'TWILIGHT CRYPT: Your lantern oil slowly drains! Light all 4 braziers with a CHARGED swing or a Fireball [Q]. Wraiths are intangible in the dark — lure them into firelight! [Tab] Goudvis sees in the dark.';
  public readonly deathMessage =
    'Swallowed by the darkness... Press [R] to retry Twilight Crypt!';

  private readonly host: ZoneHost;
  private braziers: Brazier[] = [];
  private flashes: LightFlash[] = [];
  private lantern: Phaser.GameObjects.Light | null = null;
  private catEyes: Phaser.GameObjects.Light | null = null;
  private oil = 100;
  private exitOpen = false;
  private burnTick = 0;
  private hintCd = 0;
  private lowOilWarned = false;
  private time = 0;

  constructor(host: ZoneHost) {
    this.host = host;
  }

  public buildMap(): void {
    const { scene, solids } = this.host;
    for (let row = 0; row < CRYPT_ROWS; row++) {
      const line = CRYPT_LAYOUT[row];
      for (let col = 0; col < CRYPT_COLS; col++) {
        const cx = col * TILE_SIZE + TILE_SIZE / 2;
        const cy = row * TILE_SIZE + TILE_SIZE / 2;
        scene.add.image(cx, cy, 'tile-crypt-floor').setDepth(-20);
        if (line[col] === '#') {
          const wall = solids.create(cx, cy, 'tile-crypt-wall') as Phaser.Physics.Arcade.Sprite;
          wall.setDepth(cy);
          wall.refreshBody();
        }
      }
    }

    this.braziers = CRYPT_BRAZIERS.map((b) => {
      const x = b.col * TILE_SIZE + TILE_SIZE / 2;
      const y = b.row * TILE_SIZE + TILE_SIZE / 2;
      const sprite = solids.create(x, y - 2, 'prop-brazier', 0) as Phaser.Physics.Arcade.Sprite;
      sprite.setDepth(y + 4);
      const body = sprite.body as Phaser.Physics.Arcade.StaticBody;
      body.setSize(10, 6);
      body.setOffset(3, 13);
      return { x, y, sprite, lit: false, light: null };
    });
  }

  public spawnContent(): void {
    const { scene, hero } = this.host;
    // Enemies arrive in waves (see world/waveData.ts) — nothing placed here.

    // Real Phaser 4 dynamic lighting: everything already in the scene (tiles,
    // props, hero, cat) gets lit; effects created later stay bright on purpose.
    scene.lights.enable();
    scene.lights.setAmbientColor(AMBIENT_DARK);
    for (const obj of scene.children.list) {
      if (obj instanceof Phaser.GameObjects.Text) continue;
      if (obj instanceof Phaser.GameObjects.Arc) continue;
      if (this.host.getEnemies().some((e) => e.sprite === obj)) continue;
      const lightable = obj as unknown as { setLighting?: (v: boolean) => unknown };
      lightable.setLighting?.(true);
    }

    this.lantern = scene.lights.addLight(hero.x, hero.y, this.lanternRadius(), 0xffd9a0, 1.7);
    this.catEyes = scene.lights.addLight(hero.x, hero.y, 120, 0xb8a8ff, 0);
  }

  public update(dt: number): void {
    const { hero, dog } = this.host;
    this.time += dt;
    this.hintCd = Math.max(0, this.hintCd - dt);

    // Lantern oil: drains in the dark, refills next to a burning fire bowl
    const nearFire = this.braziers.some(
      (b) => b.lit && Phaser.Math.Distance.Between(hero.x, hero.y, b.x, b.y) < BRAZIER_SAFE_RADIUS,
    );
    if (nearFire) {
      this.oil = Math.min(100, this.oil + (OIL_REFILL_PER_SEC * dt) / 1000);
      this.lowOilWarned = false;
    } else if (!this.exitOpen) {
      this.oil = Math.max(0, this.oil - (OIL_DRAIN_PER_SEC * dt) / 1000);
    }
    if (this.oil < 25 && !this.lowOilWarned) {
      this.lowOilWarned = true;
      this.host.message('Your lantern is flickering! Return to a lit brazier to refill oil.', 3600);
    }

    if (this.lantern) {
      const flicker = Math.sin(this.time * 0.013) * 3 + Math.sin(this.time * 0.031) * 2;
      this.lantern.setPosition(hero.x, hero.y - 4);
      this.lantern.setRadius(this.lanternRadius() + flicker);
      this.lantern.setIntensity(0.9 + this.oil / 120);
    }

    // Cat night vision
    const catActive = !this.host.isHeroActive();
    if (this.catEyes) {
      this.catEyes.setPosition(dog.sprite.x, dog.sprite.y);
      this.catEyes.setIntensity(catActive ? 1.1 : 0);
    }
    this.host.scene.lights.setAmbientColor(
      catActive ? AMBIENT_NIGHT_VISION : this.exitOpen ? AMBIENT_ALL_LIT : AMBIENT_DARK,
    );

    for (const b of this.braziers) {
      if (b.lit && b.light) {
        b.light.setRadius(118 + Math.sin(this.time * 0.009 + b.x) * 6);
      }
    }

    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const f = this.flashes[i];
      f.ttl -= dt;
      f.light.setIntensity(Math.max(0, f.ttl / 400) * 2.2);
      if (f.ttl <= 0) {
        this.host.scene.lights.removeLight(f.light);
        this.flashes.splice(i, 1);
      }
    }

    this.updateWraiths(dt, catActive);
  }

  private updateWraiths(dt: number, catActive: boolean): void {
    const target = this.host.activeActor();
    this.burnTick += dt;
    const doBurn = this.burnTick >= 550;
    if (doBurn) this.burnTick = 0;

    for (const e of this.host.getEnemies()) {
      if (!e.alive || e.kind !== 'wraith') continue;
      if (e.immuneTextCd) e.immuneTextCd = Math.max(0, e.immuneTextCd - dt);

      const lit = this.isLit(e.sprite.x, e.sprite.y);
      const nearLantern =
        Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, this.host.hero.x, this.host.hero.y) <
        this.lanternRadius() * 0.55;
      const targetAlpha = lit ? 1 : catActive ? 0.85 : nearLantern ? 0.45 : 0.14;
      e.sprite.setAlpha(Phaser.Math.Linear(e.sprite.alpha, targetAlpha, Math.min(1, dt * 0.01)));

      if (lit) {
        e.sprite.setTint(0xffb27a);
        if (doBurn) this.host.damageEnemy(e, 4, e.sprite.x, e.sprite.y - 6);
      } else {
        e.sprite.clearTint();
      }
      if (!e.alive || e.knockbackTimer > 0) continue;

      const dist = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, target.x, target.y);
      if (dist < 230) {
        const angle = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, target.x, target.y);
        const speed = lit ? e.speed * 0.4 : e.speed;
        const wobble = Math.sin(this.time * 0.004 + e.homeX) * 10;
        e.sprite.setVelocity(
          Math.cos(angle) * speed - Math.sin(angle) * wobble,
          Math.sin(angle) * speed + Math.cos(angle) * wobble,
        );
      } else {
        e.sprite.setVelocity(
          Math.cos(this.time * 0.001 + e.homeY) * 10,
          Math.sin(this.time * 0.0013 + e.homeX) * 10,
        );
      }
    }
  }

  public canDamageEnemy(enemy: EnemyEntity): boolean {
    if (enemy.kind !== 'wraith') return true;
    if (this.isLit(enemy.sprite.x, enemy.sprite.y)) return true;
    if (!enemy.immuneTextCd) {
      enemy.immuneTextCd = 900;
      this.host.floatText(enemy.sprite.x, enemy.sprite.y - 12, 'INTANGIBLE!', '#b9a8ff');
      if (this.hintCd <= 0) {
        this.hintCd = 9000;
        this.host.message('Wraiths cannot be touched in darkness! Lure them into brazier light or blast them with Fireball.', 3600);
      }
    }
    return false;
  }

  public onAreaHit(x: number, y: number, radius: number, tier: number, source: HitSource): void {
    if (source === 'fire') {
      const light = this.host.scene.lights.addLight(x, y, 70, 0xff8a3d, 2.2);
      this.flashes.push({ x, y, radius: 48, ttl: 400, light });
    }

    for (const b of this.braziers) {
      if (b.lit) continue;
      const d = Phaser.Math.Distance.Between(x, y, b.x, b.y);
      if (d > radius + 10) continue;
      if (source === 'fire' || (source === 'weapon' && tier >= 1)) {
        this.lightBrazier(b);
      } else if (source === 'weapon' && this.hintCd <= 0) {
        this.hintCd = 2500;
        this.host.floatText(b.x, b.y - 18, 'Charge! [Space]', '#ffd27a');
      }
    }
  }

  public fireballTarget(originX: number, originY: number): { x: number; y: number } | null {
    let best: Brazier | null = null;
    let bestDist = 130;
    for (const b of this.braziers) {
      if (b.lit) continue;
      const d = Phaser.Math.Distance.Between(originX, originY, b.x, b.y);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best ? { x: best.x, y: best.y - 4 } : null;
  }

  private lightBrazier(b: Brazier): void {
    b.lit = true;
    b.sprite.anims.play('brazier-burn');
    b.light = this.host.scene.lights.addLight(b.x, b.y - 6, 118, 0xff9a40, 1.9);
    retroAudio.castFire();
    this.host.scene.cameras.main.shake(100, 0.003);
    this.host.floatText(b.x, b.y - 20, 'BRAZIER LIT!', '#ffb469');
    this.oil = Math.min(100, this.oil + 30);

    const litCount = this.braziers.filter((x) => x.lit).length;
    if (litCount < this.braziers.length) {
      this.host.message(
        `Brazier ${litCount}/${this.braziers.length} lit! Wraiths burn and become vulnerable in firelight.`,
        3200,
      );
    } else if (this.host.wavesCleared()) {
      this.openExit();
    } else {
      this.host.message('All braziers lit! Clear the remaining waves to unseal the northern stairs.', 3600);
    }
    this.host.refreshHud();
  }

  private openExit(): void {
    this.exitOpen = true;
    const x = CRYPT_EXIT_POS.col * TILE_SIZE + TILE_SIZE / 2;
    const y = CRYPT_EXIT_POS.row * TILE_SIZE + TILE_SIZE / 2;
    this.host.scene.lights.addLight(x, y, 90, 0xb48cff, 1.6);
    this.host.openPortal(
      x,
      y,
      'village_snow',
      'ALL BRAZIERS LIT! The northern crypt stairway unseals — a cold breeze blows in from Frosthollow above!',
    );
  }

  private isLit(x: number, y: number): boolean {
    for (const b of this.braziers) {
      if (b.lit && Phaser.Math.Distance.Between(x, y, b.x, b.y) < BRAZIER_SAFE_RADIUS) return true;
    }
    for (const f of this.flashes) {
      if (Phaser.Math.Distance.Between(x, y, f.x, f.y) < f.radius) return true;
    }
    return false;
  }

  private lanternRadius(): number {
    return 52 + this.oil * 0.68;
  }

  public onWavesCleared(): void {
    if (this.exitOpen) return;
    if (this.braziers.every((b) => b.lit)) {
      this.openExit();
    } else {
      this.host.message('Waves cleared! Light the remaining braziers to unseal the northern stairway.', 4200);
    }
  }

  public onEnemySpawned(enemy: EnemyEntity): void {
    if (enemy.kind === 'wraith') {
      // Wraiths glow faintly on their own; they are only revealed by light / cat eyes
      enemy.sprite.setAlpha(0.2);
      return;
    }
    // Skeletons & bats are swallowed by the darkness like everything else
    (enemy.sprite as unknown as { setLighting: (v: boolean) => unknown }).setLighting(true);
  }

  public objective(): { text: string; color: string } {
    if (this.exitOpen) return { text: 'STAIRS OPEN (North)', color: '#c792ff' };
    const lit = this.braziers.filter((b) => b.lit).length;
    return {
      text: `Braziers ${lit}/${this.braziers.length} · Oil ${Math.round(this.oil)}%`,
      color: this.oil < 25 ? '#ff8a6b' : '#ffcf7a',
    };
  }
}

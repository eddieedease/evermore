import Phaser from 'phaser';
import type { Direction, DogState, IngredientType } from '../types';
import { retroAudio } from '../audio/retroAudio';
import { GOUDVIS_STAND } from '../assets/goudvisSheet';
import { Breadcrumbs } from './Breadcrumbs';

export interface SniffSpot {
  id: number;
  x: number;
  y: number;
  ingredient: IngredientType;
  discovered: boolean;
  respawnTimer: number;
  mound: Phaser.GameObjects.Image;
}

/** Standing still this long makes Goudvis sit down. */
const SIT_AFTER_MS = 1800;

export interface CombatTarget {
  sprite: Phaser.Physics.Arcade.Sprite;
  hp: number;
  alive: boolean;
}

/**
 * Goudvis the cat, the hero's companion (code still says "dog", after Secret of Evermore):
 * - Smoothly follows the hero along a trail while keeping comfortable spacing
 * - Runs to hidden alchemy spots to sniff & dig them up when commanded
 * - Assists in combat by lunging at nearby enemies
 * - Can also be directly controlled when the player switches characters (Tab)
 */
export class DogCompanion {
  public readonly sprite: Phaser.Physics.Arcade.Sprite;
  public hp = 60;
  public maxHp = 60;
  public facing: Direction = 'down';
  public state: DogState = 'follow';

  private readonly scene: Phaser.Scene;
  private alertIcon: Phaser.GameObjects.Image;
  private targetSpot: SniffSpot | null = null;
  private digTimer = 0;
  private biteCooldown = 0;
  private invulnTimer = 0;
  private sniffSparkleTimer = 0;

  // Path-following & anti-stuck
  private readonly trail = new Breadcrumbs();
  private commandedSpeed = 0;
  private stuckSampleMs = 0;
  private stuckSampleX = 0;
  private stuckSampleY = 0;
  private stuckStrikes = 0;
  private attackSuppressMs = 0;

  // Animation
  private pounceMs = 0;
  private restMs = 0;

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.sprite = scene.physics.add.sprite(x, y, 'dog', GOUDVIS_STAND.down);
    this.sprite.setCollideWorldBounds(true);

    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(10, 8);
    body.setOffset(11, 15);

    this.alertIcon = scene.add.image(x, y - 17, 'fx-alert');
    this.alertIcon.setVisible(false);
    this.alertIcon.setDepth(9999);
  }

  public isInvulnerable(): boolean {
    return this.invulnTimer > 0;
  }

  public takeDamage(amount: number, fromX: number, fromY: number): boolean {
    if (this.invulnTimer > 0) return false;
    this.hp = Math.max(0, this.hp - amount);
    this.invulnTimer = 850;
    retroAudio.hurt();

    const angle = Phaser.Math.Angle.Between(
      fromX,
      fromY,
      this.sprite.x,
      this.sprite.y,
    );
    this.sprite.setVelocity(Math.cos(angle) * 110, Math.sin(angle) * 110);
    this.sprite.setTint(0xff7777);
    this.scene.time.delayedCall(140, () => {
      this.sprite.clearTint();
    });
    return true;
  }

  public heal(amount: number): void {
    this.hp = Math.min(this.maxHp, this.hp + amount);
  }

  public commandSniff(
    spots: SniffSpot[],
    originX: number,
    originY: number,
    onNoSpotNearby: () => void,
  ): boolean {
    let best: SniffSpot | null = null;
    let bestDist = 175;

    for (const spot of spots) {
      if (spot.discovered) continue;
      const d = Phaser.Math.Distance.Between(originX, originY, spot.x, spot.y);
      if (d < bestDist) {
        bestDist = d;
        best = spot;
      }
    }

    if (!best) {
      retroAudio.sniff();
      this.showAlertBrief(550);
      onNoSpotNearby();
      return false;
    }

    retroAudio.bark();
    this.targetSpot = best;
    this.state = 'sniff';
    this.digTimer = 0;
    this.showAlertBrief(900);
    return true;
  }

  private showAlertBrief(durationMs: number): void {
    this.alertIcon.setVisible(true);
    this.scene.time.delayedCall(durationMs, () => {
      if (this.state !== 'dig') {
        this.alertIcon.setVisible(false);
      }
    });
  }

  public setControlled(controlled: boolean): void {
    this.trail.clear();
    this.stuckStrikes = 0;
    if (controlled) {
      this.state = 'controlled';
      this.targetSpot = null;
      this.alertIcon.setVisible(false);
    } else if (this.state === 'controlled') {
      this.state = 'follow';
    }
  }

  public updateManual(vx: number, vy: number, dt: number): void {
    this.tickTimers(dt);
    this.move(vx, vy);
    this.updateAnimationFromVelocity(vx, vy);
    this.syncOverlay();
  }

  public updateAI(
    dt: number,
    hero: Phaser.Physics.Arcade.Sprite,
    enemies: CombatTarget[],
    onSpotDug: (spot: SniffSpot) => void,
    onBiteEnemy: (enemy: CombatTarget, dmg: number) => void,
    bossHeart?: { x: number; y: number; open: boolean } | null,
    onBiteBoss?: (dmg: number) => void,
  ): void {
    this.tickTimers(dt);

    // If dog is knocked out, stay curled up gently until healed or regenerated slowly
    if (this.hp <= 0) {
      this.move(0, 0);
      this.sprite.setAlpha(0.85);
      this.sprite.anims.play('dog-sleep', true);
      this.syncOverlay();
      return;
    }
    this.sprite.setAlpha(this.invulnTimer > 0 ? 0.72 : 1);

    // Hero's feet sit 3px lower than the cat's: shift so the footprints line up
    this.trail.record(hero.x, hero.y + 3);
    this.detectStuck(dt, hero);

    // 1. Digging state
    if (this.state === 'dig' && this.targetSpot) {
      this.move(0, 0);
      this.sprite.anims.play(this.facing === 'left' ? 'dog-dig-left' : 'dog-dig-right', true);
      this.digTimer += dt;
      this.sniffSparkleTimer += dt;
      if (this.sniffSparkleTimer >= 180) {
        this.sniffSparkleTimer = 0;
        this.spawnSniffMote(this.targetSpot.x, this.targetSpot.y, 0xffe484);
      }

      if (this.digTimer >= 700) {
        const dug = this.targetSpot;
        this.targetSpot = null;
        this.state = 'follow';
        this.alertIcon.setVisible(false);
        onSpotDug(dug);
      }
      this.syncOverlay();
      return;
    }

    // 2. Running to sniff target
    if (this.state === 'sniff' && this.targetSpot) {
      if (this.targetSpot.discovered) {
        this.targetSpot = null;
        this.state = 'follow';
      } else {
        const dist = Phaser.Math.Distance.Between(
          this.sprite.x,
          this.sprite.y,
          this.targetSpot.x,
          this.targetSpot.y,
        );
        if (dist <= 10) {
          this.state = 'dig';
          this.digTimer = 0;
          retroAudio.sniff();
          this.move(0, 0);
        } else {
          const speed = 108;
          const angle = Phaser.Math.Angle.Between(
            this.sprite.x,
            this.sprite.y,
            this.targetSpot.x,
            this.targetSpot.y,
          );
          const vx = Math.cos(angle) * speed;
          const vy = Math.sin(angle) * speed;
          this.move(vx, vy);
          this.updateAnimationFromVelocity(vx, vy);

          this.sniffSparkleTimer += dt;
          if (this.sniffSparkleTimer >= 220) {
            this.sniffSparkleTimer = 0;
            this.spawnSniffMote(this.sprite.x, this.sprite.y - 4, 0xc7f2ff);
          }
        }
        this.syncOverlay();
        return;
      }
    }

    // 3. Check if an enemy is threatening the hero nearby
    const distToHero = Phaser.Math.Distance.Between(
      this.sprite.x,
      this.sprite.y,
      hero.x,
      hero.y,
    );

    let closestEnemy: CombatTarget | null = null;
    let closestEnemyDist = 74;
    if (distToHero < 130 && this.attackSuppressMs <= 0) {
      for (const e of enemies) {
        if (!e.alive) continue;
        const dHero = Phaser.Math.Distance.Between(
          hero.x,
          hero.y,
          e.sprite.x,
          e.sprite.y,
        );
        if (dHero < closestEnemyDist) {
          closestEnemyDist = dHero;
          closestEnemy = e;
        }
      }
    }

    if (closestEnemy) {
      this.state = 'attack';
      const distToEnemy = Phaser.Math.Distance.Between(
        this.sprite.x,
        this.sprite.y,
        closestEnemy.sprite.x,
        closestEnemy.sprite.y,
      );
      if (distToEnemy <= 16) {
        this.move(0, 0);
        if (this.biteCooldown <= 0) {
          this.biteCooldown = 950;
          retroAudio.bark();
          this.pounce(closestEnemy.sprite.x);
          onBiteEnemy(closestEnemy, 9);
        }
      } else {
        const angle = Phaser.Math.Angle.Between(
          this.sprite.x,
          this.sprite.y,
          closestEnemy.sprite.x,
          closestEnemy.sprite.y,
        );
        const speed = 96;
        const vx = Math.cos(angle) * speed;
        const vy = Math.sin(angle) * speed;
        this.move(vx, vy);
        this.updateAnimationFromVelocity(vx, vy);
      }
      this.syncOverlay();
      return;
    }

    // 3b. In Boss Arena: if the Spider Boss's ribcage is open and no spiderling is closer, help bite the exposed heart!
    if (bossHeart && bossHeart.open && onBiteBoss && distToHero < 165) {
      const targetX = bossHeart.x;
      const targetY = bossHeart.y + 34;
      const distBoss = Phaser.Math.Distance.Between(
        this.sprite.x,
        this.sprite.y,
        targetX,
        targetY,
      );
      this.state = 'attack';
      if (distBoss <= 18) {
        this.move(0, 0);
        this.facing = 'up';
        if (this.biteCooldown <= 0) {
          this.biteCooldown = 950;
          retroAudio.bark();
          this.pounce();
          onBiteBoss(12);
        }
      } else {
        const angle = Phaser.Math.Angle.Between(
          this.sprite.x,
          this.sprite.y,
          targetX,
          targetY,
        );
        const vx = Math.cos(angle) * 102;
        const vy = Math.sin(angle) * 102;
        this.move(vx, vy);
        this.updateAnimationFromVelocity(vx, vy);
      }
      this.syncOverlay();
      return;
    }

    // 4. Default: faithful follow behavior
    this.state = 'follow';
    if (distToHero > 220) {
      // Far behind (e.g. after a portal or long detour): catch up instantly
      this.catchUp(hero);
    } else if (distToHero > 26) {
      const speed = distToHero > 75 ? 112 : 84;
      // Walk the hero's own footsteps so corners and walls never trap us
      const waypoint = this.trail.next(this.sprite.x, this.sprite.y) ?? hero;
      const angle = Phaser.Math.Angle.Between(
        this.sprite.x,
        this.sprite.y,
        waypoint.x,
        waypoint.y,
      );
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      this.move(vx, vy);
      this.updateAnimationFromVelocity(vx, vy);
    } else {
      this.move(0, 0);
      this.stopWalking();
    }

    this.syncOverlay();
  }

  /** Leap at something; without a target x, in the direction Goudvis is facing. */
  public pounce(targetX?: number, ms = 280): void {
    if (targetX !== undefined) this.facing = targetX < this.sprite.x ? 'left' : 'right';
    this.restMs = 0;
    // There is only side-view art for the leap
    if (this.facing !== 'left' && this.facing !== 'right') return;
    this.pounceMs = ms;
    this.sprite.anims.play(`dog-pounce-${this.facing}`);
  }

  /** Wait in place while the hero is talking. */
  public wait(dt: number): void {
    this.tickTimers(dt);
    this.move(0, 0);
    if (this.hp > 0) this.stopWalking();
    this.syncOverlay();
  }

  private tickTimers(dt: number): void {
    this.pounceMs = Math.max(0, this.pounceMs - dt);
    this.restMs += dt;
    if (this.biteCooldown > 0) this.biteCooldown = Math.max(0, this.biteCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.attackSuppressMs > 0) this.attackSuppressMs = Math.max(0, this.attackSuppressMs - dt);
  }

  private move(vx: number, vy: number): void {
    this.sprite.setVelocity(vx, vy);
    this.commandedSpeed = Math.hypot(vx, vy);
  }

  /**
   * Safety net: if we keep trying to walk but barely move (wedged on a wall
   * while chasing an enemy or a sniff spot), resolve it with a short hop.
   */
  private detectStuck(dt: number, hero: Phaser.Physics.Arcade.Sprite): void {
    this.stuckSampleMs += dt;
    if (this.stuckSampleMs < 300) return;
    this.stuckSampleMs = 0;

    const moved = Phaser.Math.Distance.Between(
      this.sprite.x,
      this.sprite.y,
      this.stuckSampleX,
      this.stuckSampleY,
    );
    this.stuckSampleX = this.sprite.x;
    this.stuckSampleY = this.sprite.y;

    if (this.commandedSpeed > 40 && moved < 5) {
      this.stuckStrikes += 1;
    } else {
      this.stuckStrikes = 0;
    }
    if (this.stuckStrikes < 3) return;
    this.stuckStrikes = 0;

    if (this.state === 'sniff' && this.targetSpot) {
      // Can't path to the spot: hop straight onto it and start digging
      this.sprite.setPosition(this.targetSpot.x, this.targetSpot.y);
      this.move(0, 0);
      this.spawnSniffMote(this.sprite.x, this.sprite.y, 0xfff3b0);
      return;
    }
    if (this.state === 'attack') {
      // Give up on an enemy we can't reach for a moment
      this.attackSuppressMs = 1800;
    }
    this.catchUp(hero);
  }

  private catchUp(hero: Phaser.Physics.Arcade.Sprite): void {
    const spot = this.trail.behindLeader(3) ?? { x: hero.x, y: hero.y };
    this.sprite.setPosition(spot.x, spot.y);
    this.move(0, 0);
    this.stuckSampleX = spot.x;
    this.stuckSampleY = spot.y;
    for (let i = 0; i < 3; i++) {
      this.spawnSniffMote(this.sprite.x, this.sprite.y, 0xfff3b0);
    }
  }

  private updateAnimationFromVelocity(vx: number, vy: number): void {
    if (Math.abs(vx) < 2 && Math.abs(vy) < 2) {
      this.stopWalking();
      return;
    }

    if (Math.abs(vx) > Math.abs(vy)) {
      this.facing = vx < 0 ? 'left' : 'right';
    } else {
      this.facing = vy < 0 ? 'up' : 'down';
    }
    this.restMs = 0;
    if (this.pounceMs > 0) return;
    this.sprite.anims.play(`dog-walk-${this.facing}`, true);
  }

  private stopWalking(): void {
    if (this.pounceMs > 0) return;
    if (this.restMs > SIT_AFTER_MS) {
      this.sprite.anims.play('dog-sit', true);
      return;
    }
    this.sprite.anims.stop();
    this.sprite.setFrame(GOUDVIS_STAND[this.facing]);
  }

  private spawnSniffMote(x: number, y: number, tint: number): void {
    const mote = this.scene.add.image(
      x + Phaser.Math.Between(-5, 5),
      y + Phaser.Math.Between(-4, 2),
      'fx-sparkle',
    );
    mote.setTint(tint);
    mote.setScale(0.75);
    mote.setDepth(this.sprite.y + 20);
    this.scene.tweens.add({
      targets: mote,
      y: mote.y - 12,
      alpha: 0,
      scale: 0.25,
      duration: 420,
      onComplete: () => mote.destroy(),
    });
  }

  private syncOverlay(): void {
    this.sprite.setDepth(this.sprite.y);
    this.alertIcon.setPosition(this.sprite.x, this.sprite.y - 17);
  }
}

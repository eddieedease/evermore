import Phaser from 'phaser';
import type { Direction, DogState, IngredientType } from '../types';
import { retroAudio } from '../audio/retroAudio';

export interface SniffSpot {
  id: number;
  x: number;
  y: number;
  ingredient: IngredientType;
  discovered: boolean;
  respawnTimer: number;
  mound: Phaser.GameObjects.Image;
}

export interface CombatTarget {
  sprite: Phaser.Physics.Arcade.Sprite;
  hp: number;
  alive: boolean;
}

/**
 * Loyal dog companion inspired by Secret of Evermore:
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

  constructor(scene: Phaser.Scene, x: number, y: number) {
    this.scene = scene;
    this.sprite = scene.physics.add.sprite(x, y, 'dog', 0);
    this.sprite.setCollideWorldBounds(true);

    const body = this.sprite.body as Phaser.Physics.Arcade.Body;
    body.setSize(10, 8);
    body.setOffset(3, 7);

    this.alertIcon = scene.add.image(x, y - 14, 'fx-alert');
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
    this.sprite.setVelocity(vx, vy);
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
      this.sprite.setVelocity(0, 0);
      this.sprite.setAlpha(0.55);
      this.syncOverlay();
      return;
    }
    this.sprite.setAlpha(this.invulnTimer > 0 ? 0.72 : 1);

    // 1. Digging state
    if (this.state === 'dig' && this.targetSpot) {
      this.sprite.setVelocity(0, 0);
      this.sprite.anims.play('dog-sniff', true);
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
          this.sprite.setVelocity(0, 0);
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
          this.sprite.setVelocity(vx, vy);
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
    if (distToHero < 130) {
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
        this.sprite.setVelocity(0, 0);
        if (this.biteCooldown <= 0) {
          this.biteCooldown = 950;
          retroAudio.bark();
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
        this.sprite.setVelocity(vx, vy);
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
        this.sprite.setVelocity(0, 0);
        this.facing = 'up';
        if (this.biteCooldown <= 0) {
          this.biteCooldown = 950;
          retroAudio.bark();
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
        this.sprite.setVelocity(vx, vy);
        this.updateAnimationFromVelocity(vx, vy);
      }
      this.syncOverlay();
      return;
    }

    // 4. Default: faithful follow behavior
    this.state = 'follow';
    if (distToHero > 220) {
      // Catch up teleport with sparkle if dog ever gets stuck behind trees/water
      this.sprite.setPosition(hero.x - 16, hero.y + 8);
      this.sprite.setVelocity(0, 0);
      this.spawnSniffMote(this.sprite.x, this.sprite.y, 0xfff3b0);
    } else if (distToHero > 26) {
      const speed = distToHero > 75 ? 112 : 84;
      const angle = Phaser.Math.Angle.Between(
        this.sprite.x,
        this.sprite.y,
        hero.x,
        hero.y,
      );
      const vx = Math.cos(angle) * speed;
      const vy = Math.sin(angle) * speed;
      this.sprite.setVelocity(vx, vy);
      this.updateAnimationFromVelocity(vx, vy);
    } else {
      this.sprite.setVelocity(0, 0);
      this.stopWalking();
    }

    this.syncOverlay();
  }

  private tickTimers(dt: number): void {
    if (this.biteCooldown > 0) this.biteCooldown = Math.max(0, this.biteCooldown - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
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
    this.sprite.anims.play(`dog-walk-${this.facing}`, true);
  }

  private stopWalking(): void {
    this.sprite.anims.stop();
    const idleFrameMap: Record<Direction, number> = {
      down: 0,
      up: 2,
      left: 4,
      right: 6,
    };
    this.sprite.setFrame(idleFrameMap[this.facing]);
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
    this.alertIcon.setPosition(this.sprite.x, this.sprite.y - 14);
  }
}

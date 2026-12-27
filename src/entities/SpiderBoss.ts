import Phaser from 'phaser';
import { retroAudio } from '../audio/retroAudio';

export interface VenomOrb {
  sprite: Phaser.Physics.Arcade.Image;
  vx: number;
  vy: number;
  life: number;
}

export interface BossHitResult {
  hit: boolean;
  critical: boolean;
  blocked: boolean;
  damageDealt: number;
  defeated: boolean;
}

/** Frames of boss-head; add 4 for the cracked, furious second half of the fight. */
const HEAD = { calm: 0, roar: 1, hurt: 2, sleep: 3 };
const ARM_RINGS = 9;

/**
 * Giant SNES-style Top-of-Screen Ribcage Spider Boss ("Pantser-Spin Thraxx")
 * Inspired by Secret of Evermore's iconic top-of-screen ribcage insect boss!
 */
export class SpiderBoss {
  public readonly name = 'ARMORED SPIDER THRAXX';
  public readonly x: number;
  public readonly y: number;
  public hp = 320;
  public maxHp = 320;
  public chestOpen = false;
  public defeated = false;

  public readonly heartX: number;
  public readonly heartY: number;

  private readonly scene: Phaser.Scene;
  private readonly shell: Phaser.GameObjects.Image;
  private readonly head: Phaser.GameObjects.Image;
  private readonly heart: Phaser.GameObjects.Image;
  private readonly ribLeft: Phaser.GameObjects.Image;
  private readonly ribRight: Phaser.GameObjects.Image;
  private readonly clawLeft: Phaser.GameObjects.Image;
  private readonly clawRight: Phaser.GameObjects.Image;
  /** Loose armour rings that connect each claw to its shoulder. */
  private readonly arms: Array<{ claw: Phaser.GameObjects.Image; side: number; rings: Phaser.GameObjects.Image[] }>;
  private bodyBlocker: Phaser.Physics.Arcade.Image;

  private chestTimer = 3600;
  private attackTimer = 2200;
  private venomTimer = 3800;
  private spiderlingTimer = 6500;
  private animTime = 0;
  /** Time left with its mouth open, or flinching. */
  private roarMs = 0;
  private hurtMs = 0;

  private clawBusy = false;
  private activeTelegraphs: Phaser.GameObjects.Image[] = [];
  public venomOrbs: VenomOrb[] = [];

  constructor(
    scene: Phaser.Scene,
    x: number,
    y: number,
    solids: Phaser.Physics.Arcade.StaticGroup,
  ) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this.heartX = x;
    this.heartY = y + 10;

    // Drawn by tools/draw_lair.py. Asleep until the fight starts.
    this.shell = scene.add.image(x, y, 'boss-shell', 0).setDepth(40);
    this.heart = scene.add.image(this.heartX, this.heartY, 'boss-heart', 0).setDepth(45);
    this.ribLeft = scene.add.image(x - 16, y + 10, 'boss-rib').setDepth(52);
    this.ribRight = scene.add.image(x + 16, y + 10, 'boss-rib').setFlipX(true).setDepth(52);
    this.head = scene.add.image(x, y - 22, 'boss-head', HEAD.sleep).setDepth(54);
    // Anchored so that the points of the claw are 24 below its position
    this.clawLeft = scene.add.image(x - 66, y + 36, 'boss-claw', 0).setOrigin(0.5, 40 / 64).setDepth(130);
    this.clawRight = scene.add.image(x + 66, y + 36, 'boss-claw', 0).setOrigin(0.5, 40 / 64).setFlipX(true).setDepth(130);
    this.arms = [this.clawLeft, this.clawRight].map((claw, i) => ({
      claw,
      side: i === 0 ? -1 : 1,
      rings: Array.from({ length: ARM_RINGS }, () => scene.add.image(x, y, 'boss-arm')),
    }));
    this.layoutArms();

    // Static collision bar so player & dog can stand right below the ribcage
    this.bodyBlocker = solids.create(x, y - 6) as Phaser.Physics.Arcade.Image;
    this.bodyBlocker.setVisible(false);
    this.bodyBlocker.setSize(216, 70);
    this.bodyBlocker.refreshBody();
  }

  public isPhase2(): boolean {
    return this.hp <= this.maxHp * 0.5;
  }

  public update(
    dt: number,
    targetX: number,
    targetY: number,
    onClawImpact: (ix: number, iy: number, radius: number, dmg: number) => void,
    onSpawnSpiderling: (sx: number, sy: number) => void,
    onChestStateChanged: (open: boolean) => void,
  ): void {
    if (this.defeated) return;

    this.animTime += dt;

    this.roarMs = Math.max(0, this.roarMs - dt);
    this.hurtMs = Math.max(0, this.hurtMs - dt);
    this.animate();

    if (!this.clawBusy) {
      const bob = Math.sin(this.animTime * 0.005) * 3;
      this.clawLeft.setPosition(this.x - 66, this.y + 36 + bob);
      this.clawRight.setPosition(this.x + 66, this.y + 36 - bob);
    }
    this.layoutArms();

    // 1. Ribcage Open / Close Cycle
    this.chestTimer -= dt;
    if (this.chestTimer <= 0) {
      if (!this.chestOpen) {
        this.openChest(onChestStateChanged);
      } else {
        this.closeChest(onChestStateChanged);
      }
    }

    // 2. Claw Slam Attack
    this.attackTimer -= dt;
    if (this.attackTimer <= 0 && !this.clawBusy) {
      this.attackTimer = this.isPhase2() ? 2500 : 3400;
      this.performClawSlam(targetX, targetY, onClawImpact);
    }

    // 3. Venom Volley
    this.venomTimer -= dt;
    if (this.venomTimer <= 0) {
      this.venomTimer = this.isPhase2() ? 3000 : 4200;
      this.fireVenomVolley(targetX, targetY);
    }

    // 4. Occasional Spiderling Reinforcements
    this.spiderlingTimer -= dt;
    if (this.spiderlingTimer <= 0) {
      this.spiderlingTimer = this.isPhase2() ? 7000 : 9500;
      const side = Math.random() < 0.5 ? -44 : 44;
      onSpawnSpiderling(this.x + side, this.y + 44);
    }

    // 5. Update active venom orbs
    for (let i = this.venomOrbs.length - 1; i >= 0; i--) {
      const orb = this.venomOrbs[i];
      orb.life -= dt;
      orb.sprite.x += (orb.vx * dt) / 1000;
      orb.sprite.y += (orb.vy * dt) / 1000;
      orb.sprite.setDepth(orb.sprite.y + 20);
      if (orb.life <= 0) {
        orb.sprite.destroy();
        this.venomOrbs.splice(i, 1);
      }
    }
  }

  /** Breathing, shifting legs, the beating heart and the look on its face. */
  private animate(): void {
    const furious = this.isPhase2();
    const breath = Math.round(Math.sin(this.animTime * 0.004) * 1.5);
    this.shell.setY(this.y + breath);
    this.shell.setFrame((Math.floor(this.animTime / (furious ? 130 : 220)) % 4) + (furious ? 4 : 0));
    this.head.setY(this.y - 22 + Math.round(Math.sin(this.animTime * 0.004 - 0.7) * 2) + (this.hurtMs > 0 ? 2 : 0));
    const mood = this.hurtMs > 0 ? HEAD.hurt : this.roarMs > 0 ? HEAD.roar : HEAD.calm;
    this.head.setFrame(mood + (furious ? 4 : 0));
    for (const part of [this.heart, this.ribLeft, this.ribRight]) part.setY(this.y + 10 + breath);

    // Lub-dub, faster once the heart lies open
    const beat = (this.animTime / (this.chestOpen ? 460 : 900)) % 1;
    this.heart.setFrame(beat < 0.16 ? 1 : beat < 0.3 ? 0 : beat < 0.42 ? 2 : 0);
    if (this.hurtMs <= 0) {
      if (this.chestOpen) this.heart.clearTint();
      else this.heart.setTint(0x7a5a70);
    }
  }

  /** Strings the rings along a curve from the shoulder to the top of the claw. */
  private layoutArms(): void {
    for (const { claw, side, rings } of this.arms) {
      claw.setDepth(Math.max(130, claw.y + 20));
      const sx = this.x + side * 38;
      const sy = this.y - 4;
      const ex = claw.x;
      const ey = claw.y - 34;
      // The elbow swings outwards when the claw reaches in, to keep the heart in view
      const mx = side > 0 ? Math.max((sx + ex) / 2 + 12, this.x + 78) : Math.min((sx + ex) / 2 - 12, this.x - 78);
      const my = Math.min(sy, ey) - 10;
      rings.forEach((ring, i) => {
        const t = i / (rings.length - 1);
        const u = 1 - t;
        ring.setPosition(
          Math.round(u * u * sx + 2 * u * t * mx + t * t * ex),
          Math.round(u * u * sy + 2 * u * t * my + t * t * ey),
        );
        ring.setDepth(claw.depth - 1);
      });
    }
  }

  private openChest(onChanged: (open: boolean) => void): void {
    this.chestOpen = true;
    this.roarMs = 700;
    this.chestTimer = this.isPhase2() ? 4500 : 5400;
    retroAudio.bossChestOpen();
    this.scene.cameras.main.shake(160, 0.005);

    this.scene.tweens.add({
      targets: this.ribLeft,
      x: this.x - 36,
      angle: -16,
      duration: 360,
      ease: 'Back.easeOut',
    });
    this.scene.tweens.add({
      targets: this.ribRight,
      x: this.x + 36,
      angle: 16,
      duration: 360,
      ease: 'Back.easeOut',
    });

    onChanged(true);
  }

  private closeChest(onChanged: (open: boolean) => void): void {
    this.chestOpen = false;
    this.chestTimer = this.isPhase2() ? 3400 : 4200;
    retroAudio.armorClink();

    this.scene.tweens.add({
      targets: this.ribLeft,
      x: this.x - 16,
      angle: 0,
      duration: 300,
      ease: 'Quad.easeIn',
    });
    this.scene.tweens.add({
      targets: this.ribRight,
      x: this.x + 16,
      angle: 0,
      duration: 300,
      ease: 'Quad.easeIn',
    });

    onChanged(false);
  }

  private performClawSlam(
    targetX: number,
    targetY: number,
    onImpact: (ix: number, iy: number, radius: number, dmg: number) => void,
  ): void {
    this.clawBusy = true;

    const useLeft = targetX <= this.x;
    const claw = useLeft ? this.clawLeft : this.clawRight;
    const homeX = useLeft ? this.x - 66 : this.x + 66;
    const homeY = this.y + 36;

    // Clamp target cleanly inside arena floor
    const slamX = Phaser.Math.Clamp(targetX, this.x - 125, this.x + 125);
    const slamY = Phaser.Math.Clamp(targetY, this.y + 52, this.y + 185);

    const telegraph = this.scene.add.image(slamX, slamY, 'fx-telegraph');
    telegraph.setDepth(5);
    telegraph.setAlpha(0.25);
    this.activeTelegraphs.push(telegraph);

    this.scene.tweens.add({
      targets: telegraph,
      alpha: 0.95,
      scaleX: 1.08,
      scaleY: 1.08,
      yoyo: true,
      repeat: 2,
      duration: 130,
    });

    // Wind-up: raise claw up above target
    this.scene.tweens.add({
      targets: claw,
      x: slamX,
      y: slamY - 46,
      duration: 460,
      ease: 'Sine.easeOut',
      onComplete: () => {
        if (this.defeated) {
          telegraph.destroy();
          return;
        }
        // Slam down!
        this.scene.tweens.add({
          targets: claw,
          y: slamY - 12,
          duration: 140,
          ease: 'Cubic.easeIn',
          onComplete: () => {
            telegraph.destroy();
            this.activeTelegraphs = this.activeTelegraphs.filter(
              (t) => t !== telegraph,
            );

            if (this.defeated) return;
            claw.setFrame(1);
            retroAudio.bossSlam();
            this.scene.cameras.main.shake(170, 0.007);

            // Dust / impact wave
            const wave = this.scene.add.image(slamX, slamY, 'fx-shockwave');
            wave.setTint(0xd8a8ff);
            wave.setScale(0.45);
            wave.setDepth(12);
            this.scene.tweens.add({
              targets: wave,
              scale: 1.1,
              alpha: 0,
              duration: 280,
              onComplete: () => wave.destroy(),
            });

            onImpact(slamX, slamY, 26, this.isPhase2() ? 18 : 14);

            // Pause briefly then retract claw
            this.scene.time.delayedCall(420, () => {
              if (this.defeated) return;
              claw.setFrame(0);
              this.scene.tweens.add({
                targets: claw,
                x: homeX,
                y: homeY,
                duration: 420,
                ease: 'Sine.easeInOut',
                onComplete: () => {
                  this.clawBusy = false;
                },
              });
            });
          },
        });
      },
    });
  }

  private fireVenomVolley(targetX: number, targetY: number): void {
    retroAudio.bossSpit();
    this.roarMs = 420;
    const baseAngle = Phaser.Math.Angle.Between(
      this.heartX,
      this.heartY + 14,
      targetX,
      targetY,
    );
    const spread = this.isPhase2()
      ? [-0.52, -0.26, 0, 0.26, 0.52]
      : [-0.34, 0, 0.34];
    const speed = this.isPhase2() ? 105 : 88;

    for (const offset of spread) {
      const a = baseAngle + offset;
      const orb = this.scene.physics.add.image(
        this.heartX,
        this.heartY + 16,
        'fx-venom',
      );
      orb.setDepth(140);
      this.venomOrbs.push({
        sprite: orb,
        vx: Math.cos(a) * speed,
        vy: Math.sin(a) * speed,
        life: 3200,
      });
    }
  }

  /**
   * Check whether a melee swing, charged shockwave, dog lunge, or fireball hits the boss!
   */
  public tryHit(
    hitX: number,
    hitY: number,
    radius: number,
    rawDamage: number,
    chargeTier: number,
  ): BossHitResult {
    if (this.defeated) {
      return { hit: false, critical: false, blocked: false, damageDealt: 0, defeated: false };
    }

    // Distance to center heart/chest zone (reachable from right below the boss!)
    const distHeart = Phaser.Math.Distance.Between(
      hitX,
      hitY,
      this.heartX,
      this.heartY + 26,
    );
    const distLeftClaw = Phaser.Math.Distance.Between(
      hitX,
      hitY,
      this.clawLeft.x,
      this.clawLeft.y + 12,
    );
    const distRightClaw = Phaser.Math.Distance.Between(
      hitX,
      hitY,
      this.clawRight.x,
      this.clawRight.y + 12,
    );

    const hitsCenter = distHeart <= radius + 30;
    const hitsClaw = distLeftClaw <= radius + 16 || distRightClaw <= radius + 16;

    if (!hitsCenter && !hitsClaw) {
      return { hit: false, critical: false, blocked: false, damageDealt: 0, defeated: false };
    }

    // Exposed glowing Heart hit!
    if (hitsCenter && this.chestOpen) {
      const dmg = Math.round(rawDamage * (chargeTier >= 2 ? 1.55 : 1.25));
      this.applyDamage(dmg, true);
      return {
        hit: true,
        critical: true,
        blocked: false,
        damageDealt: dmg,
        defeated: this.defeated,
      };
    }

    // Closed ribcage or armored claw hit:
    // Charged Level 2+ weapon attacks still chip armor AND force the ribcage open faster!
    if (chargeTier >= 2) {
      const chip = Math.max(6, Math.round(rawDamage * 0.45));
      this.chestTimer = Math.max(200, this.chestTimer - 1200);
      this.applyDamage(chip, false);
      return {
        hit: true,
        critical: false,
        blocked: false,
        damageDealt: chip,
        defeated: this.defeated,
      };
    }

    if (hitsClaw) {
      const clawChip = Math.max(4, Math.round(rawDamage * 0.35));
      this.chestTimer = Math.max(300, this.chestTimer - 500);
      this.applyDamage(clawChip, false);
      return {
        hit: true,
        critical: false,
        blocked: false,
        damageDealt: clawChip,
        defeated: this.defeated,
      };
    }

    // Uncharged hit on closed bone ribcage clinks off!
    retroAudio.armorClink();
    this.ribLeft.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.ribRight.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
    this.scene.time.delayedCall(90, () => {
      this.ribLeft.clearTint();
      this.ribRight.clearTint();
    });
    return {
      hit: true,
      critical: false,
      blocked: true,
      damageDealt: 0,
      defeated: false,
    };
  }

  private applyDamage(amount: number, toHeart: boolean): void {
    this.hp = Math.max(0, this.hp - amount);
    retroAudio.hit();

    if (toHeart) {
      this.hurtMs = 260;
      this.heart.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      this.shell.setTint(0xff9eb0);
      this.scene.cameras.main.shake(120, 0.006);
      this.scene.time.delayedCall(120, () => {
        if (!this.defeated) {
          this.heart.clearTint();
          this.shell.clearTint();
        }
      });
    } else {
      this.shell.setTint(0xffe0b2);
      this.scene.time.delayedCall(95, () => {
        if (!this.defeated) this.shell.clearTint();
      });
    }

    if (this.hp <= 0) {
      this.triggerDefeat();
    }
  }

  private triggerDefeat(): void {
    this.defeated = true;
    this.clearProjectiles();
    // Remove solid barrier so the player can walk north into Mossvale once the exit opens
    this.bodyBlocker.destroy();
    retroAudio.victoryFanfare();
    this.scene.cameras.main.shake(650, 0.01);

    // Burst explosions across the giant spider body
    for (let b = 0; b < 9; b++) {
      this.scene.time.delayedCall(b * 130, () => {
        const ex = this.x + Phaser.Math.Between(-75, 75);
        const ey = this.y + Phaser.Math.Between(-24, 34);
        retroAudio.enemyDefeat();
        for (let i = 0; i < 6; i++) {
          const sp = this.scene.add.image(ex, ey, 'fx-sparkle');
          sp.setTint(i % 2 === 0 ? 0xff7b29 : 0xffe875);
          sp.setScale(1.4);
          sp.setDepth(200);
          const a = (Math.PI * 2 * i) / 6;
          this.scene.tweens.add({
            targets: sp,
            x: ex + Math.cos(a) * 26,
            y: ey + Math.sin(a) * 26,
            alpha: 0,
            duration: 420,
            onComplete: () => sp.destroy(),
          });
        }
      });
    }

    // It sags, eyes shut, and fades away
    this.head.setFrame(HEAD.hurt + 4);
    this.heart.setFrame(0);
    this.scene.time.delayedCall(120, () => this.heart.setTint(0x7a5a70).setTintMode(Phaser.TintModes.MULTIPLY));
    const parts = this.parts();
    this.scene.tweens.killTweensOf(parts);
    this.scene.tweens.add({ targets: parts, y: '+=10', duration: 1100, ease: 'Bounce.easeOut' });
    this.scene.tweens.add({ targets: parts, alpha: 0, delay: 1000, duration: 800 });
  }

  private parts(): Phaser.GameObjects.Image[] {
    return [
      this.shell,
      this.head,
      this.heart,
      this.ribLeft,
      this.ribRight,
      this.clawLeft,
      this.clawRight,
      ...this.arms.flatMap((a) => a.rings),
    ];
  }

  public clearProjectiles(): void {
    for (const orb of this.venomOrbs) {
      orb.sprite.destroy();
    }
    this.venomOrbs = [];
    for (const t of this.activeTelegraphs) {
      t.destroy();
    }
    this.activeTelegraphs = [];
  }

  public destroy(): void {
    this.clearProjectiles();
    for (const part of this.parts()) part.destroy();
    this.bodyBlocker.destroy();
  }
}

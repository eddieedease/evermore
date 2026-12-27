import Phaser from 'phaser';
import { retroAudio } from '../audio/retroAudio';
import type { BossTarget } from '../zones/types';
import type { BossHitResult } from './SpiderBoss';

/** Frames of vorgrim-head; add 4 once the sun has been taken from him. */
const HEAD = { calm: 0, roar: 1, hurt: 2, stunned: 3 };
const HAND = { open: 0, fist: 1, cracked: 2, limp: 3 };

export const SUMMIT = { x: 176, y: 200, rx: 150, ry: 66 };
const CHEST_Y = 100;
const HEAD_HOME_Y = 52;
const HEAD_DOWN_Y = 150;
const ARMOR = 90;
/** Drawn above the darkness of the second act. */
export const OVER_DARK = 8600;

type HandState = 'idle' | 'hover' | 'lock' | 'drop' | 'stuck' | 'lift' | 'lane' | 'sweep' | 'limp';

interface Hand {
  side: -1 | 1;
  image: Phaser.GameObjects.Image;
  shadow: Phaser.GameObjects.Ellipse;
  state: HandState;
  t: number;
  x: number;
  /** Spot on the ground below the hand, and its height above that. */
  y: number;
  z: number;
  armor: number;
  marker: Phaser.GameObjects.Image | Phaser.GameObjects.Rectangle | null;
}

interface Drop {
  x: number;
  y: number;
  t: number;
  ring: Phaser.GameObjects.Image;
  icicle: Phaser.GameObjects.Image;
}

interface Shot {
  image: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
}

/** Everyone within the radius gets hurt. */
type Impact = (x: number, y: number, radius: number, damage: number) => void;

const NOTHING: BossHitResult = { hit: false, critical: false, blocked: false, damageDealt: 0, defeated: false };

/**
 * Vorgrim, the Sun Eater: a giant behind the summit with two hands of ice.
 * A fist that slams the ground sticks for a moment. Break both hands and his
 * head comes crashing down. The three acts are staged by SunSummitZone.
 */
export class Vorgrim implements BossTarget {
  public readonly name = 'VORGRIM, THE SUN EATER';
  public readonly maxHp = 1700;
  public hp = 1700;
  public defeated = false;
  /** 'dark' hunts Goudvis and cannot be hurt; 'still' only breathes. */
  public mode: 'still' | 'fight' | 'dark' = 'still';
  /** Set once Goudvis has the Sunstone: he rages, but every blow burns him. */
  public furious = false;

  private readonly body: Phaser.GameObjects.Sprite;
  private readonly sun: Phaser.GameObjects.Sprite;
  private readonly head: Phaser.GameObjects.Image;
  private readonly hands: Hand[];
  /** All you see of him in the dark: two cold fires. */
  private readonly eyes: Phaser.GameObjects.Ellipse[];
  private drops: Drop[] = [];
  private shots: Shot[] = [];
  private queue: Array<() => void> = [];
  private queueAt: number[] = [];
  private spikeRings: Phaser.GameObjects.Image[] = [];
  private time = 0;
  private nextAttack = 1200;
  private pattern = 0;
  private roarMs = 0;
  private hurtMs = 0;
  private stunMs = 0;
  private headY = HEAD_HOME_Y;
  private spiralMs = 0;
  private spiralTick = 0;

  constructor(
    private readonly scene: Phaser.Scene,
    private readonly impact: Impact,
  ) {
    this.body = scene.add.sprite(SUMMIT.x, 71, 'vorgrim-body', 0).setDepth(-30);
    this.body.anims.play('vorgrim-breathe');
    this.sun = scene.add.sprite(SUMMIT.x, CHEST_Y, 'vorgrim-sun', 0).setDepth(-29);
    this.sun.anims.play('vorgrim-sun-turn');
    this.head = scene.add.image(SUMMIT.x, HEAD_HOME_Y, 'vorgrim-head', HEAD.calm).setDepth(-18);
    this.eyes = [0x2b8fd8, 0xc8fbff].flatMap((color, core) =>
      [-1, 1].map((side) =>
        scene.add.ellipse(0, 0, core ? 4 : 9, core ? 4 : 7, color, core ? 1 : 0.6).setDepth(OVER_DARK).setData('dx', side * 11).setVisible(false),
      ),
    );
    this.hands = ([-1, 1] as const).map((side) => ({
      side,
      image: scene.add.image(0, 0, 'vorgrim-hand', HAND.open).setOrigin(0.5, 60 / 64).setFlipX(side > 0),
      shadow: scene.add.ellipse(0, 0, 46, 14, 0x0a0a20, 0.35).setDepth(-9),
      state: 'idle',
      t: 0,
      x: SUMMIT.x + side * 126,
      y: 142,
      z: 12,
      armor: ARMOR,
      marker: null,
    }));
    this.layout();
  }

  // --- what the rest of the game wants to know

  public get chestOpen(): boolean {
    return this.stunMs > 0;
  }

  public get heartX(): number {
    return SUMMIT.x;
  }

  public get heartY(): number {
    return this.stunMs > 0 ? HEAD_DOWN_Y + 14 : CHEST_Y;
  }

  public get status(): string {
    if (this.stunMs > 0) return 'HE IS DOWN — STRIKE!';
    if (this.hands.some((h) => h.state === 'stuck')) return 'FIST STUCK — HIT IT!';
    const broken = this.hands.filter((h) => h.armor <= 0).length;
    return broken ? 'ONE HAND BROKEN' : 'BREAK HIS HANDS';
  }

  /** Whatever a fireball should aim for. */
  public weakSpot(): { x: number; y: number } | null {
    if (this.stunMs > 0) return { x: SUMMIT.x, y: HEAD_DOWN_Y + 20 };
    const fist = this.hands.find((h) => h.state === 'stuck');
    return fist ? { x: fist.x, y: fist.y - 12 } : null;
  }

  // --- staging

  public roar(ms = 900): void {
    this.roarMs = ms;
    retroAudio.vorgrimRoar();
    this.scene.cameras.main.shake(ms * 0.7, 0.0028);
  }

  /** Drop everything he is doing. */
  public calm(mode: 'still' | 'fight' | 'dark'): void {
    this.mode = mode;
    this.nextAttack = mode === 'dark' ? 900 : 1400;
    this.pattern = 0;
    this.stunMs = 0;
    this.spiralMs = 0;
    this.dropPlans();
    for (const d of this.drops) this.removeDrop(d);
    this.drops = [];
    for (const s of this.shots) s.image.destroy();
    this.shots = [];
    for (const h of this.hands) {
      this.clearMarker(h);
      h.state = 'idle';
      h.armor = ARMOR;
    }
  }

  /** Goudvis has it. */
  public loseSun(): void {
    this.furious = true;
    this.sun.setVisible(false);
    this.hurtMs = 1400;
    this.flash(this.body, 160);
    this.flash(this.head, 160);
    this.hp = Math.min(this.hp, this.maxHp / 2);
  }

  /** Freezes over, cracks, and comes apart into snow. */
  public die(): void {
    this.calm('still');
    this.defeated = true;
    this.hurtMs = 99999;
    const parts = [this.body, this.head, ...this.hands.map((h) => h.image)];
    for (let i = 0; i < 16; i++) {
      this.scene.time.delayedCall(i * 170, () => {
        const x = SUMMIT.x + Phaser.Math.Between(-110, 110);
        const y = Phaser.Math.Between(30, 130);
        retroAudio.enemyDefeat();
        this.burst(x, y, i % 2 ? 0xffe27a : 0xbfe9ff, 9, 34);
        if (i % 4 === 0) this.flash(parts[i / 4], 90);
      });
    }
    this.scene.cameras.main.shake(2700, 0.0024);
    this.scene.tweens.add({ targets: parts, alpha: 0, delay: 1900, duration: 1100 });
    this.scene.tweens.add({ targets: this.hands.map((h) => h.shadow), alpha: 0, duration: 600 });
    for (let i = 0; i < 70; i++) {
      this.scene.time.delayedCall(1500 + i * 22, () => {
        const flake = this.scene.add.image(SUMMIT.x + Phaser.Math.Between(-125, 125), Phaser.Math.Between(20, 140), 'fx-flake').setDepth(500);
        this.scene.tweens.add({ targets: flake, y: flake.y - Phaser.Math.Between(30, 90), x: flake.x + Phaser.Math.Between(-20, 20), alpha: 0, duration: 1500, onComplete: () => flake.destroy() });
      });
    }
  }

  // --- the fight

  public update(dt: number, target: { x: number; y: number }): void {
    this.time += dt;
    this.roarMs = Math.max(0, this.roarMs - dt);
    this.hurtMs = Math.max(0, this.hurtMs - dt);
    if (!this.defeated) {
      if (this.mode !== 'still') this.think(dt, target);
      for (const h of this.hands) this.updateHand(h, dt, target);
      this.updateDrops(dt);
      this.updateShots(dt);
    }
    this.layout();
  }

  private think(dt: number, target: { x: number; y: number }): void {
    for (let i = this.queue.length - 1; i >= 0; i--) {
      this.queueAt[i] -= dt;
      if (this.queueAt[i] > 0) continue;
      const [run] = this.queue.splice(i, 1);
      this.queueAt.splice(i, 1);
      run();
    }
    if (this.stunMs > 0) {
      this.stunMs -= dt;
      if (this.stunMs <= 0) {
        this.stunMs = 0;
        for (const h of this.hands) {
          h.armor = ARMOR;
          h.state = 'idle';
        }
        this.roar(600);
        this.nextAttack = 1000;
      }
      return;
    }
    if (this.spiralMs > 0) this.updateSpiral(dt);

    const busy = this.spiralMs > 0 || this.queue.length > 0 || this.hands.some((h) => h.state !== 'idle' && h.state !== 'limp');
    if (busy) return;
    this.nextAttack -= dt;
    if (this.nextAttack > 0) return;

    const patterns = this.mode === 'dark'
      ? (['slam', 'rain'] as const)
      : this.furious
        ? (['double', 'spiral', 'slam', 'sweep', 'storm', 'breath', 'slam'] as const)
        : (['slam', 'rain', 'slam', 'breath', 'slam', 'sweep'] as const);
    const move = patterns[this.pattern++ % patterns.length];
    this.nextAttack = this.mode === 'dark' ? 700 : this.furious ? 520 : 850;
    const free = this.hands.filter((h) => h.armor > 0);
    const near = free.reduce((a, b) => (Math.abs(b.x - target.x) < Math.abs(a.x - target.x) ? b : a), free[0]);
    if (move === 'slam') this.start(near, 'hover');
    else if (move === 'double') {
      free.forEach((h, i) => this.later(i * 620, () => this.start(h, 'hover')));
    } else if (move === 'sweep') this.startSweep(near, target);
    else if (move === 'rain') this.rain(target, this.mode === 'dark' ? 5 : 8);
    else if (move === 'storm') {
      this.rain(target, 11);
      this.start(near, 'hover');
    } else if (move === 'breath') this.breath(target);
    else {
      this.roar(700);
      this.spiralMs = 3400;
      this.spiralTick = -600;
    }
  }

  private later(ms: number, run: () => void): void {
    this.queue.push(run);
    this.queueAt.push(ms);
  }

  private start(h: Hand | undefined, state: HandState): void {
    if (!h || h.armor <= 0) return;
    h.state = state;
    h.t = 0;
  }

  private startSweep(h: Hand, target: { y: number }): void {
    this.start(h, 'lane');
    h.y = Phaser.Math.Clamp(target.y + 8, SUMMIT.y - SUMMIT.ry + 14, SUMMIT.y + SUMMIT.ry + 6);
    h.marker = this.scene.add.rectangle(SUMMIT.x, h.y - 6, 310, 34, 0xff4b4b, 0.22).setStrokeStyle(1, 0xff6b6b, 0.8).setDepth(-8);
  }

  private updateHand(h: Hand, dt: number, target: { x: number; y: number }): void {
    h.t += dt;
    const ease = (rate: number) => Math.min(1, dt * rate);
    const homeX = SUMMIT.x + h.side * 126;
    const dark = this.mode === 'dark';
    switch (h.state) {
      case 'idle':
      case 'limp':
        h.x = Phaser.Math.Linear(h.x, homeX, ease(0.006));
        h.y = Phaser.Math.Linear(h.y, h.state === 'limp' ? 150 : 142, ease(0.006));
        h.z = Phaser.Math.Linear(h.z, h.state === 'limp' ? 0 : 12 + Math.sin(this.time * 0.003 + h.side) * 4, ease(0.008));
        break;
      case 'hover': {
        // Follows its prey, then stops: that is the moment to run
        h.x = Phaser.Math.Linear(h.x, target.x, ease(0.007));
        h.y = Phaser.Math.Linear(h.y, target.y + 6, ease(0.007));
        h.z = Phaser.Math.Linear(h.z, 66, ease(0.008));
        if (h.t < (this.furious ? 760 : 1000)) break;
        h.state = 'lock';
        h.t = 0;
        h.marker = this.scene.add.image(h.x, h.y - 4, 'fx-telegraph').setScale(1.7).setDepth(dark ? OVER_DARK : -8);
        break;
      }
      case 'lock':
        h.z = 66 + Math.sin(h.t * 0.06) * 2;
        h.marker?.setAlpha(0.55 + Math.sin(h.t * 0.03) * 0.4);
        if (h.t < (dark ? 620 : this.furious ? 380 : 470)) break;
        h.state = 'drop';
        h.t = 0;
        break;
      case 'drop':
        h.z = Math.max(0, 66 * (1 - (h.t / 110) ** 2));
        if (h.z > 0) break;
        this.clearMarker(h);
        h.state = 'stuck';
        h.t = 0;
        retroAudio.bossSlam();
        this.scene.cameras.main.shake(190, 0.0036);
        this.ring(h.x, h.y - 4, 0xbfe9ff, 1.5);
        this.impact(h.x, h.y - 6, 27, 20);
        if (this.furious) this.spikes(h.x, h.y - 4);
        break;
      case 'stuck':
        h.z = 0;
        if (h.t < (dark ? 700 : this.furious ? 1500 : 1800)) break;
        h.state = 'idle';
        break;
      case 'lane': {
        h.x = Phaser.Math.Linear(h.x, SUMMIT.x + h.side * 158, ease(0.01));
        h.z = Phaser.Math.Linear(h.z, 6, ease(0.01));
        h.marker?.setAlpha(0.6 + Math.sin(h.t * 0.02) * 0.4);
        if (h.t < 950) break;
        this.clearMarker(h);
        h.state = 'sweep';
        h.t = 0;
        retroAudio.chargeRelease(3);
        break;
      }
      case 'sweep': {
        const before = h.x;
        h.x = SUMMIT.x + h.side * (158 - 316 * Math.min(1, h.t / 820));
        h.z = 0;
        this.impact((before + h.x) / 2, h.y - 6, 21, 18);
        if (Math.floor(h.t / 40) !== Math.floor((h.t - dt) / 40)) this.burst(h.x + h.side * 14, h.y, 0xeaf6ff, 2, 14);
        if (h.t >= 820) h.state = 'idle';
        break;
      }
      default:
        break;
    }
  }

  private rain(target: { x: number; y: number }, count: number): void {
    this.roarMs = 500;
    retroAudio.bossSpit();
    for (let i = 0; i < count; i++) {
      this.later(i * 130, () => {
        let { x, y } = target;
        if (i % 3 !== 0) {
          const a = Math.random() * Math.PI * 2;
          const r = Math.sqrt(Math.random());
          x = SUMMIT.x + Math.cos(a) * r * SUMMIT.rx;
          y = SUMMIT.y + Math.sin(a) * r * SUMMIT.ry;
        }
        const depth = this.mode === 'dark' ? OVER_DARK : -8;
        this.drops.push({
          x,
          y,
          t: 0,
          ring: this.scene.add.image(x, y, 'fx-telegraph').setScale(0.8).setAlpha(0.8).setDepth(depth),
          icicle: this.scene.add.image(x, y - 220, 'fx-bigicicle').setOrigin(0.5, 1).setDepth(y + 10),
        });
      });
    }
  }

  private updateDrops(dt: number): void {
    this.drops = this.drops.filter((d) => {
      d.t += dt;
      d.ring.setAlpha(0.6 + Math.sin(d.t * 0.025) * 0.35);
      d.icicle.setY(d.y - 220 * (1 - Phaser.Math.Clamp((d.t - 640) / 240, 0, 1)));
      if (d.t < 880) return true;
      this.burst(d.x, d.y, 0xbfe9ff, 5, 16);
      this.impact(d.x, d.y, 14, 14);
      this.removeDrop(d);
      return false;
    });
  }

  private removeDrop(d: Drop): void {
    d.ring.destroy();
    d.icicle.destroy();
  }

  /** Fans of icicles, every other one shifted so there is always a gap. */
  private breath(target: { x: number; y: number }): void {
    this.roar(500);
    for (let volley = 0; volley < (this.furious ? 5 : 4); volley++) {
      this.later(650 + volley * 460, () => {
        this.roarMs = 260;
        retroAudio.bossSpit();
        const aim = Phaser.Math.Angle.Between(SUMMIT.x, HEAD_HOME_Y + 36, target.x, target.y);
        for (let i = -2; i <= 2; i++) this.shoot(aim + (i + (volley % 2) / 2) * 0.27, 92);
      });
    }
  }

  private updateSpiral(dt: number): void {
    this.spiralMs -= dt;
    this.spiralTick += dt;
    if (this.spiralTick < 150) return;
    this.spiralTick = 0;
    this.roarMs = 200;
    const swing = Math.sin(this.spiralMs * 0.0034) * 1.25;
    this.shoot(Math.PI / 2 + swing, 84);
    this.shoot(Math.PI / 2 - swing, 84);
  }

  private shoot(angle: number, speed: number): void {
    const image = this.scene.add.image(SUMMIT.x, HEAD_HOME_Y + 36, 'fx-icicle').setRotation(angle).setDepth(400);
    this.shots.push({ image, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life: 3600 });
  }

  private updateShots(dt: number): void {
    this.shots = this.shots.filter((s) => {
      s.life -= dt;
      s.image.x += (s.vx * dt) / 1000;
      s.image.y += (s.vy * dt) / 1000;
      this.impact(s.image.x, s.image.y, 8, 12);
      if (s.life > 0 && s.image.y < 310) return true;
      s.image.destroy();
      return false;
    });
  }

  /** Four ice spikes erupt around a furious fist, one beat after it lands. */
  private spikes(x: number, y: number): void {
    for (const [dx, dy] of [[-44, 0], [44, 0], [0, 32], [0, -32]]) {
      const [sx, sy] = [x + dx, y + dy];
      const ring = this.scene.add.image(sx, sy, 'fx-telegraph').setScale(0.7).setDepth(-8);
      this.spikeRings.push(ring);
      this.later(420, () => {
        ring.destroy();
        const spike = this.scene.add.sprite(sx, sy + 5, 'fx-spike', 0).setOrigin(0.5, 1).setDepth(sy);
        spike.anims.play('spike-rise');
        this.impact(sx, sy, 14, 14);
        this.scene.tweens.add({ targets: spike, alpha: 0, delay: 500, duration: 250, onComplete: () => spike.destroy() });
      });
    }
  }

  public tryHit(hitX: number, hitY: number, radius: number, rawDamage: number): BossHitResult {
    if (this.defeated || this.mode !== 'fight') return NOTHING;
    const power = rawDamage * (this.furious ? 1.4 : 1);
    if (this.stunMs > 0) {
      if (Phaser.Math.Distance.Between(hitX, hitY, SUMMIT.x, HEAD_DOWN_Y + 20) > radius + 28) return NOTHING;
      this.hurtMs = 160;
      this.flash(this.head, 80);
      this.scene.cameras.main.shake(110, 0.002);
      return this.damage(power * 1.25, true);
    }
    const fist = this.hands.find(
      (h) => h.state === 'stuck' && Phaser.Math.Distance.Between(hitX, hitY, h.x, h.y - 12) <= radius + 22,
    );
    if (!fist) return NOTHING;
    fist.armor -= rawDamage;
    this.flash(fist.image, 80);
    if (fist.armor <= 0) {
      fist.state = 'limp';
      retroAudio.weaponLevelUp();
      this.burst(fist.x, fist.y - 16, 0xbfe9ff, 12, 36);
      if (this.hands.every((h) => h.armor <= 0)) this.collapse();
    }
    return this.damage(power * 0.6, false);
  }

  /** Forget what was coming, warning rings included. */
  private dropPlans(): void {
    this.queue = [];
    this.queueAt = [];
    for (const ring of this.spikeRings) ring.destroy();
    this.spikeRings = [];
  }

  private collapse(): void {
    this.dropPlans();
    this.spiralMs = 0;
    this.stunMs = this.furious ? 4800 : 5600;
    retroAudio.vorgrimRoar();
    this.scene.time.delayedCall(260, () => {
      if (this.stunMs <= 0) return;
      retroAudio.bossSlam();
      this.scene.cameras.main.shake(320, 0.0048);
      this.ring(SUMMIT.x, HEAD_DOWN_Y + 36, 0xffffff, 2.2);
    });
  }

  private damage(amount: number, critical: boolean): BossHitResult {
    // The first half ends when he puts out the sun, not before
    const floor = this.furious ? 0 : this.maxHp / 2;
    const dealt = Math.round(amount);
    this.hp = Math.max(floor, this.hp - dealt);
    retroAudio.hit();
    return { hit: true, critical, blocked: false, damageDealt: dealt, defeated: this.hp <= 0 };
  }

  // --- looks

  private layout(): void {
    const breath = Math.sin(this.time * 0.0022);
    const down = this.stunMs > 0;
    this.headY = Phaser.Math.Linear(this.headY, down ? HEAD_DOWN_Y : HEAD_HOME_Y + breath * 3, down ? 0.22 : 0.09);
    const shiver = this.defeated ? Phaser.Math.Between(-1, 1) : 0;
    this.body.setPosition(SUMMIT.x + shiver, 71 + Math.round(breath * 1.5));
    this.sun.setPosition(SUMMIT.x, CHEST_Y + Math.round(breath * 1.5));
    this.head.setPosition(SUMMIT.x + shiver, Math.round(this.headY));
    this.head.setDepth(this.headY > 100 ? HEAD_DOWN_Y + 30 : -18);
    const mood = down ? HEAD.stunned : this.hurtMs > 0 ? HEAD.hurt : this.roarMs > 0 ? HEAD.roar : HEAD.calm;
    this.head.setFrame(mood + (this.furious ? 4 : 0));
    const blink = Math.sin(this.time * 0.0013) > 0.985;
    for (const eye of this.eyes) {
      eye.setVisible(this.mode === 'dark' && !blink).setPosition(this.head.x + (eye.getData('dx') as number), this.head.y);
    }
    for (const h of this.hands) {
      const broken = h.armor <= 0;
      const open = h.state === 'idle' || h.state === 'lane' || h.state === 'sweep';
      h.image.setFrame(broken ? HAND.limp : open ? HAND.open : h.armor < ARMOR ? HAND.cracked : HAND.fist);
      h.image.setPosition(Math.round(h.x), Math.round(h.y - h.z)).setDepth(h.state === 'idle' ? 130 : h.y);
      h.shadow.setPosition(h.x, h.y - 2).setScale(1 - h.z / 160);
      if (this.mode !== 'still' || !this.defeated) h.image.setTint(broken ? 0x8890b8 : 0xffffff);
    }
  }

  private flash(part: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite | undefined, ms: number): void {
    if (!part) return;
    const white = this.scene.add.image(part.x, part.y, part.texture.key, part.frame.name);
    white.setOrigin(part.originX, part.originY).setFlipX(part.flipX).setDepth(part.depth + 0.5);
    white.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL).setAlpha(0.85);
    this.scene.time.delayedCall(ms, () => white.destroy());
  }

  private clearMarker(h: Hand): void {
    h.marker?.destroy();
    h.marker = null;
  }

  private ring(x: number, y: number, tint: number, scale: number): void {
    const wave = this.scene.add.image(x, y, 'fx-shockwave').setTint(tint).setScale(0.4, 0.26).setDepth(12);
    this.scene.tweens.add({ targets: wave, scaleX: scale, scaleY: scale * 0.65, alpha: 0, duration: 380, onComplete: () => wave.destroy() });
  }

  private burst(x: number, y: number, tint: number, count: number, reach: number): void {
    for (let i = 0; i < count; i++) {
      const sp = this.scene.add.image(x, y, 'fx-sparkle').setTint(tint).setDepth(y + 40);
      const a = (Math.PI * 2 * i) / count + Math.random();
      this.scene.tweens.add({ targets: sp, x: x + Math.cos(a) * reach, y: y + Math.sin(a) * reach * 0.8, alpha: 0, scale: 0.3, duration: 480, onComplete: () => sp.destroy() });
    }
  }
}

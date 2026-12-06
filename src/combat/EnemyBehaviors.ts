import Phaser from 'phaser';
import type { EnemyEntity } from '../zones/types';
import type { EnemySpec } from './enemyCatalog';
import type { EnemyProjectiles } from './Projectiles';
import { retroAudio } from '../audio/retroAudio';

export interface BehaviorContext {
  scene: Phaser.Scene;
  /** Who the enemies are hunting (the active character). */
  target: { x: number; y: number };
  projectiles: EnemyProjectiles;
  /** Area damage to hero & cat (golem slam). */
  slamAt(x: number, y: number, radius: number, damage: number): void;
}

function ensureAi(e: EnemyEntity, mode: string) {
  if (!e.ai) e.ai = { mode, timer: 0, dirX: 0, dirY: 0, cooldown: Phaser.Math.Between(400, 1400) };
  return e.ai;
}

function moveToward(e: EnemyEntity, x: number, y: number, speed: number): void {
  const a = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, x, y);
  e.sprite.setVelocity(Math.cos(a) * speed, Math.sin(a) * speed);
  e.sprite.setFlipX(Math.cos(a) < 0);
}

function showMarker(e: EnemyEntity, scene: Phaser.Scene): void {
  const ai = e.ai!;
  if (!ai.marker) {
    ai.marker = scene.add.image(e.sprite.x, e.sprite.y - 14, 'fx-alert');
    ai.marker.setDepth(9998);
  }
  ai.marker.setVisible(true);
  ai.marker.setPosition(e.sprite.x, e.sprite.y - e.sprite.displayHeight / 2 - 6);
}

function hideMarker(e: EnemyEntity): void {
  e.ai?.marker?.setVisible(false);
}

export function destroyBehaviorFx(e: EnemyEntity): void {
  e.ai?.marker?.destroy();
  if (e.ai) e.ai.marker = null;
}

/** Runs the archetype AI. Returns false for 'chase'/'custom' (handled elsewhere). */
export function updateBehavior(e: EnemyEntity, spec: EnemySpec, dt: number, ctx: BehaviorContext): boolean {
  switch (spec.behavior) {
    case 'charger':
      updateCharger(e, spec, dt, ctx);
      return true;
    case 'shooter':
      updateShooter(e, spec, dt, ctx);
      return true;
    case 'swooper':
      updateSwooper(e, dt, ctx);
      return true;
    case 'slammer':
      updateSlammer(e, spec, dt, ctx);
      return true;
    default:
      return false;
  }
}

/** Approach → stop & flash (telegraph) → straight dash → recover. */
function updateCharger(e: EnemyEntity, spec: EnemySpec, dt: number, ctx: BehaviorContext): void {
  const ai = ensureAi(e, 'approach');
  const { target } = ctx;
  const dist = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, target.x, target.y);
  ai.cooldown = Math.max(0, ai.cooldown - dt);
  ai.timer -= dt;

  switch (ai.mode) {
    case 'approach':
      moveToward(e, target.x, target.y, e.speed);
      if (dist < 86 && ai.cooldown <= 0) {
        ai.mode = 'windup';
        ai.timer = 520;
        e.sprite.setVelocity(0, 0);
      }
      break;
    case 'windup': {
      e.sprite.setVelocity(0, 0);
      showMarker(e, ctx.scene);
      // Flash red while revving up
      const flash = Math.floor(ai.timer / 80) % 2 === 0;
      if (flash) e.sprite.setTint(0xff5a4a);
      else if (spec.tint !== undefined) e.sprite.setTint(spec.tint);
      else e.sprite.clearTint();
      if (ai.timer <= 0) {
        const a = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, target.x, target.y);
        ai.dirX = Math.cos(a);
        ai.dirY = Math.sin(a);
        ai.mode = 'dash';
        ai.timer = 460;
        hideMarker(e);
        if (spec.tint !== undefined) e.sprite.setTint(spec.tint);
        else e.sprite.clearTint();
        retroAudio.swing(true);
      }
      break;
    }
    case 'dash':
      e.sprite.setVelocity(ai.dirX * e.speed * 3.4, ai.dirY * e.speed * 3.4);
      e.sprite.setFlipX(ai.dirX < 0);
      if (ai.timer <= 0) {
        ai.mode = 'recover';
        ai.timer = 700;
      }
      break;
    default: // recover
      e.sprite.setVelocity(e.sprite.body!.velocity.x * 0.9, e.sprite.body!.velocity.y * 0.9);
      if (ai.timer <= 0) {
        ai.mode = 'approach';
        ai.cooldown = Phaser.Math.Between(900, 1500);
      }
  }
}

/** Keeps its distance (or stays rooted) and fires a fan of projectiles. */
function updateShooter(e: EnemyEntity, spec: EnemySpec, dt: number, ctx: BehaviorContext): void {
  const ai = ensureAi(e, 'idle');
  const p = spec.projectile!;
  const { target } = ctx;
  const dist = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, target.x, target.y);
  const angle = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, target.x, target.y);
  ai.cooldown -= dt;

  if (spec.rooted) {
    e.sprite.setVelocity(0, 0);
  } else if (dist < 70) {
    e.sprite.setVelocity(-Math.cos(angle) * e.speed, -Math.sin(angle) * e.speed);
  } else if (dist > 125) {
    moveToward(e, target.x, target.y, e.speed);
  } else {
    // strafe sideways while reloading
    const side = Math.sin(ai.timer * 0.002) > 0 ? 1 : -1;
    ai.timer += dt;
    e.sprite.setVelocity(-Math.sin(angle) * e.speed * 0.6 * side, Math.cos(angle) * e.speed * 0.6 * side);
  }

  // Short tell before firing
  if (ai.cooldown < 260 && ai.cooldown > 0 && dist <= p.range) {
    e.sprite.setTint(0xffffff);
  }
  if (ai.cooldown <= 0 && dist <= p.range) {
    ai.cooldown = p.cooldownMs + Phaser.Math.Between(-250, 250);
    if (spec.tint !== undefined) e.sprite.setTint(spec.tint);
    else e.sprite.clearTint();
    const fan = p.spread;
    for (let i = 0; i < fan; i++) {
      const offset = fan === 1 ? 0 : (i - (fan - 1) / 2) * 0.3;
      ctx.projectiles.fire(e.sprite.x, e.sprite.y - 2, angle + offset, p.speed, p.texture, p.damage, p.slowMs ?? 0, p.tint);
    }
    retroAudio.bossSpit();
  } else if (ai.cooldown <= 0) {
    ai.cooldown = 300;
  }
}

/** Circles around the target, then dives straight through. */
function updateSwooper(e: EnemyEntity, dt: number, ctx: BehaviorContext): void {
  const ai = ensureAi(e, 'orbit');
  const { target } = ctx;
  ai.timer -= dt;

  if (ai.mode === 'orbit') {
    if (ai.cooldown > 0) {
      // first frame: random orbit start and a grace period before the first dive
      ai.cooldown = 0;
      ai.dirX = Math.random() * Math.PI * 2;
      ai.timer = Phaser.Math.Between(1600, 2800);
    }
    ai.dirX += dt * 0.0026; // orbit angle
    const r = 46 + Math.sin(ai.dirX * 3) * 10;
    const gx = target.x + Math.cos(ai.dirX) * r;
    const gy = target.y + Math.sin(ai.dirX) * r * 0.7;
    moveToward(e, gx, gy, e.speed * 1.3);
    if (ai.timer <= 0) {
      const a = Phaser.Math.Angle.Between(e.sprite.x, e.sprite.y, target.x, target.y);
      ai.mode = 'dive';
      ai.timer = 520;
      ai.dirY = a;
      e.sprite.setTint(0xff8080);
    }
  } else {
    e.sprite.setVelocity(Math.cos(ai.dirY) * e.speed * 2.6, Math.sin(ai.dirY) * e.speed * 2.6);
    if (ai.timer <= 0) {
      ai.mode = 'orbit';
      ai.timer = Phaser.Math.Between(1600, 2800);
      e.sprite.clearTint();
    }
  }
}

/** Slow walker; when close it telegraphs a ground slam with an area of effect. */
function updateSlammer(e: EnemyEntity, spec: EnemySpec, dt: number, ctx: BehaviorContext): void {
  const ai = ensureAi(e, 'walk');
  const { target, scene } = ctx;
  const dist = Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, target.x, target.y);
  ai.cooldown = Math.max(0, ai.cooldown - dt);
  ai.timer -= dt;

  if (ai.mode === 'walk') {
    moveToward(e, target.x, target.y, e.speed);
    if (dist < 34 && ai.cooldown <= 0) {
      ai.mode = 'windup';
      ai.timer = 820;
      e.sprite.setVelocity(0, 0);
      const ring = scene.add.image(e.sprite.x, e.sprite.y + 6, 'fx-telegraph');
      ring.setScale(1.8, 2.4);
      ring.setDepth(e.sprite.y - 2);
      ring.setAlpha(0.5);
      ai.marker = ring;
      scene.tweens.add({ targets: ring, alpha: 1, duration: 180, yoyo: true, repeat: 2 });
    }
  } else if (ai.mode === 'windup') {
    e.sprite.setVelocity(0, 0);
    e.sprite.setTint(Math.floor(ai.timer / 100) % 2 === 0 ? 0x9fe8ff : spec.tint ?? 0xffffff);
    if (ai.timer <= 0) {
      ai.marker?.destroy();
      ai.marker = null;
      e.sprite.clearTint();
      ctx.slamAt(e.sprite.x, e.sprite.y + 6, 32, Math.round(e.damage * 1.5));
      const wave = scene.add.image(e.sprite.x, e.sprite.y + 6, 'fx-shockwave');
      wave.setTint(0x9fe8ff);
      wave.setScale(0.4);
      wave.setDepth(e.sprite.y + 30);
      scene.tweens.add({ targets: wave, scale: 1.5, alpha: 0, duration: 340, onComplete: () => wave.destroy() });
      scene.cameras.main.shake(160, 0.006);
      retroAudio.bossSlam();
      ai.mode = 'recover';
      ai.timer = 600;
    }
  } else {
    e.sprite.setVelocity(0, 0);
    if (ai.timer <= 0) {
      ai.mode = 'walk';
      ai.cooldown = 2000;
    }
  }
}

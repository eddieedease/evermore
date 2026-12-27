import Phaser from 'phaser';
import type { EnemyEntity, EnemyKind } from '../zones/types';
import { ENEMY_CATALOG, type EnemySpec } from './enemyCatalog';

/**
 * Picks each enemy's animation from what it is doing. The strips come from
 * tools/draw_enemies.py and face right: 0-3 move, 4 wind-up, 5-6 attack, 7 hurt.
 */
type Pose = 'move' | 'windup' | 'attack' | 'hurt';

const HURT_FRAME = 7;
/** Creatures that only bite start snapping from this close. */
const BITE_RANGE = 28;

export const enemyTexture = (kind: EnemyKind): string => `enemy-${kind}`;

export function createEnemyAnimations(scene: Phaser.Scene): void {
  for (const [name, spec] of Object.entries(ENEMY_CATALOG)) {
    const kind = name as EnemyKind;
    const anim = (pose: Pose, frames: number[], frameRate: number) =>
      scene.anims.create({
        key: `${kind}-${pose}`,
        frames: scene.anims.generateFrameNumbers(enemyTexture(kind), { frames }),
        frameRate,
        repeat: -1,
      });
    // Biters have no separate wind-up, so it is part of their attack
    const bites = spec.behavior === 'chase' || kind === 'wraith';
    anim('move', [0, 1, 2, 3], spec.fps);
    anim('windup', [4], 1);
    anim('attack', bites ? [4, 5, 6, 6] : [5, 6], bites ? 8 : 9);
    anim('hurt', [HURT_FRAME], 1);
  }
}

function poseOf(e: EnemyEntity, spec: EnemySpec, distance: number): Pose {
  if (e.knockbackTimer > 0) return 'hurt';
  if ((e.attackPoseMs ?? 0) > 0) return 'attack';
  if (e.kind === 'wisp') return (e.attackTimer ?? 9999) < 350 && distance < 150 ? 'windup' : 'move';
  switch (spec.behavior) {
    case 'charger':
      return e.ai?.mode === 'windup' ? 'windup' : e.ai?.mode === 'dash' ? 'attack' : 'move';
    case 'swooper':
      return e.ai?.mode === 'dive' ? 'attack' : 'move';
    case 'slammer':
      return e.ai?.mode === 'windup' ? 'windup' : e.ai?.mode === 'recover' ? 'attack' : 'move';
    case 'shooter':
      return e.ai && e.ai.cooldown < 350 && distance <= spec.projectile!.range ? 'windup' : 'move';
    default:
      return distance < BITE_RANGE ? 'attack' : 'move';
  }
}

export function animateEnemy(e: EnemyEntity, spec: EnemySpec, target: { x: number; y: number }, dt: number): void {
  if (e.attackPoseMs) e.attackPoseMs = Math.max(0, e.attackPoseMs - dt);
  const pose = poseOf(e, spec, Phaser.Math.Distance.Between(e.sprite.x, e.sprite.y, target.x, target.y));
  e.sprite.anims.play(`${e.kind}-${pose}`, true);

  // Look where it is going, or at its prey; a hit never turns it around
  if (pose === 'hurt') return;
  const vx = e.sprite.body!.velocity.x;
  const charging = e.ai?.mode === 'dash' || e.ai?.mode === 'dive';
  const dx = charging || (pose === 'move' && spec.behavior !== 'shooter') ? vx : target.x - e.sprite.x;
  if (Math.abs(dx) > 5) e.sprite.setFlipX(dx < 0);
}

/** Leaves a picture of the defeated enemy that crumples and fades. */
export function collapseEnemy(scene: Phaser.Scene, e: EnemyEntity): void {
  const { x, y, flipX, alpha, depth } = e.sprite;
  const body = scene.add.image(x, y + 7, enemyTexture(e.kind), HURT_FRAME);
  body.setOrigin(0.5, 0.5 + 7 / body.height).setFlipX(flipX).setAlpha(alpha).setDepth(depth);
  body.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
  scene.time.delayedCall(60, () => body.clearTint());
  scene.tweens.add({
    targets: body,
    scaleY: 0.25,
    scaleX: 1.25,
    alpha: 0,
    delay: 60,
    duration: 280,
    ease: 'Quad.easeIn',
    onComplete: () => body.destroy(),
  });
}

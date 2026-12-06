import Phaser from 'phaser';

interface Projectile {
  sprite: Phaser.GameObjects.Image;
  vx: number;
  vy: number;
  life: number;
  damage: number;
  slowMs: number;
}

export interface ProjectileTargets {
  hero: Phaser.Physics.Arcade.Sprite;
  dogSprite: Phaser.Physics.Arcade.Sprite;
  dogAlive: boolean;
  isSolidAt(x: number, y: number): boolean;
  hitHero(damage: number, fromX: number, fromY: number, slowMs: number): void;
  hitDog(damage: number, fromX: number, fromY: number): void;
}

/** Simple enemy bullets: straight lines, stopped by walls, hurt hero & cat. */
export class EnemyProjectiles {
  private list: Projectile[] = [];

  constructor(private readonly scene: Phaser.Scene) {}

  public fire(
    x: number,
    y: number,
    angle: number,
    speed: number,
    texture: string,
    damage: number,
    slowMs = 0,
    tint?: number,
  ): void {
    const sprite = this.scene.add.image(x, y, texture);
    sprite.setRotation(angle);
    sprite.setDepth(y + 20);
    if (tint !== undefined) sprite.setTint(tint);
    this.list.push({
      sprite,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 2600,
      damage,
      slowMs,
    });
  }

  public update(dt: number, t: ProjectileTargets): void {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const p = this.list[i];
      p.life -= dt;
      p.sprite.x += (p.vx * dt) / 1000;
      p.sprite.y += (p.vy * dt) / 1000;
      p.sprite.setDepth(p.sprite.y + 20);

      let remove = p.life <= 0 || t.isSolidAt(p.sprite.x, p.sprite.y);
      if (!remove && Phaser.Math.Distance.Between(t.hero.x, t.hero.y, p.sprite.x, p.sprite.y) < 8) {
        t.hitHero(p.damage, p.sprite.x, p.sprite.y, p.slowMs);
        remove = true;
      }
      if (
        !remove &&
        t.dogAlive &&
        Phaser.Math.Distance.Between(t.dogSprite.x, t.dogSprite.y, p.sprite.x, p.sprite.y) < 7
      ) {
        t.hitDog(Math.max(3, Math.round(p.damage * 0.7)), p.sprite.x, p.sprite.y);
        remove = true;
      }
      if (remove) {
        p.sprite.destroy();
        this.list.splice(i, 1);
      }
    }
  }

  public clear(): void {
    for (const p of this.list) p.sprite.destroy();
    this.list = [];
  }
}

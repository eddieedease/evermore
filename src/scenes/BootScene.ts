import Phaser from 'phaser';
import { generateAllTextures } from '../assets/pixelArt';
import { generateBossAndWeaponTextures } from '../assets/bossArt';
import { createZoneAnimations, generateZoneTextures } from '../assets/zoneArt';
import { loadPixelFont } from '../ui/fonts';
import { createWaveEnemyAnimations, generateWaveEnemyTextures } from '../assets/waveEnemyArt';
import { createVillageAnimations, generateVillageTextures } from '../assets/villageArt';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public create(): void {
    generateAllTextures(this);
    generateBossAndWeaponTextures(this);
    generateZoneTextures(this);
    generateWaveEnemyTextures(this);
    generateVillageTextures(this);
    this.createAnimations();
    createZoneAnimations(this);
    createWaveEnemyAnimations(this);
    createVillageAnimations(this);

    // Text is rasterised once at creation, so the pixel font must be ready first
    void loadPixelFont().then(() => this.scene.start('MenuScene'));
  }

  private createAnimations(): void {
    // Water shimmer
    this.anims.create({
      key: 'water-shimmer',
      frames: this.anims.generateFrameNumbers('tile-water', {
        start: 0,
        end: 1,
      }),
      frameRate: 2.2,
      repeat: -1,
    });

    // Hero & Goudvis 4-beat SNES walk cycles: [idle, stepL, idle, stepR]
    const dirs = [
      { key: 'down', base: 0 },
      { key: 'up', base: 3 },
      { key: 'left', base: 6 },
      { key: 'right', base: 9 },
    ];

    for (const d of dirs) {
      this.anims.create({
        key: `hero-walk-${d.key}`,
        frames: this.anims.generateFrameNumbers('hero', {
          frames: [d.base, d.base + 1, d.base, d.base + 2],
        }),
        frameRate: 8.5,
        repeat: -1,
      });

      this.anims.create({
        key: `dog-walk-${d.key}`,
        frames: this.anims.generateFrameNumbers('dog', {
          frames: [d.base, d.base + 1, d.base, d.base + 2],
        }),
        frameRate: 9.5,
        repeat: -1,
      });
    }

    // Goudvis sniff/paw animation
    this.anims.create({
      key: 'dog-sniff',
      frames: this.anims.generateFrameNumbers('dog', { start: 12, end: 13 }),
      frameRate: 10,
      repeat: -1,
    });

    // Enemies
    this.anims.create({
      key: 'slime-idle',
      frames: this.anims.generateFrameNumbers('enemy-slime', {
        start: 0,
        end: 1,
      }),
      frameRate: 4,
      repeat: -1,
    });

    this.anims.create({
      key: 'beetle-idle',
      frames: this.anims.generateFrameNumbers('enemy-beetle', {
        start: 0,
        end: 1,
      }),
      frameRate: 7,
      repeat: -1,
    });

    this.anims.create({
      key: 'portal-swirl',
      frames: this.anims.generateFrameNumbers('prop-portal', {
        start: 0,
        end: 1,
      }),
      frameRate: 5,
      repeat: -1,
    });

    this.anims.create({
      key: 'spiderling-walk',
      frames: this.anims.generateFrameNumbers('enemy-spiderling', {
        start: 0,
        end: 1,
      }),
      frameRate: 10,
      repeat: -1,
    });
  }
}

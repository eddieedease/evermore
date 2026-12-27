import Phaser from 'phaser';
import { generateAllTextures } from '../assets/pixelArt';
import { generateBossAndWeaponTextures } from '../assets/bossArt';
import { createZoneAnimations, generateZoneTextures } from '../assets/zoneArt';
import { createGoudvisAnimations, preloadGoudvis } from '../assets/goudvisSheet';
import { createPeopleAnimations, preloadPeople } from '../assets/peopleSheets';
import { loadPixelFont } from '../ui/fonts';
import { createWaveEnemyAnimations, generateWaveEnemyTextures } from '../assets/waveEnemyArt';
import { createSceneryAnimations, preloadScenery } from '../assets/scenery';

export class BootScene extends Phaser.Scene {
  constructor() {
    super({ key: 'BootScene' });
  }

  public preload(): void {
    preloadGoudvis(this);
    preloadPeople(this);
    preloadScenery(this);
  }

  public create(): void {
    generateAllTextures(this);
    generateBossAndWeaponTextures(this);
    generateZoneTextures(this);
    generateWaveEnemyTextures(this);
    this.createAnimations();
    createGoudvisAnimations(this);
    createPeopleAnimations(this);
    createZoneAnimations(this);
    createWaveEnemyAnimations(this);
    createSceneryAnimations(this);

    // Text is rasterised once at creation, so the pixel font must be ready first
    void loadPixelFont().then(() => this.scene.start('MenuScene'));
  }

  private createAnimations(): void {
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

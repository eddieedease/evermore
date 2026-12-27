import Phaser from 'phaser';
import { generateAllTextures } from '../assets/pixelArt';
import { generateBossAndWeaponTextures } from '../assets/bossArt';
import { createZoneAnimations, generateZoneTextures } from '../assets/zoneArt';
import { createGoudvisAnimations, preloadGoudvis } from '../assets/goudvisSheet';
import { createPeopleAnimations, preloadPeople } from '../assets/peopleSheets';
import { loadPixelFont } from '../ui/fonts';
import { createEnemyAnimations } from '../combat/enemyAnimation';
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
    this.createAnimations();
    createGoudvisAnimations(this);
    createPeopleAnimations(this);
    createZoneAnimations(this);
    createSceneryAnimations(this);
    createEnemyAnimations(this);

    // Text is rasterised once at creation, so the pixel font must be ready first
    void loadPixelFont().then(() => this.scene.start('MenuScene'));
  }

  private createAnimations(): void {
    this.anims.create({
      key: 'portal-swirl',
      frames: this.anims.generateFrameNumbers('prop-portal', {
        start: 0,
        end: 1,
      }),
      frameRate: 5,
      repeat: -1,
    });
  }
}

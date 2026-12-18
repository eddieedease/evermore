import Phaser from 'phaser';
import { retroAudio } from '../audio/retroAudio';
import { FONT_HEADING, FONT_TITLE, FONT_UI, pixelText } from '../ui/fonts';
import { useUiCamera } from '../ui/display';
import type { ZoneId } from '../types';
import type { CarryState, GameSceneInitData } from './GameScene';

import { STORY_START_ZONE, progress } from '../state/progress';

export class MenuScene extends Phaser.Scene {
  private startBtnBg!: Phaser.GameObjects.Rectangle;
  private starting = false;

  constructor() {
    super({ key: 'MenuScene' });
  }

  public create(): void {
    useUiCamera(this);
    this.starting = false;

    // Ensure GameScene and HudScene are cleanly stopped when returning to main menu
    if (this.scene.isActive('HudScene') || this.scene.isPaused('HudScene')) {
      this.scene.stop('HudScene');
    }
    if (this.scene.isActive('GameScene') || this.scene.isPaused('GameScene')) {
      this.scene.stop('GameScene');
    }

    this.buildRetroBackdrop();
    this.buildTitleHeader();
    this.buildStartButton();
    this.setupKeyboard();

    this.cameras.main.fadeIn(300, 10, 14, 18);
    retroAudio.playMusic('title');
  }

  private buildRetroBackdrop(): void {
    // Integer 2x tiled Prehistoria vista across 640x400 (20x13 tiles of 32x32)
    const tileDrawSize = 32;
    for (let row = 0; row < 13; row++) {
      for (let col = 0; col < 20; col++) {
        const cx = col * tileDrawSize + 16;
        const cy = row * tileDrawSize + 16;
        const isPath = row === 8 || row === 9;
        const isWater = row >= 11;
        const isRuin = row <= 2 && (col <= 3 || col >= 16);

        if (isWater) {
          const w = this.add.sprite(cx, cy, 'tile-water', 0).setScale(2);
          w.anims.play('water-shimmer');
        } else if (isRuin) {
          this.add.image(cx, cy, 'tile-wall').setScale(2);
        } else if (isPath) {
          this.add.image(cx, cy, 'tile-dirt').setScale(2);
        } else {
          const v = (row * 13 + col * 7) % 5 === 0 ? 1 : 0;
          this.add.image(cx, cy, `tile-grass-${v}`).setScale(2);
        }
      }
    }

    const treePositions = [
      [54, 128],
      [112, 146],
      [530, 146],
      [588, 128],
      [78, 224],
      [562, 224],
    ];
    for (const [tx, ty] of treePositions) {
      this.add.image(tx, ty, 'prop-tree').setScale(2);
    }
    this.add.image(158, 210, 'prop-fern').setScale(2);
    this.add.image(484, 210, 'prop-fern').setScale(2);
    this.add.image(442, 260, 'prop-sign').setScale(2);

    // Subtle dark vignette for title contrast
    this.add.rectangle(320, 200, 640, 400, 0x090e14, 0.5);

    // Hero & Goudvis standing idle on the trail
    this.add.sprite(116, 286, 'hero', 9).setScale(3);
    this.add.sprite(66, 294, 'dog', 9).setScale(3);
    const slimePreview = this.add.sprite(542, 294, 'enemy-slime', 0).setScale(3);
    slimePreview.anims.play('slime-idle');

    // Drifting fireflies
    for (let i = 0; i < 12; i++) {
      const mote = this.add.image(
        Phaser.Math.Between(32, 608),
        Phaser.Math.Between(24, 340),
        'fx-sparkle',
      );
      mote.setTint(i % 2 === 0 ? 0xffe680 : 0x8ef5a8);
      mote.setAlpha(0.65);
      this.tweens.add({
        targets: mote,
        y: mote.y - Phaser.Math.Between(14, 30),
        alpha: 0.15,
        duration: Phaser.Math.Between(1400, 2600),
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
  }

  private buildTitleHeader(): void {
    const plate = this.add.rectangle(320, 92, 440, 112, 0x0f1722, 0.88);
    plate.setStrokeStyle(2, 0xd4b978, 0.95);

    // Drop shadow + golden title
    this.add
      .text(323, 71, 'EVERMORE', pixelText('#2b180a', '48px'))
      .setOrigin(0.5);
    this.add
      .text(320, 68, 'EVERMORE', pixelText('#ffe078', '48px', { stroke: '#593514', strokeThickness: 6 }))
      .setOrigin(0.5);

    this.add.rectangle(320, 100, 300, 2, 0xd4b978, 0.6);

    this.add
      .text(320, 122, 'LEGEND OF GOUDVIS', pixelText('#9ee7ff', FONT_TITLE, { stroke: '#10202c', strokeThickness: 4 }))
      .setOrigin(0.5);
  }

  private buildStartButton(): void {
    const y = 216;
    this.startBtnBg = this.add.rectangle(320, y, 276, 38, 0x263c54, 0.94);
    this.startBtnBg.setStrokeStyle(2, 0xffe066, 1);
    this.startBtnBg.setInteractive({ useHandCursor: true });

    const label = this.add
      .text(320, y, 'START ADVENTURE', pixelText('#ffe680', FONT_HEADING))
      .setOrigin(0.5);

    this.tweens.add({
      targets: [this.startBtnBg, label],
      scale: 1.04,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add
      .text(320, 254, 'press ENTER or SPACE', pixelText('#c2d3e6', FONT_UI, { stroke: '#0c121a', strokeThickness: 3 }))
      .setOrigin(0.5);

    this.startBtnBg.on('pointerdown', () => this.startAdventure(STORY_START_ZONE));
  }

  private setupKeyboard(): void {
    const kb = this.input.keyboard;
    if (!kb) return;
    kb.on('keydown-ENTER', () => this.startAdventure(STORY_START_ZONE));
    kb.on('keydown-SPACE', () => this.startAdventure(STORY_START_ZONE));
    // Quiet shortcuts (also listed in the pause menu)
    kb.on('keydown-F', () => {
      if (this.scale.isFullscreen) this.scale.stopFullscreen();
      else this.scale.startFullscreen();
    });
    kb.on('keydown-M', () => {
      retroAudio.unlock();
      retroAudio.toggleMute();
    });
  }

  /**
   * Starts the game. Passing a later zone (used from the dev console via
   * `__game.scene.getScene('MenuScene').startAdventure('frost_lake')`) jumps
   * there with sensible stats for that point in the story.
   */
  public startAdventure(zone: ZoneId): void {
    if (this.starting) return;
    this.starting = true;
    retroAudio.unlock();
    retroAudio.portalOpen();
    progress.reset();
    if (zone !== STORY_START_ZONE) {
      progress.set('brem_quest');
      progress.set('got_club');
    }

    const carry = ZONE_PRESETS[zone];
    const initData: GameSceneInitData = carry ? { zone, carry } : { zone };

    // HUD first, so it already listens when the game scene sends its intro message
    this.scene.launch('HudScene');
    this.scene.start('GameScene', initData);
  }
}

/** "You got here legitimately" stats when jumping straight to a later field. */
const ZONE_PRESETS: Partial<Record<ZoneId, CarryState>> = {
  boss_arena: {
    heroHp: 130,
    heroMaxHp: 130,
    dogHp: 80,
    dogMaxHp: 80,
    level: 3,
    xp: 0,
    xpToNext: 105,
    weaponLevel: 2,
    weaponXp: 40,
    weaponXpToNext: 320,
    inventory: { ash: 2, wax: 2, root: 2, water: 2 },
  },
  shadow_crypt: {
    heroHp: 145,
    heroMaxHp: 145,
    dogHp: 90,
    dogMaxHp: 90,
    level: 4,
    xp: 0,
    xpToNext: 152,
    weaponLevel: 2,
    weaponXp: 190,
    weaponXpToNext: 320,
    inventory: { ash: 1, wax: 1, root: 2, water: 2 },
  },
  frost_lake: {
    heroHp: 160,
    heroMaxHp: 160,
    dogHp: 100,
    dogMaxHp: 100,
    level: 5,
    xp: 0,
    xpToNext: 221,
    weaponLevel: 3,
    weaponXp: 0,
    weaponXpToNext: 999,
    inventory: { ash: 2, wax: 2, root: 2, water: 2 },
  },
};

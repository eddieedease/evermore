import Phaser from 'phaser';
import { retroAudio } from '../audio/retroAudio';
import type { ZoneId } from '../types';
import type { CarryState, GameSceneInitData } from './GameScene';

interface MenuButtonItem {
  label: string;
  bg: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
  action: () => void;
}

export class MenuScene extends Phaser.Scene {
  private buttons: MenuButtonItem[] = [];
  private selectedIndex = 0;
  private fullscreenBtnText!: Phaser.GameObjects.Text;
  private audioBtnText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'MenuScene' });
  }

  public create(): void {
    this.buttons = [];
    this.selectedIndex = 0;

    // Ensure GameScene and HudScene are cleanly stopped when returning to main menu
    if (this.scene.isActive('HudScene') || this.scene.isPaused('HudScene')) {
      this.scene.stop('HudScene');
    }
    if (this.scene.isActive('GameScene') || this.scene.isPaused('GameScene')) {
      this.scene.stop('GameScene');
    }

    this.buildRetroBackdrop();
    this.buildTitleHeader();
    this.buildMenuButtons();
    this.buildControlsFooter();
    this.setupKeyboardNavigation();

    this.scale.on('enterfullscreen', this.refreshDynamicLabels, this);
    this.scale.on('leavefullscreen', this.refreshDynamicLabels, this);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off('enterfullscreen', this.refreshDynamicLabels, this);
      this.scale.off('leavefullscreen', this.refreshDynamicLabels, this);
    });

    this.cameras.main.fadeIn(300, 10, 14, 18);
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

    // Framing jungle trees & ferns at crisp 2x integer scale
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

    // Subtle dark vignette for crisp title & button contrast
    this.add.rectangle(320, 200, 640, 400, 0x090e14, 0.56);

    // Animated Hero & Goudvis showcase standing proudly on the trail (crisp 3x scale!)
    const heroPreview = this.add.sprite(116, 286, 'hero', 9).setScale(3);
    heroPreview.anims.play('hero-walk-right');

    const dogPreview = this.add.sprite(66, 294, 'dog', 9).setScale(3);
    dogPreview.anims.play('dog-walk-right');

    // Preview of a bouncy slime & beetle on the right side
    const slimePreview = this.add.sprite(542, 294, 'enemy-slime', 0).setScale(3);
    slimePreview.anims.play('slime-idle');

    // Drifting golden Prehistoria fireflies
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
    // Title banner plate
    const plate = this.add.rectangle(320, 74, 420, 84, 0x0f1722, 0.88);
    plate.setStrokeStyle(2, 0xd4b978, 0.95);

    // Crisp shadow + golden retro title
    this.add
      .text(322, 58, 'EVERMORE', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#2b180a',
      })
      .setOrigin(0.5);

    this.add
      .text(320, 56, 'EVERMORE', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '36px',
        fontStyle: 'bold',
        color: '#ffe078',
        stroke: '#593514',
        strokeThickness: 4,
      })
      .setOrigin(0.5);

    this.add
      .text(320, 96, 'PREHISTORIA · RETRO TOP-DOWN ACTION RPG', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '11px',
        fontStyle: 'bold',
        color: '#9ee7ff',
      })
      .setOrigin(0.5);
  }

  private buildMenuButtons(): void {
    const startY = 140;
    const gap = 30;

    const specs: Array<{ label: string; action: () => void; tag?: 'fs' | 'audio' }> = [
      {
        label: 'START AVONTUUR (VELD 1: PREHISTORIA-DAL)',
        action: () => this.startAdventure('valley'),
      },
      {
        label: 'SPINNENBURCHT — DIRECT NAAR BAAS THRAXX',
        action: () => this.startAdventure('boss_arena'),
      },
      {
        label: 'SCHEMERGEWELF — VELD 3 (DUISTERNIS)',
        action: () => this.startAdventure('shadow_crypt'),
      },
      {
        label: 'VORSTMEER — VELD 4 (GLAD IJS)',
        action: () => this.startAdventure('frost_lake'),
      },
      {
        label: this.getFullscreenLabel(),
        action: () => this.toggleFullscreen(),
        tag: 'fs',
      },
      {
        label: this.getAudioLabel(),
        action: () => {
          retroAudio.unlock();
          retroAudio.toggleMute();
          this.refreshDynamicLabels();
        },
        tag: 'audio',
      },
    ];

    specs.forEach((spec, idx) => {
      const y = startY + idx * gap;
      const bg = this.add.rectangle(320, y, 344, 25, 0x162230, 0.92);
      bg.setStrokeStyle(2, 0x4b647d, 0.95);
      bg.setInteractive({ useHandCursor: true });

      const text = this.add
        .text(320, y, spec.label, {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '11px',
          fontStyle: 'bold',
          color: '#e8f0f7',
        })
        .setOrigin(0.5);

      if (spec.tag === 'fs') this.fullscreenBtnText = text;
      if (spec.tag === 'audio') this.audioBtnText = text;

      bg.on('pointerover', () => {
        if (this.selectedIndex !== idx) {
          this.selectedIndex = idx;
          retroAudio.switchChar();
          this.refreshSelection();
        }
      });

      bg.on('pointerdown', () => {
        retroAudio.unlock();
        this.selectedIndex = idx;
        this.refreshSelection();
        spec.action();
      });

      this.buttons.push({ label: spec.label, bg, text, action: spec.action });
    });

    this.refreshSelection();
  }

  private buildControlsFooter(): void {
    const box = this.add.rectangle(320, 356, 584, 48, 0x0c131c, 0.88);
    box.setStrokeStyle(1, 0x3b5066, 0.9);

    this.add
      .text(
        320,
        346,
        'WASD / Pijltjes: Lopen   ·   Spatie (houd vast!): Botknots opladen   ·   E: Goudvis snuffelt / Lees',
        {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '10px',
          color: '#d4e2f0',
        },
      )
      .setOrigin(0.5);

    this.add
      .text(
        320,
        365,
        'Tab: Wissel Speler/Goudvis   ·   1/2: Alchemie (Vuurbal/Genezing)   ·   P/Esc: Pauze   ·   F: Fullscreen',
        {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '10px',
          color: '#9db4cc',
        },
      )
      .setOrigin(0.5);
  }

  private setupKeyboardNavigation(): void {
    const kb = this.input.keyboard;
    if (!kb) return;

    kb.on('keydown-UP', () => this.moveSelection(-1));
    kb.on('keydown-W', () => this.moveSelection(-1));
    kb.on('keydown-DOWN', () => this.moveSelection(1));
    kb.on('keydown-S', () => this.moveSelection(1));
    kb.on('keydown-ENTER', () => this.activateSelected());
    kb.on('keydown-SPACE', () => this.activateSelected());
    kb.on('keydown-F', () => this.toggleFullscreen());
    kb.on('keydown-M', () => {
      retroAudio.unlock();
      retroAudio.toggleMute();
      this.refreshDynamicLabels();
    });
  }

  private moveSelection(delta: number): void {
    retroAudio.unlock();
    retroAudio.switchChar();
    this.selectedIndex =
      (this.selectedIndex + delta + this.buttons.length) % this.buttons.length;
    this.refreshSelection();
  }

  private activateSelected(): void {
    retroAudio.unlock();
    this.buttons[this.selectedIndex]?.action();
  }

  private refreshSelection(): void {
    this.buttons.forEach((btn, idx) => {
      const selected = idx === this.selectedIndex;
      btn.bg.setFillStyle(selected ? 0x263c54 : 0x15202e, 0.94);
      btn.bg.setStrokeStyle(2, selected ? 0xffe066 : 0x455c73, 1);
      btn.text.setColor(selected ? '#ffe680' : '#d8e4f0');
    });
  }

  private getFullscreenLabel(): string {
    return this.scale.isFullscreen
      ? 'VOLLEDIG SCHERM: AAN  [F]'
      : 'VOLLEDIG SCHERM: UIT  [F]';
  }

  private getAudioLabel(): string {
    return retroAudio.isMuted() ? 'GELUID (SFX): UIT  [M]' : 'GELUID (SFX): AAN  [M]';
  }

  private refreshDynamicLabels(): void {
    if (this.fullscreenBtnText) {
      this.fullscreenBtnText.setText(this.getFullscreenLabel());
    }
    if (this.audioBtnText) {
      this.audioBtnText.setText(this.getAudioLabel());
    }
  }

  private toggleFullscreen(): void {
    if (this.scale.isFullscreen) {
      this.scale.stopFullscreen();
    } else {
      this.scale.startFullscreen();
    }
    this.time.delayedCall(60, () => this.refreshDynamicLabels());
  }

  private startAdventure(zone: ZoneId): void {
    retroAudio.portalOpen();

    // Sensible "you got here legitimately" stats when jumping straight to a later field
    const presets: Partial<Record<ZoneId, CarryState>> = {
      boss_arena: {
        heroHp: 115,
        heroMaxHp: 115,
        dogHp: 70,
        dogMaxHp: 70,
        level: 2,
        xp: 0,
        xpToNext: 72,
        weaponLevel: 2,
        weaponXp: 25,
        weaponXpToNext: 75,
        inventory: { ash: 2, wax: 2, root: 2, water: 2 },
      },
      shadow_crypt: {
        heroHp: 130,
        heroMaxHp: 130,
        dogHp: 80,
        dogMaxHp: 80,
        level: 3,
        xp: 0,
        xpToNext: 104,
        weaponLevel: 2,
        weaponXp: 50,
        weaponXpToNext: 75,
        inventory: { ash: 1, wax: 1, root: 2, water: 2 },
      },
      frost_lake: {
        heroHp: 145,
        heroMaxHp: 145,
        dogHp: 90,
        dogMaxHp: 90,
        level: 4,
        xp: 0,
        xpToNext: 151,
        weaponLevel: 3,
        weaponXp: 0,
        weaponXpToNext: 999,
        inventory: { ash: 2, wax: 2, root: 2, water: 2 },
      },
    };

    const carry = presets[zone];
    const initData: GameSceneInitData = carry ? { zone, carry } : { zone: 'valley' };

    this.scene.start('GameScene', initData);
    this.scene.launch('HudScene');
  }
}

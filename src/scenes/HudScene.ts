import Phaser from 'phaser';
import type { DogState, HudState } from '../types';
import type { SpellId } from '../magic/spells';
import { retroAudio } from '../audio/retroAudio';
import { FONT_HEADING, FONT_UI, pixelText } from '../ui/fonts';
import { GOUDVIS_PORTRAIT } from '../assets/goudvisSheet';
import { HERO_PORTRAIT } from '../assets/peopleSheets';
import { useUiCamera } from '../ui/display';
import { RingMenu, type RingOpenPayload } from '../ui/RingMenu';

const DOG_STATE_LABELS: Record<DogState, string> = {
  follow: 'Following',
  sniff: 'Sniffing!',
  dig: 'Digging!',
  attack: 'Attacking!',
  controlled: 'Active',
};

const CONTROLS: Array<[string, string]> = [
  ['WASD / Arrows', 'Move'],
  ['Space (hold)', 'Attack / charge'],
  ['E', 'Talk · Read · Sniff'],
  ['Tab', 'Switch Hero / Goudvis'],
  ['Q', 'Magic ring'],
  ['P / Esc', 'Pause'],
  ['F / M', 'Fullscreen / Audio'],
];

export interface HudMessage {
  text: string;
  durationMs: number;
  /** Optional speaker name shown on a tag above the text (village dialogue). */
  speaker?: string;
}

interface PauseBtn {
  bg: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
  action: () => void;
}

const DIALOG_W = 544;
const PARTY_BAR_W = 104;
const WEAPON_BAR_W = 72;
const BOSS_BAR_W = 396;

const txt = (
  color: string,
  size = FONT_UI,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.Types.GameObjects.Text.TextStyle => pixelText(color, size, extra);

export class HudScene extends Phaser.Scene {
  private heroHpBar!: Phaser.GameObjects.Rectangle;
  private heroHpText!: Phaser.GameObjects.Text;
  private staminaBarBg!: Phaser.GameObjects.Rectangle;
  private staminaBar!: Phaser.GameObjects.Rectangle;
  private staminaText!: Phaser.GameObjects.Text;
  private weaponIcon!: Phaser.GameObjects.Image;
  private weaponText!: Phaser.GameObjects.Text;
  private weaponBarBg!: Phaser.GameObjects.Rectangle;
  private weaponBar!: Phaser.GameObjects.Rectangle;
  private levelText!: Phaser.GameObjects.Text;
  private heroActiveRing!: Phaser.GameObjects.Rectangle;

  private dogHpBar!: Phaser.GameObjects.Rectangle;
  private dogHpText!: Phaser.GameObjects.Text;
  private dogStateText!: Phaser.GameObjects.Text;
  private dogActiveRing!: Phaser.GameObjects.Rectangle;

  private invText!: Phaser.GameObjects.Text;
  private spellFireText!: Phaser.GameObjects.Text;
  private spellHealText!: Phaser.GameObjects.Text;
  private objectiveText!: Phaser.GameObjects.Text;

  private pauseBtnLabel!: Phaser.GameObjects.Text;

  // Waves
  private waveBadge!: Phaser.GameObjects.Container;
  private waveBg!: Phaser.GameObjects.Rectangle;
  private waveText!: Phaser.GameObjects.Text;
  private banner!: Phaser.GameObjects.Container;
  private bannerTitle!: Phaser.GameObjects.Text;
  private bannerSub!: Phaser.GameObjects.Text;

  // Boss HP bar
  private bossBarContainer!: Phaser.GameObjects.Container;
  private bossNameText!: Phaser.GameObjects.Text;
  private bossHpBar!: Phaser.GameObjects.Rectangle;
  private bossStateBadge!: Phaser.GameObjects.Text;

  // Dialog box (auto-sized to its text)
  private dialogBox!: Phaser.GameObjects.Container;
  private dialogBg!: Phaser.GameObjects.Rectangle;
  private dialogText!: Phaser.GameObjects.Text;
  private speakerTag!: Phaser.GameObjects.Container;
  private speakerBg!: Phaser.GameObjects.Rectangle;
  private speakerText!: Phaser.GameObjects.Text;
  private dialogTimer?: Phaser.Time.TimerEvent;

  // Pause menu
  private paused = false;
  private pauseOverlay!: Phaser.GameObjects.Container;
  private pauseButtons: PauseBtn[] = [];
  private pauseSelected = 0;
  private pauseFsText!: Phaser.GameObjects.Text;
  private pauseSfxText!: Phaser.GameObjects.Text;
  private controlsOverlay!: Phaser.GameObjects.Container;
  private pauseSaveText!: Phaser.GameObjects.Text;
  private canSave = false;
  private savedToast!: Phaser.GameObjects.Text;

  private ring!: RingMenu;

  constructor() {
    super({ key: 'HudScene' });
  }

  public create(): void {
    useUiCamera(this);
    this.paused = false;
    this.pauseButtons = [];
    this.pauseSelected = 0;

    this.buildPartyPanel();
    this.buildPauseButton();
    this.buildAlchemyPanel();
    this.buildWaveUi();
    this.buildBossBar();
    this.buildDialogBox();
    this.buildPauseOverlay();
    this.buildControlsOverlay();
    this.ring = new RingMenu(this, 450);
    this.savedToast = this.add
      .text(632, 104, '', txt('#8ef5a8', FONT_UI, { stroke: '#0b1018', strokeThickness: 4 }))
      .setOrigin(1, 0)
      .setDepth(550)
      .setAlpha(0);
    this.setupGlobalShortcuts();

    this.game.events.on('hud-update', this.onHudUpdate, this);
    this.game.events.on('hud-message', this.onHudMessage, this);
    this.game.events.on('hud-message-hide', this.hideDialog, this);
    this.game.events.on('hud-banner', this.onBanner, this);
    this.game.events.on('ring-open', this.onRingOpen, this);
    this.game.events.on('save-result', this.onSaveResult, this);
    this.scale.on('enterfullscreen', this.refreshLabels, this);
    this.scale.on('leavefullscreen', this.refreshLabels, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off('hud-update', this.onHudUpdate, this);
      this.game.events.off('hud-message', this.onHudMessage, this);
      this.game.events.off('hud-message-hide', this.hideDialog, this);
      this.game.events.off('hud-banner', this.onBanner, this);
      this.game.events.off('ring-open', this.onRingOpen, this);
      this.game.events.off('save-result', this.onSaveResult, this);
      this.scale.off('enterfullscreen', this.refreshLabels, this);
      this.scale.off('leavefullscreen', this.refreshLabels, this);
    });
  }

  private buildPartyPanel(): void {
    // Crisp 16px pixel-font HUD panel (exact 2x font-pixel grid)
    const x = 6;
    const y = 6;
    const w = 224;
    const h = 92;
    const right = x + w - 6;
    const barX = x + 36;

    const bg = this.add.rectangle(x, y, w, h, 0x0f1621, 0.88).setOrigin(0);
    bg.setStrokeStyle(1, 0x4b627d, 0.95);

    // Hero row
    this.heroActiveRing = this.add.rectangle(x + 5, y + 5, 26, 28, 0x263d54, 0.72).setOrigin(0);
    this.heroActiveRing.setStrokeStyle(1, 0xffe066, 1);
    this.add.image(x + 18, y + 19, 'hero', HERO_PORTRAIT).setScale(1.5);

    this.levelText = this.add.text(barX, y + 2, 'HERO  Lv.1', txt('#f2f6fc'));

    this.add.rectangle(barX, y + 20, PARTY_BAR_W, 5, 0x25303d).setOrigin(0);
    this.heroHpBar = this.add.rectangle(barX, y + 20, PARTY_BAR_W, 5, 0x49c964).setOrigin(0);
    this.heroHpText = this.add.text(right, y + 14, '100/100', txt('#d8f5de')).setOrigin(1, 0);

    this.staminaBarBg = this.add.rectangle(barX, y + 29, PARTY_BAR_W, 4, 0x25303d).setOrigin(0);
    this.staminaBar = this.add.rectangle(barX, y + 29, PARTY_BAR_W, 4, 0xffd24c).setOrigin(0);
    this.staminaText = this.add.text(right, y + 26, '100%', txt('#ffe89a')).setOrigin(1, 0);

    // Weapon row
    this.weaponIcon = this.add.image(x + 18, y + 46, 'weapon-club');
    this.weaponText = this.add.text(barX, y + 39, 'No weapon', txt('#7f92a8'));
    this.weaponBarBg = this.add.rectangle(right - WEAPON_BAR_W, y + 46, WEAPON_BAR_W, 4, 0x222d3b).setOrigin(0);
    this.weaponBar = this.add.rectangle(right - WEAPON_BAR_W, y + 46, 0, 4, 0x5cecff).setOrigin(0);

    // Goudvis row
    this.dogActiveRing = this.add.rectangle(x + 5, y + 58, 26, 27, 0x263d54, 0.45).setOrigin(0);
    this.dogActiveRing.setStrokeStyle(1, 0x5c728a, 0.8);
    this.add.image(x + 18, y + 71, 'dog', GOUDVIS_PORTRAIT).setScale(2);

    this.dogStateText = this.add.text(barX, y + 57, 'GOUDVIS · Following', txt('#edf2fa'));
    this.add.rectangle(barX, y + 76, PARTY_BAR_W, 5, 0x25303d).setOrigin(0);
    this.dogHpBar = this.add.rectangle(barX, y + 76, PARTY_BAR_W, 5, 0xe89c46).setOrigin(0);
    this.dogHpText = this.add.text(right, y + 71, '60/60', txt('#fce5c5')).setOrigin(1, 0);
  }

  private buildPauseButton(): void {
    const cx = 320;
    const cy = 17;
    const bg = this.add.rectangle(cx, cy, 68, 22, 0x101824, 0.88);
    bg.setStrokeStyle(1, 0x4b627d, 0.95);
    bg.setInteractive({ useHandCursor: true });
    this.pauseBtnLabel = this.add.text(cx, cy, 'PAUSE', txt('#dce8f5')).setOrigin(0.5);

    bg.on('pointerover', () => bg.setStrokeStyle(1, 0xffe066, 1));
    bg.on('pointerout', () => bg.setStrokeStyle(1, 0x4b627d, 0.95));
    bg.on('pointerdown', () => {
      retroAudio.unlock();
      this.togglePause();
    });
  }

  /** "WAVE 2/5 · 4 LEFT" badge under the pause button + big centred wave banner. */
  private buildWaveUi(): void {
    this.waveBg = this.add.rectangle(0, 0, 148, 20, 0x1c1026, 0.9);
    this.waveBg.setStrokeStyle(1, 0xc792ff, 0.9);
    this.waveText = this.add.text(0, 0, '', txt('#e9d4ff')).setOrigin(0.5);
    this.waveBadge = this.add.container(320, 42, [this.waveBg, this.waveText]);
    this.waveBadge.setVisible(false);

    this.bannerTitle = this.add
      .text(0, -12, '', txt('#ffe078', FONT_HEADING, { stroke: '#1a1008', strokeThickness: 4 }))
      .setOrigin(0.5);
    this.bannerSub = this.add
      .text(0, 14, '', txt('#e9d4ff', FONT_UI, { stroke: '#10101a', strokeThickness: 3 }))
      .setOrigin(0.5);
    this.banner = this.add.container(320, 150, [this.bannerTitle, this.bannerSub]);
    this.banner.setDepth(300);
    this.banner.setAlpha(0);
  }

  private onBanner(payload: { title: string; subtitle: string }): void {
    this.bannerTitle.setText(payload.title);
    this.bannerSub.setText(payload.subtitle);
    this.tweens.killTweensOf(this.banner);
    this.banner.setAlpha(0);
    this.banner.setScale(1.25);
    this.tweens.add({
      targets: this.banner,
      alpha: 1,
      scale: 1,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({ targets: this.banner, alpha: 0, delay: 1600, duration: 400 });
      },
    });
  }

  private buildAlchemyPanel(): void {
    const w = 212;
    const h = 92;
    const x = 640 - w - 6;
    const y = 6;

    const bg = this.add.rectangle(x, y, w, h, 0x0f1621, 0.88).setOrigin(0);
    bg.setStrokeStyle(1, 0x4b627d, 0.95);

    this.add.text(x + 7, y + 2, 'MAGIC  [Q] Open ring', txt('#9ecbff'));
    this.invText = this.add.text(x + 7, y + 18, 'Ash:1 Wax:1 Rt:1 Wt:1', txt('#eef3f8'));
    this.spellFireText = this.add.text(x + 7, y + 34, 'Fireball (Ash+Wax)', txt('#ffb469'));
    this.spellHealText = this.add.text(x + 7, y + 50, 'Heal (Root+Water)', txt('#8cf295'));
    this.add.rectangle(x + 6, y + 69, w - 12, 1, 0x4b627d, 0.7).setOrigin(0);
    this.objectiveText = this.add.text(x + 7, y + 73, '', txt('#e5d483'));
  }

  private buildBossBar(): void {
    const bg = this.add.rectangle(0, 0, 416, 30, 0x160c1c, 0.92);
    bg.setStrokeStyle(1.5, 0xa84e82, 0.95);

    this.bossNameText = this.add.text(-BOSS_BAR_W / 2, -13, 'ARMORED SPIDER THRAXX', txt('#ffb8d0'));
    this.bossStateBadge = this.add
      .text(BOSS_BAR_W / 2, -13, 'ARMORED', txt('#b8c4d4'))
      .setOrigin(1, 0);

    const barBg = this.add.rectangle(-BOSS_BAR_W / 2, 5, BOSS_BAR_W, 6, 0x2e172a).setOrigin(0);
    this.bossHpBar = this.add.rectangle(-BOSS_BAR_W / 2, 5, BOSS_BAR_W, 6, 0xe63956).setOrigin(0);

    this.bossBarContainer = this.add.container(320, 380, [
      bg,
      barBg,
      this.bossHpBar,
      this.bossNameText,
      this.bossStateBadge,
    ]);
    this.bossBarContainer.setVisible(false);
  }

  private buildDialogBox(): void {
    this.dialogBg = this.add.rectangle(0, 0, DIALOG_W, 44, 0x101828, 0.95);
    this.dialogBg.setStrokeStyle(2, 0xc9b47a, 0.95);

    this.dialogText = this.add
      .text(0, 0, '', {
        ...txt('#f7f4e9'),
        wordWrap: { width: DIALOG_W - 24 },
        align: 'center',
        lineSpacing: 3,
      })
      .setOrigin(0.5);

    this.speakerBg = this.add.rectangle(0, 0, 80, 20, 0x2a1f12, 1).setOrigin(0, 0.5);
    this.speakerBg.setStrokeStyle(1.5, 0xc9b47a, 0.95);
    this.speakerText = this.add.text(8, 0, '', txt('#ffe078')).setOrigin(0, 0.5);
    this.speakerTag = this.add.container(0, 0, [this.speakerBg, this.speakerText]);

    this.dialogBox = this.add.container(320, 330, [this.dialogBg, this.dialogText, this.speakerTag]);
    this.dialogBox.setDepth(400);
    this.dialogBox.setVisible(false);
  }

  private buildPauseOverlay(): void {
    const dimmer = this.add.rectangle(320, 200, 640, 400, 0x06090e, 0.74);
    dimmer.setInteractive();

    const panel = this.add.rectangle(320, 200, 268, 282, 0x111a26, 0.96);
    panel.setStrokeStyle(2, 0xd4b978, 1);

    const title = this.add.text(320, 82, 'PAUSED', txt('#ffe078', FONT_HEADING)).setOrigin(0.5);

    const items: Phaser.GameObjects.GameObject[] = [dimmer, panel, title];

    const specs: Array<{ label: string; action: () => void; tag?: 'fs' | 'sfx' | 'save' }> = [
      { label: 'RESUME', action: () => this.setPaused(false) },
      {
        label: 'SAVE GAME',
        action: () => {
          if (this.canSave) this.game.events.emit('request-save');
          else retroAudio.armorClink();
        },
        tag: 'save',
      },
      {
        label: 'RESTART AREA',
        action: () => {
          this.setPaused(false);
          this.game.events.emit('request-restart-field');
        },
      },
      { label: 'FULLSCREEN', action: () => this.toggleFullscreen(), tag: 'fs' },
      { label: 'AUDIO', action: () => this.toggleAudio(), tag: 'sfx' },
      { label: 'CONTROLS', action: () => this.controlsOverlay.setVisible(true) },
      {
        label: 'MAIN MENU',
        action: () => {
          this.setPaused(false);
          this.scene.stop('GameScene');
          this.scene.start('MenuScene');
        },
      },
    ];

    specs.forEach((spec, idx) => {
      const y = 118 + idx * 30;
      const bg = this.add.rectangle(320, y, 224, 24, 0x1a2838, 0.95);
      bg.setStrokeStyle(1, 0x4c6680, 1);
      bg.setInteractive({ useHandCursor: true });

      const text = this.add.text(320, y, spec.label, txt('#e6eff8')).setOrigin(0.5);
      if (spec.tag === 'fs') this.pauseFsText = text;
      if (spec.tag === 'sfx') this.pauseSfxText = text;
      if (spec.tag === 'save') this.pauseSaveText = text;

      bg.on('pointerover', () => {
        if (this.pauseSelected !== idx) {
          this.pauseSelected = idx;
          retroAudio.switchChar();
          this.refreshPauseSelection();
        }
      });
      bg.on('pointerdown', () => {
        retroAudio.unlock();
        this.pauseSelected = idx;
        this.refreshPauseSelection();
        spec.action();
      });

      this.pauseButtons.push({ bg, text, action: spec.action });
      items.push(bg, text);
    });

    this.pauseOverlay = this.add.container(0, 0, items);
    this.pauseOverlay.setDepth(500);
    this.pauseOverlay.setVisible(false);
    this.refreshPauseSelection();
    this.refreshLabels();
  }

  private buildControlsOverlay(): void {
    const panel = this.add.rectangle(320, 200, 444, 244, 0x0d141e, 0.98);
    panel.setStrokeStyle(2, 0xd4b978, 1);
    panel.setInteractive();
    panel.on('pointerdown', () => this.controlsOverlay.setVisible(false));

    const items: Phaser.GameObjects.GameObject[] = [
      panel,
      this.add.text(320, 102, 'CONTROLS', txt('#ffe078', FONT_HEADING)).setOrigin(0.5),
    ];
    CONTROLS.forEach(([key, what], i) => {
      const y = 130 + i * 21;
      items.push(this.add.text(286, y, key, txt('#9ee7ff')).setOrigin(1, 0));
      items.push(this.add.text(300, y, what, txt('#e6eff8')));
    });
    items.push(this.add.text(320, 298, 'press any key to go back', txt('#8ea3b8')).setOrigin(0.5));

    this.controlsOverlay = this.add.container(0, 0, items);
    this.controlsOverlay.setDepth(600);
    this.controlsOverlay.setVisible(false);
  }

  private setupGlobalShortcuts(): void {
    const kb = this.input.keyboard;
    if (!kb) return;

    kb.on('keydown', (ev: KeyboardEvent) => {
      if (this.controlsOverlay.visible) {
        this.controlsOverlay.setVisible(false);
        ev.stopImmediatePropagation?.();
      }
    });

    const onlyWhenNotInControls = (fn: () => void) => () => {
      if (!this.controlsOverlay.visible) fn();
    };

    // Magic ring: turn, cast or close
    const inRing = (fn: () => void) => (ev: KeyboardEvent) => {
      if (this.ring.isOpen && !ev.repeat) fn();
    };
    for (const key of ['LEFT', 'A', 'UP', 'W']) kb.on(`keydown-${key}`, inRing(() => this.ring.turn(-1)));
    for (const key of ['RIGHT', 'D', 'DOWN', 'S']) kb.on(`keydown-${key}`, inRing(() => this.ring.turn(1)));
    for (const key of ['SPACE', 'ENTER', 'E']) {
      kb.on(`keydown-${key}`, inRing(() => {
        const spell = this.ring.confirm();
        if (spell) this.closeRing(spell);
      }));
    }
    kb.on('keydown-Q', inRing(() => this.closeRing()));

    kb.on('keydown-P', onlyWhenNotInControls(() => this.togglePause()));
    kb.on('keydown-ESC', onlyWhenNotInControls(() => this.togglePause()));
    kb.on('keydown-F', () => this.toggleFullscreen());
    kb.on('keydown-M', () => this.toggleAudio());

    const move = (delta: number) => () => {
      if (!this.paused || this.controlsOverlay.visible) return;
      retroAudio.switchChar();
      const n = this.pauseButtons.length;
      this.pauseSelected = (this.pauseSelected + delta + n) % n;
      this.refreshPauseSelection();
    };
    kb.on('keydown-UP', move(-1));
    kb.on('keydown-W', move(-1));
    kb.on('keydown-DOWN', move(1));
    kb.on('keydown-S', move(1));
    kb.on('keydown-ENTER', () => {
      if (!this.paused || this.controlsOverlay.visible) return;
      this.pauseButtons[this.pauseSelected]?.action();
    });
  }

  private onRingOpen(payload: RingOpenPayload): void {
    this.ring.open(payload);
  }

  private closeRing(cast?: SpellId): void {
    this.ring.close();
    // Resume after this frame's input, so the same key press can't also swing the club
    this.time.delayedCall(0, () => {
      this.scene.resume('GameScene');
      if (cast) this.game.events.emit('ring-cast', cast);
    });
  }

  private onSaveResult(ok: boolean): void {
    this.savedToast.setText(ok ? 'Game saved' : 'Could not save!').setColor(ok ? '#8ef5a8' : '#ff8a8a');
    this.tweens.killTweensOf(this.savedToast);
    this.savedToast.setAlpha(1);
    this.tweens.add({ targets: this.savedToast, alpha: 0, delay: 1400, duration: 400 });
  }

  private togglePause(): void {
    retroAudio.unlock();
    if (this.ring.isOpen) {
      this.closeRing();
      return;
    }
    this.setPaused(!this.paused);
  }

  private setPaused(next: boolean): void {
    if (this.paused === next) return;
    this.paused = next;
    retroAudio.switchChar();

    if (this.paused) {
      if (this.scene.isActive('GameScene')) this.scene.pause('GameScene');
      this.pauseSelected = 0;
      this.refreshPauseSelection();
      this.pauseOverlay.setVisible(true);
    } else {
      this.controlsOverlay.setVisible(false);
      this.pauseOverlay.setVisible(false);
      if (this.scene.isPaused('GameScene')) this.scene.resume('GameScene');
    }
    this.refreshLabels();
  }

  private refreshPauseSelection(): void {
    this.pauseButtons.forEach((btn, idx) => {
      const selected = idx === this.pauseSelected;
      btn.bg.setFillStyle(selected ? 0x263e57 : 0x182534, 0.96);
      btn.bg.setStrokeStyle(1, selected ? 0xffe066 : 0x455e78, 1);
      btn.text.setColor(selected ? '#ffe680' : '#d8e4f0');
    });
  }

  private toggleFullscreen(): void {
    if (this.scale.isFullscreen) this.scale.stopFullscreen();
    else this.scale.startFullscreen();
    this.time.delayedCall(60, () => this.refreshLabels());
  }

  private toggleAudio(): void {
    retroAudio.unlock();
    retroAudio.toggleMute();
    this.refreshLabels();
  }

  private refreshLabels(): void {
    if (this.pauseBtnLabel) {
      this.pauseBtnLabel.setText(this.paused ? 'RESUME' : 'PAUSE');
      this.pauseBtnLabel.setColor(this.paused ? '#ffe066' : '#dce8f5');
    }
    if (this.pauseFsText) {
      this.pauseFsText.setText(`FULLSCREEN: ${this.scale.isFullscreen ? 'ON' : 'OFF'}`);
    }
    if (this.pauseSaveText) {
      this.pauseSaveText.setText(this.canSave ? 'SAVE GAME' : 'SAVE: VILLAGES ONLY');
      this.pauseSaveText.setAlpha(this.canSave ? 1 : 0.5);
    }
    if (this.pauseSfxText) {
      this.pauseSfxText.setText(`AUDIO: ${retroAudio.isMuted() ? 'OFF' : 'ON'}`);
    }
  }

  private onHudUpdate(state: HudState): void {
    this.canSave = state.canSave;
    const heroRatio = Phaser.Math.Clamp(state.heroHp / state.heroMaxHp, 0, 1);
    this.heroHpBar.width = Math.round(PARTY_BAR_W * heroRatio);
    this.heroHpBar.fillColor = heroRatio < 0.3 ? 0xe64949 : 0x49c964;
    this.heroHpText.setText(`${state.heroHp}/${state.heroMaxHp}`);

    this.staminaBarBg.setVisible(state.hasWeapon);
    this.staminaBar.setVisible(state.hasWeapon);
    this.staminaText.setVisible(state.hasWeapon);
    this.weaponIcon.setVisible(state.hasWeapon);
    this.weaponBarBg.setVisible(state.hasWeapon);
    this.weaponBar.setVisible(state.hasWeapon);

    if (state.hasWeapon) {
      if (state.isCharging) {
        this.staminaBar.width = Math.round(PARTY_BAR_W * state.chargeProgress);
        const colors = [0x62a8e5, 0xffd24c, 0x5cecff, 0xff5e3a];
        this.staminaBar.fillColor = colors[state.chargeLevel];
        this.staminaText.setText(state.chargeLevel > 0 ? `CHG L${state.chargeLevel}` : 'LOAD');
        this.staminaText.setColor(
          state.chargeLevel >= 3 ? '#ff926b' : state.chargeLevel === 2 ? '#7ef6ff' : '#ffe89a',
        );
      } else {
        const stamRatio = Phaser.Math.Clamp(state.stamina / 100, 0, 1);
        this.staminaBar.width = Math.round(PARTY_BAR_W * stamRatio);
        this.staminaBar.fillColor = state.stamina >= 85 ? 0xffd24c : 0x62a8e5;
        this.staminaText.setText(`${state.stamina}%`);
        this.staminaText.setColor('#ffe89a');
      }

      const isMaxWpn = state.weaponLevel >= 3;
      this.weaponText.setText(
        isMaxWpn ? `${state.weaponName} MAX` : `${state.weaponName} Lv.${state.weaponLevel}`,
      );
      this.weaponText.setColor('#9ee7ff');
      const wpnRatio = isMaxWpn ? 1 : Phaser.Math.Clamp(state.weaponXp / state.weaponXpToNext, 0, 1);
      this.weaponBar.width = Math.round(WEAPON_BAR_W * wpnRatio);
      this.weaponBar.fillColor = isMaxWpn ? 0xff9248 : 0x5cecff;
    } else {
      this.weaponText.setText('Unarmed');
      this.weaponText.setColor('#7f92a8');
    }

    this.levelText.setText(`HERO  Lv.${state.level}`);

    const dogRatio = Phaser.Math.Clamp(state.dogHp / state.dogMaxHp, 0, 1);
    this.dogHpBar.width = Math.round(PARTY_BAR_W * dogRatio);
    this.dogHpBar.fillColor = dogRatio < 0.3 ? 0xe64949 : 0xe89c46;
    this.dogHpText.setText(`${state.dogHp}/${state.dogMaxHp}`);
    this.dogStateText.setText(`GOUDVIS · ${DOG_STATE_LABELS[state.dogState]}`);

    const heroActive = state.activeChar === 'hero';
    this.heroActiveRing.setStrokeStyle(1, heroActive ? 0xffe066 : 0x5c728a, heroActive ? 1 : 0.7);
    this.dogActiveRing.setStrokeStyle(1, heroActive ? 0x5c728a : 0xffe066, heroActive ? 0.7 : 1);

    const inv = state.inventory;
    this.invText.setText(`Ash:${inv.ash} Wax:${inv.wax} Rt:${inv.root} Wt:${inv.water}`);
    this.spellFireText.setAlpha(inv.ash >= 1 && inv.wax >= 1 ? 1 : 0.45);
    this.spellHealText.setAlpha(inv.root >= 1 && inv.water >= 1 ? 1 : 0.45);

    // Objective line, wave counter + boss bar
    this.objectiveText.setText(state.objectiveText ?? '');
    this.objectiveText.setColor(state.objectiveColor);
    this.waveBadge.setVisible(!!state.waveText);
    if (state.waveText) {
      this.waveText.setText(state.waveText);
      this.waveBg.setSize(Math.ceil(this.waveText.width) + 16, 20);
    }
    const showBoss = !!state.boss && !state.boss.defeated;

    this.bossBarContainer.setVisible(showBoss);
    if (showBoss && state.boss) {
      const ratio = Phaser.Math.Clamp(state.boss.hp / state.boss.maxHp, 0, 1);
      this.bossHpBar.width = Math.round(BOSS_BAR_W * ratio);
      this.bossHpBar.fillColor = state.boss.chestOpen ? 0xff4070 : 0xb83757;
      this.bossNameText.setText(`${state.boss.name} (${state.boss.hp}/${state.boss.maxHp})`);
      this.bossStateBadge.setText(state.boss.chestOpen ? 'RIBCAGE OPEN — STRIKE!' : 'ARMORED');
      this.bossStateBadge.setColor(state.boss.chestOpen ? '#ffe066' : '#a9b5c7');
    }
    this.layoutDialog();
  }

  private onHudMessage(payload: HudMessage): void {
    this.dialogText.setText(payload.text);
    this.speakerTag.setVisible(!!payload.speaker);
    if (payload.speaker) {
      this.speakerText.setText(payload.speaker);
      this.speakerBg.setSize(Math.ceil(this.speakerText.width) + 16, 20);
    }
    this.layoutDialog();
    this.dialogBox.setVisible(true);

    this.dialogTimer?.remove(false);
    this.dialogTimer = undefined;
    if (payload.durationMs > 0) {
      this.dialogTimer = this.time.delayedCall(payload.durationMs, () => this.hideDialog());
    }
  }

  private hideDialog(): void {
    this.dialogTimer?.remove(false);
    this.dialogTimer = undefined;
    this.dialogBox.setVisible(false);
  }

  /** Grow the box to fit the text and keep it above the boss bar. */
  private layoutDialog(): void {
    const h = Math.max(36, Math.ceil(this.dialogText.height) + 18);
    this.dialogBg.setSize(DIALOG_W, h);
    const bottom = this.bossBarContainer.visible ? 360 : 392;
    this.dialogBox.setY(Math.round(bottom - h / 2));
    this.speakerTag.setPosition(-DIALOG_W / 2 + 8, Math.round(-h / 2) - 4);
  }
}

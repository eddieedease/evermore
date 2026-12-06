import Phaser from 'phaser';
import type { DogState, HudState } from '../types';
import { retroAudio } from '../audio/retroAudio';
import { FONT_HEADING, FONT_UI, pixelText } from '../ui/fonts';
import { useUiCamera } from '../ui/display';

const DOG_STATE_LABELS: Record<DogState, string> = {
  follow: 'Volgt je',
  sniff: 'Snuffelt!',
  dig: 'Graaft!',
  attack: 'Valt aan!',
  controlled: 'Actief',
};

const CONTROLS: Array<[string, string]> = [
  ['WASD / Pijltjes', 'Lopen'],
  ['Spatie (vasthouden)', 'Aanvallen / opladen'],
  ['E', 'Praten · Lezen · Snuffelen'],
  ['Tab', 'Wissel speler / Goudvis'],
  ['1 / 2', 'Vuurbal / Genezing'],
  ['P / Esc', 'Pauze'],
  ['F / M', 'Volledig scherm / Geluid'],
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

const DIALOG_W = 420;

const txt = (
  color: string,
  size = FONT_UI,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.Types.GameObjects.Text.TextStyle => pixelText(color, size, extra);

export class HudScene extends Phaser.Scene {
  private heroHpBar!: Phaser.GameObjects.Rectangle;
  private heroHpText!: Phaser.GameObjects.Text;
  private staminaBar!: Phaser.GameObjects.Rectangle;
  private staminaText!: Phaser.GameObjects.Text;
  private weaponText!: Phaser.GameObjects.Text;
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
    this.setupGlobalShortcuts();

    this.game.events.on('hud-update', this.onHudUpdate, this);
    this.game.events.on('hud-message', this.onHudMessage, this);
    this.game.events.on('hud-message-hide', this.hideDialog, this);
    this.game.events.on('hud-banner', this.onBanner, this);
    this.scale.on('enterfullscreen', this.refreshLabels, this);
    this.scale.on('leavefullscreen', this.refreshLabels, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off('hud-update', this.onHudUpdate, this);
      this.game.events.off('hud-message', this.onHudMessage, this);
      this.game.events.off('hud-message-hide', this.hideDialog, this);
      this.game.events.off('hud-banner', this.onBanner, this);
      this.scale.off('enterfullscreen', this.refreshLabels, this);
      this.scale.off('leavefullscreen', this.refreshLabels, this);
    });
  }

  private buildPartyPanel(): void {
    // Compact panel sized for the 8px pixel font (1 font pixel = 1 canvas pixel)
    const x = 6;
    const y = 6;
    const w = 156;
    const right = x + w - 4;
    const barX = x + 28;
    const barW = 82;

    const bg = this.add.rectangle(x, y, w, 60, 0x0f1621, 0.86).setOrigin(0);
    bg.setStrokeStyle(1, 0x4b627d, 0.95);

    // Hero row
    this.heroActiveRing = this.add.rectangle(x + 4, y + 4, 20, 24, 0x263d54, 0.72).setOrigin(0);
    this.heroActiveRing.setStrokeStyle(1, 0xffe066, 1);
    this.add.image(x + 14, y + 16, 'hero', 0);

    this.levelText = this.add.text(barX, y + 3, 'SPELER  Lv.1', txt('#f2f6fc'));

    this.add.rectangle(barX, y + 13, barW, 4, 0x25303d).setOrigin(0);
    this.heroHpBar = this.add.rectangle(barX, y + 13, barW, 4, 0x49c964).setOrigin(0);
    this.heroHpText = this.add.text(right, y + 11, '100/100', txt('#d8f5de')).setOrigin(1, 0);

    this.add.rectangle(barX, y + 20, barW, 3, 0x25303d).setOrigin(0);
    this.staminaBar = this.add.rectangle(barX, y + 20, barW, 3, 0xffd24c).setOrigin(0);
    this.staminaText = this.add.text(right, y + 18, '100%', txt('#ffe89a')).setOrigin(1, 0);

    // Weapon row
    this.add.image(x + 14, y + 33, 'weapon-club').setScale(0.75);
    this.weaponText = this.add.text(barX, y + 28, 'Botknots Lv.1', txt('#9ee7ff'));
    this.add.rectangle(x + 96, y + 30, 56, 3, 0x222d3b).setOrigin(0);
    this.weaponBar = this.add.rectangle(x + 96, y + 30, 0, 3, 0x5cecff).setOrigin(0);

    // Goudvis row
    this.dogActiveRing = this.add.rectangle(x + 4, y + 37, 20, 19, 0x263d54, 0.45).setOrigin(0);
    this.dogActiveRing.setStrokeStyle(1, 0x5c728a, 0.8);
    this.add.image(x + 14, y + 46, 'dog', 0);

    this.dogStateText = this.add.text(barX, y + 38, 'GOUDVIS · Volgt je', txt('#edf2fa'));
    this.add.rectangle(barX, y + 49, barW, 4, 0x25303d).setOrigin(0);
    this.dogHpBar = this.add.rectangle(barX, y + 49, barW, 4, 0xe89c46).setOrigin(0);
    this.dogHpText = this.add.text(right, y + 47, '60/60', txt('#fce5c5')).setOrigin(1, 0);
  }

  private buildPauseButton(): void {
    const cx = 320;
    const cy = 13;
    const bg = this.add.rectangle(cx, cy, 44, 14, 0x101824, 0.86);
    bg.setStrokeStyle(1, 0x4b627d, 0.95);
    bg.setInteractive({ useHandCursor: true });
    this.pauseBtnLabel = this.add.text(cx, cy, 'PAUZE', txt('#dce8f5')).setOrigin(0.5);

    bg.on('pointerover', () => bg.setStrokeStyle(1, 0xffe066, 1));
    bg.on('pointerout', () => bg.setStrokeStyle(1, 0x4b627d, 0.95));
    bg.on('pointerdown', () => {
      retroAudio.unlock();
      this.togglePause();
    });
  }

  /** "GOLF 2/5 · 4 OVER" badge under the pause button + big centred wave banner. */
  private buildWaveUi(): void {
    this.waveBg = this.add.rectangle(0, 0, 100, 13, 0x1c1026, 0.88);
    this.waveBg.setStrokeStyle(1, 0xc792ff, 0.9);
    this.waveText = this.add.text(0, 0, '', txt('#e9d4ff')).setOrigin(0.5);
    this.waveBadge = this.add.container(320, 31, [this.waveBg, this.waveText]);
    this.waveBadge.setVisible(false);

    this.bannerTitle = this.add.text(0, -8, '', txt('#ffe078', FONT_HEADING, { stroke: '#1a1008', strokeThickness: 3 })).setOrigin(0.5);
    this.bannerSub = this.add.text(0, 10, '', txt('#e9d4ff', FONT_UI, { stroke: '#10101a', strokeThickness: 2 })).setOrigin(0.5);
    this.banner = this.add.container(320, 150, [this.bannerTitle, this.bannerSub]);
    this.banner.setDepth(300);
    this.banner.setAlpha(0);
  }

  private onBanner(payload: { title: string; subtitle: string }): void {
    this.bannerTitle.setText(payload.title);
    this.bannerSub.setText(payload.subtitle);
    this.tweens.killTweensOf(this.banner);
    this.banner.setAlpha(0);
    this.banner.setScale(1.3);
    this.tweens.add({
      targets: this.banner,
      alpha: 1,
      scale: 1,
      duration: 220,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({ targets: this.banner, alpha: 0, delay: 1500, duration: 400 });
      },
    });
  }

  private buildAlchemyPanel(): void {
    const w = 132;
    const x = 640 - w - 6;
    const y = 6;

    const bg = this.add.rectangle(x, y, w, 60, 0x0f1621, 0.86).setOrigin(0);
    bg.setStrokeStyle(1, 0x4b627d, 0.95);

    this.add.text(x + 5, y + 3, 'ALCHEMIE', txt('#9ecbff'));
    this.invText = this.add.text(x + 5, y + 13, 'As:1  Was:1  Wor:1  Wat:1', txt('#eef3f8'));
    this.spellFireText = this.add.text(x + 5, y + 23, '[1] Vuurbal (As+Was)', txt('#ffb469'));
    this.spellHealText = this.add.text(x + 5, y + 32, '[2] Genezing (Wor+Wat)', txt('#8cf295'));
    this.add.rectangle(x + 4, y + 43, w - 8, 1, 0x4b627d, 0.7).setOrigin(0);
    this.objectiveText = this.add.text(x + 5, y + 47, '', txt('#e5d483'));
  }

  private buildBossBar(): void {
    const bg = this.add.rectangle(0, 0, 300, 20, 0x160c1c, 0.9);
    bg.setStrokeStyle(1, 0xa84e82, 0.95);

    this.bossNameText = this.add.text(-145, -8, 'PANTSER-SPIN THRAXX', txt('#ffb8d0'));
    this.bossStateBadge = this.add.text(145, -8, 'GEPANTSERD', txt('#b8c4d4')).setOrigin(1, 0);

    const barBg = this.add.rectangle(-145, 2, 290, 4, 0x2e172a).setOrigin(0);
    this.bossHpBar = this.add.rectangle(-145, 2, 290, 4, 0xe63956).setOrigin(0);

    this.bossBarContainer = this.add.container(320, 384, [
      bg,
      barBg,
      this.bossHpBar,
      this.bossNameText,
      this.bossStateBadge,
    ]);
    this.bossBarContainer.setVisible(false);
  }

  private buildDialogBox(): void {
    this.dialogBg = this.add.rectangle(0, 0, DIALOG_W, 24, 0x101828, 0.95);
    this.dialogBg.setStrokeStyle(1, 0xc9b47a, 0.95);

    this.dialogText = this.add
      .text(0, 0, '', {
        ...txt('#f7f4e9'),
        wordWrap: { width: DIALOG_W - 16 },
        align: 'center',
        lineSpacing: 2,
      })
      .setOrigin(0.5);

    this.speakerBg = this.add.rectangle(0, 0, 60, 12, 0x2a1f12, 1).setOrigin(0, 0.5);
    this.speakerBg.setStrokeStyle(1, 0xc9b47a, 0.95);
    this.speakerText = this.add.text(5, 0, '', txt('#ffe078')).setOrigin(0, 0.5);
    this.speakerTag = this.add.container(0, 0, [this.speakerBg, this.speakerText]);

    this.dialogBox = this.add.container(320, 330, [this.dialogBg, this.dialogText, this.speakerTag]);
    this.dialogBox.setDepth(400);
    this.dialogBox.setVisible(false);
  }

  private buildPauseOverlay(): void {
    const dimmer = this.add.rectangle(320, 200, 640, 400, 0x06090e, 0.72);
    dimmer.setInteractive(); // Block clicks from passing through while paused

    const panel = this.add.rectangle(320, 200, 170, 176, 0x111a26, 0.96);
    panel.setStrokeStyle(1, 0xd4b978, 1);

    const title = this.add.text(320, 128, 'GEPAUZEERD', txt('#ffe078', FONT_HEADING)).setOrigin(0.5);

    const items: Phaser.GameObjects.GameObject[] = [dimmer, panel, title];

    const specs: Array<{ label: string; action: () => void; tag?: 'fs' | 'sfx' }> = [
      { label: 'HERVATTEN', action: () => this.setPaused(false) },
      {
        label: 'HERSTART HUIDIG VELD',
        action: () => {
          this.setPaused(false);
          this.game.events.emit('request-restart-field');
        },
      },
      { label: 'VOLLEDIG SCHERM', action: () => this.toggleFullscreen(), tag: 'fs' },
      { label: 'GELUID', action: () => this.toggleAudio(), tag: 'sfx' },
      { label: 'BESTURING', action: () => this.controlsOverlay.setVisible(true) },
      {
        label: 'TERUG NAAR HOOFDMENU',
        action: () => {
          this.setPaused(false);
          this.scene.stop('GameScene');
          this.scene.start('MenuScene');
        },
      },
    ];

    specs.forEach((spec, idx) => {
      const y = 152 + idx * 19;
      const bg = this.add.rectangle(320, y, 140, 15, 0x1a2838, 0.95);
      bg.setStrokeStyle(1, 0x4c6680, 1);
      bg.setInteractive({ useHandCursor: true });

      const text = this.add.text(320, y, spec.label, txt('#e6eff8')).setOrigin(0.5);
      if (spec.tag === 'fs') this.pauseFsText = text;
      if (spec.tag === 'sfx') this.pauseSfxText = text;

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
    const panel = this.add.rectangle(320, 200, 300, 150, 0x0d141e, 0.98);
    panel.setStrokeStyle(1, 0xd4b978, 1);
    panel.setInteractive();
    panel.on('pointerdown', () => this.controlsOverlay.setVisible(false));

    const items: Phaser.GameObjects.GameObject[] = [
      panel,
      this.add.text(320, 140, 'BESTURING', txt('#ffe078', FONT_HEADING)).setOrigin(0.5),
    ];
    CONTROLS.forEach(([key, what], i) => {
      const y = 158 + i * 11;
      items.push(this.add.text(270, y, key, txt('#9ee7ff')).setOrigin(1, 0));
      items.push(this.add.text(278, y, what, txt('#e6eff8')));
    });
    items.push(this.add.text(320, 264, 'druk op een toets om terug te gaan', txt('#8ea3b8')).setOrigin(0.5));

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

  private togglePause(): void {
    retroAudio.unlock();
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
      this.pauseBtnLabel.setText(this.paused ? 'VERDER' : 'PAUZE');
      this.pauseBtnLabel.setColor(this.paused ? '#ffe066' : '#dce8f5');
    }
    if (this.pauseFsText) {
      this.pauseFsText.setText(`VOLLEDIG SCHERM: ${this.scale.isFullscreen ? 'AAN' : 'UIT'}`);
    }
    if (this.pauseSfxText) {
      this.pauseSfxText.setText(`GELUID: ${retroAudio.isMuted() ? 'UIT' : 'AAN'}`);
    }
  }

  private onHudUpdate(state: HudState): void {
    const heroRatio = Phaser.Math.Clamp(state.heroHp / state.heroMaxHp, 0, 1);
    this.heroHpBar.width = Math.round(82 * heroRatio);
    this.heroHpBar.fillColor = heroRatio < 0.3 ? 0xe64949 : 0x49c964;
    this.heroHpText.setText(`${state.heroHp}/${state.heroMaxHp}`);

    if (state.isCharging) {
      this.staminaBar.width = Math.round(82 * state.chargeProgress);
      const colors = [0x62a8e5, 0xffd24c, 0x5cecff, 0xff5e3a];
      this.staminaBar.fillColor = colors[state.chargeLevel];
      this.staminaText.setText(state.chargeLevel > 0 ? `CHG L${state.chargeLevel}` : 'LAADT');
      this.staminaText.setColor(
        state.chargeLevel >= 3 ? '#ff926b' : state.chargeLevel === 2 ? '#7ef6ff' : '#ffe89a',
      );
    } else {
      const stamRatio = Phaser.Math.Clamp(state.stamina / 100, 0, 1);
      this.staminaBar.width = Math.round(82 * stamRatio);
      this.staminaBar.fillColor = state.stamina >= 85 ? 0xffd24c : 0x62a8e5;
      this.staminaText.setText(`${state.stamina}%`);
      this.staminaText.setColor('#ffe89a');
    }

    const isMaxWpn = state.weaponLevel >= 3;
    this.weaponText.setText(
      isMaxWpn ? `${state.weaponName} MAX` : `${state.weaponName} Lv.${state.weaponLevel}`,
    );
    const wpnRatio = isMaxWpn ? 1 : Phaser.Math.Clamp(state.weaponXp / state.weaponXpToNext, 0, 1);
    this.weaponBar.width = Math.round(56 * wpnRatio);
    this.weaponBar.fillColor = isMaxWpn ? 0xff9248 : 0x5cecff;

    this.levelText.setText(`SPELER  Lv.${state.level}`);

    const dogRatio = Phaser.Math.Clamp(state.dogHp / state.dogMaxHp, 0, 1);
    this.dogHpBar.width = Math.round(82 * dogRatio);
    this.dogHpBar.fillColor = dogRatio < 0.3 ? 0xe64949 : 0xe89c46;
    this.dogHpText.setText(`${state.dogHp}/${state.dogMaxHp}`);
    this.dogStateText.setText(`GOUDVIS · ${DOG_STATE_LABELS[state.dogState]}`);

    const heroActive = state.activeChar === 'hero';
    this.heroActiveRing.setStrokeStyle(1, heroActive ? 0xffe066 : 0x5c728a, heroActive ? 1 : 0.7);
    this.dogActiveRing.setStrokeStyle(1, heroActive ? 0x5c728a : 0xffe066, heroActive ? 0.7 : 1);

    const inv = state.inventory;
    this.invText.setText(`As:${inv.ash}  Was:${inv.wax}  Wor:${inv.root}  Wat:${inv.water}`);
    this.spellFireText.setAlpha(inv.ash >= 1 && inv.wax >= 1 ? 1 : 0.45);
    this.spellHealText.setAlpha(inv.root >= 1 && inv.water >= 1 ? 1 : 0.45);

    // Objective line, wave counter + boss bar
    this.objectiveText.setText(state.objectiveText ?? '');
    this.objectiveText.setColor(state.objectiveColor);
    this.waveBadge.setVisible(!!state.waveText);
    if (state.waveText) {
      this.waveText.setText(state.waveText);
      this.waveBg.setSize(Math.ceil(this.waveText.width) + 12, 13);
    }
    const showBoss = !!state.boss && !state.boss.defeated;

    this.bossBarContainer.setVisible(showBoss);
    if (showBoss && state.boss) {
      const ratio = Phaser.Math.Clamp(state.boss.hp / state.boss.maxHp, 0, 1);
      this.bossHpBar.width = Math.round(290 * ratio);
      this.bossHpBar.fillColor = state.boss.chestOpen ? 0xff4070 : 0xb83757;
      this.bossNameText.setText(`${state.boss.name} (${state.boss.hp}/${state.boss.maxHp})`);
      this.bossStateBadge.setText(state.boss.chestOpen ? 'BORSTKAS OPEN — SLA NU!' : 'GEPANTSERD');
      this.bossStateBadge.setColor(state.boss.chestOpen ? '#ffe066' : '#a9b5c7');
    }
    this.layoutDialog();
  }

  private onHudMessage(payload: HudMessage): void {
    this.dialogText.setText(payload.text);
    this.speakerTag.setVisible(!!payload.speaker);
    if (payload.speaker) {
      this.speakerText.setText(payload.speaker);
      this.speakerBg.setSize(Math.ceil(this.speakerText.width) + 10, 12);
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
    const h = Math.max(20, Math.ceil(this.dialogText.height) + 12);
    this.dialogBg.setSize(DIALOG_W, h);
    const bottom = this.bossBarContainer.visible ? 370 : 394;
    this.dialogBox.setY(Math.round(bottom - h / 2));
    this.speakerTag.setPosition(-DIALOG_W / 2 + 4, Math.round(-h / 2) - 1);
  }
}

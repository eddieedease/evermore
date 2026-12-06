import Phaser from 'phaser';
import type { DogState, HudState } from '../types';
import { retroAudio } from '../audio/retroAudio';

const DOG_STATE_LABELS: Record<DogState, string> = {
  follow: 'Volgt je',
  sniff: 'Snuffelt!',
  dig: 'Graaft!',
  attack: 'Valt aan!',
  controlled: 'Actief',
};

interface PauseBtn {
  bg: Phaser.GameObjects.Rectangle;
  text: Phaser.GameObjects.Text;
  action: () => void;
}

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

  // Quick-action toolbar buttons
  private pauseBtnLabel!: Phaser.GameObjects.Text;
  private fsBtnLabel!: Phaser.GameObjects.Text;
  private sfxBtnLabel!: Phaser.GameObjects.Text;

  // Boss HP bar overlay for Field 2
  private bossBarContainer!: Phaser.GameObjects.Container;
  private bossNameText!: Phaser.GameObjects.Text;
  private bossHpBar!: Phaser.GameObjects.Rectangle;
  private bossStateBadge!: Phaser.GameObjects.Text;

  // Dialog toast
  private dialogBox!: Phaser.GameObjects.Container;
  private dialogText!: Phaser.GameObjects.Text;
  private dialogTimer?: Phaser.Time.TimerEvent;

  // Pause menu overlay
  private paused = false;
  private pauseOverlay!: Phaser.GameObjects.Container;
  private pauseButtons: PauseBtn[] = [];
  private pauseSelected = 0;
  private pauseFsText!: Phaser.GameObjects.Text;
  private pauseSfxText!: Phaser.GameObjects.Text;

  constructor() {
    super({ key: 'HudScene' });
  }

  public create(): void {
    this.paused = false;
    this.pauseButtons = [];
    this.pauseSelected = 0;

    this.buildPartyPanel();
    this.buildTopToolbar();
    this.buildAlchemyPanel();
    this.buildBossBar();
    this.buildControlsStrip();
    this.buildDialogBox();
    this.buildPauseOverlay();
    this.setupGlobalShortcuts();

    this.game.events.on('hud-update', this.onHudUpdate, this);
    this.game.events.on('hud-message', this.onHudMessage, this);
    this.scale.on('enterfullscreen', this.refreshToolbarLabels, this);
    this.scale.on('leavefullscreen', this.refreshToolbarLabels, this);

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off('hud-update', this.onHudUpdate, this);
      this.game.events.off('hud-message', this.onHudMessage, this);
      this.scale.off('enterfullscreen', this.refreshToolbarLabels, this);
      this.scale.off('leavefullscreen', this.refreshToolbarLabels, this);
    });
  }

  private buildPartyPanel(): void {
    const x = 10;
    const y = 10;

    const bg = this.add.rectangle(x, y, 224, 94, 0x0f1621, 0.86).setOrigin(0);
    bg.setStrokeStyle(1.5, 0x4b627d, 0.95);

    this.heroActiveRing = this.add
      .rectangle(x + 6, y + 6, 28, 30, 0x263d54, 0.72)
      .setOrigin(0);
    this.heroActiveRing.setStrokeStyle(1.5, 0xffe066, 1);
    this.add.image(x + 20, y + 21, 'hero', 0).setScale(1.25);

    this.levelText = this.add.text(x + 40, y + 5, 'SPELER  Lv.1', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#f2f6fc',
    });

    // Hero HP
    this.add.rectangle(x + 40, y + 19, 114, 7, 0x25303d).setOrigin(0);
    this.heroHpBar = this.add.rectangle(x + 40, y + 19, 114, 7, 0x49c964).setOrigin(0);
    this.heroHpText = this.add.text(x + 158, y + 17, '100/100', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '10px',
      color: '#d8f5de',
    });

    // Power / Charge meter
    this.add.rectangle(x + 40, y + 29, 114, 6, 0x25303d).setOrigin(0);
    this.staminaBar = this.add.rectangle(x + 40, y + 29, 114, 6, 0xffd24c).setOrigin(0);
    this.staminaText = this.add.text(x + 158, y + 27, '100%', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '9px',
      color: '#ffe89a',
    });

    // Weapon Level & XP bar
    this.add.image(x + 20, y + 46, 'weapon-club').setScale(1);
    this.weaponText = this.add.text(x + 40, y + 40, 'Botknots Lv.1', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#9ee7ff',
    });
    this.add.rectangle(x + 132, y + 43, 82, 5, 0x222d3b).setOrigin(0);
    this.weaponBar = this.add.rectangle(x + 132, y + 43, 0, 5, 0x5cecff).setOrigin(0);

    // Dog row
    this.dogActiveRing = this.add
      .rectangle(x + 6, y + 60, 28, 28, 0x263d54, 0.45)
      .setOrigin(0);
    this.dogActiveRing.setStrokeStyle(1.5, 0x5c728a, 0.8);
    this.add.image(x + 20, y + 74, 'dog', 0).setScale(1.3);

    this.dogStateText = this.add.text(x + 40, y + 60, 'GOUDVIS · Volgt je', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#edf2fa',
    });

    this.add.rectangle(x + 40, y + 75, 114, 7, 0x25303d).setOrigin(0);
    this.dogHpBar = this.add.rectangle(x + 40, y + 75, 114, 7, 0xe89c46).setOrigin(0);
    this.dogHpText = this.add.text(x + 158, y + 73, '60/60', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '10px',
      color: '#fce5c5',
    });
  }

  private buildTopToolbar(): void {
    // Compact clickable buttons in top-center: Pause, Fullscreen, SFX
    const y = 21;

    const makeBtn = (
      cx: number,
      w: number,
      label: string,
      onClick: () => void,
    ): Phaser.GameObjects.Text => {
      const bg = this.add.rectangle(cx, y, w, 22, 0x101824, 0.86);
      bg.setStrokeStyle(1.5, 0x4b627d, 0.95);
      bg.setInteractive({ useHandCursor: true });

      const txt = this.add
        .text(cx, y, label, {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '9px',
          fontStyle: 'bold',
          color: '#dce8f5',
        })
        .setOrigin(0.5);

      bg.on('pointerover', () => {
        bg.setFillStyle(0x21354a, 0.95);
        bg.setStrokeStyle(1.5, 0xffe066, 1);
      });
      bg.on('pointerout', () => {
        bg.setFillStyle(0x101824, 0.86);
        bg.setStrokeStyle(1.5, 0x4b627d, 0.95);
      });
      bg.on('pointerdown', () => {
        retroAudio.unlock();
        onClick();
      });

      return txt;
    };

    this.pauseBtnLabel = makeBtn(272, 62, 'II PAUZE', () => this.togglePause());
    this.fsBtnLabel = makeBtn(338, 62, '[ ] FULL', () => this.toggleFullscreen());
    this.sfxBtnLabel = makeBtn(396, 46, 'SFX', () => this.toggleAudio());
    this.refreshToolbarLabels();
  }

  private buildAlchemyPanel(): void {
    const w = 204;
    const x = 640 - w - 10;
    const y = 10;

    const bg = this.add.rectangle(x, y, w, 82, 0x0f1621, 0.86).setOrigin(0);
    bg.setStrokeStyle(1.5, 0x4b627d, 0.95);

    this.add.text(x + 8, y + 5, 'ALCHEMIE', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '10px',
      fontStyle: 'bold',
      color: '#9ecbff',
    });

    this.invText = this.add.text(x + 8, y + 20, 'As:1  Was:1  Wor:1  Wat:1', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '10px',
      color: '#eef3f8',
    });

    this.spellFireText = this.add.text(x + 8, y + 35, '[1] Vuurbal (As+Was)', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '10px',
      color: '#ffb469',
    });

    this.spellHealText = this.add.text(x + 8, y + 49, '[2] Genezing (Wor+Wat)', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '10px',
      color: '#8cf295',
    });

    this.objectiveText = this.add.text(x + 8, y + 65, 'Dal: 6/6 monsters over', {
      fontFamily: 'ui-monospace, monospace',
      fontSize: '9px',
      fontStyle: 'bold',
      color: '#e5d483',
    });
  }

  private buildBossBar(): void {
    const bg = this.add.rectangle(0, 0, 380, 30, 0x160c1c, 0.9);
    bg.setStrokeStyle(1.5, 0xa84e82, 0.95);

    this.bossNameText = this.add
      .text(-180, -11, 'PANTSER-SPIN THRAXX', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '10px',
        fontStyle: 'bold',
        color: '#ffb8d0',
      })
      .setOrigin(0, 0);

    this.bossStateBadge = this.add
      .text(180, -11, 'GEPANTSERD', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '9px',
        fontStyle: 'bold',
        color: '#b8c4d4',
      })
      .setOrigin(1, 0);

    const barBg = this.add.rectangle(-180, 3, 360, 8, 0x2e172a).setOrigin(0);
    this.bossHpBar = this.add.rectangle(-180, 3, 360, 8, 0xe63956).setOrigin(0);

    this.bossBarContainer = this.add.container(320, 358, [
      bg,
      barBg,
      this.bossHpBar,
      this.bossNameText,
      this.bossStateBadge,
    ]);
    this.bossBarContainer.setVisible(false);
  }

  private buildControlsStrip(): void {
    const bar = this.add.rectangle(320, 389, 624, 18, 0x0c121a, 0.84);
    bar.setStrokeStyle(1, 0x34465c, 0.85);

    this.add
      .text(
        320,
        389,
        'WASD/Pijltjes: Loop | Spatie (vasthouden): Charge | E: Snuffel | Tab: Wissel | 1/2: Alchemie | P: Pauze | F: Full',
        {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '9px',
          color: '#c4d2e0',
        },
      )
      .setOrigin(0.5);
  }

  private buildDialogBox(): void {
    const bg = this.add.rectangle(0, 0, 560, 46, 0x101828, 0.94);
    bg.setStrokeStyle(2, 0xc9b47a, 0.95);

    this.dialogText = this.add
      .text(0, 0, '', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '10px',
        color: '#f7f4e9',
        wordWrap: { width: 536 },
        align: 'center',
      })
      .setOrigin(0.5);

    this.dialogBox = this.add.container(320, 314, [bg, this.dialogText]);
    this.dialogBox.setVisible(false);
  }

  private buildPauseOverlay(): void {
    const dimmer = this.add.rectangle(320, 200, 640, 400, 0x06090e, 0.72);
    dimmer.setInteractive(); // Block clicks from passing through while paused

    const panel = this.add.rectangle(320, 200, 300, 244, 0x111a26, 0.96);
    panel.setStrokeStyle(2, 0xd4b978, 1);

    const title = this.add
      .text(320, 102, 'GEPAUZEERD', {
        fontFamily: 'ui-monospace, monospace',
        fontSize: '20px',
        fontStyle: 'bold',
        color: '#ffe078',
      })
      .setOrigin(0.5);

    const items: Phaser.GameObjects.GameObject[] = [dimmer, panel, title];

    const specs: Array<{
      label: string;
      action: () => void;
      tag?: 'fs' | 'sfx';
    }> = [
      { label: 'HERVATTEN  [P / Esc]', action: () => this.setPaused(false) },
      {
        label: 'HERSTART HUIDIG VELD',
        action: () => {
          this.setPaused(false);
          this.game.events.emit('request-restart-field');
        },
      },
      {
        label: 'VOLLEDIG SCHERM  [F]',
        action: () => this.toggleFullscreen(),
        tag: 'fs',
      },
      {
        label: 'GELUID: AAN  [M]',
        action: () => this.toggleAudio(),
        tag: 'sfx',
      },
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
      const y = 142 + idx * 34;
      const bg = this.add.rectangle(320, y, 248, 26, 0x1a2838, 0.95);
      bg.setStrokeStyle(1.5, 0x4c6680, 1);
      bg.setInteractive({ useHandCursor: true });

      const text = this.add
        .text(320, y, spec.label, {
          fontFamily: 'ui-monospace, monospace',
          fontSize: '10px',
          fontStyle: 'bold',
          color: '#e6eff8',
        })
        .setOrigin(0.5);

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
    this.refreshToolbarLabels();
  }

  private setupGlobalShortcuts(): void {
    const kb = this.input.keyboard;
    if (!kb) return;

    kb.on('keydown-P', () => this.togglePause());
    kb.on('keydown-ESC', () => this.togglePause());
    kb.on('keydown-F', () => this.toggleFullscreen());
    kb.on('keydown-M', () => this.toggleAudio());

    kb.on('keydown-UP', () => {
      if (!this.paused) return;
      retroAudio.switchChar();
      this.pauseSelected =
        (this.pauseSelected - 1 + this.pauseButtons.length) %
        this.pauseButtons.length;
      this.refreshPauseSelection();
    });
    kb.on('keydown-W', () => {
      if (!this.paused) return;
      retroAudio.switchChar();
      this.pauseSelected =
        (this.pauseSelected - 1 + this.pauseButtons.length) %
        this.pauseButtons.length;
      this.refreshPauseSelection();
    });
    kb.on('keydown-DOWN', () => {
      if (!this.paused) return;
      retroAudio.switchChar();
      this.pauseSelected = (this.pauseSelected + 1) % this.pauseButtons.length;
      this.refreshPauseSelection();
    });
    kb.on('keydown-S', () => {
      if (!this.paused) return;
      retroAudio.switchChar();
      this.pauseSelected = (this.pauseSelected + 1) % this.pauseButtons.length;
      this.refreshPauseSelection();
    });
    kb.on('keydown-ENTER', () => {
      if (!this.paused) return;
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
      if (this.scene.isActive('GameScene')) {
        this.scene.pause('GameScene');
      }
      this.pauseSelected = 0;
      this.refreshPauseSelection();
      this.pauseOverlay.setVisible(true);
    } else {
      this.pauseOverlay.setVisible(false);
      if (this.scene.isPaused('GameScene')) {
        this.scene.resume('GameScene');
      }
    }
    this.refreshToolbarLabels();
  }

  private refreshPauseSelection(): void {
    this.pauseButtons.forEach((btn, idx) => {
      const selected = idx === this.pauseSelected;
      btn.bg.setFillStyle(selected ? 0x263e57 : 0x182534, 0.96);
      btn.bg.setStrokeStyle(1.5, selected ? 0xffe066 : 0x455e78, 1);
      btn.text.setColor(selected ? '#ffe680' : '#d8e4f0');
    });
  }

  private toggleFullscreen(): void {
    if (this.scale.isFullscreen) {
      this.scale.stopFullscreen();
    } else {
      this.scale.startFullscreen();
    }
    this.time.delayedCall(60, () => this.refreshToolbarLabels());
  }

  private toggleAudio(): void {
    retroAudio.unlock();
    retroAudio.toggleMute();
    this.refreshToolbarLabels();
  }

  private refreshToolbarLabels(): void {
    const isFs = this.scale.isFullscreen;
    const isMuted = retroAudio.isMuted();

    if (this.pauseBtnLabel) {
      this.pauseBtnLabel.setText(this.paused ? '> VERDER' : 'II PAUZE');
      this.pauseBtnLabel.setColor(this.paused ? '#ffe066' : '#dce8f5');
    }
    if (this.fsBtnLabel) {
      this.fsBtnLabel.setText(isFs ? 'VENSTER' : '[ ] FULL');
      this.fsBtnLabel.setColor(isFs ? '#9ee7ff' : '#dce8f5');
    }
    if (this.sfxBtnLabel) {
      this.sfxBtnLabel.setText(isMuted ? 'UIT' : 'SFX');
      this.sfxBtnLabel.setColor(isMuted ? '#e07a7a' : '#dce8f5');
    }
    if (this.pauseFsText) {
      this.pauseFsText.setText(
        isFs ? 'VOLLEDIG SCHERM: AAN  [F]' : 'VOLLEDIG SCHERM: UIT  [F]',
      );
    }
    if (this.pauseSfxText) {
      this.pauseSfxText.setText(
        isMuted ? 'GELUID (SFX): UIT  [M]' : 'GELUID (SFX): AAN  [M]',
      );
    }
  }

  private onHudUpdate(state: HudState): void {
    const heroRatio = Phaser.Math.Clamp(state.heroHp / state.heroMaxHp, 0, 1);
    this.heroHpBar.width = Math.round(114 * heroRatio);
    this.heroHpBar.fillColor = heroRatio < 0.3 ? 0xe64949 : 0x49c964;
    this.heroHpText.setText(`${state.heroHp}/${state.heroMaxHp}`);

    if (state.isCharging) {
      this.staminaBar.width = Math.round(114 * state.chargeProgress);
      const colors = [0x62a8e5, 0xffd24c, 0x5cecff, 0xff5e3a];
      this.staminaBar.fillColor = colors[state.chargeLevel];
      this.staminaText.setText(
        state.chargeLevel > 0 ? `CHG L${state.chargeLevel}` : 'LAADT...',
      );
      this.staminaText.setColor(
        state.chargeLevel >= 3
          ? '#ff926b'
          : state.chargeLevel === 2
            ? '#7ef6ff'
            : '#ffe89a',
      );
    } else {
      const stamRatio = Phaser.Math.Clamp(state.stamina / 100, 0, 1);
      this.staminaBar.width = Math.round(114 * stamRatio);
      this.staminaBar.fillColor = state.stamina >= 85 ? 0xffd24c : 0x62a8e5;
      this.staminaText.setText(`${state.stamina}%`);
      this.staminaText.setColor('#ffe89a');
    }

    const isMaxWpn = state.weaponLevel >= 3;
    this.weaponText.setText(
      isMaxWpn
        ? `${state.weaponName} MAX`
        : `${state.weaponName} Lv.${state.weaponLevel}`,
    );
    const wpnRatio = isMaxWpn
      ? 1
      : Phaser.Math.Clamp(state.weaponXp / state.weaponXpToNext, 0, 1);
    this.weaponBar.width = Math.round(82 * wpnRatio);
    this.weaponBar.fillColor = isMaxWpn ? 0xff9248 : 0x5cecff;

    this.levelText.setText(`SPELER  Lv.${state.level}`);

    const dogRatio = Phaser.Math.Clamp(state.dogHp / state.dogMaxHp, 0, 1);
    this.dogHpBar.width = Math.round(114 * dogRatio);
    this.dogHpBar.fillColor = dogRatio < 0.3 ? 0xe64949 : 0xe89c46;
    this.dogHpText.setText(`${state.dogHp}/${state.dogMaxHp}`);
    this.dogStateText.setText(`GOUDVIS · ${DOG_STATE_LABELS[state.dogState]}`);

    if (state.activeChar === 'hero') {
      this.heroActiveRing.setStrokeStyle(1.5, 0xffe066, 1);
      this.dogActiveRing.setStrokeStyle(1.5, 0x5c728a, 0.7);
    } else {
      this.heroActiveRing.setStrokeStyle(1.5, 0x5c728a, 0.7);
      this.dogActiveRing.setStrokeStyle(1.5, 0xffe066, 1);
    }

    const inv = state.inventory;
    this.invText.setText(
      `As:${inv.ash}  Was:${inv.wax}  Wor:${inv.root}  Wat:${inv.water}`,
    );

    const canFire = inv.ash >= 1 && inv.wax >= 1;
    const canHeal = inv.root >= 1 && inv.water >= 1;
    this.spellFireText.setAlpha(canFire ? 1 : 0.45);
    this.spellHealText.setAlpha(canHeal ? 1 : 0.45);

    if (state.zone === 'valley') {
      if (state.portalOpen) {
        this.objectiveText.setText('PORTAAL OPEN (NO-ruïne!)');
        this.objectiveText.setColor('#c792ff');
      } else {
        this.objectiveText.setText(
          `Dal: ${state.valleyEnemiesRemaining}/${state.valleyEnemiesTotal} monsters over`,
        );
        this.objectiveText.setColor('#e5d483');
      }
      this.bossBarContainer.setVisible(false);
    } else if (state.objectiveText) {
      this.objectiveText.setText(state.objectiveText);
      this.objectiveText.setColor(state.objectiveColor);
      this.bossBarContainer.setVisible(false);
    } else {
      this.objectiveText.setText(
        state.portalOpen ? 'PORTAAL OPEN (midden arena!)' : 'VELD 2: SPINNENBURCHT',
      );
      this.objectiveText.setColor(state.portalOpen ? '#c792ff' : '#ff8aa8');

      if (state.boss && !state.boss.defeated) {
        this.bossBarContainer.setVisible(true);
        const ratio = Phaser.Math.Clamp(state.boss.hp / state.boss.maxHp, 0, 1);
        this.bossHpBar.width = Math.round(360 * ratio);
        this.bossHpBar.fillColor = state.boss.chestOpen ? 0xff4070 : 0xb83757;
        this.bossNameText.setText(
          `${state.boss.name} (${state.boss.hp}/${state.boss.maxHp})`,
        );
        this.bossStateBadge.setText(
          state.boss.chestOpen ? 'BORSTKAS OPEN — SLA NU!' : 'GEPANTSERD',
        );
        this.bossStateBadge.setColor(
          state.boss.chestOpen ? '#ffe066' : '#a9b5c7',
        );
      } else {
        this.bossBarContainer.setVisible(false);
      }
    }
  }

  private onHudMessage(payload: { text: string; durationMs: number }): void {
    this.dialogText.setText(payload.text);
    this.dialogBox.setVisible(true);

    if (this.dialogTimer) {
      this.dialogTimer.remove(false);
      this.dialogTimer = undefined;
    }

    if (payload.durationMs > 0) {
      this.dialogTimer = this.time.delayedCall(payload.durationMs, () => {
        this.dialogBox.setVisible(false);
      });
    }
  }
}

import Phaser from 'phaser';
import { SPELLS, bagText, canAfford, costText, type SpellDef, type SpellId } from '../magic/spells';
import type { Inventory } from '../types';
import { retroAudio } from '../audio/retroAudio';
import { FONT_UI, pixelText } from './fonts';
import { UI_HEIGHT, UI_WIDTH } from './display';

export interface RingOpenPayload {
  /** Centre of the ring (the active character) in 640x400 UI space. */
  x: number;
  y: number;
  inventory: Inventory;
}

const STEP = (Math.PI * 2) / SPELLS.length;
const TOP = -Math.PI / 2;
/** Room for ~44px per icon once there are many spells. */
const RADIUS = Math.max(46, (SPELLS.length * 44) / (Math.PI * 2));
const OUTLINE = { stroke: '#0b1018', strokeThickness: 4 };

/**
 * Secret of Evermore style ring menu: spells orbit the active character and
 * the one at the top is selected. The HUD owns input and pausing.
 */
export class RingMenu {
  private readonly scene: Phaser.Scene;
  private readonly root: Phaser.GameObjects.Container;
  private readonly dimmer: Phaser.GameObjects.Rectangle;
  private readonly selector: Phaser.GameObjects.Rectangle;
  private readonly icons: Phaser.GameObjects.Image[];
  private readonly infoPanel: Phaser.GameObjects.Container;
  private readonly nameText: Phaser.GameObjects.Text;
  private readonly infoText: Phaser.GameObjects.Text;
  private readonly bagLabel: Phaser.GameObjects.Text;

  private opened = false;
  private inventory: Inventory = { ash: 0, wax: 0, root: 0, water: 0 };
  /** Remembered between openings. */
  private index = 0;
  /** Unwrapped, so the ring always turns the way you pressed. */
  private targetRot = 0;
  private readonly pose = { rot: 0, radius: 0 };

  constructor(scene: Phaser.Scene, depth: number) {
    this.scene = scene;
    this.dimmer = scene.add
      .rectangle(UI_WIDTH / 2, UI_HEIGHT / 2, UI_WIDTH, UI_HEIGHT, 0x06090e, 0.35)
      .setDepth(depth)
      .setVisible(false);

    this.selector = scene.add.rectangle(0, -RADIUS, 40, 40, 0x263e57, 0.85);
    this.selector.setStrokeStyle(2, 0xffe066, 1);
    this.icons = SPELLS.map((s) => scene.add.image(0, 0, s.icon).setScale(2));

    this.nameText = scene.add.text(0, -RADIUS - 34, '', pixelText('#ffffff', FONT_UI, OUTLINE)).setOrigin(0.5);

    const panelBg = scene.add.rectangle(0, 0, 460, 62, 0x101828, 0.97);
    panelBg.setStrokeStyle(2, 0xc9b47a, 0.95);
    this.infoText = scene.add.text(0, -19, '', pixelText('#e6eff8')).setOrigin(0.5);
    this.bagLabel = scene.add.text(0, 0, '', pixelText('#e6eff8')).setOrigin(0.5);
    const hint = scene.add
      .text(0, 20, '< > Turn   Space Cast   Q Close', pixelText('#9ecbff'))
      .setOrigin(0.5);
    this.infoPanel = scene.add
      .container(UI_WIDTH / 2, 0, [panelBg, this.infoText, this.bagLabel, hint])
      .setDepth(depth + 1)
      .setVisible(false);

    this.root = scene.add
      .container(0, 0, [this.selector, ...this.icons, this.nameText])
      .setDepth(depth + 1)
      .setVisible(false);
  }

  public get isOpen(): boolean {
    return this.opened;
  }

  public open(payload: RingOpenPayload): void {
    this.opened = true;
    this.inventory = payload.inventory;
    // Centred on the character, but never partly off screen at a map edge
    this.root.setPosition(
      Math.round(Phaser.Math.Clamp(payload.x, RADIUS + 24, UI_WIDTH - RADIUS - 24)),
      Math.round(Phaser.Math.Clamp(payload.y, RADIUS + 46, UI_HEIGHT - RADIUS - 20)),
    );
    // The info panel takes whichever half of the screen the ring is not in
    this.infoPanel.setY(this.root.y > 250 ? 132 : UI_HEIGHT - 38);
    this.infoPanel.setVisible(true);
    this.root.setVisible(true);
    this.dimmer.setVisible(true);
    this.targetRot = -this.index * STEP;
    this.pose.rot = this.targetRot - Math.PI;
    this.pose.radius = 0;
    this.refresh();
    this.animate(260);
    retroAudio.sniff();
  }

  public close(): void {
    this.opened = false;
    this.scene.tweens.killTweensOf(this.pose);
    this.root.setVisible(false);
    this.infoPanel.setVisible(false);
    this.dimmer.setVisible(false);
  }

  /** +1: bring the next item (on the right) to the top, -1: the previous one. */
  public turn(delta: 1 | -1): void {
    this.index = Phaser.Math.Wrap(this.index + delta, 0, SPELLS.length);
    this.targetRot -= delta * STEP;
    this.refresh();
    this.animate(170);
    retroAudio.switchChar();
  }

  /** The selected spell, or null (with a buzz) when ingredients are missing. */
  public confirm(): SpellId | null {
    if (canAfford(this.inventory, this.selected)) return this.selected.id;
    retroAudio.armorClink();
    this.scene.tweens.add({
      targets: this.selector,
      x: { from: -4, to: 0 },
      duration: 220,
      ease: 'Bounce.easeOut',
    });
    return null;
  }

  private get selected(): SpellDef {
    return SPELLS[this.index];
  }

  private refresh(): void {
    const s = this.selected;
    const ok = canAfford(this.inventory, s);
    this.nameText.setText(s.name.toUpperCase()).setColor(s.color);
    this.infoText.setText(`${s.description}: ${costText(s)}`).setColor(ok ? '#d8f5de' : '#ff8a8a');
    this.bagLabel.setText(`You have:  ${bagText(this.inventory)}`);
    this.icons.forEach((icon, i) => icon.setAlpha(canAfford(this.inventory, SPELLS[i]) ? 1 : 0.4));
  }

  private animate(duration: number): void {
    this.scene.tweens.killTweensOf(this.pose);
    this.layout();
    this.scene.tweens.add({
      targets: this.pose,
      rot: this.targetRot,
      radius: RADIUS,
      duration,
      ease: 'Cubic.easeOut',
      onUpdate: () => this.layout(),
      onComplete: () => this.layout(),
    });
  }

  private layout(): void {
    this.icons.forEach((icon, i) => {
      const a = TOP + i * STEP + this.pose.rot;
      icon.setPosition(
        Math.round(Math.cos(a) * this.pose.radius),
        Math.round(Math.sin(a) * this.pose.radius),
      );
    });
  }
}

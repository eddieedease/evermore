import Phaser from 'phaser';
import { retroAudio } from '../audio/retroAudio';
import { OVER_DARK, SUMMIT, Vorgrim } from '../entities/Vorgrim';
import { progress } from '../state/progress';
import type { BossTarget, ZoneController, ZoneHost } from './types';

type Act = 'intro' | 'fight' | 'dark' | 'leap' | 'together' | 'dawn' | 'end';
type Line = [speaker: string, text: string];

const VORGRIM = 'Vorgrim';
/** Where the sparks light up, one after the other, each a long run from the last. */
const SPARKS = [[272, 236], [66, 176], [288, 172], [84, 240], [214, 158]];
const DARK_W = 920;
const DARK_H = 720;

/** Dying in the last act restarts there, for as long as the game stays open. */
let reachedTogether = false;
export function resetSummit(): void {
  reachedTogether = false;
}

interface Spark {
  x: number;
  y: number;
  sprite: Phaser.GameObjects.Sprite;
  taken: boolean;
}

/**
 * The finale, in three acts:
 *  1. fight Vorgrim's hands and head;
 *  2. he puts out the light and freezes the hero, and only Goudvis can see:
 *     she finds five sparks and takes the Sunstone back;
 *  3. together, with the sun on their side.
 */
export class SunSummitZone implements ZoneController {
  public readonly cols = 22;
  public readonly rows = 19;
  public readonly heroSpawn = { col: 10.5, row: 13.6 };
  public readonly dogSpawn = { col: 9, row: 13.9 };
  public readonly heroFacing = 'up' as const;
  public readonly sniffSpots = [];
  public readonly introMessage = '';
  public readonly deathMessage = 'The cold closes in... but Goudvis nudges your hand. Press [R] to stand up again!';
  public readonly cameraBackground = '#161638';
  public readonly cameraLift = 90;
  public readonly cameraZoom = 3;
  public readonly cameraMargin = { x: 48, y: 36 };

  private vorgrim!: Vorgrim;
  private act: Act = 'intro';
  private lines: Line[] = [];
  private afterLines: (() => void) | null = null;
  private cutscene = true;
  private sky!: Phaser.GameObjects.Image;
  private ground!: Phaser.GameObjects.Image;
  private darkness!: Phaser.GameObjects.Image;
  private iceBlock: Phaser.GameObjects.Image | null = null;
  private halos: Phaser.GameObjects.Image[] = [];
  private stone: Phaser.GameObjects.Image | null = null;
  private sparks: Spark[] = [];
  private flakes: Array<{ image: Phaser.GameObjects.Image; speed: number }> = [];
  private dogHurtCd = 0;
  private glimmer = 0;
  private warmth = 0;

  constructor(private readonly host: ZoneHost) {}

  /** The boss bar and the hero's blows; hidden while the story talks. */
  public get boss(): BossTarget | undefined {
    return this.act === 'fight' || this.act === 'together' ? this.vorgrim : undefined;
  }

  public buildMap(): void {
    const { scene } = this.host;
    this.sky = scene.add.image(-48, -36, 'sky-eclipse').setOrigin(0).setDepth(-40);
    this.ground = scene.add.image(0, 0, 'summit-frozen').setOrigin(0).setDepth(-20);
    this.vorgrim = new Vorgrim(scene, (x, y, radius, damage) => this.strike(x, y, radius, damage));
    this.darkness = scene.add.image(SUMMIT.x, SUMMIT.y, this.paintDarkness()).setDepth(8500).setAlpha(0).setVisible(false);
    for (let i = 0; i < 64; i++) {
      const image = scene.add.image(Math.random() * 448 - 48, Math.random() * 340 - 36, 'fx-flake');
      image.setScale(i % 3 ? 0.6 : 1).setAlpha(0.8).setDepth(i % 2 ? 600 : -25);
      this.flakes.push({ image, speed: 14 + Math.random() * 26 });
    }
  }

  /** Black, with a soft round hole that Goudvis sees through. */
  private paintDarkness(): string {
    const key = 'fx-darkness';
    const { textures } = this.host.scene;
    if (textures.exists(key)) return key;
    const texture = textures.createCanvas(key, DARK_W, DARK_H);
    if (!texture) return key;
    const ctx = texture.getContext();
    ctx.fillStyle = '#04030c';
    ctx.fillRect(0, 0, DARK_W, DARK_H);
    const [cx, cy] = [DARK_W / 2, DARK_H / 2];
    for (let y = cy - 64; y < cy + 64; y++) {
      for (let x = cx - 64; x < cx + 64; x++) {
        const d = Math.hypot(x + 0.5 - cx, (y + 0.5 - cy) * 1.15) + ((x + y) % 2) * 3;
        const alpha = d < 30 ? 0 : d < 40 ? 0.3 : d < 49 ? 0.6 : d < 57 ? 0.82 : 1;
        if (alpha === 1) continue;
        ctx.clearRect(x, y, 1, 1);
        ctx.fillStyle = `rgba(4, 3, 12, ${alpha})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
    texture.refresh();
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    return key;
  }

  public spawnContent(): void {
    // The camera and the HUD are only ready a moment later
    this.wait(500, () => this.begin());
  }

  private begin(): void {
    this.host.hideDialogue();
    if (reachedTogether) {
      this.vorgrim.loseSun();
      this.beginTogether();
      return;
    }
    const known = progress.has('met_vorgrim');
    progress.set('met_vorgrim');
    this.talk(
      known
        ? [[VORGRIM, 'Again? How stubborn small, warm things are.']]
        : [
            ['', 'Above the clouds, the stairs end. There is no wind here. There is no sun here either.'],
            [VORGRIM, 'So. The little thief-catchers have climbed all the way up.'],
            [VORGRIM, 'I ate the last summer, and it was sweet. Tonight I swallow the Sunstone, and it will never be morning again.'],
            [VORGRIM, 'Go home, child. Take your cat. Sleep.'],
            ['', 'Goudvis flattens her ears, and does not take one step back.'],
          ],
      () => {
        this.act = 'fight';
        this.cutscene = false;
        this.vorgrim.calm('fight');
        this.vorgrim.roar(1100);
        retroAudio.playMusic('finale');
        this.host.banner('VORGRIM, THE SUN EATER', 'Dodge his fists, then strike while they are stuck!');
        this.host.refreshHud();
      },
    );
  }

  // --- talking

  private talk(lines: Line[], then: () => void): void {
    this.cutscene = true;
    this.lines = [...lines];
    this.afterLines = then;
    this.advanceDialogue();
  }

  public isInputLocked(): boolean {
    return this.cutscene;
  }

  public advanceDialogue(): void {
    const next = this.lines.shift();
    if (next) {
      this.host.say(next[0], next[1]);
      return;
    }
    const then = this.afterLines;
    if (!then) return;
    this.afterLines = null;
    this.host.hideDialogue();
    then();
  }

  private wait(ms: number, then: () => void): void {
    this.host.scene.time.delayedCall(ms, then);
  }

  // --- rules

  public canSwitch(): boolean {
    return this.act === 'fight' || this.act === 'together';
  }

  public get heroFrozen(): boolean {
    return this.iceBlock !== null;
  }

  public fireballTarget(): { x: number; y: number } | null {
    return this.vorgrim.weakSpot();
  }

  private strike(x: number, y: number, radius: number, damage: number): void {
    if (this.cutscene) return;
    const { hero, dog } = this.host;
    if (!this.iceBlock && Phaser.Math.Distance.Between(hero.x, hero.y + 4, x, y) <= radius) this.host.damageHero(damage, x, y);
    if (Phaser.Math.Distance.Between(dog.sprite.x, dog.sprite.y + 2, x, y) > radius) return;
    // Nothing can touch her while she carries the sun
    if (this.act === 'together') return;
    if (this.act !== 'dark') {
      if (dog.hp > 0) this.host.damageDog(Math.round(damage * 0.35), x, y);
      return;
    }
    if (this.dogHurtCd > 0) return;
    this.dogHurtCd = 1100;
    this.host.damageDog(6, x, y);
    dog.hp = Math.max(1, dog.hp);
    // In the dark she cannot fall, but she may drop a spark
    const held = this.sparks.filter((s) => s.taken);
    const lost = held[held.length - 1];
    if (!lost) return;
    lost.taken = false;
    this.host.scene.tweens.add({ targets: this.darkness, scale: 1 + (held.length - 1) * 0.22, duration: 400 });
    this.host.refreshHud();
    this.host.floatText(dog.sprite.x, dog.sprite.y - 16, 'Dropped a spark!', '#ffb469');
  }

  /** Nobody falls off the summit. */
  private keepOnSummit(sprite: Phaser.Physics.Arcade.Sprite): void {
    const dx = (sprite.x - SUMMIT.x) / SUMMIT.rx;
    const dy = (sprite.y - SUMMIT.y) / SUMMIT.ry;
    const d = (Math.abs(dx) ** 3 + Math.abs(dy) ** 3) ** (1 / 3);
    if (d > 1) sprite.setPosition(SUMMIT.x + (dx / d) * SUMMIT.rx, SUMMIT.y + (dy / d) * SUMMIT.ry);
  }

  public update(dt: number): void {
    const { hero, dog } = this.host;
    for (const f of this.flakes) {
      f.image.y += ((this.act === 'dawn' || this.act === 'end' ? -0.4 : 1) * f.speed * dt) / 1000;
      f.image.x -= (f.speed * 0.3 * dt) / 1000;
      if (f.image.y > 306) f.image.setPosition(Math.random() * 470 - 48, -38);
      if (f.image.y < -40) f.image.setPosition(Math.random() * 470 - 48, 304);
    }
    this.vorgrim.update(this.cutscene ? Math.min(dt, 34) : dt, this.act === 'dark' ? dog.sprite : this.host.activeActor());
    if (!this.cutscene) {
      this.keepOnSummit(hero);
      this.keepOnSummit(dog.sprite);
    }
    this.halos.forEach((h, i) => {
      const at = i === 0 ? dog.sprite : hero;
      h.setPosition(at.x, at.y).setScale((i === 0 ? 0.75 : 0.6) + Math.sin(dt + this.warmth * 0.004) * 0.05);
    });
    if (this.stone && (this.act === 'together' || this.act === 'dawn')) this.carryStone();
    this.dogHurtCd = Math.max(0, this.dogHurtCd - dt);
    if (this.cutscene) return;

    if (this.act === 'fight' && this.vorgrim.hp <= this.vorgrim.maxHp / 2) this.beginDark();
    else if (this.act === 'dark') this.updateDark(dt);
    else if (this.act === 'leap') {
      this.followDarkness();
      if (dog.sprite.y < 158 && Math.abs(dog.sprite.x - SUMMIT.x) < 46) this.leap();
    } else if (this.act === 'together') {
      this.warmth += dt;
      if (this.warmth > 8000) {
        this.warmth = 0;
        this.host.heal(14);
        this.host.floatText(dog.sprite.x, dog.sprite.y - 18, 'Sunwarmth +14', '#ffe27a');
      }
      if (this.vorgrim.hp <= 0) this.beginDawn();
    }
  }

  /** Small and golden, held in her mouth. */
  private carryStone(): void {
    const { sprite, facing } = this.host.dog;
    const [dx, dy] = { left: [-9, -2], right: [9, -2], down: [0, 1], up: [0, -6] }[facing];
    this.stone?.setPosition(sprite.x + dx, sprite.y + dy).setDepth(sprite.y + (facing === 'up' ? -1 : 1));
  }

  // --- act two: only Goudvis can see

  private beginDark(): void {
    const { scene, hero, dog } = this.host;
    this.vorgrim.calm('still');
    this.vorgrim.roar(1200);
    this.talk([[VORGRIM, 'ENOUGH! Let us see how brave you are... without any light at all.']], () => {
      this.act = 'dark';
      this.iceBlock = scene.add.image(hero.x, hero.y - 1, 'fx-iceblock').setDepth(hero.y + 1);
      hero.setVelocity(0, 0);
      retroAudio.freeze();
      retroAudio.playMusic('goudvis');
      this.darkness.setVisible(true).setPosition(dog.sprite.x, dog.sprite.y);
      scene.tweens.add({ targets: this.darkness, alpha: 1, duration: 900 });
      dog.hp = dog.maxHp;
      this.host.setActive('dog');
      scene.cameras.main.setFollowOffset(0, 34);
      this.sparks = SPARKS.map(([x, y]) => {
        const sprite = scene.add.sprite(x, y, 'prop-shard', 0).setDepth(OVER_DARK).setAlpha(0);
        sprite.anims.play('shard-glint');
        return { x, y, sprite, taken: false };
      });
      this.wait(1300, () => {
        this.vorgrim.calm('dark');
        this.cutscene = false;
        this.host.banner('GOUDVIS', 'You are frozen. But a cat can see in the dark.');
        this.host.message('Sparks of stolen sunlight are glowing in the dark. Follow the glimmer, Goudvis! Find five of them!', 7000);
        this.host.refreshHud();
      });
    });
  }

  private followDarkness(): void {
    const { x, y } = this.host.dog.sprite;
    this.darkness.setPosition(Math.round(x), Math.round(y));
  }

  private updateDark(dt: number): void {
    const { scene, dog } = this.host;
    this.followDarkness();
    const next = this.sparks.find((s) => !s.taken);
    for (const s of this.sparks) s.sprite.setVisible(s === next);
    if (!next) return;
    const { x, y } = dog.sprite;
    const d = Phaser.Math.Distance.Between(x, y, next.x, next.y);
    next.sprite.setAlpha(d < 58 ? 1 : 0.25 * Math.max(0, Math.sin(scene.time.now * 0.003)));
    if (d < 13 && this.dogHurtCd < 700) this.takeSpark(next);
    // Her nose and eyes point the way
    this.glimmer += dt;
    if (this.glimmer > 260) {
      this.glimmer = 0;
      const a = Phaser.Math.Angle.Between(x, y, next.x, next.y);
      const mote = scene.add.image(x + Math.cos(a) * 12, y + Math.sin(a) * 12, 'fx-sparkle');
      mote.setTint(0xffe27a).setScale(0.5).setDepth(OVER_DARK);
      scene.tweens.add({ targets: mote, x: mote.x + Math.cos(a) * 30, y: mote.y + Math.sin(a) * 30, alpha: 0, duration: 620, onComplete: () => mote.destroy() });
    }
  }

  private takeSpark(s: Spark): void {
    const { scene, dog } = this.host;
    s.taken = true;
    s.sprite.setVisible(false);
    const count = this.sparks.filter((x) => x.taken).length;
    retroAudio.spark(count);
    this.host.floatText(dog.sprite.x, dog.sprite.y - 16, `SPARK ${count}/5`, '#ffe27a');
    scene.tweens.add({ targets: this.darkness, scale: 1 + count * 0.22, duration: 400 });
    this.host.refreshHud();
    if (count < SPARKS.length) return;

    // Enough light to see him by, and to thaw a friend
    this.vorgrim.calm('still');
    this.cutscene = true;
    this.halos = [scene.add.image(dog.sprite.x, dog.sprite.y, 'fx-halo').setDepth(-7)];
    scene.cameras.main.flash(500, 255, 226, 140);
    scene.tweens.add({ targets: this.darkness, alpha: 0.45, scale: 2.4, duration: 900 });
    this.wait(1000, () => {
      this.talk(
        [
          ['', 'Five sparks dance around Goudvis. Vorgrim turns his great head away from the light... and his chest lies open.'],
          ['', 'There it is. The Sunstone. Run to him, Goudvis, and JUMP!'],
        ],
        () => {
          this.act = 'leap';
          scene.cameras.main.setFollowOffset(0, this.cameraLift);
          this.cutscene = false;
          this.host.message('Run north to Vorgrim\'s chest!', 6000);
          this.host.refreshHud();
        },
      );
    });
  }

  /** The leap the old storybook was about. */
  private leap(): void {
    const { scene, hero, dog } = this.host;
    const cat = dog.sprite;
    const body = cat.body as Phaser.Physics.Arcade.Body;
    this.cutscene = true;
    this.host.hideDialogue();
    body.enable = false;
    retroAudio.bark();
    cat.setVelocity(0, 0);
    scene.cameras.main.zoomTo(4, 420);
    const from = { x: cat.x, y: cat.y };
    const land = { x: Phaser.Math.Clamp(hero.x + 22, 60, 290), y: hero.y + 3 };
    const arc = (a: { x: number; y: number }, b: { x: number; y: number }, height: number, ms: number, then: () => void) => {
      dog.pounce(b.x + (b.x === a.x ? 1 : 0), ms);
      scene.tweens.addCounter({
        from: 0,
        to: 1,
        duration: ms,
        onUpdate: (tween) => {
          const k = tween.getValue() ?? 0;
          cat.setPosition(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k - Math.sin(Math.PI * k) * height);
          cat.setDepth(700);
          if (this.stone) this.stone.setPosition(cat.x + (dog.facing === 'left' ? -9 : 9), cat.y - 2).setDepth(701);
        },
        onComplete: then,
      });
    };
    const chest = { x: SUMMIT.x, y: 104 };
    arc(from, chest, 34, 620, () => {
      this.vorgrim.loseSun();
      this.vorgrim.roar(1500);
      this.stone = scene.add.image(cat.x + 9, cat.y - 2, 'prop-sunstone-small');
      retroAudio.weaponLevelUp();
      scene.cameras.main.flash(700, 255, 240, 190);
      scene.tweens.add({ targets: this.darkness, alpha: 0, duration: 700 });
      this.wait(420, () => {
        scene.cameras.main.zoomTo(this.cameraZoom, 500);
        arc(chest, land, 46, 820, () => {
          body.enable = true;
          body.reset(land.x, land.y);
          this.thaw();
          this.talk(
            [
              ['', 'Goudvis lands without a sound, a golden sun between her teeth. Just like the cat in the old storybook.'],
              [VORGRIM, 'No... NO! A CAT?! That is MINE! GIVE IT BACK!'],
              ['', 'Warmth runs through your frozen fingers. The Bone Club catches fire with sunlight. Now, together!'],
            ],
            () => this.beginTogether(),
          );
        });
      });
    });
  }

  private thaw(): void {
    const { scene, hero } = this.host;
    this.iceBlock?.destroy();
    this.iceBlock = null;
    retroAudio.armorClink();
    for (let i = 0; i < 12; i++) {
      const sp = scene.add.image(hero.x, hero.y - 6, 'fx-sparkle').setTint(0xbfe9ff).setDepth(800);
      const a = (Math.PI * 2 * i) / 12;
      scene.tweens.add({ targets: sp, x: hero.x + Math.cos(a) * 28, y: hero.y + Math.sin(a) * 22, alpha: 0, duration: 520, onComplete: () => sp.destroy() });
    }
  }

  // --- act three: together

  private beginTogether(): void {
    const { scene, hero, dog } = this.host;
    reachedTogether = true;
    this.act = 'together';
    this.cutscene = false;
    this.darkness.setVisible(false);
    for (const h of this.halos) h.destroy();
    this.halos = [dog.sprite, hero].map((s) => scene.add.image(s.x, s.y, 'fx-halo').setDepth(-7));
    this.stone ??= scene.add.image(dog.sprite.x, dog.sprite.y, 'prop-sunstone-small');
    this.host.setActive('hero');
    this.host.heal(60);
    this.vorgrim.calm('fight');
    retroAudio.playMusic('triumph');
    this.host.banner('TOGETHER', 'The sun burns in your club. Finish it!');
    this.host.refreshHud();
  }

  // --- and then it was morning

  private beginDawn(): void {
    const { scene, dog, hero } = this.host;
    this.cutscene = true;
    this.act = 'dawn';
    reachedTogether = false;
    this.host.refreshHud();
    retroAudio.stopMusic();
    retroAudio.vorgrimRoar();
    this.vorgrim.die();
    this.host.setActive('hero');
    scene.cameras.main.setFollowOffset(0, 60);
    this.wait(3400, () => {
      this.talk(
        [
          [VORGRIM, 'So warm... I had forgotten... what it was like...'],
          ['', 'And the Sun Eater is only snow, drifting up into the dark. Goudvis walks to the middle of the old mosaic, and gently lets go.'],
        ],
        () => {
          const stone = this.stone;
          this.stone = null;
          this.wait(200, () => {
            if (!stone) return this.sunrise();
            const big = scene.add.sprite(stone.x, stone.y, 'prop-sunstone', 0).setDepth(900).setScale(0.4);
            big.anims.play('sunstone-turn');
            stone.destroy();
            retroAudio.portalOpen();
            scene.tweens.add({
              targets: big,
              x: SUMMIT.x,
              y: 58,
              scale: 1.5,
              duration: 2300,
              ease: 'Sine.easeInOut',
              onComplete: () => {
                big.destroy();
                this.sunrise();
              },
            });
          });
        },
      );
    });
    // Both walk to the middle meanwhile
    dog.sprite.setVelocity(0, 0);
    (dog.sprite.body as Phaser.Physics.Arcade.Body).enable = false;
    (hero.body as Phaser.Physics.Arcade.Body).enable = false;
    scene.tweens.add({ targets: dog.sprite, x: SUMMIT.x + 13, y: 203, duration: 1500, delay: 1500 });
    scene.tweens.add({ targets: hero, x: SUMMIT.x - 13, y: 200, duration: 1500, delay: 1500 });
  }

  private sunrise(): void {
    const { scene } = this.host;
    scene.cameras.main.flash(1800, 255, 250, 225);
    retroAudio.victoryFanfare();
    retroAudio.playMusic('victory');
    this.sky.setTexture('sky-dawn');
    this.ground.setTexture('summit-thawed');
    for (const h of this.halos) h.destroy();
    this.halos = [];
    for (const f of this.flakes) f.image.setTint([0xffd257, 0xff9ab8, 0xffffff][Math.floor(f.speed) % 3]);
    this.wait(2200, () => {
      this.talk(
        [
          ['', 'For the first time in a hundred days, the sun stands over Evermore. Far below, ice slides from the rooftops, and somewhere a child is laughing.'],
          ['', 'Goudvis sits down in the warm grass. She washes one white paw, as if nothing much has happened.'],
          ['', 'Then she looks up at you with her yellow eyes, and purrs.'],
        ],
        () => this.stars(),
      );
    });
  }

  /** The old star map comes true. */
  private stars(): void {
    const { scene } = this.host;
    this.act = 'end';
    const view = scene.cameras.main.worldView;
    const night = scene.add.rectangle(view.centerX, view.centerY, view.width + 80, view.height + 80, 0x0b0a22).setDepth(9000).setAlpha(0);
    const cat = scene.add.image(view.centerX, view.centerY + 34, 'fx-constellation').setDepth(9001).setAlpha(0);
    scene.tweens.add({ targets: night, alpha: 0.95, duration: 2200 });
    scene.tweens.add({ targets: cat, alpha: 1, duration: 2600, delay: 1500 });
    scene.tweens.add({ targets: cat, y: cat.y - 3, duration: 2600, delay: 4200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.wait(4300, () => {
      this.host.banner('FOR GOUDVIS', 'She who finds the lost gold');
      this.host.winGame('That night, a new star shines in "The Cat". But this is not where the adventure ends. Press [R] to walk home together.');
    });
  }

  public objective(): { text: string; color: string } {
    if (this.act === 'dark') return { text: `Sparks ${this.sparks.filter((s) => s.taken).length}/5`, color: '#ffe27a' };
    if (this.act === 'leap') return { text: 'Take back the Sunstone!', color: '#ffe27a' };
    if (this.act === 'dawn' || this.act === 'end') return { text: 'Good morning, Evermore', color: '#ffe27a' };
    return { text: 'Defeat Vorgrim!', color: '#9fdcff' };
  }
}

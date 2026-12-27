import Phaser from 'phaser';
import { TILE_SIZE } from '../world/mapData';
import {
  INTERIOR_COLS,
  INTERIOR_ROWS,
  VILLAGES,
  type DialogueResult,
  type HouseDef,
  type NpcDef,
  type PropDef,
  type VillageDef,
  type VillageId,
} from '../world/villageData';
import { progress } from '../state/progress';
import { retroAudio } from '../audio/retroAudio';
import { pixelText } from '../ui/fonts';
import { npcFrame } from '../assets/peopleSheets';
import type { ZoneController, ZoneHost } from './types';

interface NpcObj {
  def: NpcDef;
  sprite: Phaser.Physics.Arcade.Sprite;
  marker: Phaser.GameObjects.Image;
}

interface Readable {
  x: number;
  y: number;
  title: string;
  lines: string[];
}

interface Trigger {
  /** World-space rectangle. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** Only fires while walking upwards into it (house doors). */
  needsUp?: boolean;
  onEnter: () => void;
}

const TALK_RANGE = 26;
const THEME_TINT: Record<VillageDef['theme'], { ground?: number; tree?: number }> = {
  green: {},
  moss: { ground: 0xb4cfa6, tree: 0x9fbf8c },
  snow: {},
};

/**
 * Peaceful story areas: a village exterior or the inside of one of its houses.
 * Talk to NPCs, read books & signs, walk through doors and (once the story
 * allows it) leave for the next action level.
 */
export class TownZone implements ZoneController {
  public readonly cols: number;
  public readonly rows: number;
  public readonly heroSpawn: { col: number; row: number };
  public readonly dogSpawn: { col: number; row: number };
  public readonly heroFacing = 'up' as const;
  public readonly sniffSpots: VillageDef['sniffSpots'];
  public readonly introMessage = '';
  public readonly deathMessage = 'You fainted... Press [R] to continue.';
  public readonly cameraBackground: string | undefined;

  private readonly host: ZoneHost;
  private readonly village: VillageDef;
  private readonly house: HouseDef | null;
  private npcs: NpcObj[] = [];
  private readables: Readable[] = [];
  private triggers: Trigger[] = [];
  private gateSprites: Phaser.Physics.Arcade.Sprite[] = [];
  private prompt!: Phaser.GameObjects.Text;
  private leaving = false;
  private lockedCd = 0;

  // dialogue
  private dialogue: { speaker: string; lines: string[]; index: number; onEnd?: () => void } | null = null;

  constructor(host: ZoneHost, villageId: VillageId, interiorId?: string) {
    this.host = host;
    this.village = VILLAGES[villageId];
    this.house = interiorId ? this.village.houses.find((h) => h.interior.id === interiorId) ?? null : null;

    if (this.house) {
      this.cols = INTERIOR_COLS;
      this.rows = INTERIOR_ROWS;
      this.heroSpawn = { col: 6.5, row: 8 };
      this.dogSpawn = { col: 5, row: 8 };
      this.sniffSpots = [];
      this.cameraBackground = '#0b0807';
    } else {
      this.cols = this.village.cols;
      this.rows = this.village.rows;
      this.heroSpawn = this.village.heroSpawn;
      this.dogSpawn = this.village.dogSpawn;
      this.sniffSpots = this.village.sniffSpots;
      this.cameraBackground = undefined;
    }
  }

  // ------------------------------------------------------------ building

  public buildMap(): void {
    if (this.house) this.buildInterior(this.house);
    else this.buildVillage();
  }

  private buildVillage(): void {
    const { scene, solids } = this.host;
    const v = this.village;
    const tint = THEME_TINT[v.theme];

    for (let row = 0; row < v.rows; row++) {
      for (let col = 0; col < v.cols; col++) {
        const ch = v.layout[row][col];
        const cx = col * TILE_SIZE + TILE_SIZE / 2;
        const cy = row * TILE_SIZE + TILE_SIZE / 2;

        // ground
        let ground: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;
        if (ch === ',') {
          ground = scene.add.image(cx, cy, 'tile-dirt');
          if (v.theme === 'snow') ground.setTint(0xd9d2c6);
        } else if (ch === '~') {
          ground = scene.add.sprite(cx, cy, 'tile-water', 0);
          (ground as Phaser.GameObjects.Sprite).anims.play('water-shimmer');
          const blocker = solids.create(cx, cy) as Phaser.Physics.Arcade.Sprite;
          blocker.setVisible(false);
          blocker.setSize(TILE_SIZE, TILE_SIZE);
          blocker.refreshBody();
        } else if (ch === 'i') {
          ground = scene.add.image(cx, cy, 'tile-ice');
        } else if (v.theme === 'snow') {
          ground = scene.add.image(cx, cy, 'tile-snow');
        } else {
          const hash = (row * 31 + col * 17) % 11;
          ground = scene.add.image(cx, cy, `tile-grass-${hash === 0 ? 1 : hash === 4 ? 2 : 0}`);
          if (tint.ground) ground.setTint(tint.ground);
        }
        ground.setDepth(-20);

        if (ch === 'T') {
          const key = v.theme === 'snow' ? 'prop-pine' : 'prop-tree';
          const tree = solids.create(cx, cy - 4, key) as Phaser.Physics.Arcade.Sprite;
          tree.setDepth(cy + 6);
          if (tint.tree) tree.setTint(tint.tree);
          const body = tree.body as Phaser.Physics.Arcade.StaticBody;
          body.setSize(12, 10);
          body.setOffset((tree.width - 12) / 2, tree.height - 10);
        } else if (ch === 'f') {
          scene.add.image(cx, cy, 'prop-flowers').setDepth(cy - 4);
        }
      }
    }

    // Houses with doors
    for (const house of v.houses) {
      const doorX = house.col * TILE_SIZE + TILE_SIZE / 2;
      const bottom = (house.row + 1) * TILE_SIZE;
      const img = scene.add.image(doorX, bottom, `house-${house.style}`).setOrigin(0.5, 1);
      img.setDepth(bottom - 2);
      // Solid walls (door included; the trigger sits just in front of it)
      this.addBlocker(doorX, bottom - 13, 40, 26);
      this.triggers.push({
        x: doorX - 7,
        y: bottom - 4,
        w: 14,
        h: 8,
        needsUp: true,
        onEnter: () =>
          this.leave(() =>
            this.host.goTo('interior', { interior: house.interior.id, village: v.id }),
          ),
      });
    }

    for (const p of v.props) this.addProp(p);
    for (const n of v.npcs) this.addNpc(n);

    // Exit (gate + trigger)
    const ex = v.exit;
    const open = ex.isOpen();
    for (const g of ex.gate ?? []) {
      if (open) continue;
      const gx = g.col * TILE_SIZE + TILE_SIZE / 2;
      const gy = g.row * TILE_SIZE + TILE_SIZE / 2;
      const gate = solids.create(gx, gy, 'prop-gate') as Phaser.Physics.Arcade.Sprite;
      gate.setDepth(gy + 4);
      gate.refreshBody();
      this.gateSprites.push(gate);
    }
    const exitRect = {
      x: ex.col * TILE_SIZE,
      y: ex.row * TILE_SIZE,
      w: ex.w * TILE_SIZE,
      h: ex.h * TILE_SIZE,
    };
    this.triggers.push({
      ...exitRect,
      onEnter: () => this.tryExit(),
    });
    // Locked gates: walking up to them also explains why
    for (const g of ex.gate ?? []) {
      this.triggers.push({
        x: g.col * TILE_SIZE,
        y: (g.row + 1) * TILE_SIZE,
        w: TILE_SIZE,
        h: 6,
        onEnter: () => {
          if (!ex.isOpen()) this.showLocked();
        },
      });
    }
  }

  private buildInterior(house: HouseDef): void {
    const { scene } = this.host;
    const def = house.interior;
    const doorCols = [6, 7];

    for (let row = 0; row < INTERIOR_ROWS; row++) {
      for (let col = 0; col < INTERIOR_COLS; col++) {
        const cx = col * TILE_SIZE + TILE_SIZE / 2;
        const cy = row * TILE_SIZE + TILE_SIZE / 2;
        const isTopWall = row === 0;
        const isEdge = col === 0 || col === INTERIOR_COLS - 1 || row === INTERIOR_ROWS - 1;
        const isDoor = row === INTERIOR_ROWS - 1 && doorCols.includes(col);

        if (isTopWall && !(col === 0 || col === INTERIOR_COLS - 1)) {
          scene.add.image(cx, cy, 'tile-inner-wall').setDepth(-20);
          this.addBlocker(cx, cy, TILE_SIZE, TILE_SIZE);
        } else if (isEdge && !isDoor) {
          scene.add.image(cx, cy, 'tile-dark').setDepth(-20);
          this.addBlocker(cx, cy, TILE_SIZE, TILE_SIZE);
        } else {
          scene.add.image(cx, cy, def.floor).setDepth(-20);
        }
      }
    }

    // Warm glow at the door
    const doorX = 7 * TILE_SIZE;
    const doorY = (INTERIOR_ROWS - 1) * TILE_SIZE + 3;
    scene.add.image(doorX, doorY, 'fx-exit').setDepth(-15);

    for (const p of def.props) this.addProp(p);
    for (const n of def.npcs) this.addNpc(n);

    // Leaving through the door returns you to the village, just outside
    const outsideX = house.col * TILE_SIZE + TILE_SIZE / 2;
    const outsideY = (house.row + 1) * TILE_SIZE + 12;
    this.triggers.push({
      x: 6 * TILE_SIZE,
      y: INTERIOR_ROWS * TILE_SIZE - 8,
      w: 2 * TILE_SIZE,
      h: 8,
      onEnter: () =>
        this.leave(() => this.host.goTo(this.village.id, { spawn: { x: outsideX, y: outsideY } })),
    });
  }

  private addBlocker(x: number, y: number, w: number, h: number): void {
    const b = this.host.solids.create(x, y) as Phaser.Physics.Arcade.Sprite;
    b.setVisible(false);
    b.setSize(w, h);
    b.refreshBody();
  }

  private addProp(p: PropDef): void {
    const { scene, solids } = this.host;
    const x = p.col * TILE_SIZE + TILE_SIZE / 2;
    const bottom = (p.row + 1) * TILE_SIZE;
    let obj: Phaser.GameObjects.Image | Phaser.GameObjects.Sprite;

    if (p.solid) {
      const s = solids.create(x, bottom, p.tex, 0) as Phaser.Physics.Arcade.Sprite;
      s.setOrigin(0.5, 1);
      const body = s.body as Phaser.Physics.Arcade.StaticBody;
      const bh = Math.min(10, s.height);
      body.setSize(Math.max(8, s.width - 2), bh);
      body.position.set(x - body.width / 2, bottom - bh);
      body.updateCenter();
      obj = s;
    } else {
      obj = scene.add.image(x, bottom, p.tex).setOrigin(0.5, 1);
    }
    obj.setDepth(p.solid ? bottom : -10);
    if (p.tint !== undefined) obj.setTint(p.tint);
    if (p.anim && obj instanceof Phaser.GameObjects.Sprite) obj.anims.play(p.anim);
    if (p.readable) {
      this.readables.push({ x, y: bottom - 6, title: p.readable.title, lines: p.readable.lines });
    }
  }

  private addNpc(def: NpcDef): void {
    const x = def.col * TILE_SIZE + TILE_SIZE / 2;
    const y = def.row * TILE_SIZE + TILE_SIZE / 2;
    const sprite = this.host.solids.create(x, y, 'villagers', npcFrame(def.look)) as Phaser.Physics.Arcade.Sprite;
    sprite.anims.play(`npc-${def.look}-idle`);
    sprite.anims.setProgress(Math.random());
    sprite.setDepth(y);
    const body = sprite.body as Phaser.Physics.Arcade.StaticBody;
    body.setSize(10, 7);
    body.position.set(x - 5, y + 1);
    body.updateCenter();

    const marker = this.host.scene.add.image(x, y - 28, 'fx-alert').setScale(0.7).setDepth(9990);
    this.host.scene.tweens.add({ targets: marker, y: y - 31, duration: 500, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    this.npcs.push({ def, sprite, marker });
  }

  public spawnContent(): void {
    const { scene } = this.host;
    this.prompt = scene.add.text(0, 0, 'E', pixelText('#ffe680', '8px', { stroke: '#1a1008', strokeThickness: 2 }));
    this.prompt.setOrigin(0.5).setDepth(9995).setVisible(false);
    scene.tweens.add({ targets: this.prompt, alpha: 0.55, duration: 450, yoyo: true, repeat: -1 });

    // Villages are safe havens: rest up on arrival
    this.host.healParty();

    if (this.house) {
      this.host.banner(this.house.interior.name, '');
    } else {
      const firstVisit = !progress.has(`visited_${this.village.id}`);
      progress.set(`visited_${this.village.id}`);
      this.host.banner(this.village.name, firstVisit ? 'A safe haven' : '');
      if (firstVisit) this.host.message(this.village.intro, 6000);
    }
  }

  // ------------------------------------------------------------ runtime

  public update(dt: number): void {
    this.lockedCd = Math.max(0, this.lockedCd - dt);
    for (const n of this.npcs) n.marker.setVisible(!!n.def.hasNews?.() && !this.dialogue);

    // Interaction prompt over the nearest talkable/readable thing
    const actor = this.host.activeActor();
    const near = this.dialogue ? null : this.nearestInteractable(actor);
    this.prompt.setVisible(!!near);
    if (near) this.prompt.setPosition(near.x, near.y - 20);

    if (this.leaving || this.dialogue) return;
    // Use the hero's real feet (physics body) plus a small margin, so walking
    // up against a door — which stops you at the wall — always counts.
    const body = this.host.hero.body as Phaser.Physics.Arcade.Body;
    const fx = body.x - 2;
    const fy = body.y - 4;
    const fw = body.width + 4;
    const fh = body.height + 8;
    for (const t of this.triggers) {
      if (fx < t.x + t.w && fx + fw > t.x && fy < t.y + t.h && fy + fh > t.y) {
        if (t.needsUp && !(body.blocked.up || body.velocity.y < -10)) continue;
        t.onEnter();
        if (this.leaving) return;
      }
    }
  }

  private nearestInteractable(actor: { x: number; y: number }): { x: number; y: number } | null {
    let best: { x: number; y: number } | null = null;
    let bestD = TALK_RANGE;
    for (const n of this.npcs) {
      const d = Phaser.Math.Distance.Between(actor.x, actor.y, n.sprite.x, n.sprite.y);
      if (d < bestD) {
        bestD = d;
        best = { x: n.sprite.x, y: n.sprite.y - 10 };
      }
    }
    for (const r of this.readables) {
      const d = Phaser.Math.Distance.Between(actor.x, actor.y, r.x, r.y);
      if (d < bestD) {
        bestD = d;
        best = { x: r.x, y: r.y - 6 };
      }
    }
    return best;
  }

  public interact(actor: { x: number; y: number }): boolean {
    if (this.dialogue) {
      this.advanceDialogue();
      return true;
    }
    let bestNpc: NpcObj | null = null;
    let bestRead: Readable | null = null;
    let bestD = TALK_RANGE;
    for (const n of this.npcs) {
      const d = Phaser.Math.Distance.Between(actor.x, actor.y, n.sprite.x, n.sprite.y);
      if (d < bestD) {
        bestD = d;
        bestNpc = n;
        bestRead = null;
      }
    }
    for (const r of this.readables) {
      const d = Phaser.Math.Distance.Between(actor.x, actor.y, r.x, r.y);
      if (d < bestD) {
        bestD = d;
        bestRead = r;
        bestNpc = null;
      }
    }

    if (bestNpc) {
      const result: DialogueResult = bestNpc.def.talk(this.host);
      this.startDialogue(bestNpc.def.name, result);
      return true;
    }
    if (bestRead) {
      this.startDialogue(bestRead.title, { lines: bestRead.lines });
      return true;
    }
    return false;
  }

  private startDialogue(speaker: string, result: DialogueResult): void {
    retroAudio.switchChar();
    this.host.hero.setVelocity(0, 0);
    this.dialogue = { speaker, lines: result.lines, index: 0, onEnd: result.onEnd };
    this.showLine();
  }

  private showLine(): void {
    if (!this.dialogue) return;
    const { speaker, lines, index } = this.dialogue;
    const more = index < lines.length - 1;
    this.host.say(speaker, `${lines[index]}   ${more ? '[E] ›' : '[E]'}`);
  }

  public isInputLocked(): boolean {
    return !!this.dialogue;
  }

  public advanceDialogue(): void {
    if (!this.dialogue) return;
    this.dialogue.index += 1;
    if (this.dialogue.index < this.dialogue.lines.length) {
      retroAudio.sniff();
      this.showLine();
      return;
    }
    const onEnd = this.dialogue.onEnd;
    this.dialogue = null;
    this.host.hideDialogue();
    if (onEnd) {
      onEnd();
      retroAudio.digFound();
      this.host.storyAdvanced();
    }
    this.refreshExit();
    this.host.refreshHud();
  }

  /** Open the gate as soon as the story allows it. */
  private refreshExit(): void {
    if (this.house || this.gateSprites.length === 0) return;
    if (!this.village.exit.isOpen()) return;
    for (const g of this.gateSprites) {
      const sp = this.host.scene.add.image(g.x, g.y, 'fx-sparkle').setTint(0xffe680).setDepth(9000);
      this.host.scene.tweens.add({ targets: sp, y: g.y - 16, alpha: 0, duration: 600, onComplete: () => sp.destroy() });
      g.destroy();
    }
    this.gateSprites = [];
    retroAudio.portalOpen();
    this.host.message('The northern gate is now open!', 3000);
  }

  private tryExit(): void {
    if (this.village.exit.isOpen()) {
      this.leave(() => this.host.goTo(this.village.exit.target));
    } else {
      this.showLocked();
      // nudge the hero back so the message isn't spammed
      this.host.hero.setVelocity(0, 60);
    }
  }

  private showLocked(): void {
    if (this.lockedCd > 0) return;
    this.lockedCd = 2500;
    retroAudio.armorClink();
    this.host.message(this.village.exit.lockedText(), 3600);
  }

  private leave(go: () => void): void {
    if (this.leaving) return;
    this.leaving = true;
    retroAudio.switchChar();
    go();
  }

  public objective(): { text: string; color: string } {
    return { text: this.village.objective(), color: '#ffe080' };
  }
}

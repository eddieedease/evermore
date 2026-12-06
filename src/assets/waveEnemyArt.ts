import Phaser from 'phaser';

/** Pixel art for the wave enemies (2-frame sprite sheets) and enemy projectiles. */

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function ellipse(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number, c: string): void {
  ctx.fillStyle = c;
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    }
  }
}

function sheet(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, ox: number, f: number) => void,
): void {
  const canvas = document.createElement('canvas');
  canvas.width = w * 2;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  for (let f = 0; f < 2; f++) draw(ctx, f * w, f);
  scene.textures
    .addSpriteSheet(key, canvas as unknown as HTMLImageElement, { frameWidth: w, frameHeight: h })
    ?.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

export function generateWaveEnemyTextures(scene: Phaser.Scene): void {
  // Wild boar — charger (16x14)
  sheet(scene, 'enemy-boar', 16, 14, (ctx, ox, f) => {
    const leg = f === 0 ? 0 : 1;
    px(ctx, ox + 1, 12, 14, 1, 'rgba(0,0,0,0.25)');
    px(ctx, ox + 3, 10, 2, 2 + leg, '#3b2414');
    px(ctx, ox + 10, 10, 2, 3 - leg, '#3b2414');
    ellipse(ctx, ox + 8, 7, 6, 4, '#5b3a22');
    ellipse(ctx, ox + 8, 6, 5, 3, '#7a5032');
    px(ctx, ox + 4, 3, 7, 1, '#2c1a0d'); // bristly mane
    ellipse(ctx, ox + 13, 7, 2, 2, '#7a5032'); // snout
    px(ctx, ox + 14, 8, 2, 1, '#d8c4a8'); // tusk
    px(ctx, ox + 12, 5, 1, 1, '#ff4b3b'); // angry eye
  });

  // Spit plant — stationary shooter (16x16)
  sheet(scene, 'enemy-spitplant', 16, 16, (ctx, ox, f) => {
    px(ctx, ox + 2, 14, 12, 1, 'rgba(0,0,0,0.25)');
    px(ctx, ox + 3, 12, 4, 2, '#2f6a2a');
    px(ctx, ox + 9, 12, 4, 2, '#2f6a2a');
    px(ctx, ox + 7, 8, 2, 6, '#3f7f2e');
    const open = f === 1;
    ellipse(ctx, ox + 8, 6, 5, 5, '#6a2a7a');
    ellipse(ctx, ox + 8, 5, 4, 3, '#9a44b0');
    px(ctx, ox + 5, 2, 1, 1, '#ffd86b');
    px(ctx, ox + 11, 3, 1, 1, '#ffd86b');
    ellipse(ctx, ox + 8, 7, open ? 2 : 1, open ? 2 : 1, '#2a0a2e');
  });

  // Cave bat — swooper (16x10)
  sheet(scene, 'enemy-bat', 16, 10, (ctx, ox, f) => {
    const up = f === 0;
    const wing = '#3a2f4f';
    if (up) {
      px(ctx, ox + 1, 1, 5, 2, wing);
      px(ctx, ox + 10, 1, 5, 2, wing);
      px(ctx, ox + 4, 3, 3, 2, wing);
      px(ctx, ox + 9, 3, 3, 2, wing);
    } else {
      px(ctx, ox + 1, 6, 5, 2, wing);
      px(ctx, ox + 10, 6, 5, 2, wing);
      px(ctx, ox + 4, 5, 3, 2, wing);
      px(ctx, ox + 9, 5, 3, 2, wing);
    }
    ellipse(ctx, ox + 8, 5, 2, 3, '#5a4a78');
    px(ctx, ox + 7, 2, 1, 1, '#5a4a78');
    px(ctx, ox + 9, 2, 1, 1, '#5a4a78');
    px(ctx, ox + 7, 4, 1, 1, '#ff6b6b');
    px(ctx, ox + 9, 4, 1, 1, '#ff6b6b');
  });

  // Skeleton warrior — tanky walker (14x16)
  sheet(scene, 'enemy-skeleton', 14, 16, (ctx, ox, f) => {
    const step = f === 0 ? 0 : 1;
    const bone = '#e6dfcc';
    const shade = '#a89f88';
    px(ctx, ox + 2, 15, 10, 1, 'rgba(0,0,0,0.25)');
    ellipse(ctx, ox + 7, 3, 3, 3, bone);
    px(ctx, ox + 5, 3, 1, 1, '#1b1726');
    px(ctx, ox + 8, 3, 1, 1, '#1b1726');
    px(ctx, ox + 6, 5, 2, 1, shade);
    px(ctx, ox + 6, 7, 2, 4, bone); // spine
    px(ctx, ox + 4, 7, 6, 1, bone);
    px(ctx, ox + 4, 9, 6, 1, shade);
    px(ctx, ox + 3, 7, 1, 4, bone); // arms
    px(ctx, ox + 10, 7, 1, 4, bone);
    px(ctx, ox + 11, 5, 1, 7, '#8a8f9a'); // rusty blade
    px(ctx, ox + 5, 11, 1, 4 - step, bone); // legs
    px(ctx, ox + 8, 11, 1, 3 + step, bone);
  });

  // Frost wolf — charger (16x14)
  sheet(scene, 'enemy-wolf', 16, 14, (ctx, ox, f) => {
    const leg = f === 0 ? 0 : 1;
    px(ctx, ox + 1, 12, 14, 1, 'rgba(0,0,0,0.25)');
    px(ctx, ox + 3, 9, 2, 3 + leg, '#4d5d73');
    px(ctx, ox + 10, 9, 2, 4 - leg, '#4d5d73');
    ellipse(ctx, ox + 7, 7, 5, 3, '#8ea2b8');
    ellipse(ctx, ox + 7, 6, 4, 2, '#c4d3e2');
    ellipse(ctx, ox + 12, 5, 3, 2, '#8ea2b8'); // head
    px(ctx, ox + 11, 2, 1, 2, '#8ea2b8'); // ears
    px(ctx, ox + 13, 2, 1, 2, '#8ea2b8');
    px(ctx, ox + 15, 6, 1, 1, '#1b2533'); // nose
    px(ctx, ox + 12, 4, 1, 1, '#7af0ff'); // icy eye
    px(ctx, ox + 0, 5, 2, 1, '#c4d3e2'); // tail
  });

  // Ice golem — slammer (20x22)
  sheet(scene, 'enemy-golem', 20, 22, (ctx, ox, f) => {
    const arm = f === 0 ? 0 : 2;
    px(ctx, ox + 3, 20, 14, 2, 'rgba(0,0,0,0.3)');
    px(ctx, ox + 5, 15, 4, 5, '#4f6c86'); // legs
    px(ctx, ox + 11, 15, 4, 5, '#4f6c86');
    px(ctx, ox + 4, 6, 12, 10, '#6f93b3'); // torso
    px(ctx, ox + 5, 7, 10, 3, '#9cc3e0');
    px(ctx, ox + 7, 1, 6, 5, '#7fa6c6'); // head
    px(ctx, ox + 8, 3, 1, 1, '#7af0ff');
    px(ctx, ox + 11, 3, 1, 1, '#7af0ff');
    px(ctx, ox + 1, 6 + arm, 3, 8, '#5d7f9f'); // arms
    px(ctx, ox + 16, 6 + arm, 3, 8, '#5d7f9f');
    px(ctx, ox + 0, 13 + arm, 4, 3, '#9cc3e0'); // fists
    px(ctx, ox + 16, 13 + arm, 4, 3, '#9cc3e0');
    px(ctx, ox + 9, 10, 2, 2, '#c9f2ff'); // core crystal
  });

  // Seed projectile (6x6)
  const seed = scene.textures.createCanvas('fx-seed', 6, 6);
  if (seed) {
    const ctx = seed.getContext();
    ellipse(ctx, 3, 3, 2, 2, '#3b1f45');
    px(ctx, 2, 2, 2, 2, '#c46bd8');
    px(ctx, 2, 2, 1, 1, '#ffd8ff');
    seed.refresh();
    seed.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
}

export function createWaveEnemyAnimations(scene: Phaser.Scene): void {
  const defs: Array<[string, string, number]> = [
    ['boar-run', 'enemy-boar', 8],
    ['spitplant-idle', 'enemy-spitplant', 2],
    ['bat-flap', 'enemy-bat', 10],
    ['skeleton-walk', 'enemy-skeleton', 5],
    ['wolf-run', 'enemy-wolf', 8],
    ['golem-stomp', 'enemy-golem', 3],
  ];
  for (const [key, tex, rate] of defs) {
    scene.anims.create({
      key,
      frames: scene.anims.generateFrameNumbers(tex, { start: 0, end: 1 }),
      frameRate: rate,
      repeat: -1,
    });
  }
}

import Phaser from 'phaser';

/**
 * Procedural pixel art for Field 3 (Schemergewelf — shadow crypt)
 * and Field 4 (Vorstmeer — frozen lake).
 */

function px(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): void {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function ellipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  color: string,
): void {
  ctx.fillStyle = color;
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) {
        ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
      }
    }
  }
}

/** Seeded speckle so tiles look hand-placed but stay deterministic. */
function speckle(
  ctx: CanvasRenderingContext2D,
  ox: number,
  seed: number,
  count: number,
  colors: string[],
): void {
  let s = seed;
  for (let i = 0; i < count; i++) {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const x = s % 16;
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    const y = s % 16;
    px(ctx, ox + x, y, 1, 1, colors[i % colors.length]);
  }
}

function canvasTex(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D) => void,
): void {
  const tex = scene.textures.createCanvas(key, w, h);
  if (!tex) return;
  const ctx = tex.getContext();
  draw(ctx);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

function sheetTex(
  scene: Phaser.Scene,
  key: string,
  frameW: number,
  frameH: number,
  frames: number,
  draw: (ctx: CanvasRenderingContext2D, ox: number, frame: number) => void,
): void {
  const canvas = document.createElement('canvas');
  canvas.width = frameW * frames;
  canvas.height = frameH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  for (let f = 0; f < frames; f++) draw(ctx, f * frameW, f);
  const sheet = scene.textures.addSpriteSheet(key, canvas as unknown as HTMLImageElement, {
    frameWidth: frameW,
    frameHeight: frameH,
  });
  sheet?.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

export function generateZoneTextures(scene: Phaser.Scene): void {
  generateCryptArt(scene);
  generateFrostArt(scene);
}

function generateCryptArt(scene: Phaser.Scene): void {
  // Worn flagstone crypt floor (16x16)
  // Around a house interior, and the glow at a doorway
  canvasTex(scene, 'tile-dark', 16, 16, (ctx) => px(ctx, 0, 0, 16, 16, '#1a1410'));
  canvasTex(scene, 'fx-exit', 16, 6, (ctx) => {
    px(ctx, 2, 0, 12, 6, 'rgba(255,217,122,0.35)');
    px(ctx, 6, 2, 4, 2, 'rgba(255,240,190,0.8)');
  });

  canvasTex(scene, 'tile-crypt-floor', 16, 16, (ctx) => {
    px(ctx, 0, 0, 16, 16, '#3c3a4a');
    px(ctx, 0, 0, 16, 1, '#2a2834');
    px(ctx, 0, 8, 16, 1, '#2a2834');
    px(ctx, 0, 0, 1, 8, '#2a2834');
    px(ctx, 8, 8, 1, 8, '#2a2834');
    px(ctx, 1, 1, 7, 1, '#4b495c');
    px(ctx, 9, 9, 7, 1, '#4b495c');
    speckle(ctx, 0, 7, 10, ['#33313f', '#47455a', '#2f2d3a']);
  });

  // Carved crypt wall with skull niche (16x16)
  canvasTex(scene, 'tile-crypt-wall', 16, 16, (ctx) => {
    px(ctx, 0, 0, 16, 16, '#1b1a24');
    px(ctx, 1, 1, 14, 6, '#4a4658');
    px(ctx, 1, 9, 6, 6, '#433f51');
    px(ctx, 9, 9, 6, 6, '#433f51');
    px(ctx, 1, 1, 14, 1, '#625d75');
    px(ctx, 1, 9, 6, 1, '#5a556c');
    px(ctx, 9, 9, 6, 1, '#5a556c');
    // tiny skull in niche
    px(ctx, 6, 2, 4, 3, '#d8d0bc');
    px(ctx, 7, 5, 2, 1, '#d8d0bc');
    px(ctx, 6, 3, 1, 1, '#1b1a24');
    px(ctx, 9, 3, 1, 1, '#1b1a24');
  });

  // Fire bowl: frame 0 = cold, frames 1-2 = burning flicker (16x20)
  sheetTex(scene, 'prop-brazier', 16, 20, 3, (ctx, ox, f) => {
    // stone pedestal
    px(ctx, ox + 5, 12, 6, 6, '#5d5868');
    px(ctx, ox + 4, 17, 8, 2, '#47434f');
    px(ctx, ox + 6, 12, 1, 6, '#78728a');
    // bowl
    px(ctx, ox + 2, 9, 12, 3, '#8a6a3a');
    px(ctx, ox + 3, 12, 10, 1, '#6a4f2a');
    px(ctx, ox + 2, 9, 12, 1, '#b8935a');
    if (f === 0) {
      px(ctx, ox + 4, 8, 8, 1, '#3b3742');
      px(ctx, ox + 6, 7, 3, 1, '#4d4856');
      return;
    }
    const lean = f === 1 ? 0 : 1;
    ellipse(ctx, ox + 8 + lean * 0.5, 5, 4, 4, '#d9381e');
    ellipse(ctx, ox + 8, 5, 3, 3, '#f57f25');
    ellipse(ctx, ox + 8 - lean, 5, 2, 2, '#ffe259');
    px(ctx, ox + 7 + lean, 0 + lean, 2, 2, '#f57f25');
    px(ctx, ox + 8 - lean, 2, 1, 1, '#fff9db');
  });

  // Shadow wraith (16x18, 2 hover frames)
  sheetTex(scene, 'enemy-wraith', 16, 18, 2, (ctx, ox, f) => {
    const bob = f;
    ellipse(ctx, ox + 8, 6 + bob, 5, 5, '#2b2340');
    ellipse(ctx, ox + 8, 6 + bob, 4, 4, '#4a3b6e');
    px(ctx, ox + 3, 7 + bob, 10, 6, '#3a2f58');
    // tattered tail
    const tail = f === 0 ? [3, 6, 9, 12] : [4, 7, 10, 12];
    for (const tx of tail) {
      px(ctx, ox + tx, 13 + bob, 2, 2 + ((tx + f) % 2), '#2b2340');
    }
    px(ctx, ox + 4, 7 + bob, 8, 1, '#5b4b86');
    // glowing eyes
    px(ctx, ox + 5, 5 + bob, 2, 2, '#9effe8');
    px(ctx, ox + 9, 5 + bob, 2, 2, '#9effe8');
    px(ctx, ox + 5, 5 + bob, 1, 1, '#ffffff');
    px(ctx, ox + 9, 5 + bob, 1, 1, '#ffffff');
  });
}

function generateFrostArt(scene: Phaser.Scene): void {
  // Packed snow (16x16)
  canvasTex(scene, 'tile-snow', 16, 16, (ctx) => {
    px(ctx, 0, 0, 16, 16, '#dfe9f2');
    speckle(ctx, 0, 11, 14, ['#c9d7e4', '#f4f9fd', '#bccbda']);
  });

  // Slick lake ice (16x16)
  canvasTex(scene, 'tile-ice', 16, 16, (ctx) => {
    px(ctx, 0, 0, 16, 16, '#8fd0ef');
    px(ctx, 0, 0, 16, 1, '#7fc0e2');
    px(ctx, 2, 3, 5, 1, '#c8f0ff');
    px(ctx, 3, 4, 3, 1, '#e6fbff');
    px(ctx, 10, 11, 4, 1, '#c8f0ff');
    px(ctx, 11, 12, 2, 1, '#e6fbff');
    speckle(ctx, 0, 23, 5, ['#7cbde0']);
  });

  // Thin ice: frame 0 intact, frame 1 cracked (16x16)
  sheetTex(scene, 'tile-thin-ice', 16, 16, 2, (ctx, ox, f) => {
    px(ctx, ox, 0, 16, 16, '#5aa3cc');
    px(ctx, ox + 1, 1, 14, 14, '#6cb5dc');
    px(ctx, ox + 3, 4, 4, 1, '#a9dcf5');
    px(ctx, ox + 9, 10, 3, 1, '#a9dcf5');
    // dark water showing through
    px(ctx, ox + 6, 7, 3, 2, '#3f84ad');
    if (f === 1) {
      const crack = '#f4fbff';
      px(ctx, ox + 2, 2, 1, 1, crack);
      px(ctx, ox + 3, 3, 1, 2, crack);
      px(ctx, ox + 4, 5, 2, 1, crack);
      px(ctx, ox + 6, 6, 1, 3, crack);
      px(ctx, ox + 7, 9, 2, 1, crack);
      px(ctx, ox + 9, 10, 1, 2, crack);
      px(ctx, ox + 10, 12, 3, 1, crack);
      px(ctx, ox + 7, 5, 3, 1, crack);
      px(ctx, ox + 10, 4, 1, 1, crack);
      px(ctx, ox + 5, 10, 1, 3, crack);
    }
  });

  // Icy black water (16x16)
  canvasTex(scene, 'tile-frost-water', 16, 16, (ctx) => {
    px(ctx, 0, 0, 16, 16, '#1d3f5e');
    px(ctx, 2, 4, 4, 1, '#2f5f86');
    px(ctx, 9, 9, 5, 1, '#2f5f86');
    px(ctx, 4, 13, 3, 1, '#2f5f86');
    px(ctx, 11, 2, 2, 2, '#e6f6ff');
  });

  // Snow-capped boulder wall (16x16)
  canvasTex(scene, 'tile-frost-wall', 16, 16, (ctx) => {
    px(ctx, 0, 0, 16, 16, '#3c4a5c');
    ellipse(ctx, 8, 9, 7, 6, '#5e6f84');
    ellipse(ctx, 7, 8, 5, 4, '#73859b');
    ellipse(ctx, 8, 4, 7, 3, '#eef5fb');
    px(ctx, 3, 4, 3, 1, '#ffffff');
    px(ctx, 11, 12, 3, 2, '#4a5a6e');
  });

  // Frozen gate block that melts once all shards are gathered (16x16)
  canvasTex(scene, 'tile-ice-gate', 16, 16, (ctx) => {
    px(ctx, 0, 0, 16, 16, '#4f9cc7');
    px(ctx, 1, 1, 14, 14, '#7cc8ec');
    px(ctx, 2, 2, 3, 12, '#b9ebff');
    px(ctx, 7, 2, 2, 12, '#a3e0fb');
    px(ctx, 11, 2, 3, 12, '#b9ebff');
    px(ctx, 2, 2, 12, 1, '#ffffff');
    px(ctx, 6, 7, 4, 2, '#ffe36e');
  });

  // Sun shard collectible (12x14, 2 glint frames)
  sheetTex(scene, 'prop-shard', 12, 14, 2, (ctx, ox, f) => {
    const o = '#7a3d0c';
    px(ctx, ox + 5, 0, 2, 2, o);
    px(ctx, ox + 3, 2, 6, 2, o);
    px(ctx, ox + 2, 4, 8, 6, o);
    px(ctx, ox + 4, 10, 4, 2, o);
    px(ctx, ox + 5, 12, 2, 1, o);
    px(ctx, ox + 5, 1, 2, 2, '#ffd23c');
    px(ctx, ox + 4, 3, 4, 2, '#ffb52e');
    px(ctx, ox + 3, 5, 6, 4, '#ff9a1f');
    px(ctx, ox + 5, 9, 2, 3, '#ff8a14');
    px(ctx, ox + 4, 4, 2, 4, '#ffe98a');
    if (f === 1) {
      px(ctx, ox + 4, 4, 1, 1, '#ffffff');
      px(ctx, ox + 9, 1, 1, 3, '#fff6c2');
      px(ctx, ox + 8, 2, 3, 1, '#fff6c2');
    }
  });

  // Sun altar at the far end of the lake (24x20)
  sheetTex(scene, 'prop-altar', 24, 20, 2, (ctx, ox, f) => {
    px(ctx, ox + 2, 12, 20, 7, '#6c6f86');
    px(ctx, ox + 2, 12, 20, 1, '#9aa0b8');
    px(ctx, ox + 4, 8, 16, 4, '#8a8ea6');
    px(ctx, ox + 4, 8, 16, 1, '#b6bbd2');
    px(ctx, ox + 0, 18, 24, 2, '#4d5064');
    // sun disc
    ellipse(ctx, ox + 12, 4, 4, 4, f === 0 ? '#c98a2a' : '#ffb52e');
    ellipse(ctx, ox + 12, 4, 2, 2, f === 0 ? '#e8b14a' : '#fff1a8');
    px(ctx, ox + 11, 14, 2, 3, '#ffd23c');
  });

  // Frost wisp (14x14, 2 frames)
  sheetTex(scene, 'enemy-wisp', 14, 14, 2, (ctx, ox, f) => {
    const r = f === 0 ? 5 : 4;
    ellipse(ctx, ox + 7, 7, r + 1, r + 1, '#2b5d86');
    ellipse(ctx, ox + 7, 7, r, r, '#6fc3ee');
    ellipse(ctx, ox + 7, 6, r - 2, r - 2, '#d9f6ff');
    px(ctx, ox + 5, 6, 1, 2, '#123049');
    px(ctx, ox + 8, 6, 1, 2, '#123049');
    // orbiting snowflakes
    const flakes = f === 0 ? [[1, 1], [12, 11]] : [[12, 1], [1, 11]];
    for (const [fx, fy] of flakes) px(ctx, ox + fx, fy, 1, 1, '#ffffff');
  });

  // Icicle projectile (10x4)
  canvasTex(scene, 'fx-icicle', 10, 4, (ctx) => {
    px(ctx, 0, 1, 3, 2, '#5aa3cc');
    px(ctx, 3, 1, 5, 2, '#a9e4ff');
    px(ctx, 8, 1, 2, 2, '#ffffff');
    px(ctx, 3, 0, 4, 1, '#d6f4ff');
    px(ctx, 3, 3, 4, 1, '#7cc8ec');
  });

  // Snow-slime reuses the slime silhouette but needs its own palette (16x16, 2 frames)
  sheetTex(scene, 'enemy-snowslime', 16, 16, 2, (ctx, ox, f) => {
    const squash = f === 1 ? 1 : 0;
    ellipse(ctx, ox + 8, 9 + squash, 6 + squash, 5 - squash, '#2c4a66');
    ellipse(ctx, ox + 8, 9 + squash, 5 + squash, 4 - squash, '#bfe4f7');
    ellipse(ctx, ox + 7, 8 + squash, 3, 2, '#f2fbff');
    px(ctx, ox + 5, 9 + squash, 2, 2, '#1b2d40');
    px(ctx, ox + 10, 9 + squash, 2, 2, '#1b2d40');
    px(ctx, ox + 3, 14, 10, 1, 'rgba(0,0,0,0.25)');
  });
}

export function createZoneAnimations(scene: Phaser.Scene): void {
  const a = scene.anims;
  a.create({
    key: 'brazier-burn',
    frames: a.generateFrameNumbers('prop-brazier', { start: 1, end: 2 }),
    frameRate: 7,
    repeat: -1,
  });
  a.create({
    key: 'wraith-float',
    frames: a.generateFrameNumbers('enemy-wraith', { start: 0, end: 1 }),
    frameRate: 3,
    repeat: -1,
  });
  a.create({
    key: 'wisp-pulse',
    frames: a.generateFrameNumbers('enemy-wisp', { start: 0, end: 1 }),
    frameRate: 5,
    repeat: -1,
  });
  a.create({
    key: 'snowslime-idle',
    frames: a.generateFrameNumbers('enemy-snowslime', { start: 0, end: 1 }),
    frameRate: 4,
    repeat: -1,
  });
  a.create({
    key: 'shard-glint',
    frames: a.generateFrameNumbers('prop-shard', { start: 0, end: 1 }),
    frameRate: 3,
    repeat: -1,
  });
  a.create({
    key: 'altar-glow',
    frames: a.generateFrameNumbers('prop-altar', { start: 0, end: 1 }),
    frameRate: 2,
    repeat: -1,
  });
}

import Phaser from 'phaser';

/** Procedural pixel art for the villages: houses, props, interiors and NPCs. */

type Ctx = CanvasRenderingContext2D;

function px(ctx: Ctx, x: number, y: number, w: number, h: number, c: string): void {
  ctx.fillStyle = c;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function ellipse(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, c: string): void {
  ctx.fillStyle = c;
  for (let y = -ry; y <= ry; y++) {
    for (let x = -rx; x <= rx; x++) {
      if ((x * x) / (rx * rx) + (y * y) / (ry * ry) <= 1) ctx.fillRect(Math.round(cx + x), Math.round(cy + y), 1, 1);
    }
  }
}

function tex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: Ctx) => void): void {
  const t = scene.textures.createCanvas(key, w, h);
  if (!t) return;
  draw(t.getContext());
  t.refresh();
  t.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

function sheet(scene: Phaser.Scene, key: string, w: number, h: number, frames: number, draw: (ctx: Ctx, ox: number, f: number) => void): void {
  const canvas = document.createElement('canvas');
  canvas.width = w * frames;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  for (let f = 0; f < frames; f++) draw(ctx, f * w, f);
  scene.textures
    .addSpriteSheet(key, canvas as unknown as HTMLImageElement, { frameWidth: w, frameHeight: h })
    ?.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

// ---------------------------------------------------------------- houses

interface HouseStyle {
  roof: string;
  roofDark: string;
  wall: string;
  wallDark: string;
  snow?: boolean;
  steeple?: boolean;
}

export const HOUSE_STYLES: Record<string, HouseStyle> = {
  red: { roof: '#b0413e', roofDark: '#7a2a2a', wall: '#e2cfa4', wallDark: '#b89f72' },
  blue: { roof: '#3f6ea8', roofDark: '#2a4a75', wall: '#e6d8b8', wallDark: '#bba57e' },
  green: { roof: '#4f8a3f', roofDark: '#34602a', wall: '#d9c9a0', wallDark: '#ad9a70' },
  moss: { roof: '#5b6e3a', roofDark: '#3c4a26', wall: '#a89a7c', wallDark: '#7e7158' },
  chapel: { roof: '#5a4a78', roofDark: '#3a2f50', wall: '#c9c2b4', wallDark: '#9b9384', steeple: true },
  snow: { roof: '#6b4a3a', roofDark: '#4a3226', wall: '#cdb48e', wallDark: '#9e8766', snow: true },
  snowblue: { roof: '#456a8a', roofDark: '#2e4a63', wall: '#d7c7a6', wallDark: '#a8987a', snow: true },
};

/** 48x48 house; door at bottom-centre (x 20..27). */
function drawHouse(ctx: Ctx, s: HouseStyle): void {
  const top = s.steeple ? 0 : 6;
  if (s.steeple) {
    // little bell tower
    px(ctx, 20, 0, 8, 12, s.wallDark);
    px(ctx, 21, 2, 6, 9, s.wall);
    px(ctx, 22, 4, 4, 4, '#2a2238');
    px(ctx, 23, 5, 2, 2, '#e8c45a');
    px(ctx, 19, 0, 10, 2, s.roofDark);
  } else {
    // Chimney seated firmly into the roof slope (roof covers y >= 15 cleanly)
    px(ctx, 31, 7, 5, 13, '#5c4c45');
    px(ctx, 32, 8, 3, 12, '#75635a');
    px(ctx, 30, 6, 7, 2, s.snow ? '#f4f9fd' : '#8a776d');
    px(ctx, 31, 8, 5, 1, '#473a34');
  }
  // roof (stepped triangle)
  for (let i = 0; i < 16; i++) {
    const y = top + 6 + i;
    const inset = Math.max(0, 15 - i * 1.2);
    px(ctx, 2 + inset, y, 44 - inset * 2, 1, i % 3 === 0 ? s.roofDark : s.roof);
  }
  px(ctx, 1, top + 21, 46, 2, s.roofDark);
  if (s.snow) {
    for (let i = 0; i < 7; i++) {
      const inset = Math.max(0, 15 - i * 1.2);
      px(ctx, 2 + inset, top + 6 + i, 44 - inset * 2, 1, i < 5 ? '#f4f9fd' : '#dfe9f2');
    }
    px(ctx, 1, top + 21, 46, 1, '#f4f9fd');
  }
  // walls
  const wy = top + 23;
  px(ctx, 4, wy, 40, 48 - wy, s.wall);
  for (let y = wy + 3; y < 48; y += 4) px(ctx, 4, y, 40, 1, s.wallDark);
  px(ctx, 4, wy, 2, 48 - wy, s.wallDark);
  px(ctx, 42, wy, 2, 48 - wy, s.wallDark);
  // windows with warm light
  for (const wx of [9, 32]) {
    px(ctx, wx - 1, wy + 3, 9, 8, '#4a3626');
    px(ctx, wx, wy + 4, 7, 6, '#ffd97a');
    px(ctx, wx + 3, wy + 4, 1, 6, '#4a3626');
    px(ctx, wx, wy + 6, 7, 1, '#4a3626');
  }
  // door
  px(ctx, 19, 48 - 13, 10, 13, '#3a2418');
  px(ctx, 20, 48 - 12, 8, 12, '#7a4a2a');
  px(ctx, 20, 48 - 12, 8, 1, '#9a6238');
  px(ctx, 26, 48 - 6, 1, 1, '#e8c45a');
}

// ---------------------------------------------------------------- NPCs

export interface NpcLook {
  skin: string;
  hair: string;
  top: string;
  bottom: string;
  extra?: 'beard' | 'apron' | 'hat' | 'hood' | 'shawl' | 'furhat' | 'kid';
  extraColor?: string;
}

export const NPC_LOOKS: Record<string, NpcLook> = {
  brem: { skin: '#f0c9a0', hair: '#d8d8e0', top: '#7a4a9a', bottom: '#4a3060', extra: 'shawl', extraColor: '#c4a0d8' },
  joris: { skin: '#d9a57a', hair: '#3a2a1e', top: '#6a5a4a', bottom: '#3a3028', extra: 'beard', extraColor: '#3a2a1e' },
  lies: { skin: '#f2cfa8', hair: '#c8502a', top: '#4f8a3f', bottom: '#34602a', extra: 'apron', extraColor: '#e8e0c8' },
  pim: { skin: '#f2cfa8', hair: '#e8c45a', top: '#3f6ea8', bottom: '#2a3a5a', extra: 'kid' },
  bas: { skin: '#d9a57a', hair: '#5a4030', top: '#2f6a6a', bottom: '#3a3a3a', extra: 'hat', extraColor: '#c8a64a' },
  ida: { skin: '#e8b890', hair: '#2a1e18', top: '#a83a3a', bottom: '#4a2a2a', extra: 'hat', extraColor: '#2a1e18' },
  ward: { skin: '#e0c0a0', hair: '#888890', top: '#2a2a34', bottom: '#1e1e26', extra: 'hood', extraColor: '#3a3a48' },
  mina: { skin: '#f0c9a0', hair: '#8a4a2a', top: '#c87a3a', bottom: '#6a3a1a', extra: 'apron', extraColor: '#f0e8d0' },
  web: { skin: '#e0c0a0', hair: '#6a5040', top: '#8a8a7a', bottom: '#5a5a4a', extra: 'shawl', extraColor: '#e8e8f0' },
  olaf: { skin: '#e8b890', hair: '#c8a070', top: '#4a6a8a', bottom: '#2a3a4a', extra: 'furhat', extraColor: '#8a6a4a' },
  vera: { skin: '#f0d0b8', hair: '#2a2030', top: '#5a3a7a', bottom: '#3a2450', extra: 'hood', extraColor: '#7a4aa8' },
  sled: { skin: '#f2cfa8', hair: '#a05a2a', top: '#c83a5a', bottom: '#3a2a4a', extra: 'kid' },
};

/** 16x16, 2 frames (idle breathing / blink). */
function drawNpc(ctx: Ctx, ox: number, f: number, l: NpcLook): void {
  const kid = l.extra === 'kid';
  const dy = (kid ? 2 : 0) + (f === 1 ? 1 : 0);
  px(ctx, ox + 4, 15, 8, 1, 'rgba(0,0,0,0.25)');
  // legs / bottom
  px(ctx, ox + 5, 11 + (kid ? 1 : 0), 6, 4 - (kid ? 1 : 0), l.bottom);
  // body
  px(ctx, ox + 4, 7 + dy, 8, 5 - (f === 1 ? 1 : 0), l.top);
  px(ctx, ox + 3, 8 + dy, 1, 3, l.top);
  px(ctx, ox + 12, 8 + dy, 1, 3, l.top);
  px(ctx, ox + 3, 11 + dy - (f === 1 ? 1 : 0), 1, 1, l.skin);
  px(ctx, ox + 12, 11 + dy - (f === 1 ? 1 : 0), 1, 1, l.skin);
  if (l.extra === 'apron') px(ctx, ox + 5, 8 + dy, 6, 4, l.extraColor!);
  if (l.extra === 'shawl') px(ctx, ox + 4, 7 + dy, 8, 2, l.extraColor!);
  // head
  px(ctx, ox + 5, 2 + dy, 6, 5, l.skin);
  px(ctx, ox + 5, 1 + dy, 6, 2, l.hair);
  px(ctx, ox + 4, 2 + dy, 1, 3, l.hair);
  px(ctx, ox + 11, 2 + dy, 1, 3, l.hair);
  // eyes (blink on frame 1)
  if (f === 0) {
    px(ctx, ox + 6, 4 + dy, 1, 1, '#1e1a24');
    px(ctx, ox + 9, 4 + dy, 1, 1, '#1e1a24');
  } else {
    px(ctx, ox + 6, 5 + dy, 1, 1, '#1e1a24');
    px(ctx, ox + 9, 5 + dy, 1, 1, '#1e1a24');
  }
  if (l.extra === 'beard') px(ctx, ox + 5, 5 + dy, 6, 3, l.extraColor!);
  if (l.extra === 'hat') {
    px(ctx, ox + 3, 1 + dy, 10, 1, l.extraColor!);
    px(ctx, ox + 5, 0 + dy, 6, 1, l.extraColor!);
  }
  if (l.extra === 'furhat') {
    px(ctx, ox + 4, 0 + dy, 8, 2, l.extraColor!);
    px(ctx, ox + 4, 0 + dy, 8, 1, '#c8b090');
  }
  if (l.extra === 'hood') {
    px(ctx, ox + 4, 1 + dy, 8, 1, l.extraColor!);
    px(ctx, ox + 4, 1 + dy, 1, 5, l.extraColor!);
    px(ctx, ox + 11, 1 + dy, 1, 5, l.extraColor!);
    px(ctx, ox + 4, 7 + dy, 8, 1, l.extraColor!);
  }
}

// ---------------------------------------------------------------- entry

export function generateVillageTextures(scene: Phaser.Scene): void {
  for (const [name, style] of Object.entries(HOUSE_STYLES)) {
    tex(scene, `house-${name}`, 48, 48, (ctx) => drawHouse(ctx, style));
  }
  for (const [name, look] of Object.entries(NPC_LOOKS)) {
    sheet(scene, `npc-${name}`, 16, 16, 2, (ctx, ox, f) => drawNpc(ctx, ox, f, look));
  }

  // Crypt entrance: stone archway with stairs going down (32x28)
  tex(scene, 'prop-crypt-door', 32, 28, (ctx) => {
    px(ctx, 0, 4, 32, 24, '#4a4658');
    px(ctx, 2, 6, 28, 22, '#5e596e');
    for (let y = 8; y < 28; y += 4) px(ctx, 2, y, 28, 1, '#4a4658');
    ellipse(ctx, 16, 14, 9, 9, '#14121a');
    px(ctx, 7, 14, 18, 14, '#14121a');
    for (let i = 0; i < 4; i++) px(ctx, 9 + i, 18 + i * 3, 14 - i * 2, 2, '#3a3646');
    px(ctx, 0, 0, 32, 5, '#3a3646');
    px(ctx, 13, 0, 6, 3, '#8a7aa8');
  });

  // Wooden fence (16x16) and gate (16x16, frame 0 closed / 1 open)
  tex(scene, 'prop-fence', 16, 16, (ctx) => {
    px(ctx, 1, 4, 3, 11, '#7a5032');
    px(ctx, 12, 4, 3, 11, '#7a5032');
    px(ctx, 0, 6, 16, 2, '#9a6a42');
    px(ctx, 0, 11, 16, 2, '#9a6a42');
    px(ctx, 1, 4, 3, 1, '#b8885a');
    px(ctx, 12, 4, 3, 1, '#b8885a');
  });
  tex(scene, 'prop-gate', 16, 16, (ctx) => {
    px(ctx, 0, 3, 2, 12, '#5a3a22');
    px(ctx, 14, 3, 2, 12, '#5a3a22');
    for (let x = 2; x < 14; x += 3) px(ctx, x, 5, 2, 10, '#9a6a42');
    px(ctx, 2, 7, 12, 1, '#7a5032');
    px(ctx, 2, 12, 12, 1, '#7a5032');
    px(ctx, 7, 9, 2, 2, '#e8c45a');
  });

  // Well (16x20)
  tex(scene, 'prop-well', 16, 20, (ctx) => {
    px(ctx, 2, 0, 12, 2, '#7a2a2a');
    px(ctx, 3, 2, 1, 8, '#5a3a22');
    px(ctx, 12, 2, 1, 8, '#5a3a22');
    px(ctx, 7, 3, 2, 4, '#8a7a6a');
    ellipse(ctx, 8, 13, 7, 5, '#6a6670');
    ellipse(ctx, 8, 12, 5, 3, '#1d3f5e');
    px(ctx, 1, 13, 14, 6, '#7a7680');
    for (let x = 2; x < 15; x += 4) px(ctx, x, 14, 2, 4, '#5e5a64');
  });

  // Flower patch (16x16), lamp post (8x24), snowy pine (16x24), barrel (12x14)
  tex(scene, 'prop-flowers', 16, 16, (ctx) => {
    const cols = ['#ff7aa8', '#ffd86b', '#b07aff', '#ffffff'];
    for (let i = 0; i < 7; i++) {
      const x = 2 + ((i * 5) % 12);
      const y = 3 + ((i * 7) % 10);
      px(ctx, x, y + 2, 1, 2, '#3f7f2e');
      px(ctx, x - 1, y, 3, 2, cols[i % cols.length]);
    }
  });
  tex(scene, 'prop-lamp', 8, 24, (ctx) => {
    px(ctx, 3, 6, 2, 18, '#2a2a34');
    px(ctx, 1, 0, 6, 7, '#2a2a34');
    px(ctx, 2, 1, 4, 5, '#ffd97a');
    px(ctx, 2, 22, 4, 2, '#3a3a46');
  });
  tex(scene, 'prop-pine', 16, 24, (ctx) => {
    px(ctx, 7, 19, 2, 5, '#5a3a22');
    for (let i = 0; i < 4; i++) {
      const w = 4 + i * 3;
      px(ctx, 8 - w / 2, 2 + i * 4, w, 5, '#2f5a3a');
      px(ctx, 8 - w / 2, 2 + i * 4, w, 2, '#f4f9fd');
    }
    px(ctx, 7, 0, 2, 3, '#f4f9fd');
  });
  tex(scene, 'prop-barrel', 12, 14, (ctx) => {
    px(ctx, 1, 1, 10, 12, '#8a5a32');
    px(ctx, 0, 3, 12, 2, '#4a4650');
    px(ctx, 0, 9, 12, 2, '#4a4650');
    px(ctx, 3, 1, 1, 12, '#a8744a');
  });

  // ---- interiors
  tex(scene, 'tile-wood', 16, 16, (ctx) => {
    px(ctx, 0, 0, 16, 16, '#8a5e3a');
    for (let y = 0; y < 16; y += 4) px(ctx, 0, y, 16, 1, '#6e4a2c');
    px(ctx, 5, 0, 1, 4, '#6e4a2c');
    px(ctx, 11, 4, 1, 4, '#6e4a2c');
    px(ctx, 3, 8, 1, 4, '#6e4a2c');
    px(ctx, 13, 12, 1, 4, '#6e4a2c');
    px(ctx, 8, 2, 2, 1, '#9e6e46');
  });
  tex(scene, 'tile-stonefloor', 16, 16, (ctx) => {
    px(ctx, 0, 0, 16, 16, '#6a6670');
    px(ctx, 0, 7, 16, 1, '#55525c');
    px(ctx, 7, 0, 1, 7, '#55525c');
    px(ctx, 3, 8, 1, 8, '#55525c');
    px(ctx, 2, 2, 2, 1, '#7a7680');
  });
  tex(scene, 'tile-inner-wall', 16, 16, (ctx) => {
    px(ctx, 0, 0, 16, 16, '#c9b48a');
    for (let x = 0; x < 16; x += 4) px(ctx, x, 0, 1, 12, '#b39e74');
    px(ctx, 0, 12, 16, 4, '#6e4a2c');
    px(ctx, 0, 12, 16, 1, '#9e6e46');
  });
  tex(scene, 'tile-dark', 16, 16, (ctx) => px(ctx, 0, 0, 16, 16, '#1a1410'));

  tex(scene, 'prop-bed', 16, 24, (ctx) => {
    px(ctx, 0, 0, 16, 24, '#5a3a22');
    px(ctx, 1, 1, 14, 6, '#f0e8d8');
    px(ctx, 1, 7, 14, 16, '#a83a3a');
    for (let y = 9; y < 23; y += 4) px(ctx, 1, y, 14, 1, '#c84a4a');
  });
  tex(scene, 'prop-table', 24, 16, (ctx) => {
    px(ctx, 0, 2, 24, 9, '#9a6a42');
    px(ctx, 0, 2, 24, 2, '#b8885a');
    px(ctx, 2, 11, 2, 5, '#6e4a2c');
    px(ctx, 20, 11, 2, 5, '#6e4a2c');
    px(ctx, 9, 0, 6, 4, '#e8e0c8'); // bowl
    px(ctx, 10, 0, 4, 1, '#c84a2a');
  });
  tex(scene, 'prop-shelf', 16, 20, (ctx) => {
    px(ctx, 0, 0, 16, 20, '#6e4a2c');
    px(ctx, 1, 1, 14, 18, '#4a3020');
    const books = ['#a83a3a', '#3f6ea8', '#4f8a3f', '#e8c45a', '#7a4a9a'];
    for (let row = 0; row < 3; row++) {
      px(ctx, 1, 6 + row * 6, 14, 1, '#6e4a2c');
      for (let b = 0; b < 5; b++) px(ctx, 2 + b * 3 - (row % 2), 2 + row * 6, 2, 4, books[(b + row) % books.length]);
    }
  });
  sheet(scene, 'prop-hearth', 24, 24, 2, (ctx, ox, f) => {
    px(ctx, ox, 0, 24, 24, '#6a6670');
    for (let y = 2; y < 24; y += 5) px(ctx, ox, y, 24, 1, '#55525c');
    px(ctx, ox + 5, 10, 14, 14, '#1a1410');
    ellipse(ctx, ox + 12, 19, 5, 4 - f, '#d9381e');
    ellipse(ctx, ox + 12, 20, 3, 3 - f, '#f57f25');
    px(ctx, ox + 11 + f, 18, 2, 2, '#ffe259');
    px(ctx, ox + 3, 8, 18, 2, '#8a7a6a');
  });
  tex(scene, 'prop-anvil', 20, 14, (ctx) => {
    px(ctx, 0, 2, 20, 4, '#4a4a54');
    px(ctx, 0, 2, 20, 1, '#7a7a84');
    px(ctx, 16, 3, 4, 2, '#4a4a54');
    px(ctx, 6, 6, 8, 4, '#3a3a44');
    px(ctx, 3, 10, 14, 4, '#3a3a44');
  });
  tex(scene, 'prop-rug', 32, 16, (ctx) => {
    px(ctx, 0, 0, 32, 16, '#7a2a3a');
    px(ctx, 2, 2, 28, 12, '#a83a4a');
    px(ctx, 6, 5, 20, 6, '#e8c45a');
    px(ctx, 8, 7, 16, 2, '#7a2a3a');
  });
  tex(scene, 'prop-plant', 12, 16, (ctx) => {
    px(ctx, 3, 10, 6, 6, '#a8603a');
    ellipse(ctx, 6, 6, 5, 5, '#3f7f2e');
    ellipse(ctx, 5, 5, 3, 3, '#5fa652');
  });
  tex(scene, 'prop-counter', 32, 16, (ctx) => {
    px(ctx, 0, 0, 32, 16, '#6e4a2c');
    px(ctx, 0, 0, 32, 3, '#9e6e46');
    px(ctx, 4, 6, 6, 8, '#8a5a32');
    px(ctx, 22, 6, 6, 8, '#8a5a32');
    px(ctx, 13, -1, 5, 4, '#e8c45a');
  });
  tex(scene, 'prop-altar-small', 24, 16, (ctx) => {
    px(ctx, 0, 4, 24, 12, '#8a8ea6');
    px(ctx, 0, 4, 24, 2, '#b6bbd2');
    px(ctx, 10, 0, 4, 5, '#ffd97a');
    px(ctx, 11, 0, 2, 1, '#fff6c2');
  });
  tex(scene, 'prop-crystalball', 12, 14, (ctx) => {
    px(ctx, 2, 10, 8, 4, '#5a3a22');
    ellipse(ctx, 6, 6, 5, 5, '#7a4aa8');
    ellipse(ctx, 5, 5, 3, 3, '#c4a0ff');
    px(ctx, 4, 3, 1, 1, '#ffffff');
  });
  tex(scene, 'fx-exit', 16, 6, (ctx) => {
    px(ctx, 2, 0, 12, 6, 'rgba(255,217,122,0.35)');
    px(ctx, 6, 2, 4, 2, 'rgba(255,240,190,0.8)');
  });
}

export function createVillageAnimations(scene: Phaser.Scene): void {
  for (const name of Object.keys(NPC_LOOKS)) {
    scene.anims.create({
      key: `npc-${name}-idle`,
      frames: scene.anims.generateFrameNumbers(`npc-${name}`, { frames: [0, 0, 0, 1] }),
      frameRate: 2.5,
      repeat: -1,
    });
  }
  scene.anims.create({
    key: 'hearth-burn',
    frames: scene.anims.generateFrameNumbers('prop-hearth', { start: 0, end: 1 }),
    frameRate: 5,
    repeat: -1,
  });
}

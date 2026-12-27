import Phaser from 'phaser';

type Palette = Record<string, string>;

function drawPixelGrid(
  ctx: CanvasRenderingContext2D,
  grid: string[],
  palette: Palette,
  offsetX = 0,
  offsetY = 0,
): void {
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      ctx.fillStyle = color;
      ctx.fillRect(offsetX + x, offsetY + y, 1, 1);
    }
  }
}

function createPixelTexture(
  scene: Phaser.Scene,
  key: string,
  grid: string[],
  palette: Palette,
): void {
  const height = grid.length;
  const width = grid[0].length;
  const tex = scene.textures.createCanvas(key, width, height);
  if (!tex) return;
  const ctx = tex.getContext();
  ctx.clearRect(0, 0, width, height);
  drawPixelGrid(ctx, grid, palette);
  tex.refresh();
  tex.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

export function generateAllTextures(scene: Phaser.Scene): void {
  generateItemAndEffectSprites(scene);
  generateSpellIcons(scene);
}

function generateItemAndEffectSprites(scene: Phaser.Scene): void {
  // Bone Club swing arc (24x24)
  const slashPal: Palette = {
    w: '#fff9e6',
    c: '#f5dc9d',
    b: '#d8b46e',
    o: 'rgba(255,255,255,0.45)',
  };

  createPixelTexture(
    scene,
    'fx-slash',
    [
      '........oooo............',
      '......oowwwwwo..........',
      '.....owwwccccwo.........',
      '....owwcccbbccwo........',
      '...owwccbb..bbcw........',
      '..owwccb.....bbc........',
      '..owccb.......bb........',
      '.owwcb..................',
      '.owcb...................',
      '.owb....................',
      '..o.....................',
      '........................',
    ],
    slashPal,
  );

  // Fireball alchemy projectile (12x12)
  const firePal: Palette = {
    r: '#d9381e',
    o: '#f57f25',
    y: '#ffe259',
    w: '#fff9db',
  };

  createPixelTexture(
    scene,
    'fx-fireball',
    [
      '....rrrr....',
      '..rroooorr..',
      '.rrooyyoorr.',
      '.rooywwyoor.',
      'rroywwwwyorr',
      'rroywwwwyorr',
      'rroywwwwyorr',
      '.rooywwyoor.',
      '.rrooyyoorr.',
      '..rroooorr..',
      '....rrrr....',
      '............',
    ],
    firePal,
  );

  // Sparkle / heal / sniff mote (8x8)
  createPixelTexture(
    scene,
    'fx-sparkle',
    [
      '...ww...',
      '...ww...',
      '..wwww..',
      'wwwwwwww',
      'wwwwwwww',
      '..wwww..',
      '...ww...',
      '...ww...',
    ],
    { w: '#ffffff' },
  );

  // Subtle dirt mound for sniffable hidden spots (12x10)
  createPixelTexture(
    scene,
    'sniff-mound',
    [
      '............',
      '....dddd....',
      '..ddbbbbdd..',
      '.dbblbbblbd.',
      '.dbbbbbbbbd.',
      '..dddddddd..',
      '............',
      '............',
    ],
    {
      d: '#4f3a23',
      b: '#7b5d3a',
      l: '#a48358',
    },
  );

  // Dog alert bubble "!" (10x12)
  createPixelTexture(
    scene,
    'fx-alert',
    [
      '.oooooooo.',
      'owwwwwwwwo',
      'owwwrrwwwo',
      'owwwrrwwwo',
      'owwwrrwwwo',
      'owwwrrwwwo',
      'owwwwwwwwo',
      'owwwrrwwwo',
      'owwwwwwwwo',
      '.ooowwooo.',
      '...owwo...',
      '....oo....',
    ],
    {
      o: '#1a1a22',
      w: '#fff6d8',
      r: '#e03e36',
    },
  );

  // Alchemy ingredient pickups (12x12)
  createPixelTexture(
    scene,
    'item-ash',
    [
      '............',
      '.....oo.....',
      '...ooLLoo...',
      '..oLLllLLo..',
      '.oLllmmllLo.',
      '.olmmmmmmlo.',
      'oLmmddddmmLo',
      'oLddddddddLo',
      '.oooooooooo.',
      '............',
    ],
    { o: '#1d2026', L: '#e2e7f0', l: '#b8c0ce', m: '#8c95a6', d: '#5d6473' },
  );

  createPixelTexture(
    scene,
    'item-wax',
    [
      '.....oo.....',
      '....oYYo....',
      '....oWWo....',
      '...ooYYoo...',
      '..oYYYYYYo..',
      '..oYYyyYYo..',
      '..oYYyyYYo..',
      '..oYYddYYo..',
      '..oYYYYYYo..',
      '...oooooo...',
    ],
    { o: '#2a1d10', W: '#fff9d6', Y: '#f7d35c', y: '#e0ad38', d: '#b88222' },
  );

  createPixelTexture(
    scene,
    'item-root',
    [
      '...oo..oo...',
      '..oGGoGGoo..',
      '...ooGGoo...',
      '....oBBo....',
      '...oBbbBo...',
      '...oBbbBo...',
      '..oBbddBbo..',
      '..oBooooBo..',
      '..oo....oo..',
      '............',
    ],
    { o: '#1d1a14', G: '#63bf54', B: '#b8864b', b: '#946534', d: '#6e4721' },
  );

  createPixelTexture(
    scene,
    'item-water',
    [
      '.....oo.....',
      '....oBBo....',
      '...oBWWBo...',
      '..oBWWbbBo..',
      '..oBWbbbBo..',
      '.oBbbbbbbBo.',
      '.oBbbddbbBo.',
      '..oBddddBo..',
      '...oooooo...',
      '............',
    ],
    { o: '#13263a', W: '#dff7ff', B: '#7ad4fa', b: '#3fa2dc', d: '#2472ad' },
  );
}

/** 16x16 icons for the magic ring menu. */
function generateSpellIcons(scene: Phaser.Scene): void {
  createPixelTexture(
    scene,
    'icon-fireball',
    [
      '.......k........',
      '......krk..k....',
      '.....krrk.krk...',
      '.....krrkkrrk...',
      '..k.krrorkrrk...',
      '.krkkroorrrrk...',
      '.krrrrooorrrrk..',
      '.krrooooooorrk..',
      'krroooyyoooorrk.',
      'krrooyyyyoooork.',
      'krrooyywyyooork.',
      'krrooywwwyoorrk.',
      '.krrooywwyoork..',
      '..krroyyyoorrk..',
      '...kkrrrrrrkk...',
      '.....kkkkkk.....',
    ],
    { k: '#3a0f12', r: '#c8321e', o: '#ff7b29', y: '#ffd24c', w: '#fff6cf' },
  );
  createPixelTexture(
    scene,
    'icon-heal',
    [
      '................',
      '..kkkk....kkkk..',
      '.kggggk..kggggk.',
      'kglllggkkggggddk',
      'kglwlgggggggggdk',
      'kgllggwwwwggggdk',
      'kgggggwwwwggggdk',
      'kgggwwwwwwwwggdk',
      '.kggwwwwwwwwgdk.',
      '..kgggwwwwggdk..',
      '...kggwwwwgdk...',
      '....kgggggdk....',
      '.....kgggdk.....',
      '......kgdk......',
      '.......kk.......',
      '................',
    ],
    { k: '#0f2e1c', g: '#3fb85a', l: '#8cf295', d: '#2a8445', w: '#f4fff2' },
  );
}

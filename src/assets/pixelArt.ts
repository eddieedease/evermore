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

function createSpriteSheetFromFrames(
  scene: Phaser.Scene,
  key: string,
  frames: string[][],
  palette: Palette,
): void {
  const frameH = frames[0].length;
  const frameW = frames[0][0].length;
  const totalW = frameW * frames.length;

  const canvas = document.createElement('canvas');
  canvas.width = totalW;
  canvas.height = frameH;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  frames.forEach((grid, idx) => {
    drawPixelGrid(ctx, grid, palette, idx * frameW, 0);
  });

  // Register as a proper Phaser sprite sheet with numbered frames
  const sheet = scene.textures.addSpriteSheet(
    key,
    canvas as unknown as HTMLImageElement,
    {
      frameWidth: frameW,
      frameHeight: frameH,
    },
  );
  sheet?.setFilter(Phaser.Textures.FilterMode.NEAREST);
}

export function generateAllTextures(scene: Phaser.Scene): void {
  generateEnvironmentTiles(scene);
  generateHeroSprites(scene);
  generateDogSprites(scene);
  generateEnemySprites(scene);
  generateItemAndEffectSprites(scene);
  generateSpellIcons(scene);
}

function generateEnvironmentTiles(scene: Phaser.Scene): void {
  // Lush retro Prehistoria grass variants (16x16)
  const grassPal: Palette = {
    g: '#3a7a3e',
    G: '#478d47',
    d: '#2f6635',
    l: '#5fa652',
    f: '#e8d86b',
    p: '#6e7f6b',
  };

  createPixelTexture(
    scene,
    'tile-grass-0',
    [
      'ggGgggggggGggggg',
      'gggGgggggggggggg',
      'gggggggdgggggGgg',
      'gGgggggggggggggg',
      'gggggglggggggggg',
      'ggggggggggggdggg',
      'ggdgggggGggggggg',
      'ggggggggggggggGg',
      'gggggGgggggggggg',
      'ggggggggggglgggg',
      'gGgggggggggggggg',
      'ggggdggggggggggg',
      'ggggggggGggggdgg',
      'gggggggggggggggg',
      'ggGgggggdggggGgg',
      'gggggggggggggggg',
    ],
    grassPal,
  );

  createPixelTexture(
    scene,
    'tile-grass-1',
    [
      'ggggGggggggggggg',
      'gglggggggggdgggg',
      'ggggggggGggggggg',
      'ggggfgggggggglgg',
      'gggGgggggggggggg',
      'gggggggggdgggggg',
      'ggggggggggggGggg',
      'gGgggglggggggggg',
      'gggggggggggggggg',
      'ggggdggggggGgggg',
      'gggggggggggggfgg',
      'ggGgggggggggGggg',
      'ggggggglgggggggg',
      'ggggggggggggdggg',
      'gdggggGggggggggg',
      'gggggggggglggggg',
    ],
    grassPal,
  );

  createPixelTexture(
    scene,
    'tile-grass-2',
    [
      'ggggggggGggggggg',
      'ggggdggggggggggg',
      'gGggggggggglgggg',
      'gggggggggggggggg',
      'gggggpggggggggGg',
      'ggggggggGggggggg',
      'gglgggggggggdggg',
      'gggggggggggggggg',
      'gggggdggggGggggg',
      'gggggggggggggggg',
      'gggggggggpgggggg',
      'gGgggggggggglggg',
      'ggggglgggggggggg',
      'ggdggggggggGgggg',
      'gggggggggggggggg',
      'ggggGggggdgggggg',
    ],
    grassPal,
  );

  // Warm dirt trail (16x16)
  const dirtPal: Palette = {
    b: '#8e6b43',
    B: '#9e7a4e',
    d: '#765634',
    l: '#b38f5e',
    s: '#6a5239',
  };

  createPixelTexture(
    scene,
    'tile-dirt',
    [
      'bbBbbbbbbbBbbbbb',
      'bbbbdbbbbbbbbbbb',
      'bBbbbbbbbblbbbbb',
      'bbbbbbBbbbbbbdbb',
      'bbbbbbbbbbbbbbbb',
      'bbdbbbbbbBbbbbbb',
      'bbbbblbbbbbbbBbb',
      'bbbbbbbbdbbbbbbb',
      'bBbbbbbbbbbbbbbb',
      'bbbbbbbsbbbbblbb',
      'bbbbBbbbbbbbbbbb',
      'bbdbbbbbbbBbbbbb',
      'bbbbbbbbbbbbdbbb',
      'bbblbbbbBbbbbbbb',
      'bbbbbbbbbbbbBbbb',
      'bbbbdbbbbbbbbbbb',
    ],
    dirtPal,
  );

  // Ancient stone ruin floor (16x16)
  const ruinFloorPal: Palette = {
    s: '#6b7278',
    S: '#7c848b',
    d: '#4f565c',
    l: '#939ba2',
    m: '#497c46',
  };

  createPixelTexture(
    scene,
    'tile-ruin-floor',
    [
      'dddddddddddddddd',
      'dllllllldlllllld',
      'dlSSSSSSdlSSSSSd',
      'dlSssSSsdlSssSSd',
      'dlSssSmSdlSssSSd',
      'dlSSSSSSdlSSmSSd',
      'dsssssssdssssssd',
      'dddddddddddddddd',
      'dllldllllllldlld',
      'dlSSdlSSSSSSdlSd',
      'dlssdlSssSSsdlSd',
      'dlSSdlSssSSsdlSd',
      'dlmSdlSSSSmSdlSd',
      'dlSSdlSSSSSSdlSd',
      'dsssdsssssssdssd',
      'dddddddddddddddd',
    ],
    ruinFloorPal,
  );

  // Animated sparkling water (2 frames, 16x16)
  const waterPal: Palette = {
    w: '#25679b',
    W: '#2e79b2',
    d: '#1d5380',
    h: '#70b7e6',
    s: '#a6daf7',
  };

  createSpriteSheetFromFrames(
    scene,
    'tile-water',
    [
      [
        'wwwwWwwwwwwwwwww',
        'wwhhWwwwwwwdwwww',
        'wwwwwwwwwWWwwwww',
        'wwwwdwwwwwwwwhww',
        'wWWwwwwwwwwwssww',
        'wwwwwwwWwwwwwwww',
        'wwwwwwwwwwdwwwww',
        'wwdwwwWWwwwwwwww',
        'wwwwhhswwwwwwWww',
        'wwwwwwwwwwwdwwww',
        'wWwwwwwwWwwwwwww',
        'wwwwdwwwwwwwWWww',
        'wwwwwwwwwWwwwwww',
        'wwWWwwwwwwwwdwww',
        'wwwwwwwwhhwwwwww',
        'wwwwdwwwwwwwwWww',
      ],
      [
        'wwwwwwWwwwwwwwww',
        'wwwwhhWwwwwdwwww',
        'wwwwwwwwwwwWWwww',
        'wwwwdwwwwwswwwww',
        'wwwWWwwwwwwhhwww',
        'wwwwwwwwwWwwwwww',
        'wwwwwwwwdwwwwwww',
        'wwdwwwwwWWwwwwww',
        'wwwwwwhhswwwwWww',
        'wwwwwwwwwwdwwwww',
        'wwwWwwwwwwWwwwww',
        'wwwwdwwwwwwWWwww',
        'wwwwwwwwwwwWwwww',
        'wwwwWWwwwwwwdwww',
        'wwwwwwwwwwhhwwww',
        'wwwwdwwwwwwWwwww',
      ],
    ],
    waterPal,
  );

  // Wooden bridge plank (16x16)
  const bridgePal: Palette = {
    d: '#4f331c',
    w: '#855830',
    l: '#a47040',
    n: '#382515',
  };

  createPixelTexture(
    scene,
    'tile-bridge',
    [
      'dddddddddddddddd',
      'llllllllllllllll',
      'wwwwwwwwwwwwwwww',
      'wnwwwwwwwwwwwwnw',
      'dddddddddddddddd',
      'llllllllllllllll',
      'wwwwwwwwwwwwwwww',
      'wnwwwwwwwwwwwwnw',
      'dddddddddddddddd',
      'llllllllllllllll',
      'wwwwwwwwwwwwwwww',
      'wnwwwwwwwwwwwwnw',
      'dddddddddddddddd',
      'llllllllllllllll',
      'wwwwwwwwwwwwwwww',
      'dddddddddddddddd',
    ],
    bridgePal,
  );

  // Ancient mossy stone wall / block (16x16)
  const wallPal: Palette = {
    o: '#23282d',
    d: '#454c54',
    s: '#626b75',
    l: '#8a95a0',
    m: '#3f7c3c',
    M: '#5fa652',
  };

  createPixelTexture(
    scene,
    'tile-wall',
    [
      'oooooooooooooooo',
      'ollllllMMllllllo',
      'olsssssMMssssslo',
      'olssmmssssssddlo',
      'olssMMssddddsslo',
      'odddddddssssdddo',
      'olllldllllllldlo',
      'olsssdsssssssdlo',
      'olsssdsMMssssdlo',
      'olsssdsmmssssdlo',
      'oddddddddddddddo',
      'odssssssssssssdo',
      'odssddddssssdddo',
      'oddddddddddddddo',
      'odddooodddoooddo',
      'oooooooooooooooo',
    ],
    wallPal,
  );

  // Lush Prehistoria Jungle Tree (24x28)
  const treePal: Palette = {
    o: '#162618',
    d: '#1f4925',
    g: '#2e6e32',
    l: '#4ca046',
    h: '#7cc95c',
    t: '#6b4324',
    T: '#8a5832',
    k: '#4a2d17',
    s: 'rgba(0,0,0,0.28)',
  };

  createPixelTexture(
    scene,
    'prop-tree',
    [
      '.......oooooooooo.......',
      '.....oolllllllllloo.....',
      '....olllhhllllhhlllo....',
      '...ollhhhhlllhhhhlllo...',
      '..olllhlllllllhllllllo..',
      '.oollggllllllllllgglloo.',
      '.olggggglllllllgggggglo.',
      'oolggdgggggllgggggdggloo',
      'olggdddggggggggggdddgglo',
      'olgggggggggggggggggggglo',
      'olgglgggdggggggdggglgglo',
      'olggllgdddggggdddgllgglo',
      'oolggggdddggggdddggggloo',
      '.olggdggggggggggggdgglo.',
      '.oolgdddggggggggdddgloo.',
      '..oodddddggggggdddddoo..',
      '...oooddddddddddddooo...',
      '.....ooooddddddoooo.....',
      '........ookTTkoo........',
      '........okTTTTko........',
      '........okTtTTko........',
      '........okTTtTko........',
      '........okTTTTko........',
      '.......ookTTTTkoo.......',
      '.....ssokTTTTTTkoss.....',
      '....ssssokkkkkkkosss....',
      '.....ssssssssssssss.....',
      '.......ssssssssss.......',
    ],
    treePal,
  );

  // Wooden signpost (16x18)
  const signPal: Palette = {
    o: '#22170e',
    w: '#966538',
    l: '#b8834d',
    d: '#6e4724',
    t: '#e6d6a8',
    s: 'rgba(0,0,0,0.28)',
  };

  createPixelTexture(
    scene,
    'prop-sign',
    [
      '................',
      '..oooooooooooo..',
      '.ollllllllllllo.',
      '.olwttttttttwlo.',
      '.olwwwwwwwwwwlo.',
      '.olwttttttwwwlo.',
      '.olwwwwwwwwwwlo.',
      '.oddddddddddddo.',
      '..oooooooooooo..',
      '......oTT.......'.replaceAll('T', 'w'),
      '......oool......'.replace('l', 'o'),
      '......owwo......',
      '......owwo......',
      '......oddo......',
      '.....sodddos....',
      '....sssooosss...',
      '.....sssssss....',
      '................',
    ],
    signPal,
  );

  // Tall decorative fern bush (16x16)
  const fernPal: Palette = {
    o: '#162d18',
    d: '#24582a',
    g: '#3a843d',
    l: '#63b856',
    s: 'rgba(0,0,0,0.22)',
  };

  createPixelTexture(
    scene,
    'prop-fern',
    [
      '................',
      '......oooo......',
      '....oolllloo....',
      '...ollggggllo...',
      '..olggdllggglo..',
      '.oolgddggddgloo.',
      '.olggdggggdgglo.',
      'oolgggdllggggloo',
      'olgggddggddggglo',
      'olggdggggggdgglo',
      '.oolgddddddgloo.',
      '..oodddddddddo..',
      '...soooooooos...',
      '..ssssssssssss..',
      '....ssssssss....',
      '................',
    ],
    fernPal,
  );
}

function generateHeroSprites(scene: Phaser.Scene): void {
  // Retro SNES boy inspired by Secret of Evermore (16x20)
  // 3 frames per direction -> 4-beat walk cycle [idle, stepL, idle, stepR]:
  //  0-2: down (idle, stepL, stepR)
  //  3-5: up   (idle, stepL, stepR)
  //  6-8: left (idle, stepL, stepR)
  //  9-11: right (idle, stepL, stepR)
  const p: Palette = {
    o: '#191418', // dark outline
    h: '#6c3e24', // brown hair
    H: '#8f5735', // hair highlight
    s: '#f2c399', // skin
    S: '#d69c72', // skin shadow
    e: '#1c2430', // eyes
    t: '#2e8c78', // teal/emerald tunic
    T: '#45b298', // tunic highlight
    d: '#1f6154', // tunic shadow
    b: '#6e4729', // belt / boots
    B: '#4e311c', // boot shadow
    p: '#3b4e6e', // pants
    w: '#f4ecd8', // scarf / collar
    k: 'rgba(0,0,0,0.28)',
  };

  // --- DOWN ---
  const downIdle = [
    '....oooooooo....',
    '...oHHhhhhHHo...',
    '..oHHhhhhhhHHo..',
    '..ohhhsssshhho..',
    '..ohhseSSeshho..',
    '..oohsssssshoo..',
    '...ooSssssSoo...',
    '....oowwwwoo....',
    '...ooTTTTTToo...',
    '..oTTttttttTTo..',
    '..oTTttttttTTo..',
    '..osotbbbbtoso..',
    '..oootddddtooo..',
    '....ooppppoo....',
    '....ooppppoo....',
    '....oobooBoo....',
    '....oobo.oBo....',
    '....ooo..ooo....',
    '....kkkkkkkk....',
    '................',
  ];

  const downStepL = [
    '................',
    '....oooooooo....',
    '...oHHhhhhHHo...',
    '..oHHhhhhhhHHo..',
    '..ohhhsssshhho..',
    '..ohhseSSeshho..',
    '..oohsssssshoo..',
    '...ooSssssSoo...',
    '....oowwwwoo....',
    '...ooTTTTTToo...',
    '..oTTttttttTTo..',
    '..osotbbbbttTo..',
    '..oootddddtoso..',
    '....ooppppooo...',
    '....oopoopoo....',
    '....oobooBoo....',
    '....oobo.ooo....',
    '....ooo.........',
    '....kkkkkkkk....',
    '................',
  ];

  const downStepR = [
    '................',
    '....oooooooo....',
    '...oHHhhhhHHo...',
    '..oHHhhhhhhHHo..',
    '..ohhhsssshhho..',
    '..ohhseSSeshho..',
    '..oohsssssshoo..',
    '...ooSssssSoo...',
    '....oowwwwoo....',
    '...ooTTTTTToo...',
    '..oTTttttttTTo..',
    '..oTttbbbbtoso..',
    '..osotddddtooo..',
    '...oooppppoo....',
    '....oopoopoo....',
    '....ooBooBoo....',
    '....ooo..oBo....',
    '.........ooo....',
    '....kkkkkkkk....',
    '................',
  ];

  // --- UP ---
  const upIdle = [
    '....oooooooo....',
    '...oHHhhhhHHo...',
    '..oHHhhhhhhHHo..',
    '..ohhhhhhhhhho..',
    '..ohhhHHHHhhho..',
    '..oohhhhhhhhoo..',
    '...oohhhhhhoo...',
    '....oowwwwoo....',
    '...ooTTTTTToo...',
    '..oTTttttttTTo..',
    '..oTTttttttTTo..',
    '..osotbbbbtoso..',
    '..oootddddtooo..',
    '....ooppppoo....',
    '....ooppppoo....',
    '....oobooBoo....',
    '....oobo.oBo....',
    '....ooo..ooo....',
    '....kkkkkkkk....',
    '................',
  ];

  const upStepL = [
    '................',
    '....oooooooo....',
    '...oHHhhhhHHo...',
    '..oHHhhhhhhHHo..',
    '..ohhhhhhhhhho..',
    '..ohhhHHHHhhho..',
    '..oohhhhhhhhoo..',
    '...oohhhhhhoo...',
    '....oowwwwoo....',
    '...ooTTTTTToo...',
    '..oTTttttttTTo..',
    '..osotbbbbttTo..',
    '..oootddddtoso..',
    '....ooppppooo...',
    '....oopoopoo....',
    '....oobooBoo....',
    '....oobo.ooo....',
    '....ooo.........',
    '....kkkkkkkk....',
    '................',
  ];

  const upStepR = [
    '................',
    '....oooooooo....',
    '...oHHhhhhHHo...',
    '..oHHhhhhhhHHo..',
    '..ohhhhhhhhhho..',
    '..ohhhHHHHhhho..',
    '..oohhhhhhhhoo..',
    '...oohhhhhhoo...',
    '....oowwwwoo....',
    '...ooTTTTTToo...',
    '..oTTttttttTTo..',
    '..oTttbbbbtoso..',
    '..osotddddtooo..',
    '...oooppppoo....',
    '....oopoopoo....',
    '....ooBooBoo....',
    '....ooo..oBo....',
    '.........ooo....',
    '....kkkkkkkk....',
    '................',
  ];

  // --- LEFT (Side Profile: legs neatly together on idle!) ---
  const leftIdle = [
    '....oooooooo....',
    '...oHHhhhhhho...',
    '..oHHhhhhhhhho..',
    '..ossshhhhhhho..',
    '..osesshhhhhho..',
    '..osssshhhhhoo..',
    '...oSssshhhoo...',
    '....oowwwwoo....',
    '....ooTTTTToo...',
    '....oTTtttTTo...',
    '....oTTtttTTo...',
    '....otbsbbto....',
    '....otdoodto....',
    '.....oopppo.....',
    '.....oopppo.....',
    '.....oobbbo.....',
    '....oobbbbo.....',
    '....ooooooo.....',
    '....kkkkkkkk....',
    '................',
  ];

  const leftStepL = [
    '................',
    '....oooooooo....',
    '...oHHhhhhhho...',
    '..oHHhhhhhhhho..',
    '..ossshhhhhhho..',
    '..osesshhhhhho..',
    '..osssshhhhhoo..',
    '...oSssshhhoo...',
    '....oowwwwoo....',
    '....ooTTTTToo...',
    '...oTTttttTTo...',
    '...osotbbbTTo...',
    '....ootddddto...',
    '....oopppppo....',
    '...oopo..opoo...',
    '...oobo..oBoo...',
    '...ooo....ooo...',
    '................',
    '....kkkkkkkk....',
    '................',
  ];

  const leftStepR = [
    '................',
    '....oooooooo....',
    '...oHHhhhhhho...',
    '..oHHhhhhhhhho..',
    '..ossshhhhhhho..',
    '..osesshhhhhho..',
    '..osssshhhhhoo..',
    '...oSssshhhoo...',
    '....oowwwwoo....',
    '....ooTTTTToo...',
    '....oTTtttTTo...',
    '....oTttbboso...',
    '....otddddooo...',
    '....oopppppo....',
    '....oop..opoo...',
    '...ooBo..oobo...',
    '...ooo....ooo...',
    '................',
    '....kkkkkkkk....',
    '................',
  ];

  const mirror = (grid: string[]): string[] =>
    grid.map((row) => row.split('').reverse().join(''));

  const rightIdle = mirror(leftIdle);
  const rightStepL = mirror(leftStepL);
  const rightStepR = mirror(leftStepR);

  createSpriteSheetFromFrames(
    scene,
    'hero',
    [
      downIdle,
      downStepL,
      downStepR,
      upIdle,
      upStepL,
      upStepR,
      leftIdle,
      leftStepL,
      leftStepR,
      rightIdle,
      rightStepL,
      rightStepR,
    ],
    p,
  );
}

function generateDogSprites(scene: Phaser.Scene): void {
  // Goudvis the loyal tuxedo cat companion (16x16)
  // Sleek black coat with crisp white tuxedo chest, muzzle, socks & tail tip
  // 3 frames per direction -> 4-beat trot cycle [idle, stepL, idle, stepR]:
  //  0-2: down, 3-5: up, 6-8: left, 9-11: right, 12-13: sniff/paw
  const p: Palette = {
    o: '#0c0d12', // crisp black outline
    f: '#222633', // sleek tuxedo black coat
    F: '#394054', // subtle blue-black sheen so Goudvis pops on dark cavern floors
    d: '#161922', // deep black shading
    w: '#f5f7fb', // crisp tuxedo white bib, muzzle, socks & tail tip
    p: '#f29eb4', // pink nose & inner ears
    e: '#62eb74', // bright emerald cat eyes
    c: '#d93848', // dapper red collar / bowtie
    k: 'rgba(0,0,0,0.28)',
  };

  // --- DOWN ---
  const downIdle = [
    '................',
    '...oo......oo...',
    '..oFpo....opFo..',
    '..oFFooooooFFo..',
    '..oFdfFFFFfdFo..',
    '..oFFeFwwFeFFo..',
    '..oFwwFpFwwFo...',
    '...oooccccooo...',
    '...ooFwwwwFoo...',
    '...oFFwwwwFFo...',
    '...oFfwwwwfFo...',
    '....oFFwwFFo....',
    '....owooowo.....',
    '....ooo.ooo.....',
    '....kkkkkkkk....',
    '................',
  ];

  const downStepL = [
    '................',
    '................',
    '...oo......oo...',
    '..oFpo....opFo..',
    '..oFFooooooFFo..',
    '..oFdfFFFFfdFo..',
    '..oFFeFwwFeFFo..',
    '..oFwwFpFwwFo...',
    '...oooccccooo...',
    '...ooFwwwwFoo...',
    '...oFFwwwwFFo...',
    '....oFFwwFFo....',
    '....owo.owoo....',
    '....ooo..ooo....',
    '....kkkkkkkk....',
    '................',
  ];

  const downStepR = [
    '................',
    '................',
    '...oo......oo...',
    '..oFpo....opFo..',
    '..oFFooooooFFo..',
    '..oFdfFFFFfdFo..',
    '..oFFeFwwFeFFo..',
    '..oFwwFpFwwFo...',
    '...oooccccooo...',
    '...ooFwwwwFoo...',
    '...oFFwwwwFFo...',
    '....oFFwwFFo....',
    '...oowo..owo....',
    '...ooo...ooo....',
    '....kkkkkkkk....',
    '................',
  ];

  // --- UP ---
  const upIdle = [
    '................',
    '...oo......oo...',
    '..oFFo....oFFo..',
    '..oFFooooooFFo..',
    '..oFdfFffFfdFo..',
    '..oFFFFffFFFFo..',
    '...oooccccooo...',
    '...ooFFddFFoo...',
    '...oFFffffFFo...',
    '...oFfdFFdfFo...',
    '....oFFooFFo....',
    '....ofoFFofo....',
    '....owoFFowo....',
    '....oooowooo....',
    '....kkkkkkkk....',
    '................',
  ];

  const upStepL = [
    '................',
    '................',
    '...oo......oo...',
    '..oFFo....oFFo..',
    '..oFFooooooFFo..',
    '..oFdfFffFfdFo..',
    '..oFFFFffFFFFo..',
    '...oooccccooo...',
    '...ooFFddFFoo...',
    '...oFFffffFFo...',
    '....oFFooFFo....',
    '...ofoFfoofo....',
    '...owowooowo....',
    '...oooo..ooo....',
    '....kkkkkkkk....',
    '................',
  ];

  const upStepR = [
    '................',
    '................',
    '...oo......oo...',
    '..oFFo....oFFo..',
    '..oFFooooooFFo..',
    '..oFdfFffFfdFo..',
    '..oFFFFffFFFFo..',
    '...oooccccooo...',
    '...ooFFddFFoo...',
    '...oFFffffFFo...',
    '....oFFooFFo....',
    '....ofoofFfo....',
    '....owoowowo....',
    '....ooo..oooo...',
    '....kkkkkkkk....',
    '................',
  ];

  // --- LEFT (Neatly standing on idle; natural cat trot on stepL/stepR!) ---
  const leftIdle = [
    '................',
    '............oo..',
    '...oo..oo..owwo.',
    '..oFpoFFo..oFfo.',
    '..oFFFFFo...oFo.',
    '.opwFeFFo...oFo.',
    '.owwwFFFo..oFFo.',
    '..ooocooooofFFo.',
    '....oFFfFFfFFo..',
    '....oFFffffFFo..',
    '....oFwwwwwwFo..',
    '....ofo...ofo...',
    '....owo...owo...',
    '....ooo...ooo...',
    '...kkkkkkkkkk...',
    '................',
  ];

  const leftStepL = [
    '................',
    '...........oo...',
    '...oo..oo.owwo..',
    '..oFpoFFo.oFfo..',
    '..oFFFFFo..oFo..',
    '.opwFeFFo..oFo..',
    '.owwwFFFo.oFFo..',
    '..ooocooooofFFo.',
    '....oFFfFFfFFo..',
    '....oFFffffFFo..',
    '....oFwwwwwwFo..',
    '...ofo.....ofo..',
    '..owo.......owo.',
    '..ooo.......ooo.',
    '...kkkkkkkkkk...',
    '................',
  ];

  const leftStepR = [
    '................',
    '................',
    '............oo..',
    '...oo..oo..owwo.',
    '..oFpoFFo..oFfo.',
    '..oFFFFFo...oFo.',
    '.opwFeFFo..oFFo.',
    '.owwwFFFooofFFo.',
    '..ooocooooFFfFo.',
    '....oFFffffFFo..',
    '....oFwwwwwwFo..',
    '.....ofo.ofo....',
    '.....owo.owo....',
    '.....ooo.ooo....',
    '...kkkkkkkkkk...',
    '................',
  ];

  const mirror = (grid: string[]): string[] =>
    grid.map((row) => row.split('').reverse().join(''));

  const rightIdle = mirror(leftIdle);
  const rightStepL = mirror(leftStepL);
  const rightStepR = mirror(leftStepR);

  // Cute tuxedo cat sniffing & pawing the ground (upright white-tipped tail!)
  const sniff0 = [
    '............oo..',
    '...........owwo.',
    '...........oFfo.',
    '............oFo.',
    '.......ooooFFo..',
    '......oFFdFFFo..',
    '...ooocFffffFo..',
    '..oFpoFFwwwwfo..',
    '.oFFFeFFfFFFfo..',
    '.opwwwFo..ofo...',
    '..oooo....owo...',
    '..........ooo...',
    '....kkkkkkkk....',
    '................',
    '................',
    '................',
  ];

  const sniff1 = [
    '...........oo...',
    '..........owwo..',
    '..........oFfo..',
    '...........oFo..',
    '.......ooooFFo..',
    '......oFFdFFFo..',
    '...ooocFffffFo..',
    '..oFpoFFwwwwfo..',
    '.oFFFeFFfFFFfo..',
    '.opwwwFo.ofo....',
    '..oooo...owo....',
    '.........ooo....',
    '....kkkkkkkk....',
    '................',
    '................',
    '................',
  ];

  createSpriteSheetFromFrames(
    scene,
    'dog',
    [
      downIdle,
      downStepL,
      downStepR,
      upIdle,
      upStepL,
      upStepR,
      leftIdle,
      leftStepL,
      leftStepR,
      rightIdle,
      rightStepL,
      rightStepR,
      sniff0,
      sniff1,
    ],
    p,
  );
}

function generateEnemySprites(scene: Phaser.Scene): void {
  // Jungle Slime (16x16, 2 bounce frames)
  const slimePal: Palette = {
    o: '#1a1929',
    d: '#4d2b7a',
    m: '#7d44b8',
    l: '#b172eb',
    h: '#ebd4ff',
    e: '#ffffff',
    p: '#1b1426',
    k: 'rgba(0,0,0,0.28)',
  };

  const slime0 = [
    '................',
    '................',
    '.....oooooo.....',
    '...oolllllloo...',
    '..olhhlmlllllo..',
    '..olhmmmmmmmmo..',
    '.olmmmmmmmmmmmo.',
    '.ommmepmmepmmmo.',
    '.ommmppmmppmmmo.',
    '.ommmmmmmmmmmmo.',
    '.odmmmmmmmmmmdo.',
    '..oddddddddddo..',
    '...oooooooooo...',
    '...kkkkkkkkkk...',
    '................',
    '................',
  ];

  const slime1 = [
    '................',
    '................',
    '................',
    '....oooooooo....',
    '..oolllllllloo..',
    '.olhhlmmmmllllo.',
    '.olhmmmmmmmmmmo.',
    'olmmmmmmmmmmmmmo',
    'ommmmepmmepmmmmo',
    'ommmmppmmppmmmmo',
    'odmmmmmmmmmmmmdo',
    '.oddddddddddddo.',
    '..oooooooooooo..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
  ];

  createSpriteSheetFromFrames(scene, 'enemy-slime', [slime0, slime1], slimePal);

  // Prehistoria Ember Beetle (16x16, 2 frames)
  const bugPal: Palette = {
    o: '#1d1212',
    d: '#8a2323',
    r: '#c93c32',
    l: '#f06d4f',
    h: '#ffbd80',
    y: '#ffe36e',
    k: 'rgba(0,0,0,0.28)',
  };

  const bug0 = [
    '................',
    '....oo....oo....',
    '.....oo..oo.....',
    '....oooooooo....',
    '...orllllllro...',
    '..ooollhhllooo..',
    '.o.orrllllrro.o.',
    '..oorrryyrrroo..',
    '.o.orrrrrrrro.o.',
    '..o.odrrrrdo.o..',
    '.....oddddo.....',
    '....o.oooo.o....',
    '....kkkkkkkk....',
    '................',
    '................',
    '................',
  ];

  const bug1 = [
    '................',
    '...oo......oo...',
    '....oo....oo....',
    '....oooooooo....',
    '...orllllllro...',
    '.o.oollhhlloo.o.',
    '..oorrllllrroo..',
    '.o.orrryyrrro.o.',
    '..oorrrrrrrroo..',
    '....odrrrrdo....',
    '...o.oddddo.o...',
    '......oooo......',
    '....kkkkkkkk....',
    '................',
    '................',
    '................',
  ];

  createSpriteSheetFromFrames(scene, 'enemy-beetle', [bug0, bug1], bugPal);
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

import Phaser from 'phaser';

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

function drawPixelEllipse(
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

export function generateBossAndWeaponTextures(scene: Phaser.Scene): void {
  generateCavernTiles(scene);
  generatePortalTexture(scene);
  generateWeaponAndChargeFX(scene);
  generateSpiderlingAndVenom(scene);
  generateGiantSpiderBoss(scene);

  // Enforce razor-sharp nearest-neighbor filtering on all boss & cavern textures
  const keys = [
    'tile-cavern-floor',
    'tile-cavern-wall',
    'prop-portal',
    'weapon-club',
    'fx-shockwave',
    'fx-telegraph',
    'fx-venom',
    'enemy-spiderling',
    'boss-shell',
    'boss-heart',
    'boss-rib-left',
    'boss-rib-right',
    'boss-claw-left',
    'boss-claw-right',
  ];
  for (const key of keys) {
    scene.textures.get(key)?.setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
}

function generateCavernTiles(scene: Phaser.Scene): void {
  // Dark ancient volcanic cavern floor (16x16)
  const floorTex = scene.textures.createCanvas('tile-cavern-floor', 16, 16);
  if (floorTex) {
    const ctx = floorTex.getContext();
    px(ctx, 0, 0, 16, 16, '#231c29');
    px(ctx, 1, 1, 14, 14, '#2c2334');
    // Subtle cracks & pebbles
    px(ctx, 3, 4, 3, 1, '#1d1724');
    px(ctx, 10, 11, 4, 1, '#1d1724');
    px(ctx, 12, 3, 2, 2, '#3a2f44');
    px(ctx, 4, 12, 2, 1, '#3a2f44');
    px(ctx, 7, 7, 1, 1, '#473954');
    floorTex.refresh();
  }

  // Spooky bone-and-obsidian cavern wall (16x16)
  const wallTex = scene.textures.createCanvas('tile-cavern-wall', 16, 16);
  if (wallTex) {
    const ctx = wallTex.getContext();
    px(ctx, 0, 0, 16, 16, '#140f19');
    px(ctx, 1, 1, 14, 13, '#3c2e47');
    px(ctx, 2, 2, 12, 4, '#544263');
    px(ctx, 1, 7, 14, 1, '#1c1524');
    px(ctx, 7, 1, 1, 6, '#1c1524');
    px(ctx, 4, 8, 1, 6, '#1c1524');
    px(ctx, 11, 8, 1, 6, '#1c1524');
    // Cobweb corner highlight
    px(ctx, 2, 2, 3, 1, '#9f94ab');
    px(ctx, 2, 3, 2, 1, '#7c7187');
    wallTex.refresh();
  }
}

function generatePortalTexture(scene: Phaser.Scene): void {
  const canvas = document.createElement('canvas');
  canvas.width = 48; // 2 frames of 24x24
  canvas.height = 24;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  for (let frame = 0; frame < 2; frame++) {
    const ox = frame * 24;
    drawPixelEllipse(ctx, ox + 12, 12, 11, 11, '#261447');
    drawPixelEllipse(ctx, ox + 12, 12, 9, 9, '#5e2ca5');
    drawPixelEllipse(ctx, ox + 12, 12, 6, 6, '#9c5cff');
    drawPixelEllipse(ctx, ox + 12, 12, 3, 3, '#e7d6ff');

    // Swirling rune dots
    const dots =
      frame === 0
        ? [
            [12, 3],
            [20, 12],
            [12, 20],
            [4, 12],
          ]
        : [
            [6, 5],
            [18, 5],
            [18, 18],
            [6, 18],
          ];
    for (const [dx, dy] of dots) {
      px(ctx, ox + dx, dy, 2, 2, '#fff5a8');
    }
  }

  scene.textures.addSpriteSheet('prop-portal', canvas as unknown as HTMLImageElement, {
    frameWidth: 24,
    frameHeight: 24,
  });
}

function generateWeaponAndChargeFX(scene: Phaser.Scene): void {
  // Bone Crusher club icon (16x16)
  const clubTex = scene.textures.createCanvas('weapon-club', 16, 16);
  if (clubTex) {
    const ctx = clubTex.getContext();
    // Diagonal bone club
    px(ctx, 2, 12, 3, 3, '#3b2414');
    px(ctx, 3, 11, 2, 2, '#7d502d');
    px(ctx, 5, 9, 3, 3, '#d9cdb2');
    px(ctx, 7, 7, 4, 4, '#efe6cf');
    px(ctx, 9, 4, 5, 5, '#fffaf0');
    px(ctx, 11, 2, 3, 3, '#efe6cf');
    px(ctx, 8, 3, 3, 3, '#d9cdb2');
    // Outline accents
    px(ctx, 9, 8, 2, 2, '#b8a88a');
    clubTex.refresh();
  }

  // Circular shockwave ring for Lv2 / Lv3 charged weapon attacks (48x48)
  const waveTex = scene.textures.createCanvas('fx-shockwave', 48, 48);
  if (waveTex) {
    const ctx = waveTex.getContext();
    const cx = 24;
    const cy = 24;
    for (let y = 0; y < 48; y++) {
      for (let x = 0; x < 48; x++) {
        const d = Math.hypot(x - cx, y - cy);
        if (d >= 18 && d <= 22.5) {
          ctx.fillStyle = d >= 20 ? '#fff6cc' : '#ffbe3d';
          ctx.fillRect(x, y, 1, 1);
        } else if (d >= 15 && d < 18 && (x + y) % 2 === 0) {
          ctx.fillStyle = '#ff7b29';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    waveTex.refresh();
  }

  // Ground telegraph warning ring for boss claw slam (36x24)
  const warnTex = scene.textures.createCanvas('fx-telegraph', 36, 24);
  if (warnTex) {
    const ctx = warnTex.getContext();
    for (let y = 0; y < 24; y++) {
      for (let x = 0; x < 36; x++) {
        const nx = (x - 18) / 16;
        const ny = (y - 12) / 10;
        const r = nx * nx + ny * ny;
        if (r <= 1 && r >= 0.72) {
          ctx.fillStyle = '#ff4b4b';
          ctx.fillRect(x, y, 1, 1);
        } else if (r < 0.72 && (x + y) % 3 === 0) {
          ctx.fillStyle = 'rgba(255, 75, 75, 0.45)';
          ctx.fillRect(x, y, 1, 1);
        }
      }
    }
    warnTex.refresh();
  }
}

function generateSpiderlingAndVenom(scene: Phaser.Scene): void {
  // Venom acid orb (10x10)
  const venomTex = scene.textures.createCanvas('fx-venom', 10, 10);
  if (venomTex) {
    const ctx = venomTex.getContext();
    drawPixelEllipse(ctx, 5, 5, 4, 4, '#2a6b24');
    drawPixelEllipse(ctx, 5, 5, 3, 3, '#72e349');
    px(ctx, 3, 3, 2, 2, '#e8ffd4');
    venomTex.refresh();
  }

  // Scuttling mini spiderling (14x12, 2 frames)
  const canvas = document.createElement('canvas');
  canvas.width = 28;
  canvas.height = 12;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  for (let f = 0; f < 2; f++) {
    const ox = f * 14;
    // Legs
    const legLift = f === 0 ? 0 : 1;
    px(ctx, ox + 1, 3 + legLift, 3, 1, '#1a121f');
    px(ctx, ox + 10, 3 + (1 - legLift), 3, 1, '#1a121f');
    px(ctx, ox + 0, 6 + (1 - legLift), 4, 1, '#1a121f');
    px(ctx, ox + 10, 6 + legLift, 4, 1, '#1a121f');
    px(ctx, ox + 1, 9 + legLift, 3, 1, '#1a121f');
    px(ctx, ox + 10, 9 + (1 - legLift), 3, 1, '#1a121f');
    // Body
    drawPixelEllipse(ctx, ox + 7, 6, 4, 3, '#382247');
    drawPixelEllipse(ctx, ox + 7, 5, 3, 2, '#5c3873');
    // Glowing red eyes
    px(ctx, ox + 5, 7, 1, 1, '#ff3b3b');
    px(ctx, ox + 8, 7, 1, 1, '#ff3b3b');
  }

  scene.textures.addSpriteSheet(
    'enemy-spiderling',
    canvas as unknown as HTMLImageElement,
    {
      frameWidth: 14,
      frameHeight: 12,
    },
  );
}

/**
 * Giant SNES-style Top-of-Screen Ribcage Spider Boss ("Pantser-Spin Thraxx")
 * Multi-layered crisp pixel art:
 * - boss-shell (224x92): massive upper carapace, legs gripping the cavern top, head, glowing eyes & hollow chest cavity
 * - boss-rib-left / boss-rib-right (34x40): bone ribcage halves that open and close over the heart
 * - boss-heart (26x26): pulsing glowing crimson heart exposed when the ribcage opens
 * - boss-claw-left / boss-claw-right (34x48): articulated giant spider claws that slam onto the arena
 */
function generateGiantSpiderBoss(scene: Phaser.Scene): void {
  // 1. Main giant spider shell & upper body (224 x 92)
  const shellTex = scene.textures.createCanvas('boss-shell', 224, 92);
  if (shellTex) {
    const ctx = shellTex.getContext();

    // Giant arching upper spider legs spanning almost the entire top width
    const drawLeg = (side: -1 | 1): void => {
      const cx = 112;
      // Outer leg arch
      for (let i = 0; i < 42; i++) {
        const x = cx + side * (46 + i * 1.45);
        const y = 18 + Math.sin((i / 42) * Math.PI) * -14 + i * 0.9;
        px(ctx, x - 4, y - 4, 9, 9, '#170f1d');
        px(ctx, x - 3, y - 3, 7, 7, '#4c2c52');
        px(ctx, x - 2, y - 3, 4, 3, '#7c4c80');
      }
      // Mid leg arch
      for (let i = 0; i < 36; i++) {
        const x = cx + side * (38 + i * 1.35);
        const y = 42 + Math.sin((i / 36) * Math.PI) * -10 + i * 0.85;
        px(ctx, x - 4, y - 3, 8, 8, '#170f1d');
        px(ctx, x - 3, y - 2, 6, 6, '#3d2245');
        px(ctx, x - 2, y - 2, 3, 2, '#693d70');
      }
      // Spikes along legs
      px(ctx, cx + side * 78, 22, 3, 5, '#e8dfc8');
      px(ctx, cx + side * 95, 42, 3, 5, '#e8dfc8');
      px(ctx, cx + side * 76, 56, 3, 4, '#e8dfc8');
    };

    drawLeg(-1);
    drawLeg(1);

    // Massive armored abdomen / thorax backdrop
    drawPixelEllipse(ctx, 112, 36, 64, 34, '#180f1f');
    drawPixelEllipse(ctx, 112, 36, 60, 31, '#3d2040');
    drawPixelEllipse(ctx, 112, 31, 52, 24, '#592e5c');
    drawPixelEllipse(ctx, 112, 24, 38, 14, '#7a447d');

    // Armored carapace ridge plates
    for (let i = -2; i <= 2; i++) {
      px(ctx, 112 + i * 16 - 5, 10, 10, 5, '#9d689e');
      px(ctx, 112 + i * 16 - 4, 15, 8, 3, '#2d1630');
    }

    // Hollow dark chest cavity (where the heart beats behind the ribcage!)
    drawPixelEllipse(ctx, 112, 54, 32, 24, '#110714');
    drawPixelEllipse(ctx, 112, 54, 28, 20, '#1e0b1f');
    drawPixelEllipse(ctx, 112, 54, 22, 15, '#2b0d24');

    // Fierce spider head crest right above the ribcage
    drawPixelEllipse(ctx, 112, 24, 24, 13, '#170d1c');
    drawPixelEllipse(ctx, 112, 24, 21, 11, '#52254a');
    drawPixelEllipse(ctx, 112, 21, 16, 7, '#753966');

    // 6 Glowing menacing crimson/amber eyes
    const eyes = [
      [99, 22, 3, 3],
      [104, 20, 4, 4],
      [110, 22, 2, 2],
      [112, 22, 2, 2],
      [116, 20, 4, 4],
      [122, 22, 3, 3],
    ];
    for (const [ex, ey, ew, eh] of eyes) {
      px(ctx, ex, ey, ew, eh, '#ff2626');
      px(ctx, ex + 1, ey, 1, 1, '#fff29c');
    }

    // Jagged upper fangs flanking the top of the chest cavity
    px(ctx, 84, 34, 6, 12, '#170f1d');
    px(ctx, 85, 35, 4, 9, '#ebe2ca');
    px(ctx, 86, 44, 2, 4, '#fffaf0');

    px(ctx, 134, 34, 6, 12, '#170f1d');
    px(ctx, 135, 35, 4, 9, '#ebe2ca');
    px(ctx, 136, 44, 2, 4, '#fffaf0');

    // Lower armored pelvis / jaw below cavity
    drawPixelEllipse(ctx, 112, 78, 34, 10, '#170f1d');
    drawPixelEllipse(ctx, 112, 77, 30, 7, '#422245');
    px(ctx, 94, 75, 36, 3, '#6e3f73');

    shellTex.refresh();
  }

  // 2. Pulsing Glowing Heart (28 x 28) — exposed weakpoint!
  const heartTex = scene.textures.createCanvas('boss-heart', 28, 28);
  if (heartTex) {
    const ctx = heartTex.getContext();
    drawPixelEllipse(ctx, 10, 11, 7, 7, '#4a0918');
    drawPixelEllipse(ctx, 18, 11, 7, 7, '#4a0918');
    drawPixelEllipse(ctx, 14, 16, 9, 8, '#4a0918');

    drawPixelEllipse(ctx, 10, 11, 5, 5, '#d91c3f');
    drawPixelEllipse(ctx, 18, 11, 5, 5, '#d91c3f');
    drawPixelEllipse(ctx, 14, 16, 7, 7, '#d91c3f');

    drawPixelEllipse(ctx, 11, 12, 4, 4, '#ff5978');
    drawPixelEllipse(ctx, 17, 13, 4, 4, '#ff5978');
    px(ctx, 9, 9, 3, 2, '#ffd6df');
    px(ctx, 16, 10, 2, 2, '#ff9eb0');
    // Veins
    px(ctx, 13, 14, 2, 6, '#9e0f2c');
    heartTex.refresh();
  }

  // 3. Left & Right Bone Ribcage Halves (36 x 42 each)
  const buildRibHalf = (key: string, mirror: boolean): void => {
    const ribTex = scene.textures.createCanvas(key, 36, 42);
    if (!ribTex) return;
    const ctx = ribTex.getContext();

    const drawX = (x: number, w: number): number => (mirror ? 36 - x - w : x);

    // Outer armored hinge rim
    px(ctx, drawX(2, 8), 4, 8, 34, '#24162b');
    px(ctx, drawX(3, 6), 5, 6, 32, '#5c3c66');

    // 4 curved bone ribs extending inward toward the center seam
    const ribRows = [6, 14, 22, 30];
    ribRows.forEach((ry, idx) => {
      const len = idx === 1 || idx === 2 ? 28 : 24;
      px(ctx, drawX(6, len), ry, len, 6, '#1a121d');
      px(ctx, drawX(7, len - 2), ry + 1, len - 2, 4, '#d9ceb4');
      px(ctx, drawX(7, len - 4), ry + 1, len - 4, 2, '#fff7e0');
      // Sharp interlocking bone tooth at seam
      px(ctx, drawX(6 + len - 3, 4), ry + 2, 4, 3, '#b8ab8e');
    });

    ribTex.refresh();
  };

  buildRibHalf('boss-rib-left', false);
  buildRibHalf('boss-rib-right', true);

  // 4. Giant Articulated Front Claws (34 x 48 each)
  const buildClaw = (key: string, mirror: boolean): void => {
    const clawTex = scene.textures.createCanvas(key, 34, 48);
    if (!clawTex) return;
    const ctx = clawTex.getContext();
    const dx = (x: number, w: number): number => (mirror ? 34 - x - w : x);

    // Upper arm segment
    px(ctx, dx(6, 12), 2, 12, 18, '#170f1d');
    px(ctx, dx(7, 10), 3, 10, 16, '#4d2b54');
    px(ctx, dx(8, 5), 4, 5, 14, '#7a4982');

    // Elbow joint spike
    px(ctx, dx(2, 7), 14, 7, 7, '#170f1d');
    px(ctx, dx(3, 5), 15, 5, 5, '#ebe2ca');

    // Lower armored pincer blade
    px(ctx, dx(8, 16), 18, 16, 16, '#170f1d');
    px(ctx, dx(9, 14), 19, 14, 14, '#633369');
    px(ctx, dx(10, 6), 20, 6, 12, '#915496');

    // Curved bone pincer tips
    px(ctx, dx(8, 7), 33, 7, 11, '#170f1d');
    px(ctx, dx(9, 5), 34, 5, 9, '#ebe2ca');
    px(ctx, dx(10, 3), 41, 3, 5, '#fffaf0');

    px(ctx, dx(19, 7), 33, 7, 11, '#170f1d');
    px(ctx, dx(20, 5), 34, 5, 9, '#ebe2ca');
    px(ctx, dx(20, 3), 41, 3, 5, '#fffaf0');

    clawTex.refresh();
  };

  buildClaw('boss-claw-left', false);
  buildClaw('boss-claw-right', true);
}

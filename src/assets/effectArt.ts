import Phaser from 'phaser';

function px(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, color: string): void {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
}

/** Rings on the ground: the charged attack's shockwave and the warning before a slam. */
export function generateEffectTextures(scene: Phaser.Scene): void {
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

  // Darkness around a house interior, and the glow at its doorway
  const dark = scene.textures.createCanvas('tile-dark', 16, 16);
  if (dark) {
    px(dark.getContext(), 0, 0, 16, 16, '#1a1410');
    dark.refresh();
  }
  const exit = scene.textures.createCanvas('fx-exit', 16, 6);
  if (exit) {
    px(exit.getContext(), 2, 0, 12, 6, 'rgba(255,217,122,0.35)');
    px(exit.getContext(), 6, 2, 4, 2, 'rgba(255,240,190,0.8)');
    exit.refresh();
  }

  for (const key of ['fx-shockwave', 'fx-telegraph', 'tile-dark', 'fx-exit']) {
    scene.textures.get(key).setFilter(Phaser.Textures.FilterMode.NEAREST);
  }
}

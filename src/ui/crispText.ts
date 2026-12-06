import Phaser from 'phaser';

/**
 * Browsers always anti-alias canvas fillText, even for a pixel font drawn on
 * its native grid, which leaves soft half-transparent edge pixels. This patch
 * post-processes every Phaser Text canvas after it is drawn: each pixel becomes
 * either fully transparent or exactly the fill / stroke colour, then the canvas
 * is re-uploaded. Result: hard, SNES-style pixel edges for all text.
 */
type RGB = [number, number, number];

function parseColor(value: unknown): RGB | null {
  if (typeof value !== 'string' || !value.startsWith('#')) return null;
  const c = Phaser.Display.Color.HexStringToColor(value);
  return [c.red, c.green, c.blue];
}

function crispenCanvas(canvas: HTMLCanvasElement, fill: RGB | null, stroke: RGB | null): void {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx || canvas.width === 0 || canvas.height === 0) return;
  const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const d = img.data;
  const palette = [fill, stroke].filter((c): c is RGB => c !== null);

  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    if (a < 110) {
      d[i + 3] = 0;
      continue;
    }
    d[i + 3] = 255;
    if (palette.length === 0) continue;
    // Snap to the nearest of the text's own colours (removes fill/stroke blends)
    let best = palette[0];
    let bestDist = Infinity;
    for (const p of palette) {
      const dist = (d[i] - p[0]) ** 2 + (d[i + 1] - p[1]) ** 2 + (d[i + 2] - p[2]) ** 2;
      if (dist < bestDist) {
        bestDist = dist;
        best = p;
      }
    }
    d[i] = best[0];
    d[i + 1] = best[1];
    d[i + 2] = best[2];
  }
  ctx.putImageData(img, 0, 0);
}

let installed = false;

export function installCrispText(): void {
  if (installed) return;
  installed = true;

  const proto = Phaser.GameObjects.Text.prototype as unknown as {
    updateText: (this: Phaser.GameObjects.Text) => Phaser.GameObjects.Text;
  };
  const original = proto.updateText;

  proto.updateText = function patchedUpdateText(this: Phaser.GameObjects.Text) {
    const result = original.call(this);
    const style = this.style as unknown as { color: unknown; stroke: unknown; strokeThickness: number };
    crispenCanvas(
      this.canvas,
      parseColor(style.color),
      style.strokeThickness > 0 ? parseColor(style.stroke) : null,
    );

    const self = this as unknown as {
      renderer?: { gl?: unknown; canvasToTexture: (c: HTMLCanvasElement, t: unknown, flipY: boolean) => unknown };
      frame: { source: { glTexture: unknown } };
    };
    if (self.renderer?.gl) {
      self.frame.source.glTexture = self.renderer.canvasToTexture(
        this.canvas,
        self.frame.source.glTexture,
        true,
      );
    }
    return result;
  };
}

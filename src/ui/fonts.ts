/**
 * BoldsPixels by YukiPixels (CC BY-SA 4.0) — https://yukipixels.itch.io/boldpixels
 *
 * Display model:
 *  - The canvas is 1280x800 (see display.ts). Menu & HUD are laid out in a
 *    640x400 logical space through a 2x camera zoom.
 *  - The font is drawn on a 16-unit pixel grid, so it is crisp whenever one
 *    font pixel lands on a whole number of canvas pixels. Every text is
 *    rasterised at TEXT_RESOLUTION (2x) so that, in the 2x UI space:
 *      8px  -> 1 canvas pixel per font pixel (tiny hint / world prompt)
 *      16px -> 2 canvas pixels per font pixel (UI, HUD, dialogue & buttons)
 *      24px -> 3 canvas pixels per font pixel (headings & banners)
 */
import type Phaser from 'phaser';

export const PIXEL_FONT = '"BoldsPixels", ui-monospace, monospace';
export const TEXT_RESOLUTION = 2;

export const FONT_SMALL = '8px';
export const FONT_UI = '16px';
export const FONT_HEADING = '24px';
export const FONT_TITLE = '24px';

/** Standard crisp pixel-font text style. */
export function pixelText(
  color: string,
  size: string = FONT_UI,
  extra: Phaser.Types.GameObjects.Text.TextStyle = {},
): Phaser.Types.GameObjects.Text.TextStyle {
  return { fontFamily: PIXEL_FONT, fontSize: size, color, resolution: TEXT_RESOLUTION, ...extra };
}

/** Resolves once the pixel font is ready, so Phaser never rasterises the fallback. */
export function loadPixelFont(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return Promise.resolve();
  return document.fonts
    .load('16px "BoldsPixels"')
    .then(() => undefined)
    .catch(() => undefined);
}

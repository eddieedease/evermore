import type Phaser from 'phaser';

/**
 * Internal canvas size. 2x the 640x400 logical UI space so the pixel font can
 * render 1 font pixel = 1 canvas pixel, and so the browser's (usually
 * fractional) scale-to-fit stays close to 1:1 on common screens.
 */
export const GAME_WIDTH = 1280;
export const GAME_HEIGHT = 800;

/** Logical layout space for menus and HUD. */
export const UI_WIDTH = 640;
export const UI_HEIGHT = 400;
export const UI_ZOOM = GAME_WIDTH / UI_WIDTH;

/** World camera zoom: shows the same 320x200 world area as before. */
export const WORLD_ZOOM = 4;

/** Point a UI scene's camera at the 640x400 logical layout space. */
export function useUiCamera(scene: Phaser.Scene): void {
  scene.cameras.main.setZoom(UI_ZOOM);
  scene.cameras.main.centerOn(UI_WIDTH / 2, UI_HEIGHT / 2);
  scene.cameras.main.setRoundPixels(true);
}

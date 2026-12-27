import Phaser from 'phaser';

/**
 * Trees, houses, props and furniture (tools/draw_scenery.py), enemies with
 * their projectiles (tools/draw_enemies.py), and Thraxx's lair (tools/draw_lair.py). The file
 * name is the texture key; "<key>.<n>.png" is a horizontal strip of n frames.
 */
const FILES = import.meta.glob<string>(['./scenery/*.png', './enemies/*.png', './lair/*.png'], { eager: true, query: '?url', import: 'default' });

const IMAGES = Object.entries(FILES).map(([path, url]) => {
  const [key, frames] = path.slice(path.lastIndexOf('/') + 1).split('.');
  return { key, url, frames: Number(frames) || 1 };
});

export function preloadScenery(scene: Phaser.Scene): void {
  for (const { key, url } of IMAGES) scene.load.image(key, url);
}

export function createSceneryAnimations(scene: Phaser.Scene): void {
  for (const { key, frames } of IMAGES) {
    const texture = scene.textures.get(key);
    texture.setFilter(Phaser.Textures.FilterMode.NEAREST);
    if (frames === 1) continue;
    const { width, height } = texture.getSourceImage();
    const w = width / frames;
    for (let i = 0; i < frames; i++) texture.add(i, 0, i * w, 0, w, height);
  }
  const loop = (key: string, texture: string, end: number, frameRate: number) =>
    scene.anims.create({ key, frames: scene.anims.generateFrameNumbers(texture, { start: 0, end }), frameRate, repeat: -1 });
  loop('water-shimmer', 'tile-water', 3, 4);
  loop('portal-swirl', 'prop-portal', 3, 8);
  loop('hearth-burn', 'prop-hearth', 2, 7);
}

#!/usr/bin/env python3
"""Draws Vorgrim the Sun Eater and his summit: python3 tools/draw_finale.py (needs Pillow).

Written to src/assets/finale/<texture key>.png, or <key>.<n>.png for n frames side
by side. The parts are put together in src/entities/Vorgrim.ts.
"""
import math
import random
from pathlib import Path
from PIL import Image
from pixelkit import ramp
from draw_lair import Art, C, BONE
from draw_scenery import noise, h2, mix, rgb
from draw_realms import ICE, SUN, SNOW

OUT = Path(__file__).resolve().parent.parent / 'src/assets/finale'
FUR = ramp('fur', '#3a3566', C)
DEEP = ramp('deep', '#272448', C)
FROST = ramp('frost', '#5a8fd0', C)
C.update({'e': '#8ff4ff', 'E': '#2b8fd8', 'g1': '#ffe27a', 'g2': '#ff9a2e', 'v1': '#1a1430', 'v2': '#0d0a1c'})
W, H = 352, 304
SW, SH = 448, 340  # the sky reaches 48 px past both sides and 36 px above


def save(key, *frames):
    w, h = frames[0].size
    im = Image.new('RGBA', (w * len(frames), h))
    for i, f in enumerate(frames):
        im.paste(f, (i * w, 0))
    im.save(OUT / (f'{key}.png' if len(frames) == 1 else f'{key}.{len(frames)}.png'), optimize=True)


def tufts(f, spots, t, length, phase, r=5):
    """Shaggy fur: overlapping locks hanging down, swaying a little."""
    for x, y, lean in sorted(spots, key=lambda s: s[1]):
        sway = math.sin(phase + x * .07 + y * .05) * 2
        f.limb([(x, y), (x + lean * .5 + sway * .4, y + length * .55), (x + lean + sway, y + length)], r, .5, t)


def crystal(f, bx, by, tx, ty, w, t=ICE):
    def one(p):
        n = max(1, math.hypot(tx - bx, ty - by))
        ux, uy = (tx - bx) / n, (ty - by) / n
        for y in range(p.h):
            for x in range(p.w):
                dx, dy = x + .5 - bx, y + .5 - by
                along, across = dx * ux + dy * uy, dx * -uy + dy * ux
                if 0 <= along <= n and abs(across) <= w * min(1, (n - along) / n * 2.6):
                    side = (dx * ux + dy * uy) * 0 + (across if uy < 0 else -across) / w
                    p.px[x, y] = t[4 if side < -.4 else 3 if side < .1 else 2 if side < .6 else 1]
    f.add(one)


# ---------------------------------------------------------------- Vorgrim

def body(step):
    """A mountain of shadow and frost, 288x150; the stolen sun sits at (144, 104)."""
    f = Art(288, 150)
    phase, cx, rnd = step * math.pi / 2, 144, random.Random(11)
    # cloak
    back = [(cx + rnd.uniform(-1, 1) * 112, 62 + rnd.uniform(0, 74), 0) for _ in range(120)]
    f.add(lambda p: (p.ellipse(cx, 112, 116, 62, DEEP), tufts(p, [(x, y, (x - cx) * .1) for x, y, _ in back], DEEP, 26, phase, 7)))
    # crystals along the shoulders
    for side in (-1, 1):
        for dx, dy, tx, ty, w in ((62, 56, 74, 14, 8), (82, 62, 104, 26, 7), (98, 74, 130, 52, 6), (46, 52, 48, 22, 6)):
            crystal(f, cx + side * dx, dy, cx + side * tx, ty, w)
    # shoulders and chest
    for side in (-1, 1):
        spots = [(cx + side * (66 + rnd.uniform(-34, 36)), 62 + rnd.uniform(-10, 24)) for _ in range(44)]
        f.add(lambda p: (p.ellipse(cx + side * 66, 78, 42, 30, FUR), tufts(p, [(x, y, side * 5) for x, y in spots], FUR, 20, phase + side, 6)))
    mane = [(cx + rnd.uniform(-1, 1) * 46, 48 + rnd.uniform(0, 34)) for _ in range(60)]
    f.add(lambda p: (p.ellipse(cx, 92, 48, 52, FUR), tufts(p, [(x, y, (x - cx) * .12) for x, y in mane], FUR, 22, phase + 2, 6)))
    for x, y in [(rnd.randint(20, 268), rnd.randint(60, 140)) for _ in range(150)]:  # rime on the fur
        if (x, y) in f.px and f.px[x, y] in FUR[2:]:
            f.dot(FROST[3], x, y, 2)
    # the hollow where he keeps the sun, behind ribs of ice
    f.add(lambda p: p.ellipse(cx, 104, 27, 27, ['v1'] * 5))
    f.ellipse(cx, 104, 23, 23, ['v2'] * 5)
    for side in (-1, 1):
        for k in range(4):
            y = 86 + k * 11
            f.add(lambda p: p.limb([(cx + side * 30, y - 5), (cx + side * 21, y + 1), (cx + side * (11 + (k % 3 == 0) * 3), y + 3)], 3.4, .8, ICE))
    return f.image()


def head(mood, furious):
    """132x112; the muzzle points at the floor. Moods: calm, roar, hurt, stunned."""
    f = Art(132, 112)
    cx, gape = 66, 9 if mood == 'roar' else 0
    # antlers of ice; the left one snaps in the last phase
    for side in (-1, 1):
        short = furious and side < 0
        beam = [(cx + side * 13, 46), (cx + side * 32, 36), (cx + side * 40, 24)] if short else [(cx + side * 13, 46), (cx + side * 38, 34), (cx + side * 48, 8)]
        tines = [((25, 40), (24, 16))] if short else [((25, 40), (24, 14)), ((40, 28), (62, 22)), ((44, 20), (34, 2)), ((33, 36), (54, 40))]
        f.add(lambda p: (p.limb(beam, 4.6, 2.6 if short else .8, ICE), [p.limb([(cx + side * a[0], a[1]), (cx + side * b[0], b[1])], 3, .5, ICE) for a, b in tines]))
        if not short:
            for x, y in ((40, 26), (46, 14), (28, 38)):
                f.dot(SNOW[4], cx + side * x, y, 2)
    # ears
    for side in (-1, 1):
        f.add(lambda p: p.limb([(cx + side * 15, 52), (cx + side * 30, 54), (cx + side * 37, 60)], 5, .6, FUR))
    # jaw
    f.add(lambda p: p.limb([(cx, 74 + gape), (cx, 90 + gape)], 9, 6, BONE))
    if gape:
        f.add(lambda p: p.ellipse(cx, 84, 8, 11, ['k', 'k', 'v1', 'v1', 'v1']))
        f.ellipse(cx, 84, 4, 6, ['E', 'E', 'e', 'e', 'w'])
    for side in (-1, 1):
        f.add(lambda p: p.spike((cx + side * 6, 86 + gape), (cx + side * 7, 77 + gape), 1.8))
    # skull
    f.add(lambda p: (p.ellipse(cx, 52, 21, 17, BONE), p.limb([(cx, 58), (cx, 80)], 15, 10, BONE)))
    for side in (-1, 1):
        f.add(lambda p: p.limb([(cx + side * 19, 48), (cx + side * 11, 44), (cx + side * 3, 50)], 3.4, 2, BONE))
        f.add(lambda p: p.spike((cx + side * 7, 84), (cx + side * 8, 97), 2.4))
        f.dot('k', cx + side * 4 - (side > 0), 80, 2, 4)
        f.line(BONE[1], (cx + side * 14, 64), (cx + side * 9, 74))
    f.line(BONE[1], (cx, 58), (cx, 76))
    f.line(BONE[0], (cx - 4, 38), (cx - 1, 45))
    # eyes: cold fire, or stolen fire
    a, b = ('g2', 'g1') if furious else ('E', 'e')
    for side in (-1, 1):
        x, y = cx + side * 11, 56
        f.ellipse(x, y, 6, 5.4, ['k'] * 5)
        if mood == 'stunned':
            for i in range(-3, 4):
                f.dot(a, x + i, y + i * .7)
                f.dot(a, x + i, y - i * .7)
        elif mood == 'hurt':
            f.dot(b, x - 3, y, 6, 1)
        else:
            f.ellipse(x, y, 3.6, 3.4, [a, a, b, b, 'w'])
            f.dot('w', x - 1, y - 1, 2, 2)
            f.limb([(x, y - 3), (x + side * 5, y - 11)], 2, .5, [a, a, b, b, b])
    if furious:
        for pts in ([(58, 38), (62, 44), (58, 50), (63, 56)], [(78, 44), (73, 50), (77, 58)], [(66, 66), (70, 72), (66, 78)]):
            for p, q in zip(pts, pts[1:]):
                f.line('g2', p, q)
                f.line('g1', (p[0], p[1] - 1), (q[0], q[1] - 1))
    return f.image()


def hand(pose):
    """Left hand, 64x64, resting on its fingertips at y=60. Poses: open, fist, cracked, limp."""
    f = Art(64, 64)
    f.add(lambda p: (p.ellipse(32, 14, 14, 10, FUR), tufts(p, [(20 + i * 5, 10 + (i % 2) * 4, (i - 2) * 2) for i in range(6)], FUR, 12, 0, 5)))
    if pose in (1, 2):
        f.add(lambda p: p.block(32, 36, 22, 17, FROST))
        for i in range(4):
            x = 16 + i * 10.6
            f.add(lambda p: p.block(x, 47, 5.6, 10.5, FROST))
            crystal(f, x, 38, x, 27, 3.4)
        f.add(lambda p: p.limb([(10, 34), (14, 44), (28, 46)], 5, 4.4, FROST))
        if pose == 2:
            for pts in ([(18, 24), (24, 32), (20, 40), (28, 50)], [(44, 22), (39, 31), (46, 38), (41, 49)], [(24, 32), (34, 34), (39, 31)]):
                for a, b in zip(pts, pts[1:]):
                    f.line('w', a, b)
                    f.line('e', (a[0] + 1, a[1]), (b[0] + 1, b[1]))
    else:
        spread = 1 if pose == 0 else .75
        for i, (dx, tip) in enumerate(((-19, 52), (-7, 59), (7, 59), (18, 53))):
            x = 32 + dx * spread
            f.add(lambda p: p.limb([(32 + dx * .7, 32), (x + dx * .3, 42), (x + dx * .12, tip - 7)], 5.4, 3.8, FROST))
            f.add(lambda p: p.spike((x + dx * .12, tip - 9), (x - dx * .05, tip + 2), 3.4))
        f.add(lambda p: p.block(32, 28, 19, 12, FROST))
        for x in (18, 27, 37, 46):
            crystal(f, x, 26, x + (x - 32) * .3, 13 if pose == 0 else 18, 3)
    return f.image()


def sunstone(step, dark=False):
    f = Art(34, 34)
    t = ['R', 'R', 'g2', 'g2', 'g1'] if dark else SUN
    for i in range(8):
        a = math.tau * i / 8 + step * .13
        n = 15 if (i + step) % 2 else 13
        f.add(lambda p: p.limb([(17 + math.cos(a) * 8, 17 + math.sin(a) * 8), (17 + math.cos(a) * n, 17 + math.sin(a) * n)], 2.4, .5, t))
    f.add(lambda p: p.ellipse(17, 17, 9, 9, t))
    if dark:
        f.ellipse(17.6, 17, 6.6, 6.6, ['v2'] * 5)
    else:
        f.ellipse(17, 17, 6.4, 6.4, [SUN[2], SUN[3], SUN[4], SUN[4], 'f4'])
        f.dot('w', 13, 12, 3, 2)
    return f.image()


def small_stone():
    f = Art(13, 13)
    f.add(lambda p: p.ellipse(6.5, 6.5, 4.4, 4.4, SUN))
    f.dot('w', 5, 4, 2)
    return f.image()


def ice_block():
    f = Art(34, 46)
    def solid(p):
        for y in range(3, 44):
            half = 14 if y > 9 else 8 + (y - 3)
            for x in range(17 - half, 17 + half):
                d = (x - 17) / half
                p.px[x, y] = ICE[4 if d < -.75 or y < 5 else 3 if d < -.2 else 2 if d < .7 else 1]
    f.add(solid)
    f.line('w', (8, 12), (8, 26))
    f.line('w', (11, 10), (11, 16))
    f.line('w', (22, 34), (28, 24))
    im = f.image()
    im.putalpha(im.getchannel('A').point(lambda a: a * 165 // 255))
    return im


def spike(step):
    f = Art(24, 36)
    top = [26, 12, 2][step]
    crystal(f, 7, 33, 4, top + 9, 3.6)
    crystal(f, 17, 33, 21, top + 7, 3.6)
    crystal(f, 12, 34, 12, top, 5)
    return f.image((12, 33, 10, 2.4))


def icicle():
    f = Art(16, 34)
    crystal(f, 8, 2, 8, 33, 5.4)
    return f.image()


def halo():
    im = Image.new('RGBA', (120, 120))
    for y in range(120):
        for x in range(120):
            d = math.hypot(x + .5 - 60, y + .5 - 60) / 60
            if d < 1:
                im.putpixel((x, y), (255, 214, 110, int((1 - d) * 7) * 13))
    return im


# ---------------------------------------------------------------- the summit

def peaks(im, base, height, seed, tones, snow):
    for x in range(im.width):
        top = base - height * (noise(x / 38, 1, seed) * .75 + noise(x / 11, 2, seed) * .25)
        for y in range(int(top), im.height):
            k = y - top
            lit = noise(x / 6 + y / 9, y / 14, seed + 1) > .5
            c = snow[0 if lit else 1] if k < 7 + noise(x / 4, 5, seed) * 12 else tones[0 if lit else 1]
            im.putpixel((x, y), rgb(c) + (255,))


def bands(im, stops, dither=True):
    n = len(stops) - 1
    for y in range(256):
        for x in range(im.width):
            v = y / 256 * n + ((x + y) % 2) * .09 * dither
            v = math.floor(v * 5) / 5
            i = min(n - 1, int(v))
            im.putpixel((x, y), rgb(mix(stops[i], stops[i + 1], min(1, v - i))) + (255,))


def sky(dawn):
    im = Image.new('RGBA', (SW, SH))
    cx = SW // 2
    if dawn:
        bands(im, ['#4f86cf', '#86b8ea', '#ffd9a0', '#ffb877'])
        for y in range(206):
            for x in range(SW):
                dx, dy = x + .5 - cx, y + .5 - 94
                r = math.hypot(dx, dy)
                ray = math.sin(math.atan2(dy, dx) * 14) > .35
                if r < 27:
                    c = '#fffbe0' if r < 22 else '#ffe27a'
                elif r < 34 or (ray and r < 330):
                    c = mix('#ffe9a8', mix('#86b8ea', '#ffd9a0', y / 206), min(1, r / 200))
                else:
                    continue
                im.putpixel((x, y), rgb(c) + (255,))
        for i in range(70):
            x0, y0 = h2(i, 1, 7) * SW, 20 + h2(i, 2, 7) * 116
            for x in range(int(x0), int(x0 + 10 + h2(i, 3, 7) * 26)):
                if x < SW and noise(x / 6, i, 8) > .35:
                    im.putpixel((x, int(y0)), rgb('#fff4dc') + (255,))
        peaks(im, 214, 62, 21, ['#7d8fbf', '#6a7bb0'], ['#fff1d6', '#e8c8c0'])
        peaks(im, 240, 48, 34, ['#5b7a9a', '#4b678c'], ['#ffffff', '#cfdcec'])
        return im
    bands(im, ['#0a0818', '#151238', '#26245c', '#3b3f80'])
    for i in range(330):
        x, y = int(h2(i, 4, 9) * SW), int(h2(i, 5, 9) * 186)
        im.putpixel((x, y), rgb(['#8d93c8', '#c8d4ff', '#ffffff'][i % 3]) + (255,))
    for x in range(SW):  # aurora
        for band, (base, c1, c2) in enumerate(((66, '#2fd6a8', '#245a8c'), (104, '#8f6bf0', '#33337c'))):
            y0 = base + math.sin(x / 38 + band * 2) * 16 + math.sin(x / 13) * 3
            n = 26 + noise(x / 5, band, 10) * 26
            for k in range(int(n)):
                y = int(y0 - k)
                if 0 <= y < 256 and (x + y) % 2 and h2(x // 2, band, 12) > .2:
                    im.putpixel((x, y), rgb(mix(c1, c2, k / n)) + (255,))
    for y in range(20, 156):  # the eaten sun
        for x in range(cx - 60, cx + 60):
            dx, dy = x + .5 - cx, y + .5 - 80
            r, a = math.hypot(dx, dy), math.atan2(dy, dx)
            flare = 34 + 8 * noise(a * 5 + 20, 3, 13)
            if r < 30:
                im.putpixel((x, y), rgb('#05040c') + (255,))
            elif r < 32:
                im.putpixel((x, y), rgb('#ffd88a') + (255,))
            elif r < flare:
                im.putpixel((x, y), rgb(mix('#ff8a3d', '#4a2050', (r - 32) / (flare - 32))) + (255,))
    peaks(im, 214, 62, 21, ['#2a2a5e', '#222250'], ['#6f7fc0', '#4c589c'])
    peaks(im, 240, 48, 34, ['#1c1c44', '#161638'], ['#8fa4dc', '#5a69a8'])
    return im


def plateau(thawed):
    """The floor of the fight: an island of ice around an old sun mosaic."""
    im = Image.new('RGBA', (W, H))
    cx, cy, rx, ry = W / 2, 200, 164, 82
    snow = ['#8ea2cc', '#a9bce0', '#c4d4ee', '#dbe6f6', '#f4f9ff']
    grass = ['#376c42', '#437d47', '#528d4c', '#6ea455', '#94bd62']
    top = grass if thawed else snow
    stone = ['#5a5f80', '#767c9c', '#9298b4', '#aab0c8'] if not thawed else ['#7d7468', '#a09482', '#beb39c', '#d6cdb4']
    gold = ['#6f6a8c', '#9a94b0'] if not thawed else ['#d99a2e', '#ffd257']
    rock = ['#1d2148', '#2c3264', '#3d4682', '#5a68a8'] if not thawed else ['#4a3b3c', '#665048', '#836854', '#a08464']

    def rim(x):
        k = (x + .5 - cx) / rx
        if abs(k) >= 1:
            return None
        half = ry * (1 - abs(k) ** 3.2) ** (1 / 3.2)
        return half + (noise(x / 9, 3, 41) - .5) * 9
    for x in range(W):
        half = rim(x)
        if half is None:
            continue
        up, low = cy - half, cy + half
        depth = 18 + noise(x / 7, 6, 42) * 26 * (1 - abs(x - cx) / rx) + 6 * noise(x / 3, 8, 43)
        for y in range(max(0, int(up)), min(H, int(low + depth))):
            if y >= low:  # the cliff below
                k = (y - low) / depth
                t = 3 if y - low < 2 else 2 if noise(x / 4, y / 9, 44) > .62 else 1 if k < .6 else 0
                c = rock[t]
            else:
                n = noise(x / 26, y / 18, 45) * .7 + noise(x / 7, y / 5, 46) * .3
                c = top[1 if n < .36 else 2 if n < .62 else 3]
                if y - up < 2 or low - y < 2:
                    c = top[4]
                elif h2(x, y, 47) > .992:
                    c = top[4]
                if thawed and h2(x // 2, y // 2, 48) > .985:
                    c = ['#fff4f8', '#ffd257', '#e8628f', '#b48cff'][int(h2(x // 2, y // 2, 49) * 4)]
                # mosaic
                dx, dy = x + .5 - cx, (y + .5 - cy) * 1.55
                r, a = math.hypot(dx, dy), math.atan2(dy, dx)
                if r < 92 and noise(x / 10, y / 8, 50) < (.7 if thawed else .6):
                    ring = r > 88 or abs(r - 34) < 2 or abs(r - 62) < 1.3
                    ray = 38 < r < 60 and abs(math.sin(a * 8)) > .72 + (r - 38) / 90
                    joint = h2(int(r // 7), int((a + 4) * (4 + r // 14)), 51)
                    c = gold[1 if noise(x / 3, y / 3, 52) > .4 else 0] if ring or ray else stone[1 + int(joint * 3)]
                    if not ring and not ray and (r % 7 < 1):
                        c = stone[0]
                    if r < 31:
                        c = gold[1 if (dx + dy) < 6 else 0] if r > 20 or thawed else stone[0]
            im.putpixel((x, y), rgb(c) + (255,))
    return im


def constellation():
    """The Cat, as on the old star map: 'she who finds the lost gold'."""
    f = Art(168, 140)
    pts = {'ear1': (44, 22), 'mid': (54, 32), 'ear2': (68, 20), 'cheek': (74, 44), 'chin': (58, 58), 'nose': (38, 46),
           'chest': (52, 84), 'paw': (50, 120), 'foot': (66, 122), 'back': (92, 72), 'hip': (106, 104), 'seat': (98, 124),
           'tail1': (130, 116), 'tail2': (146, 92), 'tail3': (138, 72)}
    order = [('ear1', 'mid'), ('mid', 'ear2'), ('ear2', 'cheek'), ('cheek', 'chin'), ('chin', 'nose'), ('nose', 'ear1'), ('chin', 'chest'),
             ('chest', 'paw'), ('paw', 'foot'), ('cheek', 'back'), ('back', 'hip'), ('hip', 'seat'), ('seat', 'foot'), ('seat', 'tail1'),
             ('tail1', 'tail2'), ('tail2', 'tail3')]
    for a, b in order:
        (x0, y0), (x1, y1) = pts[a], pts[b]
        n = int(max(abs(x1 - x0), abs(y1 - y0)))
        for i in range(4, n - 3):
            if i % 4 < 2:
                f.dot('E', x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n)
    for k, (x, y) in enumerate(pts.values()):
        big = k % 3 == 0
        f.dot('w', x - 1, y - 1, 2, 2)
        for d in range(2, 4 if big else 3):
            for dx, dy in ((d, 0), (-d - 1, 0), (0, d), (0, -d - 1)):
                f.dot('e', x + dx, y + dy)
    for x, y in ((50, 42), (64, 41)):  # yellow eyes
        f.dot('g1', x, y, 2, 2)
    f.ellipse(30, 56, 4.4, 4.4, SUN)  # and her gold
    for d in (7, 8):
        for dx, dy in ((d, 0), (-d, 0), (0, d), (0, -d)):
            f.dot('g1', 30 + dx, 56 + dy)
    return f.image()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    save('vorgrim-body', *[body(i) for i in range(4)])
    save('vorgrim-head', *[head(m, r) for r in (False, True) for m in ('calm', 'roar', 'hurt', 'stunned')])
    save('vorgrim-hand', *[hand(i) for i in range(4)])
    save('vorgrim-sun', *[sunstone(i, True) for i in range(3)])
    save('prop-sunstone', *[sunstone(i) for i in range(3)])
    save('prop-sunstone-small', small_stone())
    save('fx-iceblock', ice_block())
    save('fx-spike', *[spike(i) for i in range(3)])
    save('fx-bigicicle', icicle())
    save('fx-halo', halo())
    save('sky-eclipse', sky(False))
    save('sky-dawn', sky(True))
    save('summit-frozen', plateau(False))
    save('summit-thawed', plateau(True))
    save('fx-constellation', constellation())
    print(len(list(OUT.glob('*.png'))), 'images in', OUT)

#!/usr/bin/env python3
"""Draws the props of Twilight Crypt and Frost Lake: python3 tools/draw_realms.py (needs Pillow).

Written to src/assets/realms/<texture key>.png, or <key>.<n>.png for n frames side
by side. Floors and walls are painted by src/world/crypt.ts and src/world/outdoors.ts.
"""
import math
import random
from pathlib import Path
from PIL import Image
from pixelkit import ramp
from draw_lair import Art, C, BONE

OUT = Path(__file__).resolve().parent.parent / 'src/assets/realms'
SLATE = ramp('slate', '#737f96', C)
DARK = ramp('darkslate', '#4c5670', C)
BRASS = ramp('brass', '#c08a42', C)
RED = ramp('red', '#a8324a', C)
CLAY = ramp('clay', '#a8674a', C)
COAL = ramp('coal', '#4a4350', C)
WOOD = ramp('coffin', '#7a5240', C)
MOSS = ramp('moss', '#6c8f58', C)
BOULDER = ramp('boulder', '#7788a4', C)
ICE = ramp('ice', '#7cc8ee', C)
SUN = ramp('sun', '#ffb52e', C)
ALTAR = ramp('altar', '#97a0bc', C)
SNOW = ['e1', 'e2', 'e3', 'e4', 'e5']
C.update(zip(SNOW, ['#8fa6cc', '#b5c8e4', '#d6e3f3', '#eef5fc', '#ffffff']))
C.update({'f1': '#c8321e', 'f2': '#f57f25', 'f3': '#ffc23c', 'f4': '#fff3b0', 'v': '#b48cff', 'V': '#6b46b8'})


def save(key, *frames):
    w, h = frames[0].size
    im = Image.new('RGBA', (w * len(frames), h))
    for i, f in enumerate(frames):
        im.paste(f, (i * w, 0))
    im.save(OUT / (f'{key}.png' if len(frames) == 1 else f'{key}.{len(frames)}.png'), optimize=True)


def slab(f, x, y, w, h, t):
    """A cut stone: lit along the top and left."""
    for j in range(h):
        for i in range(w):
            k = 4 if j == 0 else 3 if i == 0 else 1 if i >= w - 2 or j == h - 1 else 2
            f.px[x + i, y + j] = t[k]


def halo(im, cx, cy, r, rgb, strength):
    glow = Image.new('RGBA', im.size)
    for y in range(im.height):
        for x in range(im.width):
            d = math.hypot(x + .5 - cx, y + .5 - cy) / r
            if d < 1:
                glow.putpixel((x, y), rgb + (int(strength * (1 - d) * 6) * 255 // 600,))
    return Image.alpha_composite(glow, im)


# ---------------------------------------------------------------- crypt

def pillar():
    f = Art(26, 50)
    f.add(lambda p: slab(p, 3, 40, 20, 7, SLATE))

    def shaft(x, y):
        a = (x - 13) / 7.5
        return (a, 0) if abs(a) <= 1 and 10 <= y <= 41 else None
    f.add(lambda p: p.shape(shaft, SLATE))
    for x in (9, 13, 17):
        for y in range(12, 39):
            f.px[x, y] = SLATE[0 if x == 17 else 1]
    f.add(lambda p: slab(p, 3, 5, 20, 5, SLATE))
    f.add(lambda p: slab(p, 5, 10, 16, 3, DARK))
    f.add(lambda p: slab(p, 5, 37, 16, 3, DARK))
    for a, b in (((10, 18), (13, 22)), ((13, 22), (12, 27)), ((13, 22), (17, 24))):
        f.line(DARK[0], a, b)
    for x, y in ((3, 45), (4, 44), (5, 46), (6, 45), (20, 41), (21, 42)):
        f.dot(MOSS[2], x, y, 2)
    return f.image((13, 46.5, 12.5, 3.2))


def broken_pillar():
    f = Art(26, 28)
    rnd = random.Random(3)
    f.add(lambda p: slab(p, 3, 18, 20, 7, SLATE))

    def shaft(x, y):
        a = (x - 13) / 7.5
        return (a, 0) if abs(a) <= 1 and 7 + abs((x * 1.3) % 7 - 3) + (x - 13) * .4 <= y <= 19 else None
    f.add(lambda p: p.shape(shaft, SLATE))
    for x in (9, 13, 17):
        for y in range(15, 18):
            f.px[x, y] = SLATE[1]
    f.add(lambda p: slab(p, 5, 15, 16, 3, DARK))
    f.add(lambda p: p.block(21, 23, 3.4, 2.6, SLATE))
    for x in (4, 5, 7):
        f.dot(MOSS[2], x, 22 + rnd.randint(0, 1), 2)
    return f.image((13, 24.5, 12.5, 3))


def brazier(step):
    """0 is cold, 1 to 3 burn."""
    f = Art(28, 42)
    for x in (-1, 1):
        f.add(lambda p: p.limb([(14 + x * 7, 26), (14 + x * 4, 32), (14 + x * 8, 39)], 1.7, 1.5, COAL))
    f.add(lambda p: p.limb([(14, 28), (14, 38)], 2.2, 2.6, COAL))
    if step:
        rnd = random.Random(step)
        lean = [0, -1.4, 0, 1.4][step]

        def flame(k, ch):
            for x, h in ((-6, 11), (-2, 17), (2, 20), (6, 12)):
                h = (h + rnd.randint(-2, 2)) * k
                f.limb([(14 + x * k, 24), (14 + x * k * .9 + lean * .4, 24 - h * .55), (14 + x * k * .5 + lean, 24 - h)], 4.4 * k, .5, [ch] * 5)
        flame(1, 'f1')
        flame(.8, 'f2')
        flame(.56, 'f3')
        flame(.32, 'f4')
        for _ in range(3):
            f.dot('f3', 14 + rnd.randint(-8, 8), rnd.randint(0, 9))
    else:
        f.add(lambda p: (p.ellipse(10, 22, 3.6, 2.6, COAL), p.ellipse(17, 22, 4, 2.8, COAL), p.ellipse(14, 20.6, 3, 2.4, COAL)))

    def bowl(x, y):
        a, b = (x - 14) / 11, (y - 23) / 7
        return (a, b) if a * a + b * b <= 1 and y >= 23 else None
    f.add(lambda p: p.shape(bowl, BRASS))
    f.add(lambda p: slab(p, 2, 21, 24, 3, BRASS))
    for x in (7, 14, 20):
        f.dot(RED[3] if step == 0 else 'f3', x, 26, 1, 2)
    im = f.image((14, 38.5, 10, 2.6))
    return halo(im, 14, 17, 14, (255, 150, 60), 1.6) if step else im


def sarcophagus():
    f = Art(48, 34)
    f.add(lambda p: slab(p, 3, 15, 42, 15, SLATE))
    for x in range(8, 40, 11):
        for j in range(8):
            for i in range(8):
                f.px[x + i, 19 + j] = DARK[0 if j == 0 or i == 0 else 1]
        f.dot(SLATE[3], x + 3, 21, 2, 4)
        f.dot(SLATE[3], x + 2, 22, 4)
    f.add(lambda p: slab(p, 1, 6, 46, 9, SLATE))
    f.add(lambda p: p.ellipse(9, 8, 4.6, 4, SLATE))  # a sleeping knight
    f.add(lambda p: p.limb([(15, 9), (28, 9), (40, 9)], 4.6, 2.6, SLATE))
    f.dot(DARK[0], 7, 8, 2)
    f.dot(DARK[0], 10, 8, 2)
    f.line(BRASS[3], (14, 8), (31, 8))
    f.line(BRASS[4], (17, 5), (17, 11))
    f.line(DARK[0], (33, 7), (36, 12))
    for x in (3, 4, 6, 40, 42, 43):
        f.dot(MOSS[2], x, 28 + x % 2, 2)
    return f.image((24, 30, 23.5, 3))


def coffin():
    """Leaning against a wall, lid ajar."""
    f = Art(22, 36)
    hexagon = [(6, 1), (16, 1), (20, 11), (15, 34), (7, 34), (2, 11)]

    def fill(p, t, inset=0):
        for y in range(36):
            xs = []
            for (x1, y1), (x2, y2) in zip(hexagon, hexagon[1:] + hexagon[:1]):
                if (y1 > y + .5) != (y2 > y + .5):
                    xs.append(x1 + (x2 - x1) * (y + .5 - y1) / (y2 - y1))
            if len(xs) == 2 and inset < y < 35 - inset:
                for x in range(round(min(xs)) + inset, round(max(xs)) - inset):
                    p.px[x, y] = t[1 if x % 5 == 0 else 3 if x < 8 else 2]
    f.add(lambda p: fill(p, WOOD))
    fill(f, ['k', 'k', 'k', 'k', 'k'], 3)
    f.add(lambda p: (p.ellipse(11, 11, 3.6, 3.8, BONE), p.block(11, 14.5, 2.4, 1.4, BONE)))
    f.dot('k', 9, 11, 1, 2)
    f.dot('k', 12, 11, 1, 2)
    for y in (18, 21, 24):
        f.line(BONE[2], (8, y), (14, y))
    f.line(BONE[2], (11, 16), (11, 27))
    for x, y in ((6, 3), (15, 3), (7, 32), (14, 32)):
        f.dot(BRASS[4], x, y)
    return f.image((11, 33.5, 9, 2.2))


def urn(kind):
    f = Art(18, 24)
    t = [CLAY, SLATE][kind]
    f.add(lambda p: p.ellipse(9, 14, 6.6, 7.4, t))
    f.add(lambda p: slab(p, 5, 4, 8, 3, t))
    for x in range(3, 15):
        if (x, 13) in f.px:
            f.dot(BRASS[3 if x % 3 else 1], x, 12 + x % 2)
    if kind:
        f.line(DARK[0], (11, 8), (9, 12))
        f.line(DARK[0], (9, 12), (12, 16))
    return f.image((9, 21, 7, 2.2))


def skulls():
    f = Art(30, 22)
    for x, y in ((8, 15), (21, 15), (14, 8)):
        f.add(lambda p: (p.ellipse(x, y, 5.4, 4.8, BONE), p.block(x, y + 4.4, 3, 1.6, BONE)))
        f.dot('k', x - 3, y, 2, 2)
        f.dot('k', x + 1, y, 2, 2)
        f.dot('k', x - 1, y + 3)
    return f.image((15, 19.5, 13, 2.2))


def statue():
    """A hooded guardian resting on its sword."""
    f = Art(26, 48)
    f.add(lambda p: slab(p, 3, 38, 20, 7, DARK))
    f.add(lambda p: p.limb([(13, 18), (13, 28), (13, 37)], 7, 8, SLATE))
    for x in (9, 17):
        f.line(SLATE[1], (x, 26), (x - (1 if x < 13 else -1), 37))
    f.add(lambda p: p.ellipse(13, 10, 6.4, 7.6, SLATE))
    f.ellipse(13, 11.5, 3.8, 4.6, ['k'] * 5)
    f.dot('v', 11, 11, 1, 1)
    f.dot('v', 14, 11, 1, 1)
    f.add(lambda p: p.limb([(13, 20), (13, 37)], 1.4, .8, ALTAR))
    f.add(lambda p: p.limb([(8, 21), (18, 21)], 1.2, 1.2, BRASS))
    for x in (6, 20):
        f.add(lambda p: p.limb([(x, 17), (13 + (x - 13) * .3, 19)], 2.6, 2.2, SLATE))
    for x, y in ((4, 43), (6, 42), (19, 43)):
        f.dot(MOSS[2], x, y, 2)
    return f.image((13, 44.5, 12, 3))


def banner():
    f = Art(16, 22)
    for y in range(2, 20):
        for x in range(2, 14):
            if y > 16 and abs(x - 7.5) < (y - 16) * 1.8:
                continue
            f.px[x, y] = RED[3 if x % 5 == 2 else 1 if x % 5 == 0 else 2]
    f.outline()
    f.ellipse(8, 9, 3.4, 3.4, [BRASS[1], BRASS[2], BRASS[3], BRASS[4], BRASS[4]])  # an eclipsed sun
    f.ellipse(9, 8.4, 2.4, 2.4, [RED[0]] * 5)
    f.line(BRASS[4], (0, 1), (15, 1))
    return f.image()


def niche():
    f = Art(16, 14)
    for y in range(14):
        for x in range(16):
            if y > 4 or (x - 7.5) ** 2 + (y - 7) ** 2 < 46:
                f.px[x, y] = DARK[3 if y < 2 else 2]
    f.ellipse(8, 8, 6, 6.4, ['k'] * 5)
    f.dot('k', 2, 8, 12, 5)
    f.dot(SLATE[3], 1, 13, 14)
    f.ellipse(8, 7.6, 3.6, 3.4, BONE)
    f.dot(BONE[2], 6, 10, 4, 2)
    f.dot('k', 6, 7, 1, 2)
    f.dot('k', 9, 7, 1, 2)
    return f.image()


def cryptgate(is_open):
    """The northern stairway: sealed by runes, or steps leading up into cold light."""
    f = Art(48, 36)

    def arch(x, y):
        a = (x - 24) / 21
        return (a * .6, (y - 18) / 40) if y >= 14 and abs(a) <= 1 or a * a + ((y - 17) / 16) ** 2 <= 1 and y < 18 else None

    def hollow(x, y, w=14):
        a = (x - 24) / w
        return y >= 17 and abs(a) <= 1 or a * a + ((y - 18) / 12) ** 2 <= 1 and y < 18
    f.add(lambda p: p.shape(lambda x, y: arch(x, y) if y < 35 else None, SLATE))
    for i in range(9):  # joints between the arch stones
        a = math.pi + math.pi * i / 8
        f.line(DARK[1], (24 + math.cos(a) * 15, 18 + math.sin(a) * 12), (24 + math.cos(a) * 20, 18 + math.sin(a) * 15), over=False)
    for y in range(4, 35):
        for x in range(48):
            if not hollow(x + .5, y + .5):
                continue
            if is_open:
                k = (y - 6) // 5
                f.px[x, y] = SNOW[max(0, 4 - k)] if (y - 6) % 5 < 2 else ICE[max(0, 4 - k)] if k < 3 else DARK[2]
            else:
                f.px[x, y] = DARK[1 if x in (23, 24) or y % 9 == 0 else 3 if x in (11, 25) else 2]
    if not is_open:
        for cx in (17, 30):
            for a in range(0, 360, 20):
                f.dot('V' if a % 40 else 'v', cx + math.cos(math.radians(a)) * 4.4, 20 + math.sin(math.radians(a)) * 5.4)
            f.line('v', (cx, 17), (cx, 23))
            f.line('v', (cx - 2, 20), (cx + 2, 20))
    return f.image()


# ---------------------------------------------------------------- lake

def snow_cap(f, depth, seed):
    """Snow on whatever sticks up."""
    tops = {}
    for x, y in f.px:
        tops[x] = min(y, tops.get(x, 999))
    rnd = random.Random(seed)
    for x, top in tops.items():
        n = depth + rnd.randint(-1, 1) + (1 if x % 5 < 2 else 0)
        for k in range(1, n + 1):
            if f.px.get((x, top + k), 'o') != 'o':
                f.px[x, top + k] = SNOW[4 if k < 2 else 3 if k < n else 1]


def boulder(seed):
    f = Art(30, 34)
    rnd = random.Random(seed)
    parts = [[(15, 18, 11.5, 12), (8, 24, 7, 6.6)], [(13, 20, 11, 10.5), (22, 23, 6.6, 7), (17, 13, 7, 7)], [(15, 20, 12.5, 10), (20, 14, 7, 7)]][seed]
    for x, y, rx, ry in sorted(parts, key=lambda p: p[1]):
        def one(p):
            (p.block if rx > 9 and seed != 1 else p.ellipse)(x, y, rx, ry, BOULDER)
            for _ in range(3):
                a = (x + rnd.uniform(-.5, .5) * rx, y + rnd.uniform(-.2, .3) * ry)
                p.line(BOULDER[1], a, (a[0] + rnd.randint(-4, 4), a[1] + 4), over=False)
            p.outline()
            snow_cap(p, 4, seed)
        f.add(one, outline=False)
    return f.image((15, 30.5, 13.5, 2.8))


def crystals(seed):
    f = Art(30, 40)
    sets = [((8, 34, 3, 17, 4), (22, 34, 27, 14, 4.4), (15, 35, 14, 3, 5.4)), ((9, 34, 7, 8, 4.6), (18, 35, 22, 15, 5), (24, 35, 28, 25, 3))][seed]
    for bx, by, tx, ty, w in sets:
        def one(p):
            n = by - ty
            for y in range(ty, by + 1):
                k = (y - ty) / n
                half = w * min(1, k * 3.4)
                cx = tx + (bx - tx) * k
                for x in range(round(cx - half), round(cx + half) + 1):
                    d = (x - cx) / w
                    p.px[x, y] = ICE[4] if d < -.45 else ICE[3] if d < .1 else ICE[2] if d < .6 else ICE[1]
            p.line('w', (tx, ty + 3), (tx + (bx - tx) * .5 - 1, ty + n * .5))
        f.add(one)
    for x in range(3, 28):
        f.dot(SNOW[3 if x % 4 else 4], x, 35 - (x % 7 < 4), 1, 3)
    return f.image((15, 37, 13.5, 2.4))


def icegate():
    """Three tiles of ice with the sun sealed inside."""
    f = Art(48, 40)
    rnd = random.Random(4)
    for x in range(3, 48, 6):
        top = 4 + rnd.randint(0, 7) + abs(x - 24) // 6
        f.add(lambda p: [p.dot(ICE[4 if i < 2 else 3 if i < 4 else 2 if i < 6 else 1], x - 3 + i, max(top + abs(i - 3), 0), 1, 38 - top - abs(i - 3)) for i in range(7)])
        f.line('w', (x - 1, top + 5), (x - 1, top + 13))
    f.ellipse(24, 23, 8, 8, [ICE[1]] * 5)
    f.ellipse(24, 23, 6, 6, SUN)
    for a in range(0, 360, 45):
        c, s = math.cos(math.radians(a)), math.sin(math.radians(a))
        f.line(SUN[4], (24 + c * 8, 23 + s * 8), (24 + c * 10, 23 + s * 10))
    for x in range(48):
        f.dot(SNOW[4 if x % 5 else 2], x, 37 - (x % 9 < 5), 1, 3)
    im = f.image()
    return [im.crop((i * 16, 0, i * 16 + 16, 40)) for i in range(3)]


def shard(step):
    f = Art(20, 24)
    pts = [(10, 2), (15, 9), (12, 20), (8, 20), (5, 9)]

    def gem(p):
        for y in range(2, 21):
            half = (y - 1) * .75 if y < 9 else 5.4 - (y - 9) * .32
            for x in range(20):
                d = x + .5 - 10
                if abs(d) <= half:
                    p.px[x, y] = SUN[4 if d < -1.5 and y < 12 else 3 if d < .5 else 2 if y < 13 else 1]
    f.add(gem)
    f.line('f4', (7, 9), (13, 9))
    f.dot('w', 8, 5 + step * 3, 2, 2)
    if step in (1, 2):
        x, y = [(15, 5), (4, 15)][step - 1]
        f.line('f4', (x - 2, y), (x + 2, y))
        f.line('f4', (x, y - 2), (x, y + 2))
        f.dot('w', x, y)
    return halo(f.image(), 10, 11, 11, (255, 200, 80), 1.5)


def altar(step):
    """0 sleeps, 1 to 3 shine."""
    f = Art(56, 58)
    f.add(lambda p: slab(p, 3, 45, 50, 9, ALTAR))
    f.add(lambda p: slab(p, 9, 38, 38, 8, ALTAR))
    f.add(lambda p: slab(p, 17, 30, 22, 9, ALTAR))
    for i in range(5):  # one hollow for every shard
        f.dot('k', 12 + i * 7, 41, 4, 3)
        if step:
            f.dot(SUN[3 if (i + step) % 3 else 4], 13 + i * 7, 41, 2, 3)
    t = SUN if step else BRASS
    for i in range(12):
        a = math.tau * i / 12 + (step * .06)
        n = 17 if i % 2 else 14
        f.add(lambda p: p.limb([(28 + math.cos(a) * 9, 18 + math.sin(a) * 9), (28 + math.cos(a) * n, 18 + math.sin(a) * n)], 2, .5, t))
    f.add(lambda p: p.ellipse(28, 18, 10, 10, t))
    f.ellipse(28, 18, 7, 7, [t[2], t[3], t[4], t[4], t[4]])
    f.dot(t[0], 25, 16, 1, 2)  # a contented face
    f.dot(t[0], 30, 16, 1, 2)
    f.line(t[0], (26, 21), (30, 21))
    f.dot(t[0], 25, 20)
    f.dot(t[0], 31, 20)
    for x in list(range(3, 15)) + list(range(41, 53)):
        f.dot(SNOW[4 if x % 4 else 2], x, 44 - (x % 5 < 3), 1, 3)
    im = f.image((28, 53, 27, 3.6))
    return halo(im, 28, 18, 27, (255, 214, 110), 1.6 + step * .15) if step else im


def snowcat():
    """Somebody built a cat out of snow."""
    f = Art(26, 28)
    f.add(lambda p: p.limb([(20, 23), (24, 19), (23, 14)], 2.2, 1.6, SNOW))
    f.add(lambda p: p.ellipse(13, 19, 8, 7, SNOW))
    for x in (-1, 1):
        f.add(lambda p: p.spike((13 + x * 4, 6), (13 + x * 5.5, 1), 2.4, SNOW))
    f.add(lambda p: p.ellipse(13, 9, 6.6, 5.6, SNOW))
    f.dot(SUN[2], 10, 8, 2, 2)
    f.dot(SUN[2], 14, 8, 2, 2)
    f.dot('k', 12, 11, 2)
    f.line(RED[2], (8, 14), (18, 14))
    f.line(RED[3], (8, 13), (18, 13))
    f.dot(BRASS[4], 12, 15, 2, 2)
    f.dot(SNOW[1], 10, 24, 1, 2)
    f.dot(SNOW[1], 15, 24, 1, 2)
    return f.image((13, 25, 10, 2.2))


def cracks():
    f = Art(16, 16)
    for a, b in (((8, 8), (1, 3)), ((8, 8), (13, 1)), ((8, 8), (15, 10)), ((8, 8), (9, 15)), ((8, 8), (1, 13)), ((4, 5), (3, 9)), ((11, 4), (15, 5)), ((9, 12), (13, 14))):
        f.line('w', a, b)
    return f.image()


def flake():
    im = Image.new('RGBA', (5, 5))
    for x, y, a in ((2, 2, 255), (1, 2, 200), (3, 2, 200), (2, 1, 200), (2, 3, 200), (1, 1, 90), (3, 3, 90), (1, 3, 90), (3, 1, 90)):
        im.putpixel((x, y), (255, 255, 255, a))
    return im


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    save('crypt-pillar', pillar())
    save('crypt-pillar-broken', broken_pillar())
    save('prop-brazier', *[brazier(i) for i in range(4)])
    save('prop-sarcophagus', sarcophagus())
    save('prop-coffin', coffin())
    save('prop-urn-0', urn(0))
    save('prop-urn-1', urn(1))
    save('prop-skulls', skulls())
    save('prop-statue', statue())
    save('prop-banner', banner())
    save('prop-niche', niche())
    save('prop-cryptgate', cryptgate(False), cryptgate(True))
    for i in range(3):
        save(f'boulder-{i}', boulder(i))
    for i in range(2):
        save(f'crystals-{i}', crystals(i))
    save('prop-icegate', *icegate())
    save('prop-shard', *[shard(i) for i in range(4)])
    save('prop-altar', *[altar(i) for i in range(4)])
    save('prop-snowcat', snowcat())
    save('fx-cracks', cracks())
    save('fx-flake', flake())
    print(len(list(OUT.glob('*.png'))), 'images in', OUT)

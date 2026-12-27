#!/usr/bin/env python3
"""Draws trees, houses, props and furniture: python3 tools/draw_scenery.py (needs Pillow).

Every image is written to src/assets/scenery/<texture key>.png and loaded under
that name (see src/assets/scenery.ts). '<key>.<n>.png' is a sheet of n frames.
Paths, grass and water banks are not here: src/world/ground.ts paints those.
"""
import math
import random
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'src/assets/scenery'
INK = '#14111c'


def rgb(h):
    return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))


def mix(a, b, t):
    return '#' + ''.join(f'{round(x + (y - x) * t):02x}' for x, y in zip(rgb(a), rgb(b)))


def ramp(base):
    """Six tones, dark to light; shadows lean blue, highlights lean yellow."""
    dark, light = '#17122e', '#fff2bf'
    return [mix(base, dark, .68), mix(base, dark, .44), mix(base, dark, .2), base, mix(base, light, .2), mix(base, light, .45)]


def h2(x, y, s=0):
    n = (int(x) * 374761393 + int(y) * 668265263 + s * 144269) & 0xffffffff
    n = ((n ^ (n >> 13)) * 1274126177) & 0xffffffff
    return ((n ^ (n >> 16)) & 0xffff) / 65535


def noise(x, y, s=0):
    ix, iy = math.floor(x), math.floor(y)
    fx, fy = x - ix, y - iy
    fx, fy = fx * fx * (3 - 2 * fx), fy * fy * (3 - 2 * fy)
    top = h2(ix, iy, s) * (1 - fx) + h2(ix + 1, iy, s) * fx
    bot = h2(ix, iy + 1, s) * (1 - fx) + h2(ix + 1, iy + 1, s) * fx
    return top * (1 - fy) + bot * fy


class Art:
    def __init__(self, w, h):
        self.w, self.h, self.px = w, h, {}

    def set(self, x, y, c):
        if 0 <= x < self.w and 0 <= y < self.h:
            self.px[int(x), int(y)] = c

    def rect(self, x, y, w, h, c):
        """c: colour, or f(x, y) -> colour or None."""
        for j in range(int(y), int(y + h)):
            for i in range(int(x), int(x + w)):
                v = c(i, j) if callable(c) else c
                if v:
                    self.set(i, j, v)

    def poly(self, pts, c):
        for j in range(self.h):
            for i in range(self.w):
                inside = False
                for (x1, y1), (x2, y2) in zip(pts, pts[1:] + pts[:1]):
                    if (y1 > j + .5) != (y2 > j + .5) and i + .5 < (x2 - x1) * (j + .5 - y1) / (y2 - y1) + x1:
                        inside = not inside
                if inside:
                    v = c(i, j) if callable(c) else c
                    if v:
                        self.set(i, j, v)

    def ball(self, cx, cy, rx, ry, tones, rough=0.0, seed=0):
        for j in range(self.h):
            for i in range(self.w):
                a, b = (i + .5 - cx) / rx, (j + .5 - cy) / ry
                if a * a + b * b <= 1:
                    light = -.5 * a - .68 * b + .53 * math.sqrt(1 - a * a - b * b) + (h2(i, j, seed) - .5) * rough
                    self.set(i, j, tones[max(0, min(len(tones) - 1, int((light + .55) / 1.5 * len(tones))))])

    def box(self, x, y, w, h, t):
        """Lit block: light top and left, dark right and bottom."""
        self.rect(x, y, w, h, t[3])
        self.rect(x, y, w, 1, t[5])
        self.rect(x, y, 1, h, t[4])
        self.rect(x + w - 1, y, 1, h, t[1])
        self.rect(x, y + h - 1, w, 1, t[1])

    def planks(self, x, y, w, h, t, size=4, vertical=False, seed=0):
        def c(i, j):
            along, across = (j - y, i - x) if vertical else (i - x, j - y)
            row = across // size
            if across % size == size - 1:
                return t[1]
            if across % size == 0:
                return t[4]
            return t[2] if noise(along / 5, across * 1.7, seed + row) > .66 else t[3]
        self.rect(x, y, w, h, c)

    def stones(self, x, y, w, h, t, bw=7, bh=5, seed=0):
        def c(i, j):
            row = (j - y) // bh
            ox = i - x + (bw // 2 if row % 2 else 0)
            col = ox // bw
            u, v = ox % bw, (j - y) % bh
            if u == bw - 1 or v == bh - 1:
                return t[1]
            tone = 3 if h2(col, row, seed) > .4 else 2
            if v == 0:
                tone += 1
            if u == 0 and v == bh - 2:
                tone -= 1
            return t[tone]
        self.rect(x, y, w, h, c)

    def outline(self, c=INK):
        for x, y in list(self.px):
            for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                if (x + dx, y + dy) not in self.px:
                    self.set(x + dx, y + dy, c)

    def paste(self, other, dx=0, dy=0):
        for (x, y), c in other.px.items():
            self.set(x + dx, y + dy, c)

    def image(self, shadow=None):
        """shadow: (cx, cy, rx, ry) on the ground, under everything."""
        im = Image.new('RGBA', (self.w, self.h))
        if shadow:
            cx, cy, rx, ry = shadow
            for j in range(self.h):
                for i in range(self.w):
                    if ((i + .5 - cx) / rx) ** 2 + ((j + .5 - cy) / ry) ** 2 <= 1:
                        im.putpixel((i, j), (8, 10, 24, 95))
        for p, c in self.px.items():
            im.putpixel(p, rgb(c) + (255,))
        return im


def save(key, *frames):
    w, h = frames[0].size
    im = Image.new('RGBA', (w * len(frames), h))
    for i, f in enumerate(frames):
        im.paste(f, (i * w, 0))
    im.save(OUT / (f'{key}.png' if len(frames) == 1 else f'{key}.{len(frames)}.png'), optimize=True)


WOOD, DARKWOOD, STONE, IRON = ramp('#94653c'), ramp('#6b4530'), ramp('#858291'), ramp('#4c4e60')
GOLD, SNOW = ramp('#e2b448'), ['#7f93b8', '#a5b8d6', '#c6d5e9', '#dfe9f5', '#f2f7fc', '#ffffff']

# ------------------------------------------------------------------ plants


def foliage(a, cx, cy, rx, ry, t, seed, clump=5.2):
    """A leafy mass: overlapping clumps, each lit on its own and by its place in the whole."""
    rnd = random.Random(seed)
    clumps = []
    for _ in range(int(rx * ry / 5)):
        ang, r = rnd.random() * math.tau, math.sqrt(rnd.random()) * .84
        clumps.append((cx + math.cos(ang) * r * rx, cy + math.sin(ang) * r * ry, clump * (.75 + rnd.random() * .5)))
    clumps.sort(key=lambda c: c[1])
    for x0, y0, r in clumps:
        whole = -.45 * (x0 - cx) / rx - .75 * (y0 - cy) / ry
        for j in range(int(y0 - r) - 1, int(y0 + r) + 2):
            for i in range(int(x0 - r) - 1, int(x0 + r) + 2):
                u, v = (i + .5 - x0) / r, (j + .5 - y0) / r
                d = math.hypot(u, v)
                if d > .82 + .3 * h2(i // 2, j, seed):
                    continue
                local = -.45 * u - .8 * v
                val = 2.35 + whole * 1.7 + local * 1.5 + (h2(i, j // 2, seed + 3) - .5) * 1.1
                if d > .72 and v > .2:
                    val -= 1.1
                a.set(i, j, t[max(0, min(5, round(val)))])


def tree(leaf, seed, vines=False):
    a = Art(48, 58)
    bark = ramp('#6e4a34')
    a.poly([(20, 34), (28, 34), (28.5, 50), (33, 56), (15, 56), (19.5, 50)],
           lambda i, j: bark[max(0, min(4, 4 - (i - 18) // 3 - (1 if h2(i, j // 4, seed) > .7 else 0) - (2 if j < 42 else 0)))])
    a.outline()
    top = Art(48, 58)
    t = ramp(leaf)
    foliage(top, 24, 22, 20, 18, t, seed)
    if vines:
        rnd = random.Random(seed)
        for _ in range(7):
            x, y = rnd.randint(8, 40), rnd.randint(30, 36)
            for k in range(rnd.randint(4, 10)):
                top.set(x + (k // 4) % 2, y + k, t[4 if k % 3 else 2])
    top.outline(mix(t[0], INK, .55))
    a.paste(top)
    return a.image((24, 54, 17, 3.6))


def bush(leaf, seed, berries=None):
    a = Art(32, 26)
    t = ramp(leaf)
    foliage(a, 16, 14, 13, 9.5, t, seed, 4.2)
    if berries:
        rnd = random.Random(seed)
        for _ in range(8):
            x, y = rnd.randint(6, 25), rnd.randint(7, 18)
            if (x, y) in a.px:
                a.set(x, y, berries[1])
                a.set(x + 1, y, berries[0])
    a.outline(mix(t[0], INK, .55))
    return a.image((16, 22.6, 13.5, 3))


def pine(seed):
    a = Art(40, 60)
    t, bark = ramp('#3a6b5a'), ramp('#60412f')
    a.rect(17, 48, 6, 9, lambda i, j: bark[3 - (i - 17) // 2])
    a.outline()
    for k, (y, half) in enumerate([(52, 17), (42, 14.5), (32, 11.5), (22, 8.5), (13, 5.5)]):
        tier = Art(40, 60)
        height = 15
        for j in range(y - height, y + 1):
            p = (j - (y - height)) / height
            for i in range(40):
                n = (i + .5 - 20) / (half * p + .6)
                jag = (h2(i // 2, k, seed) - .3) * 5 * abs(n)
                if abs(n) > 1 or j > y - abs(n) * 3 + jag - 1:
                    continue
                snow = p < .62 + (h2(i // 2, k, seed + 5) - .5) * .4 - max(0, n) * .25
                s = 3.4 - n * 1.5 - p + (h2(i, j, seed) - .5)
                tier.set(i, j, SNOW[max(1, min(5, round(s + 1.4)))] if snow else t[max(0, min(5, round(s - .5)))])
        tier.outline('#1a2b3a')
        a.paste(tier)
    return a.image((20, 56, 14, 3.2))


def fern(leaf, seed):
    a = Art(28, 22)
    t = ramp(leaf)
    for k, ang in enumerate([-168, -12, -150, -30, -128, -52, -90]):
        r, n = math.radians(ang), 13 if k < 4 else 11
        for s in range(n):
            x, y = 14 + math.cos(r) * s, 17 + math.sin(r) * s * .95 + (s / n) ** 2 * 6
            w = max(0, 2.6 * math.sin(math.pi * min(1, (s + 2) / n)))
            for o in range(-round(w), round(w) + 1):
                a.set(x + o * .3, y + o, t[4 if o < 0 else 2 if o else 5])
    a.outline(mix(t[0], INK, .5))
    return a.image((14, 18.5, 10, 2.4))


def flowers(seed, snow=False):
    a = Art(18, 16)
    leaf = ramp('#4d8a42')
    rnd = random.Random(seed)
    heads = [ramp(c) for c in ('#e8628f', '#efc04a', '#9a6fe0', '#f1ecf5')]
    for k, (x, y) in enumerate([(3, 5), (8, 3), (13, 5), (5, 9), (10, 8), (14, 10)]):
        for d in range(1, 5):
            a.set(x, y + d, leaf[2 + d % 2])
        a.set(x - 1, y + 3, leaf[4])
        a.set(x + 1, y + 4, leaf[1])
        t = heads[(k + rnd.randint(0, 1)) % 4]
        for dx, dy, tone in ((0, -1, 5), (-1, 0, 4), (1, 0, 3), (0, 1, 2)):
            a.set(x + dx, y + dy, t[tone])
        a.set(x, y, GOLD[5] if t is not heads[1] else heads[0][2])
    return a.image()


# ------------------------------------------------------------------ houses


def window(a, x, y, shutter, snow=False, box=True):
    a.rect(x - 1, y - 1, 11, 13, DARKWOOD[1])
    a.rect(x, y, 9, 11, lambda i, j: '#fff0ae' if (i - x) + (j - y) < 5 else '#ffd46e' if (i - x) + (j - y) < 12 else '#e79f45')
    a.rect(x + 4, y, 1, 11, DARKWOOD[2])
    a.rect(x, y + 5, 9, 1, DARKWOOD[2])
    for sx in (x - 5, x + 10):
        a.planks(sx, y - 1, 4, 13, shutter, 3)
    if box:
        a.rect(x - 2, y + 12, 13, 3, lambda i, j: WOOD[4 if j == y + 12 else 2])
        for i in range(x - 2, x + 11):
            c = SNOW[4] if snow else ['#e8628f', '#5c9648', '#efc04a', '#4d8a42'][int(h2(i, y, 4) * 4)]
            a.set(i, y + 11, c)
            if i % 3 == 0:
                a.set(i, y + 10, c)


def door(a, x, bottom, colour):
    t = ramp(colour)
    a.rect(x - 2, bottom - 31, 20, 31, DARKWOOD[1])
    a.rect(x - 1, bottom - 30, 18, 1, WOOD[4])
    a.planks(x, bottom - 28, 16, 28, t, 4, vertical=True)
    for y in (bottom - 24, bottom - 8):
        a.rect(x, y, 9, 2, lambda i, j: IRON[4 if j == y else 1])
    a.rect(x + 12, bottom - 15, 2, 3, GOLD[4])
    a.set(x + 13, bottom - 13, GOLD[1])


def shingles(a, pts, t, top, bottom, seed, snow=False, moss=False):
    moss_t = ramp('#6f8a3c')

    def c(i, j):
        row = (j - top) // 5
        ox = i + (4 if row % 2 else 0)
        col, u, v = ox // 8, ox % 8, (j - top) % 5
        if snow and j < top + (bottom - top) * .42 + (noise(i / 5, 1, seed) - .5) * 16:
            return SNOW[5 if noise(i / 9, j / 6, seed) > .45 else 4]
        tone = 3.2 + (h2(col, row, seed) - .5) * 1.5 - (i - a.w / 2) / a.w * 1.2 - (row * 5) / (bottom - top) * .7
        if v == 4:
            tone -= 2.1
        elif v == 0:
            tone -= 1
        if u == 7:
            tone -= 1.5
        if u == 0 or v == 3:
            tone += .5
        if moss and noise(i / 7, j / 6, seed + 9) > .6:
            return moss_t[max(0, min(5, round(tone)))]
        return t[max(0, min(5, round(tone)))]
    a.poly(pts, c)


def plaster(t, x0, w, y0, seed):
    def c(i, j):
        tone = 4 if noise(i / 7, j / 5, seed) > .4 else 3
        if j < y0 + 5:
            tone = 1 if j < y0 + 3 else 2
        if i > x0 + w - 8:
            tone -= 1
        return t[max(0, tone)]
    return c


def cottage(roof, wall, timber='#6b4530', door_c='#8a5a34', snow=False, moss=False, seed=1):
    a = Art(88, 94)
    B = 94
    rt, wt, tt = ramp(roof), ramp(wall), ramp(timber)
    a.rect(10, 56, 68, B - 56, plaster(wt, 10, 68, 58, seed))
    a.stones(10, B - 7, 68, 7, STONE, 8, 4, seed)
    for x in (10, 32, 53, 75):
        a.rect(x, 56, 3, B - 63, lambda i, j: tt[4 if i == x else 2 if i == x + 1 else 1])
    a.rect(10, 85, 68, 2, lambda i, j: tt[4 if j == 85 else 1])
    window(a, 18, 66, rt, snow)
    window(a, 61, 66, rt, snow)
    door(a, 36, B, door_c)
    a.outline()
    # chimney
    ch = Art(88, 94)
    ch.stones(61, 5, 11, 24, STONE, 5, 4, seed + 2)
    ch.rect(60, 3, 13, 3, lambda i, j: SNOW[5] if snow else STONE[5 if j == 3 else 2])
    ch.outline()
    a.paste(ch)
    # roof
    r = Art(88, 94)
    shingles(r, [(16, 14), (72, 14), (85, 60), (3, 60)], rt, 14, 60, seed, snow, moss)
    r.rect(15, 13, 58, 3, lambda i, j: (SNOW if snow else rt)[5 if j == 13 else 4 if j == 14 else 2])
    r.rect(3, 59, 82, 3, lambda i, j: tt[4 if j == 59 else 2 if j == 60 else 0])
    if snow:
        r.rect(2, 56, 84, 4, lambda i, j: SNOW[5] if j < 58 + noise(i / 4, 3, seed) * 3 else SNOW[3])
        for x in range(6, 84, 5):
            for k in range(int(h2(x, 1, seed) * 6)):
                r.set(x, 62 + k, SNOW[4 if k < 3 else 2])
    r.outline()
    a.paste(r)
    return a.image((44, B - 1, 43, 4))


def chapel():
    a = Art(88, 124)
    B = 124
    rt, st = ramp('#6a589a'), ramp('#a8a3b0')
    a.stones(8, 84, 72, 40, st, 9, 6, 3)
    a.rect(8, 84, 72, 6, lambda i, j: st[1 if j < 88 else 2])
    glass = ['#7ad0e8', '#e8628f', '#efc04a', '#8a6fe0']
    for x in (15, 64):
        a.rect(x - 1, 95, 11, 20, st[1])
        a.poly([(x, 100), (x + 4.5, 95), (x + 9, 100), (x + 9, 114), (x, 114)],
               lambda i, j: IRON[1] if (i - x) % 4 == 3 or (j - 95) % 5 == 4 else glass[int(h2((i - x) // 4, (j - 95) // 5, 8) * 4)])
    a.outline()
    r = Art(88, 124)
    shingles(r, [(14, 48), (74, 48), (85, 88), (3, 88)], rt, 48, 88, 5)
    r.rect(3, 87, 82, 3, lambda i, j: DARKWOOD[4 if j == 87 else 1])
    r.outline()
    a.paste(r)
    tw = Art(88, 124)
    tw.stones(29, 38, 30, B - 38, ramp('#b9b4bf'), 9, 6, 7)
    tw.rect(29, 38, 30, 5, lambda i, j: st[1 if j < 41 else 2])
    tw.rect(55, 43, 4, B - 43, lambda i, j: mix(tw.px[i, j], '#2b2545', .3))
    tw.poly([(37, 52), (44, 45), (51, 52), (51, 64), (37, 64)], '#1d1930')
    tw.ball(44, 57, 4.5, 4.5, GOLD)
    tw.rect(39, 60, 10, 2, GOLD[2])
    tw.rect(43, 62, 2, 2, GOLD[1])
    tw.ball(44, 78, 7, 7, [st[1]])
    tw.ball(44, 78, 5.6, 5.6, ['#8a6fe0', '#7ad0e8', '#efc04a', '#fff0ae'])
    tw.rect(43, 72, 2, 12, st[1])
    tw.rect(38, 77, 12, 2, st[1])
    door(tw, 36, B, '#6b4a78')
    tw.outline()
    a.paste(tw)
    sp = Art(88, 124)
    shingles(sp, [(43, 5), (45, 5), (63, 42), (25, 42)], rt, 5, 42, 6)
    sp.rect(43, 0, 2, 7, GOLD[4])
    sp.rect(41, 2, 6, 2, GOLD[3])
    sp.outline()
    a.paste(sp)
    return a.image((44, B - 1, 43, 4))


# ------------------------------------------------------------------ village props


def well():
    a = Art(32, 40)
    a.ball(16, 29, 13, 8, [STONE[2], STONE[3], STONE[4]])
    a.stones(3, 28, 26, 9, STONE, 7, 5, 2)
    a.ball(16, 27, 10, 5, [STONE[0]])
    a.ball(16, 28, 9, 4, ['#1b3a5c', '#28567f', '#4d8fb8'])
    for x in (4, 25):
        a.rect(x, 9, 3, 20, lambda i, j: WOOD[4 - (i - x)])
    a.rect(15, 11, 1, 11, '#c9b48a')
    a.box(13, 20, 6, 5, WOOD)
    a.outline()
    r = Art(32, 40)
    shingles(r, [(9, 1), (23, 1), (30, 12), (2, 12)], ramp('#a5433f'), 1, 12, 3)
    r.outline()
    a.paste(r)
    return a.image((16, 36.5, 15, 3))


def lamp():
    a = Art(16, 44)
    a.rect(7, 12, 2, 29, lambda i, j: IRON[4 if i == 7 else 2])
    a.box(5, 39, 6, 3, IRON)
    a.rect(4, 11, 8, 2, IRON[3])
    a.rect(4, 3, 8, 8, lambda i, j: '#fff3b8' if abs(i - 7.5) + abs(j - 7) < 3 else '#ffcf5e')
    a.rect(4, 3, 1, 8, IRON[2])
    a.rect(11, 3, 1, 8, IRON[1])
    a.poly([(8, 0), (13, 4), (3, 4)], IRON[3])
    a.outline()
    return a.image((8, 41.5, 6, 2))


def barrel():
    a = Art(18, 22)
    a.rect(2, 3, 14, 17, lambda i, j: WOOD[max(0, 4 - (i - 2) // 4 - ((i - 2) % 4 == 3))] if not (i in (2, 15) and j in (3, 4, 18, 19)) else None)
    for y in (6, 15):
        a.rect(2, y, 14, 2, lambda i, j: IRON[max(1, 5 - (i - 2) // 3)])
    a.ball(9, 4, 6.6, 2.6, [WOOD[2], WOOD[4]])
    a.outline()
    return a.image((9, 19.6, 8.6, 2.3))


def sign():
    a = Art(22, 24)
    a.rect(10, 13, 3, 10, lambda i, j: DARKWOOD[4 - (i - 10)])
    a.planks(2, 3, 18, 11, WOOD, 5)
    for y, w in ((5, 12), (8, 9), (11, 11)):
        a.rect(5, y, w, 1, DARKWOOD[1])
    a.outline()
    return a.image((11, 22, 7, 1.8))


def gate():
    a = Art(16, 18)
    a.planks(0, 2, 16, 15, WOOD, 4, vertical=True)
    for y in (5, 12):
        a.rect(0, y, 16, 2, lambda i, j: IRON[4 if j == y else 1])
    for x in range(1, 16, 4):
        a.set(x, 1, WOOD[4])
        a.set(x + 1, 1, WOOD[3])
    return a.image()


def crypt_door():
    a = Art(44, 46)
    st = ramp('#77738c')
    a.stones(1, 8, 42, 37, st, 8, 6, 4)
    a.ball(22, 25, 13, 14, ['#0e0b18'])
    a.rect(9, 25, 26, 20, '#0e0b18')
    for k in range(5):
        a.rect(10 + k * 1.5, 41 - k * 4, 24 - k * 3, 3, lambda i, j: st[max(0, 3 - k // 2 - (0 if j == 41 - k * 4 else 1))])
    a.box(0, 4, 44, 5, st)
    a.poly([(12, 4), (22, 0), (32, 4)], st[4])
    a.ball(22, 9, 3.4, 3.4, ramp('#8a6fe0'))
    a.outline()
    return a.image((22, 44, 22, 2))


# ------------------------------------------------------------------ tiles


def tile_water(f):
    a = Art(16, 16)
    t = ['#20507a', '#245781', '#295f8a', '#3f7fa3']

    def c(i, j):
        w = math.sin((i + f * 4) * math.tau / 16 + math.sin(j * math.tau / 8) * 1.3) + math.sin((j * 2 + i) * math.tau / 16 - f * math.tau / 4)
        return t[0 if w < -1.25 else 1 if w < .1 else 2]
    a.rect(0, 0, 16, 16, c)
    for x, y, n in ((2, 3, 4), (9, 11, 3)):
        d = (f + x) % 4
        for k in range(n - (1 if d == 3 else 0)):
            a.set((x + k + (d % 2)) % 16, y + (1 if k in (0, n - 1) else 0), t[3])
    return a.image()


def ruin_floor():
    a = Art(16, 16)
    t = ramp('#7b8078')
    a.stones(0, 0, 16, 16, t, 8, 8, 6)
    for x, y in ((3, 7), (4, 7), (11, 15), (12, 15), (15, 3), (7, 12)):
        a.set(x, y, '#5c7f45')
    return a.image()


def ruin_wall():
    a = Art(16, 16)
    t = ramp('#6d7270')
    a.stones(0, 0, 16, 16, t, 8, 5, 9)
    a.rect(0, 15, 16, 1, t[0])
    a.rect(0, 0, 16, 3, lambda i, j: ramp('#5f8a45')[4 if j == 0 else 3 if j == 1 else 2] if j < 1 + h2(i, 2, 3) * 3 else None)
    return a.image()


def bridge():
    a = Art(16, 16)
    a.planks(0, 0, 16, 16, WOOD, 4, vertical=True, seed=4)
    for y in (0, 14):
        a.rect(0, y, 16, 2, lambda i, j: DARKWOOD[4 if j == y else 1])
    return a.image()


def wood_floor():
    a = Art(16, 16)
    t = ramp('#8d6340')
    a.planks(0, 0, 16, 16, [t[1], t[2], t[2], t[3], t[3], t[4]], 4, seed=2)
    for y, x in ((0, 5), (4, 12), (8, 3), (12, 9)):
        a.rect(x, y, 1, 3, t[1])
    return a.image()


def stone_floor():
    a = Art(16, 16)
    t = ramp('#77747f')
    a.stones(0, 0, 16, 16, [t[1], t[2], t[2], t[3], t[3], t[4]], 8, 8, 5)
    return a.image()


def inner_wall():
    a = Art(16, 32)
    t = ramp('#cdb68c')
    a.rect(0, 0, 16, 32, plaster(t, -99, 999, 1, 3))
    a.rect(0, 0, 16, 4, lambda i, j: DARKWOOD[4 if j == 0 else 3 if j < 3 else 0])
    a.planks(0, 21, 16, 10, WOOD, 4, vertical=True)
    a.rect(0, 20, 16, 2, lambda i, j: WOOD[5 if j == 20 else 1])
    a.rect(0, 31, 16, 1, DARKWOOD[0])
    a.rect(7, 4, 2, 16, lambda i, j: DARKWOOD[4 if i == 7 else 1])
    return a.image()


# ------------------------------------------------------------------ furniture


def bed():
    a = Art(26, 40)
    red = ramp('#b04a4e')
    a.box(1, 1, 24, 11, DARKWOOD)
    a.rect(2, 10, 22, 26, SNOW[3])
    a.ball(13, 13, 9, 4.5, SNOW[2:])
    a.rect(2, 18, 22, 18, lambda i, j: red[1] if j > 34 else red[5] if j < 20 else red[4 if (i + j) % 8 == 0 or (i - j) % 8 == 0 else 3 if i < 18 else 2])
    a.box(1, 35, 24, 4, DARKWOOD)
    a.outline()
    return a.image()


def table():
    a = Art(34, 26)
    for x in (3, 27):
        a.rect(x, 14, 4, 11, lambda i, j: WOOD[3 - (i - x) // 2])
    a.planks(1, 4, 32, 11, WOOD, 4)
    a.rect(1, 14, 32, 3, lambda i, j: WOOD[2 if j == 14 else 1])
    a.outline()
    p = Art(34, 26)
    p.ball(12, 7, 5, 3, ramp('#c9c2d4'))
    p.ball(12, 6, 3.4, 1.8, ramp('#c86a3a'))
    p.box(21, 3, 5, 6, ramp('#5a86b8'))
    p.outline()
    a.paste(p)
    return a.image((17, 24, 16, 2))


def shelf():
    a = Art(26, 36)
    a.box(1, 1, 24, 34, DARKWOOD)
    a.rect(3, 4, 20, 29, DARKWOOD[0])
    books = [ramp(c) for c in ('#b04a4e', '#4a74b0', '#5c9648', '#e2b448', '#8a5ab0')]
    for row in range(3):
        y, x = 4 + row * 10, 3
        while x < 21:
            w, t, h = 2 + int(h2(x, row) * 2), books[int(h2(x, row, 2) * 5)], 6 + int(h2(x, row, 5) * 3)
            a.rect(x, y + 8 - h, w, h, lambda i, j: t[4 if i == x else 2])
            x += w + (1 if h2(x, row, 7) > .8 else 0)
        a.rect(3, y + 8, 20, 2, lambda i, j: WOOD[4 if j == y + 8 else 1])
    a.outline()
    return a.image()


def hearth(f):
    a = Art(36, 42)
    a.stones(2, 8, 32, 33, STONE, 8, 6, 4)
    a.stones(8, 0, 20, 9, STONE, 7, 5, 6)
    a.box(0, 13, 36, 4, WOOD)
    a.ball(18, 27, 10, 8, ['#140e14'])
    a.rect(8, 27, 20, 14, '#140e14')
    for k, (c, w, h) in enumerate((('#c23a20', 8, 13), ('#f07a2a', 6, 10), ('#ffc84a', 4, 6), ('#fff3b8', 2, 3))):
        for x in range(-w, w + 1):
            top = h * (1 - (abs(x) / (w + 1)) ** 1.5) * (.75 + .5 * h2(x // 2, f, k))
            a.rect(18 + x, 38 - top, 1, top, c)
    a.rect(11, 37, 14, 3, lambda i, j: DARKWOOD[3 if j == 37 else 1])
    a.outline()
    return a.image()


def anvil():
    a = Art(26, 20)
    a.box(6, 13, 14, 6, DARKWOOD)
    a.rect(9, 8, 8, 6, lambda i, j: IRON[3 - (i - 9) // 4])
    a.box(3, 3, 18, 6, IRON)
    a.poly([(20, 3), (25.5, 4), (20, 8)], IRON[3])
    a.outline()
    return a.image((13, 18, 11, 2))


def rug():
    a = Art(48, 28)
    r, g = ramp('#94384a'), GOLD

    def c(i, j):
        d = min(i - 1, 46 - i, j - 1, 26 - j)
        if d in (2, 3):
            return g[3 if d == 2 else 2]
        q = abs(i - 23.5) / 2 + abs(j - 13.5)
        return g[3] if 6 < q < 8 else r[4] if q <= 6 and int(q) % 3 == 0 else r[3 if (i + j) % 2 else 2]
    a.rect(1, 1, 46, 26, c)
    return a.image()


def plant():
    a = Art(20, 30)
    foliage(a, 10, 11, 8, 9, ramp('#4f8a48'), 5, 3.4)
    a.outline('#14241c')
    p = Art(20, 30)
    p.poly([(5, 19), (15, 19), (13.5, 29), (6.5, 29)], lambda i, j: ramp('#b4663e')[4 - (i - 5) // 3])
    p.rect(4, 18, 12, 2, ramp('#b4663e')[4])
    p.outline()
    a.paste(p)
    return a.image()


def counter():
    a = Art(50, 28)
    a.planks(1, 10, 48, 17, DARKWOOD, 6, vertical=True)
    a.box(0, 6, 50, 5, WOOD)
    a.outline()
    p = Art(50, 28)
    for x, c in ((8, '#5c9648'), (14, '#b04a4e')):
        t = ramp(c)
        p.rect(x, 1, 2, 3, t[3])
        p.rect(x - 1, 3, 4, 5, lambda i, j: t[4 if i < x else 2])
    p.ball(38, 6, 5, 3, ramp('#d29a52'))
    p.outline()
    a.paste(p)
    return a.image()


def altar_small():
    a = Art(36, 30)
    t = ramp('#a3a4bd')
    a.stones(3, 13, 30, 16, t, 10, 7, 2)
    a.box(1, 10, 34, 5, t)
    a.rect(13, 10, 10, 13, lambda i, j: ramp('#6a589a')[4 if i == 13 else 3])
    a.outline()
    p = Art(36, 30)
    for x in (6, 29):
        p.rect(x - 1, 4, 3, 6, SNOW[4])
        p.rect(x, 1, 1, 3, GOLD[5])
    p.ball(18, 6, 4.5, 4.5, GOLD)
    p.outline()
    a.paste(p)
    return a.image()


def crystal_ball():
    a = Art(22, 28)
    a.rect(2, 15, 18, 12, lambda i, j: ramp('#6a3f8c')[4 if (i // 3) % 2 else 2])
    a.rect(1, 14, 20, 3, ramp('#8a5ab0')[4])
    a.box(7, 11, 8, 4, GOLD)
    a.ball(11, 7, 6, 6, ramp('#8f7be0'))
    a.set(9, 4, '#ffffff')
    a.set(8, 5, '#ffffff')
    a.outline()
    return a.image()


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.png'):
        old.unlink()
    for theme, leaf, shrub, vines in (('green', '#4f8f43', '#5a9a4a', False), ('moss', '#5d7a3c', '#66803f', True), ('jungle', '#3d7a45', '#4c8a48', True)):
        for v in range(2):
            save(f'tree-{theme}-{v}', tree(leaf, 11 + v * 7 + len(theme), vines))
            save(f'bush-{theme}-{v}', bush(shrub, 5 + v * 9 + len(theme), ramp('#d8506a')[3:5] if v and theme != 'jungle' else None))
    for v in range(2):
        save(f'tree-snow-{v}', pine(3 + v))
        save(f'bush-snow-{v}', bush('#c3d2e8', 4 + v))
    save('prop-fern', fern('#5a9a4a', 1))
    save('prop-flowers', flowers(3))
    save('house-red', cottage('#b34a42', '#e6d3aa', seed=1))
    save('house-blue', cottage('#4a74b0', '#e8dabb', door_c='#5f6f8c', seed=2))
    save('house-green', cottage('#5a9148', '#dfcfa6', seed=3))
    save('house-moss', cottage('#7c6a4a', '#b3a585', timber='#544434', moss=True, seed=4))
    save('house-chapel', chapel())
    save('house-snow', cottage('#845840', '#d2ba94', snow=True, seed=5))
    save('house-snowblue', cottage('#4f7aa2', '#dccdac', snow=True, seed=6))
    save('prop-well', well())
    save('prop-lamp', lamp())
    save('prop-barrel', barrel())
    save('prop-sign', sign())
    save('prop-gate', gate())
    save('prop-crypt-door', crypt_door())
    save('tile-water', *[tile_water(f) for f in range(4)])
    save('tile-ruin-floor', ruin_floor())
    save('tile-wall', ruin_wall())
    save('tile-bridge', bridge())
    save('tile-wood', wood_floor())
    save('tile-stonefloor', stone_floor())
    save('tile-inner-wall', inner_wall())
    save('prop-bed', bed())
    save('prop-table', table())
    save('prop-shelf', shelf())
    save('prop-hearth', hearth(0), hearth(1), hearth(2))
    save('prop-anvil', anvil())
    save('prop-rug', rug())
    save('prop-plant', plant())
    save('prop-counter', counter())
    save('prop-altar-small', altar_small())
    save('prop-crystalball', crystal_ball())
    print(len(list(OUT.glob('*.png'))), 'images in', OUT)

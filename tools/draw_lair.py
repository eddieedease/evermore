#!/usr/bin/env python3
"""Draws Thraxx and the Spider Lair: python3 tools/draw_lair.py (needs Pillow).

Written to src/assets/lair/<texture key>.png, or <key>.<n>.png for n frames side
by side. Thraxx is assembled from these parts in src/entities/SpiderBoss.ts.
"""
import math
import random
from pathlib import Path
from PIL import Image
from pixelkit import Frame, ramp

OUT = Path(__file__).resolve().parent.parent / 'src/assets/lair'
C = {'o': '#120c1a', 'w': '#ffffff', 'k': '#0c0712', 'r': '#ff3b30', 'R': '#9c1626', 'y': '#ffe36e', 'a': '#ff9a2e',
     'm': '#3a0a1e', 'M': '#5e1230', 'n': '#84203e', 's': '#cfc8e6', 'S': '#8f86b0', 'g': '#5df0c8'}
SHELL = ramp('shell', '#5f3a78', C)
PLATE = ramp('plate', '#8a5290', C)
LEG = ramp('leg', '#50326a', C)
BONE = ramp('bone', '#dccfae', C)
AMBER = ramp('amber', '#e08a34', C)
HEART = ramp('heart', '#dd2c4c', C)
ROCK = ramp('rock', '#5e5272', C)
SILK = ramp('silk', '#cdc8dc', C)
TEAL = ramp('teal', '#35b8a4', C)
STONE = ramp('stone', '#7d8088', C)


class Art(Frame):
    """A w x h picture; shapes only visit the pixels they can cover."""

    def __init__(self, w, h):
        super().__init__(C, max(w, h), 0)
        self.w, self.h, self.box = w, h, None

    def shape(self, inside, ramp, box=None):
        x0, y0, x1, y1 = box or (0, 0, self.w, self.h)
        for y in range(max(0, int(y0)), min(self.h, int(y1) + 1)):
            for x in range(max(0, int(x0)), min(self.w, int(x1) + 1)):
                n = inside(x + .5, y + .5)
                if n is None:
                    continue
                light = -.5 * n[0] - .68 * n[1] + .53 * math.sqrt(max(0, 1 - n[0] ** 2 - n[1] ** 2))
                self.px[x, y] = ramp[0 if light < -.12 else 1 if light < .3 else 2 if light < .72 else 3 if light < .93 else 4]

    def ellipse(self, cx, cy, rx, ry, ramp):
        def f(x, y):
            a, b = (x - cx) / rx, (y - cy) / ry
            return (a, b) if a * a + b * b <= 1 else None
        self.shape(f, ramp, (cx - rx, cy - ry, cx + rx, cy + ry))

    def block(self, cx, cy, rx, ry, ramp):
        def f(x, y):
            a, b = (x - cx) / rx, (y - cy) / ry
            return (a ** 3 * .85, b ** 3 * .85) if a ** 4 + b ** 4 <= 1 else None
        self.shape(f, ramp, (cx - rx, cy - ry, cx + rx, cy + ry))

    def limb(self, pts, r0, r1, ramp):
        base = Frame.limb
        r = max(r0, r1) + 1
        box = (min(p[0] for p in pts) - r, min(p[1] for p in pts) - r, max(p[0] for p in pts) + r, max(p[1] for p in pts) + r)
        plain, self.shape = self.shape, lambda f, t: Art.shape(self, f, t, box)
        base(self, pts, r0, r1, ramp)
        del self.shape

    def spike(self, base, tip, width, t=BONE):
        self.limb([base, tip], width, .5, t)

    def add(self, draw, outline=True):
        part = Art(self.w, self.h)
        draw(part)
        if outline:
            part.outline()
        self.px.update(part.px)

    def dot(self, ch, x, y, w=1, h=1):
        for j in range(h):
            for i in range(w):
                self.px[round(x) + i, round(y) + j] = ch

    def line(self, ch, a, b, over=True):
        n = max(1, round(max(abs(b[0] - a[0]), abs(b[1] - a[1]))))
        for i in range(n + 1):
            p = (round(a[0] + (b[0] - a[0]) * i / n), round(a[1] + (b[1] - a[1]) * i / n))
            if over or p in self.px:
                self.px[p] = ch

    def image(self, shadow=None):
        img = Image.new('RGBA', (self.w, self.h))
        if shadow:
            cx, cy, rx, ry = shadow
            for y in range(self.h):
                for x in range(self.w):
                    if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - cy) / ry) ** 2 <= 1:
                        img.putpixel((x, y), (6, 4, 14, 100))
        for (x, y), ch in self.px.items():
            if 0 <= x < self.w and 0 <= y < self.h:
                h = C[ch]
                img.putpixel((x, y), tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,))
        return img


def save(key, *frames):
    w, h = frames[0].size
    im = Image.new('RGBA', (w * len(frames), h))
    for i, f in enumerate(frames):
        im.paste(f, (i * w, 0))
    im.save(OUT / (f'{key}.png' if len(frames) == 1 else f'{key}.{len(frames)}.png'), optimize=True)


# ---------------------------------------------------------------- Thraxx

def crack(f, pts):
    for a, b in zip(pts, pts[1:]):
        f.line('R', (a[0] + 1, a[1]), (b[0] + 1, b[1]), over=False)
        f.line('a', a, b, over=False)


def shell(step, cracked):
    """Body and hind legs, 256x128. The heart goes at (128, 74)."""
    f = Art(256, 128)
    cx, t = 128, step * math.pi / 2
    legs = [((34, 46), (72, 11), (107, 56)), ((38, 60), (84, 34), (120, 92)), ((36, 76), (70, 56), (99, 121))]
    for i, (hip, knee, foot) in enumerate(legs):
        for side in (-1, 1):
            up = math.sin(t + i * 2.1 + (side > 0) * 1.6) * 2.2
            H = (cx + side * hip[0], hip[1])
            K = (cx + side * (knee[0] + up * .5), knee[1] + up)
            F = (cx + side * (foot[0] + up * .4), foot[1])
            f.add(lambda p: p.limb([K, ((K[0] + F[0]) / 2 + side * 5, (K[1] + F[1]) / 2 - 3), F], 5.4, 1.4, LEG))
            f.add(lambda p: p.spike((F[0] - side * 1.5, F[1] - 9), F, 2.4))
            f.add(lambda p: p.limb([H, K], 7.5, 5.6, LEG))
            for k in (.35, .68):  # armour bands
                bx, by = H[0] + (K[0] - H[0]) * k, H[1] + (K[1] - H[1]) * k
                f.add(lambda p: p.ellipse(bx, by, 7 - k * 1.5, 6.6 - k * 1.5, PLATE))
            f.add(lambda p: p.spike((K[0], K[1] - 2), (K[0] + side * 5, K[1] - 13), 3))
            f.add(lambda p: p.ellipse(K[0], K[1], 6.4, 6, PLATE))

    # abdomen looming behind, with a crown of spikes
    for i in range(-4, 5):
        a = math.radians(-90 + i * 19)
        f.add(lambda p: p.spike((cx + math.cos(a) * 54, 37 + math.sin(a) * 26), (cx + math.cos(a) * 68, 38 + math.sin(a) * 37), 4))
    f.add(lambda p: p.ellipse(cx, 36, 60, 31, SHELL))
    for r in (.8, .58):  # segment ridges
        for i in range(160):
            a = math.pi + math.pi * i / 159
            x, y = round(cx + math.cos(a) * 60 * r), round(40 + math.sin(a) * 31 * r)
            f.px[x, y] = SHELL[0]
            f.px[x, y + 1] = SHELL[4 if i < 90 else 3]
    for side in (-1, 1):  # false eyes, to look even bigger
        f.add(lambda p: p.ellipse(cx + side * 34, 25, 9, 6, AMBER))
        f.add(lambda p: p.ellipse(cx + side * 33, 26, 4, 3.6, [SHELL[0]] * 5))
        f.add(lambda p: p.ellipse(cx + side * 51, 37, 4, 5, AMBER))

    # armoured chest around a hollow
    f.add(lambda p: p.ellipse(cx, 78, 46, 38, SHELL))
    for i, (px_, py, rx, ry) in enumerate(((37, 98, 13, 11), (43, 80, 12, 12), (37, 61, 14, 11))):
        for side in (-1, 1):
            f.add(lambda p: p.spike((cx + side * (px_ + 5), py), (cx + side * (px_ + 20), py + 5 - i * 2), 4))
            f.add(lambda p: p.ellipse(cx + side * px_, py, rx, ry, PLATE))
    f.add(lambda p: p.ellipse(cx, 107, 27, 9, PLATE))
    for i in range(-2, 3):
        f.dot(SHELL[0], cx + i * 9, 101, 1, 11)
    f.add(lambda p: p.ellipse(cx, 76, 32, 28, ['M', 'M', 'n', 'n', 'n']))
    f.ellipse(cx, 77, 28, 24.5, ['m', 'm', 'm', 'M', 'M'])
    f.ellipse(cx, 78, 23, 20, ['k', 'k', 'k', 'm', 'm'])
    for i in range(12):  # sinews
        a = i * math.tau / 12 + .2
        f.line('n', (cx + math.cos(a) * 28, 76 + math.sin(a) * 24), (cx + math.cos(a + .2) * 17, 76 + math.sin(a + .2) * 14))
    if cracked:
        crack(f, [(82, 20), (88, 27), (85, 33), (93, 40), (91, 47)])
        crack(f, [(170, 12), (165, 20), (171, 27), (166, 36)])
        crack(f, [(80, 74), (87, 79), (84, 86), (91, 92)])
        crack(f, [(175, 55), (168, 60), (171, 68), (164, 74)])
        crack(f, [(112, 105), (118, 109), (126, 106), (133, 111)])
    return f.image()


def head(mood, furious):
    """64x56, hanging over the top of the chest; mood: calm, roar, hurt or sleep."""
    f = Art(64, 56)
    cx, gape = 32, 5 if mood == 'roar' else 0
    for side in (-1, 1):
        f.add(lambda p: p.limb([(cx + side * 10, 27), (cx + side * (17 + gape), 36), (cx + side * (13 + gape), 46)], 5, 3, PLATE))
        f.add(lambda p: p.limb([(cx + side * (14 + gape), 41), (cx + side * (14 + gape), 47), (cx + side * (8 + gape), 54)], 2.8, .6, BONE))
    f.add(lambda p: p.ellipse(cx, 32, 9, 6 + gape * .8, ['m', 'm', 'M', 'M', 'n']))
    if mood == 'roar':
        f.ellipse(cx, 35, 5.5, 5.5, ['k', 'k', 'k', 'k', 'm'])
        for x in (-5, -2, 2, 5):
            f.dot(BONE[3], cx + x - .5, 30, 1, 3)
    for side in (-1, 1):
        f.add(lambda p: p.spike((cx + side * 15, 13), (cx + side * 26, 3), 4))
        f.add(lambda p: p.spike((cx + side * 6, 9), (cx + side * 9, 0), 3))
    f.add(lambda p: p.ellipse(cx, 20, 21, 13, PLATE))
    f.add(lambda p: p.limb([(cx - 15, 15), (cx, 11), (cx + 15, 15)], 4, 4, SHELL))
    f.dot(SHELL[0], cx, 8, 1, 9)
    glow, dark = ('y', 'a') if furious else ('r', 'R')
    for side in (-1, 1):
        for dx, dy, r in ((5.5, 21, 3.4), (13, 19, 2.6), (3, 27, 1.5), (9.5, 26.5, 1.7)):
            x, y = cx + side * dx, dy
            f.ellipse(x, y, r + .9, r + .9, ['o'] * 5)
            if mood in ('sleep', 'hurt') and r > 2:
                f.dot(dark if mood == 'hurt' else SHELL[4], x - r + .5, y, round(r * 2 - 1))
            elif mood != 'sleep':
                f.ellipse(x, y, r, r, [dark, dark, glow, glow, 'w'])
                if r > 2:
                    f.dot('k', x - .5 + side * -.5, y - 1, 1, 3)
        # angry brow
        if mood in ('calm', 'roar'):
            f.line('o', (cx + side * 2, 18), (cx + side * 17, 13))
            f.line(SHELL[2], (cx + side * 2, 17), (cx + side * 17, 12))
    if furious:
        crack(f, [(20, 9), (24, 13), (22, 17)])
        crack(f, [(46, 14), (43, 19), (47, 24)])
    return f.image()


def rib():
    """Left half of the ribcage, 38x46; the seam is on the right."""
    f = Art(38, 46)
    f.add(lambda p: p.limb([(5, 5), (3, 23), (6, 41)], 3.4, 3.4, PLATE))
    for i, y in enumerate((38, 28.5, 19, 9.5)):
        reach = (29, 32, 32, 30)[i]
        f.add(lambda p: p.limb([(4, y - 1), (13, y - 4), (24, y - 3), (reach, y + 1)], 3.5, 2.4, BONE))
        f.dot(BONE[1], 11, y - 1, 2)
        f.dot(BONE[1], 20, y, 1)
    f.add(lambda p: p.block(33.5, 23, 3, 19, BONE))
    for y in (13, 23, 33):
        f.dot(BONE[0], 31, y, 5)
    return f.image()


def heart(beat):
    f = Art(32, 34)
    k = [0, 1.2, .4][beat]
    f.add(lambda p: (p.limb([(13, 11), (11, 5), (6, 3)], 2.6, 2, HEART), p.limb([(18, 11), (20, 4)], 2.8, 2.4, AMBER)))
    f.add(lambda p: (p.ellipse(11, 15, 7 + k, 6.6 + k, HEART), p.ellipse(20, 15, 7.4 + k, 6.8 + k, HEART),
                     p.limb([(15.5, 18), (18, 25 + k)], 10.5 + k, 5, HEART)))
    for a, b in (((16, 12), (15, 19)), ((15, 19), (18, 25)), ((15, 18), (10, 22)), ((17, 21), (22, 19))):
        f.line('R', a, b)
    f.dot('w', 8, 11, 3, 2)
    f.dot('w', 7, 13, 1, 2)
    f.dot(HEART[4], 19, 11, 3)
    if beat == 1:
        f.dot('y', 14, 15, 2, 2)
    return f.image()


def claw(shut):
    """48x64 for the left side; elbow at the top, points 24 below the anchor at y=40."""
    f = Art(48, 64)
    s = 5 if shut else 0
    f.add(lambda p: p.limb([(17, 30), (9 + s, 43), (17 + s, 62)], 5.6, .8, BONE))
    f.add(lambda p: p.limb([(29, 30), (39 - s, 43), (30 - s, 62)], 6.4, .8, BONE))
    for x, y in ((14 + s, 47), (33 - s, 46), (32 - s, 52)):  # saw teeth
        f.add(lambda p: p.spike((x, y), (x + (4 if x < 24 else -4), y + 2), 1.6))
    f.add(lambda p: p.spike((12, 22), (2, 16), 4))
    f.add(lambda p: p.spike((36, 24), (46, 20), 4))
    f.add(lambda p: p.limb([(24, 8), (24, 26)], 9, 11.5, SHELL))
    f.add(lambda p: p.ellipse(24, 28, 14, 8.5, PLATE))
    f.add(lambda p: p.ellipse(24, 17, 11, 6.6, PLATE))
    f.add(lambda p: p.ellipse(24, 8, 9, 6.6, PLATE))
    f.add(lambda p: p.ellipse(24, 28, 4.4, 3.2, AMBER))
    return f.image()


def arm():
    f = Art(20, 20)
    f.add(lambda p: p.ellipse(10, 10, 8, 7.6, LEG))
    f.add(lambda p: p.ellipse(10, 8.4, 6, 4.4, PLATE))
    return f.image()


# ---------------------------------------------------------------- the lair

def strand(f, a, b, sag=0.0):
    pts = [(a[0] + (b[0] - a[0]) * i / 10, a[1] + (b[1] - a[1]) * i / 10 + math.sin(math.pi * i / 10) * sag) for i in range(11)]
    for p, q in zip(pts, pts[1:]):
        f.line('s', p, q)


def web_corner():
    f = Art(44, 44)
    ends = [(43, 1), (40, 14), (31, 29), (15, 38), (1, 43)]
    for e in ends:
        strand(f, (0, 0), e)
    for k in (.25, .42, .6, .8):
        ring = [(x * k, y * k) for x, y in ends]
        for a, b in zip(ring, ring[1:]):
            mid = ((a[0] + b[0]) / 2 * .88, (a[1] + b[1]) / 2 * .88)
            f.line('S', a, mid)
            f.line('S', mid, b)
    f.dots('www', [(9, 9), (22, 6), (8, 25)])
    im = f.image()
    im.putalpha(im.getchannel('A').point(lambda a: a * 3 // 4))
    return im


def web_gate():
    """Seals the archway, 4 tiles wide."""
    f = Art(64, 34)
    c = (32, 17)
    ends = [(0, 2), (14, 0), (32, 0), (50, 0), (63, 3), (63, 18), (63, 32), (48, 33), (31, 33), (15, 33), (0, 31), (0, 16)]
    for r0, k in enumerate((.2, .38, .56, .74, .92)):
        ring = [(c[0] + (x - c[0]) * k, c[1] + (y - c[1]) * k) for x, y in ends]
        for a, b in zip(ring, ring[1:] + ring[:1]):
            m = ((a[0] + b[0]) / 2 * .92 + c[0] * .08, (a[1] + b[1]) / 2 * .92 + c[1] * .08)
            f.line('S' if r0 % 2 else 's', a, m)
            f.line('S' if r0 % 2 else 's', m, b)
    for e in ends:
        f.line('w', c, e)
    f.add(lambda p: p.ellipse(47, 22, 5, 6.5, SILK))  # someone's lunch
    f.line('S', (43, 20), (51, 23))
    f.line('S', (43, 24), (51, 20))
    f.add(lambda p: p.ellipse(16, 13, 3, 4, SILK))
    im = f.image()
    return [im.crop((i * 16, 0, i * 16 + 16, 34)) for i in range(4)]


def stalagmite(seed):
    f = Art(28, 40)
    rnd = random.Random(seed)
    for x, h, w in ((8, 15 + rnd.randint(0, 5), 4.4), (21, 12 + rnd.randint(0, 6), 4), (14, 28 + rnd.randint(0, 5), 6.4)):
        f.add(lambda p: p.limb([(x, 34), (x + rnd.randint(-1, 1), 34 - h)], w, .8, ROCK))
        for k in range(4, h - 4, 5):
            f.dot(ROCK[1], x - w * (1 - k / h) * .5, 34 - k, 3)
    return f.image((14, 36, 13, 3))


def mushrooms(seed):
    f = Art(24, 22)
    for x, y, r in ([(7, 11, 4.4), (15, 6, 5.6), (19, 14, 3)] if seed else [(8, 7, 5.6), (17, 11, 4.4)]):
        f.add(lambda p: p.limb([(x, y), (x + .5, 19)], 1.5, 1.8, BONE))

        def cap(px, py):
            a, b = (px - x) / r, (py - y - 1) / (r * .95)
            return (a, b) if a * a + b * b <= 1 and py < y + 1.5 else None
        f.add(lambda p: p.shape(cap, TEAL))
        f.dot('w', x - r * .4, y - r * .5)
        f.dot('g', x + r * .3, y - r * .2, 2)
        f.dot('g', x - r * .6, y + 1, max(2, round(r * 1.2)))
    im = f.image((12, 19.5, 10, 2))
    glow = Image.new('RGBA', im.size)
    for y in range(im.height):
        for x in range(im.width):
            d = math.hypot(x - 12, (y - 11) * 1.1) / 12
            if d < 1:
                glow.putpixel((x, y), (70, 230, 200, int(46 * (1 - d))))
    return Image.alpha_composite(glow, im)


def eggs():
    f = Art(34, 28)
    for x, y, r in ((9, 12, 6), (23, 10, 6.6), (16, 17, 7), (28, 19, 4.6), (6, 21, 4)):
        f.add(lambda p: p.ellipse(x, y, r, r * 1.05, SILK))
        f.dot('S', x - 2, y + 1, 2)
        f.dot('n', x + 1, y + 1, 2, 2)
    for a, b in (((1, 24), (10, 6)), ((32, 25), (24, 4)), ((3, 16), (30, 13))):
        strand(f, a, b, 2)
    return f.image((17, 24, 15, 3))


def bones():
    f = Art(30, 20)
    f.add(lambda p: p.limb([(15, 16), (27, 11)], 1.5, 1.5, BONE))
    f.add(lambda p: (p.ellipse(27, 10, 1.9, 1.9, BONE), p.ellipse(28, 12.4, 1.8, 1.8, BONE)))
    f.add(lambda p: p.limb([(14, 12), (25, 17)], 1.4, 1.4, BONE))
    f.add(lambda p: (p.ellipse(8, 10, 6, 5.4, BONE), p.block(9.5, 15, 3.6, 2, BONE)))
    f.dot('k', 5, 10, 3, 3)
    f.dot('k', 10, 10, 3, 3)
    f.dots('kkk', [(8, 13), (8, 16), (10, 16)])
    return f.image((15, 17, 14, 2.4))


def cocoon():
    f = Art(22, 50)
    f.line('s', (11, 0), (11, 14))
    f.line('S', (11, 0), (4, 6))
    f.line('S', (11, 0), (18, 6))
    f.add(lambda p: p.limb([(11, 16), (11, 26), (11, 40)], 5, 7, SILK))
    for y in range(16, 46, 4):
        f.line('S', (4, y), (18, y - 5), over=False)
        f.line(SILK[4], (4, y - 1), (18, y - 6), over=False)
    return f.image((11, 47, 8, 2))


def stairs():
    """The way back up to the valley, daylight falling on the steps."""
    f = Art(64, 30)
    for k in range(5):
        w, y = 56 - k * 0, 2 + k * 5
        for x in range(4, 4 + w):
            lit = 1 - abs(x - 32) / 34 + k * .06
            for j in range(5):
                t = 4 if j == 0 else 2 if j < 4 else 0
                f.px[x, y + j] = STONE[max(0, min(4, t - (0 if lit > .55 else 1)))]
        for x in range(10 + k * 5, 60, 14):
            f.px[x, y + 2] = f.px[x, y + 3] = STONE[1]
    for x in (0, 56):
        f.add(lambda p: p.block(x + 4, 15, 4, 14.5, STONE))
    return f.image()


def sunbeam():
    im = Image.new('RGBA', (112, 128))
    for y in range(128):
        half = 30 + y * .2
        for x in range(112):
            d = abs(x + .5 - 56 - y * .06) / half
            if d < 1:
                bands = .75 + .25 * math.sin((x - y * .06) * .5)
                a = (1 - d ** 2) * (1 - y / 128) * bands * 120
                im.putpixel((x, y), (255, 240, 176, int(a // 10 * 10)))
    return im


def portal(step):
    im = Image.new('RGBA', (36, 36))
    tones = [(28, 16, 66), (72, 36, 138), (122, 70, 214), (184, 140, 255), (255, 246, 200)]
    for y in range(36):
        for x in range(36):
            dx, dy = x + .5 - 18, y + .5 - 18
            r = math.hypot(dx, dy)
            if r > 16.5:
                continue
            s = math.sin(math.atan2(dy, dx) * 3 + r * .62 - step * math.tau / 4)
            v = 0 if r > 15.2 else max(0, min(4, int(1.4 + s * 1.3 + (1 - r / 16) * 2.6)))
            im.putpixel((x, y), tones[v] + (255,))
    return im


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    save('boss-shell', *[shell(i, c) for c in (False, True) for i in range(4)])
    save('boss-head', *[head(m, c) for c in (False, True) for m in ('calm', 'roar', 'hurt', 'sleep')])
    save('boss-rib', rib())
    save('boss-heart', *[heart(i) for i in range(3)])
    save('boss-claw', claw(False), claw(True))
    save('boss-arm', arm())
    save('prop-web', web_corner())
    save('prop-webgate', *web_gate())
    for i in range(2):
        save(f'prop-stalagmite-{i}', stalagmite(i + 2))
        save(f'prop-mushrooms-{i}', mushrooms(i))
    save('prop-eggs', eggs())
    save('prop-bones', bones())
    save('prop-cocoon', cocoon())
    save('prop-stairs', stairs())
    save('fx-sunbeam', sunbeam())
    save('prop-portal', *[portal(i) for i in range(4)])
    print(len(list(OUT.glob('*.png'))), 'images in', OUT)

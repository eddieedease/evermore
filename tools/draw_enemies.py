#!/usr/bin/env python3
"""Draws the enemies: python3 tools/draw_enemies.py (needs Pillow).

Each enemy is a strip of 8 square frames, src/assets/enemies/enemy-<kind>.8.png,
facing right (the game mirrors it): 0-3 move, 4 wind-up, 5-6 attack, 7 hurt.
The ground is 7 pixels below the middle of the frame, as for the hero.
"""
import math
from pathlib import Path
from PIL import Image
from pixelkit import Frame, ramp

OUT = Path(__file__).resolve().parent.parent / 'src/assets/enemies'
C = {'o': '#14111c', 'w': '#ffffff', 'k': '#1b1426', 'r': '#ff4b3b', 'R': '#a81e2c', 'y': '#ffe36e',
     'c': '#8ff6ff', 'C': '#35b6de', 'm': '#5a1430', 'p': '#ff9aa2', 'g': '#9effe8', 'b': '#efe6cc', 'B': '#b3a68c'}
WALK, WINDUP, ATTACK, HURT = range(4), 4, (5, 6), 7


class Beast(Frame):
    def __init__(self, size):
        super().__init__(C, size, size // 2 + 7)
        self.c = size / 2

    def add(self, draw):
        """Draws a separately outlined part on top."""
        part = Beast(self.size)
        draw(part)
        part.outline()
        self.px.update(part.px)

    def block(self, cx, cy, rx, ry, t):
        """Chunky rounded stone."""
        def f(x, y):
            a, b = (x - cx) / rx, (y - cy) / ry
            return (a ** 3 * .8, b ** 3 * .8) if a ** 4 + b ** 4 <= 1 else None
        self.shape(f, t)

    def tri(self, a, b, d, light, dark):
        """Two-tone spike with its tip at d."""
        def side(p, q, x, y):
            return (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])
        mid = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
        for y in range(self.size):
            for x in range(self.size):
                s = [side(p, q, x + .5, y + .5) for p, q in ((a, b), (b, d), (d, a))]
                if min(s) >= 0 or max(s) <= 0:
                    self.px[x, y] = light if (side(mid, d, x + .5, y + .5) > 0) == (side(mid, d, *a) > 0) else dark

    def dot(self, ch, x, y, w=1, h=1):
        for j in range(h):
            for i in range(w):
                self.px[round(x) + i, round(y) + j] = ch

    def cross(self, x, y):
        self.dots('kkkkk', [(x, y), (x + 2, y), (x + 1, y + 1), (x, y + 2), (x + 2, y + 2)])


# ---------------------------------------------------------------- slimes

def slime(size, k, t, extra=None):
    """k scales the body; extra(frame, cx, top, pose) decorates it."""
    def draw(pose):
        f = Beast(size)
        # half width, height, lift, lean
        w, h, lift, lean = [(9.5, 14, 0, 0), (11, 11.5, 0, 0), (8.8, 16, 2, 0), (10, 13, 0, 0),
                            (12, 9.5, 0, -1), (8.5, 18, 4, 4), (10.5, 14, 2, 3), (11, 11, 0, -3)][pose]
        w, h, lift, lean = w * k, h * k, lift * k, lean * k
        base = f.floor - lift
        cy = base - h * .36

        def body(x, y):
            ry = h * .64 if y < cy else h * .4
            b = (y - cy) / ry
            a = (x - f.c - lean * (base - y) / h) / w
            return (a, b) if a * a + abs(b) ** 2.4 <= 1 else None
        f.shape(body, t)
        top, ex = base - h, f.c + lean * .7 + 1.5 * k
        # light caught in the jelly
        f.dot('w', ex - 6.5 * k, top + 3.4 * k, round(2 * k), max(1, round(k)))
        f.dot('w', ex - 7.5 * k, top + 5 * k, max(1, round(k)), round(2 * k))
        f.dot(t[4], ex - 5 * k, base - 3 * k)
        ey = round(base - h * .5)
        if extra:
            extra(f, ex, top, pose, base)
        for x in (round(ex - 3 * k), round(ex + 3 * k)):
            if pose == HURT:
                f.cross(x, ey)
                continue
            f.dot('k', x, ey, 2, round(3 * k) - (pose == WINDUP))
            f.dot('w', x, ey)
        if pose in ATTACK:
            f.dot('m', ex - 1, ey + 4 * k, round(4 * k), round((3 if pose == 6 else 2) * k))
            f.dot('p', ex, ey + (5 if pose == 6 else 5) * k, round(2 * k))
            f.dot('w', ex - 1, ey + 4 * k)
            f.dot('w', ex - 2 + round(4 * k), ey + 4 * k)
        elif pose == WINDUP:
            f.dots('kk', [(round(ex - 3 * k), ey - 1), (round(ex + 3 * k) + 1, ey - 1)])
            f.dot('k', ex, ey + 3, 2)
        else:
            f.dot('k', ex, ey + round(4 * k) - 1, 2)
        f.outline()
        return f.image((f.c, w + 1))
    return draw


LEAF = ramp('leaf', '#5fae4a', C)


def sprout(f, x, top, pose, base):
    def d(p):
        sway = [0, 1, 0, -1, 1, -2, -1, 2][pose]
        p.limb([(x - 1, top + 1), (x - 1 + sway, top - 3)], .8, .7, LEAF)
        p.ellipse(x - 3.5 + sway, top - 4, 3, 1.7, LEAF)
        p.ellipse(x + 2 + sway, top - 4.6, 3.2, 1.8, LEAF)
    f.add(d)


SNOW = ramp('snow', '#dbe8f6', C)


def snowcap(f, x, top, pose, base):
    f.ellipse(x - 1, top + 2.6, 6.4, 3, SNOW)
    for i, n in enumerate((2, 4, 1, 3)):
        f.dot(SNOW[3], x - 6 + i * 3, top + 4, 2, n)


def swallowed(f, x, top, pose, base):
    """Two little slimes are waiting inside."""
    for dx, dy in ((-8, -6), (7, -5)):
        if pose == 5:
            continue
        f.ellipse(x + dx, base + dy, 4.6, 3.6, [BIG[0], BIG[1], BIG[1], BIG[2], BIG[3]])
        f.dots('kk', [(round(x + dx - 1), round(base + dy)), (round(x + dx + 2), round(base + dy))])
    sprout(f, x, top, pose, base)


# ---------------------------------------------------------------- bugs

GOLD = ramp('gold', '#e0a63c', C)


def beetle(t, limbs, horn):
    def draw(pose):
        f = Beast(48)
        x, y = f.c - 2, f.floor - 7
        nod = [0, 0, 0, 0, 2, -2, 0, 1][pose]
        x += [0, 0, 0, 0, -3, 4, 3, -2][pose]
        y -= [0, 1, 0, 1, 0, 1, 0, 0][pose]
        phase = pose * math.pi / 2
        for far in (1, 0):
            for i, lx in enumerate((-6, 0, 6)):
                a = phase + i * 2.1 + far * math.pi
                dx, up = (math.sin(a) * 2.6, max(0, math.cos(a)) * 2.4) if pose < 4 else (i - 1, 0)
                f.limb([(x + lx + far, y + 2), (x + lx * 1.35 + 1 + far, y + 1.5), (x + lx * 1.5 + dx + far, f.floor - up - far)], 1.3, .8, limbs)
        f.outline()

        def head(p):
            hx, hy = x + 11, y + 1.5 + nod
            p.ellipse(hx, hy, 4.6, 4.2, limbs)
            if horn:
                p.limb([(hx + 2, hy - 2), (hx + 6, hy - 4), (hx + 7, hy - 9)], 1.9, .7, GOLD)
            else:
                gape = 2.5 if pose in ATTACK else 1
                p.limb([(hx + 3, hy + 1), (hx + 6, hy + gape), (hx + 7.5, hy + gape - .6)], 1.1, .7, GOLD)
                p.limb([(hx + 3, hy), (hx + 6, hy - gape), (hx + 7.5, hy - gape + .6)], 1.1, .7, GOLD)
                p.limb([(hx, hy - 3), (hx + 2, hy - 7), (hx + 5, hy - 8)], .7, .5, limbs)
        f.add(head)
        f.dot('k' if pose == HURT else 'y', x + 12, y + nod, 2, 2)

        def shell(p):
            def dome(px, py):
                a, b = (px - x) / 11.5, (py - (y + 3)) / 11
                return (a, b) if a * a + b * b <= 1 and py < y + 4 else None
            p.shape(dome, t)
            for j in range(4):
                p.dot(GOLD[3 - j // 2], x - 11 + (j == 0), y + 3, 22 - (j == 0))
            for i in range(12):  # wing seam, and a second one near the neck
                p.dot(t[0], x + 5 + i * .28 - (i < 4) * .4, y - 7 + i * .9)
            if horn:
                p.ellipse(x - 2, y - 2, 3.6, 3.6, GOLD)
                p.ellipse(x - 2, y - 2, 1.9, 1.9, t)
            else:
                for cx, cy, r in ((-5, -3, 1.9), (0, -5.5, 1.6), (0, 0, 1.6), (-8, 1, 1.2)):
                    p.ellipse(x + cx, y + cy, r, r, ['m', 'r', 'y', 'y', 'w'])
        f.add(shell)
        return f.image((f.c, 14))
    return draw


def spider(k, t, spot):
    legs = ramp('leg' + t[0], C[t[1]], C)

    def draw(pose):
        f = Beast(48)
        x, y = f.c + [0, 0, 0, 0, -2, 4, 3, -2][pose], f.floor - 7 * k
        y += [0, -1, 0, -1, 2, -2, 0, 1][pose]
        rear = pose in ATTACK
        for side in (-1, 1):
            for i in range(4):
                a = pose * math.pi / 2 + i * math.pi + (side > 0) * math.pi / 2
                step, up = (math.sin(a) * 2, max(0, math.cos(a)) * 2.5) if pose < 4 else (0, 0)
                reach = (14 - i * 2.2) * k
                foot = (x + side * reach + step, f.floor - (3 - i) * 2 * k * .8 - up + 1)
                if rear and i == 0:
                    foot = (x + side * 11 * k + 3, y - 9 * k)
                knee = (x + side * (reach * .72), y - (7 - i * 1.4) * k)
                f.limb([(x + side * 3 * k, y), knee, foot], 1.25 * k ** .5, .75, legs)
        f.outline()

        def belly(p):
            p.ellipse(x - 2 * k, y - 4.5 * k, 7 * k, 6 * k, t)
            for dx, dy, r in spot:
                p.ellipse(x + dx * k, y + dy * k, r * k, r * k, ['m', 'R', 'r', 'p', 'w'] if k == 1 else GOLD)
        f.add(belly)

        def head(p):
            hx, hy = x + 2.5 * k, y + 1.6 * k
            p.ellipse(hx, hy, 4.8 * k, 4 * k, t)
            gape = 2 if rear else 0
            for s in (-1, 1):
                p.dot('b', hx + s * 1.8 * k - .5, hy + 3 * k, 1, 2 + gape)
            if rear:
                p.dot('m', hx - 1, hy + 2 * k, 2, 2)
        f.add(head)
        hx, hy = round(x + 2.5 * k), round(y + 1 * k)
        if pose == HURT:
            f.dots('kkkk', [(hx - 3, hy), (hx - 2, hy), (hx + 1, hy), (hx + 2, hy)])
        else:
            eye = 'r' if k == 1 else 'y'
            f.dot(eye, hx - 3, hy, 2, 2)
            f.dot(eye, hx + 1, hy, 2, 2)
            f.dots('ww' + eye * 2, [(hx - 3, hy), (hx + 1, hy), (hx - 4, hy - 2), (hx + 3, hy - 2)])
        if k > 1 and pose == WINDUP:  # venom swells between the fangs
            f.ellipse(hx + .5, hy + 5, 2.6, 2.4, VENOM)
        return f.image((f.c, 12 * k))
    return draw


VENOM = ramp('venom', '#7fdc4a', C)

# ---------------------------------------------------------------- beasts on four legs


def gallop(f, hips, y, pose, t, thick, far):
    """Two legs of one side; hips = x of the hind and front leg."""
    for front, hx in enumerate(hips):
        a = pose * math.pi / 2 + front * 2.3 + far * .9
        dx, up = math.sin(a) * 4.5, max(0, math.cos(a)) * 3
        if pose == WINDUP:
            dx, up = (-2, 0) if not front else ((3, 3) if not far else (1, 0))
        elif pose in ATTACK:
            s = 1 if pose == 5 else -.6
            dx, up = (6 if front else -6) * s, 2.5 if pose == 5 else 0
        elif pose == HURT:
            dx, up = (3 if front else -1), 0
        foot = f.floor - up - far
        f.limb([(hx + far, y), (hx + dx * .35 + (1 if front else -1.5), (y + foot) / 2 + 1), (hx + dx + far, foot)], thick, thick * .55, t)


BOAR = ramp('boar', '#8a5a3a', C)
BOARD = ramp('board', '#5a3a2c', C)
SNOUT = ramp('snout', '#c98a78', C)


def boar(pose):
    f = Beast(48)
    x = f.c + [0, 0, 0, 0, -3, 2, 1, -2][pose]
    y = f.floor - 12 + [0, -1, 0, 1, 1, -1, 0, 1][pose]
    dip = [0, 0, 1, 0, 4, 3, 1, -3][pose]
    gallop(f, (x - 8, x + 5), y + 4, pose, BOARD, 2.6, 1)
    f.outline()
    f.add(lambda p: gallop(p, (x - 8, x + 5), y + 4, pose, BOARD, 2.8, 0))

    def body(p):
        p.limb([(x - 14, y - 2), (x - 17, y - 4), (x - 16, y - 7)], .9, .7, BOARD)
        p.limb([(x - 7, y), (x + 4, y - 1.5 + dip * .3)], 6.4, 8, BOAR)
        # bristles from neck to rump
        for i in range(9):
            bx = x + 8 - i * 2.4
            h = 4.5 - abs(i - 2.5) * .45 + (i % 2)
            p.tri((bx - 1.8, y - 6.5 + dip * .2), (bx + 1.6, y - 6.5 + dip * .2), (bx - 2.5, y - 7.5 - h), BOARD[2], BOARD[1])
    f.add(body)

    def head(p):
        hx, hy = x + 10, y + dip
        p.limb([(hx, hy), (hx + 7, hy + 3)], 5.6, 3.2, BOAR)
        p.ellipse(hx + 9, hy + 3.4, 2.2, 3, SNOUT)
        p.tri((hx - 4, hy - 3), (hx + .5, hy - 5), (hx - 4.5, hy - 9), BOAR[3], BOARD[1])
    f.add(head)
    hx, hy = round(x + 10), round(y + dip)
    f.dots('kk', [(hx + 9, hy + 2), (hx + 9, hy + 4)])
    f.add(lambda p: p.dots('bbbb', [(hx + 5, hy + 6), (hx + 6, hy + 5), (hx + 7, hy + 4), (hx + 7, hy + 3)]))
    f.dots('kk' if pose == HURT else 'rw', [(hx + 2, hy - 1), (hx + 3, hy - 1)])
    f.dots('kkk', [(hx + 1, hy - 3), (hx + 2, hy - 2), (hx + 3, hy - 2)])
    if pose in (WINDUP, 5):  # steam
        f.dots('www', [(hx + 13, hy + 2), (hx + 14, hy + 1), (hx + 14, hy + 4)])
    return f.image((f.c, 16))


WOLF = ramp('wolf', '#8fa6c4', C)
WOLFD = ramp('wolfd', '#5a6d92', C)


def wolf(pose):
    f = Beast(48)
    x = f.c + [0, 0, 0, 0, -3, 2, 2, -2][pose]
    y = f.floor - 13 + [0, -1, 0, 1, 3, -2, 0, 1][pose]
    dip = [0, 1, 0, -1, 3, 1, 1, 4][pose]
    gallop(f, (x - 8, x + 4), y + 2, pose, WOLFD, 1.9, 1)
    f.outline()

    def tail(p):
        wag = [0, 1, 0, -1, -4, 1, 0, 6][pose]
        p.limb([(x - 10, y - 1), (x - 16, y - 2 + wag * .5), (x - 20, y - 5 + wag)], 2.6, 1.6, WOLFD)
        p.dot(SNOW[3], x - 21, y - 6 + wag, 2, 2)
    f.add(tail)
    f.add(lambda p: gallop(p, (x - 8, x + 4), y + 2, pose, WOLF, 2.2, 0))

    def body(p):
        p.limb([(x - 8, y), (x - 2, y + .5), (x + 5, y - .5)], 4.4, 6, WOLF)
        for i in range(7):  # shaggy back
            bx = x + 5 - i * 2.4
            p.tri((bx - 1.6, y - 3.5), (bx + 1.6, y - 3.5), (bx - 2.6, y - 7.6 + (i % 2)), WOLFD[3], WOLFD[2])
        p.ellipse(x + 6, y + 2, 4, 4.4, SNOW)
        for i in range(3):
            p.tri((x + 2 + i * 2.4, y + 4), (x + 5 + i * 2.4, y + 4), (x + 3 + i * 2.4, y + 8.5), SNOW[2], SNOW[1])
    f.add(body)
    jaw = 3.4 if pose in ATTACK else 1.6 if pose == WINDUP else .4
    hx, hy = x + 10, y - 5 + dip
    f.add(lambda p: p.limb([(hx + 1, hy + 2), (hx + 7, hy + 2 + jaw)], 2, 1, SNOW))
    if jaw > 1:
        f.dot('m', hx + 3, hy + 2, 4, round(jaw))
        f.dots('bb', [(round(hx + 7), round(hy + 1 + jaw)), (round(hx + 5), round(hy + 1 + jaw))])

    def head(p):
        for ex in (-3.5, .5):
            p.tri((hx + ex - 2, hy - 2), (hx + ex + 2.4, hy - 3), (hx + ex - 2.4, hy - 9.5 + (pose in (WINDUP, HURT)) * 2), WOLF[3], WOLFD[1])
        p.ellipse(hx - .5, hy, 5, 4.4, WOLF)
        p.limb([(hx + 2, hy + .6), (hx + 8, hy + 1.2)], 2.6, 1.6, WOLF)
    f.add(head)
    rx, ry = round(hx), round(hy)
    f.dot('k', rx + 8, ry, 2, 2)
    f.dots('kk' if pose == HURT else 'cC', [(rx + 2, ry - 1), (rx + 1, ry - 1)])
    f.dots('kkk', [(rx + 1, ry - 2), (rx + 2, ry - 2), (rx, ry - 3)])
    if jaw > 1:
        f.dots('bb', [(rx + 7, ry + 3), (rx + 5, ry + 3)])
    return f.image((f.c, 15))


# ---------------------------------------------------------------- the rest

PETAL = ramp('petal', '#a94cc0', C)


def spitplant(pose):
    f = Beast(48)
    sway = [0, 1.5, 0, -1.5, -5, 6, 4, -4][pose]
    size = [7.6, 7.4, 7.6, 7.8, 9, 7.2, 7.6, 7.2][pose]
    x, hy = f.c + sway, f.floor - 19 + [0, 0, 1, 0, 1, 2, 1, 3][pose]
    f.limb([(f.c, f.floor), (f.c - 2, f.floor - 7), (x - 2, hy + 4)], 2.2, 1.7, LEAF)
    f.outline()
    for s, w, up in ((-1, 9, 3), (1, 9, 3), (-1, 6, -1), (1, 6, -1)):
        f.add(lambda p: p.limb([(f.c, f.floor - 1), (f.c + s * w * .6, f.floor - 3 - up), (f.c + s * (w + 3), f.floor - 1 - (up < 0) * 0 - max(0, up) * .3)], 2.8, .8, LEAF))
    for i in range(7):  # petals
        a = i * math.tau / 7 + sway * .06 - .2
        f.add(lambda p: p.ellipse(x + math.cos(a) * size, hy + math.sin(a) * size * .92, 3.9, 3.7, [GOLD, PETAL][i % 2 or 1]))
    f.add(lambda p: p.ellipse(x, hy, size, size * .92, PETAL))
    for dx, dy in ((-4, -4), (-5, 1), (0, -5), (-3, 4)):
        f.dot('y', x + dx, hy + dy, 2, 1)
    # the mouth, a toothy ring turned to the right
    r = [3, 2.8, 3, 3.2, 2, 5, 4.4, 2.4][pose]
    mx = x + 2.4
    f.add(lambda p: p.ellipse(mx, hy + .5, r + .8, r + .6, ['m', 'm', 'R', 'R', 'R']))
    f.ellipse(mx, hy + .5, r - .4, r - .6, ['k', 'k', 'k', 'm', 'm'])
    if r > 2.5:
        for a in range(6):
            f.dot('b', mx + math.cos(a * math.tau / 6) * (r - .2) - .5, hy + math.sin(a * math.tau / 6) * (r - .4))
    if pose == WINDUP:
        f.ellipse(mx, hy + .5, 2, 2, SEED)
    return f.image((f.c, 12))


SEED = ramp('seed', '#d68ae8', C)
WING = ramp('wing', '#6a5596', C)
FUR = ramp('fur', '#54427a', C)


def bat(pose):
    f = Beast(48)
    flap = [-1, -.2, .9, .1, -1.05, -.75, -.6, .7][pose]
    x, y = f.c + [0, 0, 0, 0, -1, 2, 2, -2][pose], f.floor - 13 + [1, 0, -2, -1, 0, 1, 2, 2][pose]
    for s in (-1, 1):
        def wing(px, py):
            u = (px - x) * s / 17
            if not .05 < u < 1:
                return None
            top = y - 2 + flap * 11 * math.sin(u * 2.1) - 3 * math.sin(u * math.pi)
            fold = abs(((u * 3) % 1) - .5) * 2
            low = top + (9.5 - 6 * u) * (.62 + .38 * fold)
            if not top <= py <= low:
                return None
            v = (py - top) / (low - top)
            return (.55 - fold * .9) * s, v * 1.1 - .75
        f.shape(wing, WING)
    f.outline()

    def body(p):
        for s in (-1, 1):
            p.tri((x + s * 1, y - 4), (x + s * 5, y - 3), (x + s * 4.4, y - 10), FUR[3], 'm')
        p.ellipse(x, y, 5.4, 5.8, FUR)
        p.ellipse(x + .5, y + 2.6, 3, 2.6, WING)
        p.dot('B', x - 3, y + 5, 1, 2)
        p.dot('B', x + 2, y + 5, 1, 2)
    f.add(body)
    ex, ey = round(x), round(y)
    if pose == HURT:
        f.dots('kkkk', [(ex - 3, ey - 1), (ex - 2, ey - 1), (ex + 1, ey - 1), (ex + 2, ey - 1)])
    else:
        f.dots('ryry', [(ex - 3, ey - 2), (ex - 2, ey - 2), (ex + 2, ey - 2), (ex + 1, ey - 2)])
        f.dots('rrrr', [(ex - 3, ey - 1), (ex - 2, ey - 1), (ex + 2, ey - 1), (ex + 1, ey - 1)])
    if pose in ATTACK or pose == WINDUP:
        f.dot('m', ex - 2, ey + 1, 4, 3)
    f.dots('bbbb', [(ex - 2, ey + 1), (ex + 1, ey + 1), (ex - 2, ey + 2), (ex + 1, ey + 2)])
    return f.image((f.c, 7))


BONE = ramp('bone', '#d8ccae', C)
RUST = ramp('rust', '#9a5b43', C)
BLADE = ramp('blade', '#9fb0c4', C)
CLOTH = ramp('cloth', '#5e3f78', C)


def skeleton(pose):
    f = Beast(48)
    x = f.c + [0, 0, 0, 0, -1, 2, 3, -2][pose]
    y = f.floor + [0, -1, 0, -1, 0, 0, 1, 0][pose]
    s = [1, 0, -1, 0, .5, 1.2, 1.4, .6][pose]
    lift = [0, 2, 0, 2, 0, 0, 0, 0][pose]
    # tattered cape
    f.limb([(x - 2, y - 17), (x - 5, y - 10), (x - 7 - s, y - 4)], 3, 3.6, CLOTH)
    f.dots('oo', [(round(x - 8 - s), round(y - 1)), (round(x - 5 - s), round(y - 1))])
    f.outline()
    # legs
    for far, sg in ((1, -1), (0, 1)):
        fx = x + (3.4 * s * sg) + (1.6 if not far else -2)
        up = lift if (pose == 1) == bool(far) and pose < 4 else 0
        f.add(lambda p: (p.limb([(x + (1.4 if not far else -1.8), y - 9), (fx * .5 + x * .5 + 1.4, y - 5 - up * .4), (fx, f.floor - 1 - up)], 1.2, .95, BONE),
                         p.ellipse(fx + 1, f.floor - .6 - up, 2, 1, BONE)))
    # shield arm, behind
    f.add(lambda p: p.limb([(x - 4, y - 17), (x - 7, y - 13), (x - 5, y - 10)], 1.1, .9, BONE))

    def chest(p):
        p.limb([(x, y - 18), (x, y - 9)], 1.2, 1.2, BONE)
        p.ellipse(x, y - 9, 3.4, 1.8, BONE)
        for i, w in enumerate((4.6, 4.4, 3.4)):
            p.limb([(x - w, y - 17 + i * 2.6), (x, y - 17.8 + i * 2.6), (x + w, y - 17 + i * 2.6)], .9, .9, BONE)
    f.add(chest)

    def shield(p):
        sx, sy = x - 6, y - 11
        p.ellipse(sx, sy, 4.6, 5.2, RUST)
        p.ellipse(sx, sy, 1.7, 1.8, GOLD)
    f.add(shield)

    def skull(p):
        hy = y - 24 + (pose == HURT) * 2
        p.ellipse(x + .5, hy, 5.6, 5, BONE)
        p.block(x + 1.6, hy + 4.6, 3.2, 1.7, BONE)
        # dented helmet
        for j in range(4):
            for i in range(-6, 7):
                if (i / 6.4) ** 2 + ((j - 4) / 5) ** 2 <= 1.02:
                    p.dot(RUST[3 if i < -1 else 2 if i < 3 else 1], x + i, hy - 5.4 + j)
        p.dot(RUST[4], x - 6, hy - 1.4, 13)
    f.add(skull)
    hx, hy = round(x), round(y - 24 + (pose == HURT) * 2)
    f.dot('k', hx - 1, hy, 3, 3)
    f.dot('k', hx + 4, hy, 2, 3)
    f.dot('k', hx + 2, hy + 3)
    if pose != HURT:
        f.dots('rr', [(hx, hy + 1), (hx + 4, hy + 1)])
    f.dots('kk', [(hx + 1, hy + 5), (hx + 3, hy + 5)])

    # sword arm: carried upright, raised, slashing, followed through
    ang = [-75, -70, -65, -70, -150, -35, 25, -60][pose]
    hand = [(8, -12), (8, -13), (8, -12), (8, -13), (3, -24), (10, -17), (9, -11), (7, -14)][pose]
    a, gx, gy = math.radians(ang), x + hand[0], y + hand[1]

    def sword(p):
        p.limb([(x + 4, y - 17), (x + 4 + hand[0] * .35, (y - 17 + gy) / 2 + 2), (gx, gy)], 1.1, 1, BONE)
        p.limb([(gx + math.cos(a) * 2, gy + math.sin(a) * 2), (gx + math.cos(a) * 14, gy + math.sin(a) * 14)], 1.5, .8, BLADE)
        n = a + math.pi / 2
        p.limb([(gx + math.cos(a) * 2 - math.cos(n) * 2.6, gy + math.sin(a) * 2 - math.sin(n) * 2.6),
                (gx + math.cos(a) * 2 + math.cos(n) * 2.6, gy + math.sin(a) * 2 + math.sin(n) * 2.6)], .9, .9, GOLD)
    f.add(sword)
    if pose == 5:  # the slash itself
        for i in range(16):
            b = math.radians(-105 + i * 7)
            f.px.setdefault((round(x + 6 + math.cos(b) * 17), round(y - 14 + math.sin(b) * 17)), 'w')
    return f.image((f.c, 9))


ICE = ramp('ice', '#79aed4', C)
ICED = ramp('iced', '#4e7ba8', C)
CORE = ramp('core', '#9ff2ff', C)


def golem(pose):
    f = Beast(80)
    x, F = f.c, f.floor
    s = [1, 0, -1, 0, 0, 0, 0, 0][pose]
    y = F - 20 + [0, -1, 0, -1, -1, 5, 4, 1][pose]
    x += [0, 0, 0, 0, -1, 1, 1, -2][pose]
    for sg in (-1, 1):
        up = max(0, s * sg) * 3
        f.add(lambda p: (p.block(f.c + sg * 7, F - 8 - up * .6, 4.6, 5, ICED), p.block(f.c + sg * 7.5 + 1, F - 2 - up, 6, 3.4, ICE)))

    def arm(sg):
        def d(p):
            sx, sy = x + sg * 14, y - 6
            if pose == WINDUP:
                hx, hy = x + sg * 12, y - 20
            elif pose in ATTACK:
                hx, hy = x + sg * 13 + 3, F - 4
            else:
                hx, hy = x + sg * 18, y + 9 + s * sg * 2.5
            p.block((sx + hx) / 2 + sg * (3 if pose == WINDUP else 1), (sy + hy) / 2, 4.2, 5.4, ICED)
            p.block(hx, hy, 6.4, 5.6, ICE)
        return d
    if pose not in (WINDUP, *ATTACK):
        f.add(arm(1))
    f.add(lambda p: p.block(x, y + 6, 8.5, 5, ICED))

    def torso(p):
        p.block(x, y - 3, 14, 9.6, ICE)
        p.block(x - 12.5, y - 9, 6, 4.8, ICE)
        p.block(x + 12.5, y - 9, 6, 4.8, ICE)
    f.add(torso)
    # frozen spikes on the shoulders
    for dx, h, lean in ((-15, 9, -3), (-10, 12, -1), (11, 11, 2), (16, 8, 4)):
        f.add(lambda p: p.tri((x + dx - 3, y - 11), (x + dx + 3, y - 11), (x + dx + lean, y - 12 - h), CORE[4], ICE[2]))
    # cracks and the glowing heart
    for px_, py in ((-7, -7), (-6, -6), (-6, -5), (-5, -4), (7, -8), (7, -7), (8, -6), (-8, 2), (-7, 3), (9, 1), (8, 2)):
        f.dot(ICED[0], x + px_, y + py)
    glow = 4.4 if pose in (WINDUP, 5) else 3.4
    f.add(lambda p: p.ellipse(x + 1, y - 1, glow, glow, CORE))
    f.dot('w', x, y - 3, 2, 2)

    def head(p):
        p.block(x + 2, y - 14, 6.6, 5.4, ICE)
        p.block(x + 3.5, y - 10.5, 5, 2.6, ICED)
        p.dot(ICED[0], x - 3, y - 16, 12, 2)
    f.add(head)
    ey = round(y - 14)
    for ex in (round(x), round(x + 5)):
        f.dot('k' if pose == HURT else 'c', ex, ey, 2, 1 if pose == HURT else 2)
        if pose != HURT:
            f.dot('w', ex, ey)
    f.add(arm(-1))
    if pose in (WINDUP, *ATTACK):
        f.add(arm(1))
    if pose in ATTACK:
        for sg in (-1, 1):
            for i, h in enumerate((7, 4) if pose == 5 else (4, 2)):
                bx = x + sg * (19 + i * 5) + 2
                f.add(lambda p: p.tri((bx - 2, F + 1), (bx + 2, F + 1), (bx + sg * 2, F + 1 - h), CORE[4], ICE[1]))
    return f.image((f.c, 20))


SHADE = ramp('shade', '#5b4a8c', C)
SHADED = ramp('shaded', '#3a2f62', C)


def wraith(pose):
    f = Beast(48)
    x = f.c + [0, 0, 0, 0, -2, 4, 3, -3][pose]
    y = f.floor - 22 + [0, -1, -2, -1, -1, 1, 1, 1][pose]
    t = pose * math.pi / 2

    def cloak(px, py):
        v = (py - (y - 6)) / 29
        if not 0 <= v <= 1:
            return None
        mid = x - v * v * [3, 3, 3, 3, 0, 9, 7, -4][pose] + math.sin(v * 5 + t) * 2 * v
        w = 7.5 * math.sqrt(max(0, 1 - max(0, 1 - v * 4.4) ** 2)) + v * 3.6
        a = (px - mid) / w
        end = .84 + .16 * math.cos(a * 9 + t)
        return (a, v * 1.2 - .7) if abs(a) <= 1 and v <= end else None
    f.shape(cloak, SHADE)
    f.outline()
    # hood: a black hollow with two lights in it
    f.add(lambda p: p.ellipse(x + 2, y + 1, 5, 5.4, [SHADED[0], 'k', 'k', 'k', SHADED[0]]))
    ex, ey = round(x + 2), round(y)
    if pose == HURT:
        f.dots('gggg', [(ex - 3, ey + 1), (ex - 2, ey), (ex + 1, ey), (ex + 2, ey + 1)])
    else:
        for dx in (-3, 1):
            f.dot('g', ex + dx, ey, 2, 2)
            f.dot('w', ex + dx, ey)
        if pose in ATTACK:
            f.dot('g', ex - 1, ey + 4, 2, 2)
    # sleeves with long fingers
    reach = [(8, 6), (8, 5), (8, 6), (8, 7), (6, -5), (15, 1), (14, 6), (6, 9)][pose]
    for far in (1, 0):
        hx, hy = x + reach[0] + (3 if far else -1), y + 4 + reach[1] - (3 if far else 0)
        f.add(lambda p: p.limb([(x + (4 if far else -4), y + 8), ((x + hx) / 2, (y + 9 + hy) / 2 + 2), (hx, hy)], 2.4, 2.9, SHADED if far else SHADE))
        for i in range(3):
            f.dot('g', hx + 2 + (i == 1), hy - 2 + i * 2, 2)
    return f.image((f.c, 6))


def wisp(pose):
    f = Beast(48)
    r = [6.4, 6.9, 7.2, 6.8, 5.2, 7.6, 7, 6][pose]
    x, y = f.c + [0, 0, 0, 0, -2, 2, 1, -2][pose], f.floor - 12 + [0, -1, -2, -1, -1, 0, 0, 1][pose]
    t = pose * math.pi / 4
    for i in range(5):  # cold flames above
        dx = (i - 2) * 2.8
        h = 6 - abs(i - 2) * 1.6 + math.sin(t * 2 + i * 2) * 2
        f.tri((x + dx - 2.4, y - r * .55), (x + dx + 2.4, y - r * .55), (x + dx - 1 + math.sin(t * 2 + i), y - r - h), ICE[4], ICE[3])
    f.ellipse(x, y, r + .8, r + .8, ICE)
    f.outline()
    f.ellipse(x - .3, y - .3, r - 1, r - 1, CORE)
    f.dot('w', x - r * .55, y - r * .5, 2, 2)
    ex, ey = round(x + 1), round(y)
    if pose == HURT:
        f.dots('kkkk', [(ex - 3, ey), (ex - 2, ey), (ex + 2, ey), (ex + 3, ey)])
    else:
        for dx in (-3, 2):
            f.dot('k', ex + dx, ey - 1, 2, 3)
            f.dot('w', ex + dx, ey - 1)
        if pose in ATTACK or pose == WINDUP:
            f.dot('m', ex - 1, ey + 3, 3, 2)
    # shards circle it, and gather in front before it throws one
    for i in range(3):
        a = t + i * math.tau / 3
        d = 12
        sx, sy = x + math.cos(a) * d, y + math.sin(a) * d * .55
        if pose == WINDUP:
            sx, sy = x + 10 + i * 1.5, y - 5 + i * 5
        f.add(lambda p: (p.tri((sx - 1.6, sy), (sx + 1.6, sy), (sx, sy - 4), 'w', ICE[3]), p.tri((sx - 1.6, sy), (sx + 1.6, sy), (sx, sy + 3), ICE[4], ICE[1])))
    return f.image((f.c, 7))


def bullet(w, h, draw):
    f = Beast(16)
    draw(f)
    f.outline()
    im = f.image((-9, .1))
    return im.crop((8 - w // 2, 8 - h // 2, 8 + w // 2, 8 + h // 2))


def icicle(p):
    p.limb([(4, 8), (13, 8)], 1.9, .5, ICE)
    p.dots('www', [(5, 7), (6, 7), (7, 7)])
    p.dots(['ice3', 'ice4'], [(2, 6), (2, 9)])


BIG = ramp('big', '#7d4cc0', C)
KINDS = {
    'slime': slime(48, 1, ramp('slime', '#9a5cd6', C), sprout),
    'bigslime': slime(80, 1.75, BIG, swallowed),
    'snowslime': slime(48, 1.05, ramp('frost', '#8cc7ea', C), snowcap),
    'beetle': beetle(ramp('ember', '#cf3f35', C), ramp('emberleg', '#6b3034', C), False),
    'scarab': beetle(ramp('teal', '#26a596', C), ramp('tealleg', '#245f6e', C), True),
    'spiderling': spider(1, ramp('spid', '#7a4a92', C), ((-3, -5, 1.8), (1, -7, 1.2))),
    'webspitter': spider(1.4, ramp('spit', '#6fae3e', C), ((-5, -5, 1.6), (-1, -8, 1.3), (1, -4, 1.1))),
    'boar': boar,
    'spitplant': spitplant,
    'skeleton': skeleton,
    'bat': bat,
    'wolf': wolf,
    'golem': golem,
    'wraith': wraith,
    'wisp': wisp,
}

if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    for kind, draw in KINDS.items():
        frames = [draw(p) for p in range(8)]
        s = frames[0].width
        strip = Image.new('RGBA', (s * 8, s))
        for i, im in enumerate(frames):
            strip.paste(im, (i * s, 0))
        strip.save(OUT / f'enemy-{kind}.8.png', optimize=True)
    bullet(10, 10, lambda p: (p.ellipse(8, 8, 3.2, 3.2, SEED), p.dot('w', 6, 6, 2, 1))).save(OUT / 'fx-seed.png')
    bullet(12, 12, lambda p: (p.ellipse(9, 8, 3.8, 3.8, VENOM), p.ellipse(4.5, 8, 1.8, 1.6, VENOM), p.dot('w', 8, 6, 2, 1))).save(OUT / 'fx-venom.png')
    bullet(16, 8, icicle).save(OUT / 'fx-icicle.png')
    print(len(KINDS), 'enemies in', OUT)

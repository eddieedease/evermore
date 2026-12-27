#!/usr/bin/env python3
"""Draws Goudvis' sprite sheet: python3 tools/draw_goudvis.py (needs Pillow).

Heads are hand-placed pixels, bodies are shaded shapes lit from the top left.
Coat, eye and collar colours are in COLORS; white markings are in the HEAD_*
grids ('w'/'x') and the parts drawn with the WHITE ramp.

Sheet: 32x32 frames, 6 per row, paws on y=21. Rows are listed in ROWS and
mirrored in src/assets/goudvisSheet.ts.
"""
import math
from pathlib import Path
from PIL import Image

OUT = Path(__file__).resolve().parent.parent / 'src/assets/sprites/goudvis.png'
S, COLS, FLOOR = 32, 6, 21

COLORS = {
    'o': '#0a0b14',  # outline
    '1': '#171a28', '2': '#232840', '3': '#343c5a', '4': '#56628a', '5': '#8794bb',  # black coat
    'x': '#a3acc9', 'y': '#d3daec', 'w': '#ffffff',  # white markings
    'P': '#b4577c', 'p': '#f59bb5',  # inner ear, nose
    'e': '#3fae5a', 'E': '#a8f58a', 'k': '#0a0b14',  # eyes
    'r': '#8e1f33', 'c': '#e0394c', 'g': '#ffd768',  # collar, tag
}
COAT, FAR, WHITE = '12345', '11123', 'xxyww'

HEAD_FRONT = '''
..o.........o..
.o4o.......o3o.
.o4po.....op3o.
o43Ppo...opP32o
o4433ooooo3322o
o4554433333322o
o4443333333321o
o33eek333kee21o
o33eEk3w3kEe21o
o2333wwwww3321o
.o22wwwpwww21o.
..o1wwwwwww1o..
...ooxwwwxoo...'''
HEAD_BACK = '''
..o.........o..
.o4o.......o3o.
.o44o.....o33o.
o4433o...o3322o
o4433ooooo3322o
o4554443333322o
o4554433333321o
o4444333333321o
o3443333333221o
o3333333332221o
.o33333322211o.
..o222222111o..
...ooooooooo...'''
HEAD_SIDE = '''
..oo...oo.....
..o3o.o44o....
..o33oo4Ppo...
.o344444443o..
.o3455444433o.
o33444433ke3o.
o23333333kE3wo
o2333333333wwp
o1233333wwwwwo
.o12233wwwwwo.
..o1122xyyxo..
...oooooooo...'''


def grid(text):
    rows = text.strip('\n').split('\n')
    assert len({len(r) for r in rows}) == 1, [len(r) for r in rows]
    return rows


class Frame:
    def __init__(self):
        self.px = {}

    def shape(self, inside, ramp):
        """inside(x, y) -> (nx, ny) surface normal in the unit disc, or None."""
        for y in range(S):
            for x in range(S):
                n = inside(x + .5, y + .5)
                if n is None:
                    continue
                nz = math.sqrt(max(0, 1 - n[0] ** 2 - n[1] ** 2))
                light = -.5 * n[0] - .68 * n[1] + .53 * nz
                i = 0 if light < -.12 else 1 if light < .3 else 2 if light < .72 else 3 if light < .93 else 4
                self.px[x, y] = ramp[i]

    def ellipse(self, cx, cy, rx, ry, ramp=COAT):
        def f(x, y):
            a, b = (x - cx) / rx, (y - cy) / ry
            return (a, b) if a * a + b * b <= 1 else None
        self.shape(f, ramp)

    def limb(self, pts, r0, r1, ramp=COAT):
        """Tapered tube through pts."""
        segs = list(zip(pts, pts[1:]))
        n = len(segs)

        def f(x, y):
            best = None
            for i, ((ax, ay), (bx, by)) in enumerate(segs):
                dx, dy = bx - ax, by - ay
                t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy or 1)))
                r = r0 + (r1 - r0) * (i + t) / n
                qx, qy = (x - ax - t * dx) / r, (y - ay - t * dy) / r
                d = qx * qx + qy * qy
                if d <= 1 and (best is None or d < best[0]):
                    best = (d, qx, qy)
            return best and best[1:]
        self.shape(f, ramp)

    def stamp(self, rows, x0, y0, swap=None):
        for y, row in enumerate(rows):
            for x, ch in enumerate(row):
                if ch != '.':
                    self.px[x0 + x, y0 + y] = (swap or {}).get(ch, ch)

    def dots(self, chars, pts):
        for ch, p in zip(chars, pts):
            self.px[p] = ch

    def outline(self):
        solid = [p for p, ch in self.px.items() if ch != 'o']  # never outline an outline
        edge = {(x + dx, y + dy) for x, y in solid for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1))}
        for p in edge - self.px.keys():
            self.px[p] = 'o'

    def image(self, shadow):
        img = Image.new('RGBA', (S, S))
        cx, rx = shadow
        for y in range(S):
            for x in range(S):
                if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - FLOOR - .4) / 2.3) ** 2 <= 1:
                    img.putpixel((x, y), (6, 8, 16, 90))
        for (x, y), ch in self.px.items():
            if 0 <= x < S and 0 <= y < S:
                h = COLORS[ch]
                img.putpixel((x, y), tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,))
        return img


def blink(rows):
    """Closed eyes: a dark line where the lower half of the eye was."""
    top = [r.replace('e', '3').replace('k', '3') if 'E' not in r else r for r in rows]
    return [r.replace('e', 'o').replace('E', 'o').replace('k', 'o') if 'E' in r else r for r in top]


def tail(f, pts, r=1.5):
    f.limb(pts, r, r)
    f.limb([pts[-2], pts[-1]][-1:] * 2, r + .15, r + .15, WHITE)


def leg(f, hx, hy, fx, fy, far=False, r=1.7):
    knee = ((hx + fx) / 2 + (.6 if fx < hx else -.3), (hy + fy) / 2)
    f.limb([(hx, hy), knee, (fx, fy - 1.6)], r + .5, r - .3, FAR if far else COAT)
    f.ellipse(fx + .5, fy - 1, 2.1, 1.5, 'xxxyy' if far else WHITE)


def side(phase=None, crouch=0, reach=0, head_dy=0, tail_low=0):
    """Facing right. phase 0..1 walks; reach stretches the front legs (pounce)."""
    f = Frame()
    bob = 0 if phase is None else round(.6 * math.cos(phase * 4 * math.pi))
    y = 14 + bob + crouch
    sway = 0 if phase is None else math.sin(phase * 2 * math.pi)

    def foot(hx, offset):
        if phase is None:
            return hx, FLOOR
        a = (phase + offset) * 2 * math.pi
        return hx + 3.2 * math.cos(a), FLOOR - max(0, -math.sin(a)) * 2.6

    fx, fy = foot(20, .75)
    leg(f, 19.5, y + 1, fx + 1 + reach, fy - (3 if reach else 0), far=True)
    fx, fy = foot(9.5, .5)
    leg(f, 9.5, y + 1, fx + 1 - reach, fy, far=True)
    f.outline()
    tail(f, [(6.5, y - 1), (4.4, y - 2.5 + tail_low), (3.6 + sway * .3, y - 5.5 + tail_low * 1.5), (4.2 + sway * .6, y - 8 + tail_low * 2), (3.8 + sway, y - 10 + tail_low * 2)])
    f.outline()
    f.limb([(8.5, y), (14, y + .4), (19.5, y - .4)], 4.3, 4)
    f.limb([(12, y + 3.2), (19, y + 2.8)], 1, 1.6, 'xxxyy')
    f.ellipse(21.2, y + 1, 2.4, 3.2, WHITE)
    fx, fy = foot(8, 0)
    f.ellipse(8.6, y + 1, 3.2, 3.6)
    leg(f, 8, y + 2, fx - reach, fy)
    fx, fy = foot(19, .25)
    leg(f, 18.8, y + 1.5, fx + reach, fy - (3 if reach else 0))
    f.outline()
    hy = y - 12 + head_dy
    f.limb([(18.5, hy + 10.6), (22.5, hy + 12)], 1.1, 1.1, 'rrccc')
    f.stamp(grid(HEAD_SIDE), 16, hy)
    f.dots('g', [(23, hy + 12)])
    return f.image((14, 10.5))


def upright(back, phase=None, eyes_shut=False):
    """Walking towards (front) or away from (back) the camera."""
    f = Frame()
    a = 0 if phase is None else phase * 2 * math.pi
    walk = phase is not None
    bob = round(.6 * math.cos(a * 2)) if walk else 0
    swing = math.sin(a) if walk else 0
    up = [max(0, math.sin(a)) * 2.6 if walk else 0, max(0, -math.sin(a)) * 2.6 if walk else 0]
    y = 14 + bob
    t = [(16, y), (19.5, y - 2), (24 + swing, y - 3), (25.5 + swing, y - 6.5), (25 + swing * 2, y - 10)]
    if back:
        for i, x in enumerate((13.2, 18.8)):
            leg(f, x, y + 2, x - .5, FLOOR - up[1 - i], far=True, r=1.5)
        f.outline()
        f.stamp(grid(HEAD_BACK), 9, y - 13)
        f.limb([(12.5, y - .6), (19.5, y - .6)], .9, .9, 'rrccc')
        f.ellipse(16, y + 1.6, 5.2, 4.8)
        for i, x in enumerate((12.6, 19.4)):
            f.ellipse(x, y + 3, 2.4, 3)
            leg(f, x, y + 3, x - .5, FLOOR - up[i], r=1.5)
        f.outline()
        tail(f, [(16, y + 1.6), (19.5, y + .6), (23 + swing * .5, y - 1.5), (24.4 + swing, y - 5), (23.8 + swing * 1.6, y - 8)])
        f.outline()
    else:
        tail(f, t)
        for i, x in enumerate((12.4, 19.6)):
            leg(f, x, y + 2, x - .5, FLOOR - 1 - up[1 - i] * .6, far=True, r=1.5)
        f.outline()
        f.ellipse(16, y + 1.8, 5, 4.8)
        for i, x in enumerate((13.8, 18.2)):
            leg(f, x, y + 2, x - .5, FLOOR - up[i], r=1.5)
        f.ellipse(16, y + 1.6, 2.7, 3.7, WHITE)
        f.outline()
        f.limb([(12.8, y - .4), (19.2, y - .4)], 1, 1, 'rrccc')
        head = grid(HEAD_FRONT)
        f.stamp(blink(head) if eyes_shut else head, 9, y - 13)
        f.dots('g', [(16, y)])
    return f.image((16, 8))


def sit(sway=0, eyes_shut=False, wash=0):
    f = Frame()
    y = 14
    tail(f, [(19, 19), (23.5, 19.6), (26 + sway * .4, 17.5 - sway), (26.5 + sway, 14.5 - sway)])
    f.outline()
    f.ellipse(16, y + 2.4, 6, 5)
    f.ellipse(11.8, y + 4.4, 2.8, 2.8)
    f.ellipse(20.2, y + 4.4, 2.8, 2.8)
    f.ellipse(16, y + 1.6, 3, 4, WHITE)
    for x in (14.2, 17.8):
        if wash and x < 15:
            continue
        f.limb([(x, y + 3), (x, FLOOR - 2)], 1.6, 1.4)
        f.ellipse(x, FLOOR - 1, 1.9, 1.4, WHITE)
    f.outline()
    f.limb([(12.8, y - .4), (19.2, y - .4)], 1, 1, 'rrccc')
    head = grid(HEAD_FRONT)
    f.stamp(blink(head) if eyes_shut or wash else head, 9, y - 13 + (1 if wash else 0))
    f.dots('g', [(16, y + (1 if wash else 0))])
    if wash:
        p = Frame()
        p.limb([(11, y + 3), (10.3, y), (12, y - 2.5 - wash)], 1.7, 1.4)
        p.ellipse(12.4, y - 3.4 - wash, 2, 1.7, WHITE)
        p.outline()
        f.px.update(p.px)
    return f.image((16, 9))


def dig(k):
    """Head down, front paws scraping; tail up."""
    f = Frame()
    y = 14
    tail(f, [(7, y - 2), (5, y - 5), (6 + k, y - 8), (5 + k * 2, y - 10)])
    leg(f, 10, y + 1, 11, FLOOR, far=True)
    f.outline()
    f.limb([(8.5, y - .6), (14, y + .6), (18, y + 2)], 4.4, 3.6)
    f.ellipse(8.6, y + 1, 3.2, 3.6)
    leg(f, 8, y + 2, 8, FLOOR)
    f.outline()
    p = Frame()
    p.limb([(18, y + 3), (22 + k * 2.4, FLOOR - 1.6 - (1 - k) * 1.5)], 1.6, 1.4)
    p.ellipse(22.8 + k * 2.4, FLOOR - 1 - (1 - k) * 1.5, 2, 1.5, WHITE)
    p.outline()
    f.px.update(p.px)
    f.stamp(grid(HEAD_SIDE), 15, y - 6)
    return f.image((15, 11))


def sleep(k):
    """Curled up, breathing."""
    f = Frame()
    f.ellipse(18.4, 16.4 - k * .5, 7.6, 4.8 + k * .5)
    f.outline()
    head = [r.replace('e', '3').replace('E', '3').replace('k', '3') for r in grid(HEAD_FRONT)][:12]
    head[8] = 'o33ooo3w3ooo21o'
    f.stamp(head, 5, 8)
    f.limb([(24, 17), (21, 20), (15, 20.4), (11, 20)], 1.7, 1.5)
    f.ellipse(10.6, 20, 1.8, 1.5, WHITE)
    f.outline()
    return f.image((16, 11))


def flip(frames):
    return [im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) for im in frames]


W = [i / 6 for i in range(6)]
walk_right = [side(p) for p in W]
stand_right = side()
dig_right = [dig(0), dig(1)]
pounce_right = [side(crouch=2, head_dy=1), side(crouch=-2, reach=3, tail_low=2), side(crouch=1)]
ROWS = [
    [upright(False, p) for p in W],                                        # 0 walk down
    [upright(True, p) for p in W],                                         # 1 walk up
    flip(walk_right),                                                      # 2 walk left
    walk_right,                                                            # 3 walk right
    [upright(False), upright(True), *flip([stand_right]), stand_right, upright(False, eyes_shut=True)],  # 4 stand
    [sit(0), sit(1), sit(2), sit(0, True), sit(wash=1), sit(wash=2)],      # 5 sit, blink, wash
    [*flip(dig_right), *dig_right, sleep(0), sleep(1)],                    # 6 dig, sleep
    [*flip(pounce_right), *pounce_right],                                  # 7 pounce
]

if __name__ == '__main__':
    sheet = Image.new('RGBA', (S * COLS, S * len(ROWS)))
    for r, row in enumerate(ROWS):
        for c, im in enumerate(row):
            sheet.paste(im, (c * S, r * S))
    OUT.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(OUT, optimize=True)
    print(f'{OUT} {sheet.size}')

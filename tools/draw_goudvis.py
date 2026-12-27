#!/usr/bin/env python3
"""Draws Goudvis' sprite sheet: python3 tools/draw_goudvis.py (needs Pillow).

Heads are hand-placed pixels, bodies are shaded shapes lit from the top left.
She was a black tuxedo cat with yellow eyes and a white chin, belly and paws.
Coat, eye and collar colours are in COLORS; white markings are in the HEAD_*
grids ('w'/'x') and the parts drawn with the WHITE ramp.

Sheet: 32x32 frames, 6 per row, paws on y=21. Rows are listed in ROWS and
mirrored in src/assets/goudvisSheet.ts.
"""
import math
from pathlib import Path
from PIL import Image
from pixelkit import Frame as BaseFrame, grid

OUT = Path(__file__).resolve().parent.parent / 'src/assets/sprites/goudvis.png'
S, COLS, FLOOR = 32, 6, 21

COLORS = {
    'o': '#0a0b14',  # outline
    '1': '#171a28', '2': '#232840', '3': '#343c5a', '4': '#56628a', '5': '#8794bb',  # black coat
    'x': '#a3acc9', 'y': '#d3daec', 'w': '#ffffff',  # white markings
    'P': '#b4577c', 'p': '#f59bb5',  # inner ear, nose
    'e': '#d9961a', 'E': '#ffe95c', 'k': '#0a0b14',  # eyes
    'r': '#8e1f33', 'c': '#e0394c', 'g': '#ffd768',  # collar, tag
}
COAT, FAR, WHITE = '12345', '11123', 'xxyww'

HEAD_FRONT = '''
.o.......o.
o4o.....o3o
o4po...op3o
o43ooooo32o
o444333322o
o333333332o
o3ek333ke2o
o3Ek333kE2o
o2334p3321o
.o2xwwwx1o.
..ooxwxoo..'''
HEAD_BACK = '''
.o.......o.
o4o.....o3o
o44o...o32o
o443ooo332o
o455433332o
o445433322o
o444333322o
o343333221o
o333333221o
.o3322211o.
..ooooooo..'''
HEAD_SIDE = '''
.oo..oo....
.o3oo4Po...
.o34444po..
o3455443o..
o33444433o.
o233333ke3o
o233333kE3o
o123333344p
.o123333xwo
..o1223wwo.
...oooooo..'''
# Bodies are laid out at 1.0 and scaled towards the paws, so she stays cat-sized
# next to the 30px hero. The heads above are drawn at final size.
SCALE = .76


def scaled(x, y):
    return 16 + (x - 16) * SCALE, FLOOR + (y - FLOOR) * SCALE


class Frame(BaseFrame):
    def __init__(self):
        super().__init__(COLORS, S, FLOOR)

    def ellipse(self, cx, cy, rx, ry, ramp=COAT):
        super().ellipse(*scaled(cx, cy), rx * SCALE, ry * SCALE, ramp)

    def limb(self, pts, r0, r1, ramp=COAT):
        super().limb([scaled(*q) for q in pts], max(.8, r0 * SCALE), max(.8, r1 * SCALE), ramp)

    def head(self, rows, chin):
        """Stamp a head with its bottom centre at the unscaled point chin."""
        x, y = scaled(*chin)
        self.stamp(rows, round(x - len(rows[0]) / 2), round(y - len(rows)))

    def dots(self, chars, pts):
        super().dots(chars, [tuple(int(v) for v in scaled(x + .5, y + .5)) for x, y in pts])

    def image(self, shadow):
        cx, rx = shadow
        return super().image((scaled(cx, 0)[0], rx * SCALE))


def blink(rows):
    """Closed eyes: a dark line where the lower half of the eye was."""
    top = [r.replace('e', '3').replace('k', '3') if 'E' not in r else r for r in rows]
    return [r.replace('e', 'o').replace('E', 'o').replace('k', 'o') if 'E' in r else r for r in top]


def tail(f, pts, r=1.5):
    f.limb(pts, r, r)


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
    f.head(grid(HEAD_SIDE), (22.6, hy + 12.4))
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
        f.head(grid(HEAD_BACK), (16, y + .4))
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
        f.limb([(12.8, y + .9), (19.2, y + .9)], 1, 1, 'rrccc')
        head = grid(HEAD_FRONT)
        f.head(blink(head) if eyes_shut else head, (16, y + .4))
        f.dots('g', [(16, y + 2)])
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
    f.limb([(12.8, y + .9), (19.2, y + .9)], 1, 1, 'rrccc')
    head = grid(HEAD_FRONT)
    f.head(blink(head) if eyes_shut or wash else head, (16, y + .4 + (1.3 if wash else 0)))
    f.dots('g', [(16, y + 2)])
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
    f.head(grid(HEAD_SIDE), (22, y + 6.6))
    return f.image((15, 11))


def sleep(k):
    """Curled up, breathing."""
    f = Frame()
    f.ellipse(18.4, 16.4 - k * .5, 7.6, 4.8 + k * .5)
    f.outline()
    f.head(blink(grid(HEAD_FRONT))[:-1], (11.5, 20))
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

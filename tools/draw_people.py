#!/usr/bin/env python3
"""Draws the hero and the villagers: python3 tools/draw_people.py (needs Pillow).

48x48 frames, soles on y=31. Hero rows (6 per row) are listed in HERO_ROWS and
mirrored in src/assets/peopleSheets.ts. Villagers get one row each, in the order
of VILLAGERS: idle, breathing in, blinking.
"""
import colorsys
import math
from pathlib import Path
from PIL import Image
from pixelkit import Frame, grid

DIR = Path(__file__).resolve().parent.parent / 'src/assets/sprites'
S, FLOOR, CX = 48, 31, 24

FACE = '''
...............
...............
...............
...............
...TTTTTTTTT...
..TTTTTTTTTTS..
.sTTTTTTTTTTSs.
.sTTooTTTooTSs.
.sTTWeTTTeWTSs.
..sTTeTTTeTSs..
...TTTTTTTTS...
...sTTmmTTSs...
.....sSSSS.....'''
HERO_FRONT = '''
....ooooooo....
..oocddddcboo..
.ocdddcccccbbo.
.odddcccccbbbo.
occdcccbccbbbao
occcbTcbTTcbbao
ocbTTTcTTTTcbao
obaTooTTTooSabo
obsTWeTTTeWSsbo
.osTTeTTTeTSso.
.ooTTTTTTTTSoo.
..osTTmmTTSso..
...oosSSSSoo...'''
HERO_SIDE = '''
....ooooooo....
..oocdddccboo..
.occddddccccbo.
.ocddddcccccbbo
obccddcccccbTo.
obcccccccbcTTo.
obbccccbcTTTTo.
oabbccbaTToooo.
oabbbbaSTTTeWo.
.oabbaSsTTTeTTo
.ooabaSTTTTTTo.
..ooaosSTTTmo..
....ooosSSoo...'''
HERO_BACK = '''
....ooooooo....
..oocddddcboo..
.ocdddcccccbbo.
.odddcccccbbbo.
occdddccccbbbao
occddcccccbbbao
occccccccbbbaao
obcccccccbbbaao
obbcccbccbbaaao
.obbcbbcbbbaao.
.oabbabbabaaao.
..oaabaabaaoo..
...oooooooo....'''
# Hair and hats are laid over FACE. a-d: hair dark to light, 1-4: hat dark to light
HAIR = {
    'short': '''
...............
....cdddcbb....
..cdddddccbbb..
.cdddddcccbbbb.
.cddcccccbbbba.
.ccb.......bba.
.cb.........ba.
.b...........a.''',
    'long': '''
...............
....cdddcbb....
..cdddddccbbb..
.cdddddcccbbbb.
.cddcccbccbbba.
cccc...bb..bbba
ccb.........bba
ccb.........bba
ccb.........bba
ccb.........bba
bcbb.......bbaa
.bbb.......baa.
.bba.......aaa.''',
    'bun': '''
.....cddcb.....
.....cccbb.....
...cddddccbb...
..cddddcccbbb..
.cdddcccccbbba.
.cdcc.....bbba.
.cb.........ba.
.b...........a.''',
    'mop': '''
....cddccb.....
..cddddddccbb..
.cdddddddcccbb.
.cddddcddccbbb.
ccddccddccbccba
.cdc.cc.cb.cba.
.cb.........ba.
.b...........a.''',
    'hat': '''
...............
....3444332....
...344433322...
...344333322...
...111111111...
334444433332222
.33333322222211
.cb.........ba.
.b...........a.''',
    'tophat': '''
...33444332....
...33443322....
...33443322....
...33443322....
...rrrrrrrr....
.3344444333222.
..222222222211.
.cb.........ba.
.cb.........ba.
.b...........a.''',
    'hood': '''
...............
....3444332....
..33444433322..
.3344443333222.
.3344......221.
334.........221
333.........221
333.........221
233.........221
2233.......2211
.223.......221.
.2223.....2211.
..2222222221...''',
    'furhat': '''
...............
...yyxyxyyx....
..xyyyxyyxxxw..
.yyxyyyxyxxxwx.
.xyyxyxxyxxwxw.
.wxxxwxxwxwwxw.
.xx.........ww.
.yx.........xw.
.xx.........ww.''',
    'beanie': '''
......xyx......
.....3xxx2.....
...344433322...
..34443333222..
..33443332222..
.xyxxyxxyxxwxw.
.cc.........ba.
.cb.........ba.
.cc.........ba.
.b...........a.''',
}
BEARD = '''
...............
...............
...............
...............
...............
...............
...............
...............
...............
.c...........b.
.cc.cccccb.bb..
.ccccommobbbb..
..ccccccbbbba..
...cccbcbbba...
....ccbbbaa....'''


def ramp(name, base, colors):
    """Five tones: shadows drift towards blue, highlights towards yellow."""
    r, g, b = (int(base[i:i + 2], 16) / 255 for i in (1, 3, 5))
    keys = []
    for i, (mul, tint, t) in enumerate([
        (.42, (.10, .08, .25), .30), (.66, (.20, .15, .35), .16), (.92, (0, 0, 0), 0),
        (1.14, (1, .95, .75), .06), (1.3, (1, .97, .82), .24),
    ]):
        c = [min(1, v * mul) * (1 - t) + k * t for v, k in zip((r, g, b), tint)]
        key = f'{name}{i}'
        colors[key] = '#' + ''.join(f'{round(v * 255):02x}' for v in c)
        keys.append(key)
    return keys


class Look:
    """Colours for one person; self.top etc. are ramps, self.chars maps grid characters."""

    def __init__(self, skin, hair, top, bottom, boots='#5a3b26', accent='#f1e6cc', hat=None):
        self.colors = {'o': '#14101c', 'W': '#ffffff', 'e': '#1c2036', 'm': '#a8563f', 'r': '#c8a24a'}
        for name, base in dict(skin=skin, hair=hair, top=top, bottom=bottom, boots=boots, accent=accent,
                               hat=hat or accent, bone='#e6d9ba').items():
            setattr(self, name, ramp(name, base, self.colors))
        self.chars = {
            's': self.skin[1], 'S': self.skin[2], 'T': self.skin[3],
            'a': self.hair[0], 'b': self.hair[1], 'c': self.hair[2], 'd': self.hair[4],
            '1': self.hat[0], '2': self.hat[1], '3': self.hat[2], '4': self.hat[4],
            'w': self.accent[1], 'x': self.accent[2], 'y': self.accent[4],
        }

    def frame(self):
        return Frame(self.colors, S, FLOOR)


HERO = Look('#eeb98c', '#84502d', '#2f9a83', '#46608f', accent='#f3e8d0')


def club(f, look, hand, deg, length=11):
    a = math.radians(deg)
    x, y = hand
    end = (x + math.cos(a) * length, y + math.sin(a) * length)
    c = look.frame()
    c.limb([(x - math.cos(a) * 2, y - math.sin(a) * 2), end], 1.1, 1.8, look.bone)
    for s in (-1, 1):
        c.ellipse(end[0] - math.sin(a) * 1.5 * s, end[1] + math.cos(a) * 1.5 * s, 1.9, 1.9, look.bone)
    c.outline()
    f.px.update(c.px)


def boot(f, look, x, y, toe=0):
    f.limb([(x, y - 3.2), (x, y - 1.4)], 2.1, 2, look.boots)
    f.ellipse(x + toe, y - 1.1, 2.2 + abs(toe) * .5, 1.7, look.boots)


def arm(f, look, shoulder, hand, sleeve=None):
    sx, sy = shoulder
    hx, hy = hand
    f.limb([shoulder, (hx + (sx - hx) * .25, hy + (sy - hy) * .25)], 1.9, 1.6, sleeve or look.top)
    f.ellipse(hx, hy, 1.7, 1.7, look.skin)


def layer(f, look, draw):
    """Draw something with its own outline on top of the frame."""
    g = look.frame()
    draw(g)
    g.outline()
    f.px.update(g.px)


def scarf(f, look, y, x0=21, x1=27):
    f.limb([(x0, y), (x1, y)], 1.2, 1.2, look.accent)


def hero_front(back, phase=None, pose=None):
    """pose: (hand, club angle, crouch) while attacking."""
    L, f = HERO, HERO.frame()
    a = 0 if phase is None else phase * 2 * math.pi
    swing = 0 if phase is None else math.sin(a)
    bob = 0 if phase is None else round(.7 * math.cos(2 * a))
    crouch = pose[2] if pose else 0
    y = bob + crouch
    if pose and back:
        club(f, L, *pose[:2])
    for side, x in ((-1, 21.4), (1, 26.6)):
        lift = max(0, swing * side) * 3.4
        spread = 1.6 * side if pose else 0
        f.limb([(x, 21.5 + y), (x + spread, 28 - lift)], 2.6, 2.1, L.bottom)
        boot(f, L, x + spread, FLOOR + .6 - lift)
        f.outline()

    def side_arm(side):
        sx = CX + 5 * side
        return lambda g: arm(g, L, (sx, 16.3 + y), (sx + 1.4 * side, 21.6 + y - swing * side * 1.8))
    layer(f, L, side_arm(-1))
    if not pose:
        layer(f, L, side_arm(1))

    def torso(g):
        g.limb([(CX, 16.6 + y), (CX, 21 + y)], 4.9, 4.5, L.top)
        g.ellipse(CX, 22.6 + y, 5.4, 2.5, L.top)
        for x in range(CX - 5, CX + 5):
            g.px[x, 20 + y] = L.boots[2 if x < CX + 2 else 1]
        if not back:
            g.px[CX - 1, 20 + y] = g.px[CX, 20 + y] = 'r'
    layer(f, L, torso)
    f.stamp(grid(HERO_BACK if back else HERO_FRONT), CX - 7, 2 + y, L.chars)
    layer(f, L, lambda g: scarf(g, L, 15.8 + y))
    if back:  # scarf tail blowing behind him
        layer(f, L, lambda g: g.limb([(25.5, 15.5 + y), (27 + swing, 18.5 + y), (26.6 + swing * 2, 21 + y)], 1.4, 1.1, L.accent))
    if pose:
        hand, deg, _ = pose
        if not back:
            club(f, L, hand, deg)
        layer(f, L, lambda g: arm(g, L, (CX + 5, 16.3 + y), hand))
    return f.image((CX, 7.5))


def hero_side(phase=None, pose=None):
    """Facing right. pose: (hand, club angle, lean, crouch, stance)."""
    L, f = HERO, HERO.frame()
    a = 0 if phase is None else phase * 2 * math.pi
    walk = phase is not None
    bob = round(.8 * math.cos(2 * a)) if walk else 0
    lean, crouch, stance = pose[2:] if pose else (0, 0, 0)
    y, x = bob + crouch, CX + lean
    hip = (CX + lean * .5 - .5, 21.8 + y)

    def leg(k, far):
        b = a + k * math.pi
        fx = CX - .5 + (5.2 * math.cos(b) if walk else (stance if k else -stance) or (1.2 if k else -.6))
        fy = FLOOR + .6 - (max(0, -math.sin(b)) * 3.6 if walk else 0)
        knee = ((hip[0] + fx) / 2 + (1.4 if walk or stance else .3), (hip[1] + fy - 3) / 2)

        def draw(g):
            g.limb([hip, knee, (fx, fy - 3)], 2.7, 2, [L.bottom[0]] + L.bottom[:4] if far else L.bottom)
            boot(g, L, fx, fy, toe=.8)
        layer(f, L, draw)
    swing = math.cos(a) if walk else 0
    far_hand = (x + 1.5 + swing * 3.6, 21.4 + y - abs(swing) * .8)
    layer(f, L, lambda g: arm(g, L, (x + .5, 16.4 + y), far_hand, [L.top[0]] + L.top[:4]))
    leg(1, True)
    leg(0, False)

    def torso(g):
        g.limb([(x, 16.6 + y), (hip[0] + .3, 21 + y)], 4, 3.8, L.top)
        g.ellipse(hip[0] + .3, 22.4 + y, 4.4, 2.5, L.top)
        for i in range(-4, 4):
            g.px[round(hip[0] + .5) + i, 20 + y] = L.boots[2 if i < 2 else 1]
    layer(f, L, torso)
    tail = 1.2 * math.sin(a) if walk else 0
    layer(f, L, lambda g: g.limb([(x - 2, 15 + y), (x - 5.5, 15.8 + y + tail * .4), (x - 8, 17.6 + y + tail)], 1.5, 1, L.accent))
    f.stamp(grid(HERO_SIDE), x - 7, 2 + y, L.chars)
    if pose:
        club(f, L, *pose[:2])
        layer(f, L, lambda g: arm(g, L, (x - .5, 16.6 + y), pose[0]))
    else:
        layer(f, L, lambda g: arm(g, L, (x - .5, 16.6 + y), (x - swing * 4, 21.8 + y - abs(swing) * .8)))
    layer(f, L, lambda g: scarf(g, L, 15.4 + y, x - 2.5, x + 2.8))
    return f.image((x if pose else CX, 8))


def flip(frames):
    return [im.transpose(Image.Transpose.FLIP_LEFT_RIGHT) for im in frames]


W = [i / 6 for i in range(6)]
SWING_DOWN = [((31, 13), -60, 0), ((31, 19), 40, 0), ((25, 23), 95, 1), ((27, 22), 80, 1)]
SWING_UP = [((31, 17), 0, 0), ((32, 14), -45, 0), ((28, 13), -78, 0), ((30, 14), -60, 0)]
SWING_RIGHT = [((18, 12), -135, -1, 0, 3), ((31, 13), -40, 2, 0, 5), ((32, 20), 25, 3, 1, 6), ((30, 22), 40, 2, 1, 5)]
walk_right = [hero_side(p) for p in W]
swing_right = [hero_side(pose=p) for p in SWING_RIGHT]
HERO_ROWS = [
    [hero_front(False, p) for p in W],                                   # 0 walk down
    [hero_front(True, p) for p in W],                                    # 1 walk up
    flip(walk_right),                                                    # 2 walk left
    walk_right,                                                          # 3 walk right
    [hero_front(False), hero_front(True), *flip([hero_side()]), hero_side()],  # 4 stand
    [hero_front(False, pose=p) for p in SWING_DOWN],                     # 5 swing down
    [hero_front(True, pose=p) for p in SWING_UP],                        # 6 swing up
    flip(swing_right),                                                   # 7 swing left
    swing_right,                                                         # 8 swing right
]

# ---------------------------------------------------------------- villagers


def villager(look, hair, breath=0, blink=False, dress=False, beard=False, apron=False, shawl=False,
             cloak=False, kid=False, wide=0, web=False):
    L, f = look, look.frame()
    up = 4 if kid else 0  # children: everything above the hips sits lower
    y = up + breath
    if dress or cloak:
        cloth = L.top if cloak else L.bottom
        for x in (21.5, 26.5):
            f.ellipse(x, FLOOR - .4, 2.4, 1.6, L.boots)
        f.outline()

        def skirt(px, py):
            t = (py - 18 - up) / (FLOOR - 1 - 18 - up)
            if not 0 <= t <= 1:
                return None
            half = 4.8 + wide + 2.6 * t
            n = (px - CX) / half
            fold = .28 * math.sin(px * 1.9) * t
            return (max(-.98, min(.98, n * .9 + fold)), .1) if abs(n) <= 1 else None
        layer(f, L, lambda g: g.shape(skirt, cloth))
    else:
        for x in (21.4 - wide * .4, 26.6 + wide * .4):
            f.limb([(x, 21.5 + up), (x, 28)], 2.6, 2.2, L.bottom)
            boot(f, L, x, FLOOR + .6)
            f.outline()

    def torso(g):
        g.limb([(CX, 16.8 + y), (CX, 21 + up)], 4.9 + wide, 4.6 + wide, L.top)
        if not dress and not cloak:
            g.ellipse(CX, 22.2 + up, 5.2 + wide, 2.3, L.top)
        if apron:
            g.limb([(CX, 18 + y), (CX, (26 if dress else 23) + up)], 2.8 + wide * .6, 3.6 + wide * .6, L.accent)
    layer(f, L, torso)
    for s in (-1, 1):
        sx = CX + (5 + wide) * s
        hand = (sx + 1.2 * s, 21.8 + y - (.6 if kid else 0))
        if cloak:
            hand = (CX + 1.6 * s, 20.6 + y)
        layer(f, L, lambda g: arm(g, L, (sx, 16.5 + y), hand))
    if shawl:
        layer(f, L, lambda g: (g.limb([(18.5, 17.4 + y), (CX, 15.6 + y), (29.5, 17.4 + y)], 2.2, 2.2, L.accent),
                               g.limb([(CX, 16 + y), (CX, 20 + y)], 1.8, .9, L.accent)))
    head = look.frame()
    head.stamp(grid(FACE), CX - 7, 2 + y, L.chars)
    if blink:
        for dx, dy in ((4, 8), (5, 8), (9, 8), (10, 8), (5, 9), (9, 9)):
            head.px[CX - 7 + dx, 2 + y + dy] = 'o' if dy == 9 or dx in (4, 10) else L.skin[3]
        for dx in (4, 5, 9, 10):
            head.px[CX - 7 + dx, 2 + y + 7] = L.skin[3]
            head.px[CX - 7 + dx, 2 + y + 8] = 'o'
        for dx in (5, 9):
            head.px[CX - 7 + dx, 2 + y + 9] = L.skin[3]
    if beard:
        head.stamp(grid(BEARD), CX - 7, 2 + y, L.chars)
    head.stamp(grid(HAIR[hair]), CX - 7, 2 + y, L.chars)
    head.outline()
    f.px.update(head.px)
    if web:  # leftover spider silk
        for i in range(9):
            f.px[19 + i, 16 + y + round(i * .5)] = L.accent[4]
            f.px[28 - i, 19 + y + round(i * .35)] = L.accent[3]
        f.dots([L.accent[4]] * 4, [(18, 5 + y), (19, 4 + y), (20, 4 + y), (21, 3 + y)])
    return f.image((CX, 8 + wide))


# Same names and order as NPC_LOOKS in src/assets/peopleSheets.ts
VILLAGERS = {
    'brem': (Look('#edc49c', '#c9c9d6', '#7a4a9a', '#5a3a78', accent='#c4a0d8'), 'bun', dict(dress=True, shawl=True)),
    'joris': (Look('#cf976c', '#4a3324', '#8a6a4e', '#40404e', accent='#6b4630'), 'short', dict(beard=True, apron=True, wide=1.3)),
    'lies': (Look('#f0c8a0', '#c8502a', '#4f8a3f', '#3c7038', accent='#eee4c8'), 'long', dict(dress=True, apron=True)),
    'pim': (Look('#f0c8a0', '#e2b848', '#3f6ea8', '#4a4a62'), 'mop', dict(kid=True)),
    'bas': (Look('#cf976c', '#6a4a36', '#2f7a78', '#4c4c5a', hat='#d2b050'), 'hat', dict()),
    'ida': (Look('#e4b088', '#3a2a26', '#b03c3c', '#4a3038', hat='#4a3a4c', accent='#f0e0c0'), 'tophat', dict(wide=.6)),
    'ward': (Look('#dcb894', '#9c9ca8', '#44445a', '#30303e', hat='#4c4c64'), 'hood', dict(cloak=True, beard=True)),
    'mina': (Look('#edc49c', '#8a4a2a', '#c87a3a', '#8a4e2a', accent='#f4ecd6'), 'bun', dict(dress=True, apron=True)),
    'web': (Look('#dcb894', '#6a5040', '#8a8a7a', '#5e5a50', accent='#eceef6'), 'short', dict(web=True)),
    'olaf': (Look('#e4b088', '#c89a62', '#4a6e94', '#3a4658', hat='#8a6a4a', accent='#7e5c48'), 'furhat', dict(beard=True, wide=1)),
    'vera': (Look('#eccab0', '#3a2c44', '#6a4292', '#4a2e68', hat='#7a4aa8'), 'hood', dict(cloak=True)),
    'sled': (Look('#f0c8a0', '#a05a2a', '#c83a5a', '#46406a', hat='#d84a6a'), 'beanie', dict(kid=True)),
}


def save(name, rows):
    cols = max(map(len, rows))
    sheet = Image.new('RGBA', (S * cols, S * len(rows)))
    for r, row in enumerate(rows):
        for c, im in enumerate(row):
            sheet.paste(im, (c * S, r * S))
    sheet.save(DIR / name, optimize=True)
    print(name, sheet.size)


if __name__ == '__main__':
    save('hero.png', HERO_ROWS)
    save('villagers.png', [
        [villager(look, hair, **opts), villager(look, hair, breath=1, **opts), villager(look, hair, blink=True, **opts)]
        for look, hair, opts in VILLAGERS.values()
    ])

"""Shared pixel-art drawing for the sprite scripts: shaded shapes, lit from the top left."""
import math
from PIL import Image


def grid(text):
    rows = text.strip('\n').split('\n')
    assert len({len(r) for r in rows}) == 1, [len(r) for r in rows]
    return rows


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


class Frame:
    """One size x size sprite frame; pixels are keys into colors, 'o' is the outline."""

    def __init__(self, colors, size, floor):
        self.colors, self.size, self.floor = colors, size, floor
        self.px = {}

    def shape(self, inside, ramp):
        """inside(x, y) -> (nx, ny) surface normal in the unit disc, or None."""
        for y in range(self.size):
            for x in range(self.size):
                n = inside(x + .5, y + .5)
                if n is None:
                    continue
                nz = math.sqrt(max(0, 1 - n[0] ** 2 - n[1] ** 2))
                light = -.5 * n[0] - .68 * n[1] + .53 * nz
                i = 0 if light < -.12 else 1 if light < .3 else 2 if light < .72 else 3 if light < .93 else 4
                self.px[x, y] = ramp[i]

    def ellipse(self, cx, cy, rx, ry, ramp):
        def f(x, y):
            a, b = (x - cx) / rx, (y - cy) / ry
            return (a, b) if a * a + b * b <= 1 else None
        self.shape(f, ramp)

    def limb(self, pts, r0, r1, ramp):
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
        img = Image.new('RGBA', (self.size, self.size))
        cx, rx = shadow
        for y in range(self.size):
            for x in range(self.size):
                if ((x + .5 - cx) / rx) ** 2 + ((y + .5 - self.floor - .4) / 2.3) ** 2 <= 1:
                    img.putpixel((x, y), (6, 8, 16, 90))
        for (x, y), ch in self.px.items():
            if 0 <= x < self.size and 0 <= y < self.size:
                h = self.colors[ch]
                img.putpixel((x, y), tuple(int(h[i:i + 2], 16) for i in (1, 3, 5)) + (255,))
        return img

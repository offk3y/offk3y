from PIL import Image, ImageDraw

FARBE = (0x2c, 0x2c, 0x2d)
S = 512


def _mix(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def _stufen(stops, t):
    if t <= stops[0][0]:
        return stops[0][1]
    for (t0, c0), (t1, c1) in zip(stops, stops[1:]):
        if t <= t1:
            return _mix(c0, c1, (t - t0) / max(1e-9, t1 - t0))
    return stops[-1][1]


def kachel():
    cx, cy = S * .5, S * .34
    rmax = max(((x - cx) ** 2 + (y - cy) ** 2) ** .5 for x in (0, S) for y in (0, S))
    stops = [(0, _mix(FARBE, (0, 0, 0), .7)), (.62, _mix(FARBE, (0, 0, 0), .9)), (1, (5, 5, 5))]
    k = Image.new("RGB", (S, S)); px = k.load()
    for y in range(S):
        for x in range(S):
            c = _stufen(stops, ((x - cx) ** 2 + (y - cy) ** 2) ** .5 / rmax)
            px[x, y] = tuple(int(round(v)) for v in c)
    return k


def zeichen_verlauf():
    stops = [(.12, _mix(FARBE, (255, 255, 255), .12)), (.52, FARBE), (.92, _mix(FARBE, (0, 0, 0), .08))]
    v = Image.new("RGB", (S, S)); d = ImageDraw.Draw(v)
    for y in range(S):
        d.line([(0, y), (S, y)], fill=tuple(int(round(c)) for c in _stufen(stops, y / S)))
    return v


_K = None
_V = None


def symbol(maske):
    global _K, _V
    if _K is None:
        _K, _V = kachel(), zeichen_verlauf()
    k = _K.copy()
    k.paste(_V, (0, 0), maske)
    return k

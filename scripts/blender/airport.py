# Tribhuvan International Airport: the international terminal with its forecourt, offices and control tower,
# and the domestic terminal with the hangars. The gate on the airport road is in airgate.py, runway, aprons
# and fences in airfield.py, small things (signs, lamps, trolleys, buses) in airparts.py.
#
# Measured: every outline (terminals, offices, sheds, car parks, the roof round the pick-up loop), from
# OpenStreetMap (civic.json, airport.json); roof heights from the Google Open Buildings 2.5D survey (2023, CC BY
# 4.0), to about a metre. After photos (CREDITS.md): the brick lattice, the canopy of curved slats, the brick porch
# with its name, the offices' window strips, the tower's green and white shaft and red-rimmed cab, the round
# garden with its tiers, flags, chains and kerbs, the blue-edged airside front with the white ARRIVAL porch.
# ESTIMATED: where the doors stand along the front, everything inside the halls, the tower's height, the
# spacing of beams and slats, counters and signs, all of the domestic terminal's landside front, sheds.
# The forecourt is level (pads.json `airport-forecourt`): the survey there is blurred by the roofs.
import json, math
from airparts import (BANNERS, INK, STEEL, WHITE, YELLOW, Spot, Yard, banner, bar, bed, bench, bin_, bollard, booth, bus, cart, chain, cone, fence, kerb, lamp, mast, number, planter, rail, sign, stairs, stones,
                      tanker, tape, trolley, tug, wide)
from bhaktapur import limb
from campus import hedge
from common import DATA, Build, chance, clearance, inside
from facade import Site, Wall, clipped, flag, outline, pane, tree
from parks import lathe

CIVIC = json.load(open(f'{DATA}/civic.json'))
MORE = json.load(open(f'{DATA}/airport.json', encoding='utf8'))
BRICK, PALE_BRICK, DARK_BRICK, CONCRETE = '#ffffff', '#f3e2d6', '#c9b3a6', '#b9b6ae'
FRAME, CREAM = '#3a3c3d', '#ece5d4'
O, TURN = (-830.1, -1114.6), math.atan2(157.6, -63.9)
BAY = 8.15
FOOT, HEAD, BACK = 7.4, 17.0, -32.0  # the lattice: its lower and upper edge, and how far back it runs
DEPART, ARRIVE = (8.0, 98.0), (102.0, 160.0)  # the two halls that stand open
DEEP = -30.0
IN_DOORS, OUT_DOORS = (30.0, 52.0), (126.0, 131.0)
FLOOR, PAVED = 0.15, 0.12
ROUND = (-42.0, 30.0)  # the middle of the round garden, in the terminal's own metres
# Lines the domestic terminal's front follows, and its level.
DOMESTIC = ((-627.5, -1390.35), math.atan2(25.85, 19.3))


# ---- the brick lattice over the front ------------------------------------------------------------

def slope(s, u, t, lift=0.0):
    return s.at(u, -1.0 + (BACK + 1.0) * t, FOOT + (HEAD - FOOT) * t + lift)


def lattice(s):
    """Terracotta beams along the slope with slanting ties between them, over dark glass."""
    b, detail = s.b, s.detail
    U0, U1 = 1.0, 169.0
    b.face('glass', [slope(s, U1, 0), slope(s, U0, 0), slope(s, U0, 1), slope(s, U1, 1)][::-1], '#ffffff')
    rows, deep = 8, 0.8
    def beam(p0, p1, thick, high, colour):
        (u0, t0), (u1, t1) = p0, p1
        lo = [slope(s, u0, t0, high), slope(s, u1, t1, high), slope(s, u1, t1 + thick, high), slope(s, u0, t0 + thick, high)]
        base = [slope(s, u0, t0), slope(s, u1, t1), slope(s, u1, t1 + thick), slope(s, u0, t0 + thick)]
        k = (u1 - u0) / 3
        b.face('brick', lo, colour, uv=[(0, 0), (k, 0), (k, 0.35), (0, 0.35)])
        b.face('brick', [base[0], base[1], lo[1], lo[0]], colour, uv=[(0, 0), (k, 0), (k, high / 3), (0, high / 3)])
        b.face('brick', [base[2], base[3], lo[3], lo[2]], DARK_BRICK, uv=[(0, 0), (k, 0), (k, high / 3), (0, high / 3)])
    if detail < 2:
        for r in range(rows + 1):
            beam((U0, r / rows * 0.965), (U1, r / rows * 0.965), 0.035, deep, BRICK)
    if detail == 0:
        step, lean, w = 4.1, 1.9, 0.55
        for r in range(rows):
            t0, t1 = r / rows * 0.965 + 0.035, (r + 1) / rows * 0.965
            for k in range(int((U1 - U0) / step)):
                u = U0 + 0.6 + k * step + (r * lean) % step
                if u + lean + w > U1 or 84.0 < u < 87.4:
                    continue
                h = deep - 0.14
                a0, a1, c0, c1 = slope(s, u, t0, h), slope(s, u + w, t0, h), slope(s, u + lean, t1, h), slope(s, u + lean + w, t1, h)
                b.face('brick', [a0, a1, c1, c0], PALE_BRICK, uv=[(0, 0), (0.18, 0), (0.18, 1.3), (0, 1.3)])
                b.face('brick', [slope(s, u + w, t0), slope(s, u + lean + w, t1), c1, a1], DARK_BRICK)
                b.face('brick', [slope(s, u + lean, t1), slope(s, u, t0), a0, c0], DARK_BRICK)
        # one smooth strip from top to bottom, where the rain runs off
        q = [slope(s, 85.0, 0, deep + 0.03), slope(s, 87.2, 0, deep + 0.03), slope(s, 87.2, 1, deep + 0.03), slope(s, 85.0, 1, deep + 0.03)]
        b.face('brick', q, PALE_BRICK)
    # The flat top behind it, the back, and the two ends.
    s.slab('concrete', U0, U1, -62, BACK, HEAD, CONCRETE)
    for v, face in ((BACK, 1), (-62, -1)):
        w = s.wall(U0, U1, v, face)
        w.slab('brick', 0, w.length, HEAD, HEAD + 0.9, 0.1, BRICK, -0.3)
    back = s.wall(U0, U1, -62, -1)
    back.quad('brick', 0, back.length, 4, HEAD, 0, BRICK)
    for u, face in ((U0, -1), (U1, 1)):
        side = [(u, -62, -1), (u, 0, -1), (u, 0, FOOT), (u, BACK, HEAD), (u, -62, HEAD)]
        s.face('brick', side[::-1] if face > 0 else side, BRICK)
    # Its upper floor looks out over the apron: a long row of windows, and the name in brass letters.
    strips(back, 11.6, 1.7, 6.2, detail, 0.7)
    if detail < 2:
        back.write('airport', back.length * 0.42, 14.6, 1.0, 0.14, '#e6d9b8')
        back.write('airportNe', back.length * 0.42, 15.9, 1.1, 0.14, '#e6d9b8')


def strips(w, y, high, gap, detail, edge=1.0, share=0.8, curtain=True):
    """Long dark windows between brick piers, set back in the wall, some with a curtain drawn."""
    room = w.length - edge * 2
    if room < 1.4:
        return
    n = max(1, round(room / gap))
    step = room / n
    if detail == 2:
        w.quad('glass', edge, w.length - edge, y, y + high, 0.03, WHITE)
        for k in range(1, n):
            w.quad('brick', edge + k * step - step * (1 - share) / 2, edge + k * step + step * (1 - share) / 2, y, y + high, 0.05, BRICK)
        return
    for k in range(n):
        a, c = edge + step * (k + (1 - share) / 2), edge + step * (k + (1 + share) / 2)
        w.quad(pane(w, a, y, 1), a, c, y, y + high, 0.03, WHITE)
        if curtain and chance(k, y, w.length) > 0.3:
            m = 0.55 + 0.35 * chance(k, w.length)
            w.quad('render', a + 0.05, c - 0.05, y + 0.08, y + high * m, 0.034, ('#d9d6cb', '#c9c9c4', '#b7b4a6')[k % 3])
        bars = 4 if detail == 0 else 2
        for q in range(bars + 1):
            x = a + (c - a - 0.07) * q / bars
            w.quad('paint', x, x + 0.07, y, y + high, 0.05, FRAME)
        if detail == 0:
            for h in (y, y + high * 0.36, y + high - 0.07):
                w.quad('paint', a, c, h, h + 0.07, 0.055, FRAME)
            w.slab('paint', a - 0.1, c + 0.1, y - 0.16, y, 0.12, '#c6bfb2')
            # the brick stands round the window in a shallow frame, which throws its shadow over the glass
            w.slab('brick', a - 0.12, c + 0.12, y + high, y + high + 0.28, 0.22, PALE_BRICK)
            for q in (a - 0.12, c):
                w.slab('brick', q, q + 0.12, y, y + high, 0.22, PALE_BRICK)


# ---- the canopy over the drop-off kerb -----------------------------------------------------------

CURVE = [(1.3, 3.55), (2.6, 4.45), (4.4, 5.25), (7.0, 6.0), (10.4, 6.6), (14.4, 7.0), (18.6, 7.2)]


def canopy(s, u0, u1):
    """Dark sheeting on curved white ribs, low at the wall and rising toward the road, with slats past its edge."""
    b, detail = s.b, s.detail
    curve = CURVE if detail == 0 else CURVE[::2] if detail == 1 else [CURVE[0], CURVE[3], CURVE[-1]]
    n = max(1, round((u1 - u0) / BAY))
    step = (u1 - u0) / n
    for k in range(n):
        a, c = u0 + k * step + 0.25, u0 + (k + 1) * step - 0.25
        for (v0, h0), (v1, h1) in zip(curve, curve[1:]):
            s.face('metal', [(a, v1, h1), (c, v1, h1), (c, v0, h0), (a, v0, h0)], '#7e868b')
            s.face('metal', [(a, v0, h0 - 0.07), (c, v0, h0 - 0.07), (c, v1, h1 - 0.07), (a, v1, h1 - 0.07)], '#3c4145')
        s.face('metal', [(a, 18.6, 7.13), (c, 18.6, 7.13), (c, 18.6, 7.2), (a, 18.6, 7.2)], '#aab0b4')
        if detail == 0:
            # Slats across the sheeting, running on past its edge.
            for q in range(3):
                u = a + (c - a) * (q + 0.5) / 3
                for (v0, h0), (v1, h1) in zip(curve, curve[1:]):
                    bar(b, 'metal', s.at(u, v0, h0 - 0.14), s.at(u, v1, h1 - 0.14), 0.09, 0.14, '#9aa1a5', False)
                bar(b, 'metal', s.at(u, 18.4, 7.03), s.at(u, 19.6, 7.1), 0.09, 0.09, '#d5d8d8')
            for v, h in CURVE[1::2]:
                s.bx('metal', a, c, v - 0.05, v + 0.05, h - 0.26, h - 0.16, '#5d6468')
    for k in range(n + 1):
        u = u0 + k * step
        for (v0, h0), (v1, h1) in zip(curve, curve[1:]):
            bar(b, 'paint', s.at(u, v0, h0 - 0.12), s.at(u, v1, h1 - 0.12), 0.2, 0.36, '#e6e8e6', False)
        if detail < 2:
            bar(b, 'paint', s.at(u, 18.5, 7.08), s.at(u, 19.9, 7.16), 0.14, 0.16, '#e6e8e6')
        if u < 129.5 or u > 162.5:
            s.post('metal', u, 11.4, 0.15, PAVED, 5.2, '#dfe2e2', (10, 6, 4)[detail])
            if detail < 2:
                for v, h in ((8.4, 6.05), (14.4, 6.75)):
                    bar(b, 'paint', s.at(u, 11.4, 5.1), s.at(u, v, h), 0.12, 0.14, '#dfe2e2', False)
            if detail == 0:
                s.post('paint', u, 11.4, 0.17, PAVED, 1.1, YELLOW, 10)
                s.hard(u - 0.18, u + 0.18, 11.22, 11.58, 0, 3)
        # a tie back to the brick front
        if detail == 0:
            bar(b, 'metal', s.at(u, 0.1, 7.0), s.at(u, 5.6, 5.75), 0.06, 0.06, '#c4c8cb', False)
            if not k % 2:
                s.bx('panel', u - 0.6, u + 0.6, 9.4, 9.55, 5.9, 5.98, '#ffffff')


# ---- the front, its doors and the brick porch ----------------------------------------------------

def frontage(s):
    """The ground floor along the forecourt: brick piers, clear glass where the halls are, dark strips elsewhere."""
    b, detail = s.b, s.detail
    w = s.wall(0, 182.3, 0)
    doors = [*IN_DOORS, sum(OUT_DOORS) / 2]
    half = {30.0: 2.0, 52.0: 2.0, 128.5: 4.6}
    w.slab('brick', 0, 182.3, 4.3, FOOT + 0.1, 0.12, BRICK, -0.5)
    w.slab('concrete', 0, 182.3, 4.18, 4.34, 0.2, '#cfc8ba', -0.5)
    inner = s.wall(0, 182.3, -0.5, -1)
    inner.quad('paint', 0, 182.3, 4.3, FOOT, 0, CREAM)
    halls = (DEPART, ARRIVE)
    k = 0
    u = 0.0
    while u < 182.2:
        a, c = u, min(182.3, u + BAY / 2)
        u = c
        k += 1
        hall = next((h for h in halls if a > h[0] - 1.2 and c < h[1] + 1.2), None)
        near = next((d for d in doors if a - half[d] < d < c + half[d]), None)
        if near is not None:
            continue
        if not hall:
            w.quad('brick', a, c, -0.6, 4.3, 0, BRICK)
            strips(Wall(b, s.p(a, 0), s.p(c, 0), s.y), 1.1, 2.4, 4, detail, 0.35, 0.86)
            continue
        glazing(s, a, c, detail, k)
    for d in doors:
        h = half[d]
        # the glass beside the doors, up to the next pier
        i0, i1 = math.floor((d - h) / (BAY / 2)) * BAY / 2, math.ceil((d + h) / (BAY / 2)) * BAY / 2
        glazing(s, i0, d - h, detail, 0)
        glazing(s, d + h, i1, detail, 0)
        entrance(s, d, h, detail)
    # What stops a walker, open at the doors.
    gaps = sorted((d - half[d] + 0.3, d + half[d] - 0.3) for d in doors)
    at = 0.0
    for g0, g1 in [*gaps, (182.3, 182.3)]:
        s.hard(at, g0, -0.4, 0.1, -1, 8)
        s.hard(g0, g1, -0.4, 0.1, 2.9, 8)
        at = g1


def glazing(s, a, c, detail, k):
    if c - a < 0.35:
        return
    s.bx('brick', a - 0.32, a + 0.32, -0.5, 0.28, -0.3, 4.3, BRICK, skip=('bottom',))
    s.bx('stone', a + 0.32, c - 0.32, -0.42, 0.1, -0.3, 0.32, '#c9b8a6', skip=('bottom',))
    if detail == 2:
        s.wall(a, c, -0.1).quad('glass', 0.3, c - a - 0.3, 0.3, 4.2, 0, WHITE)
        return
    s.wall(a, c, -0.14).quad('clear', 0.3, c - a - 0.3, 0.3, 4.2, 0, WHITE)
    n = 3 if detail == 0 else 1
    for q in range(n + 1):
        u = a + 0.32 + (c - a - 0.64) * q / n
        s.bx('paint', u - 0.04, u + 0.04, -0.2, -0.06, 0.3, 4.25, FRAME)
    for h in (0.32, 2.85) if detail == 0 else (2.85,):
        s.bx('paint', a + 0.3, c - 0.3, -0.19, -0.07, h, h + 0.07, FRAME)


def entrance(s, d, h, detail):
    """Sliding doors standing open in a dark frame, with a lit name over them."""
    out = h > 3
    for u in (d - h, d + h):
        s.bx('paint', u - 0.12, u + 0.12, -0.45, 0.2, 0, 4.3, FRAME)
    s.bx('paint', d - h, d + h, -0.4, 0.15, 2.95, 3.15, FRAME)
    s.bx('panel', d - h + 0.2, d + h - 0.2, -0.15, 0.16, 3.2, 4.15, '#1c5f9e' if not out else '#1d6b3f')
    s.slab('metal', d - h, d + h, -0.4, 0.5, FLOOR + 0.006, '#7d8285')
    s.slab('cloth', d - h + 0.4, d + h - 0.4, -2.6, -0.5, FLOOR + 0.008, '#34383b')
    if detail == 2:
        return
    w = s.wall(d - h, d + h, 0.17)
    for key, y, z in ((('arrival', 3.34, 0.36), ('arrivalNe', 3.76, 0.32)) if out else (('departure', 3.34, 0.34), ('departureNe', 3.76, 0.32))):
        w.write(key, h, y, z, 0.012, '#ffffff', 'panel')
    for f in (-1, 1):
        # each leaf slid aside, behind the glass next to it
        a, c = sorted((d + f * (h - 0.15), d + f * (h - 0.15 - (0.7 if not out else 1.5))))
        s.wall(a, c, -0.3).quad('clear', 0, c - a, 0.2, 2.9, 0, WHITE)
        for u in (a, c):
            s.bx('metal', u - 0.03, u + 0.03, -0.34, -0.26, FLOOR, 2.95, '#a9afb3')
    if out:
        for u in (d - 1.4, d + 1.4):
            s.bx('metal', u - 0.03, u + 0.03, -0.34, -0.26, FLOOR, 2.95, '#a9afb3')


def porch(s):
    """The brick porch that carries the terminal's name in both scripts, over the departures door."""
    b, detail = s.b, s.detail
    a, c, front = 20.4, 39.6, 14.0
    for u0, u1 in ((a, a + 1.9), (c - 1.9, c)):
        s.bx('brick', u0, u1, front - 1.9, front, -0.2, 7.9, BRICK, skip=('bottom', 'top'), hard=True)
    s.bx('brick', a, c, front - 0.9, front, 4.9, 7.9, BRICK, skip=('top',))
    for u0, u1 in ((a, a + 0.9), (c - 0.9, c)):
        s.bx('brick', u0, u1, 0, front - 0.9, 4.9, 7.9, BRICK, skip=('top',))
    s.slab('concrete', a, c, 0, front, 7.9, CONCRETE)
    s.bx('concrete', a - 0.12, c + 0.12, -0.0, front + 0.12, 7.9, 8.08, '#cfc8ba')
    s.slab('render', a + 0.9, c - 0.9, 0.1, front - 0.9, 5.2, '#f3efe4', down=True)
    if detail == 2:
        return
    w = s.wall(a, c, front)
    w.write('intlNe', w.length / 2, 6.7, 0.82, 0.07, '#d9c9a0')
    w.write('intl', w.length / 2, 5.6, 0.72, 0.07, '#d9c9a0')
    for k in range(3):
        s.bx('panel', a + 3 + k * 5.2, a + 5.6 + k * 5.2, 5.0, 5.5, 5.1, 5.19, '#ffffff')
        s.bx('panel', a + 3 + k * 5.2, a + 5.6 + k * 5.2, 9.4, 9.9, 5.1, 5.19, '#ffffff')
    sign(s, 30, 7.4, 4.3, ['departureNe', 'departure'], 0.32, '#f2efe6', '#a3211c', both=True, rods=5.2)
    sign(s, 24.8, 9.6, 4.35, 'passengersOnly', 0.2, '#a3211c', both=True, rods=5.2)
    sign(s, 35.2, 9.6, 4.35, 'security', 0.2, '#22282d', '#ffd34d', both=True, rods=5.2)


# ---- inside --------------------------------------------------------------------------------------

def shell(s, u0, u1, seed):
    """One hall: its stone floor, plastered walls, the sloping ceiling with its beams, and hanging lights."""
    b, detail = s.b, s.detail
    # Under and round it all, what stops a walker.
    s.hard(u0 - 2, u1 + 2, DEEP - 0.5, 0.2, -1.0, FLOOR)
    s.hard(u0 - 0.4, u0, DEEP, 0, 0, 6)
    s.hard(u1, u1 + 0.4, DEEP, 0, 0, 6)
    s.hard(u0, u1, DEEP - 0.4, DEEP, 0, 6)
    tile = 2.5 if detail == 0 else 10
    for i in range(int((u1 - u0) / tile)):
        for j in range(math.ceil(-DEEP / tile)):
            a, v = u0 + i * tile, DEEP + j * tile
            k = chance(i, j, seed)
            tone = ('#d8d0c0', '#cfc6b5', '#ded7c9')[int(k * 3)]
            if detail == 0 and (i % 8 == 0 or j == 4):
                tone = '#8d6a58'
            s.slab('stonefloor', a, min(u1, a + tile), v, min(0, v + tile), FLOOR, tone, uv=tile)
    ceil = lambda v: 6.9 + (v + 0.5) / (DEEP + 0.5) * 8.6
    v0, v1 = -0.5, DEEP
    n = round((u1 - u0) / BAY)
    for k in range(n):
        a, c = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n
        s.face('paint', [(a, v1, ceil(v1)), (c, v1, ceil(v1)), (c, v0, ceil(v0)), (a, v0, ceil(v0))], '#ddd4c0')
        if detail == 0:
            for q in range(1, 6):
                v = v0 + (v1 - v0) * q / 6
                s.bx('wood', a, c, v - 0.1, v + 0.1, ceil(v) - 0.3, ceil(v) + 0.1, '#a87a55', skip=('top',))
        bar(b, 'concrete', s.at(a, v0, ceil(v0) - 0.35), s.at(a, v1, ceil(v1) - 0.35), 0.45, 0.8, '#d5cdbd', False)
        # Lights on rods, and fans between them.
        for j, v in enumerate((-5, -11, -17, -23)):
            m = (a + c) / 2
            h = 4.9 + j * 0.55
            s.bx('panel', m - 1.4, m + 1.4, v - 0.11, v + 0.11, h, h + 0.07, '#ffffff')
            if detail == 0:
                for q in (m - 1.1, m + 1.1):
                    s.post('metal', q, v, 0.012, h + 0.07, ceil(v), '#8b8f92', 3)
                if j % 2 and k % 2:
                    s.post('metal', a + 1.4, v, 0.03, h + 0.2, ceil(v), '#e8e8e4', 5)
                    for f in range(3):
                        ang = f * math.tau / 3 + k
                        p, q = s.at(a + 1.4, v, h + 0.2), s.at(a + 1.4 + math.cos(ang) * 0.75, v + math.sin(ang) * 0.75, h + 0.17)
                        bar(b, 'paint', p, q, 0.16, 0.02, '#e8e8e4')
    # The ends and the back: tiled to shoulder height, blue above as in the photos, windows of the floor over it.
    for u, face in ((u0, 1), (u1, -1)):
        low = [(u, DEEP, 0), (u, 0, 0), (u, 0, 1.3), (u, DEEP, 1.3)]
        high = [(u, DEEP, 1.3), (u, 0, 1.3), (u, 0, ceil(0)), (u, DEEP, ceil(DEEP))]
        for q, tone in ((low, '#c98f74'), (high, '#8fb4c9')):
            s.face('paint', q[::-1] if face > 0 else q, tone)
    w = s.wall(u0, u1, DEEP)
    w.quad('paint', 0, w.length, 0, 1.3, 0, '#c98f74')
    w.quad('paint', 0, w.length, 1.3, ceil(DEEP), 0, '#8fb4c9')
    w.slab('wood', 0, w.length, 5.2, 5.5, 0.25, '#9a6f4e')
    if detail < 2:
        for k in range(int(w.length / 6)):
            a = 1.2 + k * 6
            w.quad('panel', a, a + 3.6, 6.6, 9.0, 0.03, ('#e9ddb4', '#5d6f7c', '#4b5a66')[int(chance(k, seed) * 3)])
            for q in range(5):
                w.quad('paint', a + q * 0.9 - 0.04, a + q * 0.9 + 0.04, 6.6, 9.0, 0.05, FRAME)
            for h in (6.6, 7.8, 8.95):
                w.quad('paint', a, a + 3.6, h, h + 0.08, 0.055, FRAME)
    # Round pillars down the middle.
    for k in range(1, n, 2):
        u = u0 + (u1 - u0) * k / n
        s.post('paint', u, -12.2, 0.42, FLOOR, ceil(-12.2), '#e6e0d2', (16, 8, 5)[detail])
        s.post('brick', u, -12.2, 0.95, FLOOR, 0.62, BRICK, (14, 8, 5)[detail])
        if detail == 0:
            s.post('panel', u, -12.2, 0.46, 1.5, 3.3, ('#1b67a8', '#a3211c', '#1d6b3f', '#c9831a')[k // 2 % 4], 16)
            s.post('paint', u, -12.2, 0.47, 1.42, 1.5, '#ffffff', 16)
            s.post('paint', u, -12.2, 0.47, 3.3, 3.38, '#ffffff', 16)
        s.hard(u - 0.8, u + 0.8, -13.0, -11.4, 0, 3)


DESKS = ('#1f4f9c', '#1d7a47', '#a3211c', '#1f4f9c', '#c98a1a', '#5c2f7d', '#1d7a47', '#1f4f9c', '#a3211c', '#22718c')


def check_in(s):
    """Twenty desks in one row, each with its scale and belt, under a long lit fascia."""
    b, detail = s.b, s.detail
    a, c = 12.0, 92.0
    s.bx('paint', a, c, -24.2, -24.0, FLOOR, 4.2, '#d9dee0')
    s.bx('paint', a - 0.3, c + 0.3, -24.3, -21.4, 3.3, 4.25, '#20364f')
    s.hard(a, c, -24.3, -19.7, 0, 1.4)
    s.hard(a, c, -24.3, -24.0, 0, 4)
    if detail == 2:
        return
    s.bx('metal', a, c, -23.4, -22.5, FLOOR, 0.5, '#4a4f53')  # the belt that takes the bags away
    s.bx('paint', a, c, -23.35, -22.55, 0.5, 0.52, '#1f2123')
    w = s.wall(a, c, -21.4)
    for k in range(20):
        u = a + 2 + k * 4
        tone = DESKS[k // 2 % len(DESKS)]
        s.bx('paint', u - 1.1, u + 0.7, -20.5, -19.9, FLOOR, 1.18, tone)
        s.bx('paint', u - 1.2, u + 0.8, -20.6, -19.7, 1.18, 1.24, '#efeee8')
        s.bx('metal', u + 0.8, u + 1.75, -22.4, -19.9, FLOOR, 0.4, '#8d9397')
        s.bx('paint', u + 0.86, u + 1.69, -22.35, -19.95, 0.4, 0.43, '#26292b')
        if detail:
            continue
        s.bx('paint', u - 0.7, u - 0.2, -20.35, -20.28, 1.3, 1.65, '#1b1d1f')
        s.bx('paint', u - 0.47, u - 0.43, -20.36, -20.27, 1.24, 1.32, '#1b1d1f')
        s.bx('panel', u - 0.67, u - 0.23, -20.37, -20.355, 1.33, 1.62, '#5d8fbd')
        s.bx('panel', u - 1.0, u + 0.6, -19.89, -19.87, 0.5, 0.95, '#ffffff')
        s.bx('panel', u - 0.92, u + 0.52, -19.87, -19.865, 0.62, 0.7, tone)
        s.bx('cloth', u - 0.5, u, -21.6, -21.1, 0.55, 0.62, '#2d3134')
        s.bx('cloth', u - 0.5, u, -21.65, -21.58, 0.62, 1.1, '#2d3134')
        s.post('metal', u - 0.25, -21.35, 0.03, FLOOR, 0.55, '#83898d', 5)
        s.bx('panel', u - 1.5, u + 1.5, -21.39, -21.33, 3.4, 4.15, tone)
        number(b, s, u - 1.05, -21.33, 3.56, str(k + 1) if k < 9 else str((k + 1) // 10) + str((k + 1) % 10), 0.44, '#ffffff')
        s.wall(u - 0.7, u + 1.45, -21.33).write('checkIn', 1.07, 3.66, 0.22, 0.012, '#ffffff', 'panel')
    if detail == 0:
        # Two-way queues between the brass posts, one for each pair of desks' side.
        for k in range(10):
            u = 13.2 + k * 8
            tape(raised(s), [(u, -18.6), (u, -16.6), (u, -14.6)])
            tape(raised(s), [(u + 5.6, -18.6), (u + 5.6, -16.6), (u + 5.6, -14.6)])


def raised(s, h=FLOOR):
    """The same yard standing on the halls' floor."""
    return Yard(s.b, s.solid, s.ground, s.o, s.angle, s.detail, s.y + h)


def scanner(q):
    """A bag scanner with its rollers, and the frame people walk through beside it."""
    q.bx('paint', 0, 0.0, 0, 1.0, 1.5, 1.9, '#d9dcd8')
    q.bx('paint', 0, 1.5, 0, 0.8, 0.12, 1.5, '#a3a9ab')
    for z in (-1.7, 1.75):
        q.bx('paint', 0, 0.6, z, 0.8, 0.1, 1.6, '#7f868a')
        for x in (-0.36, 0.36):
            q.bx('metal', x, 0, z, 0.05, 0.6, 0.05, '#7f868a')
    for z in (-0.96, 0.96):
        q.bx('cloth', 0, 0.68, z, 0.66, 0.5, 0.02, '#1b1c1d')
    q.bx('paint', 0.95, 0.0, -0.4, 0.7, 0.95, 1.1, '#39434b')
    q.bx('panel', 0.95, 1.0, -0.35, 0.5, 0.36, 0.04, '#5aa06a')
    q.hard(0, 0, 0, 1.0, 1.5, 5)
    for x in (-1.55, -0.72):
        q.bx('paint', x, 0, 0, 0.1, 2.2, 0.6, '#ccd2d4')
        q.hard(x, 0, 0, 0.1, 2.2, 0.6)
    q.bx('paint', -1.135, 2.05, 0, 0.93, 0.2, 0.6, '#ccd2d4')
    q.bx('panel', -1.135, 2.1, 0.305, 0.5, 0.08, 0.02, '#46c36a')


def departures(s):
    b, detail = s.b, s.detail
    shell(s, *DEPART, 3)
    check_in(s)
    if detail == 2:
        return
    f = raised(s)
    # Bags are looked at as soon as one is through the door.
    for d in IN_DOORS:
        for k in (0, 1):
            scanner(f.spot(d + 1.5 + k * 3.4 - 2.2, -5.6))
        if detail == 0:
            rail(f, [(d - 2.6, -0.8), (d - 2.6, -7.6)], 0.95)
            rail(f, [(d + 5.4, -0.8), (d + 5.4, -7.6)], 0.95)
    sign(s, 52, -7.9, 4.2, 'security', 0.3, '#22282d', '#ffd34d', both=True, rods=8.4)
    sign(s, 88, -23, 5.0, ['immigration', 'gates'], 0.34, '#d8a51c', '#1b1c1d', rods=8, mat='panel')
    # The frame from which the lit flight boards hang.
    for v in (-2.0, -18.9):
        f2 = 1 if v < -10 else -1
        s.bx('paint', 38.7, 43.3, v - f2 * 0.12 - 0.07, v - f2 * 0.12 + 0.07, 3.4, 5.8, '#1b1d1f')
        for u in (39.2, 42.8):
            s.post('metal', u, v - f2 * 0.12, 0.03, 5.8, 7.4 if v > -10 else 11.6, '#8b9094', 5)
    if detail == 0:
        for r, v in enumerate((-7.5, -9.3)):
            for k in range(5):
                bench(f.spot(66 + k * 2.6, v, math.pi if r else 0.0), 4, '#2f5d9b')
        for k in range(4):
            bench(f.spot(10.0, -4 - k * 2.6, math.pi / 2), 4, '#2f5d9b')
        for k in range(6):
            trolley(f.spot(37.6 + k * 0.32, -1.6, math.pi / 2), 0)
        for u, v in ((62.8, -8.4), (80.5, -8.4), (37, -10.4), (57.5, -10.4)):
            bin_(f.spot(u, v))
        planter(f.spot(47, -9.5), 1.1, 4)
        planter(f.spot(23, -9.5), 1.1, 8)
    booth(f.spot(84.5, -3.0, math.pi), 4.6, 2.4, 2.7, '#1d6b3f', '#ffffff', 'moneyExchange', size=0.26)
    booth(f.spot(91.5, -3.0, math.pi), 4.2, 2.4, 2.7, '#1b67a8', '#ffffff', 'info', size=0.28)
    # Stairs up to the gates, roped off.
    n = 16 if detail == 0 else 6
    for k in range(n):
        t0 = k / n
        s.bx('stone', 93.6, 97.4, -16.0 - 9.4 * (k + 1) / n, -16.0 - 9.4 * k / n, FLOOR, FLOOR + 4.6 * (k + 1) / n, '#cfc9bc')
    s.bx('stone', 93.6, 98.0, DEEP, -25.4, 4.3, 4.75, '#cfc9bc')
    for u in (93.6, 97.4):
        bar(b, 'metal', s.at(u, -16, 1.1), s.at(u, -25.4, 5.7), 0.06, 0.06, STEEL)
        if detail == 0:
            for k in range(0, 9):
                s.post('metal', u, -16 - 9.4 * k / 8.5, 0.02, FLOOR + 4.6 * k / 8.5, FLOOR + 4.6 * k / 8.5 + 0.98, STEEL, 4)
    s.hard(93.4, 98, -26, -15.8, 0, 4)
    tape(f, [(93.4, -15.4), (95.5, -15.4), (97.6, -15.4)])


def carousel(s, u, v, half, deep):
    """The belt that brings the bags: rubber plates round a steel island."""
    b, detail = s.b, s.detail
    n = (40, 20, 10)[detail]
    def loop(out, h):
        r = deep + out
        pts = []
        for k in range(n):
            t = k / n * 2
            if t < 1:
                a = -math.pi / 2 + math.pi * min(1, max(0, t))
                pts.append((u + half + r * math.cos(a), v + r * math.sin(a), h))
            else:
                a = math.pi / 2 + math.pi * (t - 1)
                pts.append((u - half + r * math.cos(a), v + r * math.sin(a), h))
        return pts
    rings = [loop(1.05, FLOOR), loop(1.05, 0.5), loop(0.98, 0.56), loop(0.02, 0.6), loop(-0.05, 0.62), loop(-0.35, 1.0)]
    looks = (('metal', '#aeb5b9'), ('metal', '#cfd4d6'), ('paint', '#2a2c2e'), ('metal', '#aeb5b9'), ('metal', '#c3c9cc'))
    for (lo, hi), (mat, colour) in zip(zip(rings, rings[1:]), looks):
        for k in range(n):
            j = (k + 1) % n
            c = colour if mat == 'metal' or k % 2 else '#34373a'
            s.face(mat, [lo[j], lo[k], hi[k], hi[j]], c)
    s.face('metal', rings[-1][::-1], '#b7bdc1')
    if detail < 2:
        s.bx('paint', u - 1.8, u + 1.8, v - 0.12, v + 0.12, 1.0, 1.3, '#22282d')
        sign(s, u, v, 2.9, 'baggageClaim', 0.34, '#22282d', '#ffd34d', both=True)
        for q in (-1.6, 1.6):
            s.post('metal', u + q, v, 0.05, 1.0, 2.6, '#7d8388', 6)
    s.hard(u - half - deep, u + half + deep, v - deep - 0.6, v + deep + 0.6, 0, 1.0)


def mural(w, u0, u1, y0, y1, detail, seed):
    """The Himalaya over green hills and a stupa, as a lit picture (the game's own drawing)."""
    w.slab('wood', u0 - 0.12, u1 + 0.12, y0 - 0.12, y1 + 0.12, 0.05, '#6b4a30')
    k = 3
    for i in range(k):
        w.quad('panel', u0, u1, y0 + (y1 - y0) * i / k, y0 + (y1 - y0) * (i + 1) / k, 0.055, ('#e8d9c0', '#a9cbe4', '#5f9bd0')[i])
    n = 26 if detail == 0 else 10
    for layer, (base, amp, colour) in enumerate(((0.45, 0.42, '#f4f7fa'), (0.38, 0.3, '#8fa6bf'), (0.24, 0.16, '#5c7f5a'), (0.12, 0.12, '#33613a'))):
        tops = [base + amp * (0.35 + 0.65 * chance(q, layer, seed)) * (0.6 + 0.4 * math.sin(q * 0.55 + layer)) for q in range(n + 1)]
        for q in range(n):
            a, c = u0 + (u1 - u0) * q / n, u0 + (u1 - u0) * (q + 1) / n
            w.b.face('panel', [w.at(a, y0, 0.06 + layer * 0.004), w.at(c, y0, 0.06 + layer * 0.004), w.at(c, y0 + (y1 - y0) * tops[q + 1], 0.06 + layer * 0.004), w.at(a, y0 + (y1 - y0) * tops[q], 0.06 + layer * 0.004)], colour)


def arrivals(s):
    b, detail = s.b, s.detail
    shell(s, *ARRIVE, 7)
    if detail == 2:
        return
    f = raised(s)
    w = s.wall(*ARRIVE, DEEP)
    mural(w, 4, 30, 2.2, 5.0, detail, 5)
    w.write('welcomeNepal', 43.5, 3.2, 0.8, 0.03, '#a3211c')
    w.write('welcomeNe', 43.5, 4.3, 0.8, 0.03, '#a3211c')
    carousel(s, 117, -18, 5.0, 1.7)
    # Customs: the way out between two long tables, and a glass screen that parts it from the belt.
    for u0, u1 in ((103.0, 122.2), (134.8, 143.0)):
        s.bx('stone', u0, u1, -10.2, -9.95, FLOOR, 0.5, '#b8aa98')
        s.wall(u0, u1, -10.08).quad('clear', 0, u1 - u0, 0.5, 2.7, 0, WHITE)
        for k in range(int((u1 - u0) / 2.4) + 1):
            s.bx('paint', u0 + k * 2.4 - 0.04, u0 + k * 2.4 + 0.04, -10.14, -10.0, 0.5, 2.75, FRAME)
        s.bx('paint', u0, u1, -10.15, -10.0, 2.7, 2.8, FRAME)
        s.hard(u0, u1, -10.25, -9.9, 0, 2.7)
    for u in (123.4, 133.4):
        s.bx('metal', u - 0.45, u + 0.45, -11.4, -7.4, 0.85, 0.95, '#b9bfc3')
        s.bx('paint', u - 0.35, u + 0.35, -11.2, -7.6, FLOOR, 0.85, '#36516b')
        s.hard(u - 0.45, u + 0.45, -11.4, -7.4, 0, 1)
    sign(s, 128.4, -9.6, 3.9, 'customs', 0.34, '#1d6b3f', both=True, w=6.4, rods=8.6)
    sign(s, 128.5, -2.0, 3.7, 'exit', 0.36, '#1d7a47', face=-1, w=2.6, rods=7)
    booth(f.spot(147.5, -2.6, math.pi), 5.0, 2.4, 2.7, '#1d6b3f', '#ffffff', 'moneyExchange', size=0.26)
    booth(f.spot(154.6, -2.6, math.pi), 5.0, 2.4, 2.7, '#c8102e', '#ffffff', 'simCards', size=0.28)
    booth(f.spot(157.6, -12.5, -math.pi / 2), 6.0, 2.4, 2.7, '#1f4f9c', '#ffffff', 'info', size=0.3)
    sign(s, 151, -24, 4.4, ['immigration'], 0.34, '#d8a51c', '#1b1c1d', w=5, rods=9)
    # Desks of the immigration officers, at the far end.
    for k in range(4):
        u = 141 + k * 4.4
        s.bx('wood', u - 0.9, u + 0.9, -25.4, -24.0, FLOOR, 1.15, '#a9794f')
        s.bx('paint', u - 1.0, u + 1.0, -25.5, -23.9, 1.15, 1.2, '#4b4643')
        s.bx('clear', u - 0.9, u + 0.9, -23.98, -23.95, 1.2, 1.9, WHITE)
        s.hard(u - 1, u + 1, -25.5, -23.9, 0, 1.5)
    if detail == 0:
        for k in range(4):
            tape(f, [(143.2 + k * 4.4, -22.8), (143.2 + k * 4.4, -20.6), (143.2 + k * 4.4, -18.6)])
        for k in range(9):
            trolley(f.spot(104.2, -12.4 - k * 0.34, 0.0), 0)
        for k in range(3):
            bench(f.spot(139.5 + k * 2.4, -5.0, 0.0), 4, '#3b6f56')
        for k in range(4):
            bench(f.spot(105 + k * 2.4, -5.6, 0.0), 4, '#3b6f56')
        for u, v in ((115.2, -5.6), (136.6, -8.8), (128.5, -14.0)):
            bin_(f.spot(u, v))
        planter(f.spot(121, -4.0), 1.1, 11)
        planter(f.spot(136.5, -4.0), 1.1, 13)


# ---- the forecourt -------------------------------------------------------------------------------

def forecourt(s, segments, lists):
    b, detail = s.b, s.detail
    # Paving from the wall to the kerb, with a line of dark flags each bay.
    step = 4.0 if detail == 0 else 16
    for i in range(int(181 / step)):
        u0 = -8 + i * step
        for v0, v1 in ((0, 8), (8, 16.4), (16.4, 20.25)) if detail == 0 else ((0, 20.25),):
            if 130 <= u0 + step / 2 <= 162 and v1 > 17:
                continue
            k = chance(i, v0)
            s.slab('slabs', u0, u0 + step, v0, v1, PAVED, ('#d9d2c4', '#cdc5b6', '#e0dacd')[int(k * 3)] if (i % 2 or detail) else '#c2b3a4', uv=1.6)
    # A lay-by for the taxis: the paving draws back from the road.
    s.slab('road', 129.6, 162.4, 16.4, 20.6, 0.05, '#ffffff', uv=4)
    for a, c, v in ((-8, 130, 20.25), (162, 173, 20.25), (130, 162, 16.4)):
        n = max(1, round((c - a) / (1.0, 3.0, 12.0)[detail]))
        for k in range(n):
            u0, u1 = a + (c - a) * k / n, a + (c - a) * (k + 1) / n
            tone = (YELLOW, '#202122')[k % 2]
            s.face('paint', [(u0, v, PAVED + 0.01), (u0, v + 0.35, 0.0), (u1, v + 0.35, 0.0), (u1, v, PAVED + 0.01)], tone)
    s.hard(-8, 130, 0, 20.2, -0.5, PAVED)
    s.hard(162, 173, 0, 20.2, -0.5, PAVED)
    s.hard(130, 162, 0, 16.4, -0.5, PAVED)
    f = raised(s, PAVED)
    # Queues before the departures doors, and the policeman's desk at each.
    if detail < 2:
        for d in IN_DOORS:
            rail(f, [(d - 3.2, 1.0), (d - 3.2, 9.0)], 1.0)
            rail(f, [(d + 3.2, 1.0), (d + 3.2, 9.0)], 1.0)
            if detail == 0:
                f.bx('wood', d + 2.0, d + 2.9, 1.6, 2.2, 0, 1.0, '#a9794f', hard=True)
        # The railing behind which families wait, and the roofed sign over it.
        rail(f, [(110.5, 9.5), (147.5, 9.5)], 1.05, '#c9ced1', 2.0, 3)
        rail(f, [(110.5, 9.5), (110.5, 7.8)], 1.05, '#c9ced1')
        sign(s, 119, 9.7, 4.0, 'waiting', 0.24, '#1b67a8', both=True, rods=6.5)
        sign(s, 138, 9.7, 4.0, ['welcomeNe', 'welcomeNepal'], 0.3, '#a3211c', both=True, rods=6.5)
        sign(s, 60, 13.6, 5.2, 'departure', 0.36, '#1b67a8', both=True, rods=6.9)
        sign(s, 84, 13.6, 5.2, 'parking', 0.36, '#1b67a8', both=True, rods=6.9)
        sign(s, 110, 13.6, 5.2, 'arrival', 0.36, '#1d6b3f', both=True, rods=6.9)
        for k, d in enumerate((44.5, 70, 96)):
            sign(s, d, 16.6, 5.3, f'glyph{"ABC"[k]}', 0.6, '#1b67a8', both=True, rods=6.9)
        sign(s, 146, 14.6, 4.6, 'taxi', 0.5, '#e6b012', '#1b1c1d', both=True, rods=6.8)
    booth(f.spot(153.6, 2.2), 5.2, 2.4, 2.8, '#1d7a3c', '#ffffff', 'prepaidTaxi', '#f3d766', 0.3)
    booth(f.spot(160.4, 2.2), 4.4, 2.4, 2.8, '#1b67a8', '#ffffff', 'moneyExchange', size=0.26)
    booth(f.spot(74.0, 2.0), 4.4, 2.2, 2.7, '#a3211c', '#ffffff', 'info', size=0.28)
    if detail == 0:
        for u, n in ((56.6, 14), (104.0, 12), (166.0, 8)):
            for k in range(n):
                trolley(f.spot(u, 2.2 + k * 0.34 if n < 14 else 11.2 + k * 0.34, 0.0), 0, k, 0 < k)
        for k, u in enumerate((45, 63, 68.5, 80, 86, 92)):
            bench(f.spot(u, 1.6), 4)
            if k % 2:
                bin_(f.spot(u + 1.9, 1.6))
        for u in (114, 120, 126, 132, 138, 144):
            bench(f.spot(u, 14.6, math.pi), 4)
        for u in (12, 44, 66, 90, 106):
            planter(f.spot(u, 15.4), 1.4, int(u))
        for u in (48.4, 72, 100, 128.6):
            bin_(f.spot(u, 15.6))
    # Posts along the kerb, open at the crossings.
    if detail < 2:
        for k in range(61):
            u = -6 + k * 2.2
            if any(abs(u - q) < 2.6 for q in (37, 112)) or (k % 2 and detail):
                continue
            x, y, z = f.at(u, 19.4)
            bollard(b, x, y, z, detail, '#d8b01c')


def bays(s_at, u0, u1, v0, v1, step, colour='#f1f0ea', lift=0.075):
    """White lines between parking places."""
    n = round((u1 - u0) / step)
    for k in range(n + 1):
        u = u0 + (u1 - u0) * k / n
        s_at('marking', u - 0.055, u + 0.055, v0, v1, colour, lift)


def car_park(s, segments, ground, lists):
    """The park across the road: tarmac, painted places, a low planted wall along the drop-off road, lamps and signs."""
    b, detail = s.b, s.detail
    cell = 4 if detail == 0 else 12
    def lay(mat, u0, u1, v0, v1, colour, lift):
        # laid in pieces short enough to follow the ground
        n, m = max(1, math.ceil((u1 - u0) / cell)), max(1, math.ceil((v1 - v0) / cell))
        for i in range(n):
            for j in range(m):
                a, c, p, q = u0 + (u1 - u0) * i / n, u0 + (u1 - u0) * (i + 1) / n, v0 + (v1 - v0) * j / m, v0 + (v1 - v0) * (j + 1) / m
                f = []
                for u, v in ((a, q), (c, q), (c, p), (a, p)):
                    x, z = s.p(u, v)
                    f.append((x, ground(x, z) + lift, z))
                b.face(mat, f, colour, uv=[(u / 4, v / 4) for u, v in ((a, q), (c, q), (c, p), (a, p))])
    lay('road', -6, 145, 36.6, 52.4, '#ffffff', 0.035)
    if detail < 2:
        for u0, u1 in ((2.5, 32.5), (41.5, 107.5)):
            bays(lay, u0, u1, 37.2, 42.2, 3.0)
        for u0, u1 in ((2.5, 50.5), (65.5, 107.5)):
            bays(lay, u0, u1, 47.2, 52.2, 3.0)
        for u0, u1, v in ((2.5, 32.5, 37.2), (41.5, 107.5, 37.2), (2.5, 50.5, 52.1), (65.5, 107.5, 52.1)):
            lay('marking', u0, u1, v - 0.05, v + 0.05, '#f1f0ea', 0.076)
        # Zebras over the drop-off road, where the map has them.
        for u in (37, 112):
            for k in range(6):
                v = 21.1 + k * 0.98
                lay('marking', u - 1.7, u + 1.7, v, v + 0.5, '#f1f0ea', 0.13)
    y = lambda u, v: ground(*s.p(u, v))
    # The planted strip between the road and the park.
    for u0, u1 in ((-5, 33.6), (40.4, 108.6), (115.4, 128)):
        n = max(1, round((u1 - u0) / (4, 8, 40)[detail]))
        for k in range(n):
            a, c = u0 + (u1 - u0) * k / n, u0 + (u1 - u0) * (k + 1) / n
            for v in (29.4, 35.6):
                h = y((a + c) / 2, v) - s.y
                s.bx('brick', a, c, v - 0.17, v + 0.17, h - 0.4, h + 0.5, BRICK, skip=('bottom',))
                s.bx('stone', a, c, v - 0.23, v + 0.23, h + 0.5, h + 0.58, '#d6bfb0')
                s.hard(a, c, v - 0.17, v + 0.17, h - 0.3, h + 0.55)
            q = [(a, 35.4), (c, 35.4), (c, 29.6), (a, 29.6)]
            b.face('lawn', [(x, ground(x, z) + 0.34, z) for x, z in (s.p(*w) for w in q)], '#ffffff')
            if detail < 2:
                m = (a + c) / 2
                x, z = s.p(m, 32.5 + (k % 3 - 1) * 1.2)
                r = 0.5 + 0.35 * chance(k, u0)
                if k % 2:
                    tree(s, lists, x, z, 0.75 + r * 0.5, True)
                else:
                    clipped(b, x, ground(x, z) + 0.34 + r * 0.8, z, r, detail, ('#36552b', '#4a6b2c', '#5d3b34')[k % 3], 0.9, k)
        if detail < 2:
            for k in range(int((u1 - u0) / 9.5) + 1):
                x, z = s.p(u0 + 1.5 + k * 9.5, 30.6)
                banner(b, x, ground(x, z) + 0.3, z, 8.0, BANNERS[(k * 3 + int(u0)) % len(BANNERS)], detail, 0.9)
        hedge(b, s.p(u0 + 0.6, 35.0), s.p(u1 - 0.6, 35.0), lambda x, z: ground(x, z) + 0.3, max(1, detail), [], 0.6, '#5b7430')
    for k in range(6):
        x, z = s.p(8 + k * 21, 32.5)
        lamp(b, x, ground(x, z) + 0.2, z, s.angle - math.pi / 2, detail, 9.5, 2.8)
        x, z = s.p(8 + k * 19, 53.6)
        if clearance((x, z), segments) > 0.5:
            lamp(b, x, ground(x, z), z, s.angle - math.pi / 2, detail, 9.5, 2.8, s.solid)
    if detail < 2:
        q = s.spot(-3.4, 47.5)
        q.o = (q.o[0], y(-3.4, 47.5), q.o[2])
        for x in (-0.9, 0.9):
            q.bx('metal', x, 0, 0, 0.09, 3.6, 0.09, '#8b9094')
        q.bx('panel', 0, 2.3, 0, 2.4, 1.3, 0.1, '#1b4f9c')
        q.write('parking', 0, 2.55, 0.06, 0.28, '#ffffff')
        q.write('parking', 0, 2.55, -0.06, 0.28, '#ffffff', back=True)
        q.write('glyph1', 0, 3.02, 0.06, 0.4, '#ffffff')
        # The booth where one pays on the way out.
        q = s.spot(62.4, 50.2, math.pi / 2)
        q.o = (q.o[0], y(62.4, 50.2), q.o[2])
        booth(q, 2.2, 1.8, 2.5, '#e6b012', '#1b1c1d', 'payHere', size=0.24)


def loop_roof(s, segments, ground):
    """The red roof over the walk round the pick-up loop, on steel posts."""
    b, detail = s.b, s.detail
    ring = [tuple(p) for p in MORE['loopRoof'][:-1]]
    # Its outline runs up the inner side and back down the outer one.
    far = max(range(len(ring)), key=lambda k: math.dist(ring[k], ring[0]))
    cut = 20
    inner, outer = ring[:cut], ring[cut:][::-1]
    n = 20
    def along(line, t):
        d = [math.dist(p, q) for p, q in zip(line, line[1:])]
        w = t * sum(d)
        for k, q in enumerate(d):
            if w <= q or k == len(d) - 1:
                f = min(1, w / q)
                return (line[k][0] + (line[k + 1][0] - line[k][0]) * f, line[k][1] + (line[k + 1][1] - line[k][1]) * f)
            w -= q
    pts = [(along(inner, k / n), along(outer, k / n)) for k in range(n + 1)]
    top = lambda p: ground(*p) + 3.7
    for k, ((a, c), (d, e)) in enumerate(zip(pts, pts[1:])):
        m0, m1 = [((p[0] + q[0]) / 2, max(top(p), top(q)) + 0.7, (p[1] + q[1]) / 2) for p, q in ((a, c), (d, e))]
        for p, q in ((a, d), (e, c)):
            P, Q = (p[0], top(p), p[1]), (q[0], top(q), q[1])
            f = [P, Q, m1, m0] if (p, q) == (a, d) else [P, Q, m0, m1]
            up = (f[1][0] - f[0][0]) * (f[2][2] - f[0][2]) - (f[1][2] - f[0][2]) * (f[2][0] - f[0][0]) < 0
            b.face('metal', f if up else f[::-1], '#a5382c')
            b.face('metal', [(x, y - 0.06, z) for x, y, z in (f[::-1] if up else f)], '#c9b9ae')
        if k % (2 if detail == 0 else 4) == 0:
            for p, q in ((a, c), (c, a)):
                x, z = p[0] * 0.93 + q[0] * 0.07, p[1] * 0.93 + q[1] * 0.07
                if clearance((x, z), segments) < 0.6:
                    continue
                y = ground(x, z)
                b.tube('metal', (x, y, z), 0.07, 0.07, 3.72, 6 if detail == 0 else 4, '#d9d6cc')
                if detail == 0:
                    s.solid.box('collision', (x, y + 1.4, z), (0.2, 2.8, 0.2))
        # Brick paving under it.
        f = [(p[0], ground(*p) + 0.07, p[1]) for p in (a, d, e, c)]
        up = (f[1][0] - f[0][0]) * (f[2][2] - f[0][2]) - (f[1][2] - f[0][2]) * (f[2][0] - f[0][0]) < 0
        b.face('slabs', f if up else f[::-1], '#d2b3a2')


# ---- offices and tower ---------------------------------------------------------------------------

def offices(s, ground):
    b, detail = s.b, s.detail
    # Three floors in two blocks with a recessed joint, from the outlines; the flight controllers' block bears the name.
    base = max(ground(*s.p(u, v)) for u in (-104, -61, -25) for v in (-10, -25)) + 0.2
    for u0, u1, v0, v1, high in ((-61.4, -25.7, -25.7, -10.2, 12.0), (-104.1, -67.6, -25.9, -10.1, 12.4), (-67.6, -61.4, -24.9, -15.9, 11.2)):
        walls, h = s.block(u0, u1, v0, v1, high, 'brick', BRICK, base)
        for i, w in enumerate(walls):
            w.quad('stone', 0, w.length, -4, 0, 0, '#a99a8a')
            if i == 0 and u0 == -61.4:
                # The main door in its tall recess, two windows from the south end.
                mid = w.length - 9.0
                for k, (a, c) in enumerate(((0, mid - 2.6), (mid + 2.6, w.length))):
                    part = Wall(b, (w.a[0] + w.e[0] * a, w.a[1] + w.e[1] * a), (w.a[0] + w.e[0] * c, w.a[1] + w.e[1] * c), h)
                    for f in range(3):
                        strips(part, 0.9 + f * 3.75, 1.65, 5.6, detail, 0.7, 0.82)
                w.quad('glass', mid - 2.2, mid + 2.2, 0, 8.6, 0.02, WHITE)
                if detail < 2:
                    for q in range(5):
                        w.slab('brick' if q in (0, 4) else 'paint', mid - 2.3 + q * 1.1, mid - 2.3 + q * 1.1 + (0.3 if q in (0, 4) else 0.08), 0, 8.8, 0.3 if q in (0, 4) else 0.1, BRICK if q in (0, 4) else FRAME)
                    for q in (3.0, 5.8):
                        w.slab('concrete', mid - 2.2, mid + 2.2, q, q + 0.3, 0.12, '#c6bfb2')
                    w.slab('concrete', mid - 3.2, mid + 3.2, 3.0, 3.25, 2.2, '#cfc8ba')
            elif w.length > 6:
                for f in range(3):
                    strips(w, 0.9 + f * 3.75, 1.65, 5.6, detail, 0.8, 0.82)
            # The brick runs up past the roof, with a course on edge along its top.
            w.slab('brick', -0.12, w.length + 0.12, high - 0.9, high + 0.75, 0.14, BRICK, -0.35)
            w.slab('brick', -0.16, w.length + 0.16, high + 0.75, high + 0.9, 0.2, DARK_BRICK, -0.4)
            if detail == 0 and w.length > 20:
                for q in range(2):
                    x = w.length * (0.02 + 0.96 * q)
                    p = w.at(x, 0, 0.12)
                    b.tube('metal', (p[0], h, p[2]), 0.06, 0.06, high, 6, '#8d8f8e')
    # The name stands along the edge of the roof on a frame.
    w = s.wall(-60.5, -27.0, -10.6)
    w.y = base + 12.9
    n = 12
    if detail < 2:
        w.write('airport', w.length / 2, 0.4, min(1.75, (w.length - 1) / wide('airport', 1)), 0.0, '#ffffff', 'panel')
        for k in range(n + 1):
            p = w.at(w.length * k / n, 0, -0.1)
            b.tube('metal', p, 0.03, 0.03, 0.45, 4, '#9aa0a3')
        for q in (0.25,):
            limb(b, 'metal', w.at(0, q, -0.06), w.at(w.length, q, -0.06), 0.03, 0.03, '#9aa0a3', 4)
    else:
        w.quad('paint', w.length * 0.12, w.length * 0.88, 0.5, 1.6, 0, '#c9cac6')
    # Masts, a water tank and coolers on the roof.
    top = base + 12.0 - s.y
    if detail < 2:
        for k, (u, v, h) in enumerate(((-100, -22, 7), (-92, -14, 5), (-78, -20, 9), (-56, -20, 6), (-49, -14, 4), (-30, -22, 8), (-88, -21, 11))):
            s.post('metal', u, v, 0.045, top, top + h, '#a9aeb1', 5, 0.02)
        for u, v in ((-97, -18), (-72, -15), (-54, -23)):
            x, h_, z = s.at(u, v, top + 0.9)
            b.tube('paint', (x, h_, z), 0.75, 0.75, 1.4, 12 if detail == 0 else 6, '#26292b')
            s.bx('metal', u - 0.8, u + 0.8, v - 0.8, v + 0.8, top + 0.3, top + 0.9, '#7f8487')
        for k in range(7):
            s.bx('metal', -84 + k * 3.1, -83 + k * 3.1, -24, -23.2, top + 0.3, top + 1.2, '#d3d6d6')
    walls, h = s.raised(outline(CIVIC['officesEast']), 7.6, 'brick', BRICK)
    for w in walls:
        if w.length > 8:
            for f in range(2):
                strips(w, 0.9 + f * 3.7, 1.6, 5.4, detail, 0.7)
        w.slab('brick', -0.1, w.length + 0.1, 7.2, 8.2, 0.12, BRICK, -0.3)


def control_tower(b, solid, ground, x, z, detail):
    """A square shaft with pale green faces between white corners, and a red-rimmed cab leaning outward."""
    # Lifted 3.5 m at the foot, for the cab to clear the offices' roof by as much as in the user's pictures.
    foot = ground(x, z)
    y = foot + 3.5
    turn = TURN  # it stands square with the offices
    n = 8
    GREEN, CREAMY, RED = '#c3d6c6', '#f2f1ea', '#c02a26'
    q = Spot(type('Y', (), dict(b=b, solid=solid, detail=detail))(), (x, y, z), -turn)
    r = 2.9
    q.bx('render', 0, -4.5, 0, r * 2 - 0.5, 25.9, r * 2 - 0.5, GREEN, skip=('bottom',))
    for a in (-1, 1):
        for c in (-1, 1):
            q.bx('render', a * (r - 0.42), -4.5, c * (r - 0.42), 0.84, 25.9, 0.84, CREAMY, skip=('bottom',))
    if detail < 2:
        for k in range(4):
            f = Spot(q, (x, y, z), -turn + k * math.pi / 2)
            for h in range(6):
                f.bx('render', 0, 2.0 + h * 3.1, r - 0.25, 2.0, 0.16, 0.1, CREAMY)
                f.bx('glass' if h % 2 or detail else 'lit', 0, 2.3 + h * 3.1, r - 0.26, 1.7, 1.9, 0.08, WHITE)
                for u in (-0.55, 0.0, 0.55):
                    f.bx('paint', u, 2.3 + h * 3.1, r - 0.24, 0.06, 1.9, 0.1, FRAME)
            f.bx('paint', 0, 18.9, r - 0.25, 1.9, 1.5, 0.1, '#a8332d')
    # The cab: a skirt opening out, the gallery, then the glass under its white and red roof.
    rot = turn + math.pi / 8
    def ring(rad, h):
        return [(x + rad * math.cos(rot - k * math.tau / n), y + h, z + rad * math.sin(rot - k * math.tau / n)) for k in range(n)]
    def band(mat, r0, h0, r1, h1, colour):
        lo, hi = ring(r0, h0), ring(r1, h1)
        for k in range(n):
            j = (k + 1) % n
            b.face(mat, [lo[k], lo[j], hi[j], hi[k]], colour)
    band('render', 3.1, 20.2, 4.7, 21.7, CREAMY)
    band('paint', 4.7, 21.7, 5.2, 21.9, RED)
    band('paint', 5.2, 21.9, 5.2, 22.35, RED)
    b.face('concrete', ring(5.2, 22.35), '#c7c5bd')
    band('render', 3.7, 22.35, 3.7, 23.3, CREAMY)
    band('glass', 3.7, 23.3, 4.75, 26.2, WHITE)
    band('paint', 4.75, 26.2, 5.15, 26.35, RED)
    band('render', 5.15, 26.35, 5.15, 27.05, CREAMY)
    band('paint', 5.2, 27.05, 5.2, 27.3, RED)
    b.face('concrete', ring(5.2, 27.3), '#cfcfca')
    if detail < 2:
        lo, hi = ring(3.74, 23.3), ring(4.8, 26.2)
        for k in range(n):
            bar(b, 'paint', lo[k], hi[k], 0.2, 0.2, RED)
            j = (k + 1) % n
            if detail == 0:
                for t in (0.33, 0.67):
                    p, w = [tuple(e[k][i] + (e[j][i] - e[k][i]) * t for i in range(3)) for e in (lo, hi)]
                    bar(b, 'paint', p, w, 0.06, 0.08, '#2b2d2f')
        posts = ring(5.05, 22.35)
        for k in range(n):
            j = (k + 1) % n
            for t in (0, 0.33, 0.67) if detail == 0 else (0,):
                p = tuple(posts[k][i] + (posts[j][i] - posts[k][i]) * t for i in range(3))
                b.tube('metal', p, 0.035, 0.035, 1.1, 5, '#eceeec')
            for h in (0.4, 0.75, 1.1) if detail == 0 else (1.1,):
                limb(b, 'metal', (posts[k][0], posts[k][1] + h, posts[k][2]), (posts[j][0], posts[j][1] + h, posts[j][2]), 0.03, 0.03, '#eceeec', 4)
        for k in range(12):
            a, d = k * 0.9, 1.2 + 3.0 * chance(k, 5)
            b.tube('metal', (x + math.cos(a) * d, y + 27.3, z + math.sin(a) * d), 0.045, 0.02, 1.6 + 2.8 * chance(k, 9), 5, '#c9ccd0')
        b.tube('paint', (x, y + 27.3, z), 0.5, 0.5, 0.9, 10, '#e9e9e4')
    if detail == 0:
        solid.box('collision', (x, foot + 6, z), (r * 2, 14, r * 2), yaw=-turn)


# ---- the round garden ----------------------------------------------------------------------------

def round_garden(s, segments, ground, lists):
    b, solid, detail = s.b, s.solid, s.detail
    cx, cz = s.p(*ROUND)
    n = (48, 24, 14)[detail]
    circle = lambda r, m=n, t=0.0: [(cx + r * math.cos(k * math.tau / m + t), cz + r * math.sin(k * math.tau / m + t)) for k in range(m)]
    # As far out as the road lets it.
    R = min(clearance(p, segments) + 20 for p in circle(20.0, 72)) - 0.35
    kerb(b, circle(R, 60), ground, detail, True)
    # Hedge, chain, then the brick wall that holds the lawn.
    if detail < 2:
        pts = circle(R - 1.0, 60)
        for k, (p, q) in enumerate(zip(pts, pts[1:] + pts[:1])):
            hedge(b, p, q, ground, 1 if detail or k % 2 else 0, [], 0.42, '#5f7a2c')
        chain(b, circle(R - 1.9, 40), ground, detail, 0.85, True, 0.05)
    def ringwall(r, h0, h1, thick, mat='brick', cap='#d9b6a4', m=n):
        """`h0` under and `h1` over the ground at each of its points."""
        a, c = circle(r, m), circle(r - thick, m)
        for k in range(m):
            j = (k + 1) % m
            lo, hi = (lambda p: ground(*p) - h0), (lambda p: ground(*p) + h1)
            b.face(mat, [(a[j][0], lo(a[j]), a[j][1]), (a[k][0], lo(a[k]), a[k][1]), (a[k][0], hi(a[k]), a[k][1]), (a[j][0], hi(a[j]), a[j][1])], BRICK)
            b.face('stone', [(a[j][0], hi(a[j]), a[j][1]), (a[k][0], hi(a[k]), a[k][1]), (c[k][0], hi(a[k]), c[k][1]), (c[j][0], hi(a[j]), c[j][1])], cap)
            b.face(mat, [(c[k][0], lo(a[k]), c[k][1]), (c[j][0], lo(a[j]), c[j][1]), (c[j][0], hi(a[j]), c[j][1]), (c[k][0], hi(a[k]), c[k][1])], DARK_BRICK)
            if detail == 0:
                m_ = ((a[k][0] + a[j][0]) / 2, (a[k][1] + a[j][1]) / 2)
                solid.box('collision', (m_[0], ground(*m_) + h1 / 2, m_[1]), (math.dist(a[k], a[j]), h1 + 0.4, thick), yaw=math.atan2(-(a[j][1] - a[k][1]), a[j][0] - a[k][0]))
    ringwall(R - 3.0, 0.3, 0.75, 0.35)
    # The lawn climbs a little to the paved middle, in rings of small pieces.
    rings = [R - 3.3, R - 6.0, R - 8.8, 10.4]
    for i, (r0, r1) in enumerate(zip(rings, rings[1:])):
        o, k_ = circle(r0), circle(r1)
        for k in range(n):
            j = (k + 1) % n
            f = [o[j], o[k], k_[k], k_[j]]
            b.face('lawn', [(x, ground(x, z) + 0.45 + 0.1 * (i + (1 if e > 1 else 0)), z) for e, (x, z) in enumerate(f)], '#ffffff', shade=[0.9 + 0.1 * chance(k, i)] * 4)
    # Brick tiers with little niches, round the water and the monument.
    top = ground(cx, cz)
    for r, h, m in ((10.4, 1.35, 32), (7.6, 2.05, 24)):
        m = m if detail < 2 else 12
        lathe(b, 'brick', cx, cz, [(r, top - 1.2), (r, top + h)], m, BRICK)
        lathe(b, 'stone', cx, cz, [(r, top + h - 0.16), (r + 0.16, top + h - 0.12), (r + 0.16, top + h), (r - 0.5, top + h)], m, '#d9b6a4')
        if detail == 0:
            for k in range(m // 2):
                a = (k + 0.5) * math.tau / (m // 2)
                f = Spot(s, (cx + r * math.cos(a) * 0.995, top + h - 0.85, cz + r * math.sin(a) * 0.995), math.pi / 2 - a)
                f.bx('paint', 0, 0, 0.02, 0.32, 0.42, 0.06, '#2a1c17')
                f.bx('stone', 0, -0.08, 0.05, 0.6, 0.08, 0.16, '#d9b6a4')
                f.quad('stone', [(-0.28, 0.42, 0.08), (0.28, 0.42, 0.08), (0, 0.66, 0.08)], '#d9b6a4')
    solid_n = 16
    if detail == 0:
        for k in range(solid_n):
            a = k * math.tau / solid_n
            solid.box('collision', (cx + 5 * math.cos(a), top + 0.4, cz + 5 * math.sin(a)), (4.2, 3.0, 10.4), yaw=math.pi / 2 - a)
    b.face('slabs', [(cx + 10.0 * math.cos(-k * math.tau / 24), top + 1.33, cz + 10.0 * math.sin(-k * math.tau / 24)) for k in range(24)], '#d2b3a2')
    b.face('stone', [(cx + 7.2 * math.cos(-k * math.tau / 24), top + 1.62, cz + 7.2 * math.sin(-k * math.tau / 24)) for k in range(24)], '#7e9aa0')
    b.face('blueglass', [(cx + 7.1 * math.cos(-k * math.tau / 24), top + 1.8, cz + 7.1 * math.sin(-k * math.tau / 24)) for k in range(24)], '#4d8790')
    # The monument: a dark stone pillar on steps, with a clay vase and bud on its head.
    q = Spot(s, (cx, top, cz), -s.angle)
    for k, (w, h0, h1, mat, tone) in enumerate(((4.6, 1.2, 2.1, 'brick', BRICK), (3.4, 2.1, 2.9, 'stone', '#8f867c'), (2.4, 2.9, 3.5, 'brick', BRICK))):
        q.bx(mat, 0, h0, 0, w, h1 - h0, w, tone)
        q.bx('stone', 0, h1, 0, w + 0.24, 0.12, w + 0.24, '#d9b6a4')
    q.bx('stone', 0, 3.6, 0, 1.3, 4.2, 1.3, '#4c4744')
    q.bx('stone', 0, 7.8, 0, 1.7, 0.22, 1.7, '#d08a6c')
    lathe(b, 'render', cx, cz, [(0.78, top + 8.0), (0.86, top + 8.25), (0.5, top + 8.5), (0.42, top + 8.75), (0.78, top + 9.1), (0.8, top + 9.45), (0.4, top + 9.75), (0.52, top + 9.95), (0.2, top + 10.3), (0.02, top + 10.7)], (12, 8, 5)[detail], '#d27a55')
    if detail == 0:
        for k in range(4):
            f = Spot(s, (cx, top, cz), -s.angle + k * math.pi / 2)
            f.bx('gilt', 0, 5.0, 0.66, 0.7, 1.0, 0.04, '#c9a24a')
            for x in (-1.9, 1.9):
                f.bx('stone', x, 1.35, 5.4, 0.8, 1.5, 0.8, '#8f867c')
                b.tube('render', f.pt(x, 2.85, 5.4), 0.25, 0.4, 0.35, 10, '#d27a55')
    # Water jets, thin and clear.
    if detail < 2:
        for k in range(10 if detail == 0 else 5):
            a = k * math.tau / (10 if detail == 0 else 5)
            for i in range(3):
                h0, h1 = 1.8 + i * 0.7, 2.5 + i * 0.7
                r0, r1 = 5.6 - i * 0.35, 5.25 - i * 0.35
                limb(b, 'clear', (cx + r0 * math.cos(a), top + h0, cz + r0 * math.sin(a)), (cx + r1 * math.cos(a), top + h1, cz + r1 * math.sin(a)), 0.07, 0.11, '#ffffff', 5)
    # Flags of every colour, clipped bushes and beds on the lawn.
    m = 14
    for k in range(m):
        a = k * math.tau / m + 0.2
        r = R - 4.2
        x, z = cx + r * math.cos(a), cz + r * math.sin(a)
        banner(b, x, ground(x, z) + 0.4, z, 8.6, BANNERS[k * 3 % len(BANNERS)], detail, 0.9, solid)
    if detail < 2:
        for k in range(30):
            a = k * math.tau / 30 + 0.05
            r = R - (5.4 if k % 2 else 7.6)
            x, z = cx + r * math.cos(a), cz + r * math.sin(a)
            size = 0.45 + 0.4 * chance(k, 4)
            clipped(b, x, ground(x, z) + 0.5 + size * 0.75, z, size, detail, ('#36552b', '#6b7a2a', '#2f4a28', '#5d3b34')[k % 4], 1.25 if k % 5 == 0 else 0.92, k)
        for k in range(10):
            a = k * math.tau / 10 + 0.42
            x, z = cx + (R - 6.6) * math.cos(a), cz + (R - 6.6) * math.sin(a)
            bed(b, x, z, 0.95, lambda p, q: ground(p, q) + 0.5, detail, seed=k)


def islands(s, segments, ground, lists):
    """The small greens between the roads round it: pink kerbs, grass, a clump of clipped bushes in a ring of stones."""
    b, detail = s.b, s.detail
    for n, ring in enumerate(MORE['greens']):
        ring = outline(ring)
        # Drawn in until clear of the game's own roads, which are not quite where the map's kerbs are.
        cx, cz = (sum(p[i] for p in ring) / len(ring) for i in (0, 1))
        pts = []
        for x, z in ring:
            t = 1.0
            while t > 0.05 and clearance((cx + (x - cx) * t, cz + (z - cz) * t), segments) < 0.3:
                t -= 0.05
            pts.append((cx + (x - cx) * t, cz + (z - cz) * t))
        area = abs(sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(pts, pts[1:] + pts[:1]))) / 2
        if area < 9 or clearance((cx, cz), segments) < 0.6:
            continue
        for a, c in zip(pts, pts[1:] + pts[:1]):
            d = math.dist(a, c)
            if d < 0.15:
                continue
            # A low kerb that follows the ground, its inner edge drawn in toward the middle.
            k_ = max(1, round(d / (1.5, 4, 20)[detail]))
            for i in range(k_):
                p, q = (tuple(a[w] + (c[w] - a[w]) * t for w in (0, 1)) for t in (i / k_, (i + 1) / k_))
                pi, qi = (tuple(w[h] + ((cx, cz)[h] - w[h]) * min(0.5, 0.42 / (math.dist(w, (cx, cz)) or 1)) for h in (0, 1)) for w in (p, q))
                f = [(w[0], ground(*p if w in (p, pi) else q) + 0.17, w[1]) for w in (p, q, qi, pi)]
                area_ = sum(f[t][0] * f[(t + 1) % 4][2] - f[(t + 1) % 4][0] * f[t][2] for t in range(4))
                b.face('paint', f if area_ < 0 else f[::-1], '#e2b7a6')
                side = [(p[0], ground(*p) - 0.12, p[1]), (q[0], ground(*q) - 0.12, q[1]), (q[0], ground(*q) + 0.17, q[1]), (p[0], ground(*p) + 0.17, p[1])]
                b.face('paint', side if area_ < 0 else [side[1], side[0], side[3], side[2]], '#c99a88')
        pave_in(b, 'lawn', [(p[0] + (cx - p[0]) * 0.04, p[1] + (cz - p[1]) * 0.04) for p in pts], ground, 0.14, '#ffffff', (3, 8, 30)[detail], 0.12)
        if detail == 2:
            continue
        room = min(clearance((cx, cz), segments), 3.4)
        if room > 1.6:
            for k in range(5):
                a = k * math.tau / 5 + n
                r = 0 if k == 0 else 0.55 * room * 0.7
                x, z, q = cx + r * math.cos(a), cz + r * math.sin(a), min(0.95, room * 0.3) * (1.1 if k == 0 else 0.7 + 0.3 * chance(k, n))
                clipped(b, x, ground(x, z) + 0.1 + q * 0.7, z, q, detail, ('#3c5f2c', '#5d3b34', '#36552b', '#4b6e2f', '#54402f')[k], 0.88, n * 9 + k)
            if area > 60:
                # A tree clipped to an umbrella, as on the way in.
                for x, z in ((cx + room * 0.95, cz), (cx, cz + room * 0.95)):
                    if n % 2 == 0 and clearance((x, z), segments) > 1.4:
                        b.tube('wood', (x, ground(x, z), z), 0.13, 0.09, 1.9, (8, 5, 4)[detail], '#6a5442')
                        clipped(b, x, ground(x, z) + 2.35, z, 1.35, detail, '#2f5a26', 0.52, n)
                        break
            for k in range(6):
                p = pts[k * len(pts) // 6]
                x, z = p[0] * 0.72 + cx * 0.28, p[1] * 0.72 + cz * 0.28
                if math.dist((x, z), (cx, cz)) > min(room * 0.8, 2.6) + 0.8:
                    tree(s, lists, x, z, 0.65 + 0.35 * chance(k, n), True)
            stones(b, cx, cz, min(room * 0.8, 2.6), lambda x, z: ground(x, z) + 0.18, detail, 16)
        for k, p in enumerate(pts[::4]):
            q = (p[0] * 0.8 + cx * 0.2, p[1] * 0.8 + cz * 0.2)
            bollard(b, q[0], ground(*q) + 0.2, q[1], detail, '#4b5054', True)
            if k % 2 == 0 and area > 40:
                bed(b, p[0] * 0.55 + cx * 0.45, p[1] * 0.55 + cz * 0.45, 0.7, lambda x, z: ground(x, z) + 0.2, detail, seed=n * 5 + k)


def road_dressing(s, segments, ground, lists):
    """Curved lamps, a STOP sign and hoardings round the garden, and hedges along the approach."""
    b, solid, detail = s.b, s.solid, s.detail
    cx, cz = s.p(*ROUND)
    placed = []
    for k in range(48):
        a = k * math.tau / 48
        for r in (31, 32, 33, 34):
            x, z = cx + r * math.cos(a), cz + r * math.sin(a)
            if 0.8 < clearance((x, z), segments) < 2.2 and all(math.dist((x, z), p) > 15 for p in placed):
                placed.append((x, z))
                lamp(b, x, ground(x, z), z, math.atan2(cz - z, cx - x), detail, 9.5, 2.6, solid)
                break
    if detail < 2:
        # By the way in from the gate, as in the user's picture: STOP on a striped post under a hoarding.
        best = min(((clearance((x, z), segments), x, z) for x in range(-886, -868) for z in range(-1186, -1158) if clearance((x, z), segments) > 0.7), default=None)
        if best:
            _, x, z = best
            y = ground(x, z)
            q = Spot(s, (x, y, z), math.atan2(-893 - x, -1186 - z))
            for k in range(8):
                q.bx('paint', 0, k * 0.4, 0, 0.13, 0.4, 0.13, ('#1b1c1d', '#f2f2ee')[k % 2])
            f = [(0.42 * math.cos(math.pi / 8 + k * math.pi / 4), 2.55 + 0.42 * math.sin(math.pi / 8 + k * math.pi / 4), 0.09) for k in range(8)]
            q.quad('paint', f, '#7d1d1b')
            q.quad('paint', [(p[0], p[1], 0.07) for p in f[::-1]], '#9a9d9f')
            q.write('stop', 0, 2.45, 0.1, 0.2, '#ffffff', 'paint')
            q.bx('paint', 0, 3.2, 0, 0.95, 1.5, 0.12, '#f4efe2')
            q.bx('panel', 0, 3.75, 0.06, 0.8, 0.75, 0.02, '#e2562a')
            q.hard(0, 0, 0, 0.2, 3, 0.2)


def west_park(s, segments, ground):
    """The larger car park toward the Ring Road: paving and painted places along the lanes the map draws in it."""
    b, detail = s.b, s.detail
    ring = [tuple(p) for p in MORE['carParkWest'][:-1]]
    pave_in(b, 'road', ring, ground, 0.03, '#ffffff', (5, 12, 24)[detail])
    if detail == 2:
        return
    seen = []
    for p, q, half in segments:
        d = math.dist(p, q)
        if half > 1.6 or d < 12 or not (inside(p, ring) and inside(q, ring)):
            continue
        e = ((q[0] - p[0]) / d, (q[1] - p[1]) / d)
        nrm = (-e[1], e[0])
        others = [g for g in segments if g[:2] != (p, q)]
        for side in (1, -1):
            k = 0
            while 5 + k * 2.8 < d - 5:
                t = 5 + k * 2.8
                k += 1
                a = tuple(p[i] + e[i] * t + nrm[i] * side * (half + 0.4) for i in (0, 1))
                c = tuple(p[i] + e[i] * t + nrm[i] * side * (half + 5.0) for i in (0, 1))
                if not inside(c, ring) or min(clearance(a, others), clearance(c, others)) < 0.5 or any(math.dist(a, w) < 2.2 for w in seen):
                    continue
                seen.append(c)
                f = [(a[0] + e[0] * w, a[1] + e[1] * w) for w in (-0.06, 0.06)] + [(c[0] + e[0] * w, c[1] + e[1] * w) for w in (0.06, -0.06)]
                if sum(u[0] * v[1] - v[0] * u[1] for u, v in zip(f, f[1:] + f[:1])) > 0:
                    f = f[::-1]
                b.face('marking', [(x, ground(x, z) + 0.075, z) for x, z in f], '#f1f0ea')
                if k % 6 == 3 and detail == 0 and side == 1 and clearance(c, segments) > 1.0:
                    x, z = c[0] + nrm[0] * 0.4, c[1] + nrm[1] * 0.4
                    if inside((x, z), ring):
                        lamp(b, x, ground(x, z), z, math.atan2(-nrm[1], -nrm[0]), detail, 8.5, 2.2, s.solid)


# ---- plain working buildings ---------------------------------------------------------------------

def cut(poly, axis, limit, keep):
    """The part of a polygon on one side of a line across x (0) or z (1)."""
    out = []
    for a, c in zip(poly, poly[1:] + poly[:1]):
        ia, ic = (a[axis] - limit) * keep >= 0, (c[axis] - limit) * keep >= 0
        if ia:
            out.append(a)
        if ia != ic:
            t = (limit - a[axis]) / (c[axis] - a[axis])
            out.append(tuple(a[i] + (c[i] - a[i]) * t for i in (0, 1)))
    return out


def pave_in(b, mat, ring, ground, lift, colour, cell, tint=0.0):
    """An outline laid on the ground in cells, following its slope, with true edges."""
    ring = outline(ring)
    xs, zs = [p[0] for p in ring], [p[1] for p in ring]
    for i in range(math.floor(min(xs) / cell), math.ceil(max(xs) / cell)):
        strip = cut(cut(ring, 0, i * cell, 1), 0, (i + 1) * cell, -1)
        if len(strip) < 3:
            continue
        for j in range(math.floor(min(p[1] for p in strip) / cell), math.ceil(max(p[1] for p in strip) / cell)):
            q = cut(cut(strip, 1, j * cell, 1), 1, (j + 1) * cell, -1)
            clean = [p for k, p in enumerate(q) if math.dist(p, q[k - 1]) > 0.01]
            if len(clean) >= 3 and abs(sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(clean, clean[1:] + clean[:1]))) > 0.02:
                b.face(mat, [(x, ground(x, z) + lift, z) for x, z in clean], colour, uv=[(x / 4, -z / 4) for x, z in clean], shade=[1 - tint * chance(i, j)] * len(clean) if tint else None)


def rectangle(ring):
    """Corners a, b, c, d of the box round a nearly four-cornered outline, its long side first."""
    ring = outline(ring)
    a, c = max(zip(ring, ring[1:] + ring[:1]), key=lambda e: math.dist(*e))
    d = math.dist(a, c)
    e = ((c[0] - a[0]) / d, (c[1] - a[1]) / d)
    n = (-e[1], e[0])
    u = [(p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1] for p in ring]
    v = [(p[0] - a[0]) * n[0] + (p[1] - a[1]) * n[1] for p in ring]
    at = lambda s, t: (a[0] + e[0] * s + n[0] * t, a[1] + e[1] * s + n[1] * t)
    return [at(min(u), max(v)), at(max(u), max(v)), at(max(u), min(v)), at(min(u), min(v))]


def shed(s, ring, high, colour, roof='#8f9ca3', rise=0.0, doors=True, mat='metal', name=None):
    """A gabled shed of ribbed sheeting with roller doors at its ends."""
    b, detail = s.b, s.detail
    c = rectangle(ring)
    rise = rise or math.dist(c[1], c[2]) * 0.17
    walls, y = s.raised(c, high, mat, colour, cap=False)
    m0, m1 = [((p[0] + q[0]) / 2, y + high + rise, (p[1] + q[1]) / 2) for p, q in ((c[0], c[3]), (c[1], c[2]))]
    up = lambda p, k=0.0: (p[0], y + high + k, p[1])
    over = 0.5
    e = ((c[1][0] - c[0][0]) / math.dist(c[0], c[1]), (c[1][1] - c[0][1]) / math.dist(c[0], c[1]))
    n = (-e[1], e[0])
    drop = over * rise / (math.dist(c[1], c[2]) / 2)
    O_ = lambda p, a, v: (p[0] + e[0] * a * over + n[0] * v * over, y + high - drop, p[1] + e[1] * a * over + n[1] * v * over)
    M0, M1 = (m0[0] - e[0] * over, m0[1], m0[2] - e[1] * over), (m1[0] + e[0] * over, m1[1], m1[2] + e[1] * over)
    for f in ([O_(c[0], -1, 1), O_(c[1], 1, 1), M1, M0], [O_(c[2], 1, -1), O_(c[3], -1, -1), M0, M1]):
        b.face('metal', f, roof)
        b.face('metal', [(x, h - 0.06, z) for x, h, z in f[::-1]], '#6d777c')
        if detail == 0:
            # Ribs, and strips of clear sheet that let the daylight in.
            d = math.dist(f[0], f[1])
            for k in range(int(d / 3)):
                t = (k + 0.5) / int(d / 3)
                p, q = (tuple(f[i][w] + (f[j][w] - f[i][w]) * t + (0.04 if w == 1 else 0) for w in range(3)) for i, j in ((0, 1), (3, 2)))
                bar(b, 'metal', p, q, 0.5 if k % 4 == 2 else 0.1, 0.06, '#d9e2e4' if k % 4 == 2 else roof, False)
    b.face('metal', [up(c[1]), up(c[2]), m1], colour)
    b.face('metal', [up(c[3]), up(c[0]), m0], colour)
    if detail < 2:
        for i, w in enumerate(walls):
            if i % 2 == 0:
                w.quad('glass', 1.0, w.length - 1.0, high * 0.68, high * 0.82, 0.03, WHITE)
                for k in range(int(w.length / (1.5 if detail == 0 else 5)) + 1):
                    x = min(w.length - 0.12, k * (1.5 if detail == 0 else 5))
                    w.slab('paint', x, x + 0.12, 0, high, 0.07, colour)
            elif doors:
                w.quad('paint', w.length * 0.12, w.length * 0.88, 0, high * 0.86, 0.05, '#66747c')
                if detail == 0:
                    for k in range(int(w.length * 0.76 / 1.1) + 1):
                        w.slab('paint', w.length * 0.12 + k * 1.1, w.length * 0.12 + k * 1.1 + 0.1, 0, high * 0.86, 0.12, '#7f8d95')
                    w.slab('paint', w.length * 0.12, w.length * 0.88, 0, 0.5, 0.13, YELLOW)
                if name:
                    k = min(1.3, w.length * 0.7 / wide(name, 1))
                    w.write(name, w.length / 2, high + rise * 0.18, k, 0.05, '#1d3f73')
    return walls, y


def working(s, ring, seed, ground):
    """A plain building of the airport's own: brick or plaster, one or two floors, flat roof with a tank."""
    b, detail = s.b, s.detail
    ring = outline(ring)
    area = abs(sum(a[0] * c[1] - c[0] * a[1] for a, c in zip(ring, ring[1:] + ring[:1]))) / 2
    floors = 2 if area > 140 and chance(seed, 2) > 0.35 else 1
    brick = chance(seed, 5) > 0.42
    mat, colour, band = ('brick', BRICK, '#cfc8ba') if brick else ('render', ('#ddd3bd', '#d8dcd6', '#e4dccb')[int(chance(seed, 7) * 3)], '#a8493a')
    high = floors * 3.3 + 0.5
    walls, y = s.raised(ring, high, mat, colour)
    long = max(walls, key=lambda w: w.length)
    for w in walls:
        w.slab('render' if not brick else 'concrete', -0.12, w.length + 0.12, high - 0.15, high + 0.05, 0.3, band, -0.3)
        w.slab(mat, 0, w.length, high + 0.05, high + 0.7, 0.05, colour, -0.2)
        if w.length > 3.2:
            for f in range(floors):
                if w is long and f == 0:
                    continue
                strips(w, 1.0 + f * 3.3, 1.35, 3.6, detail, 0.6, 0.62)
    if detail < 2:
        n = max(1, int(long.length / 4))
        for k in range(n):
            u = long.length * (k + 0.5) / n
            if area > 200:
                long.quad('paint', u - 1.4, u + 1.4, 0, 2.7, 0.04, ('#4f6f86', '#7d8b91', '#6b7f5a')[k % 3])
                if detail == 0:
                    for q in range(9):
                        long.quad('paint', u - 1.4, u + 1.4, q * 0.3, q * 0.3 + 0.03, 0.05, '#3b4449')
            else:
                long.quad('wood' if k % 2 == 0 else 'glass', u - 0.6, u + 0.6, 0 if k % 2 == 0 else 1.0, 2.3, 0.04, '#8a5f42')
        long.slab('metal', 0.2, long.length - 0.2, 2.9, 3.0, 1.3, '#a5382c' if chance(seed, 9) > 0.5 else '#7f8d95')
        x, z = (sum(p[i] for p in ring) / len(ring) for i in (0, 1))
        if inside((x, z), ring):
            b.tube('paint', (x, y + high + 0.6, z), 0.6, 0.6, 1.2, 10 if detail == 0 else 6, '#26292b')
            b.box('concrete', (x, y + high + 0.3, z), (1.5, 0.6, 1.5), '#b6b2a8')


# ---- the international terminal, whole -----------------------------------------------------------

def terminal(detail, ground, solid, data, world, lists):
    b = Build()
    level = ground(*(Site(None, None, None, O, TURN, 0).p(60, 5)))
    s = Yard(b, solid, ground, O, TURN, detail, level)
    segments = world.near((-1090, -1420, -480, -860), 10)
    # The halls behind stand 4 to 6 m higher, at the apron's level.
    air = max(ground(*s.p(u, -100)) for u in range(-10, 130, 10)) + 0.15
    apron_side(s, ground, air)
    lattice(s)
    frontage(s)
    for u0, u1 in ((0.2, 20.4), (39.6, 170.1)):
        canopy(s, u0, u1)
    porch(s)
    departures(s)
    arrivals(s)
    # The link at the south end, and the roof that runs on from it round the loop.
    s.bx('concrete', 170.2, 187.0, 0.3, 10.2, 4.3, 4.6, '#cfc8ba')
    s.bx('brick', 170.2, 187.0, 9.9, 10.3, 4.05, 4.95, BRICK)
    for u in (170.6, 178.6, 186.6):
        s.bx('brick', u - 0.4, u + 0.4, 9.4, 10.2, -1.5, 4.3, BRICK, skip=('bottom',), hard=True)
    loop_roof(s, segments, ground)
    forecourt(s, segments, lists)
    car_park(s, segments, ground, lists)
    west_park(s, segments, ground)
    offices(s, ground)
    control_tower(b, solid, ground, *s.p(-35.1, -30.6), detail)
    round_garden(s, segments, ground, lists)
    islands(s, segments, ground, lists)
    road_dressing(s, segments, ground, lists)
    for k, (i, ring) in enumerate(MORE['minors'].items()):
        if ring[0][0] < -712 and ring[0][1] > -1320 or i in ('1032574597', '1032574598'):
            if i in ('211751522', '211751530', '211751540'):
                shed(s, ring, 6.4, '#b9c3c6', '#6f8fa0' if k % 2 else '#a5382c', name='cargo')
            else:
                working(s, ring, k + 1, ground)
    # The long hall across the car park under its round red roof, glazed toward the terminal, and its neighbour.
    walls, y = s.raised(outline(MORE['parkHall']), 6.4, 'paint', '#dfe4e4')
    for w in walls:
        w.slab('paint', -0.1, w.length + 0.1, 5.7, 7.0, 0.35, '#a5382c', -0.5)
        if w.length > 3 and detail < 2:
            w.quad('blueglass', 0.3, w.length - 0.3, 0.7, 5.2, 0.04, '#8fb0b8')
            for k in range(int(w.length / 1.5) + 1):
                w.slab('paint', min(w.length - 0.4, 0.3 + k * 1.5), min(w.length - 0.3, 0.4 + k * 1.5), 0.7, 5.2, 0.12, '#eef0ee')
            for h in (0.7, 2.7, 5.1):
                w.slab('paint', 0.3, w.length - 0.3, h, h + 0.08, 0.11, '#eef0ee')
    working(s, MORE['parkHallNorth'], 3, ground)
    p = s.p(85, -44)
    flag(b, p[0], p[1], level + 17, 9, detail)
    standing_things(s, ground, air)
    return b


def apron_side(s, ground, air):
    """The halls toward the apron: brick, dark glass, a blue edge to the roof, and the white porch of ARRIVAL."""
    b, detail, solid = s.b, s.detail, s.solid
    halls = [(-14.6, 0, -53.9, -36.5), (-12.5, 59.4, -102.2, -60), (59.4, 78.9, -94.9, -60), (78.9, 115, -69, -60), (115, 134.5, -95.3, -60),
             (134.5, 186.6, -68.4, -60), (182.3, 186.6, -60, -12.6), (186.6, 196.8, -49.4, -32)]
    for k, (u0, u1, v0, v1) in enumerate(halls):
        low = k in (0, 6, 7)
        base = max(ground(*s.p(u, v)) for u in (u0, u1) for v in (v0, v1)) + 0.15 if low else air
        walls, _ = s.block(u0, u1, v0, v1, 5.0 if not low else 7.4, 'brick', BRICK, base)
        for w in walls:
            w.quad('brick', 0, w.length, -9, 0, 0, DARK_BRICK)
            if detail == 0:
                Wall(solid, w.a, (w.a[0] + w.e[0] * w.length, w.a[1] + w.e[1] * w.length), base).quad('collision', 0, w.length, -9, 0, 0, BRICK)
            if w.length > 6:
                strips(w, 0.7, 2.5, 4.6, detail, 0.7, 0.86, False)
            h = 5.0 if not low else 7.4
            w.slab('paint', -0.6, w.length + 0.6, h - 0.75, h - 0.45, 0.75, '#2f5f96')
            w.slab('metal', -0.6, w.length + 0.6, h - 0.45, h - 0.36, 0.8, '#8fa9bf')
            w.slab('brick', -0.1, w.length + 0.1, h - 0.4, h + 0.5, 0.15, BRICK, -0.3)
    # A low pyramid of grey sheeting over the waiting lounge.
    s.hip(4, 46, -99, -66, air + 5.6, 5.4, 0.8, '#8b9094', '#4b5054', 'metal')
    top = air - s.y
    for u0, u1, v0, v1 in ((4, 46, -99, -66),):
        s.bx('glass', u0, u1, v0, v1, top + 4.9, top + 5.6, WHITE, skip=('bottom', 'top'))
    if detail < 2:
        w = s.wall(-12.5, 59.4, -102.2, -1)
        w.y = air
        for u in (20, 40):
            # The gates to the buses: glass doors under a small roof, their letter above.
            x = 59.4 - u
            w.quad('glass', x - 2, x + 2, 0, 2.8, 0.06, WHITE)
            for q in range(5):
                w.slab('metal', x - 2 + q, x - 1.93 + q, 0, 2.8, 0.12, '#a9afb3')
            w.slab('metal', x - 2.8, x + 2.8, 3.0, 3.14, 2.2, '#8fa9bf')
            w.slab('panel', x - 0.6, x + 0.6, 3.2, 4.1, 0.3, '#d8a51c')
            w.write('glyphA' if u == 20 else 'glyphB', x, 3.35, 0.6, 0.312, '#1b1c1d', 'panel')
        w.write('intl', 36, 4.35, 0.62, 0.17, '#e6d9b8')
        for u in range(-8, 58, 9):
            s.bx('metal', u, u + 1.6, -90, -88.8, top + 5.0, top + 5.9, '#d3d6d6')
    # The hall where arriving passengers leave their bus.
    walls, h = s.raised(outline(CIVIC['arrivals']), 4.2, 'brick', BRICK)
    for w in walls:
        if w.length > 6:
            strips(w, 0.8, 2.1, 4.2, detail, 0.6, 0.84, False)
        if detail < 2:
            w.slab('paint', -0.4, w.length + 0.4, 3.7, 4.05, 0.7, '#2f5f96')
            w.slab('metal', -0.4, w.length + 0.4, 4.05, 4.3, 0.75, '#8fa9bf')
    up = h - s.y
    c = 180.0
    s.bx('paint', c - 6, c + 6, -100.6, -92.0, up + 3.6, up + 5.3, '#e9ebec')
    s.bx('paint', c - 6.1, c + 6.1, -100.7, -91.9, up + 3.5, up + 3.6, '#aeb5b9')
    for u in (c - 7.0, c + 6.2):
        s.bx('paint', u, u + 0.8, -101.2, -92, up - 3, up + 6.2, '#a3392e', skip=('bottom',), hard=True)
    s.bx('glass', c - 5.6, c + 5.6, -92.6, -92.4, up, up + 3.5, WHITE)
    if detail < 2:
        for k in range(9):
            s.bx('paint', c - 5.6 + k * 1.4 - 0.05, c - 5.6 + k * 1.4 + 0.05, -92.75, -92.4, up, up + 3.5, FRAME)
        w = s.wall(c - 6, c + 6, -100.6, -1)
        w.y = h
        w.write('arrival', 6, 4.02, 1.0, 0.04, '#1d3f73')
        for k in range(3):
            s.bx('panel', c - 4.4 + k * 3.6, c - 2.8 + k * 3.6, -97, -96.6, up + 3.44, up + 3.5, '#ffffff')
        w = s.wall(166, 172, -101.8, -1)
        s.bx('panel', 167.0, 172.4, -102.2, -102.0, up + 1.0, up + 3.3, '#f4f2ea')
        w = s.wall(167.0, 172.4, -102.2, -1)
        w.y = h
        w.write('welcomeNe', 2.7, 2.4, 0.5, 0.012, '#a3211c', 'panel')
        w.write('welcomeNepal', 2.7, 1.5, 4.9 / wide('welcomeNepal', 1), 0.012, '#1f4f9c', 'panel')
    walls, h = s.raised(outline(CIVIC['southHall']), 8.0, 'brick', BRICK)
    for w in walls:
        if w.length > 9:
            for f in range(2):
                strips(w, 0.9 + f * 3.8, 1.7, 5.2, detail, 0.7)
        w.slab('brick', -0.1, w.length + 0.1, 7.6, 8.7, 0.13, BRICK, -0.3)


def standing_things(s, ground, air):
    """Spare steps, carts, tugs and a bus parked in painted boxes along the terminal, off every aircraft's way."""
    b, detail = s.b, s.detail
    if detail == 2:
        return
    def on(u, v, yaw=0.0):
        q = s.spot(u, v, yaw)
        q.o = (q.o[0], ground(q.o[0], q.o[2]) + 0.06, q.o[2])
        return q
    for k in range(3):
        stairs(on(66 + k * 3.9, -101.0, math.pi), 3.4 if k < 2 else 2.4, (WHITE, '#e9ecee', '#f0c419')[k])
    for k in range(5):
        cart(on(83 + (k % 3) * 3.0, -74.5 - (k // 3) * 4.4), k % 2 == 0, k)
    tug(on(93.5, -74.5))
    tug(on(97.0, -74.5), '#e8e9e6')
    for k in range(2):
        cart(on(100.5 + k * 3, -75), True, k + 9)
    bus(on(142.5, -100.5, math.pi / 2))
    tug(on(152.5, -99, 0.5), '#c8102e')
    for u, v in ((62, -99), (62, -104), (79, -99), (79, -104), (81, -77), (105, -77), (134, -103), (155, -103)):
        x, z = s.p(u, v)
        cone(b, x, ground(x, z) + 0.05, z, detail)


# ---- the domestic terminal -----------------------------------------------------------------------

def domestic(detail, ground, solid, data, world, lists):
    b = Build()
    ring = outline(CIVIC['domestic'])
    level = ground(-570, -1360)
    origin, angle = DOMESTIC
    s = Yard(b, solid, ground, origin, angle, detail, level)
    segments = world.near((-790, -1545, -470, -1290), 10)
    HALL, D = (2.0, 31.0), -15.0
    doors = (9.0, 22.0)
    high = 8.6
    front_line = lambda p: abs(s_v(s, p)) < 0.8 and -0.5 < s_u(s, p) < 33.0
    for a, c in zip(ring, ring[1:] + ring[:1]):
        w = Wall(b, a, c, level + FLOOR)
        glassy = front_line(a) and front_line(c)
        if not glassy:
            w.quad('brick', 0, w.length, -1.5, high, 0, BRICK)
            if detail == 0:
                Wall(solid, a, c, level).quad('collision', 0, w.length, -1, high, 0, BRICK)
            if w.length > 3.0:
                strips(w, 0.9, 2.3, 4.2, detail, 0.5, 0.84, False)
                strips(w, 4.9, 1.7, 4.2, detail, 0.5, 0.84)
            else:
                w.quad('glass', w.length * 0.12, w.length * 0.88, 0.9, 3.2, 0.03, WHITE)
        w.slab('metal', -0.05, w.length + 0.05, high, high + 0.7, 0.35, '#d5d9da', -0.3)
        w.slab('paint', -0.05, w.length + 0.05, high - 0.25, high, 0.3, '#24508f', -0.3)
    b.face('concrete', [(x, level + FLOOR + high, z) for x, z in ring], '#b6b2a8')
    # The glass front of the departures hall, on its white steel frame.
    n = 8
    for k in range(n):
        a, c = 0.4 + 31.6 * k / n, 0.4 + 31.6 * (k + 1) / n
        door = next((d for d in doors if a - 0.4 < d < c + 0.4), None)
        s.bx('paint', a - 0.12, a + 0.12, -0.3, 0.25, 0, high, '#dfe3e3')
        if detail == 2:
            s.wall(a, c, 0).quad('glass', 0.1, c - a - 0.1, 0, high, 0, WHITE)
            continue
        s.wall(a, c, 0).quad('clear', 0.1, c - a - 0.1, 3.1 if door else 0.3, high, 0, WHITE)
        for h in (3.0, 4.9, 6.8):
            s.bx('paint', a, c, -0.08, 0.1, h, h + 0.1, '#dfe3e3')
        if detail == 0:
            for q in (1, 2):
                u = a + (c - a) * q / 3
                s.bx('paint', u - 0.04, u + 0.04, -0.06, 0.08, 3.0 if door else 0.3, high, '#dfe3e3')
        if door:
            for u in (a + 0.12, c - 0.12 - 0.55):
                s.wall(u, u + 0.55, 0).quad('clear', 0, 0.55, 0.1, 3.0, 0, WHITE)
        else:
            s.bx('stone', a, c, -0.15, 0.15, -0.3, 0.32, '#b9b1a4', skip=('bottom',))
    s.hard(-0.2, doors[0] - 1.7, -0.2, 0.2, 0, 6)
    s.hard(doors[0] + 1.7, doors[1] - 1.7, -0.2, 0.2, 0, 6)
    s.hard(doors[1] + 1.7, 32.4, -0.2, 0.2, 0, 6)
    s.hard(HALL[0] - 1, HALL[1] + 1, D - 0.3, 0.4, -1, FLOOR)
    s.hard(HALL[0], HALL[1], D - 0.3, D, 0, 6)
    s.hard(HALL[0] - 0.3, HALL[0], D, -0.4, 0, 6)
    s.hard(HALL[1], HALL[1] + 0.3, D, -0.4, 0, 6)
    f = raised(s)
    # Inside: pale floor, green trusses under the roof, desks along the back.
    tile = 2.5 if detail == 0 else 15
    for i in range(math.ceil((HALL[1] - HALL[0]) / tile)):
        for j in range(math.ceil(-D / tile)):
            a, v = HALL[0] + i * tile, D + j * tile
            s.slab('stonefloor', a, min(HALL[1], a + tile), v, min(0, v + tile), FLOOR, ('#d3dbd5', '#c8d1cb', '#dbe2dd')[int(chance(i, j) * 3)], uv=tile)
    s.slab('paint', HALL[0], HALL[1], D, 0, 8.2, '#dcdfd8', down=True)
    s.side(D, 0, HALL[0], 1).quad('paint', 0, -D, 0, 8.2, 0, '#a9cdb9')
    s.side(D, 0, HALL[1], -1).quad('paint', 0, -D, 0, 8.2, 0, '#a9cdb9')
    back = s.wall(HALL[0], HALL[1], D)
    back.quad('paint', 0, back.length, 0, 8.2, 0, '#dfe6e0')
    if detail < 2:
        for k in range(7):
            u = HALL[0] + 1.6 + k * 4.3
            for h, q in ((7.6, 0.14), (6.4, 0.14)):
                bar(b, 'paint', s.at(u, D, h), s.at(u, -0.2, h), q, q, '#2f6b52')
            if detail == 0:
                for i in range(9):
                    v = D + (i + 0.5) * -D / 9
                    bar(b, 'paint', s.at(u, v - 0.8, 6.4 if i % 2 else 7.6), s.at(u, v + 0.8, 7.6 if i % 2 else 6.4), 0.08, 0.08, '#2f6b52', False)
            s.bx('panel', u - 1.6, u + 1.6, -5.1, -4.9, 5.9, 5.97, '#ffffff')
            s.bx('panel', u - 1.6, u + 1.6, -10.1, -9.9, 5.9, 5.97, '#ffffff')
        back.slab('paint', 0, back.length, 4.0, 4.7, 1.8, '#e6e9e4')
        for k in range(8):
            u, tone = HALL[0] + 2.4 + k * 3.4, DESKS[k % len(DESKS)]
            f.bx('paint', u - 1.2, u + 1.2, D + 1.9, D + 2.6, 0, 1.12, tone, hard=True)
            f.bx('paint', u - 1.3, u + 1.3, D + 1.8, D + 2.75, 1.12, 1.18, '#efeee8')
            s.bx('panel', u - 1.45, u + 1.45, D + 1.82, D + 1.9, 2.9, 3.8, tone)
            s.wall(u - 1.45, u + 1.45, D + 1.9).write('checkIn', 1.75, 3.2, 0.26, 0.012, '#ffffff', 'panel')
            number(b, s, u - 1.0, D + 1.9, 3.12, str(k + 1), 0.42, '#ffffff')
        for u in (9.5, 23.5):
            s.post('metal', u, -8.0, 0.38, FLOOR, 8.2, '#c3cbcc', (16, 8, 5)[detail])
            s.hard(u - 0.4, u + 0.4, -8.4, -7.6, 0, 3)
    if detail == 0:
        for u in (4.8, 13.6, 16.6, 27.4):
            bench(f.spot(u, -4.6), 4, '#2f5d9b')
            bench(f.spot(u, -5.5, math.pi), 4, '#2f5d9b')
        for k in range(4):
            tape(f, [(5.4 + k * 6.8, D + 3.6), (5.4 + k * 6.8, D + 5.6)])
        scanner(f.spot(24.4, -2.9))
        for k in range(6):
            trolley(f.spot(12.6 + k * 0.32, -1.2, math.pi / 2))
    if detail < 2:
        sign(s, 16, 0.45, 7.75, ['domesticNe', 'domestic'], 0.62, '#1d3f73', w=11)
        for d, keys in ((doors[0], 'departure'), (doors[1], 'arrival')):
            s.bx('metal', d - 2.6, d + 2.6, 0.1, 3.4, 3.2, 3.34, '#8fa9bf')
            for u in (d - 2.4, d + 2.4):
                bar(b, 'metal', s.at(u, 0.2, 4.8), s.at(u, 3.2, 3.35), 0.06, 0.06, '#c4c8cb')
            sign(s, d, 3.4, 3.7, keys, 0.3, '#1d6b3f' if keys == 'arrival' else '#1b67a8', w=3.4)
    # Paving before it, kerb, posts, planters, and the booth for prepaid taxis.
    for i in range(10):
        a = -3 + i * 4
        s.slab('slabs', a, a + 4, 0, 7.6, PAVED, ('#d9d2c4', '#cdc5b6', '#e0dacd')[i % 3], uv=1.6)
    s.bx('stone', -3.2, 37.2, 7.6, 7.85, -0.5, PAVED + 0.01, '#d8c9b8')
    s.hard(-3, 37, 0, 7.6, -0.4, PAVED)
    # Tarmac from there out to the road, whose edge runs slantwise to the front.
    out = lambda u: next((v / 4 for v in range(32, 100) if clearance(s.p(u, v / 4), segments) < 0.05), 25)
    edge = [(u, out(u)) for u in range(1, 34, 4)]
    pave_in(b, 'road', [s.p(*q) for q in ((33, 7.8), (1, 7.8), *edge)], ground, 0.04, '#ffffff', (4, 10, 20)[detail])
    if detail < 2:
        for d in doors:
            for k in range(int((out(d) - 8.4) / 1.1)):
                b.face('marking', [(x, ground(x, z) + 0.08, z) for x, z in (s.p(*q) for q in ((d - 1.6, 8.9 + k * 1.1), (d + 1.6, 8.9 + k * 1.1), (d + 1.6, 8.4 + k * 1.1), (d - 1.6, 8.4 + k * 1.1)))], '#f1f0ea')
    fp = raised(s, PAVED)
    if detail == 0:
        for u in (3, 15.5, 28.6):
            planter(fp.spot(u, 5.6), 1.3, int(u))
        for u in (5.6, 13.2, 18.4, 26.2):
            bench(fp.spot(u, 1.5), 4)
        for k in range(18):
            x, y, z = fp.at(-2 + k * 2.2, 7.1)
            bollard(b, x, y, z, detail, '#d8b01c')
    apron_front(s, ring, ground, level)
    domestic_yards(s, segments, ground, lists)
    # The two hangars, as they are mapped, with their lean-tos.
    for corners, name in (([(-647.2, -1498.5), (-586.4, -1519.2), (-570.6, -1470.4), (-630.5, -1450.2)], None), ([(-608.8, -1450.7), (-568.8, -1463.6), (-556.4, -1425.4), (-596.4, -1412.6)], None)):
        shed(s, corners, 9.0, '#9fb0b8', '#a9b7bf', 5.0)
    for k, (i, ring_) in enumerate(MORE['minors'].items()):
        if ring_[0][0] < -712 and ring_[0][1] > -1320 or i in ('1032574597', '1032574598'):
            continue
        if i in ('913358189', '207258307'):
            shed(s, ring_, 7.0, '#b9c3c6', '#6f8fa0', name='cargo' if i == '913358189' else None)
        else:
            working(s, ring_, k + 30, ground)
    return b


def s_u(s, p):
    return (p[0] - s.o[0]) * s.c + (p[1] - s.o[1]) * s.s


def s_v(s, p):
    return -(p[0] - s.o[0]) * s.s + (p[1] - s.o[1]) * s.c


def apron_front(s, ring, ground, level):
    """Toward the apron, as in the photos: a brick block with a deep doorway, and white gables with tiled porches."""
    b, detail = s.b, s.detail
    a, c = (-567.94, -1323.56), (-508.28, -1320.51)
    y = level + FLOOR
    w = Wall(b, a, c, y)
    if w.n[1] < 0:
        w = Wall(b, c, a, y)
    # The porch: brick piers and a deep beam over a dark opening.
    q = Wall(b, w.at(1.0, 0, 5.0)[::2], w.at(14.0, 0, 5.0)[::2], y)
    for u0, u1 in ((0, 2.4), (10.6, 13.0)):
        q.slab('brick', u0, u1, -1, 7.6, 0, BRICK, -5.0)
        if detail == 0:
            Wall(s.solid, q.at(u0, 0)[::2], q.at(u1, 0)[::2], y).slab('collision', 0, u1 - u0, -1, 7.6, 0, BRICK, -5.0)
    q.slab('brick', 0, 13, 4.2, 8.2, 0, BRICK, -5.0)
    q.slab('concrete', -0.2, 13.2, 8.2, 8.45, 0.2, '#e3d9a8', -5.0)
    q.quad('render', 2.4, 10.6, 0, 4.2, -4.6, '#6aa9b8')
    q.quad('glass', 4.0, 9.0, 0, 3.0, -4.55, WHITE)
    if detail < 2:
        q.slab('render', 3.4, 9.6, 5.3, 7.3, 0.12, '#e6dca6')
        q.write('domesticNe', 6.5, 6.35, 0.62, 0.14, '#22482f')
        q.write('domestic', 6.5, 5.55, 0.42, 0.14, '#22482f')
        for u in (0.5, 11.2):
            q.quad('glass', u, u + 1.4, 5.4, 6.8, 0.03, WHITE)
    # Two white gables and the tiled porches before them.
    for u0 in (17.0, 33.5):
        g = Wall(b, w.at(u0, 0, 3.0)[::2], w.at(u0 + 14.0, 0, 3.0)[::2], y)
        g.slab('render', 0, 14, -1, 5.0, 0, '#e4e2da', -3.0)
        if detail == 0:
            Wall(s.solid, g.at(0, 0)[::2], g.at(14, 0)[::2], y).slab('collision', 0, 14, -1, 5, 0, BRICK, -3.0)
        b.face('render', [g.at(0, 5), g.at(14, 5), g.at(7, 8.6)], '#e4e2da')
        for p0, p1 in ((g.at(-0.6, 4.7, 0.5), g.at(7, 8.75, 0.5)), (g.at(14.6, 4.7, 0.5), g.at(7, 8.75, 0.5))):
            inn = [tuple(v[i] - (g.n[0], 0, g.n[1])[i] * 6.0 for i in range(3)) for v in (p0, p1)]
            f = [p0, p1, inn[1], inn[0]]
            up = (f[1][0] - f[0][0]) * (f[2][2] - f[0][2]) - (f[1][2] - f[0][2]) * (f[2][0] - f[0][0]) < 0
            b.face('tiles', f if up else f[::-1], '#d9785c')
        if detail < 2:
            g.slab('paint', 5.6, 8.4, 5.4, 6.8, 0.06, '#8a4a35')
            g.quad('glass', 5.8, 8.2, 5.6, 6.6, 0.07, WHITE)
            for u in (1.0, 8.6):
                strips(Wall(b, g.at(u, 0)[::2], g.at(u + 4.4, 0)[::2], y), 0.9, 1.9, 4, detail, 0.2, 0.9, False)
        # the porch: a hipped roof of red tiles on brick piers
        z0, z1 = 0.0, 3.4
        e = [g.at(1.2, 3.2, z1), g.at(12.8, 3.2, z1), g.at(10.4, 4.7, 0.05), g.at(3.6, 4.7, 0.05)]
        b.face('tiles', e, '#d9785c')
        for p, r in ((g.at(12.8, 3.2, z0), (1, 2)), (g.at(1.2, 3.2, z0), (3, 0))):
            b.face('tiles', [e[r[0]], p, e[r[1]]] if r[0] == 1 else [p, e[0], e[3]], '#d9785c')
        for u in (1.5, 5.2, 8.8, 12.5):
            g.slab('brick', u - 0.22, u + 0.22, -1, 3.2, 3.2, BRICK, 2.8)
    # Doors along the rest of the wall.
    if detail < 2:
        for u in (50.0, 54.5):
            w.quad('glass', u, u + 2.6, 0, 2.7, 0.07, WHITE)
            w.slab('metal', u - 0.4, u + 3.0, 2.9, 3.05, 1.6, '#8fa9bf')


def domestic_yards(s, segments, ground, lists):
    """The car park with its lines and shelter, the taxi booth, lamps."""
    b, detail = s.b, s.detail
    ring = [tuple(p) for p in MORE['domesticPark'][:-1]]
    pave_in(b, 'road', ring, ground, 0.03, '#ffffff', (5, 12, 24)[detail])
    if detail == 2:
        return
    seen = []
    for p, q, half in segments:
        d = math.dist(p, q)
        if d < 14 or half > 2.2 or not (inside(p, ring) or inside(q, ring)):
            continue
        e = ((q[0] - p[0]) / d, (q[1] - p[1]) / d)
        n = (-e[1], e[0])
        others = [g for g in segments if g[:2] != (p, q)]
        for side in (1, -1):
            for k in range(int((d - 8) / 2.8)):
                t = 4 + k * 2.8
                a, c = (tuple(p[i] + e[i] * t + n[i] * side * (half + o) for i in (0, 1)) for o in (0.4, 5.0))
                if not inside(c, ring) or min(clearance(a, others), clearance(c, others)) < 0.4 or any(math.dist(c, w) < 1.8 for w in seen):
                    continue
                seen.append(c)
                f = [(a[0] + e[0] * w, a[1] + e[1] * w) for w in (-0.06, 0.06)] + [(c[0] + e[0] * w, c[1] + e[1] * w) for w in (0.06, -0.06)]
                if sum(u[0] * v[1] - v[0] * u[1] for u, v in zip(f, f[1:] + f[:1])) > 0:
                    f = f[::-1]
                b.face('marking', [(x, ground(x, z) + 0.075, z) for x, z in f], '#f1f0ea')
    shelter = rectangle(MORE['domesticShelter'])
    y = max(ground(*p) for p in shelter)
    b.face('metal', [(x, y + 3.6, z) for x, z in shelter], '#4f7fa0')
    b.face('metal', [(x, y + 3.5, z) for x, z in shelter[::-1]], '#c9ced1')
    for p in shelter:
        x, z = p[0] * 0.95 + sum(q[0] for q in shelter) / 80, p[1] * 0.95 + sum(q[1] for q in shelter) / 80
        if clearance((x, z), segments) > 0.6:
            h = ground(x, z)
            b.tube('metal', (x, h, z), 0.09, 0.09, y + 3.55 - h, 6, '#d9d6cc')
    q = s.spot(40, 5.0, 0.4)
    if clearance((q.o[0], q.o[2]), segments) > 2.4:
        q.o = (q.o[0], ground(q.o[0], q.o[2]) + 0.05, q.o[2])
        booth(q, 4.6, 2.2, 2.7, '#1d7a3c', '#ffffff', 'prepaidTaxi', '#f3d766', 0.28)
    # Lamps along the roads that lead here.
    placed = []
    for p, r, half in segments:
        d = math.dist(p, r)
        for k in range(int(d / 9) + 1):
            t = min(1, k * 9 / (d or 1))
            e = ((r[0] - p[0]) / (d or 1), (r[1] - p[1]) / (d or 1))
            x, z = p[0] + (r[0] - p[0]) * t - e[1] * (half + 0.9), p[1] + (r[1] - p[1]) * t + e[0] * (half + 0.9)
            if -745 < x < -600 and -1510 < z < -1335 and not -2 < s_u(s, (x, z)) < 34 and clearance((x, z), segments) > 0.7 and all(math.dist((x, z), w) > 24 for w in placed) and not any(inside((x, z), g) for g in clears('airport-domestic')[:1]):
                placed.append((x, z))
                lamp(b, x, ground(x, z), z, math.atan2(e[0] * -1, e[1]), detail, 8.5, 2.4, s.solid)


# ---- for the manifest ----------------------------------------------------------------------------

def frame():
    return Site(None, None, None, O, TURN, 0)


def area(u0, u1, v0, v1):
    s = frame()
    return [list(s.p(u, v)) for u, v in ((u0, v0), (u1, v0), (u1, v1), (u0, v1))]


def grounds(name):
    if name == 'airport':
        return [area(-200, 215, -110, 84), [[-1010, -1270], [-690, -1270], [-690, -1320], [-1010, -1320]]]
    if name == 'airport-domestic':
        return [[[-770, -1540], [-480, -1540], [-480, -1300], [-770, -1300]]]
    return clears(name)


def yards(name):
    """Where the town's stalls, shops and street fences have no business."""
    if name == 'airport':
        return [[[-1078, -1192], [-1031, -1222], [-985, -1232], [-880, -1200], [-846, -1260], [-846, -1330], [-700, -1330], *frame_points((-20, -112), (200, -112), (200, 75), (150, 100), (-40, 100)), [-1012, -1098]]]
    if name == 'airport-domestic':
        return [[[-775, -1330], [-700, -1330], [-600, -1295], [-480, -1295], [-500, -1420], [-560, -1560], [-770, -1560]]]
    return []


def frame_points(*uv):
    s = frame()
    return [list(s.p(*q)) for q in uv]


def clears(name):
    if name == 'airport':
        cx, cz = frame().p(*ROUND)
        small = [ring[:-1] for i, ring in MORE['minors'].items() if ring[0][0] < -712 and ring[0][1] > -1320 or i in ('1032574597', '1032574598')]
        return [area(-14, 187, -103, 20.4), area(183, 200, -80, 11), area(-107, -22, -28, -8), [list(p) for p in outline(CIVIC['officesEast'])], [list(p) for p in outline(CIVIC['arrivals'])],
                [list(p) for p in outline(CIVIC['southHall'])], area(-7, 146, 29, 55), MORE['carParkWest'][:-1], MORE['loopRoof'][:-1], MORE['parkHall'][:-1], MORE['parkHallNorth'][:-1], *[g[:-1] for g in MORE['greens']], *small,
                [[round(cx + 23.5 * math.cos(k * math.tau / 20), 2), round(cz + 23.5 * math.sin(k * math.tau / 20), 2)] for k in range(20)]]
    small = [ring[:-1] for i, ring in MORE['minors'].items() if not (ring[0][0] < -712 and ring[0][1] > -1320 or i in ('1032574597', '1032574598'))]
    s = Site(None, None, None, *DOMESTIC, 0)
    return [[list(p) for p in outline(CIVIC['domestic'])], [[-652, -1500], [-584, -1523], [-552, -1424], [-596, -1408]], [list(s.p(u, v)) for u, v in ((-4, -1), (42, -1), (42, 9), (-4, 9))],
            MORE['domesticPark'][:-1], MORE['domesticShelter'][:-1], *small]


SITES = [('airport', terminal, [-1080, -1330, -700, -875]), ('airport-domestic', domestic, [-775, -1560, -495, -1295])]

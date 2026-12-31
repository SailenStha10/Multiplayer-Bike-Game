// The parliament at New Baneshwor: the Birendra International Convention Centre beside Min Bhawan, where
// Nepal's federal parliament sat until the fire of September 2025. Drawn as it stood before that, after the
// user's photograph and four on Wikimedia Commons (CREDITS.md). The compound's outline, its roads and the
// fountain's place are from OpenStreetMap; every size of the building itself is an estimate from the pictures.
import type { Valley } from '../../shared/valley'
import { hash } from './dwelling'
import { makeFrame, type Frame, type Made } from './places'
import { tint, type RGBA, type V } from './pen'
import { plate } from './stores'

type P2 = [number, number]
/** Middle of the front, in metres from the valley's middle, and how far the building is turned. */
export const ICC = { at: [-2724.8, 71.3] as P2, angle: 0.152, half: 66, deep: 84, fountain: 28 }
/** The compound (way 35029256) */
export const GROUNDS: P2[] = [[-2835, -92], [-2842, -91], [-2846, -85], [-2851, -50], [-2870, 79], [-2884, 172], [-2879, 173], [-2774, 199], [-2770, 196], [-2755, 198], [-2746, 200], [-2736, 202], [-2719, 204], [-2711, 215], [-2621, 238], [-2614, 188], [-2603, 122], [-2581, -13], [-2574, -59], [-2578, -65], [-2758, -84], [-2816, -90]]
export const fromHall = (x: number, z: number): P2 => { const c = Math.cos(ICC.angle), s = Math.sin(ICC.angle), a = x - ICC.at[0], b = z - ICC.at[1]; return [a * c + b * s, -a * s + b * c] }
/** Ground the building, its plaza and its gate take: no ordinary house there. */
export const hallGround = (x: number, z: number, margin = 0) => { const [u, v] = fromHall(x, z); return Math.abs(u) < ICC.half + 4 + margin && v > -ICC.deep - 3 - margin && v < 14 || v >= 0 && Math.hypot(u, v - ICC.fountain) < 80 + margin || Math.abs(u + 2) < 38 + margin && v > 90 && v < 134 }

const MARBLE = tint('#eeede8', 1.06), PALE = tint('#e2e1da'), TILE = tint('#ffcf9c', 1.22), MAROON = tint('#6d2a1c'), DARK: RGBA = [0.022, 0.024, 0.028, 1], WHITE = tint('#f7f6f1', 1.05)

/** A tiled roof with a hollow slope and lifted corners, on painted brackets. */
function pagoda(f: Frame, u: number, v: number, hu: number, hv: number, y: number, over: number, rise: number, ridge = 0) {
  const steps = 6, cuts = 6, U = hu + over, W = hv + over
  const at = (side: number, t: number, s: number): V => {
    // `t` from -1 to 1 along the side, `s` from eave to ridge.
    const ru = U + (ridge - U) * s, rv = W * (1 - s) + 0.05 * s, lift = 0.1 * over * (1 - s) ** 3 * Math.abs(t) ** 5 * 4, h = y + rise * (0.72 * s + 0.28 * s * s * s) + lift
    return side === 0 ? f.V3(u + ru * t, h, v + rv) : side === 1 ? f.V3(u + ru, h, v - rv * t) : side === 2 ? f.V3(u - ru * t, h, v - rv) : f.V3(u - ru, h, v + rv * t)
  }
  for (let side = 0; side < 4; side++) {
    for (let k = 0; k < cuts; k++) {
      const t0 = -1 + (2 * k) / cuts, t1 = -1 + (2 * (k + 1)) / cuts
      for (let i = 0; i < steps; i++) f.face('tiles', [at(side, t0, i / steps), at(side, t1, i / steps), at(side, t1, (i + 1) / steps), at(side, t0, (i + 1) / steps)], TILE.map((c, n) => (n < 3 ? c * (0.92 + hash(k, i, side) * 0.14) : c)) as RGBA)
      // Fascia, and the boards under the eave.
      const e0 = at(side, t0, 0), e1 = at(side, t1, 0), wall = (t: number): V => (side === 0 ? f.V3(u + hu * t, y - 0.35, v + hv) : side === 1 ? f.V3(u + hu, y - 0.35, v - hv * t) : side === 2 ? f.V3(u - hu * t, y - 0.35, v - hv) : f.V3(u - hu, y - 0.35, v + hv * t))
      const low = (p: V): V => [p[0], p[1] - 0.34, p[2]]
      f.face('dark', [low(e0), low(e1), e1, e0], MAROON)
      f.face('dark', [wall(t0), wall(t1), low(e1), low(e0)], tint('#5a2417', 0.85))
    }
    // Brackets in pairs along the wall head.
    const long = side % 2 ? hv : hu, n = Math.max(3, Math.round(long / 0.75)), turn = (side * Math.PI) / 2, c = Math.round(Math.cos(turn)), q = Math.round(Math.sin(turn)), wide = side % 2 ? hu : hv
    for (let i = 0; i < n; i++) { const a = -long + ((i + 0.5) * 2 * long) / n, o = wide + over * 0.32; f.put('strut', u + a * c + o * q, y - 0.62, v - a * q + o * c, 0.16, 0.2, over * 0.75, i % 2 ? '#a8482c' : '#7c2f1e', turn, -0.35) }
    f.put('strut', u + (wide + 0.08) * q, y - 1.05, v + (wide + 0.08) * c, long * 2 + 0.2, 0.42, 0.2, '#7c2f1e', turn)
    // Hips.
    for (let i = 0; i < 5; i++) { const a = at(side, 1, i / 5), b = at(side, 1, (i + 1) / 5), m = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), w = 0.13, dx = (b[0] - a[0]) / m, dz = (b[2] - a[2]) / m; f.face('tiles', [[a[0] - dz * w, a[1] + 0.05, a[2] + dx * w], [b[0] - dz * w, b[1] + 0.05, b[2] + dx * w], [b[0], b[1] + 0.24, b[2]], [a[0], a[1] + 0.24, a[2]]], TILE); f.face('tiles', [[b[0] + dz * w, b[1] + 0.05, b[2] - dx * w], [a[0] + dz * w, a[1] + 0.05, a[2] - dx * w], [a[0], a[1] + 0.24, a[2]], [b[0], b[1] + 0.24, b[2]]], TILE) }
  }
  if (ridge) f.put('strut', u, y + rise + 0.12, v, ridge * 2 + 0.6, 0.34, 0.3, '#b9572e')
  f.put('finial', u, y + rise + 0.05, v, 0.8 + over * 0.14, 0.9 + over * 0.22, 0.8 + over * 0.14)
}

/** A wide low arch of dark glass in the marble, with its frame and bars. */
function arch(f: Frame, u: number, v: number, y: number, w: number, h: number, rise: number, side = 0, sill = true) {
  const c = Math.round(Math.cos((side * Math.PI) / 2)), s = Math.round(Math.sin((side * Math.PI) / 2)), P = (a: number, b: number, out: number): V => f.V3(u + a * c + out * s, b, v - a * s + out * c), N = 10, half = w / 2, spring = y + h - rise
  const top = (k: number): P2 => { const a = Math.PI - (k * Math.PI) / N; return [Math.cos(a) * half, spring + Math.sin(a) * rise] }
  const glass = tint('#33424e')
  f.face('glazing', [P(-half, y, 0.04), P(half, y, 0.04), P(half, spring, 0.04), P(-half, spring, 0.04)], glass)
  for (let k = 0; k < N; k++) {
    const [a0, b0] = top(k), [a1, b1] = top(k + 1), e = 1.045
    f.face('glazing', [P(a0, spring, 0.04), P(a1, spring, 0.04), P(a1, b1, 0.04), P(a0, b0, 0.04)], glass)
    // The moulded edge, standing out, and its shaded underside.
    f.face('panel', [P(a0, b0, 0.2), P(a1, b1, 0.2), P(a1 * e, spring + (b1 - spring) * 1.12 + 0.16, 0.2), P(a0 * e, spring + (b0 - spring) * 1.12 + 0.16, 0.2)], WHITE)
    f.face('dark', [P(a0, b0, 0.04), P(a1, b1, 0.04), P(a1, b1, 0.2), P(a0, b0, 0.2)], PALE.map((q, n) => (n < 3 ? q * 0.5 : q)) as RGBA)
  }
  const put = (a: number, b: number, sx: number, sy: number, colour: string, out: number, d = 0.08) => f.put('box', u + a * c + out * s, b, v - a * s + out * c, sx, sy, d, colour, (side * Math.PI) / 2)
  for (let k = 1; k < 4; k++) { const a = -half + (k * w) / 4; put(a, y + (h - rise * 0.35) / 2, 0.07, h - rise * 0.35, '#2a1d17', 0.08) }
  put(0, spring, w, 0.08, '#2a1d17', 0.08)
  for (const e of [-1, 1]) put(e * (half + 0.1), y + (h - rise) / 2, 0.24, h - rise, '#f4f3ee', 0.14, 0.2)
  if (sill) put(0, y - 0.08, w + 0.7, 0.18, '#f4f3ee', 0.16, 0.36)
}

/** Three narrow slits side by side, high on the marble. */
const slits = (f: Frame, u: number, v: number, y: number, side = 0) => { const c = Math.round(Math.cos((side * Math.PI) / 2)), s = Math.round(Math.sin((side * Math.PI) / 2)); for (const e of [-0.75, 0, 0.75]) { f.put('box', u + e * c + 0.03 * s, y, v - e * s + 0.03 * c, 0.34, 1.35, 0.06, '#1c2126', (side * Math.PI) / 2); f.put('box', u + e * c + 0.07 * s, y - 0.74, v - e * s + 0.07 * c, 0.46, 0.1, 0.16, '#f4f3ee', (side * Math.PI) / 2) } }

function hall(f: Frame) {
  const { block, put } = f, H = 12.4, W = ICC.half, D = ICC.deep
  // The long marble body, with its base and coping.
  block('panel', -W, W, -46, 0, -4, H, MARBLE, true, 'concrete', PALE)
  block('panel', -W - 0.12, W + 0.12, -46.1, 0.12, -4, 0.7, tint('#b9b6ae'))
  block('panel', -W - 0.15, W + 0.15, -0.3, 0.2, H, H + 0.9, WHITE); block('panel', -W - 0.15, W + 0.15, -46.2, -45.8, H, H + 0.9, WHITE)
  for (const e of [-1, 1]) block('panel', e > 0 ? W - 0.3 : -W - 0.2, e > 0 ? W + 0.2 : -W + 0.3, -46, 0, H, H + 0.9, WHITE)
  // Five arches along each wing, groups of slits over them.
  for (const e of [-1, 1]) {
    for (let i = 0; i < 5; i++) { const u = e * (31.6 + i * 5.7); arch(f, u, 0, 0.9, 4.5, 3.3, 1.5); slits(f, u, 0, 8.2) }
    // End towers, a step forward, each under a small pagoda.
    const u = e * (W - 4)
    block('panel', u - 4.6, u + 4.6, -9, 1.4, -4, 14.6, MARBLE, true, 'concrete', PALE)
    slits(f, u, 1.4, 9.2); arch(f, u, 1.4, 0.9, 4.6, 3.4, 1.6)
    pagoda(f, u, -3.8, 4.7, 5.3, 15.4, 1.9, 3.1, 0.6)
    // Round the sides: arches along the flank.
    for (let i = 0; i < 6; i++) { arch(f, e * W, -14 - i * 5.4, 0.9, 4.2, 3.2, 1.4, e > 0 ? 1 : 3); if (i % 2) slits(f, e * W, -14 - i * 5.4, 8.2, e > 0 ? 1 : 3) }
    // The two pavilions either side of the middle.
    const p = e * 22.2
    block('panel', p - 5, p + 5, -8, 3.2, -4, 13.6, MARBLE, true, 'concrete', PALE)
    block('panel', p - 5.1, p + 5.1, -8, 3.32, -4, 0.7, tint('#b9b6ae'))
    put('box', p, 8.2, 3.24, 3.2, 1.5, 0.1, '#7c2f1e'); for (const k of [-1, 0, 1]) put('lit', p + k * 0.95, 8.2, 3.29, 0.75, 1.15, 1)
    pagoda(f, p, -2.4, 5.1, 5.7, 14.6, 2.2, 3.7, 0.8)
  }
  // The middle: a tiled eave right across, the name over the door, arches behind the porch.
  const eave = 11.4
  f.face('tiles', [f.V3(-17.4, eave, 3.1), f.V3(17.4, eave, 3.1), f.V3(17.4, eave + 2.1, 0.1), f.V3(-17.4, eave + 2.1, 0.1)], TILE)
  f.face('dark', [f.V3(-17.4, eave - 0.4, 3.1), f.V3(17.4, eave - 0.4, 3.1), f.V3(17.4, eave, 3.1), f.V3(-17.4, eave, 3.1)], MAROON)
  f.face('dark', [f.V3(-17.4, eave - 0.6, 0), f.V3(17.4, eave - 0.6, 0), f.V3(17.4, eave - 0.4, 3.1), f.V3(-17.4, eave - 0.4, 3.1)], tint('#5a2417', 0.8))
  put('strut', 0, eave - 0.85, 0.12, 34.6, 0.5, 0.24, '#7c2f1e')
  for (let i = 0; i < 38; i++) put('strut', -17 + (i * 34) / 37, eave - 0.62, 1.1, 0.16, 0.2, 1.9, i % 2 ? '#a8482c' : '#7c2f1e', 0, -0.12)
  put('box', 0, eave + 0.55, 3.2, 9.4, 1.35, 0.16, '#5a1d12'); plate(f, 'parliament', 0, eave + 0.55, 3.3, 9, 1.125)
  for (const u of [-14.2, -9, 9, 14.2]) { arch(f, u, 0, 0.9, 4.2, 3.6, 1.6); slits(f, u, 0, 8.4) }
  // ---- the porch: brown columns under a roof of its own, and red steps down to the plaza ----
  for (let k = 0; k < 6; k++) block('concrete', -6.2 - k * 0.1, 6.2 + k * 0.1, 0, 9.4 + (5 - k) * 0.36, -1.6 + k * 0.3 - 0.3, -1.6 + k * 0.3 + 0.3, tint(k % 2 ? '#a8402c' : '#b84a33'), true, 'concrete', tint('#b84a33'))
  for (const e of [-1, 1]) for (const v of [2.2, 5.4, 8.6]) { put('box', e * 4.7, 2.6, v, 0.62, 5.2, 0.62, '#6d3a2a'); put('box', e * 4.7, 0.4, v, 0.86, 0.5, 0.86, '#d8d2c4'); put('box', e * 4.7, 4.9, v, 1, 0.3, 1, '#a8482c'); f.pen.built.poles.push(f.at(e * 4.7, v)) }
  put('box', 0, 5.3, 8.6, 10.2, 0.5, 0.5, '#7c2f1e'); for (const e of [-1, 1]) put('box', e * 4.7, 5.3, 5, 0.5, 0.5, 8, '#7c2f1e')
  f.face('dark', [f.V3(-5, 5.1, 0.1), f.V3(5, 5.1, 0.1), f.V3(5, 5.1, 9), f.V3(-5, 5.1, 9)], tint('#8a4a34'))
  pagoda(f, 0, 4.8, 4.7, 4.3, 6.1, 1.6, 2.7, 1.4)
  plate(f, 'parliament-en', 0, 5.32, 8.9, 3.9, 0.48)
  // The doors.
  f.face('glazing', [f.V3(-3.6, 0.2, 0.08), f.V3(3.6, 0.2, 0.08), f.V3(3.6, 4, 0.08), f.V3(-3.6, 4, 0.08)], tint('#5a6872'))
  for (let k = 0; k <= 6; k++) put('box', -3.6 + k * 1.2, 2.1, 0.14, 0.14, 3.9, 0.16, '#5b2f1c'); put('box', 0, 4.05, 0.14, 7.4, 0.2, 0.2, '#5b2f1c')
  put('box', 0, 0.23, 4.8, 2.6, 0.03, 9, '#a01c20')
  for (const e of [-1, 1]) { put('pot', e * 6.9, -1.4, 10.4, 3, 3, 3, '#e4e0d6'); put('leafy', e * 6.9, -0.6, 10.4, 3, 3, 3, '#3f6b2c') }
  // ---- the hall's tower, arched all round under the great roof ----
  block('panel', -14, 14, -32, -9, H, 19.6, WHITE, false, 'concrete', PALE)
  block('panel', -14.4, 14.4, -32.4, -8.6, 15, 15.5, WHITE)
  for (let i = 0; i < 5; i++) arch(f, -10.8 + i * 5.4, -9, 16.1, 4.1, 2.3, 0.9, 0, false)
  for (const side of [1, 3]) for (let i = 0; i < 4; i++) arch(f, side === 1 ? 14 : -14, -12.4 - i * 5.4, 16.1, 4.1, 2.3, 0.9, side, false)
  pagoda(f, 0, -20.5, 14.1, 11.6, 20.6, 3.6, 7, 3.4)
  // ---- the stage house and the hall's long back ----
  block('panel', -30, 34, -D, -46, -4, 13.8, PALE, true, 'concrete', PALE)
  block('panel', 4, 34, -66, -33, 13, 23.5, PALE, false, 'concrete', PALE)
  block('panel', 14, 34, -82, -60, 13, 28.5, PALE, false, 'concrete', PALE)
  for (let i = 0; i < 9; i++) put('box', 34.05, 20.5, -36.5 - i * 3, 0.1, 0.9, 2, '#2a2f34')
  for (let i = 0; i < 3; i++) f.turn('tin', 9 + i * 4.4, -36, [[0.9, 23.5], [0.9, 25], [1.4, 25.6], [0.05, 26.2]], 10, tint('#d5d9db'))
  for (let k = 0; k < 9; k++) put('ac', -50 + k * 4.6, H + 0.5, -30 - (k % 3) * 4, 2.4, 2.4, 3.4)
  for (let k = 0; k < 6; k++) put('pv', 40 + (k % 3) * 4.4, H, -18 - (k >> 1) * 5, 1.7, 1.6, 1.6)
}

/** The white mast at the west end with its radar ball. */
function radar(f: Frame) {
  const u = -W2, v = -30
  f.turn('panel', u, v, [[2.4, -2], [1.7, 1], [1.5, 24], [2.6, 25.6], [3.4, 26], [3.4, 27.4], [2.2, 27.6], [2.2, 28.6]], 16, WHITE)
  f.turn('panel', u, v, [[1.2, 28.6], [2.5, 29.6], [2.9, 31.2], [2.5, 32.8], [1.4, 33.8], [0.02, 34.1]], 18, tint('#d9d6cf'))
  for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; f.put('box', u + Math.cos(a) * 3.3, 28, v + Math.sin(a) * 3.3, 0.07, 1.1, 0.07, '#8b9196') }
  for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; f.pen.built.solid.push(...[[a, -2], [a + Math.PI / 2, -2], [a + Math.PI / 2, 6], [a, -2], [a + Math.PI / 2, 6], [a, 6]].flatMap(([t, y]) => { const p = f.V3(u + Math.cos(t) * 2.2, y, v + Math.sin(t) * 2.2); return [p[0], p[1] + f.pen.level!, p[2]] })) }
}
const W2 = 74

function fountain(f: Frame, ground: (x: number, z: number) => number, base: number) {
  const v = ICC.fountain, y = ground(...f.at(0, v)) - base, stone = tint('#d9d4c8'), pink = tint('#d99a86', 1.1)
  f.turn('concrete', 0, v, [[12, y - 0.6], [12, y + 0.55], [11.3, y + 0.55], [11.2, y + 0.1]], 40, stone)
  f.put('drum', 0, y + 0.06, v, 22.4, 0.2, 22.4, '#2c5f6b'); f.put('drum', 0, y + 0.24, v, 22.3, 0.03, 22.3, '#3f7d89')
  f.turn('brick', 0, v, [[5.4, y + 0.1], [5.4, y + 1.5], [4.8, y + 1.55], [4.7, y + 1.2]], 32, pink)
  f.put('drum', 0, y + 1.1, v, 9.5, 0.24, 9.5, '#3a7480')
  // Jets: a ring of small ones and the tall one in the middle.
  for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; f.put('cone', Math.cos(a) * 8.2, y + 0.2, v + Math.sin(a) * 8.2, 0.34, 1.7, 0.34, '#dfeef2'); if (k % 2) f.put('cone', Math.cos(a) * 3.4, y + 1.3, v + Math.sin(a) * 3.4, 0.36, 2.2, 0.36, '#e6f2f5') }
  f.put('cone', 0, y + 1.3, v, 0.9, 4.6, 0.9, '#eef6f8')
  for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2, b = ((k + 1) / 20) * Math.PI * 2, p = f.V3(Math.cos(a) * 12, y - 0.4, v + Math.sin(a) * 12), q = f.V3(Math.cos(b) * 12, y - 0.4, v + Math.sin(b) * 12), l = f.pen.level!; f.pen.built.solid.push(p[0], p[1] + l, p[2], q[0], q[1] + l, q[2], q[0], q[1] + l + 1.3, q[2], p[0], p[1] + l, p[2], q[0], q[1] + l + 1.3, q[2], p[0], p[1] + l + 1.3, p[2]) }
}

export function parliament(ground: (x: number, z: number) => number, valley: Valley, onRoad: (x: number, z: number, margin: number) => boolean): Made {
  const ox = valley.x + ICC.at[0], oz = valley.z + ICC.at[1], base = ground(ox, oz) + 0.2, f = makeFrame(ground, ox, oz, ICC.angle, base), trees: Made['trees'] = [], flags: number[][] = [], parked: number[][] = []
  const ring = GROUNDS.map(([x, z]) => [valley.x + x, valley.z + z] as P2)
  const within = (x: number, z: number) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[j], [bx, bz] = ring[i]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd } return odd }
  hall(f); radar(f); fountain(f, ground, base)
  const { pen, at, put } = f
  pen.level = null
  // ---- the ground: paved round the building and fountain, lawn beyond; the mapped roads run over it ----
  const S = 4, stone = tint('#c9cddb', 1.3), lawn: RGBA = [1, 1, 1, 1]
  for (let u = -96; u < 96; u += S) for (let v = -100; v < 134; v += S) {
    const m = at(u + S / 2, v + S / 2), corners = [[u, v + S], [u + S, v + S], [u + S, v], [u, v]].map(([a, b]) => at(a, b))
    if (!corners.every((p) => within(p[0], p[1])) || (Math.abs(u + 2) < ICC.half - 1 && v < -4 && v > -78)) continue
    const mu = u + S / 2, mv = v + S / 2, d = Math.hypot(mu, mv - ICC.fountain), beds = v >= 0 && v < 8 && Math.abs(mu) > 18
    const paved = !beds && (mv > 0 && mv < 26 && Math.abs(mu) < 72 || d < 32 && mv > 0 || Math.abs(mu + 1) < 14 && mv > 50 || Math.abs(mu + 2) < 34 && mv > 108 || mv <= 0 && Math.abs(mu) > 60)
    // The road back from the gate leaves the grid; whatever is not theirs stays as the street generator has it.
    if (!paved && !(mv > -4 && Math.abs(mu) < 90) || !hallGround(m[0] - valley.x, m[1] - valley.z, 12)) continue
    const q = corners.map((p) => [p[0], 0.004, p[1]] as V) as [V, V, V, V], k = paved ? 3.5 : 4
    pen.quad(paved ? 'concrete' : 'lawn', q, q.map((p) => [p[0] / k, p[2] / k] as P2), [1, 1, 1, 1].map(() => (paved ? stone : lawn)))
  }
  const free = (u: number, v: number, r: number) => { const p = at(u, v); return within(p[0], p[1]) && !onRoad(p[0], p[1], r) }
  // Clipped hedges and topiary along the front and round the plaza.
  for (const e of [-1, 1]) for (let i = 0; i < 12; i++) { const u = e * (30 + i * 3), k = i % 3; if (!free(u, 6.4, 0.6)) continue; if (k === 1) { put('drum', u, 0, 5.6, 0.14, 0.6, 0.14, '#5a4632'); put('cone', u, 0.4, 5.6, 1.5, 2.6, 1.5, '#2f5a26') } else { put('bush', u, -0.3, 5.6, 4.6, 2.6, 3, k ? '#3f6b2c' : '#4d7a34') } put('box', u, 0.32, 7.2, 3, 0.64, 0.6, '#35602a') }
  for (let k = 0; k < 40; k++) { const a = (k / 40) * Math.PI * 1.1 - 0.16, u = Math.cos(a) * 38, v = ICC.fountain + Math.sin(a) * 38; if (Math.abs(u) < 13 || !free(u, v, 1)) continue; const s = 0.8 + hash(k, 3) * 0.5; if (k % 2) { put('drum', u, 0, v, 0.16, 0.8, 0.16, '#5a4632'); put('bush', u, -0.2, v, 5 * s, 3.4 * s, 5 * s, '#3b6a2a'); put('bush', u, 1.1 * s, v, 3 * s, 2.2 * s, 3 * s, '#457a30') } else put('bush', u, -0.4, v, 7 * s, 2.6, 5 * s, k % 4 ? '#c9a92c' : '#4d7a34') }
  // ---- flagpoles in two great arcs, each with the national flag ----
  for (const e of [-1, 1]) for (let i = 0; i < 22; i++) {
    const a = 0.17 + (i / 21) * 1.28, u = e * Math.sin(a) * 66, v = ICC.fountain + Math.cos(a) * 66, p = at(u, v)
    if (!free(u, v, 0.4)) continue
    put('drum', u, 0, v, 0.62, 0.35, 0.62, '#d8d4c8'); put('drum', u, 0.3, v, 0.13, 12.4, 0.13, '#dfe2e4'); put('drum', u, 12.7, v, 0.22, 0.2, 0.22, '#e0a82c')
    flags.push([p[0], ground(p[0], p[1]) + 12.5, p[1], 0.5 - ICC.angle]); pen.built.poles.push(p)
  }
  // The one in front of the porch.
  { const p = at(0, 46); if (free(0, 46, 0.4)) { put('drum', 0, 0, 46, 1.2, 0.5, 1.2, '#d8d4c8'); put('drum', 0, 0.4, 46, 0.18, 17, 0.18, '#e4e6e8'); flags.push([p[0], ground(p[0], p[1]) + 17.2, p[1], 0.5 - ICC.angle, 1.7]); pen.built.poles.push(p) } }
  for (const [u, v] of [[-20, 22], [20, 22], [-40, 22], [40, 22], [-14, 62], [14, 62], [-14, 84], [14, 84], [-58, 24], [58, 24]]) if (free(u, v, 0.4)) { const t = u < 0 ? Math.PI / 2 : -Math.PI / 2; put('lamppost', u, 0, v, 1.1, 1.15, 1.1, '#ffffff', t); put('lampglass', u, 0, v, 1.1, 1.15, 1.1, '#ffffff', t); pen.built.poles.push(at(u, v)) }
  // ---- the south gate (icc3.jpg): two marble pylons, low arched leaves, arched gate houses ----
  const g = 117, road = (() => { let best: P2 | null = null; for (let u = -30; u < 24; u += 0.5) if (onRoad(...at(u, g), 0)) best = best ? [best[0], u] : [u, u]; return best ?? [-4, 4] })(), mid = (road[0] + road[1]) / 2, wide = Math.max(4.8, (road[1] - road[0]) / 2 + 0.8)
  const yaw = -0.1
  for (const e of [-1, 1]) {
    const u = mid + e * (wide + 1.1), y = 0
    put('box', u, y + 3.4, g, 2, 7.4, 1.6, '#f1f0ea', yaw); put('box', u, y + 7.3, g, 2.5, 0.8, 2, '#f7f6f1', yaw); put('box', u, y + 3.6, g + 0.82, 0.3, 7, 0.08, '#8a3a24', yaw); put('box', u, y + 5.9, g + 1.05, 0.9, 1.2, 0.5, '#1c1c1e', yaw); put('lit', u, y + 5.9, g + 1.31, 0.6, 0.8, 1, '#ffffff', yaw); put('box', u, y + 2.7, g + 0.86, 0.9, 0.9, 0.06, '#b98a24', yaw)
    pen.built.poles.push(at(u - 0.7, g), at(u, g), at(u + 0.7, g))
    // The leaves stand open, folded back along the drive.
    for (let k = 0; k < 4; k++) if (free(mid + e * (wide + 0.15), g - 2 - k * 1.05, 0)) put('fence', mid + e * (wide + 0.15), 0.1, g - 2 - k * 1.05, 1.05, 1.9, 1, '#f1f1ee', Math.PI / 2)
    // Side wicket and the gate house, its white wall cut by two arches.
    const h = mid + e * (wide + 13), y0 = ground(...at(h, g)) - base
    pen.level = base
    if (free(h, g, 6.5) || free(h, g - 2, 5)) {
      f.block('panel', h - 8, h + 8, g - 5, g + 1, y0 - 1, y0 + 4.3, WHITE, true, 'concrete', PALE); f.block('panel', h - 8.6, h + 8.6, g - 5.4, g + 1.7, y0 + 4.3, y0 + 5.2, WHITE)
      for (const k of [-1, 1]) arch(f, h + k * 3.9, g + 1, y0 + 0.5, 6.2, 3.3, 1.5, 0, false)
      f.block('brick', h - 7.6, h + 7.6, g + 1, g + 1.12, y0 - 0.4, y0 + 0.6, tint('#c87a5a'))
    }
    pen.level = null
    for (let k = 0; k < 5; k++) if (free(mid + e * (wide + 2.8 + k), g, 0)) put('fence', mid + e * (wide + 2.7 + k), 0.1, g, 1, 1.9, 1, '#2b4a78')
  }
  // ---- the wall: white piers with iron railing between, open where a road goes through ----
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / 3)), t = Math.atan2(-(b[1] - a[1]), b[0] - a[0])
    for (let k = 0; k < n; k++) {
      const p = [0, 0.5, 1].map((q) => [a[0] + ((b[0] - a[0]) * (k + q)) / n, a[1] + ((b[1] - a[1]) * (k + q)) / n] as P2), [u, v] = fromHall(p[1][0] - valley.x, p[1][1] - valley.z)
      if (p.some((q) => onRoad(q[0], q[1], 0.35)) || (Math.abs(u - mid) < wide + 21 && v > 100)) continue
      pen.place('box', p[0][0], 0.95, p[0][1], t, 0.5, 2.3, 0.5, '#f1f0ea'); pen.place('box', p[0][0], 2.14, p[0][1], t, 0.62, 0.12, 0.62, '#d9d5ca')
      pen.place('box', p[1][0], 0.3, p[1][1], t, l / n - 0.5, 1, 0.28, '#e9e7df'); for (let j = 0; j < 2; j++) pen.place('fence', a[0] + ((b[0] - a[0]) * (k + 0.29 + j * 0.42)) / n, 0.75, a[1] + ((b[1] - a[1]) * (k + 0.29 + j * 0.42)) / n, t, (l / n) * 0.42, 1, 1, '#1c1c1e')
      const y0 = ground(...p[0]), y1 = ground(...p[2]); pen.built.solid.push(p[0][0], y0 - 0.4, p[0][1], p[2][0], y1 - 0.4, p[2][1], p[2][0], y1 + 2, p[2][1], p[0][0], y0 - 0.4, p[0][1], p[2][0], y1 + 2, p[2][1], p[0][0], y0 + 2, p[0][1])
    }
  })
  // Trees thick along the wall and scattered on the lawns, never before the front.
  for (let k = 0; k < 170; k++) { const u = (hash(k, 11) - 0.5) * 176, v = 34 + hash(k, 12) * 96, d = Math.hypot(u, v - ICC.fountain); if (d < 72 || Math.abs(u) < 30 || !free(u, v, 2.4) || trees.some((t) => { const p = at(u, v); return Math.hypot(t[0] - p[0], t[1] - p[1]) < 5.5 }) || trees.length > 44) continue; const p = at(u, v); trees.push([p[0], p[1], 1 + hash(k, 13) * 0.7]) }
  // Official cars nose-in either side of the plaza.
  for (const e of [-1, 1]) for (let i = 0; i < 8; i++) { const u = e * (30 + i * 2.9), v = 19.5; if (!free(u, v - 2.2, 0.3) || !free(u, v + 2.2, 0.3)) continue; const p = at(u, v); parked.push([p[0], p[1], -ICC.angle, [1, 3, 1, 2, 3][i % 5], 0]) }
  return { frame: f, trees, flags, parked }
}

// What a house stands on. The floor is level with the highest ground round it and a step above the
// street, so nothing is buried; a foot of stone blocks goes down to the lowest ground, with a ledge
// before the shops and steps up to the doors. Used close up and far off alike.
import { hash } from './dwelling'
import { tint, type Pen, type RGBA, type Wall } from './pen'
import type { Surface } from './kit'

type Ground = (x: number, z: number) => number
/** A house's floor above the highest ground it touches */
export const STEP_UP = 0.16
/** On a steep hill the uphill side is dug in after all, rather than standing on a taller wall than this. */
const TALLEST = 3.2

/** Where the floor of a house with this outline lies. */
export function standing(p: [number, number][], ground: Ground): number {
  let high = -Infinity, low = Infinity
  p.forEach((a, i) => {
    const b = p[(i + 1) % p.length], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6))
    for (let k = 0; k < n; k++) { const y = ground(a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n); high = Math.max(high, y); low = Math.min(low, y) }
  })
  return Math.min(high, low + TALLEST) + STEP_UP
}

export interface Foot {
  /** Middles of the ways in, and how wide each is */
  doors?: [number, number][]
  /** How deep a ledge would be welcome, metres; the wall gets less where there is no room */
  ledge?: number
  /** Is this spot free of roads and other houses? */
  room?(x: number, z: number): boolean
  surface?: Surface
  colour?: string
}

/** The foot of one wall. Returns how far its ledge stands out. */
export function drawFoot(pen: Pen, w: Wall, ground: Ground, seed: number, { doors = [], ledge = 0, room = () => true, surface = 'concrete', colour = '#aaa498' }: Foot = {}): number {
  const L = w.length, level = pen.level ?? 0
  const under = (u: number, out: number) => { const [x, , z] = w.at(u, 0, out); return ground(x, z) - level }
  const clear = (u0: number, u1: number, out: number) => { const n = Math.max(2, Math.ceil((u1 - u0) / 1.5)); for (let k = 0; k <= n; k++) { const [x, , z] = w.at(u0 + ((u1 - u0) * k) / n, 0, out); if (!room(x, z)) return false } return true }
  const out = ledge ? ([ledge, ledge * 0.7, ledge * 0.45].find((d) => d >= 0.2 && clear(0, L, d + 0.12)) ?? 0.1) : 0.06
  const n = Math.max(1, Math.round(L / 1.9)), solid = pen.built.solid
  const wall = (u0: number, u1: number, y0: number, y1: number, d: number) => { for (const q of [w.at(u0, y0, d), w.at(u1, y0, d), w.at(u1, y1, d), w.at(u0, y0, d), w.at(u1, y1, d), w.at(u0, y1, d)]) solid.push(q[0], q[1] + level, q[2]) }
  for (let i = 0; i < n; i++) {
    const u0 = (i * L) / n, u1 = ((i + 1) * L) / n, base = Math.min(under(u0, 0), under(u1, 0), under(u0, out), under(u1, out)) - 0.3
    const g = hash(seed, i, 17), c = tint(colour, 0.8 + g * 0.22), dirty: RGBA = [c[0] * 0.6, c[1] * 0.58, c[2] * 0.54, 1]
    // Blocks, no two set quite alike, under a paler capping.
    if (ledge) {
      w.face(surface, u0, u1, base, -0.09, out - g * 0.02, dirty, c)
      w.slab(surface, u0 + 0.008, u1 - 0.008, -0.09, 0, out + 0.03, tint(colour, 1.02 + g * 0.16))
    } else w.face(surface, u0, u1, base, 0, out, dirty, c)
    wall(u0, u1, base, 0, out)
  }
  if (ledge) for (const u of [0, L]) {
    // The ends of the ledge.
    const a = w.at(u, 0, 0), b = w.at(u, 0, out), y = Math.min(under(u, 0), under(u, out)) - 0.3, c = tint(colour, 0.7), s = u ? 1 : -1
    const end = pen.wall([a[0], a[2]], [b[0], b[2]], w.nz * s, -w.nx * s)
    end.face(surface, 0, end.length, y, -0.05, 0, tint(colour, 0.5), c)
  } else w.slab(surface, 0, L, -0.05, 0.02, out + 0.03, tint(colour))
  // Shade where the foot meets the ground.
  const shade = (u: number, d: number) => { const q = w.at(u, 0, d); q[1] = under(u, d) + 0.045; return q }
  for (let i = 0, m = Math.max(1, Math.ceil(L / 6)); i < m; i++) pen.shade([shade((i * L) / m, out + 0.6), shade(((i + 1) * L) / m, out + 0.6), shade(((i + 1) * L) / m, out), shade((i * L) / m, out)], [0, 0, 0.5, 0.5])
  // Steps up to the doors, as many as the ground asks for and the street leaves room for.
  for (const [u, wide] of doors) {
    const drop = -under(u, out + 0.2), half = Math.min(wide, 1.7) / 2
    if (drop < 0.27) continue
    const need = Math.ceil(drop / 0.19) - 1
    let reach = 0
    while (reach < need * 0.28 && clear(u - half, u + half, out + reach + 0.2)) reach += 0.14
    if (reach < 0.2) continue
    const tread = Math.min(0.28, reach / need), many = Math.max(1, Math.min(need, Math.floor(reach / 0.14)))
    const base = -drop - 0.4
    for (let k = many; k >= 1; k--) {
      const y = (-drop * k) / (many + 1), far = out + Math.max(tread, 0.14) * k
      w.slab(surface, u - half, u + half, base, y, far, tint(colour, 0.92 + 0.1 * hash(seed, k, u)), out)
    }
  }
  return out
}

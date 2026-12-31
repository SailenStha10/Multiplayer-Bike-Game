// Bagmati Bridge (Thapathali to Kupondole) and the arch bridges at Bijulibazar.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildNepal, type Nepal } from '../src/shared/nepal'
import { bridgesOf } from '../src/world/valley/bridges'

let world: Nepal, solid: number[][]
beforeAll(() => {
  world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8')))
  solid = bridgesOf(world.net, world.valley!, world.works!).map((b) => b.make().solid)
}, 60_000)

/** Is anything solid met on the way straight from a to b? */
const meets = (a: number[], b: number[]) => {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], cross = (p: number[], q: number[]) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], dot = (p: number[], q: number[]) => p[0] * q[0] + p[1] * q[1] + p[2] * q[2]
  let first = Infinity
  for (const s of solid) for (let i = 0; i < s.length; i += 9) {
    const o = [s[i], s[i + 1], s[i + 2]], e = [s[i + 3] - o[0], s[i + 4] - o[1], s[i + 5] - o[2]], f = [s[i + 6] - o[0], s[i + 7] - o[1], s[i + 8] - o[2]], h = cross(d, f), k = dot(e, h)
    if (Math.abs(k) < 1e-9) continue
    const t = [a[0] - o[0], a[1] - o[1], a[2] - o[2]], u = dot(t, h) / k, q = cross(t, e), v = dot(d, q) / k, w = dot(f, q) / k
    if (u >= 0 && v >= 0 && u + v <= 1 && w > 0 && w < 1) first = Math.min(first, w)
  }
  return first
}
/** The roads of both places, near the bridges. */
const roads = () => {
  const v = world.valley!, near = (p: number[]) => [[-4755, 75, 105], [-3612, -38, 60]].some(([x, z, r]) => Math.hypot(p[0] - v.x - x, p[2] - v.z - z) < r)
  return world.net.chains.filter((c) => c.valley && c.points.some(near)).map((c) => ({ c, points: c.points.filter(near) }))
}

describe('the two bridges', () => {
  it('has both decks of Bagmati Bridge, the dipped road and two arches', () => {
    const { all, arches } = world.valley!.lifts!
    expect(all.map((l) => l.name)).toEqual(['bagmati', 'bagmati2', 'dobi', 'dobi2'])
    expect(all[0].deck).toBeCloseTo(156.6, 0)
    expect(arches.length).toBe(2)
    for (const a of arches) expect(a.to - a.from).toBeCloseTo(50.4, 1)
  })
  it('leaves every road over and under them free, with room for a van', () => {
    let metres = 0
    for (const { c, points } of roads()) for (let i = 1; i < points.length; i++) {
      const p = points[i - 1], q = points[i], l = Math.hypot(q[0] - p[0], q[2] - p[2])
      if (l > 12 || l < 0.1) continue
      metres += l
      const nx = -(q[2] - p[2]) / l, nz = (q[0] - p[0]) / l
      for (const o of [-c.half + 0.6, 0, c.half - 0.6]) for (const up of [0.6, 1.4]) expect(meets([p[0] + nx * o, p[1] + up, p[2] + nz * o], [q[0] + nx * o, q[1] + up, q[2] + nz * o]), `road at ${(p[0] - world.valley!.x).toFixed(0)}, ${(p[2] - world.valley!.z).toFixed(0)}, ${o.toFixed(1)}`).toBe(Infinity)
      for (const o of [-c.half + 0.6, c.half - 0.6]) expect(meets([p[0] + nx * o, p[1] + 0.3, p[2] + nz * o], [p[0] + nx * o, p[1] + 2.6, p[2] + nz * o]), `overhead at ${(p[0] - world.valley!.x).toFixed(0)}, ${(p[2] - world.valley!.z).toFixed(0)}`).toBe(Infinity)
    }
    expect(metres).toBeGreaterThan(1200)
  }, 60_000)
  it('keeps the dipped road above the stream beside it', () => {
    const v = world.valley!, dip = v.lifts!.all[2]
    for (let s = dip.from + 30; s < dip.to - 30; s += 3) expect(dip.level(s)).toBeGreaterThan(84.45 + 0.3)
  })
})

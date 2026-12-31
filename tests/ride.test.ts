// Goes along every road of the valley a metre at a time, as a bike would, and measures the ground
// that carries it against the land the road is drawn on.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildNepal, VALLEY_SUNK, type Nepal } from '../src/shared/nepal'
import { GRADES } from '../src/shared/works'
import { bridgesOf } from '../src/world/valley/bridges'
import { drawCrossing } from '../src/world/valley/crossings'
import { waterside } from '../src/world/valley/waterside'

let world: Nepal
beforeAll(() => { world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8'))) }, 60_000)

describe('every road of the valley', () => {
  it('has ground under it that hardly ever strays from the road', () => {
    const v = world.valley!, x0 = v.x - v.halfX, z0 = v.z - v.halfZ
    // The collision ground: triangles 4 m a side.
    const floor = (x: number, z: number) => {
      const i = Math.floor((x - x0) / 4), j = Math.floor((z - z0) / 4), a = (x - x0) / 4 - i, b = (z - z0) / 4 - j
      const h = (p: number, q: number) => world.height(x0 + p * 4, z0 + q * 4) + VALLEY_SUNK
      return a + b <= 1 ? h(i, j) * (1 - a - b) + h(i + 1, j) * a + h(i, j + 1) * b : h(i + 1, j + 1) * (a + b - 1) + h(i + 1, j) * (1 - b) + h(i, j + 1) * (1 - a)
    }
    // What else carries a bike: river banks, bridge decks, the underpass and the flyover, by 8 m squares.
    const hard = [waterside(world.works!, world.net, v.ground, [x0, z0, v.x + v.halfX, v.z + v.halfZ], () => true).solid, ...GRADES.map((g) => drawCrossing(g, world.net, v).solid), ...bridgesOf(world.net, v, world.works!).map((b) => b.make().solid)]
    const cells = new Map<number, number[][]>(), key = (i: number, j: number) => i * 100003 + j
    for (const s of hard) for (let i = 0; i < s.length; i += 9) {
      const t = s.slice(i, i + 9), area = (t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2])
      if (Math.abs(area) < 0.02) continue
      for (let p = Math.floor(Math.min(t[0], t[3], t[6]) / 8); p <= Math.max(t[0], t[3], t[6]) / 8; p++) for (let q = Math.floor(Math.min(t[2], t[5], t[8]) / 8); q <= Math.max(t[2], t[5], t[8]) / 8; q++) (cells.get(key(p, q)) ?? cells.set(key(p, q), []).get(key(p, q))!).push(t)
    }
    /** The highest thing at or below `y`, or a step above it that a wheel would meet. */
    const under = (x: number, z: number, y: number) => {
      let best = floor(x, z)
      for (const t of cells.get(key(Math.floor(x / 8), Math.floor(z / 8))) ?? []) {
        const d = (t[3] - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (t[5] - t[2])
        const a = ((x - t[0]) * (t[8] - t[2]) - (t[6] - t[0]) * (z - t[2])) / d, b = ((t[3] - t[0]) * (z - t[2]) - (x - t[0]) * (t[5] - t[2])) / d
        if (a < -1e-3 || b < -1e-3 || a + b > 1.001) continue
        const h = t[1] + (t[4] - t[1]) * a + (t[7] - t[1]) * b
        if (h > best && h < y + 1) best = h
      }
      return best
    }
    let metres = 0, off = 0, worst = 0
    for (const c of world.net.chains) {
      if (!c.valley) continue
      for (let s = 1; s < c.points.length; s++) {
        const a = c.points[s - 1], b = c.points[s], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2])))
        for (let k = 0; k < n; k++) {
          const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[2] + ((b[2] - a[2]) * k) / n
          const y = c.grade ? a[1] + ((b[1] - a[1]) * k) / n : v.ground(x, z), gap = Math.abs(under(x, z, y) - y)
          metres++
          if (gap > 0.06) off++
          worst = Math.max(worst, gap)
        }
      }
    }
    expect(metres).toBeGreaterThan(3_000_000)
    expect(off / metres).toBeLessThan(0.0006)
    // Where highways come into the city; it was 1.14 m.
    expect(worst).toBeLessThan(0.6)
  }, 120000)
})

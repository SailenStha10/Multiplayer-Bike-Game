// Goes along every road of the valley a metre at a time, as a bike would, and measures the ground
// that carries it against the land the road is drawn on.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildNepal, VALLEY_SUNK, type Nepal } from '../src/shared/nepal'

let world: Nepal
beforeAll(() => { world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8'))) })

describe('every road of the valley', () => {
  it('has ground under it that hardly ever strays from the road', () => {
    const v = world.valley!, x0 = v.x - v.halfX, z0 = v.z - v.halfZ
    // The collision ground: triangles 4 m a side.
    const floor = (x: number, z: number) => {
      const i = Math.floor((x - x0) / 4), j = Math.floor((z - z0) / 4), a = (x - x0) / 4 - i, b = (z - z0) / 4 - j
      const h = (p: number, q: number) => world.height(x0 + p * 4, z0 + q * 4) + VALLEY_SUNK
      return a + b <= 1 ? h(i, j) * (1 - a - b) + h(i + 1, j) * a + h(i, j + 1) * b : h(i + 1, j + 1) * (a + b - 1) + h(i + 1, j) * (1 - b) + h(i, j + 1) * (1 - a)
    }
    let metres = 0, off = 0, worst = 0
    for (const c of world.net.chains) {
      if (!c.valley) continue
      for (let s = 1; s < c.points.length; s++) {
        const a = c.points[s - 1], b = c.points[s], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2])))
        for (let k = 0; k < n; k++) {
          const x = a[0] + ((b[0] - a[0]) * k) / n, z = a[2] + ((b[2] - a[2]) * k) / n
          const gap = Math.abs(floor(x, z) - v.ground(x, z))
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

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildNepal } from '../src/shared/nepal'

const nepal = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8')))

describe('the real quarters of the valley', () => {
  it('sits Thamel, Patan and Bhaktapur on the open map', () => {
    expect(nepal.quarters.map((q) => q.key)).toEqual(['thamel', 'patan', 'bhaktapur'])
  })
  it('can be ridden to from its town', () => {
    for (const q of nepal.quarters) {
      const town = nepal.places.find((p) => p.id === q.town)!
      const route = nepal.net.route(town.x, town.z, nepal.net.nodeAt(q.x, q.z))
      const end = route.points[route.points.length - 1]
      expect(Math.hypot(end[0] - q.x, end[2] - q.z), q.name).toBeLessThan(60)
    }
  })
  it('has no house or stop of the old town standing inside it', () => {
    for (const q of nepal.quarters) for (const b of [...nepal.buildingSites, ...nepal.stops]) expect(nepal.quarterAt(b.x, b.z), q.name).toBeUndefined()
  })
  it('leaves the roads in from town clear', () => {
    const links = nepal.net.chains.filter((c) => !c.quarter && c.points.some((p) => nepal.quarterAt(p[0], p[2])))
    expect(links.length).toBeGreaterThanOrEqual(3)
    for (const c of links) for (const p of c.points) {
      const q = nepal.quarterAt(p[0], p[2])
      if (!q) continue
      const inside = q.data.buildings.some((b) => b.p.reduce((odd, a, i) => {
        const d = b.p[(i + 1) % b.p.length], x = p[0] - q.x, z = p[2] - q.z
        return (a[1] > z) !== (d[1] > z) && x < ((d[0] - a[0]) * (z - a[1])) / (d[1] - a[1]) + a[0] ? !odd : odd
      }, false))
      expect(inside, `${q.name} at ${p[0].toFixed(0)},${p[2].toFixed(0)}`).toBe(false)
    }
  })
})

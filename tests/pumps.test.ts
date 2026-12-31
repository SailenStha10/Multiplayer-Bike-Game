import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildNepal, type National, type Nepal } from '../src/shared/nepal'
import { inValley } from '../src/shared/valley'
import { characterById } from '../src/config/characters'
import { townsfolk } from '../src/world/valley/townsfolk'

const data = JSON.parse(readFileSync('public/world/nepal.json', 'utf8')) as National
let world: Nepal
beforeAll(() => { world = buildNepal(data) }, 60_000)

describe('petrol pumps of the valley', () => {
  const inside = () => world.stops.filter((s) => s.kind === 'petrol' && inValley(world.valley!, s.x, s.z))
  it('stand where OpenStreetMap has them, and nowhere else', () => {
    const real = data.valley!.pumps!, v = world.valley!, far = inside().map((s) => Math.min(...real.map(([x, z]) => Math.hypot(s.x - v.x - x, s.z - v.z - z)))).sort((a, b) => a - b)
    expect(far.length).toBeGreaterThanOrEqual(80)
    expect(far[far.length >> 1]).toBeLessThan(15)
    expect(far.at(-1)).toBeLessThan(75)
  })
  it('stand clear of every carriageway', () => {
    for (const s of inside()) {
      const c = Math.cos(s.facing), n = Math.sin(s.facing)
      for (const [x, z] of [[0, -5.2], [-5.8, -5.2], [5.8, -5.2], [-5.8, 4.6], [5.8, 4.6], [0, 0]]) {
        const road = world.net.nearest(s.x + x * c - z * n, s.z + x * n + z * c, 1)
        if (road && world.net.chains[road.chain].valley) expect(road.dist - road.half, `${s.name} ${x},${z}`).toBeGreaterThan(-0.35)
      }
    }
  })
  it('no made-up homes are left by the roads', () => expect(world.stops.filter((s) => (s.kind as string) === 'home')).toEqual([]))
})

describe('people of the streets', () => {
  it('nobody falls back to another face', () => {
    const seen = new Set(Array.from({ length: 40 }, (_, n) => townsfolk(n).id))
    expect(seen.size).toBeGreaterThanOrEqual(12)
    for (const id of ['didi', 'dai', 'bahini', 'kiran', 'hari', 'rohan', 'clara']) expect(characterById(id).id).toBe(id)
  })
})

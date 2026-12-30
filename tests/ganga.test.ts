// Ganga Path: every building on it has its design, shops face the street, and nothing stands in the way.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildNepal, type Nepal } from '../src/shared/nepal'
import { buildBlock, TILE, type Built, type House } from '../src/world/valley/build'
import { inside } from '../src/world/valley/dwelling'
import { GANGA, GANGA_ITEMS, gangaDesign } from '../src/world/valley/ganga'
import { setBack } from '../src/world/valley/setback'
import { STATUE } from '../src/world/valley/statue'

let world: Nepal
const houses: House[] = [], blocks: Built[] = []
type Ring = [number, number][]

beforeAll(() => {
  world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8')))
  const v = world.valley!, x0 = v.x - v.halfX, z0 = v.z - v.halfZ
  const paved: Ring[] = JSON.parse(readFileSync('public/models/valley/manifest.json', 'utf8')).paved
  const models = { covered: () => false, newRoad: () => false, paved: (x: number, z: number) => paved.some((r) => inside(x - v.x, z - v.z, r)) }
  for (const [x, z] of [[0, 2030], [0, 2060], [60, 2010], [-70, 2030], [-70, 2060]]) {
    const a = Math.floor((x - x0) / TILE), b = Math.floor((z - z0) / TILE), i = Math.floor((a * TILE) / v.file), j = Math.floor((b * TILE) / v.file)
    const area: [number, number, number, number] = [x0 + a * TILE, z0 + b * TILE, x0 + (a + 1) * TILE, z0 + (b + 1) * TILE]
    const rows = JSON.parse(readFileSync(`public/world/valley/t/${i}_${j}.json`, 'utf8')) as number[][]
    const here = rows.flatMap(([levels, kind, ...q]): House[] => {
      const drawn = Array.from({ length: q.length / 2 }, (_, s) => [x0 + i * v.file + q[s * 2] / 10, z0 + j * v.file + q[s * 2 + 1] / 10] as [number, number])
      const p = drawn[0][0] >= area[0] && drawn[0][0] < area[2] && drawn[0][1] >= area[1] && drawn[0][1] < area[3] ? setBack(world.net, drawn) : null
      return p && gangaDesign(p) ? [{ p, kind, levels }] : []
    })
    houses.push(...here)
    blocks.push(buildBlock(world.net, here, [], area, v.ground, () => true, models))
  }
}, 60_000)

describe('Ganga Path', () => {
  it('has a building on the map for every design', () => {
    for (const d of GANGA) expect(houses.some((h) => inside(d.at[0], d.at[1], h.p)), `design at ${d.at}`).toBe(true)
  })
  it('is lined with shops, and sound shapes', () => {
    const count = (s: 'room' | 'board') => blocks.reduce((n, b) => n + (b.tile.surfaces[s]?.pos.length ?? 0) / 18, 0)
    expect(count('room')).toBeGreaterThan(35)
    expect(count('board')).toBeGreaterThan(40)
    for (const b of blocks) for (const s of Object.values(b.tile.surfaces)) expect(s!.pos.every(Number.isFinite) && s!.uv.every(Number.isFinite)).toBe(true)
  })
  it('keeps lamps, poles and flowers out of walls and off the roads', () => {
    expect(GANGA_ITEMS.length).toBeGreaterThan(20)
    for (const o of GANGA_ITEMS) {
      expect(houses.some((h) => inside(o.x, o.z, h.p)), `${o.kind} ${o.x.toFixed(0)},${o.z.toFixed(0)}`).toBe(false)
      const near = world.net.nearest(o.x, o.z, 1)
      if (near) expect(near.dist - near.half, `${o.kind} ${o.x.toFixed(0)},${o.z.toFixed(0)}`).toBeGreaterThan(0.3)
    }
  })
  it('leaves the road round the statue open', () => {
    const x = world.valley!.x + STATUE.x, z = world.valley!.z + STATUE.z
    for (const c of world.net.chains) for (let i = 1; i < c.points.length; i++) for (let k = 0; k <= 8; k++) {
      const a = c.points[i - 1], b = c.points[i], d = Math.hypot(a[0] + ((b[0] - a[0]) * k) / 8 - x, a[2] + ((b[2] - a[2]) * k) / 8 - z)
      if (d < 30) expect(d - STATUE.island).toBeGreaterThan(1.2)
    }
  })
})

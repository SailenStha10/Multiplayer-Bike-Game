// Paint, signals, traffic, walls and parking on the valley's streets.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildNepal, type Nepal } from '../src/shared/nepal'
import { lightColour } from '../src/shared/street'
import { makeLand } from '../src/world/valley/land'
import { roughRoads } from '../src/world/valley/rough'
import { signalsOf, type Stop } from '../src/world/valley/signals'
import { toursOf, type Tour } from '../src/world/valley/tours'
import { alongRoad, besideRoad, DEEP, settleZebras, townBy } from '../src/world/valley/zebras'

let world: Nepal, zebras: Map<number, number[]>, stops: Stop[], tours: Tour[]
beforeAll(() => {
  world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8')))
  const v = world.valley!, land = makeLand(JSON.parse(readFileSync('public/world/valley/land.json', 'utf8')), v.x, v.z)
  zebras = settleZebras(world.net, land, townBy(world.net))
  stops = signalsOf(world.net, land, (c) => zebras.get(c) ?? [])
  tours = toursOf(world.net, stops)
}, 60_000)

describe('zebra crossings', () => {
  it('never lie over each other or over another road', () => {
    const all = [...zebras].flatMap(([chain, list]) => list.map((s) => ({ chain, half: world.net.chains[chain].half, ...alongRoad(world.net.chains[chain], s) })))
    expect(all.length).toBeGreaterThan(300)
    const within = (q: typeof all[number], x: number, z: number) => Math.abs((x - q.x) * q.ux + (z - q.z) * q.uz) < DEEP - 0.12 && Math.abs(-(x - q.x) * q.uz + (z - q.z) * q.ux) < q.half - 0.12
    for (const q of all) {
      const spots = [-DEEP, 0, DEEP].flatMap((u) => [-1, -0.5, 0, 0.5, 1].map((k) => [q.x + q.ux * u - q.uz * k * q.half, q.z + q.uz * u + q.ux * k * q.half]))
      for (const o of all) if (o !== q && Math.hypot(o.x - q.x, o.z - q.z) < 25) for (const [x, z] of spots) expect(within(o, x, z), `${q.x} ${q.z}`).toBe(false)
      expect(world.net.covered(q.x, q.z, besideRoad(world.net, q.chain), -0.3)).toBe(false)
    }
  })
})

describe('traffic signals', () => {
  it('stand at the junctions the map marks, off the road, with the arms taking turns', () => {
    const junctions = new Set(stops.map((s) => s.junction))
    expect(junctions.size).toBeGreaterThan(12)
    for (const { item: i, chain } of stops) expect(world.net.covered(i.x - Math.cos(i.heading) * (i.half + 0.7), i.z - Math.sin(i.heading) * (i.half + 0.7), chain, 0)).toBe(false)
    for (const j of junctions) for (let t = 0; t < 24; t++) expect([0, 1].filter((a) => lightColour(j, a as 0 | 1, t) !== 'red').length).toBeLessThan(2)
  })
})

describe('the valley traffic', () => {
  it('drives closed rounds on the tarmac, on the left, without a jump or a sharp kink', () => {
    const total = tours.reduce((s, t) => s + t.length, 0)
    console.log('tours', tours.length, 'km', Math.round(total / 1000), 'signals passed', tours.reduce((s, t) => s + t.stops.length, 0), 'stops', stops.length, 'zebras', [...zebras.values()].flat().length)
    expect(total).toBeGreaterThan(100_000)
    let off = 0, against = 0, count = 0
    for (const t of tours) {
      expect(t.points.at(-1)).toEqual(t.points[0])
      for (let i = 1; i < t.points.length; i++) {
        const a = t.points[i - 1], b = t.points[i], l = t.at[i] - t.at[i - 1]
        expect(l).toBeLessThan(120)
        count++
        if (!world.net.covered(b[0], b[2], -1, 0.6)) off++
        const n = world.net.nearest(b[0], b[2], 1), c = n && world.net.chains[n.chain]
        if (n && c?.oneway && l > 3) { const p = c.points; if (((p[n.i + 1][0] - p[n.i][0]) * (b[0] - a[0]) + (p[n.i + 1][2] - p[n.i][2]) * (b[2] - a[2])) / l / Math.hypot(p[n.i + 1][0] - p[n.i][0], p[n.i + 1][2] - p[n.i][2]) < -0.8) against++ }
      }
    }
    const main = world.net.chains.flatMap((c, i) => (c.valley && (c.cls ?? 0) >= 4 && c.half >= 3 ? [i] : [])), driven = new Set(tours.flatMap((t) => t.points.map((p) => world.net.nearest(p[0], p[2], 1)?.chain)))
    const [met, all] = [main.filter((i) => driven.has(i)), main].map((l) => l.reduce((s, i) => s + world.net.chains[i].length, 0))
    console.log('off', off, 'against', against, 'of', count, 'main roads met', met / all)
    expect(met / all).toBeGreaterThan(0.6)
    expect(off / count).toBeLessThan(0.004)
    expect(against / count).toBeLessThan(0.004)
  }, 30_000)
  it('is the same for every rider', () => { expect(toursOf(world.net, stops).map((t) => t.length)).toEqual(tours.map((t) => t.length)) }, 20_000)
})

describe('bumpy roads', () => {
  it('are those the map grades as bad, and never a main avenue', () => {
    const v = world.valley!, rough = roughRoads(world.net, JSON.parse(readFileSync('public/world/valley/streets.json', 'utf8')), v.x, v.z)
    console.log('rough roads', rough.size, [1, 2, 3].map((k) => [...rough.values()].filter((l) => l === k).length))
    expect(rough.size).toBeGreaterThan(250)
    expect([...rough.keys()].filter((c) => (world.net.chains[c].cls ?? 0) >= 3).length).toBeLessThan(rough.size * 0.12)
  })
})

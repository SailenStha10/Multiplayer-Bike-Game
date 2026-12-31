// What stands beside the valley's roads and in its places: nothing solid on a carriageway, the same for
// everyone; the underpass and flyover on their own levels; ponds level, with their water below the edge.
import { existsSync, readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildNepal, type Nepal } from '../src/shared/nepal'
import { outside, PADS } from '../src/shared/pads'
import { GWARKO, KALANKI, spotAt } from '../src/shared/works'
import { TILE, type House } from '../src/world/valley/build'
import { dressSteps, type Dressed } from '../src/world/valley/dress'
import { makeLand } from '../src/world/valley/land'
import { setBack } from '../src/world/valley/setback'
import { cutsOf } from '../src/world/valley/corners'
import { noParking } from '../src/world/valley/known'
import { makeZebras } from '../src/world/valley/zebras'
import { LANDMARKS } from '../src/shared/landmarks'

let world: Nepal
const land = () => makeLand(JSON.parse(readFileSync('public/world/valley/land.json', 'utf8')), world.valley!.x, world.valley!.z)

type Ring = [number, number][]
const within = (ring: Ring, x: number, z: number) => { let odd = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [ax, az] = ring[i], [bx, bz] = ring[j]; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) odd = !odd } return odd }
/** What Blender built, as the game knows it: walled campuses, and the footprints it cleared. */
const made3d = (JSON.parse(readFileSync('public/models/valley/manifest.json', 'utf8')) as { landmarks: { campus?: Ring[]; clears: Ring[] }[] }).landmarks
const campuses = made3d.flatMap((l) => l.campus ?? []), cleared = made3d.flatMap((l) => l.clears)
const inAny = (rings: Ring[]) => {
  const boxes = rings.map((r) => ({ r, x0: Math.min(...r.map((p) => p[0])), x1: Math.max(...r.map((p) => p[0])), z0: Math.min(...r.map((p) => p[1])), z1: Math.max(...r.map((p) => p[1])) }))
  return (x: number, z: number) => { const u = x - world.valley!.x, w = z - world.valley!.z; return boxes.some((b) => u >= b.x0 && u <= b.x1 && w >= b.z0 && w <= b.z1 && within(b.r, u, w)) }
}

function dress(x: number, z: number, models = false): Dressed {
  const v = world.valley!, x0 = v.x - v.halfX, z0 = v.z - v.halfZ, i = Math.floor((x + v.halfX) / v.file), j = Math.floor((z + v.halfZ) / v.file)
  const a = Math.floor((x + v.halfX) / TILE), b = Math.floor((z + v.halfZ) / TILE), area = [x0 + a * TILE, z0 + b * TILE, x0 + (a + 1) * TILE, z0 + (b + 1) * TILE] as [number, number, number, number]
  const file = `public/world/valley/t/${i}_${j}.json`
  const houses = (JSON.parse(existsSync(file) ? readFileSync(file, 'utf8') : '[]') as number[][]).flatMap(([levels, kind, ...q]): House[] => {
    const p = setBack(world.net, Array.from({ length: q.length / 2 }, (_, s) => [x0 + i * v.file + q[s * 2] / 10, z0 + j * v.file + q[s * 2 + 1] / 10] as [number, number]))
    return p ? [{ p, kind, levels }] : []
  })
  const chains = world.net.chains.flatMap((c, k) => (c.points.some((p) => p[0] >= area[0] && p[0] < area[2] && p[2] >= area[1] && p[2] < area[3]) ? [k] : []))
  const steps = dressSteps({ net: world.net, land: land(), works: world.works!, houses, ground: v.ground, town: () => true, own: models ? inAny(cleared) : () => false, campus: models ? inAny(campuses) : undefined, stops: [], x: v.x, z: v.z, zebras: makeZebras(world.net, land()) }, chains, area)
  for (;;) { const s = steps.next(); if (s.done) return s.value }
}
const made: Dressed[] = []
// The fourth last lies in Bagbazar; the last two by the river and on the eastern hills.
const SPOTS = [[-5021, -476], [-4783, 1268], [-2970, 159], [2192, 1815], [-1350, -7720], [-4500, -1328], [-4583, -1713], [5800, 1957], [-4640, 278]]

beforeAll(() => {
  world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8')))
  for (const [x, z] of SPOTS) made.push(dress(x, z))
}, 60_000)

describe('beside the roads', () => {
  it('leaves every carriageway open: no post, trunk, wall or parked vehicle on it', () => {
    for (const d of made) {
      // Bollards between two carriageways may touch the painted edge.
      for (const [x, z] of d.built.poles) expect(world.net.covered(x, z, -1, -0.3), `${x} ${z}`).toBe(false)
      for (const [x, z] of d.bikes) expect(world.net.covered(x, z, -1, 0)).toBe(false)
      for (const [x, z] of d.cars) expect(world.net.covered(x, z, -1, 0)).toBe(false)
      for (const s of [d.solid]) for (let i = 0; i < s.length; i += 9) {
        const x = (s[i] + s[i + 3] + s[i + 6]) / 3, z = (s[i + 2] + s[i + 5] + s[i + 8]) / 3, top = Math.max(s[i + 1], s[i + 4], s[i + 7])
        if (top > world.valley!.ground(x, z) + 0.35) expect(world.net.covered(x, z, -1, -0.05), `${x} ${z}`).toBe(false)
      }
    }
  })
  it('fills town squares with trees and things to see, with nothing broken in the shapes', () => {
    const trees = made.reduce((s, d) => s + d.plants.tree.length, 0), parts = made.reduce((s, d) => s + Object.values(d.built.tile.parts).reduce((t, p) => t + p!.length, 0), 0)
    expect(trees).toBeGreaterThan(60)
    expect(parts).toBeGreaterThan(1500)
    for (const d of made) for (const s of Object.values(d.built.tile.surfaces)) expect(s!.pos.every(Number.isFinite)).toBe(true)
  })
  it('gives people somewhere to walk that is not the middle of a road', () => {
    const lines = made.flatMap((d) => d.paths)
    expect(lines.length).toBeGreaterThan(30)
    for (const { line, up } of lines) for (const [x, z] of line) {
      // On a footpath clear of every carriageway; in a lane without one, along its very edge.
      if (up) expect(world.net.covered(x, z, -1, 0), `${x} ${z}`).toBe(false)
      else { const n = world.net.nearest(x, z, 1)!; expect(n.dist, `${x} ${z}`).toBeGreaterThan(n.half - 0.75) }
    }
  })
  it('plants no street trees in Bagbazar, and barriers only on some roads', () => {
    const d = made[6], v = world.valley!, on = (x: number, z: number) => Math.hypot(x - v.x + 4583, z - v.z + 1713) < 120
    for (const kind of ['tree', 'poplar', 'blossom', 'jacaranda', 'bamboo'] as const) for (const [x, , z] of d.plants[kind]) if (on(x, z)) expect(world.net.nearest(x, z, 1)?.dist ?? 99, `${kind} ${x} ${z}`).toBeGreaterThan(4.5)
    expect(made.some((m) => m.barriers.length > 4)).toBe(true)
    expect(made.some((m) => !m.barriers.length)).toBe(true)
    for (const m of made) for (const [a, b] of m.barriers) for (const [x, z] of [a, b]) expect(world.net.covered(x, z, -1, 0.1)).toBe(false)
  })
  it('comes out the same every time', () => { expect(JSON.stringify(dress(SPOTS[0][0], SPOTS[0][1]))).toBe(JSON.stringify(made[0])) }, 20_000)
})

describe('dividers, walls and parking', () => {
  it('builds dividers only between junctions, never at a turn or over a crossing', () => {
    // Durbar Marg, Tripureshwor, Maitighar, Naya Baneshwar, Koteshwor and the Ring Road.
    const wide = [[-4640, -700], [-5016, -420], [-4349, -567], [-2654, -290], [-1577, 700], [-3700, 3300], [-6500, 1500]].map(([x, z]) => dress(x, z)), zebras = makeZebras(world.net, land())
    const pieces = wide.flatMap((d) => d.dividers)
    expect(pieces.length).toBeGreaterThan(20)
    for (const [x, z, c] of pieces) {
      const chain = world.net.chains[c]
      for (const [e, node] of [chain.a, chain.b].entries()) { const n = world.net.nodes[node]; if (n.links.length > 2) expect(Math.hypot(n.x - x, n.z - z), `${x} ${z}`).toBeGreaterThan(Math.max(cutsOf(world.net, c, 1)[e], 4)) }
      const n = world.net.nearest(x, z, 1)
      if (n && n.chain === c) for (const s of zebras(c)) { let at = Math.hypot(n.x - chain.points[n.i][0], n.z - chain.points[n.i][2]); for (let i = 1; i <= n.i; i++) at += Math.hypot(chain.points[i][0] - chain.points[i - 1][0], chain.points[i][2] - chain.points[i - 1][2]); expect(Math.abs(at - s)).toBeGreaterThan(3) }
    }
  }, 60_000)
  it('leaves no stub of wall standing by itself', () => {
    const walls = made.flatMap((d) => d.walls)
    expect(walls.length).toBeGreaterThan(5)
    for (const w of walls) expect(w.long).toBeGreaterThanOrEqual(8)
  })
  it('parks nothing where parking is banned', () => {
    const v = world.valley!
    for (const d of made) for (const [x, z] of [...d.bikes, ...d.cars]) if (noParking(x - v.x, z - v.z)) { const n = world.net.nearest(x, z, 1); expect(n ? n.dist - n.half : 99, `${x} ${z}`).toBeGreaterThan(5) }
  })
})

describe('the two crossings', () => {
  it('run a storey below and above the street, on slopes a bike can climb', () => {
    for (const [g, least] of [[KALANKI, -5], [GWARKO, 6]] as const) {
      const at = Array.from({ length: Math.floor(g.length) }, (_, s) => g.rise(s))
      expect(least < 0 ? Math.min(...at) < least : Math.max(...at) > least).toBe(true)
      for (let s = 1; s < at.length; s++) expect(Math.abs(at[s] - at[s - 1])).toBeLessThan(0.09)
      // The road of the network lies at that level.
      const m = spotAt(g.line, (g.open[0] + g.open[1]) / 2), v = world.valley!, x = v.x + m.x, z = v.z + m.z
      const road = world.net.chains.filter((c) => c.grade === g.name).flatMap((c) => c.points).reduce((b, p) => (Math.hypot(p[0] - x, p[2] - z) < Math.hypot(b[0] - x, b[2] - z) ? p : b))
      expect((road[1] - v.ground(road[0], road[2])) * Math.sign(least)).toBeGreaterThan(4.5)
    }
  })
})

describe('ponds and levelled ground', () => {
  it('are flat inside, with water below the edge and a bed below the water', () => {
    const v = world.valley!
    for (const p of PADS) {
      for (const [x, z] of p.ring) expect(Math.abs(v.ground(v.x + x, v.z + z) - v.y - p.level)).toBeLessThan(0.6)
      if (!p.pool) continue
      const ring = p.water ?? p.ring
      for (let k = 0; k < 40; k++) {
        const a = ring[k % ring.length], c = ring[(k + 2) % ring.length], x = (a[0] + c[0]) / 2, z = (a[1] + c[1]) / 2
        if (outside(ring, x, z) > -3) continue
        const s = world.works!.shore(v.x + x, v.z + z)!
        expect(s.d).toBeLessThan(0)
        expect(s.y).toBeLessThan(v.y + p.level - 0.5)
        expect(world.works!.floor(v.x + x, v.z + z)).toBeLessThan(s.y - 1)
      }
    }
  })
  it('keep clear of the roads', () => {
    const v = world.valley!
    for (const p of PADS) if (p.pool) for (const [x, z] of p.water ?? p.ring) expect(world.net.covered(v.x + x, v.z + z, -1, 0.5)).toBe(false)
  })
})

describe('the way into every landmark', () => {
  it('is open: no street wall, stall or post between its gate and the road', () => {
    const v = world.valley!, shut: string[] = []
    for (const l of LANDMARKS) {
      const x = v.x + (l.lon - 85.365) * 111320 * Math.cos((27.69 * Math.PI) / 180), z = v.z - (l.lat - 27.69) * 110540
      const road = world.net.nearest(x, z, 60)
      if (!road) continue
      const d = dress(x - v.x, z - v.z, true), way = Array.from({ length: 41 }, (_, i) => [x + ((road.x - x) * i) / 40, z + ((road.z - z) * i) / 40])
      for (let i = 0; i < d.solid.length; i += 9) {
        const s = d.solid.slice(i, i + 9), cx = (s[0] + s[3] + s[6]) / 3, cz = (s[2] + s[5] + s[8]) / 3
        if (Math.max(s[1], s[4], s[7]) < v.ground(cx, cz) + 0.45) continue
        if (way.some(([a, b]) => Math.hypot(cx - a, cz - b) < 1.2)) { shut.push(`${l.name} at ${(cx - v.x).toFixed(0)}, ${(cz - v.z).toFixed(0)}: ${[0, 3, 6].map((k) => `${(s[k] - v.x).toFixed(1)} ${(s[k + 1] - v.ground(cx, cz)).toFixed(1)} ${(s[k + 2] - v.z).toFixed(1)}`).join(', ')}`); break }
      }
      // And no street wall runs along a campus's own, hiding it and its gate.
      const edge = (px: number, pz: number) => Math.min(...campuses.flatMap((r) => r.map((p, i) => { const q = r[(i + 1) % r.length], dx = q[0] - p[0], dz = q[1] - p[1], k = Math.max(0, Math.min(1, ((px - p[0]) * dx + (pz - p[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(px - p[0] - dx * k, pz - p[1] - dz * k) })))
      for (let i = 0; i < d.solid.length; i += 9) {
        const s = d.solid.slice(i, i + 9), xs = [s[0], s[3], s[6]], ys = [s[1], s[4], s[7]], zs = [s[2], s[5], s[8]]
        if (Math.max(...ys) - Math.min(...ys) < 1.2 || Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...zs) - Math.min(...zs)) < 2.5) continue
        const mx = (Math.max(...xs) + Math.min(...xs)) / 2 - v.x, mz = (Math.max(...zs) + Math.min(...zs)) / 2 - v.z
        if (edge(mx, mz) < 4) { shut.push(`${l.name}: a street wall along its own at ${mx.toFixed(0)}, ${mz.toFixed(0)}`); break }
      }
    }
    expect(shut).toEqual([])
  }, 60_000)
})

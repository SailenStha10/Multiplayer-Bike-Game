import RAPIER from '@dimforge/rapier3d-compat'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { bikeById } from '../src/config/bikes'
import { BikeSim } from '../src/physics/bikeSim'
import { buildNepal, UNDER, type National, type Nepal } from '../src/shared/nepal'
import { inValley } from '../src/shared/valley'

const data: National = JSON.parse(readFileSync('public/world/nepal.json', 'utf8'))
let world: Nepal
beforeAll(async () => { await RAPIER.init(); world = buildNepal(data) }, 60_000)
const town = (id: string) => world.towns.find((t) => t.town.id === id)!

describe('open Nepal', () => {
  it('is the same for everyone', () => {
    const again = buildNepal(data)
    expect(again.stops).toEqual(world.stops)
    expect(again.buildingSites).toEqual(world.buildingSites)
  }, 30_000)

  it('can reach all 77 districts by road', () => {
    for (const t of world.towns) {
      const route = world.net.route(town('d:kathmandu').x, town('d:kathmandu').z, t.node)
      const end = route.points.at(-1)!
      expect(Math.hypot(end[0] - t.x, end[2] - t.z), t.town.name).toBeLessThan(1)
    }
  })

  it('has real junctions and gives left and right directions', () => {
    expect(world.net.nodes.filter((n) => n.links.length >= 3).length).toBeGreaterThan(300)
    const a = town('d:kathmandu')
    const turns = world.net.route(a.x, a.z, town('d:kaski').node).turns.map((t) => t.type)
    expect(turns).toContain('left')
    expect(turns).toContain('right')
    expect(turns.at(-1)).toBe('arrive')
  })

  it('looks different from place to place', () => {
    const styleNear = (id: string) => new Set(world.buildingSites.filter((b) => Math.hypot(b.x - town(id).x, b.z - town(id).z) < 120 && b.kind === 'house').map((b) => b.style))
    expect(styleNear('d:mustang').has('mustang')).toBe(true)
  })

  it('has the valley at life size, with no made-up houses in it', () => {
    const v = world.valley!
    expect(world.net.chains.filter((c) => c.valley).length).toBeGreaterThan(15_000)
    expect(world.buildingSites.filter((b) => inValley(v, b.x, b.z))).toEqual([])
    // Patan is about five kilometres from the heart of Kathmandu, Bhaktapur about twelve.
    const gap = (a: string, b: string) => Math.hypot(town(a).x - town(b).x, town(a).z - town(b).z)
    expect(gap('d:kathmandu', 'd:lalitpur')).toBeGreaterThan(3000)
    expect(gap('d:kathmandu', 'd:bhaktapur')).toBeGreaterThan(10_000)
    for (const c of world.net.chains.filter((c) => !c.valley)) for (const p of c.points) expect(inValley(v, p[0], p[2], -1200), 'highway across the city').toBe(false)
  })

  it('gives the valley its real shape', () => {
    const v = world.valley!, at = (lat: number, lon: number) => v.ground(...((): [number, number] => {
      const o = world.valleyOrigin!
      return [v.x + (lon - o.lon) * 111320 * Math.cos((o.lat * Math.PI) / 180), v.z - (lat - o.lat) * 110540]
    })())
    // Swayambhu stands well above the old city, about 80 m.
    expect(at(27.7149, 85.2904) - at(27.704, 85.3075)).toBeGreaterThan(60)
    // Every street lies on the ground, and none is steeper than a bike can climb.
    let steepest = 0
    // (The underpass and the flyover leave it on purpose: tests/dress.test.ts.)
    for (const c of world.net.chains.filter((c) => c.valley && !c.grade)) for (let i = 1; i < c.points.length; i++) {
      const a = c.points[i - 1], b = c.points[i], run = Math.hypot(b[0] - a[0], b[2] - a[2])
      expect(Math.abs(b[1] - v.ground(b[0], b[2]))).toBeLessThan(0.01)
      if (run > 3 && (c.cls ?? 0) >= 2) steepest = Math.max(steepest, Math.abs(b[1] - a[1]) / run)
    }
    expect(steepest).toBeLessThan(0.3)
    // The real city joins the shrunk map level with it.
    for (const [x, z] of [[v.x - v.halfX + 1, v.z], [v.x, v.z - v.halfZ + 1], [v.x + v.halfX - 1, v.z]]) expect(Math.abs(v.ground(x, z) - v.y)).toBeLessThan(1)
  })

  it('keeps buildings off the roads and feeds every town', () => {
    for (const s of [...world.stops, ...world.buildingSites.filter((b) => b.kind === 'house')]) {
      const n = world.net.nearest(s.x, s.z, 1)
      if (n) expect(n.dist).toBeGreaterThan(n.half + 2)
    }
    for (const t of world.towns) {
      expect(world.stops.some((s) => s.kind === 'restaurant' && Math.hypot(s.x - t.x, s.z - t.z) < 250), t.town.name).toBe(true)
    }
  })

  it('keeps buildings and stops out of the water', () => {
    const wet: string[] = []
    for (const s of [...world.stops, ...world.buildingSites]) {
      for (const river of world.rivers) for (let i = 1; i < river.points.length; i++) {
        const a = river.points[i - 1], b = river.points[i]
        const dx = b[0] - a[0], dz = b[2] - a[2]
        const u = Math.max(0, Math.min(1, ((s.x - a[0]) * dx + (s.z - a[2]) * dz) / (dx * dx + dz * dz || 1)))
        if (Math.hypot(s.x - a[0] - dx * u, s.z - a[2] - dz * u) < river.halfWidth + 1) wet.push(`${river.name} at ${Math.round(s.x)},${Math.round(s.z)}`)
      }
    }
    expect(wet).toEqual([])
  }, 30_000)

  /** The ground as it is drawn and ridden on: 4 m triangles. */
  const ground = (x: number, z: number) => {
    const i = Math.floor(x / 4), j = Math.floor(z / 4), a = x / 4 - i, b = z / 4 - j, h = (p: number, q: number) => world.height(p * 4, q * 4)
    return a + b <= 1 ? h(i, j) * (1 - a - b) + h(i + 1, j) * a + h(i, j + 1) * b : h(i + 1, j + 1) * (a + b - 1) + h(i, j + 1) * (1 - a) + h(i + 1, j) * (1 - b)
  }

  it('keeps water inside its banks and running downhill', () => {
    let checked = 0
    for (const r of world.rivers) for (let i = 1; i < r.points.length - 1; i++) {
      const a = r.points[i - 1], p = r.points[i], b = r.points[i + 1], l = Math.hypot(b[0] - a[0], b[2] - a[2])
      expect(b[1], `${r.name} climbs at ${i}`).toBeLessThanOrEqual(p[1] + 1e-6)
      if (i % 9) continue
      expect(ground(p[0], p[2]), `${r.name} is dry at ${i}`).toBeLessThan(p[1])
      const road = world.net.nearest(p[0], p[2], 1)
      if (road && road.dist < road.half + r.halfWidth) expect(road.y - p[1], 'bridge under water').toBeGreaterThan(1.5)
      for (const s of [-1, 1]) {
        const e = (r.halfWidth + UNDER) * s, x = p[0] - ((b[2] - a[2]) / l) * e, z = p[2] + ((b[0] - a[0]) / l) * e
        if (world.shore(x, z).d < UNDER - 2) continue // a bend, or another river's mouth
        expect(ground(x, z), `${r.name} hangs in the air at ${i}`).toBeGreaterThan(p[1])
        checked++
      }
    }
    expect(checked).toBeGreaterThan(1500)
    for (const l of world.lakes) for (let k = 0; k < 40; k++) {
      const x = l.x + Math.cos(k) * (l.radius + UNDER), z = l.z + Math.sin(k) * (l.radius + UNDER)
      expect(ground(x, z), l.name).toBeGreaterThan(l.y)
    }
  }, 30_000)

  it('has no pits beside town streets and no ground on the road', () => {
    for (const c of world.net.chains.filter((c, k) => !c.raised && !c.tunnel && k % 4 === 0)) for (let i = 2; i < c.points.length - 2; i += 9) {
      const p = c.points[i], q = c.points[i + 1], l = Math.hypot(q[0] - p[0], q[2] - p[2])
      const spot = (off: number): [number, number] => [p[0] - ((q[2] - p[2]) / l) * off, p[2] + ((q[0] - p[0]) / l) * off]
      const at = (off: number) => ground(...spot(off))
      // On the valley's slopes roads cross at different tilts, so a little more is allowed there.
      const v = world.valley!, hilly = (x: number, z: number) => Math.abs(x - v.x) < v.halfX && Math.abs(z - v.z) < v.halfZ
      // The valley's roads are draped over its ground, so each point is measured against the land there.
      for (const off of [-c.half, 0, c.half]) expect(at(off), `over the road at ${p}`).toBeLessThan((c.valley ? world.valley!.ground(...spot(off)) : p[1]) + (hilly(...spot(off)) ? 0.03 : 0.018))
      if (c.kind === 'street' && !c.valley && world.paved(p[0], p[2]) && world.shore(p[0], p[2]).d > 20) for (const s of [-1, 1]) expect(p[1] - at(s * (c.half + 1.5)), `pit at ${p}`).toBeLessThan(0.22)
    }
  }, 30_000)

  it('can be ridden from Kathmandu to Patan and on toward Bhaktapur', () => {
    const from = town('d:kathmandu'), to = town('d:bhaktapur')
    const route = world.net.route(from.x, from.z, to.node)
    const points = route.points
    const physics = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    const position: number[] = [], index: number[] = []
    let n = 0
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i]
      const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz)
      if (l < 0.01) continue
      // Overlap each piece a little so corners have no gaps.
      const ex = (dx / l) * 2.5, ez = (dz / l) * 2.5, px = (-dz / l) * 6, pz = (dx / l) * 6
      position.push(a[0] - ex - px, a[1], a[2] - ez - pz, a[0] - ex + px, a[1], a[2] - ez + pz, b[0] + ex - px, b[1], b[2] + ez - pz, b[0] + ex + px, b[1], b[2] + ez + pz)
      index.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
      n += 4
    }
    physics.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(position), new Uint32Array(index)))
    const body = physics.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(points[1][0], points[1][1] + 1, points[1][2]))
    physics.createCollider(RAPIER.ColliderDesc.cuboid(0.22, 0.25, 0.75).setFriction(0.2), body)
    physics.step()
    const sim = new BikeSim(RAPIER, physics, body, bikeById('himalayan450'), () => 'asphalt')
    sim.reset(points[1][0], points[1][1] + 1, points[1][2], Math.atan2(points[3][0] - points[1][0], -(points[3][2] - points[1][2])))
    let at = 1
    for (let i = 0; i < 60 * 2000 && at < points.length - 3; i++) {
      const p = body.translation()
      for (let j = at; j < Math.min(points.length, at + 8); j++) if (Math.hypot(points[j][0] - p.x, points[j][2] - p.z) < Math.hypot(points[at][0] - p.x, points[at][2] - p.z)) at = j
      let k = at
      while (k < points.length - 1 && route.at[k] - route.at[at] < 7) k++
      let error = Math.atan2(points[k][0] - p.x, -(points[k][2] - p.z)) - sim.state.heading
      error = Math.atan2(Math.sin(error), Math.cos(error))
      // Gently on the brakes: hard braking in a bend drifts.
      const want = Math.abs(error) > 0.25 ? 4 : 11
      sim.step(1 / 60, { throttle: sim.state.speed < want ? 0.7 : 0, brake: sim.state.speed > want + 1 ? 0.45 : 0, steer: Math.max(-1, Math.min(1, error * 3)), rearBrake: false })
      physics.step()
    }
    expect(at).toBeGreaterThanOrEqual(points.length - 4)
  }, 180_000)
})

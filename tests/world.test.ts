import RAPIER from '@dimforge/rapier3d-compat'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { bikeById } from '../src/config/bikes'
import { BikeSim } from '../src/physics/bikeSim'
import { buildNepal, type National, type Nepal } from '../src/shared/nepal'

const data: National = JSON.parse(readFileSync('public/world/nepal.json', 'utf8'))
let world: Nepal
beforeAll(async () => { await RAPIER.init(); world = buildNepal(data) })
const town = (id: string) => world.towns.find((t) => t.town.id === id)!

describe('open Nepal', () => {
  it('is the same for everyone', () => {
    const again = buildNepal(data)
    expect(again.stops).toEqual(world.stops)
    expect(again.buildingSites).toEqual(world.buildingSites)
  })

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
    expect(styleNear('d:kathmandu').has('city')).toBe(true)
    expect(styleNear('d:lalitpur').has('newar')).toBe(true)
    expect(styleNear('d:mustang').has('mustang')).toBe(true)
    expect(world.buildingSites.some((b) => b.kind === 'temple' && Math.hypot(b.x - town('d:lalitpur').x, b.z - town('d:lalitpur').z) < 200)).toBe(true)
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
    for (let i = 0; i < 60 * 600 && at < points.length - 3; i++) {
      const p = body.translation()
      for (let j = at; j < Math.min(points.length, at + 8); j++) if (Math.hypot(points[j][0] - p.x, points[j][2] - p.z) < Math.hypot(points[at][0] - p.x, points[at][2] - p.z)) at = j
      let k = at
      while (k < points.length - 1 && route.at[k] - route.at[at] < 7) k++
      let error = Math.atan2(points[k][0] - p.x, -(points[k][2] - p.z)) - sim.state.heading
      error = Math.atan2(Math.sin(error), Math.cos(error))
      const want = Math.abs(error) > 0.25 ? 4 : 11
      sim.step(1 / 60, { throttle: sim.state.speed < want ? 0.7 : 0, brake: sim.state.speed > want + 1 ? 0.8 : 0, steer: Math.max(-1, Math.min(1, error * 3)), rearBrake: false })
      physics.step()
    }
    expect(at).toBeGreaterThanOrEqual(points.length - 4)
  }, 60000)
})

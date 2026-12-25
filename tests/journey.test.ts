import RAPIER from '@dimforge/rapier3d-compat'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { bikeById } from '../src/config/bikes'
import { BikeSim } from '../src/physics/bikeSim'
import { buildJourney, nationalPath, type National } from '../src/shared/journey'

const data: National = JSON.parse(readFileSync('public/world/nepal.json', 'utf8'))
beforeAll(() => RAPIER.init())

describe('journeys across Nepal', () => {
  it('covers all 77 districts and can reach every one', () => {
    expect(data.towns).toHaveLength(77)
    for (const town of data.towns) {
      if (town.id === 'd:kathmandu') continue
      const path = nationalPath(data, 'd:kathmandu', town.id)
      expect(path.passing.at(-1)!.town.id).toBe(town.id)
      expect(path.km).toBeGreaterThan(0)
    }
  })

  it.each([['d:kathmandu', 'd:kaski'], ['d:jhapa', 'd:darchula'], ['d:kaski', 'd:mustang'], ['d:bhaktapur', 'd:lalitpur']])('%s to %s has a sound road with food and fuel', (from, to) => {
    const region = buildJourney(data, from, to)
    const points = region.roads[0].points
    expect(buildJourney(data, from, to)).toEqual(region) // everyone gets the same road
    for (let i = 1; i < points.length; i++) {
      expect(Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2])).toBeCloseTo(4, 3)
      expect(Math.abs(points[i][1] - points[i - 1][1])).toBeLessThanOrEqual(0.33)
    }
    const first = region.stops.find((s) => s.kind === 'restaurant')!
    expect(Math.hypot(first.x - points[0][0], first.z - points[0][2])).toBeLessThan(80)
    expect(region.stops.some((s) => s.kind === 'petrol')).toBe(true)
    // No building may stand on the road.
    for (const s of region.stops) expect(Math.min(...points.map((p) => Math.hypot(p[0] - s.x, p[2] - s.z)))).toBeGreaterThan(6)
  })

  it('can be ridden end to end', () => {
    const region = buildJourney(data, 'd:kaski', 'd:mustang')
    const points = region.roads[0].points
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    const position: number[] = [], index: number[] = []
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
      const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz)
      for (const off of [-5.4, 5.4]) position.push(p[0] - (dz / l) * off, p[1], p[2] + (dx / l) * off)
      if (i) index.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i - 1, 2 * i + 1, 2 * i)
    })
    world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(position), new Uint32Array(index)))
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(points[2][0], points[2][1] + 1, points[2][2]))
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.22, 0.25, 0.75).setFriction(0.2), body)
    world.step()
    const sim = new BikeSim(RAPIER, world, body, bikeById('himalayan450'), () => 'asphalt')
    sim.reset(points[2][0], points[2][1] + 1, points[2][2], Math.atan2(points[3][0] - points[2][0], -(points[3][2] - points[2][2])))

    let at = 2, widest = 0
    for (let i = 0; i < 60 * 900 && at < points.length - 3; i++) {
      const p = body.translation()
      for (let j = at; j < Math.min(points.length, at + 12); j++) if (Math.hypot(points[j][0] - p.x, points[j][2] - p.z) < Math.hypot(points[at][0] - p.x, points[at][2] - p.z)) at = j
      const target = points[Math.min(points.length - 1, at + 3)]
      let error = Math.atan2(target[0] - p.x, -(target[2] - p.z)) - sim.state.heading
      error = Math.atan2(Math.sin(error), Math.cos(error))
      const want = Math.abs(error) > 0.2 ? 8 : 16
      sim.step(1 / 60, { throttle: sim.state.speed < want ? 0.8 : 0, brake: sim.state.speed > want + 2 ? 0.7 : 0, steer: Math.max(-1, Math.min(1, error * 3)), rearBrake: false })
      world.step()
      widest = Math.max(widest, Math.hypot(points[at][0] - p.x, points[at][2] - p.z))
    }
    expect(at).toBeGreaterThanOrEqual(points.length - 4)
    expect(widest).toBeLessThan(5.4)
  }, 60000)
})

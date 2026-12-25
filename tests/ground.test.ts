import RAPIER from '@dimforge/rapier3d-compat'
import { beforeAll, describe, expect, it } from 'vitest'
import { bikeById } from '../src/config/bikes'
import { BikeSim, RIDE_HEIGHT } from '../src/physics/bikeSim'

beforeAll(() => RAPIER.init())
const DT = 1 / 60

/** A strip of ground 60 m wide whose height along the ride (toward -z) is given by `height`. */
function ride(height: (d: number) => number, seconds = 14) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  const v: number[] = [], index: number[] = []
  const cell = 0.5, n = 1600
  for (let i = 0; i <= n; i++) v.push(-30, height(i * cell), 20 - i * cell, 30, height(i * cell), 20 - i * cell)
  for (let i = 0; i < n; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2)
  world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(v), new Uint32Array(index)))
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, RIDE_HEIGHT, 15))
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.22, 0.25, 0.75).setFriction(0.2), body)
  world.step()
  const sim = new BikeSim(RAPIER, world, body, bikeById('duke390'), () => 'asphalt')
  let highest = 0, airborne = 0
  for (let t = 0; t < seconds; t += DT) {
    sim.step(DT, { throttle: 1, brake: 0, steer: 0, rearBrake: false })
    world.step()
    const p = body.translation()
    highest = Math.max(highest, p.y - height(20 - p.z) - RIDE_HEIGHT)
    if (t > 1 && !sim.state.grounded) airborne++
  }
  return { highest, airborne, speed: sim.state.speed, travelled: 15 - body.translation().z }
}

describe('staying on the ground', () => {
  it('rolls over a lip where two roads meet without being thrown up', () => {
    const r = ride((d) => (d > 150 ? 0.3 : 0))
    expect(r.travelled).toBeGreaterThan(200)
    expect(r.highest).toBeLessThan(0.3)
  })

  it('follows the road over a crest at speed', () => {
    const r = ride((d) => (d < 150 ? 0 : d < 250 ? (d - 150) * 0.12 : 12 - (d - 250) * 0.06))
    expect(r.speed).toBeGreaterThan(20)
    expect(r.highest).toBeLessThan(0.4)
    expect(r.airborne).toBe(0)
  })

  it('keeps its wheels down, and so its steering, on rough ground', () => {
    const r = ride((d) => (d > 30 ? Math.sin(d * 0.9) * 0.18 + Math.sin(d * 0.23) * 0.4 : 0))
    expect(r.airborne).toBe(0)
  })
})

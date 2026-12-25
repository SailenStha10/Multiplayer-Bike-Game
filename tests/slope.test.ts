import RAPIER from '@dimforge/rapier3d-compat'
import { beforeAll, describe, expect, it } from 'vitest'
import { bikeById } from '../src/config/bikes'
import { BikeSim, RIDE_HEIGHT } from '../src/physics/bikeSim'

beforeAll(() => RAPIER.init())
const DT = 1 / 60

/** Flat road that turns into a long ramp at z = -20 (the bike rides toward -z). */
function ride(grade: number) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  const end = 1500
  const v = new Float32Array([-30, 0, 30, 30, 0, 30, -30, 0, -20, 30, 0, -20, -30, end * grade, -20 - end, 30, end * grade, -20 - end])
  world.createCollider(RAPIER.ColliderDesc.trimesh(v, new Uint32Array([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4])))
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, RIDE_HEIGHT, 15))
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.22, 0.25, 0.75).setFriction(0.2), body)
  world.step()
  const sim = new BikeSim(RAPIER, world, body, bikeById('himalayan450'), () => 'asphalt')
  let lowest = 0
  for (let i = 0; i < 12 / DT; i++) {
    sim.step(DT, { throttle: 1, brake: 0, steer: 0, rearBrake: false })
    world.step()
    const p = body.translation()
    const ground = p.z > -20 ? 0 : (-20 - p.z) * grade
    lowest = Math.min(lowest, p.y - ground - RIDE_HEIGHT)
  }
  return { lowest, speed: sim.state.speed }
}

describe('hills', () => {
  it.each([0.06, 0.12, 0.18, -0.12])('the wheels stay on top of a %f slope', (grade) => {
    const { lowest, speed } = ride(grade)
    expect(speed).toBeGreaterThan(8)
    expect(lowest).toBeGreaterThan(-0.08)
  })
})

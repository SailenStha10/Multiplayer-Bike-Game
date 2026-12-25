import RAPIER from '@dimforge/rapier3d-compat'
import { beforeAll, describe, expect, it } from 'vitest'
import { BIKES, bikeById } from '../src/config/bikes'
import type { Surface } from '../src/config/surfaces'
import { BikeSim, RIDE_HEIGHT, type RideInput, type Water } from '../src/physics/bikeSim'
import { ROAD, SPAWN, TERRAIN, surfaceAt } from './fixtures/track'

beforeAll(() => RAPIER.init())

const DT = 1 / 60
const idle: RideInput = { throttle: 0, brake: 0, steer: 0, rearBrake: false }

function rig(id: string, surface: Surface = 'asphalt', water: Water | null = null) {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  world.createCollider(RAPIER.ColliderDesc.cuboid(4000, 1, 4000).setTranslation(0, -1, 0))
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, RIDE_HEIGHT, 0))
  world.createCollider(RAPIER.ColliderDesc.cuboid(0.22, 0.25, 0.75).setFriction(0.2), body)
  world.step()
  const sim = new BikeSim(RAPIER, world, body, bikeById(id), () => surface, () => water)
  const run = (seconds: number, input: Partial<RideInput>) => {
    for (let i = 0; i < seconds / DT; i++) {
      sim.step(DT, { ...idle, ...input })
      world.step()
    }
    return sim.state
  }
  run(1, {})
  return { sim, body, run }
}

const timeTo = (id: string, kmh: number) => {
  const { run } = rig(id)
  let t = 0
  while (run(0.1, { throttle: 1 }).speed * 3.6 < kmh && t < 60) t += 0.1
  return t
}

describe('bike handling', () => {
  it('ploughs slowly through deep water and is carried by the current', () => {
    const wade = rig('himalayan450', 'mud', { y: 0.8, fx: 1, fz: 0 })
    const v = wade.run(6, { throttle: 1 }).speed
    expect(wade.sim.state.surface).toBe('water')
    expect(v).toBeGreaterThan(1)
    expect(v).toBeLessThan(6)
    const still = rig('himalayan450', 'mud', { y: 0.8, fx: 1, fz: 0 }), x = still.body.translation().x
    still.run(5, {})
    expect(still.body.translation().x - x).toBeGreaterThan(0.8)
    expect(still.body.translation().x - x).toBeLessThan(4)
    // A splash through a puddle hardly matters.
    const ford = rig('himalayan450', 'gravel', { y: 0.1, fx: 0, fz: 0 })
    expect(ford.run(6, { throttle: 1 }).speed).toBeGreaterThan(8)
  })

  it('rests at ride height without creeping', () => {
    const { run, body } = rig('himalayan450')
    expect(Math.abs(run(3, {}).speed)).toBeLessThan(0.05)
    expect(body.translation().y).toBeCloseTo(RIDE_HEIGHT, 1)
  })

  it.each(BIKES.map((b) => [b.id, b.speed]))('%s reaches close to its top speed', (id, top) => {
    const speed = rig(id as string).run(60, { throttle: 1 }).speed * 3.6
    expect(speed).toBeGreaterThan((top as number) * 0.9)
    expect(speed).toBeLessThan((top as number) * 1.03)
  })

  it('accelerates in a believable order', () => {
    const busa = timeTo('hayabusa', 100)
    const duke = timeTo('duke390', 100)
    const classic = timeTo('classic350', 100)
    expect(busa).toBeLessThan(duke)
    expect(duke).toBeLessThan(classic)
    expect(busa).toBeGreaterThan(2.5)
  })

  it('brakes from speed to a stop, then backs up slowly', () => {
    const { run } = rig('speed400')
    run(8, { throttle: 1 })
    expect(Math.abs(run(5, { brake: 1 }).speed)).toBeLessThan(2)
    expect(run(3, { brake: 1 }).speed).toBeGreaterThan(-2)
  })

  it('turns and leans the way it is steered', () => {
    const { run } = rig('duke390')
    run(3, { throttle: 0.7 })
    const state = run(1, { throttle: 0.5, steer: 1 })
    expect(state.heading).toBeGreaterThan(0.2)
    expect(state.lean).toBeGreaterThan(0.2)
  })

  it.each(BIKES.map((b) => [b.id]))('%s changes direction smoothly', (id) => {
    const { run } = rig(id)
    expect(run(9, { throttle: 1 }).speed).toBeGreaterThan(13)
    run(2, { throttle: 0.6, steer: 1 })
    let last = { ...run(DT / 2, { throttle: 0.3, steer: 1 }) }
    let lastChange = 0, jolt = 0, roll = 0
    for (let i = 0; i < 120; i++) {
      const s = { ...run(DT / 2, { throttle: 0.3, steer: -1 }) }
      const change = s.steer - last.steer
      expect(change).toBeLessThanOrEqual(1e-9)
      expect(s.steer).toBeGreaterThanOrEqual(-1)
      jolt = Math.max(jolt, Math.abs(change - lastChange))
      roll = Math.max(roll, Math.abs(s.lean - last.lean) / DT)
      last = s
      lastChange = change
    }
    expect(jolt).toBeLessThan(0.04)
    // A brisk roll from side to side, not a flick: under about 180 degrees a second.
    expect(roll).toBeLessThan(3.2)
    expect(last.steer).toBeLessThan(-0.95)
  })

  it('a road bike slows more on mud than an adventure bike', () => {
    const road = rig('hayabusa', 'mud').run(5, { throttle: 1 }).speed
    const adv = rig('himalayan450', 'mud').run(5, { throttle: 1 }).speed
    expect(adv).toBeGreaterThan(road)
  })
})

describe('boost and brakes', () => {
  it('gives a short burst, then has to recharge', () => {
    const plain = rig('hunter350').run(6, { throttle: 1 }).speed
    const { run } = rig('hunter350')
    run(2, { throttle: 1 })
    const boosted = run(4.2, { throttle: 1, boost: true })
    expect(boosted.speed).toBeGreaterThan(plain + 3)
    expect(boosted.boostWait).toBeGreaterThan(13)
    expect(run(5, { throttle: 1, boost: true }).boostLeft).toBe(0)
    expect(run(11, { throttle: 1, boost: true }).boostLeft).toBeGreaterThan(0)
  })

  it('pulls up hard from high speed', () => {
    const { run, body } = rig('duke390')
    const speed = run(9, { throttle: 1 }).speed
    const from = body.translation().z
    let t = 0
    while (run(0.1, { throttle: 1, brake: 1 }).speed > 0.5 && t < 8) t += 0.1
    expect(speed).toBeGreaterThan(30)
    expect(t).toBeLessThan(2.6)
    expect(Math.abs(body.translation().z - from)).toBeLessThan((speed * speed) / 24)
  })

  it('space stops the bike without reversing, and the dash shows the gear', () => {
    const { run } = rig('duke390')
    expect(run(6, { throttle: 1 }).gear).toBeGreaterThan(2)
    const stopped = run(6, { stop: true })
    expect(Math.abs(stopped.speed)).toBeLessThan(0.1)
    expect(stopped.gearLabel).toBe('N')
    expect(run(2, { brake: 1 }).gearLabel).toBe('R')
  })
})

describe('gears, ignition and stunts', () => {
  it('will not move with the engine off, and only revs while held on the brakes', () => {
    expect(Math.abs(rig('duke390').run(3, { throttle: 1, engine: false }).speed)).toBeLessThan(0.3)
    const held = rig('duke390').run(3, { throttle: 1, stop: true })
    expect(Math.abs(held.speed)).toBeLessThan(0.3)
    expect(held.rpm).toBeGreaterThan(7000)
  })

  it('runs out of speed in a low gear until the rider changes up', () => {
    const { run } = rig('duke390')
    const first = run(8, { throttle: 1, manual: true }).speed
    for (let i = 0; i < 3; i++) run(DT, { throttle: 1, manual: true, shift: 1 })
    const fourth = run(8, { throttle: 1, manual: true })
    expect(fourth.gearLabel).toBe('4')
    expect(fourth.speed).toBeGreaterThan(first * 1.8)
  })

  it('lifts a wheel for a wheelie, and the back brake puts it down', () => {
    const { run } = rig('duke390')
    run(1.5, { throttle: 1 })
    const up = run(0.7, { throttle: 1, wheelie: true })
    expect(up.stunt).toBeGreaterThan(0.2)
    expect(run(1.5, { throttle: 0.2, rearBrake: true }).stunt).toBe(0)
  })

  it('lifts the back wheel under hard braking', () => {
    const { run } = rig('duke390')
    run(6, { throttle: 1 })
    expect(run(0.7, { brake: 1, stoppie: true }).stunt).toBeLessThan(-0.15)
  })
})

describe('smooth braking and suspension', () => {
  it('brakes build up, ease off before the stop and do not snap into reverse', () => {
    const { run } = rig('xpulse200')
    let last = run(5, { throttle: 1 }).speed
    const slowing: number[] = []
    while (last > 0.3) {
      const { speed } = run(DT / 2, { brake: 1 })
      slowing.push((last - speed) / DT)
      last = speed
    }
    expect(slowing[0]).toBeLessThan(2)
    expect(Math.max(...slowing)).toBeGreaterThan(7)
    expect(slowing.length * DT).toBeLessThan(5)
    for (let i = 1; i < slowing.length - 3; i++) expect(Math.abs(slowing[i] - slowing[i - 1])).toBeLessThan(1)
    expect(Math.abs(run(0.3, { brake: 1 }).speed)).toBeLessThan(0.1)
  })

  it('dives on the brakes, squats under power and settles level', () => {
    const { run } = rig('himalayan450')
    expect(run(1, { throttle: 1 }).pitch).toBeGreaterThan(0.005)
    run(3, { throttle: 1 })
    const braking = { ...run(0.8, { brake: 1 }) }
    expect(braking.pitch).toBeLessThan(-0.03)
    expect(braking.fork).toBeGreaterThan(0.02)
    expect(braking.shock).toBeLessThan(-0.02)
    const parked = run(6, { stop: true })
    expect(Math.abs(parked.pitch)).toBeLessThan(0.005)
    expect(Math.abs(parked.fork)).toBeLessThan(0.01)
  })

  it.each([0.12, -0.12])('keeps its ride height on a hill of slope %s', (grade) => {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    const angle = Math.atan(grade)
    // Riding toward -z, so a positive grade climbs.
    world.createCollider(RAPIER.ColliderDesc.cuboid(50, 1, 3000).setRotation({ x: Math.sin(angle / 2), y: 0, z: 0, w: Math.cos(angle / 2) }).setTranslation(0, -1 / Math.cos(angle), 0))
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, RIDE_HEIGHT, 0))
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.22, 0.25, 0.75).setFriction(0.2), body)
    world.step()
    const sim = new BikeSim(RAPIER, world, body, bikeById('duke390'), () => 'asphalt')
    for (let i = 0; i < 60 * 8; i++) {
      sim.step(DT, { ...idle, throttle: sim.state.speed < 18 ? 1 : 0.2 })
      world.step()
    }
    const p = body.translation()
    expect(sim.state.speed).toBeGreaterThan(12)
    expect(Math.sign(sim.state.pitch)).toBe(Math.sign(grade))
    expect(Math.abs(p.y - -p.z * grade - RIDE_HEIGHT)).toBeLessThan(0.05)
  })
})

describe('test road', () => {
  it('can be ridden all the way round by a simple auto-pilot', () => {
    const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
    world.createCollider(RAPIER.ColliderDesc.trimesh(TERRAIN.vertices, TERRAIN.indices))
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(SPAWN.x, SPAWN.y, SPAWN.z))
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.22, 0.25, 0.75).setFriction(0.2), body)
    world.step()
    const sim = new BikeSim(RAPIER, world, body, bikeById('himalayan450'), surfaceAt)

    let next = ROAD.reduce((best, p, i) => (Math.hypot(p.x, p.z - SPAWN.z) < Math.hypot(ROAD[best].x, ROAD[best].z - SPAWN.z) ? i : best), 0)
    let travelled = 0
    let worst = 0
    for (let i = 0; i < 60 * 240 && travelled < ROAD.length; i++) {
      const pos = body.translation()
      while (Math.hypot(ROAD[next % ROAD.length].x - pos.x, ROAD[next % ROAD.length].z - pos.z) < 8) {
        next++
        travelled++
      }
      const target = ROAD[next % ROAD.length]
      let error = Math.atan2(target.x - pos.x, -(target.z - pos.z)) - sim.state.heading
      error = Math.atan2(Math.sin(error), Math.cos(error))
      const want = Math.abs(error) > 0.25 ? 5 : 10
      sim.step(DT, { ...idle, steer: Math.max(-1, Math.min(1, error * 3)), throttle: sim.state.speed < want ? 0.8 : 0, brake: sim.state.speed > want + 1 ? 0.6 : 0 })
      world.step()
      const after = body.translation()
      worst = Math.max(worst, Math.abs(after.y - TERRAIN.heightAt(after.x, after.z) - RIDE_HEIGHT))
    }
    expect(travelled).toBeGreaterThanOrEqual(ROAD.length)
    expect(worst).toBeLessThan(0.5)
  })
})

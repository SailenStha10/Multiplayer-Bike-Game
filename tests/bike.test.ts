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

describe('a bumpy road', () => {
  it('shakes the bike through its springs without throwing it or stopping it', () => {
    const ride = (level: number) => {
      const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
      world.createCollider(RAPIER.ColliderDesc.cuboid(4000, 1, 4000).setTranslation(0, -1, 0))
      const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(0, RIDE_HEIGHT, 0))
      world.createCollider(RAPIER.ColliderDesc.cuboid(0.22, 0.25, 0.75).setFriction(0.2), body)
      world.step()
      const sim = new BikeSim(RAPIER, world, body, bikeById('himalayan450'), () => 'asphalt', () => null, () => level)
      let low = Infinity, high = -Infinity, falls = 0
      for (let i = 0; i < 12 / DT; i++) {
        sim.step(DT, { ...idle, throttle: sim.state.speed < 9 ? 1 : 0.2 }); world.step()
        const y = body.translation().y
        if (i > 4 / DT) { low = Math.min(low, y); high = Math.max(high, y) }
        if (sim.state.tipped || sim.state.flying) falls++
      }
      return { shake: high - low, falls, speed: sim.state.speed }
    }
    const [smooth, rough, worst] = [0, 2, 3].map(ride)
    expect(smooth.shake).toBeLessThan(0.02)
    expect(rough.shake).toBeGreaterThan(0.025)
    expect(worst.shake).toBeLessThan(0.3)
    for (const r of [rough, worst]) { expect(r.falls).toBe(0); expect(r.speed).toBeGreaterThan(6) }
  })
})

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
    // No faster than feet can walk it
    const back = run(3, { brake: 1 }).speed
    expect(back).toBeGreaterThan(-0.9)
    expect(back).toBeLessThan(-0.4)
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

describe('stunts under gravity', () => {
  it.each(BIKES.map((b) => [b.id]))('%s spins round its front wheel in an elephant turn', (id) => {
    const { run, body, sim } = rig(id)
    const half = bikeById(id).wheelbase / 2
    const wheel = () => { const p = body.translation(), h = sim.state.heading; return [p.x + Math.sin(h) * half, p.z - Math.cos(h) * half] }
    const from = wheel()
    let last = sim.state.heading, turned = 0, away = 0, fastest = 0
    for (let i = 0; i < 240; i++) {
      const s = run(DT / 2, { elephant: true, steer: 1 })
      const d = Math.atan2(Math.sin(s.heading - last), Math.cos(s.heading - last))
      turned += d
      fastest = Math.max(fastest, d / DT)
      last = s.heading
      const at = wheel()
      away = Math.max(away, Math.hypot(at[0] - from[0], at[1] - from[1]))
    }
    // Most of a circle or more in four seconds, never a whirl, with the front wheel planted.
    expect(turned).toBeGreaterThan(Math.PI * 1.5)
    expect(fastest).toBeLessThan(4)
    expect(away).toBeLessThan(0.3)
    expect(sim.state.lean).toBeGreaterThan(0.25)
    // Let go, and it stands up and stays put.
    const after = run(1.5, {})
    expect(Math.abs(after.lean)).toBeLessThan(0.02)
    expect(Math.abs(after.speed)).toBeLessThan(0.1)
    expect(after.pivoting).toBe(false)
  })

  it('turns either way, faster with throttle, and brakes to a stand first', () => {
    const left = rig('duke390')
    left.run(1, { elephant: true, steer: -1 })
    expect(left.sim.state.lean).toBeLessThan(-0.2)
    const rate = (throttle: number) => { const r = rig('duke390'); r.run(2, { elephant: true, steer: 1, throttle }); return -r.body.angvel().y }
    expect(rate(1)).toBeGreaterThan(rate(0) * 1.2)
    const moving = rig('duke390')
    moving.run(3, { throttle: 1 })
    expect(moving.run(0.2, { elephant: true }).pivoting).toBe(false)
    expect(moving.run(3, { elephant: true }).pivoting).toBe(true)
    expect(rig('duke390').run(2, { elephant: true, engine: false }).pivoting).toBe(false)
  })

  it('stays put in a burnout', () => {
    const { run, body } = rig('duke390')
    const s = run(3, { burnout: true, throttle: 1 })
    expect(s.spin).toBeGreaterThan(5)
    expect(Math.hypot(body.translation().x, body.translation().z)).toBeLessThan(0.1)
    expect(Math.abs(s.heading)).toBeLessThan(0.02)
  })

  it.each(BIKES.map((b) => [b.id]))('%s hops and falls back at 9.81 m/s²', (id) => {
    const { run, body, sim } = rig(id)
    run(0.5, { hop: true })
    const ground = body.translation().y, up: number[] = []
    run(DT / 2, {})
    expect(sim.state.flying).toBe(true)
    const speed = body.linvel().y
    for (let i = 0; i < 120 && sim.state.flying; i++) { up.push(body.translation().y - ground); run(DT / 2, {}) }
    const top = Math.max(...up)
    expect(top).toBeGreaterThan(0.25)
    expect(top).toBeLessThan(0.75)
    // Height and time in the air both follow from the speed it left with, read one step after take-off.
    expect(top).toBeCloseTo(up[0] + (speed * speed) / (2 * 9.81), 1)
    expect(Math.abs(up.length * DT - (2 * speed) / 9.81)).toBeLessThan(0.08)
    const squash = Math.max(...Array.from({ length: 20 }, () => run(DT / 2, {}).bounce))
    expect(squash).toBeGreaterThan(0.03)
    const settled = run(2, {})
    expect(Math.abs(settled.bounce)).toBeLessThan(0.003)
    expect(body.translation().y).toBeCloseTo(RIDE_HEIGHT, 1)
  })

  it.each(BIKES.map((b) => [b.id]))('%s holds a wheelie at the balance point, and gravity brings it down', (id) => {
    const { run } = rig(id)
    run(2, { throttle: 1 })
    let highest = 0
    for (let i = 0; i < 180; i++) highest = Math.max(highest, run(DT / 2, { throttle: 1, wheelie: true }).stunt)
    const s = run(DT / 2, { throttle: 1, wheelie: true })
    expect(s.tipped).toBe(false)
    expect(highest).toBeLessThan(0.85)
    expect(s.stunt).toBeGreaterThan(0.45)
    expect(run(1.5, {}).stunt).toBe(0)
  })

  it('holds a stoppie without going over, and the tail can be swung round', () => {
    const { run, sim } = rig('duke390')
    run(4, { throttle: 1 })
    let lowest = 0, swung = 0
    for (let i = 0; i < 300; i++) {
      const before = sim.state.heading, s = run(DT / 2, { brake: 1, stoppie: true, steer: sim.state.stunt < -0.3 ? 1 : 0 })
      lowest = Math.min(lowest, s.stunt)
      if (s.stunt < -0.12) swung += Math.atan2(Math.sin(s.heading - before), Math.cos(s.heading - before))
      expect(s.tipped).toBe(false)
    }
    expect(lowest).toBeLessThan(-0.35)
    expect(swung).toBeGreaterThan(1)
    expect(sim.state.stunt).toBe(0)
  })

  it('a boost is too strong to balance: the bike goes over backwards', () => {
    const { run } = rig('hayabusa')
    run(1.5, { throttle: 1 })
    let fell = false
    for (let i = 0; i < 180; i++) fell ||= run(DT / 2, { throttle: 1, wheelie: true, boost: true }).tipped
    expect(fell).toBe(true)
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

describe('drifting', () => {
  const ways: [string, Partial<RideInput>][] = [['Space', { stop: true }], ['the brake', { brake: 1 }], ['the back brake', { rearBrake: true }]]
  it.each(ways)('a turn with %s slides the tail out, holds the angle and gathers up again', (_, brakes) => {
    for (const id of BIKES.map((b) => b.id)) for (const steer of [-1, 1]) {
      const { run, sim, body } = rig(id)
      let t = 0
      while (run(0.1, { throttle: 1 }).speed < 14 && t < 20) t += 0.1
      const from = sim.state.speed, before = sim.state.heading
      run(0.2, { steer, throttle: 0.3 })
      let most = 0, seconds = 0
      for (let i = 0; i < 1.2 / DT; i++) {
        const s = run(DT / 2, { steer, ...brakes })
        most = Math.max(most, s.drift * steer); if (s.drift * steer > 0.25) seconds += DT
        expect(Math.abs(s.drift)).toBeLessThan(0.8)
        expect(Math.abs(s.lean)).toBeLessThan(0.95)
        expect(s.tipped).toBe(false)
      }
      expect(most, id).toBeGreaterThan(0.35)
      expect(seconds, id).toBeGreaterThan(0.6)
      expect(sim.state.speed).toBeGreaterThan(from * 0.3)
      expect(sim.state.speed).toBeLessThan(from)
      expect(Math.sin(sim.state.heading - before) * steer, id).not.toBe(0)
      const s = run(1, { throttle: 0.5 }), v = body.linvel()
      expect(Math.abs(s.drift)).toBeLessThan(0.05)
      expect(Math.abs(Math.sin(Math.atan2(v.x, -v.z) - s.heading))).toBeLessThan(0.06)
    }
  })
  it('does not start when braking straight, crawling, or only turning', () => {
    const { run } = rig('himalayan450')
    expect(run(4, { throttle: 1 }).drift).toBe(0)
    expect(run(0.5, { steer: 1 }).drift).toBe(0)
    run(0.6, {})
    expect(run(0.5, { stop: true }).drift).toBe(0)
    run(4, { stop: true })
    run(0.8, { throttle: 0.4 })
    expect(run(0.5, { stop: true, steer: 1 }).drift).toBe(0)
  })
  it('goes on longer with the throttle open', () => {
    const left = [0, 1].map((throttle) => { const { run } = rig('himalayan450'); run(5, { throttle: 1 }); return run(1.5, { steer: 1, stop: true, throttle }).speed })
    expect(left[1]).toBeGreaterThan(left[0] + 1.5)
  })
})

import { describe, expect, it } from 'vitest'
import { walkingPose } from '../src/game/rider'
import { RUN, strideLength, WALK, WalkSim, type Footing, type WalkInput } from '../src/physics/walkSim'

const flat: Footing = { below: () => 0, ahead: () => null }
const none: WalkInput = { move: 0, turn: 0, run: false, jump: false }
const DT = 1 / 60
function go(sim: WalkSim, seconds: number, input: Partial<WalkInput>, ground = flat, each = () => {}, dt = DT) {
  for (let t = 0; t < seconds - 1e-6; t += dt) { sim.step(dt, { ...none, ...input }, ground); each() }
}

describe('on foot', () => {
  it('wades slowly and hardly jumps in deep water', () => {
    const wet: Footing = { ...flat, water: () => 0.9 }, sim = new WalkSim()
    go(sim, 3, { move: 1, run: true }, wet)
    expect(sim.speed).toBeGreaterThan(0.5)
    expect(sim.speed).toBeLessThan(WALK * 0.7)
    let top = 0
    go(sim, 0.8, { jump: true }, wet, () => { top = Math.max(top, sim.position.y) })
    expect(top).toBeLessThan(0.15)
  })

  it('takes a moment to reach a walk or a run, and to stop', () => {
    const sim = new WalkSim()
    go(sim, 0.1, { move: 1 })
    expect(sim.speed).toBeGreaterThan(0.2)
    expect(sim.speed).toBeLessThan(WALK * 0.6)
    go(sim, 1, { move: 1 })
    expect(sim.speed).toBeCloseTo(WALK, 1)
    go(sim, 0.3, { move: 1, run: true })
    expect(sim.speed).toBeLessThan(RUN * 0.8)
    go(sim, 1, { move: 1, run: true })
    expect(sim.speed).toBeCloseTo(RUN, 1)
    const from = sim.position.z
    go(sim, 1.5, {})
    expect(sim.speed).toBe(0)
    expect(from - sim.position.z).toBeGreaterThan(0.8)
    expect(from - sim.position.z).toBeLessThan(2.5)
  })

  it.each([1 / 144, 1 / 60, 1 / 20])('jumps as high as a person can and lands again, at %f s a frame', (dt) => {
    const sim = new WalkSim()
    let top = 0, air = 0
    sim.step(dt, { ...none, jump: true }, flat)
    go(sim, 1.5, {}, flat, () => { top = Math.max(top, sim.position.y); if (!sim.grounded) air += dt }, dt)
    expect(top).toBeGreaterThan(0.4)
    expect(top).toBeLessThan(0.5)
    expect(air).toBeGreaterThan(0.5)
    expect(air).toBeLessThan(0.75)
    expect(sim.grounded).toBe(true)
    expect(sim.position.y).toBe(0)
  })

  it('carries its speed through a jump, bends its knees on landing, and cannot jump in mid-air', () => {
    const sim = new WalkSim()
    go(sim, 2, { move: 1, run: true })
    const from = sim.position.z
    sim.step(DT, { ...none, move: 1, run: true, jump: true }, flat)
    let bent = 0, leaps = 0, was = true, landed = false
    go(sim, 0.5, { move: 1, run: true, jump: true }, flat, () => { if (was && !sim.grounded) leaps++; was = sim.grounded })
    expect(leaps).toBe(1)
    go(sim, 0.6, {}, flat, () => { landed ||= sim.grounded; if (landed) bent = Math.max(bent, sim.crouch) })
    expect(from - sim.position.z).toBeGreaterThan(2.5)
    expect(bent).toBeGreaterThan(0.2)
    go(sim, 1.5, {})
    expect(sim.crouch).toBeLessThan(0.02)
  })

  it('stops at a wall, slides along it, and climbs a kerb but not a ledge', () => {
    const wall: Footing = { below: () => 0, ahead: (_x, _y, z, _dx, dz, reach) => (dz < 0 && (z + 3) / -dz <= reach ? { distance: (z + 3) / -dz, nx: 0, nz: 1 } : null) }
    const sim = new WalkSim()
    go(sim, 4, { move: 1, run: true }, wall)
    expect(sim.position.z).toBeGreaterThan(-3)
    expect(sim.position.z).toBeLessThan(-2.5)
    expect(Math.abs(sim.speed)).toBeLessThan(0.3)
    const slant = new WalkSim()
    slant.place(0, 0, 0, 0.8)
    go(slant, 4, { move: 1 }, wall)
    expect(slant.position.z).toBeGreaterThan(-3)
    expect(slant.position.x).toBeGreaterThan(2.5)

    const step = (h: number): Footing => ({ below: (_x, _y, z) => (z < -2 ? h : 0), ahead: () => null })
    const kerb = new WalkSim(), ledge = new WalkSim()
    go(kerb, 3, { move: 1 }, step(0.2))
    go(ledge, 3, { move: 1 }, step(0.8))
    expect(kerb.position.y).toBe(0.2)
    expect(kerb.position.z).toBeLessThan(-3)
    expect(ledge.position.y).toBe(0)
    expect(ledge.position.z).toBeGreaterThan(-2.01)
  })

  it('falls off an edge, and is slower uphill', () => {
    const cliff: Footing = { below: (_x, _y, z) => (z < -2 ? -3 : 0), ahead: () => null }
    const sim = new WalkSim()
    let falling = 0
    go(sim, 3, { move: 1 }, cliff, () => { if (!sim.grounded) falling += DT })
    expect(sim.position.y).toBe(-3)
    expect(falling).toBeCloseTo(Math.sqrt(6 / 9.81), 1)
    const hill: Footing = { below: (_x, _y, z) => -z * 0.3, ahead: () => null }
    const up = new WalkSim(), down = new WalkSim()
    go(up, 3, { move: 1 }, hill)
    down.place(0, 0, 0, Math.PI)
    go(down, 3, { move: 1 }, hill)
    expect(up.speed).toBeLessThan(WALK * 0.8)
    expect(down.speed).toBeGreaterThan(WALK * 0.9)
    expect(down.grounded).toBe(true)
  })

  it.each([1, WALK, RUN])('keeps a planted foot still on the ground at %f m/s', (speed) => {
    // Follow the left foot through its first moments on the ground.
    const per = (Math.PI * 2) / strideLength(speed)
    const place = (metres: number) => walkingPose(metres * per, speed).feet[0].z - metres
    const planted = strideLength(speed) * (speed > 3 ? 0.28 : 0.5)
    for (let m = 0; m < planted; m += planted / 10) expect(Math.abs(place(m) - place(0))).toBeLessThan(0.04)
  })

  it('has a foot down at all times when walking, and leaves the ground when running', () => {
    const lowest = (speed: number) => Array.from({ length: 60 }, (_, i) => Math.min(...walkingPose((i / 60) * Math.PI * 2, speed).feet.map((f) => f.y)))
    expect(Math.max(...lowest(WALK))).toBeLessThan(0.15)
    expect(Math.max(...lowest(RUN))).toBeGreaterThan(0.17)
  })
})

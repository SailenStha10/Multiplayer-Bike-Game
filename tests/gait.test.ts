import { describe, expect, it } from 'vitest'
import { Vector3 } from 'three'
import { strideRate, walkingPose } from '../src/game/rider'
import { TURN_STRIDE, WalkSim } from '../src/physics/walkSim'

describe('walking and running', () => {
  for (const [name, speed] of [['walk', 1.5], ['run', 4.2]] as const) {
    it(`keeps the planted foot still during a ${name}`, () => {
      // The body moves 2 cm toward -z each step; the foot on the ground must move 2 cm the other way.
      const rate = strideRate(speed)
      for (let d = 0.06; d < 0.3; d += 0.02) {
        const a = walkingPose(d * rate, speed).feet[0], b = walkingPose((d + 0.02) * rate, speed).feet[0]
        if (a.y < 0.07 && b.y < 0.07) expect(b.z - a.z).toBeCloseTo(0.02, 3)
      }
    })
    it(`swings the lifted foot forwards in a ${name}`, () => {
      const rate = strideRate(speed), u = 0.8 * ((Math.PI * 2) / rate)
      expect(walkingPose((u + 0.02) * rate, speed).feet[0].z).toBeLessThan(walkingPose(u * rate, speed).feet[0].z)
    })
  }
  for (const [way, spin] of [['right', 1], ['left', -1]] as const) {
    it(`keeps the planted foot still when turning ${way} on the spot, and lifts the other`, () => {
      // The body turns a little; the planted foot must turn as far the other way.
      const step = 0.02, perRadian = (Math.PI * 2) / TURN_STRIDE, up = new Vector3(0, 1, 0)
      let planted = 0, lifted = 0
      for (let a = 0; a < TURN_STRIDE; a += step) {
        const now = walkingPose(a * perRadian, 0, { spin }), next = walkingPose((a + step) * perRadian, 0, { spin })
        for (const i of [0, 1]) {
          if (now.feet[i].y > 0.0601 || next.feet[i].y > 0.0601) { lifted++; continue }
          planted++
          // Turning right, the world goes round to the left as seen from the body.
          expect(now.feet[i].clone().applyAxisAngle(up, step * spin).distanceTo(next.feet[i])).toBeLessThan(0.001)
        }
        expect(now.feet[0].distanceTo(now.feet[1])).toBeGreaterThan(0.13)
      }
      expect(planted).toBeGreaterThan(90)
      expect(lifted).toBeGreaterThan(50)
    })
  }

  it('steps round while turning on the spot, and stands still again after', () => {
    const sim = new WalkSim(), flat = { below: () => 0, ahead: () => null }
    const go = (turn: number, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) sim.step(1 / 60, { move: 0, turn, run: false, jump: false }, flat) }
    go(1, 1)
    expect(sim.spin).toBeCloseTo(1, 2)
    expect(sim.phase).toBeGreaterThan(Math.PI * 2)
    go(0, 1)
    expect(sim.spin).toBeCloseTo(0, 5)
    const rested = sim.phase
    go(0, 1)
    expect(sim.phase).toBeCloseTo(rested, 5)
  })
})

describe('the body on foot', () => {
  const round = Array.from({ length: 48 }, (_, i) => (i / 48) * Math.PI * 2)
  it('moves smoothly all the way round, arms against legs, within the reach of arms and legs', () => {
    for (const speed of [0.9, 1.6, 3, 4.8]) {
      const poses = round.map((p) => walkingPose(p, speed)), far = strideRate(speed) ? 1 : 0
      expect(far).toBe(1)
      poses.forEach((p, i) => {
        const n = poses[(i + 1) % poses.length]
        for (const k of [0, 1]) {
          expect(p.feet[k].distanceTo(n.feet[k]), `foot jumps at ${speed}`).toBeLessThan(speed * 0.045 + 0.09)
          expect(p.hands[k].distanceTo(n.hands[k]), `hand jumps at ${speed}`).toBeLessThan(0.12)
          expect(p.feet[k].y).toBeGreaterThan(0.0599)
          expect(p.hands[k].distanceTo(p.chest)).toBeLessThan(0.76)
        }
      })
      // The hand swings forward with the opposite foot.
      const lead = walkingPose(0, speed)
      expect(lead.feet[0].z).toBeLessThan(lead.feet[1].z)
      expect(lead.hands[1].z).toBeLessThan(lead.hands[0].z)
    }
  })
  it('flings the heel up behind at a run, and hardly lifts it at a walk', () => {
    const top = (speed: number) => Math.max(...round.map((p) => walkingPose(p, speed).feet[0].y))
    expect(top(1.6)).toBeLessThan(0.22)
    expect(top(4.8)).toBeGreaterThan(0.5)
  })
  it('jumps with drawn-up legs at the top and straight ones to land, without a jolt', () => {
    for (const run of [false, true]) {
      const sim = new WalkSim(), flat = { below: () => 0, ahead: () => null }, go = (jump = false) => sim.step(1 / 60, { move: run ? 1 : 0, turn: 0, run, jump }, flat)
      for (let i = 0; i < 90; i++) go()
      const shown = () => walkingPose(sim.phase, sim.speed, sim), legs = (p: ReturnType<typeof walkingPose>) => Math.min(...p.feet.map((f) => p.hip.y - f.y))
      go(true)
      let before = shown(), high = Infinity, land = 0, gathered = 0
      for (let i = 0; i < 80; i++) {
        const was = sim.grounded
        go()
        const p = shown()
        for (const k of [0, 1]) { expect(p.feet[k].distanceTo(before.feet[k]), `foot at ${i}`).toBeLessThan(0.2); expect(p.hands[k].distanceTo(before.hands[k]), `hand at ${i}`).toBeLessThan(0.2) }
        gathered = Math.max(gathered, sim.load)
        if (!sim.grounded && Math.abs(sim.rise) < 0.3) high = Math.min(high, legs(p))
        if (sim.grounded && !was) land = Math.max(...p.feet.map((f) => p.hip.y - f.y))
        before = p
      }
      expect(gathered).toBeGreaterThan(0.5)
      expect(high).toBeLessThan(0.76)
      expect(land).toBeGreaterThan(0.82)
    }
  })
})

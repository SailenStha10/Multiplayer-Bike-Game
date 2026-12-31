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

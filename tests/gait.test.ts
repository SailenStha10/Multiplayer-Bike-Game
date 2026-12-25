import { describe, expect, it } from 'vitest'
import { strideRate, walkingPose } from '../src/game/rider'

describe('walking and running', () => {
  for (const [name, amount] of [['walk', 1], ['run', 2]] as const) {
    it(`keeps the planted foot still during a ${name}`, () => {
      // The body moves 2 cm toward -z each step; the foot on the ground must move 2 cm the other way.
      const rate = strideRate(amount)
      for (let d = 0.06; d < 0.3; d += 0.02) {
        const a = walkingPose(d * rate, amount).feet[1], b = walkingPose((d + 0.02) * rate, amount).feet[1]
        if (a.y < 0.07 && b.y < 0.07) expect(b.z - a.z).toBeCloseTo(0.02, 3)
      }
    })
    it(`swings the lifted foot forwards in a ${name}`, () => {
      const rate = strideRate(amount), u = 0.8 * ((Math.PI * 2) / rate)
      expect(walkingPose((u + 0.02) * rate, amount).feet[1].z).toBeLessThan(walkingPose(u * rate, amount).feet[1].z)
    })
  }
})

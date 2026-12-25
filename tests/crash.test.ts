import { describe, expect, it, vi } from 'vitest'
import { Vector3 } from 'three'
import { crashSeconds, fall, fallBehind, UP } from '../src/game/crash'
import { WAIT, WORN } from '../src/game/moves'
import { CLIMB_OFF, CLIMB_ON, climbOff, climbOn, perchOf, pillionPose } from '../src/game/pillion'
import { ridingPose, walkingPose, type Pose } from '../src/game/rider'

vi.spyOn(performance, 'now').mockReturnValue(1000)
const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
const bikeOf = (seat: number) => ({ crouch: 0.15, hip: v(0, seat + 0.09, 0.2), pegs: [v(-0.19, 0.4, 0.06), v(0.19, 0.4, 0.06)] as [Vector3, Vector3], grips: [v(-0.36, 1.05, -0.4), v(0.36, 1.05, -0.4)] as [Vector3, Vector3] })
const parts = (p: Pose) => [p.hip, p.chest, p.head, ...p.hands, ...p.feet]
const apart = (a: Vector3[], b: Vector3[]) => Math.max(...a.map((x, i) => x.distanceTo(b[i])))
const DT = 1 / 60
/** Where everything is as seen from the bike. */
const placed = (f: { pose: Pose; x: number; z: number; yaw: number }) => parts(f.pose).map((p) => p.clone().applyAxisAngle(v(0, 1, 0), -f.yaw).add(v(f.x, 0, f.z)))
const legs = (p: Pose) => Math.max(...p.feet.map((f) => v(p.hip.x, p.hip.y, p.hip.z).distanceTo(v(f.x, f.y + 0.085, f.z))))

for (const side of [-1, 1]) describe(`thrown to the ${side < 0 ? 'left' : 'right'}`, () => {
  for (const seat of [0.73, 0.92]) {
    const bike = bikeOf(seat), seated = ridingPose(bike as unknown as Parameters<typeof ridingPose>[0], 0, 1), end = crashSeconds(side)
    it(`leaves the saddle and comes back to it without a jump (saddle ${seat} m)`, () => {
      expect(apart(placed(fall(0, side, bike, seated)), parts(seated))).toBeLessThan(0.01)
      expect(apart(placed(fall(end, side, bike, seated)), parts(seated))).toBeLessThan(0.01)
      let before = placed(fall(0, side, bike, seated)), lean = 0
      for (let t = DT; t <= end; t += DT) {
        const f = fall(t, side, bike, seated), now = placed(f)
        expect(apart(now, before), `jump at ${t.toFixed(2)}`).toBeLessThan(t < 1 ? 0.4 : 0.14)
        expect(Math.abs(f.lean - lean)).toBeLessThan(0.08)
        expect(Math.min(...now.map((p) => p.y)), `underground at ${t.toFixed(2)}`).toBeGreaterThan(0.03)
        expect(legs(f.pose), `leg at ${t.toFixed(2)}`).toBeLessThan(0.93)
        before = now
        lean = f.lean
      }
    })
  }
  it('stays clear of the bike on the way back', () => {
    const bike = bikeOf(0.8), seated = ridingPose(bike as unknown as Parameters<typeof ridingPose>[0], 0, 1)
    for (let t = UP; t < crashSeconds(side) - 4; t += DT) for (const f of [fall(t, side, bike, seated), fallBehind(t, side, pillionPose(perchOf('himalayan450')))]) {
      expect(Math.abs(f.x) < 0.6 && Math.abs(f.z) < 1.1, `through it at ${t.toFixed(2)}`).toBe(false)
    }
  })
  it('keeps rider and passenger apart', () => {
    const bike = bikeOf(0.8), seated = ridingPose(bike as unknown as Parameters<typeof ridingPose>[0], 0, 1), perch = perchOf('himalayan450')
    for (let t = 1; t < crashSeconds(side); t += DT) {
      const a = placed(fall(t, side, bike, seated))[0], b = placed(fallBehind(t, side, pillionPose(perch)))[0]
      expect(Math.hypot(a.x - b.x, a.z - b.z), `at ${t.toFixed(2)}`).toBeGreaterThan(0.5)
    }
  })
  it('leaves the passenger waiting where they climb on from', () => {
    const seated = pillionPose(perchOf('himalayan450'))
    const f = fallBehind(crashSeconds(side), side, seated)
    expect([f.x, f.z]).toEqual([WAIT.x, WAIT.z])
    let before = placed(fallBehind(0, side, seated))
    for (let t = DT; t <= crashSeconds(side); t += DT) {
      const now = placed(fallBehind(t, side, seated))
      expect(apart(now, before), `jump at ${t.toFixed(2)}`).toBeLessThan(t < 1.2 ? 0.4 : 0.14)
      before = now
    }
    expect(apart(before, parts(climbOn(0, perchOf('himalayan450'), seated, true).pose))).toBeLessThan(0.08)
  })
})

describe('climbing on behind', () => {
  for (const [id, box] of [['meteor350', false], ['crf300', false], ['duke390', true]] as const) {
    const perch = { ...perchOf(id), box }, seated = pillionPose(perch)
    it(`goes smoothly from the ground to the rear seat (${id}${box ? ', top box' : ''})`, () => {
      const stand = parts(walkingPose(0, 0)).map((p) => p.add(v(WAIT.x, 0, WAIT.z)))
      expect(apart(parts(climbOn(0, perch, seated).pose), stand)).toBeLessThan(0.06)
      expect(apart(parts(climbOn(CLIMB_ON, perch, seated).pose), parts(seated))).toBeLessThan(0.02)
      expect(apart(parts(climbOn(CLIMB_ON - WORN, perch, seated, true).pose), parts(seated))).toBeLessThan(0.02)
      expect(climbOff(CLIMB_OFF, perch, seated).helmet).toBe(false)
      let before = climbOn(0, perch, seated).pose
      for (let t = DT; t < CLIMB_ON; t += DT) {
        const { pose } = climbOn(t, perch, seated)
        expect(apart(parts(pose), parts(before)), `jump at ${t.toFixed(2)}`).toBeLessThan(0.12)
        expect(legs(pose), `leg at ${t.toFixed(2)}`).toBeLessThan(0.93)
        // Never both feet in the air: one is on the ground or the footpeg.
        expect(Math.min(...pose.feet.map((f, i) => Math.hypot(f.x - before.feet[i].x, f.z - before.feet[i].z))), `floats at ${t.toFixed(2)}`).toBeLessThan(0.004)
        const over = pose.feet[1]
        if (Math.abs(over.x) < 0.15 && over.z > 0.5) expect(over.y).toBeGreaterThan(perch.hip.y + 0.05)
        before = pose
      }
    })
  }
})

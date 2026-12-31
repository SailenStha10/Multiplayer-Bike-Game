import { describe, expect, it, vi } from 'vitest'
import { Vector3 } from 'three'
import { approach, BEFORE_SEAT, BESIDE, GET_OFF, GET_ON, HOP_OFF, HOP_ON, hopOff, hopOn, getOff, getOn, PARKED, sitDown, sitTime, Stroll, wayToBike, wayToSeat } from '../src/game/moves'
import { ridingPose, sittingPose, walkingPose, type Pose } from '../src/game/rider'
import { WalkSim } from '../src/physics/walkSim'
import { SEATS } from '../src/world/structures'

// Time stands still, so that idle movement does not get in the way of comparing poses.
vi.spyOn(performance, 'now').mockReturnValue(1000)
const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
/** From the lowest saddle to the tallest. */
const bikes = ([[0.73], [0.8], [0.92], [0.8, true]] as [number, boolean?][]).map(([seat, box]) => ({ box,
  crouch: 0.15, hip: v(0, seat + 0.09, 0.22), pegs: [v(-0.19, 0.4, 0.06), v(0.19, 0.4, 0.06)] as [Vector3, Vector3], grips: [v(-0.36, 1.05, -0.4), v(0.36, 1.05, -0.4)] as [Vector3, Vector3],
}))
type Model = Parameters<typeof ridingPose>[0]
const times = (length: number) => Array.from({ length: 241 }, (_, i) => (i / 240) * length)
const parts = (p: Pose) => [p.hip, p.chest, p.head, ...p.hands, ...p.feet]
const apart = (a: Pose, b: Pose) => Math.max(...parts(a).map((x, i) => x.distanceTo(parts(b)[i])))
const reach = (p: Pose) => Math.max(...p.feet.map((f, i) => v(p.hip.x + (i ? 0.092 : -0.092), p.hip.y, p.hip.z).distanceTo(v(f.x, f.y + 0.085, f.z))))

describe('getting on and off', () => {
  for (const bike of bikes) {
    const seated = ridingPose(bike as unknown as Model, 0, 1)
    const at = (t: number) => getOn(t, bike, seated)
    it(`starts standing beside the bike and ends ready to ride (saddle ${(bike.hip.y - 0.09).toFixed(2)} m${bike.box ? ', top box' : ''})`, () => {
      const stand = walkingPose(0, 0)
      for (const p of parts(stand)) p.add(v(BESIDE.x, 0, BESIDE.z))
      expect(apart(at(0).pose, stand)).toBeLessThan(0.06)
      expect(apart(at(GET_ON).pose, seated)).toBeLessThan(0.01)
      expect(at(0)).toMatchObject({ stand: 1, helmet: false })
      expect(at(0).lean).toBeCloseTo(-PARKED)
      expect(at(GET_ON)).toMatchObject({ stand: 0, helmet: true })
      expect(at(GET_ON).lean).toBeCloseTo(0)
      expect(apart(getOff(0, bike, seated).pose, seated)).toBeLessThan(0.01)
      expect(getOff(GET_OFF, bike, seated).helmet).toBe(false)
    })
    it('keeps one foot planted, stays above ground and never stretches a leg', () => {
      let before = at(0).pose
      for (const t of times(GET_ON).slice(1)) {
        const p = at(t).pose
        const slid = p.feet.map((f, i) => Math.hypot(f.x - before.feet[i].x, f.z - before.feet[i].z))
        expect(Math.min(...slid), `both feet move at ${t}`).toBeLessThan(0.003)
        p.feet.forEach((f, i) => {
          expect(f.y).toBeGreaterThan(0.049)
          if (f.y < 0.061 && Math.abs(f.y - before.feet[i].y) < 1e-4) expect(slid[i], `foot ${i} slides at ${t}`).toBeLessThan(0.004)
        })
        expect(reach(p), `leg at ${t}`).toBeLessThan(0.862)
        // No jumps from one moment to the next either.
        expect(apart(p, before), `jump at ${t}`).toBeLessThan(0.11)
        before = p
      }
    })
    it('lifts the leg clear over the saddle', () => {
      for (const t of times(GET_ON)) {
        const f = at(t).pose.feet[1]
        if (Math.abs(f.x) < 0.15 && f.z > -0.2) expect(f.y).toBeGreaterThan(bike.hip.y + 0.06)
        if (bike.box && Math.abs(f.x) < 0.3) expect(f.z).toBeLessThan(0.52)
      }
    })
  }
})

describe('getting on and off in a hurry', () => {
  for (const side of [-1, 1] as const) for (const bike of bikes) {
    const seated = ridingPose(bike as unknown as Model, 0, 1), rest = v(0, bike.hip.y + 0.12, -0.17)
    const at = (t: number) => hopOn(t, side, bike, seated, rest)
    it(`from the ${side < 0 ? 'left' : 'right'}, saddle ${(bike.hip.y - 0.09).toFixed(2)} m${bike.box ? ', top box' : ''}: beside the bike to ready to ride in under two seconds`, () => {
      expect(HOP_ON).toBeLessThan(2)
      const stand = walkingPose(0, 0)
      for (const p of parts(stand)) p.add(v(BESIDE.x * -side, 0, BESIDE.z))
      expect(apart(at(0).pose, stand)).toBeLessThan(0.1)
      expect(at(0)).toMatchObject({ helmet: false, carry: 0, stand: 1 })
      expect(at(0).lean).toBeCloseTo(-PARKED)
      expect(apart(at(HOP_ON).pose, seated)).toBeLessThan(0.01)
      expect(at(HOP_ON)).toMatchObject({ helmet: true, stand: 0 })
      expect(at(HOP_ON).lean).toBeCloseTo(0)
      expect(apart(hopOff(0, side, bike, seated, rest).pose, seated)).toBeLessThan(0.01)
      expect(hopOff(HOP_OFF, side, bike, seated, rest)).toMatchObject({ helmet: false, carry: 0 })
    })
    it(`from the ${side < 0 ? 'left' : 'right'}, ${(bike.hip.y - 0.09).toFixed(2)} m${bike.box ? ', top box' : ''}: no foot slides, no leg stretches, nothing jumps`, () => {
      let before = at(0).pose, lean = at(0).lean
      for (const t of times(HOP_ON).slice(1)) {
        const move = at(t), p = move.pose
        const slid = p.feet.map((f, i) => Math.hypot(f.x - before.feet[i].x, f.z - before.feet[i].z))
        p.feet.forEach((f, i) => {
          expect(f.y).toBeGreaterThan(0.049)
          if (f.y < 0.061 && Math.abs(f.y - before.feet[i].y) < 1e-4) expect(slid[i], `foot ${i} slides at ${t}`).toBeLessThan(0.006)
        })
        expect(reach(p), `leg at ${t}`).toBeLessThan(0.87)
        expect(apart(p, before), `jump at ${t}`).toBeLessThan(0.16)
        expect(Math.abs(move.lean - lean)).toBeLessThan(0.02)
        const over = p.feet[side < 0 ? 1 : 0]
        if (Math.abs(over.x) < 0.15 && over.z > -0.2) expect(over.y).toBeGreaterThan(bike.hip.y + 0.04)
        before = p
        lean = move.lean
      }
    })
  }
})

describe('sitting down', () => {
  for (const swivel of [0, Math.PI / 2, -Math.PI / 2]) {
    it(`goes smoothly from standing to seated, turning ${swivel.toFixed(1)}`, () => {
      const end = sitTime(swivel)
      const stand = walkingPose(0, 0)
      for (const p of parts(stand)) p.z -= BEFORE_SEAT
      expect(apart(sitDown(0, swivel).pose, stand)).toBeLessThan(0.06)
      expect(sitDown(0, swivel).yaw).toBeCloseTo(swivel)
      expect(apart(sitDown(end, swivel).pose, sittingPose(0, swivel !== 0))).toBeLessThan(0.02)
      expect(sitDown(end, swivel).yaw).toBeCloseTo(0)
      let before = sitDown(0, swivel).pose
      for (const t of times(end)) {
        const { pose } = sitDown(t, swivel)
        expect(reach(pose)).toBeLessThan(0.862)
        expect(apart(pose, before), `jump at ${t}`).toBeLessThan(0.05)
        before = pose
      }
    })
  }
})

describe('walking there by themselves', () => {
  const walk = (x: number, z: number, points: { x: number; z: number }[], heading: number, seen?: (p: Vector3) => void, run = false) => {
    const me = new WalkSim()
    me.place(x, 0, z, 1)
    const stroll = new Stroll(points, heading, run)
    let t = 0
    while (!stroll.step(1 / 60, me, () => 0)) { seen?.(me.position); t += 1 / 60 }
    return { me, t }
  }
  it('reaches the left side of the bike from anywhere without crossing it', () => {
    for (let a = 0; a < 6.28; a += 0.3) {
      const x = Math.sin(a) * 1.9, z = Math.cos(a) * 1.9
      const { me, t } = walk(x, z, wayToBike(x, z), 0, (p) => expect(Math.abs(p.x) < 0.4 && Math.abs(p.z) < 1, `through the bike from ${a}`).toBe(false))
      expect(Math.hypot(me.position.x - BESIDE.x, me.position.z - BESIDE.z)).toBeLessThan(0.05)
      expect(me.heading).toBe(0)
      expect(t).toBeLessThan(7.5)
    }
  })
  it('runs up to the nearer side from any direction, round the bike and never through it', () => {
    for (const far of [1.9, 5, 14]) for (let a = 0; a < 6.28; a += 0.2) {
      const x = Math.sin(a) * far, z = Math.cos(a) * far
      const { side, way } = approach(x, z)
      const { me, t } = walk(x, z, way, 0, (p) => expect(Math.abs(p.x) < 0.38 && Math.abs(p.z) < 0.95, `through the bike from ${a}, ${far} m`).toBe(false), true)
      expect(Math.hypot(me.position.x - BESIDE.x * -side, me.position.z - BESIDE.z), `${a}, ${far} m`).toBeLessThan(0.3)
      if (Math.abs(x) > 0.3) expect(side).toBe(Math.sign(x))
      expect(t, `${a}, ${far} m`).toBeLessThan(1.4 + far / 4)
    }
  })
  it('goes round the counter of a stall, not over it', () => {
    for (const [x, z] of [[0, 1.8], [-1, 1.7], [1.7, 0.6], [-1.6, 0]]) {
      const { way } = wayToSeat('stall', SEATS.stall[3], x, z)
      walk(x, z, way, 0, (p) => expect(Math.abs(p.x) < 1.3 && p.z > 0 && p.z < 1.27, `over the counter from ${x}, ${z}`).toBe(false))
    }
  })
  it('ends in front of every stool, back to it', () => {
    for (const kind of ['restaurant', 'stall'] as const) for (const seat of SEATS[kind]) {
      const { way, swivel } = wayToSeat(kind, seat, 0.6, 1)
      const heading = seat[2] * Math.PI + swivel
      const { me, t } = walk(0.6, 1, way, heading)
      expect(me.position.x - Math.sin(heading) * BEFORE_SEAT).toBeCloseTo(seat[0], 1)
      expect(me.position.z + Math.cos(heading) * BEFORE_SEAT).toBeCloseTo(seat[1], 1)
      expect(t).toBeLessThan(11.9)
    }
  })
})

describe('going backwards by foot', () => {
  it('walks the bike back: a planted boot stays on its spot of ground, the other comes forward over it', () => {
    for (const bike of bikes.slice(0, 3)) {
      // The ground moves forward under a bike going back; the pose is in the bike's own space.
      const at = (back: number) => ridingPose(bike as unknown as Model, 0, 1, { paddle: 1, back } as never)
      let down = 0
      for (let k = 1; k < 300; k++) {
        const a = at((k - 1) * 0.01), b = at(k * 0.01)
        for (const i of [0, 1]) if (a.feet[i].y < 0.0505 && b.feet[i].y < 0.0505) { down++; expect(Math.abs(b.feet[i].z - a.feet[i].z + 0.01), `foot ${i} at ${k}`).toBeLessThan(0.002) }
        // On a tall bike the heel comes up and the toe stays down, which a foot can do up to about 7 cm.
        expect(Math.min(...b.feet.map((f) => f.y))).toBeLessThan(0.05 + 0.07)
        expect(Math.max(...b.feet.map((f) => f.y))).toBeLessThan(0.21)
        // On a tall bike the leg is almost straight, as it is for a real rider.
        expect(reach(b)).toBeLessThan(1.02)
      }
      if (bike.hip.y < 0.95) expect(down).toBeGreaterThan(200)
    }
  })
})

describe('drifting', () => {
  it('holds the inside boot on the road, whichever way the bend goes, with the other on its peg', () => {
    for (const bike of bikes.slice(0, 3)) for (const side of [-1, 1]) for (const lean of [0.3, 0.55, 0.7]) {
      const p = ridingPose(bike as unknown as Model, 0, 0, { speed: 10, lean: lean * side, slide: side }), i = side > 0 ? 1 : 0, foot = p.feet[i]
      expect(Math.sign(foot.x)).toBe(side)
      // Height over the road, which the lean has brought nearer on this side
      const height = foot.y * Math.cos(lean) - Math.abs(foot.x) * Math.sin(lean)
      expect(height).toBeGreaterThan(0.02)
      expect(height).toBeLessThan(0.09)
      expect(foot.z).toBeLessThan(bike.hip.z - 0.2)
      expect(p.feet[1 - i].distanceTo(bike.pegs[1 - i])).toBeLessThan(0.01)
      expect(reach(p)).toBeLessThan(0.9)
    }
  })
})

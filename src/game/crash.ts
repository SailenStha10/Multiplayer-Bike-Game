// Coming off after a hard knock: thrown, tumbling, lying winded, then up through hands and knees, back
// to the bike, lifting it and climbing on again. Whoever sat behind goes through the same and waits
// for the bike. Everyone plays it from the same clock.
import { Euler, Quaternion, Vector3 } from 'three'
import { BESIDE, curve, getOn, onFoot, PARKED, path, REMOUNT, smooth, WAIT, type Key, type Saddle } from './moves'
import { walkingPose, type Pose } from './rider'

/** Speed lost against something solid, m/s, that throws the rider. */
export const CRASH_IMPACT = 9.5
/** How far over a fallen bike lies, on its left, radians */
export const LYING = 1.15
/** On their feet again; turned round; bike lifted; facing forward beside it */
export const UP = 4.45
const TURN = 0.65, LIFT = 2.35, FACE = 0.55
/** Where they stand to lift the bike */
const LIFT_FROM = { x: -1.42, z: 0.08 }

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
const UP_Y = v(0, 1, 0), RIGHT_X = v(1, 0, 0)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * From the saddle to standing again (t = 0 to UP). The figure's own directions: it dives forward (-z),
 * rolls on to its back, later rolls over and gets up facing the same way.
 */
export function tumble(t: number, from: Pose): Pose {
  const stand = walkingPose(0, 0)
  const hip = path([
    [0, 0, 0.95, 0.1], [0.2, 0, 1.08, 0.05], [0.5, 0, 0.32, 0.05], [0.6, 0, 0.2, 0.05], [0.72, 0, 0.26, 0.05], [0.95, 0, 0.15, 0.05],
    [1.75, 0, 0.15, 0.05], [2.02, 0, 0.21, 0.06], [2.3, 0, 0.15, 0.08], [2.75, 0, 0.53, 0.42], [2.98, 0, 0.53, 0.4],
    [3.3, 0, 0.55, 0.34], [3.55, 0, 0.62, 0.22], [3.9, 0, 0.84, 0.05], [4.2, 0, 0.96, 0], [UP, stand.hip.x, stand.hip.y, 0],
  ], t)
  const pitch = curve([[0, 0], [0.3, 1.05], [0.55, 1.57], [2.3, 1.57], [2.75, 1.38], [2.98, 1.3], [3.3, 0.42], [3.6, 0.8], [3.9, 0.75], [4.25, 0.15], [UP, 0]], t)
  const spin = curve([[0.1, 0], [0.5, 1.5], [0.92, Math.PI], [1.72, Math.PI], [2.28, 0]], t)
  const trunk = new Quaternion().setFromAxisAngle(RIGHT_X, -pitch).multiply(new Quaternion().setFromAxisAngle(UP_Y, spin))
  // Tucks in on landing, lifts the head to look down at themselves, arches while pushing up.
  const curl = curve([[0.2, 0.1], [0.55, 0.4], [0.95, 0.06], [1.15, 0.08], [1.4, 0.2], [1.7, 0.06], [2.3, -0.08], [2.75, 0.12], [3.3, 0.1], [UP, 0]], t)
  const body = (x: number, y: number, z: number) => v(x, y, z).applyQuaternion(trunk)
  const breath = Math.sin(t * 5) * 0.007 * smooth((t - 0.9) / 0.3) * (1 - smooth((t - 4) / 0.4))
  const chest = hip.clone().add(body(0, Math.cos(curl) * 0.485, -Math.sin(curl) * 0.485 - breath))
  const nod = curve([[0.2, 0], [0.5, 0.5], [0.95, 0.05], [1.4, 0.45], [1.7, 0.1], [2.3, -0.35], [2.75, -0.5], [3.3, -0.1], [3.7, 0.25], [UP, 0]], t)
  const head = chest.clone().add(body(0, Math.cos(curl + nod * 0.5) * 0.232, -Math.sin(curl + nod * 0.5) * 0.232))

  // Limbs go with the body until they are planted on the ground.
  const loose = (keys: Key[]) => { const p = path(keys, t).applyQuaternion(trunk).add(hip); p.y = Math.max(p.y, 0.055); return p }
  const handOn = smooth((t - 1.98) / 0.3), footOn = smooth((t - 2.02) / 0.28)
  const hands: [Vector3, Vector3] = [
    loose([[0, -0.4, 0.35, -0.4], [0.3, -0.5, 0.85, -0.3], [0.55, -0.35, 0.75, -0.25], [0.95, -0.52, 0.22, 0.09], [1.72, -0.52, 0.22, 0.09], [2.05, -0.3, 0.38, -0.25], [2.3, -0.27, 0.34, -0.1]]),
    loose([[0, 0.4, 0.35, -0.4], [0.3, 0.55, 0.75, -0.35], [0.55, 0.3, 0.65, -0.3], [0.95, 0.48, 0.12, 0.09], [1.1, 0.48, 0.12, 0.09], [1.38, 0.13, 0.62, -0.17], [1.62, 0.13, 0.62, -0.17], [1.95, 0.3, 0.38, -0.25], [2.3, 0.27, 0.34, -0.1]]),
  ]
  hands[0].lerp(path([[2.95, -0.27, 0.05, -0.26], [3.35, -0.13, 0.55, 0.06], [3.7, -0.15, 0.56, 0], [4.05, -0.17, 0.6, -0.05], [UP, stand.hands[0].x, stand.hands[0].y, stand.hands[0].z]], t), handOn)
  hands[1].lerp(path([[2.92, 0.27, 0.05, -0.26], [3.28, 0.15, 0.55, -0.06], [3.7, 0.16, 0.56, -0.06], [4.05, 0.17, 0.6, -0.05], [UP, stand.hands[1].x, stand.hands[1].y, stand.hands[1].z]], t), handOn)
  const feet: [Vector3, Vector3] = [
    loose([[0, -0.3, -0.45, -0.1], [0.3, -0.16, -0.6, 0.35], [0.6, -0.2, -0.55, -0.1], [0.95, -0.17, -0.8, 0.06], [1.72, -0.17, -0.8, 0.06], [2.3, -0.13, -0.8, -0.07]]),
    // One knee comes up while they lie there, and leads the roll.
    loose([[0, 0.3, -0.45, -0.1], [0.3, 0.16, -0.75, 0.1], [0.6, 0.2, -0.5, -0.2], [0.95, 0.17, -0.78, 0.06], [1.15, 0.17, -0.78, 0.06], [1.5, 0.15, -0.5, 0.08], [1.75, 0.15, -0.5, 0.05], [2.3, 0.13, -0.8, -0.07]]),
  ]
  feet[0].lerp(path([[2.3, -0.13, 0.08, 0.86], [2.7, -0.13, 0.08, 0.82], [3.42, -0.13, 0.08, 0.82], [3.66, -0.12, 0.17, 0.42], [3.92, stand.feet[0].x, 0.06, stand.feet[0].z]], t), footOn)
  feet[1].lerp(path([[2.3, 0.13, 0.08, 0.86], [2.7, 0.13, 0.08, 0.82], [2.94, 0.13, 0.08, 0.82], [3.1, 0.17, 0.2, 0.42], [3.28, stand.feet[1].x, 0.06, stand.feet[1].z]], t), footOn)
  const bent = smooth((t - 1.15) / 0.35) * (1 - smooth((t - 1.75) / 0.3))
  const sole = (i: 0 | 1) => {
    const own = trunk.clone().multiply(new Quaternion().setFromAxisAngle(RIGHT_X, -(i ? bent * 1.45 : 0) - 0.25))
    const tip = curve(i ? [[2.94, 1.25], [3.12, 0.6], [3.27, 0]] : [[3.42, 1.25], [3.66, 0.7], [3.9, 0]], t)
    return own.slerp(new Quaternion().setFromAxisAngle(RIGHT_X, -tip), footOn)
  }
  const kneeling = (i: 0 | 1) => 1 - smooth((t - (i ? 2.95 : 3.42)) / 0.25)
  const legs = ([0, 1] as const).map((i) => body(i ? 0.15 : -0.15, 0, -1).lerp(v(i ? 0.08 : -0.08, mix(0.1, -0.75, kneeling(i)), -1), footOn)) as [Vector3, Vector3]
  const arms = ([0, 1] as const).map((i) => body(i ? 1 : -1, -0.2, 0.5).lerp(v(i ? 0.6 : -0.6, 0.1, 1), handOn)) as [Vector3, Vector3]

  // Leaves the saddle without a jump.
  const off = smooth(t / 0.28)
  if (off < 1) {
    const start = [from.hip, from.chest, from.head, ...from.hands, ...from.feet]
    ;[hip, chest, head, ...hands, ...feet].forEach((p, i) => p.lerpVectors(start[i], p.clone(), off))
  }
  return {
    hip, chest, head, hands, feet, legs, arms, trunk, ankles: [sole(0), sole(1)], loose: true,
    elbows: v(0.5, 0, 1), knees: v(0.1, 0, -1),
    turn: curve([[0.9, 0], [1.25, 0.35], [1.6, -0.3], [1.9, 0], [3.95, 0], [4.25, 0.5], [UP, stand.turn ?? 0]], t), recline: -nod,
    grip: [(1 - off) * 0.9, (1 - off) * 0.9],
  }
}

interface Point { x: number; z: number }
/** A walk along `points`: where, which way and how fast, `t` seconds after setting off. */
function walk(points: Point[]) {
  const lengths = points.slice(1).map((p, i) => Math.hypot(p.x - points[i].x, p.z - points[i].z))
  const total = lengths.reduce((a, b) => a + b, 0)
  const ACCEL = 2.4, top = Math.min(1.35, Math.sqrt(total * ACCEL)), ramp = top / ACCEL
  const seconds = total / top + ramp
  const spot = (d: number): Point => {
    let i = 0
    d = Math.max(0, Math.min(total, d))
    while (i < lengths.length - 1 && d > lengths[i]) d -= lengths[i++]
    const k = lengths[i] ? d / lengths[i] : 1
    return { x: mix(points[i].x, points[i + 1].x, k), z: mix(points[i].z, points[i + 1].z, k) }
  }
  const speed = (t: number) => Math.max(0, Math.min(top, t * ACCEL, (seconds - t) * ACCEL))
  return {
    seconds,
    at(t: number) {
      t = Math.max(0, Math.min(seconds, t))
      const gone = t < ramp ? (ACCEL * t * t) / 2 : t > seconds - ramp ? total - (ACCEL * (seconds - t) ** 2) / 2 : top * (t - ramp / 2)
      // Corners are rounded off, less so near either end.
      const round = Math.min(0.4, gone, total - gone)
      const a = spot(gone - round), b = spot(gone), c = spot(gone + round)
      const far = spot(gone + 0.3), near = spot(gone - 0.3)
      let phase = 0
      for (let s = 0; s < t; s += 0.02) { const pace = speed(s + 0.01); phase += (pace / (0.7 + 0.5 * pace)) * Math.min(0.02, t - s) * Math.PI * 2 }
      return { x: (a.x + b.x + c.x) / 3, z: (a.z + b.z + c.z) / 3, heading: Math.atan2(far.x - near.x, near.z - far.z), speed: speed(t), phase }
    },
  }
}

/** Shortest turn from one heading to another. */
const between = (from: number, to: number, k: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k

/** How they land: out to the side, face away from the bike. */
const landing = (side: number, behind: boolean) => ({ x: side < 0 ? -2.25 : 1.75, z: behind ? 1.75 : 0.35, yaw: side * 1.75 })
/** Back to the left side, round behind the bike if they were thrown to the right. */
const wayBack = (side: number, behind: boolean) => {
  const start = landing(side, behind), end = behind ? WAIT : LIFT_FROM
  if (side < 0) return walk([start, end])
  return walk(behind ? [start, { x: 1, z: 2 }, { x: -1, z: 1.95 }, end] : [start, { x: 1.2, z: 1.4 }, { x: -1.2, z: 1.45 }, end])
}
const WAYS = { rider: { left: wayBack(-1, false), right: wayBack(1, false) }, behind: { left: wayBack(-1, true), right: wayBack(1, true) } }
const lifting = (side: number) => UP + TURN + WAYS.rider[side < 0 ? 'left' : 'right'].seconds
/** Seconds until the rider is back in the saddle. */
export const crashSeconds = (side: number) => lifting(side) + LIFT + FACE + REMOUNT

export interface Fall {
  pose: Pose
  /** Their place beside the bike, in the bike's own directions (+x its right, +z behind). */
  x: number
  z: number
  /** Which way they face, relative to the bike */
  yaw: number
}
export interface RiderFall extends Fall { /** Added to the bike's lean; negative is left */ lean: number; stand: number; /** As in getOn */ load: number }

/** From being thrown to having turned and walked back; null once there. */
function return_(t: number, side: number, from: Pose, behind: boolean, leave: number): Fall | null {
  const at = landing(side, behind)
  if (t < UP) {
    const out = curve([[0, 0], [0.5, 0.74], [1.1, 1]], t)
    return { pose: tumble(t, from), x: at.x * out, z: at.z * out, yaw: at.yaw * smooth(t / 0.4) }
  }
  const way = WAYS[behind ? 'behind' : 'rider'][side < 0 ? 'left' : 'right']
  const first = way.at(0.05).heading
  if (t < leave) {
    // Little steps on the spot, once it is time to go.
    const k = smooth((t - leave + TURN) / TURN)
    const busy = Math.sin(Math.PI * k)
    const pose = walkingPose(k * Math.PI * 3, busy * 0.35)
    return { pose, x: at.x, z: at.z, yaw: between(at.yaw, first, k) }
  }
  const s = t - leave
  if (s >= way.seconds) return null
  const w = way.at(s)
  const pose = walkingPose(w.phase, w.speed)
  // Sore: dips on one leg, a hand held to the ribs.
  const sore = Math.min(1, w.speed), dip = Math.max(0, Math.sin(w.phase)) * 0.022 * sore
  for (const p of [pose.hip, pose.chest, pose.head]) p.y -= dip
  pose.chest.z -= 0.05 * sore
  pose.head.z -= 0.07 * sore
  pose.hands[0].lerp(v(-0.03, pose.chest.y - 0.24, pose.chest.z - 0.15), smooth(s / 0.4) * smooth((way.seconds - s) / 0.4) * 0.95)
  pose.loose = true
  return { pose, x: w.x, z: w.z, yaw: w.heading }
}

/** `side` is +1 if the rider is thrown to the right. `riding` is the pose on the saddle. */
export function fall(t: number, side: number, bike: Saddle, riding: Pose, pitch = 0): RiderFall {
  const start = lifting(side)
  const s = t - start
  const lean = curve([[0, 0], [0.5, -LYING], [0.62, -LYING + 0.09], [0.76, -LYING], [start + 0.72, -LYING], [start + 1.05, -0.85], [start + 1.6, -0.12], [start + 1.85, -PARKED]], t)
  const stand = t < 1 ? 0 : smooth((s - 1.3) / 0.25)
  if (s < 0) return { ...return_(t, side, riding, false, UP + TURN)!, lean, stand, load: t < 0.1 ? 1 : 0 }
  const stood = walkingPose(0, 0)
  if (s < LIFT) {
    // Squat, take the bar and the seat, straighten the legs and walk it upright.
    const arrive = WAYS.rider[side < 0 ? 'left' : 'right'].at(99).heading
    const yaw = between(arrive, Math.PI / 2, smooth(s / 0.4))
    const turned = new Euler(pitch, 0, -lean, 'YXZ')
    const hold = (p: Vector3) => { p.applyEuler(turned); p.x -= LIFT_FROM.x; p.z -= LIFT_FROM.z; return p.applyAxisAngle(UP_Y, yaw) }
    const near = -0.42
    const hip = path([[0, stood.hip.x, stood.hip.y, 0], [0.5, 0, 0.5, 0.06], [0.72, 0, 0.5, 0.04], [1.05, 0, 0.7, -0.08], [1.45, 0, 0.93, -0.27], [1.85, 0, 0.965, near], [LIFT, stood.hip.x, stood.hip.y, near]], s)
    const bend = curve([[0, 0], [0.5, 0.95], [0.72, 0.9], [1.05, 0.72], [1.5, 0.35], [1.85, 0.16], [LIFT, 0]], s)
    const chest = v(hip.x, hip.y + Math.cos(bend) * 0.485, hip.z - Math.sin(bend) * 0.485)
    const head = chest.clone().add(v(0, 0.232 - bend * 0.03, -0.012 - bend * 0.09))
    const held = smooth((s - 0.12) / 0.4) * (1 - smooth((s - 1.9) / 0.35))
    const seat = bike.hip.y - 0.09
    const goals = [hold(riding.hands[0].clone()), hold(v(-0.15, seat, 0.36))]
    const hands = goals.map((goal, i) => v((i ? 1 : -1) * 0.25, chest.y - 0.59, chest.z - 0.02).lerp(goal, held)) as [Vector3, Vector3]
    const a = stood.feet[0], b = stood.feet[1]
    return {
      pose: onFoot({
        hip, chest, head, hands,
        feet: [
          path([[1.12, a.x - 0.05, 0.06, a.z], [1.27, a.x - 0.05, 0.12, near / 2], [1.42, a.x, 0.06, near + a.z]], s),
          path([[0.78, b.x + 0.05, 0.06, b.z], [0.93, b.x + 0.05, 0.12, near / 2], [1.08, b.x, 0.06, near + b.z]], s),
        ],
        elbows: v(0.5, -0.2, 0.8), knees: v(0.25 * Math.min(1, bend * 1.5), 0.1, -1), loose: true, grip: [smooth((held - 0.8) / 0.2), 0],
        trunk: new Quaternion().setFromAxisAngle(RIGHT_X, -bend * 0.6), recline: -bend * 0.35,
      }),
      x: LIFT_FROM.x, z: LIFT_FROM.z, yaw, lean, stand, load: 0,
    }
  }
  if (s < LIFT + FACE) {
    const k = smooth((s - LIFT) / FACE)
    return {
      pose: walkingPose(k * Math.PI * 2, Math.sin(Math.PI * k) * 0.35),
      x: mix(LIFT_FROM.x + 0.42, BESIDE.x, k), z: mix(LIFT_FROM.z, BESIDE.z, k), yaw: (Math.PI / 2) * (1 - k), lean, stand, load: 0,
    }
  }
  const on = getOn(s - LIFT - FACE, bike, riding, pitch, true)
  return { pose: on.pose, x: 0, z: 0, yaw: 0, lean: on.lean, stand: on.stand, load: on.load }
}

/** The passenger's side of it: down a moment later, slower to get up, then waiting beside the bike. */
export function fallBehind(t: number, side: number, seated: Pose): Fall {
  const own = Math.max(0, t < 1 ? t - 0.1 : mix(0.9, UP, (t - 1) / (UP - 0.9 + 0.5)))
  const way = WAYS.behind[side < 0 ? 'left' : 'right']
  // Lets the rider go first when both must walk round the back.
  const leave = side < 0 ? UP + 0.5 + TURN + 0.1 : lifting(side)
  const clock = own < UP ? own : Math.max(UP, t)
  const f = return_(clock, side, seated, true, leave)
  if (f) return f
  const k = smooth((t - leave - way.seconds) / 0.55)
  const pose = walkingPose(k * Math.PI * 2, Math.sin(Math.PI * k) * 0.35)
  // Watches the bike being picked up.
  pose.turn = mix(pose.turn ?? 0, -0.45, k)
  return { pose, x: WAIT.x, z: WAIT.z, yaw: between(way.at(99).heading, 0, k) }
}

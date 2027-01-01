// Getting on and off the bike, and sitting down and getting up again. Each move is worked out from
// its clock alone, so the rider and their friends play the same thing. Figures face -z, +x is right.
import { Euler, Quaternion, Vector3 } from 'three'
import { strideLength, type WalkSim } from '../physics/walkSim'
import { sittingPose, tiptoe as onFoot, walkingPose, type Pose } from './rider'

/** How far a parked bike leans on its side stand (left), radians */
export { onFoot }
export const PARKED = 0.172
/** Seconds each move takes */
export const GET_ON = 4.4, GET_OFF = 4.1
/** Where the rider stands before getting on and after getting off, in the bike's directions */
export const BESIDE = { x: -0.92, z: 0.18 }
/** Where a passenger stands before climbing on behind and after climbing off */
export const WAIT = { x: -1.05, z: 1.05 }
/** Seconds it takes to put a helmet on and fasten it, and to get on without that */
export const WORN = 1.05, REMOUNT = GET_ON - WORN
/** Standing this far in front of a stool, one can sit straight back on to it */
export const BEFORE_SEAT = 0.42

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
export const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/**
 * A smooth curve through [time, value] pairs. It never overshoots and stays exactly still between
 * equal values, so a planted foot does not creep.
 */
export function curve(keys: [number, number][], t: number): number {
  const last = keys.length - 1
  if (t <= keys[0][0]) return keys[0][1]
  if (t >= keys[last][0]) return keys[last][1]
  let i = 0
  while (t > keys[i + 1][0]) i++
  const rise = (k: number) => (keys[k + 1][1] - keys[k][1]) / (keys[k + 1][0] - keys[k][0])
  const slope = (k: number) => {
    if (k === 0 || k === last) return 0
    const a = rise(k - 1), b = rise(k)
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  const h = keys[i + 1][0] - keys[i][0], u = (t - keys[i][0]) / h
  const [a, b] = [keys[i][1], keys[i + 1][1]]
  return a + (b - a) * u * u * (3 - 2 * u) + h * u * (1 - u) * ((1 - u) * slope(i) - u * slope(i + 1))
}
export type Key = [number, number, number, number]
export const path = (keys: Key[], t: number) => v(
  curve(keys.map((k) => [k[0], k[1]]), t), curve(keys.map((k) => [k[0], k[2]]), t), curve(keys.map((k) => [k[0], k[3]]), t))

/** The rest of the body waits while the helmet strap is done up. */
export const dressed = (t: number) => (t < 0.55 ? t : Math.max(0.55, t - 0.5))
/** Hands go up with the helmet, then to the strap under the chin. */
export function wearing(hand: Vector3, side: number, head: Vector3, t: number) {
  const strap = smooth((t - 0.42) / 0.2)
  const at = v(head.x + side * mix(0.15, 0.075, strap), head.y + mix(0.05, -0.21, strap) + strap * Math.sin(t * 22) * 0.005, head.z - mix(0.03, 0.1, strap))
  return hand.lerp(at, smooth(t / 0.3) * (1 - smooth((t - 1.0) / 0.3)))
}

/** Elbows drop as the hands go from the helmet to the strap. */
export const strapping = (t: number) => smooth((t - 0.42) / 0.2) * (1 - smooth((t - 1.0) / 0.3))

export interface Saddle { hip: Vector3; grips: [Vector3, Vector3]; pegs: [Vector3, Vector3]; box?: boolean }
export interface OnBike {
  /** In the bike's directions, measured from the ground under it */
  pose: Pose
  /** Bike's lean, negative to the left */
  lean: number
  /** Side stand: 0 folded, 1 down */
  stand: number
  helmet: boolean
  /** 0..1 how much of the rider's weight the saddle carries */
  load: number
}

/**
 * From standing beside the bike (t = 0) to sitting on it ready to ride (t = GET_ON). `seated` is the
 * pose on the saddle, `pitch` the slope the bike stands on. `worn` starts with the helmet already on and
 * takes only REMOUNT. `away` is for the side the bike leans away from; `brace` is where along the bike
 * the far hand steadies itself.
 */
export function getOn(time: number, bike: Saddle, seated: Pose, pitch = 0, worn = false, { away = false, brace = -0.2 } = {}): OnBike {
  const t = worn ? time + 0.55 : dressed(time)
  const seat = bike.hip.y - 0.09
  const lean = (away ? PARKED : -PARKED) * (1 - smooth((t - 2.55) / 0.5))
  const turned = new Euler(pitch, 0, -lean, 'YXZ')
  /** A point on the bike, wherever its lean has taken it. */
  const onBike = (p: Vector3) => p.clone().applyEuler(turned)
  const stand = walkingPose(0, 0)
  const { x, z } = BESIDE
  // The foot that kicks the stand goes with it.
  const folded = smooth((t - (away ? 3.55 : 3.05)) / 0.3)

  const left = path([
    [0, x - 0.1, 0.06, z], [0.98, x - 0.1, 0.06, z], [1.14, -0.74, 0.13, 0.06], [1.3, -0.52, 0.06, -0.04],
    [2.86, -0.52, 0.06, -0.04], [3.05, -0.33, 0.11, 0.0], [3.35, -0.29, 0.26, 0.3], [3.62, seated.feet[0].x, seated.feet[0].y, seated.feet[0].z],
  ], t)
  const over = seat + 0.25
  // Knee tucked up to clear a top box, or a straighter leg swung over the tail.
  const behind = bike.box ? [0.52, 0.5, 0.45, 0.34] : [0.66, 0.86, 0.74, 0.44]
  const right = path([
    [0, x + 0.1, 0.06, z], [0.68, x + 0.1, 0.06, z], [0.82, -0.7, 0.12, 0.2], [0.98, -0.6, 0.06, 0.24],
    [1.32, -0.6, 0.06, 0.24], [1.55, -0.56, 0.4, behind[0]], [1.76, -0.36, over - 0.02, behind[1]], [1.95, 0.02, over, behind[2]],
    [2.12, 0.34, over - 0.18, behind[3]], [2.36, 0.37, 0.06, 0.14], [3.6, 0.37, 0.06, 0.14],
  ], t)
  const peg = smooth((t - 3.6) / 0.3)
  right.lerp(onBike(seated.feet[1]), peg)
  if (peg > 0 && peg < 1) right.y += Math.sin(Math.PI * peg) * 0.05

  // Weight goes on to the left leg, over the saddle, then down on to it.
  const astride = Math.max(seat + 0.13, 0.95)
  const hip = path([
    [0, x + stand.hip.x, stand.hip.y, z], [0.6, x, 0.985, z], [1.0, -0.68, 0.965, 0.14], [1.4, -0.53, 0.965, 0.1],
    [1.76, -0.43, 0.98, 0.14], [1.98, -0.32, 0.99, 0.18], [2.3, -0.17, astride, 0.2], [2.5, -0.15, astride - 0.02, 0.2],
  ], t)
  // The back bends towards the bars while the leg is in the air, and leans away from it for balance.
  const bend = curve([[0, 0], [0.6, 0], [1.1, 0.12], [1.4, 0.3], [1.8, 0.62], [2.0, 0.6], [2.4, 0.3], [2.7, 0.2]], t)
  const side = curve([[0, 0], [1.0, 0.06], [1.45, -0.03], [1.85, -0.09], [2.15, -0.02], [2.5, 0]], t)
  const chest = v(hip.x + side, hip.y + Math.cos(bend) * 0.485, hip.z - Math.sin(bend) * 0.485)
  const settled = smooth((t - 2.36) / 0.42)
  hip.lerp(onBike(seated.hip), settled)
  chest.lerp(onBike(seated.chest), settled)
  const head = chest.clone().add(v(side * 0.3, 0.232 - bend * 0.03, -0.012 - bend * 0.1)).lerp(onBike(seated.head), settled)

  // Hands: up to the helmet, then the near grip and the tank, then both grips.
  const reachL = smooth((t - 0.8) / 0.42), reachTank = smooth((t - 0.95) / 0.42), reachR = smooth((t - 2.12) / 0.4)
  const tank = onBike(v(0.02, seat + (brace < -0.1 ? 0.17 : 0.05), brace))
  const hand = (i: 0 | 1) => {
    const s = i ? 1 : -1
    const free = v(chest.x + s * 0.25, chest.y - 0.59, chest.z - 0.02)
    if (!worn) wearing(free, s, head, time)
    const grip = onBike(seated.hands[i])
    if (!i) return free.lerp(grip, reachL)
    free.lerp(tank, reachTank)
    // Clear of the tank on the way across.
    return free.lerp(grip, reachR).add(v(0, Math.sin(Math.PI * reachR) * 0.07, 0))
  }

  const glance = curve([[0.7, 0], [1.0, -0.55], [1.5, -0.35], [1.8, -0.7], [2.15, -0.5], [2.5, 0], [2.8, 0], [3.05, 0.45], [3.3, 0.45], [3.6, 0]], t)
  const down = curve([[0.7, 0], [1.0, 0.35], [2.0, 0.3], [2.5, 0.1], [2.85, 0.1], [3.05, 0.4], [3.3, 0.35], [3.6, 0]], t)
  const swing = smooth((t - 1.36) / 0.3) * (1 - smooth((t - 2.1) / 0.3))
  const onSaddle = smooth((t - 2.2) / 0.4)
  const knee = (s: number) => v(s * mix(0.05, seated.knees.x, onSaddle), mix(0, seated.knees.y, onSaddle), -1)
  return {
    pose: onFoot({
      hip, chest, head,
      hands: [hand(0), hand(1)],
      feet: [left, right],
      toes: [
        curve([[0.98, 0], [1.07, 0.35], [1.25, -0.15], [1.35, 0], [2.86, 0], [3.0, 0.3], [3.35, -0.1], [3.6, 0]], t),
        curve([[0.68, 0], [0.8, 0.3], [0.98, 0], [1.28, 0], [1.42, 0.7], [1.8, 1.0], [2.1, 0.5], [2.34, 0], [3.6, 0]], t),
      ],
      elbows: v(0.45, -0.3, 0.9).lerp(v(0.8, -1, 0.1), worn ? 0 : strapping(time)).lerp(seated.elbows, onSaddle),
      knees: seated.knees,
      legs: [knee(-1), knee(1).lerp(v(0.75, -0.25, -0.55), swing)],
      bars: seated.bars,
      grip: [reachL * smooth((reachL - 0.7) / 0.3), smooth((reachR - 0.7) / 0.3)],
      twist: curve([[0.7, 0], [1.1, -0.18], [1.8, -0.22], [2.4, 0]], t),
      turn: (stand.turn ?? 0) * (1 - smooth(t / 0.25)) + glance + (seated.turn ?? 0) * settled,
      recline: bend * 0.45 * (1 - settled) - down,
      // The hips tip with the back, instead of the waist doing all the bending.
      trunk: new Quaternion().setFromAxisAngle(v(1, 0, 0), -bend * 0.55 * (1 - settled)),
    }),
    lean,
    stand: 1 - folded,
    helmet: worn || time > 0.4,
    load: settled,
  }
}

/** The same moves the other way: stand down, lean the bike on to it, leg back over, helmet off. */
export const getOff = (t: number, bike: Saddle, seated: Pose, pitch = 0): OnBike => getOn(GET_ON * (1 - t / GET_OFF), bike, seated, pitch)

/**
 * How much of the ground beside the bike, rather than under it, the rider stands on during `getOn`:
 * the two differ on a kerb or a side slope.
 */
export const beside = (t: number) => 1 - smooth(t - 1.5)

/** Seconds to sit down, and to swing round to a table afterwards */
const LOWER = 1.25, SWIVEL = 0.95
export const sitTime = (swivel: number) => LOWER + (swivel ? SWIVEL : 0.55)

export interface Sitting { pose: Pose; /** Added to the way the seat faces */ yaw: number }

/**
 * Down on to a stool (t = 0 to sitTime). `swivel` is the way the rider faces while sitting down,
 * measured from the way the seat faces: sideways where a table leaves no room to stand in front.
 * With no table the hands rest in the lap. Run backwards, it is getting up.
 */
export function sitDown(t: number, swivel: number, drink = false): Sitting {
  const table = swivel !== 0
  const stand = walkingPose(0, 0), seated = sittingPose(0, table, drink)
  const k = Math.min(t, LOWER)
  // Leans forward to keep its balance over the feet, then sits up once the weight is on the seat.
  const hip = path([[0, stand.hip.x, stand.hip.y, -BEFORE_SEAT], [0.22, 0, 0.95, -BEFORE_SEAT + 0.03], [0.95, seated.hip.x, seated.hip.y - 0.012, seated.hip.z], [LOWER, seated.hip.x, seated.hip.y, seated.hip.z]], k)
  const bend = curve([[0, 0], [0.55, 0.72], [0.9, 0.5], [LOWER, 0.12]], k)
  const chest = v(hip.x, hip.y + Math.cos(bend) * 0.485, hip.z - Math.sin(bend) * 0.485)
  const rest = smooth((t - LOWER + 0.15) / 0.55)
  chest.lerp(seated.chest, rest)
  const head = chest.clone().add(v(0, 0.232 - bend * 0.02, -0.012 - bend * 0.09)).lerp(seated.head, rest)

  // Round to the table in small steps: the leading foot, then the other.
  const lead = swivel > 0 ? 0 : 1
  const round = smooth((t - LOWER) / SWIVEL)
  const yaw = swivel * (1 - round)
  const foot = (i: 0 | 1) => {
    const from = t - LOWER - (i === lead ? 0 : 0.36), step = smooth(from / 0.5)
    const at = v(mix(i ? 0.1 : -0.1, seated.feet[i].x, step), 0.06, mix(-BEFORE_SEAT, seated.feet[i].z, step))
    if (table && step > 0 && step < 1) at.y += Math.sin(Math.PI * step) * 0.07
    // Its own share of the turn, seen from a body that is part way round.
    return at.applyAxisAngle(v(0, 1, 0), table ? -(swivel * (1 - step) - yaw) : 0)
  }
  // Hands steady themselves on the thighs on the way down.
  const thighs = smooth((k - 0.1) / 0.6)
  const hand = (i: 0 | 1) => {
    const s = i ? 1 : -1
    const at = v(chest.x + s * 0.25, chest.y - 0.59, chest.z - 0.02)
    at.lerp(v(s * 0.17, mix(hip.y, 0.56, 0.5) + 0.1, hip.z - 0.27), thighs)
    return at.lerp(seated.hands[i], smooth((t - LOWER + 0.1 - (i === lead ? 0 : 0.12)) / 0.5))
  }
  return {
    pose: {
      hip, chest, head, hands: [hand(0), hand(1)], feet: [foot(0), foot(1)], loose: true,
      elbows: v(0.4, 0, 1).lerp(seated.elbows, smooth(k / LOWER)),
      knees: v(0, 0, -1).lerp(seated.knees, smooth(k / LOWER)),
      turn: (stand.turn ?? 0) * (1 - smooth(t / 0.25)) + (seated.turn ?? 0) * rest + Math.sign(swivel) * Math.sin(Math.PI * round) * 0.35
        // Checks where the stool is before trusting it.
        + curve([[0.05, 0], [0.32, 1], [0.5, 1], [0.85, 0]], t) * 0.85,
      twist: curve([[0.05, 0], [0.35, 0.3], [0.5, 0.3], [0.9, 0]], t),
      trunk: new Quaternion().setFromAxisAngle(v(1, 0, 0), -bend * 0.6 * (1 - rest)),
      recline: bend * 0.45 * (1 - rest) - curve([[0, 0], [0.5, 0.3], [LOWER, 0]], k) + (seated.recline ?? 0) * rest,
    },
    yaw,
  }
}

/** Walks the rider along a few points by themselves and leaves them facing `heading`. */
export class Stroll {
  private speed = 0
  private turning = 0
  private left = 12
  /** `run` for someone in a hurry: they are there as soon as they reach the last point */
  constructor(private points: { x: number; z: number }[], private heading: number, private run = false) {}

  /** True once they are there and standing still. */
  step(dt: number, me: WalkSim, below: (x: number, y: number, z: number) => number | null): boolean {
    const p = me.position
    if ((this.left -= dt) < 0) { // whatever is in the way, never leave them stuck
      const end = this.points[this.points.length - 1]
      if (end) me.place(end.x, p.y, end.z, this.heading)
      return true
    }
    let far = 0, from: { x: number; z: number } = p
    for (const q of this.points) { far += Math.hypot(q.x - from.x, q.z - from.z); from = q }
    const goal = this.points[0]
    let want = this.heading, room = 0
    if (goal) {
      const dx = goal.x - p.x, dz = goal.z - p.z
      room = Math.hypot(dx, dz)
      if (room > 0.05) want = Math.atan2(dx, -dz)
      else want = me.heading
    }
    const off = Math.atan2(Math.sin(want - me.heading), Math.cos(want - me.heading))
    const quick = this.run ? 9 : 4.5
    const rate = Math.max(-quick, Math.min(quick, off * (this.run ? 11 : 7)))
    this.turning += (rate - this.turning) * (1 - Math.exp(-14 * dt))
    me.heading += this.turning * dt
    // Slower while facing the wrong way, and easing off towards the end.
    const top = goal ? Math.min(this.run ? 5.4 : 1.55, 0.2 + Math.sqrt((this.run ? 11 : 3) * far)) * Math.max(this.run ? 0.12 : 0, Math.cos(off)) ** (this.run ? 1 : 2) : 0
    this.speed += (top - this.speed) * (1 - Math.exp(-8 * dt))
    if (goal) {
      const move = Math.min(room, this.speed * dt)
      if (room > 1e-4) { p.x += ((goal.x - p.x) / room) * move; p.z += ((goal.z - p.z) / room) * move }
      if (room - move < (this.points.length > 1 ? 0.15 : 0.012)) this.points = this.points.slice(1)
    }
    const floor = below(p.x, p.y, p.z)
    if (floor !== null && Math.abs(floor - p.y) < 0.6) p.y += (floor - p.y) * (1 - Math.exp(-18 * dt))
    // Turning on the spot takes little steps too.
    me.spin = 0
    me.speed = Math.max(this.speed, Math.abs(this.turning) * 0.24)
    me.phase += ((me.speed * dt) / strideLength(me.speed)) * Math.PI * 2
    me.lean = this.run ? Math.min(0.12, this.speed * 0.025) : 0
    if (this.run) return !this.points.length
    const there = !this.points.length && Math.abs(off) < 0.04 && me.speed < 0.08
    if (there) me.heading = this.heading
    return there
  }
}

// ---------------------------------------------------------------- on and off in a hurry

/** Which side of the bike the rider is on: -1 left, 1 right */
export type Side = -1 | 1
/** Seconds to swing on and be off, helmet and all, and to step down again */
export const HOP_ON = 1.95, HOP_OFF = 2.1
/** Into the saddle by this time; the helmet goes on after that */
const SEATED = 1.12
/** Where the far hand steadies itself: the nose of the saddle, as the helmet is on the tank */
const BRACE = -0.02

/** The same pose seen in a mirror, for getting on from the right. */
export function mirrored(p: Pose): Pose {
  const m = (a: Vector3) => v(-a.x, a.y, a.z), swap = <T,>([a, b]: [T, T]): [T, T] => [b, a]
  const pair = ([a, b]: [Vector3, Vector3]): [Vector3, Vector3] => [m(b), m(a)]
  const turned = (q: Quaternion) => new Quaternion(q.x, -q.y, -q.z, q.w)
  return {
    ...p, hip: m(p.hip), chest: m(p.chest), head: m(p.head), hands: pair(p.hands), feet: pair(p.feet),
    turn: p.turn && -p.turn, twist: p.twist && -p.twist, toes: p.toes && swap(p.toes), grip: p.grip && swap(p.grip),
    legs: p.legs && pair(p.legs), arms: p.arms && pair(p.arms), bars: p.bars && pair(p.bars), trunk: p.trunk && turned(p.trunk),
    ankles: p.ankles && [turned(p.ankles[1]), turned(p.ankles[0])],
  }
}

/** Part of the way from one pose to another. */
export function blend(from: Pose, to: Pose, k: number): Pose {
  if (k >= 1) return to
  const at = (a: Vector3, b: Vector3) => a.clone().lerp(b, k)
  const both = (a: [Vector3, Vector3], b: [Vector3, Vector3]): [Vector3, Vector3] => [at(a[0], b[0]), at(a[1], b[1])]
  const n = (a = 0, b = 0) => mix(a, b, k), still = new Quaternion()
  return {
    ...to, hip: at(from.hip, to.hip), chest: at(from.chest, to.chest), head: at(from.head, to.head), hands: both(from.hands, to.hands), feet: both(from.feet, to.feet),
    elbows: at(from.elbows, to.elbows), knees: at(from.knees, to.knees), turn: n(from.turn, to.turn), twist: n(from.twist, to.twist), recline: n(from.recline, to.recline),
    toes: [n(from.toes?.[0], to.toes?.[0]), n(from.toes?.[1], to.toes?.[1])],
    trunk: (from.trunk ?? still).clone().slerp(to.trunk ?? still, k),
  }
}

/** A pose moved and turned within the directions it is given in. */
export function shifted(p: Pose, x: number, z: number, yaw: number): Pose {
  const by = v(x, 0, z), up = v(0, 1, 0), at = (a: Vector3) => a.clone().applyAxisAngle(up, -yaw).add(by)
  return { ...p, hip: at(p.hip), chest: at(p.chest), head: at(p.head), hands: [at(p.hands[0]), at(p.hands[1])], feet: [at(p.feet[0]), at(p.feet[1])], trunk: new Quaternion().setFromAxisAngle(up, -yaw).multiply(p.trunk ?? new Quaternion()) }
}

export interface Hop extends OnBike {
  /** Where the helmet is: 0 on the tank, 1 on the head; it is worn from 1 */
  carry: number
}

/**
 * A quick mount from either side: foot down beside the bike, leg over, weight on, and the helmet off
 * the tank and on to the head while the stand is kicked away. `rest` is where the helmet sits, in the
 * bike's own directions.
 */
export function hopOn(time: number, side: Side, bike: Saddle, seated: Pose, rest: Vector3, pitch = 0): Hop {
  // Quickest while the leg swings, so that feet still come down softly.
  const inner = curve([[0, 0], [0.2, 0.42], [0.52, 1.02], [0.86, 1.86], [SEATED, 2.36], [HOP_ON, REMOUNT]], time)
  const right = side > 0
  const move = getOn(inner, bike, right ? mirrored(seated) : seated, pitch, true, { away: right, brace: BRACE })
  const pose = right ? mirrored(move.pose) : move.pose, lean = right ? -move.lean : move.lean
  const t = time - SEATED
  const carry = smooth((t - 0.16) / 0.26)
  const turned = new Euler(pitch, 0, -lean, 'YXZ')
  const shell = rest.clone().applyEuler(turned).lerp(pose.head.clone().add(v(0, 0.02, 0)), carry)
  // Up in an arc in front of the face, not through it.
  shell.z -= Math.sin(Math.PI * carry) * 0.12
  const holding = smooth((t + 0.12) / 0.26) * (1 - smooth((t - 0.5) / 0.3))
  pose.hands.forEach((h, i) => h.lerp(v(shell.x + (i ? 0.145 : -0.145), shell.y + 0.05, shell.z), holding))
  pose.grip = [(pose.grip?.[0] ?? 0) * (1 - holding), (pose.grip?.[1] ?? 0) * (1 - holding)]
  pose.elbows = pose.elbows.clone().lerp(v(0.9, -0.7, 0.1), holding)
  pose.recline = (pose.recline ?? 0) - 0.3 * holding * (1 - carry)
  return { ...move, pose, lean, carry, helmet: carry >= 1 }
}

/** The same the other way: helmet off and on to the tank, stand down, leg over, and away. */
export const hopOff = (t: number, side: Side, bike: Saddle, seated: Pose, rest: Vector3, pitch = 0): Hop => hopOn(HOP_ON * (1 - t / HOP_OFF), side, bike, seated, rest, pitch)

/** How much of the ground beside the bike, rather than under it, the rider stands on during `hopOn`. */
export const besideHop = (t: number) => 1 - smooth((t - 0.3) / 0.5)

/** The nearer side of the bike, and the points to run through to get there without crossing it. */
export function approach(x: number, z: number, prefer?: Side): { side: Side; way: { x: number; z: number }[] } {
  const side: Side = prefer ?? (x < 0 ? -1 : 1)
  const end = { x: BESIDE.x * -side, z: BESIDE.z }
  if (x * side > 0.55) return { side, way: [end] }
  // From in front or behind, round the nearer corner; from the other side, right round the nearer end.
  const e = Math.abs(z - 1.4) + 1.22 < Math.abs(z + 1.4) + 1.58 ? 1.4 : -1.4
  const corner = { x: side * 0.9, z: e }
  return { side, way: x * side < -0.5 && Math.abs(z) < 1.25 ? [{ x: Math.min(-0.8, x * side) * side, z: e }, corner, end] : [corner, end] }
}

/** Points to walk through to reach the bike's left side, going round it if need be (bike's directions). */
export function wayToBike(x: number, z: number, to = BESIDE): { x: number; z: number }[] {
  const end = { ...to }
  if (x < -0.6) return [end]
  // Round whichever end is nearer.
  const lengths = [-1.45, 1.45].map((e) => Math.abs(z - e) + Math.abs(e - end.z))
  const e = lengths[0] < lengths[1] ? -1.45 : 1.45
  const corner = { x: -0.85, z: e }
  return Math.abs(z) < 1.25 ? [{ x: Math.max(x, 0.75), z: e * 0.93 }, corner, end] : [corner, end]
}

/** Where to stand before sitting, in a stop's directions, and the points to walk through to get there. */
export function wayToSeat(kind: 'restaurant' | 'stall', seat: [number, number, 0 | 1], x: number, z: number) {
  const [sx, sz, turned] = seat
  if (kind === 'stall') {
    // The stools stand in rows, with room to pass in front of each.
    const front = sz - BEFORE_SEAT
    const way = [{ x: Math.max(-1.2, Math.min(1.2, x)), z: -0.55 }]
    // From beside or behind the counter, round its end first.
    if (z > 0.1 || (z > -0.4 && Math.abs(x) > 1.3)) {
      const end = x < 0 ? -2.05 : 2.05
      if (z > 0.1) way.unshift({ x: end, z })
      way.splice(-1, 0, { x: end, z: -0.55 })
    }
    if (sz < -0.5) way.push({ x: 0.4, z: -0.55 }, { x: 0.4, z: -1.36 })
    if (sz < -1.5) way.push({ x: 0.75, z: -1.36 }, { x: 0.75, z: -2.25 })
    return { way: [...way, { x: sx, z: front }], swivel: 0 }
  }
  // At a table: come along behind the stools, stop beside one and sit down sideways.
  const from = sx < 0.6 ? 1 : -1
  const lane = turned ? sz - 0.55 : sz + 0.5
  const way = turned ? [{ x: 0.6, z: Math.min(z, -0.2) }, { x: 0.6, z: lane }] : [{ x, z: lane }]
  // Their back is to the stool, so they face out along +x or -x.
  return { way: [...way, { x: sx + from * (BEFORE_SEAT + 0.12), z: lane }, { x: sx + from * BEFORE_SEAT, z: sz }], swivel: from * (turned ? -1 : 1) * (Math.PI / 2) }
}

// Coming off after a hard knock: thrown from the bike, landing, getting up, walking back and
// climbing on again. Both the rider who fell and their friends play it from the same clock.
import { Vector3 } from 'three'
import { walkingPose, strideRate, type Pose } from './rider'

export const CRASH_SECONDS = 5.6
/** Speed lost against something solid, m/s, that throws the rider. */
export const CRASH_IMPACT = 9.5
const LANDED = 0.65, UP_FROM = 1.9, STANDING = 3.6, BACK = 4.7
/** How far to the side the rider ends up, metres. */
const THROWN = 1.7

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }

function blend(a: Pose, b: Pose, t: number): Pose {
  const k = smooth(t)
  const mix = (p: Vector3, q: Vector3) => p.clone().lerp(q, k)
  const num = (p = 0, q = 0) => p + (q - p) * k
  return {
    hip: mix(a.hip, b.hip), chest: mix(a.chest, b.chest), head: mix(a.head, b.head),
    hands: [mix(a.hands[0], b.hands[0]), mix(a.hands[1], b.hands[1])],
    feet: [mix(a.feet[0], b.feet[0]), mix(a.feet[1], b.feet[1])],
    elbows: mix(a.elbows, b.elbows), knees: mix(a.knees, b.knees),
    turn: num(a.turn, b.turn), twist: num(a.twist, b.twist), recline: num(a.recline, b.recline),
    toes: [num(a.toes?.[0], b.toes?.[0]), num(a.toes?.[1], b.toes?.[1])],
  }
}

const AIR: Pose = {
  hip: v(0, 0.75, 0), chest: v(0, 1.12, 0.3), head: v(0, 1.3, 0.45),
  hands: [v(-0.7, 1.35, -0.15), v(0.65, 1.45, 0.1)], feet: [v(-0.3, 0.5, -0.6), v(0.3, 0.2, -0.35)],
  elbows: v(1, 0, 0.3), knees: v(0.2, 0.5, -1), recline: 0.6,
}
const FLAT: Pose = {
  hip: v(0, 0.14, 0), chest: v(0, 0.16, 0.5), head: v(0, 0.17, 0.73),
  hands: [v(-0.62, 0.06, 0.3), v(0.5, 0.06, 0.05)], feet: [v(-0.24, 0.06, -0.82), v(0.2, 0.06, -0.66)],
  elbows: v(1, 0.2, 0.2), knees: v(0.1, 1, -0.2), recline: 1.45, toes: [-1.1, -1],
}
const SITTING: Pose = {
  hip: v(0, 0.17, 0), chest: v(0, 0.64, 0.14), head: v(0, 0.88, 0.1),
  hands: [v(-0.34, 0.06, 0.34), v(0.34, 0.06, 0.34)], feet: [v(-0.17, 0.06, -0.62), v(0.17, 0.06, -0.55)],
  elbows: v(0.6, 0, 1), knees: v(0.2, 1, -0.4), recline: 0.1,
}
const CROUCH: Pose = {
  hip: v(0, 0.55, 0.08), chest: v(0, 0.98, -0.16), head: v(0, 1.2, -0.23),
  hands: [v(-0.22, 0.62, -0.32), v(0.18, 0.5, -0.34)], feet: [v(-0.14, 0.06, -0.28), v(0.14, 0.06, 0.22)],
  elbows: v(0.5, -0.2, 0.8), knees: v(0.1, 0, -1),
}

export interface Fall {
  pose: Pose
  /** Rider's place beside the bike, in the bike's own directions (+x its right, +z behind). */
  x: number
  z: number
  /** Which way the rider faces, relative to the bike */
  yaw: number
  /** 0 the bike stands, 1 it lies on its side */
  down: number
}

/** `side` is +1 if the rider is thrown to the right. `riding` is the pose on the saddle. */
export function fall(t: number, side: number, riding: Pose): Fall {
  const stand = { ...walkingPose(0, 0), turn: 0 }
  const down = smooth(t / 0.45) - smooth((t - 3.7) / 0.9)
  const out = side * THROWN
  if (t < LANDED) {
    const k = t / LANDED
    const pose = k < 0.45 ? blend(riding, AIR, k / 0.45) : blend(AIR, FLAT, (k - 0.45) / 0.55)
    const lift = Math.sin(Math.PI * k) * 0.55
    for (const p of [pose.hip, pose.chest, pose.head, ...pose.hands, ...pose.feet]) p.y += lift
    return { pose, x: out * k, z: 0.6 * k, yaw: 0, down }
  }
  if (t < UP_FROM) {
    // Winded: a hand comes up to the helmet.
    const stir = smooth((t - 1.2) / 0.5)
    const hurt = { ...FLAT, hands: [FLAT.hands[0], v(0.16, 0.24, 0.66)] as [Vector3, Vector3] }
    return { pose: blend(FLAT, hurt, stir), x: out, z: 0.6, yaw: 0, down }
  }
  if (t < STANDING) {
    const k = (t - UP_FROM) / (STANDING - UP_FROM)
    const pose = k < 0.42 ? blend(FLAT, SITTING, k / 0.42) : k < 0.72 ? blend(SITTING, CROUCH, (k - 0.42) / 0.3) : blend(CROUCH, stand, (k - 0.72) / 0.28)
    return { pose, x: out, z: 0.6, yaw: 0, down }
  }
  // Turn to the bike and walk the last steps back to it.
  const facing = (-side * Math.PI) / 2
  if (t < BACK) {
    const k = (t - STANDING) / (BACK - STANDING)
    const walked = smooth(k) * (THROWN - 0.55)
    const step = walkingPose(walked * strideRate(1.4), 1.4 * Math.min(1, Math.sin(Math.PI * k) * 2.2))
    return { pose: step, x: out - side * walked, z: 0.6 * (1 - smooth(k)), yaw: facing * smooth(k * 3), down }
  }
  const k = (t - BACK) / (CRASH_SECONDS - BACK)
  return { pose: blend(stand, riding, k), x: side * 0.55 * (1 - smooth(k)), z: 0, yaw: facing * (1 - smooth(k * 1.5)), down }
}

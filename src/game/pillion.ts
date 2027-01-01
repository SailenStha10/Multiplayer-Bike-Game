// Sitting behind the rider, and climbing on and off by the footpeg.
import { Quaternion, Vector3 } from 'three'
import { bikeById } from '../config/bikes'
import { decodeCustom } from '../config/custom'
import { lookOf, type Look } from './bikeMesh'
import { curve, dressed, onFoot, path, smooth, WAIT, WORN, strapping, wearing } from './moves'
import { walkingPose, type Motion, type Pose } from './rider'

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** What the passenger needs to know of the bike they are getting on: it need not be like their own. */
export interface Perch { hip: Vector3; crouch: number; box?: boolean; behind?: Look['behind'] }
export function perchOf(bikeId: string, style = ''): Perch {
  const look = lookOf(bikeById(bikeId))
  return { hip: v(0, look.seat + 0.09, look.hipZ), crouch: look.crouch, behind: look.behind, box: decodeCustom(style).box }
}

/** Hands at the rider's waist, going with the bike: into the corner, forward under braking. */
export function pillionPose(bike: Perch, motion: Partial<Motion> = {}): Pose {
  const { speed = 0, lean = 0, brake = 0, drive = 0 } = motion
  const now = performance.now() / 1000
  const going = smooth(Math.abs(speed) / 6), into = Math.max(-1, Math.min(1, lean / 0.6)) * going
  const sway = Math.sin(now * 0.43) * 0.012 * (1 - going * 0.5)
  const hip = bike.hip.clone().add(v(into * 0.03, 0.07, 0.3 - brake * 0.03))
  if (bike.behind) hip.set(hip.x, bike.behind.hip[0], bike.behind.hip[1] - brake * 0.03)
  const [fx, fy, fz] = bike.behind?.foot ?? [0.23, 0.45, 0.42]
  const bend = 0.2 + bike.crouch * 0.25 + going * 0.06 + brake * 0.16 - drive * 0.1
  const chest = v(into * 0.07 + sway, hip.y + Math.cos(bend) * 0.485 + Math.sin(now * 1.7) * 0.003, hip.z - Math.sin(bend) * 0.485)
  const waist = v(0, bike.hip.y + 0.13, bike.hip.z - 0.02 - bike.crouch * 0.05)
  // Looks past the rider's shoulder, to the inside of a corner, or about them when standing still.
  const look = -into * 0.35 + (1 - Math.abs(into)) * Math.sin(now * 0.31) * smooth(Math.sin(now * 0.17) * 2) * 0.55
  return {
    hip, chest,
    head: v(chest.x * 1.15 + 0.03, chest.y + 0.228, chest.z - 0.03 - bend * 0.08),
    hands: [v(-0.19, waist.y, waist.z), v(0.19, waist.y, waist.z)],
    feet: [v(-fx, fy, fz), v(fx, fy, fz)],
    elbows: v(0.8, -0.5, 0.3), knees: v(0.45, 0.3, -1), loose: true, turn: look, recline: -0.04,
  }
}

const CLIMB = 3.45
/** Seconds to climb on and off behind */
export const CLIMB_ON = WORN + CLIMB - 0.55, CLIMB_OFF = 3.9

/**
 * From standing at WAIT (t = 0) to sitting behind the rider (t = CLIMB_ON), in the bike's directions.
 * `worn` starts with the helmet already on and lasts CLIMB_ON - WORN.
 */
export function climbOn(time: number, bike: Perch, seated: Pose, worn = false): { pose: Pose; helmet: boolean } {
  const t = worn ? time + 0.55 : dressed(time)
  const seat = bike.hip.y - 0.09, { x, z } = WAIT
  const stand = walkingPose(0, 0)
  const [a, b] = stand.feet
  const peg = seated.feet
  const left = path([
    [0.6, x + a.x, 0.06, z + a.z], [0.78, -0.88, 0.13, 0.78], [0.96, -0.66, 0.06, 0.54], [1.32, -0.66, 0.06, 0.54],
    [1.52, -0.42, 0.42, 0.44], [1.7, peg[0].x, peg[0].y, peg[0].z],
  ], t)
  // Over the tail with the leg out behind, or tucked in front of a top box.
  const over = seat + (bike.box ? 0.4 : 0.28), back = bike.box ? [0.66, 0.6, 0.56] : [1.0, 1.08, 0.8]
  const right = path([
    [0.98, x + b.x, 0.06, z + b.z], [1.13, -0.76, 0.12, 0.85], [1.3, -0.58, 0.06, 0.7], [1.94, -0.58, 0.06, 0.7],
    [2.2, -0.5, 0.62, back[0]], [2.45, -0.1, over, back[1]], [2.68, 0.33, over - 0.16, back[2]], [2.98, peg[1].x, peg[1].y, peg[1].z],
  ], t)
  const high = seat + 0.44
  const hip = path([
    [0, x + stand.hip.x, stand.hip.y, z], [0.6, x, 0.97, z], [1.0, -0.78, 0.96, 0.74], [1.32, -0.63, 0.955, 0.62], [1.7, -0.52, 0.965, 0.6],
    [2.02, -0.33, high - 0.14, 0.55], [2.28, -0.23, high, 0.52], [2.6, -0.09, high - 0.05, 0.52], [3.02, seated.hip.x, seated.hip.y - 0.012, seated.hip.z], [3.2, seated.hip.x, seated.hip.y, seated.hip.z],
  ], t)
  const bend = curve([[0.6, 0], [1.3, 0.12], [1.7, 0.42], [2.25, 0.55], [2.6, 0.45], [3.0, 0.2]], t)
  const side = curve([[1.2, 0], [1.8, 0.1], [2.3, 0.02], [2.7, 0]], t)
  const chest = v(hip.x + side, hip.y + Math.cos(bend) * 0.48, hip.z - Math.sin(bend) * 0.48)
  const rest = smooth((t - 2.95) / 0.4)
  chest.lerp(seated.chest, rest)
  const head = chest.clone().add(v(side * 0.3, 0.232 - bend * 0.03, -0.012 - bend * 0.09)).lerp(seated.head, rest)

  // A hand on the rider's shoulder to step up by, then one on each, then down to the waist.
  const lean = bike.crouch * 0.65
  const shoulder = (s: number) => v(s * 0.17, bike.hip.y + Math.cos(lean) * 0.47 + 0.03, bike.hip.z - Math.sin(lean) * 0.47 + 0.05)
  const hands = ([0, 1] as const).map((i) => {
    const s = i ? 1 : -1
    const at = v(chest.x + s * 0.25, chest.y - 0.59, chest.z - 0.02)
    if (!worn) wearing(at, s, head, time)
    if (i) at.lerp(shoulder(-0.75), smooth((t - 0.98) / 0.38)).lerp(shoulder(1), smooth((t - 2.3) / 0.35))
    else at.lerp(shoulder(-1.15), smooth((t - 1.72) / 0.38))
    return at.lerp(seated.hands[i], smooth((t - 2.95 - i * 0.08) / 0.36))
  }) as [Vector3, Vector3]

  const sits = smooth((t - 2.6) / 0.4)
  const swing = smooth((t - 1.98) / 0.25) * (1 - smooth((t - 2.6) / 0.35))
  const knee = (s: number) => v(s * mix(0.08, seated.knees.x, sits), mix(0.05, seated.knees.y, sits), -1)
  return {
    pose: onFoot({
      hip, chest, head, hands, feet: [left, right],
      elbows: v(0.45, -0.3, 1).lerp(v(0.8, -1, 0.1), worn ? 0 : strapping(time)).lerp(seated.elbows, sits), knees: seated.knees,
      legs: [knee(-1).add(v(-0.35 * smooth((t - 1.3) / 0.2) * (1 - sits), 0, 0)), knee(1).lerp(v(0.75, -0.25, -0.55), swing)],
      trunk: new Quaternion().setFromAxisAngle(v(1, 0, 0), -bend * 0.5 * (1 - rest)),
      toes: [curve([[0.6, 0], [0.7, 0.3], [0.96, 0], [1.32, 0], [1.5, 0.3], [1.7, 0]], t), curve([[0.98, 0], [1.08, 0.3], [1.3, 0], [1.7, 0], [1.94, 0.3], [2.2, 0.8], [2.5, 0.9], [2.95, 0]], t)],
      turn: curve([[0, worn ? -0.45 : stand.turn ?? 0], [0.55, worn ? -0.45 : stand.turn ?? 0], [0.6, -0.15], [1.1, -0.35], [1.7, -0.45], [2.3, -0.2], [2.9, 0]], t) + (seated.turn ?? 0) * rest,
      recline: bend * 0.4 * (1 - rest) - curve([[0.6, 0], [1.35, 0.5], [1.7, 0.35], [2.2, 0.25], [2.6, 0.4], [3.0, 0]], t) + (seated.recline ?? 0) * rest,
      loose: true,
    }),
    helmet: worn || time > 0.4,
  }
}

/** The same the other way, ending on foot at WAIT with the helmet off. */
export const climbOff = (t: number, bike: Perch, seated: Pose) => climbOn(CLIMB_ON * (1 - t / CLIMB_OFF), bike, seated)

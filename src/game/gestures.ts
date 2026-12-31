// Arm movements laid over whatever pose the rider is already in.
import { Vector3 } from 'three'
import type { HandShape, Pose } from './rider'

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

export function withGesture(pose: Pose, gesture: number): Pose {
  if (!gesture) return pose
  const t = performance.now() / 1000
  const c = pose.chest
  const hands: [Vector3, Vector3] = [pose.hands[0].clone(), pose.hands[1].clone()]
  const shape: [HandShape | undefined, HandShape | undefined] = [undefined, undefined]
  // The arm that is not part of it stays as it was.
  const { x, y, z } = pose.elbows, arms: [Vector3, Vector3] = pose.arms ? [...pose.arms] : [v(-x, y, z), v(x, y, z)]
  if (gesture === 1) { // wave: an open palm, swung from the elbow
    const swing = Math.sin(t * 9)
    hands[1].set(c.x + 0.36 + swing * 0.08, c.y + 0.2, c.z - 0.14)
    shape[1] = { fingers: v(swing * 0.4, 1, -0.05), little: v(1, 0, 0) }
    arms[1] = v(0.6, -1, 0.1)
  }
  if (gesture === 2) { // namaste: palms together before the chest
    for (const i of [0, 1] as const) {
      const side = i ? 1 : -1
      hands[i].set(c.x + side * 0.03, c.y - 0.13, c.z - 0.25)
      shape[i] = { fingers: v(-side * 0.06, 1, -0.12), little: v(0, -0.12, -1) }
      arms[i] = v(side, -0.55, 0.1)
    }
  }
  if (gesture === 3) { // thumbs up
    hands[1].set(c.x + 0.24, c.y - 0.03, c.z - 0.36)
    shape[1] = { fingers: v(-0.25, 0.05, -1), little: v(0, -1, 0), fist: true }
    arms[1] = v(0.5, -1, 0.3)
  }
  if (gesture === 4) { // follow me: an arm up, the hand beckoning forwards
    const beat = Math.sin(t * 6)
    hands[1].set(c.x + 0.27, c.y + 0.42 + beat * 0.03, c.z - 0.1 - beat * 0.1)
    shape[1] = { fingers: v(0, 0.75 - beat * 0.45, -0.5 - beat * 0.4), little: v(1, 0, 0) }
    arms[1] = v(1, -0.6, 0.1)
  }
  return { ...pose, hands, shape, arms }
}

// Arm movements laid over whatever pose the rider is already in.
import { Vector3 } from 'three'
import type { Pose } from './rider'

export function withGesture(pose: Pose, gesture: number): Pose {
  if (!gesture) return pose
  const t = performance.now() / 1000
  const c = pose.chest
  const hands: [Vector3, Vector3] = [pose.hands[0].clone(), pose.hands[1].clone()]
  if (gesture === 1) hands[1].set(c.x + 0.34 + Math.sin(t * 9) * 0.12, c.y + 0.36, c.z - 0.05) // wave
  if (gesture === 2) { hands[0].set(c.x - 0.025, c.y - 0.02, c.z - 0.27); hands[1].set(c.x + 0.025, c.y - 0.02, c.z - 0.27) } // namaste
  if (gesture === 3) hands[1].set(c.x + 0.27, c.y + 0.04, c.z - 0.42) // thumbs up
  if (gesture === 4) hands[1].set(c.x + 0.05, c.y + 0.5 + Math.sin(t * 6) * 0.06, c.z - 0.12 - Math.sin(t * 6) * 0.2) // follow me
  return { ...pose, hands }
}

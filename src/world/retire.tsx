// Colliders that are finished with, taken out of the physics a few each frame. Taking the whole
// open world's out at once, as a change of quality used to, leaves Rapier's collision tree so
// lopsided that its next step overflows the stack and the ride freezes.
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'

const queue: unknown[] = []
export const retire = (colliders: unknown[]) => void queue.push(...colliders)

/** Stays mounted for as long as the physics does. */
export function Retire() {
  const { world } = useRapier()
  useFrame(() => {
    for (const c of queue.splice(0, 12)) world.removeCollider(c as Parameters<typeof world.removeCollider>[0], false)
  })
  return null
}

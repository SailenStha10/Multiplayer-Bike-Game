// Repeated street parts drawn only as far as they can be made out: the nearest in full, those a
// little further off in a simpler shape if they have one, and small ones not at all beyond `reach`.
import type { InstancedMesh } from 'three'

export interface Thin { update(x: number, z: number): void }

export function thin(mesh: InstancedMesh, reach: number, lite: InstancedMesh | null = null, fine = Infinity): Thin {
  const total = mesh.instanceMatrix.count
  const places = (mesh.instanceMatrix.array as Float32Array).slice(), colours = mesh.instanceColor ? (mesh.instanceColor.array as Float32Array).slice() : null
  /** Which shape each is drawn in now: 0 not at all, 1 full, 2 simple */
  const now = new Uint8Array(total).fill(255)
  const fill = (to: InstancedMesh, which: number) => {
    let n = 0
    const at = to.instanceMatrix.array as Float32Array, tone = to.instanceColor?.array as Float32Array | undefined
    for (let i = 0; i < total; i++) {
      if (now[i] !== which) continue
      for (let k = 0; k < 16; k++) at[n * 16 + k] = places[i * 16 + k]
      if (tone && colours) for (let k = 0; k < 3; k++) tone[n * 3 + k] = colours[i * 3 + k]
      n++
    }
    to.count = n
    to.visible = n > 0
    if (!n) return
    for (const [list, size] of [[to.instanceMatrix, 16], [to.instanceColor, 3]] as const) {
      if (!list) continue
      list.clearUpdateRanges()
      list.addUpdateRange(0, n * size)
      list.needsUpdate = true
    }
  }
  return {
    update(x, z) {
      let changed = false
      for (let i = 0; i < total; i++) {
        const d = Math.hypot(places[i * 16 + 12] - x, places[i * 16 + 14] - z)
        const which = d > reach ? 0 : lite && d > fine + (now[i] === 1 ? 3 : 0) ? 2 : 1
        if (which !== now[i]) { now[i] = which; changed = true }
      }
      if (!changed) return
      fill(mesh, 1)
      if (lite) fill(lite, 2)
    },
  }
}

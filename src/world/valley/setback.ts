// Map outlines often reach into the road as we draw it, and a wall there is solid: the bike hits it
// at a corner. Each such wall is moved back to the edge of the road.
import type { Network } from '../../shared/network'

type Outline = [number, number][]
/** How far a wall may stand inside the road's edge, metres */
const SLACK = 0.15

/** The worst a wall is inside a road, and the way out; null when it is clear. */
export function intrusion(net: Network, a: [number, number], b: [number, number]) {
  const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])))
  let worst: { by: number; x: number; z: number } | null = null
  for (let s = 0; s <= steps; s++) {
    const x = a[0] + ((b[0] - a[0]) * s) / steps, z = a[1] + ((b[1] - a[1]) * s) / steps
    const near = net.nearest(x, z, 1)
    if (!near || !net.chains[near.chain].valley) continue
    const by = near.half - near.dist
    if (by <= SLACK || (worst && by <= worst.by)) continue
    // Away from the middle of the road; straight across it, if the wall is right on the middle.
    let dx = x - near.x, dz = z - near.z, d = Math.hypot(dx, dz)
    if (d < 0.05) { dx = b[1] - a[1]; dz = a[0] - b[0]; d = Math.hypot(dx, dz) || 1 }
    worst = { by, x: dx / d, z: dz / d }
  }
  return worst
}

const area = (p: Outline) => Math.abs(p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0)) / 2

/** The outline clear of every road, or null if so little is left that there is no house to build. */
export function setBack(net: Network, outline: Outline): Outline | null {
  const p = outline.map((q) => [...q] as [number, number])
  const clear = () => p.every((a, i) => !intrusion(net, a, p[(i + 1) % p.length]))
  if (clear()) return outline
  for (let pass = 0; pass < 4; pass++) {
    for (let i = 0; i < p.length; i++) {
      const a = p[i], b = p[(i + 1) % p.length]
      const hit = intrusion(net, a, b)
      if (!hit) continue
      // The whole wall moves, so it stays straight.
      for (const q of [a, b]) { q[0] += hit.x * (hit.by + 0.05); q[1] += hit.z * (hit.by + 0.05) }
    }
    if (clear()) return area(p) >= 8 ? p : null
  }
  return null
}

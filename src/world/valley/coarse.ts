// A plainer copy of a shape for further off: corners closer together than `step` metres become one,
// and the triangles that vanish by it are left out. Colours and normals stay as they were.
import { BufferAttribute, BufferGeometry } from 'three'

export function coarse(from: BufferGeometry, step: number): BufferGeometry {
  const g = from.index ? from.toNonIndexed() : from, at = g.getAttribute('position'), n = at.count
  const cells = new Map<string, { x: number; y: number; z: number; n: number; id: number }>(), of = new Array<{ x: number; y: number; z: number; n: number; id: number }>(n)
  for (let i = 0; i < n; i++) {
    const x = at.getX(i), y = at.getY(i), z = at.getZ(i), key = `${Math.round(x / step)},${Math.round(y / step)},${Math.round(z / step)}`
    let c = cells.get(key)
    if (!c) cells.set(key, (c = { x: 0, y: 0, z: 0, n: 0, id: cells.size }))
    c.x += x; c.y += y; c.z += z; c.n++
    of[i] = c
  }
  const keep: number[] = [], seen = new Set<string>()
  for (let i = 0; i < n; i += 3) {
    const [a, b, c] = [of[i], of[i + 1], of[i + 2]]
    if (a === b || b === c || a === c) continue
    // The same three corners twice, from two sides of something thin, still count as two.
    const least = Math.min(a.id, b.id, c.id), key = a.id === least ? `${a.id},${b.id},${c.id}` : b.id === least ? `${b.id},${c.id},${a.id}` : `${c.id},${a.id},${b.id}`
    if (seen.has(key)) continue
    seen.add(key)
    keep.push(i, i + 1, i + 2)
  }
  const out = new BufferGeometry()
  for (const name of Object.keys(g.attributes)) {
    const was = g.getAttribute(name), size = was.itemSize, list = new Float32Array(keep.length * size)
    keep.forEach((i, k) => { for (let s = 0; s < size; s++) list[k * size + s] = was.getComponent(i, s) })
    if (name === 'position') keep.forEach((i, k) => { const c = of[i]; list.set([c.x / c.n, c.y / c.n, c.z / c.n], k * 3) })
    out.setAttribute(name, new BufferAttribute(list, size))
  }
  return out
}

const made = new WeakMap<BufferGeometry, BufferGeometry>()
/** The far copy of a shape that many share, worked out once. */
export const farCopy = (g: BufferGeometry, step: number) => { let far = made.get(g); if (!far) made.set(g, (far = coarse(g, step))); return far }

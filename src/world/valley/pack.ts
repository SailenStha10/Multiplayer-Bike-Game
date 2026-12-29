// Street geometry made small for the graphics card: the two triangles of a flat piece share their
// corners, and facing and colour take fewer bytes. The shapes themselves are unchanged.
import { BufferAttribute, BufferGeometry, Float16BufferAttribute, Sphere, Vector3 } from 'three'

/**
 * `pos`, `uv` and `col` list loose triangles, flat shaded; `col` holds `items` numbers a corner.
 * Two triangles in a row written 0 1 2, 0 2 3 become one four-cornered piece.
 */
export function pack(pos: ArrayLike<number>, uv: ArrayLike<number>, col: ArrayLike<number>, items: 3 | 4): BufferGeometry {
  const n = pos.length / 3
  const same = (a: number, b: number) => {
    for (let k = 0; k < 3; k++) if (pos[a * 3 + k] !== pos[b * 3 + k]) return false
    if (uv[a * 2] !== uv[b * 2] || uv[a * 2 + 1] !== uv[b * 2 + 1]) return false
    for (let k = 0; k < items; k++) if (col[a * items + k] !== col[b * items + k]) return false
    return true
  }
  const P = new Float32Array(n * 3), U = new Float32Array(n * 2), C = new Float32Array(n * 4), N = new Int8Array(n * 4), index = new Uint32Array(n)
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]
  let out = 0, faces = 0
  const corner = (i: number, x: number, y: number, z: number) => {
    for (let k = 0; k < 3; k++) {
      const v = pos[i * 3 + k]
      P[out * 3 + k] = v
      if (v < low[k]) low[k] = v
      if (v > high[k]) high[k] = v
    }
    U[out * 2] = uv[i * 2]
    U[out * 2 + 1] = uv[i * 2 + 1]
    for (let k = 0; k < 4; k++) C[out * 4 + k] = k < items ? col[i * items + k] : 1
    N[out * 4] = x
    N[out * 4 + 1] = y
    N[out * 4 + 2] = z
    return out++
  }
  /** Twice the area of a triangle, along the way it faces. */
  const facing = (a: number, b: number, c: number) => {
    const ax = pos[b * 3] - pos[a * 3], ay = pos[b * 3 + 1] - pos[a * 3 + 1], az = pos[b * 3 + 2] - pos[a * 3 + 2]
    const bx = pos[c * 3] - pos[a * 3], by = pos[c * 3 + 1] - pos[a * 3 + 1], bz = pos[c * 3 + 2] - pos[a * 3 + 2]
    return [ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx]
  }
  for (let i = 0; i < n;) {
    const four = i + 6 <= n && same(i, i + 3) && same(i + 2, i + 4)
    const f = facing(i, i + 1, i + 2)
    if (four) { const g = facing(i + 3, i + 4, i + 5); f[0] += g[0]; f[1] += g[1]; f[2] += g[2] }
    const k = 127 / (Math.hypot(f[0], f[1], f[2]) || 1)
    const x = Math.round(f[0] * k), y = Math.round(f[1] * k), z = Math.round(f[2] * k)
    const a = corner(i, x, y, z), b = corner(i + 1, x, y, z), c = corner(i + 2, x, y, z)
    index[faces++] = a; index[faces++] = b; index[faces++] = c
    if (four) { const d = corner(i + 5, x, y, z); index[faces++] = a; index[faces++] = c; index[faces++] = d }
    i += four ? 6 : 3
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(P.slice(0, out * 3), 3))
  g.setAttribute('uv', new BufferAttribute(U.slice(0, out * 2), 2))
  g.setAttribute('color', new Float16BufferAttribute(C.subarray(0, out * 4) as unknown as number[], 4))
  g.setAttribute('normal', new BufferAttribute(N.slice(0, out * 4), 4, true))
  g.setIndex(new BufferAttribute(out < 65536 ? Uint16Array.from(index.subarray(0, faces)) : index.slice(0, faces), 1))
  // Known already, so it need not be worked out on the frame it is first drawn.
  const lo = new Vector3(...(low as [number, number, number])), hi = new Vector3(...(high as [number, number, number]))
  g.boundingSphere = new Sphere(lo.clone().add(hi).multiplyScalar(0.5), lo.distanceTo(hi) / 2)
  return g
}

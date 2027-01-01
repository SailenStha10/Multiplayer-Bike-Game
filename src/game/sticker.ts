// Stickers that lie on the bike's own paintwork, following its curves, instead of floating beside it.
import { BufferAttribute, BufferGeometry, Mesh, Vector3, type Material, type Object3D } from 'three'

/** Where a sticker goes: along the bike and up, and how big, metres */
export interface Patch { z: number; y: number; long: number; high: number }
const ACROSS = 30, UP = 12
/** How far it stands off the paint, and the step at which the surface counts as ending, metres */
const OFF = 0.0016, STEP = 0.035

/** The triangles of these materials around the patch, as x, y, z of their corners in the bike's space. */
function skin(bike: Object3D, materials: (m: Material) => boolean, patch: Patch): number[] {
  const out: number[] = [], v = [new Vector3(), new Vector3(), new Vector3()]
  bike.updateWorldMatrix(true, true)
  const home = bike.matrixWorld.clone().invert()
  bike.traverse((o) => {
    if (!(o instanceof Mesh) || !materials(o.material as Material) || /_(far|tiny)$/.test(o.parent?.name ?? '') || /_(far|tiny)$/.test(o.name)) return
    const p = o.geometry.getAttribute('position'), index = o.geometry.index, n = index ? index.count : p.count
    const place = home.clone().multiply(o.matrixWorld)
    for (let i = 0; i < n; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p, index ? index.getX(i + k) : i + k).applyMatrix4(place)
      if (Math.min(v[0].z, v[1].z, v[2].z) > patch.z + patch.long / 2 || Math.max(v[0].z, v[1].z, v[2].z) < patch.z - patch.long / 2) continue
      if (Math.min(v[0].y, v[1].y, v[2].y) > patch.y + patch.high / 2 || Math.max(v[0].y, v[1].y, v[2].y) < patch.y - patch.high / 2) continue
      for (const c of v) out.push(c.x, c.y, c.z)
    }
  })
  return out
}

/** How far out the skin is at (z, y) on one side; NaN where there is none. */
function reach(t: number[], side: number, z: number, y: number): number {
  let best = NaN
  for (let i = 0; i < t.length; i += 9) {
    const ay = t[i + 1], az = t[i + 2], by = t[i + 4] - ay, bz = t[i + 5] - az, cy = t[i + 7] - ay, cz = t[i + 8] - az
    const area = by * cz - bz * cy
    if (Math.abs(area) < 1e-12) continue
    const u = ((y - ay) * cz - (z - az) * cy) / area, w = (by * (z - az) - bz * (y - ay)) / area
    if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue
    const x = (t[i] + (t[i + 3] - t[i]) * u + (t[i + 6] - t[i]) * w) * side
    if (x > 0.03 && !(x <= best)) best = x
  }
  return best
}

/** One sticker for each side, cut off where the paint ends. Empty if there is nothing there to stick to. */
export function stick(bike: Object3D, materials: (m: Material) => boolean, patch: Patch, art: Material): Mesh[] {
  const triangles = skin(bike, materials, patch)
  return [-1, 1].flatMap((side) => {
    const position: number[] = [], uv: number[] = [], index: number[] = [], row = ACROSS + 1
    for (let j = 0; j <= UP; j++) for (let i = 0; i <= ACROSS; i++) {
      const z = patch.z + (i / ACROSS - 0.5) * patch.long, y = patch.y + (j / UP - 0.5) * patch.high
      position.push(reach(triangles, side, z, y) * side, y, z)
      // Reads left to right from either side of the bike.
      uv.push(side > 0 ? 1 - i / ACROSS : i / ACROSS, j / UP)
    }
    for (let j = 0; j < UP; j++) for (let i = 0; i < ACROSS; i++) {
      const a = j * row + i, xs = [a, a + 1, a + row, a + row + 1].map((k) => position[k * 3] * side)
      if (xs.some(Number.isNaN) || Math.max(...xs) - Math.min(...xs) > STEP) continue
      if (side > 0) index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1)
      else index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
    }
    if (index.length < ACROSS * UP * 2) return []
    for (let i = 0; i < position.length; i += 3) if (Number.isNaN(position[i])) position[i] = 0
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
    g.setIndex(index)
    g.computeVertexNormals()
    const n = g.getAttribute('normal'), p = g.getAttribute('position')
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * OFF, p.getY(i) + n.getY(i) * OFF, p.getZ(i) + n.getZ(i) * OFF)
    const mesh = new Mesh(g, art)
    mesh.name = 'sticker'
    return [mesh]
  })
}

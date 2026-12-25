// A helmet moulded to one rider's head: a shell that hugs the skull, a face opening with a visor,
// rubber edging and a stripe. Built around the head joint, facing -z.
import { Box3, BufferGeometry, CatmullRomCurve3, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, TubeGeometry, Vector3 } from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Character } from '../config/characters'
import { lacquer, std } from './builder'

const COLUMNS = 64
/** Columns either side of straight ahead that the face opening covers. */
const WINDOW = 12

export function helmetFor(c: Character, skull: Box3): Group {
  const open = c.helmet === 'open'
  // Padding between head and shell.
  const rx = Math.max(-skull.min.x, skull.max.x) + 0.017
  const top = skull.max.y + 0.009
  const cz = (skull.min.z + skull.max.z) / 2, rz = (skull.max.z - skull.min.z) / 2 + 0.02
  const cy = top * 0.42, ry = top - cy
  const browAt = 0.132, chinAt = open ? -0.02 : 0.052
  /** Lower edge: down over the jaw in front, higher at the nape. */
  const bottom = (phi: number) => (open ? 0.0 : -0.012) - (open ? 0 : 0.038) * Math.max(0, Math.cos(phi)) ** 2

  const point = (phi: number, y: number, out: number) => {
    const u = (y - cy) / ry
    // Domed above the ears, drawing in a little towards the neck.
    const r = u > 0 ? Math.max(0, 1 - Math.min(1, u) ** 2.3) ** (1 / 2.3) : 1 - 0.2 * Math.min(1, -u * 1.1) ** 2
    return new Vector3(Math.sin(phi) * rx * r * out, cy + (y - cy) * (u > 0 ? out : 1), cz - Math.cos(phi) * rz * r * out)
  }
  const phiAt = (i: number) => (i / COLUMNS) * Math.PI * 2
  // The opening's corners are rounded off.
  const corner = (phi: number) => Math.min(1, Math.abs(Math.atan2(Math.sin(phi), Math.cos(phi))) / phiAt(WINDOW)) ** 6
  const brow = (phi: number) => browAt - 0.016 * corner(phi)
  const chin = (phi: number) => chinAt + (open ? 0 : 0.016 * corner(phi))

  /** A patch of the shell between columns `from` and `to`, through the height bands given. */
  function patch(from: number, to: number, bands: { rows: number; y: (phi: number, t: number) => number }[], out: number) {
    const position: number[] = [], index: number[] = []
    for (const band of bands) {
      const base = position.length / 3, width = to - from + 1
      for (let k = 0; k <= band.rows; k++) for (let i = from; i <= to; i++) position.push(...point(phiAt(i), band.y(phiAt(i), k / band.rows), out).toArray())
      for (let k = 0; k < band.rows; k++) for (let i = 0; i < to - from; i++) {
        const a = base + k * width + i, b = a + 1, d = a + width, e = d + 1
        index.push(a, d, b, b, d, e)
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(position, 3))
    g.setIndex(index)
    const smooth = mergeVertices(g, 1e-5)
    smooth.computeVertexNormals()
    return smooth
  }
  // Rows bunch towards the crown, where the shell curves most.
  const crown = { rows: 14, y: (phi: number, t: number) => brow(phi) + (top - brow(phi)) * Math.cos((t * Math.PI) / 2) }
  const middle = { rows: 6, y: (phi: number, t: number) => brow(phi) + (chin(phi) - brow(phi)) * t }
  const jaw = { rows: 6, y: (phi: number, t: number) => chin(phi) + (bottom(phi) - chin(phi)) * t }

  const half = COLUMNS / 2
  const group = new Group()
  const paint = lacquer(c.helmetColor), trim = std('#111214', 0.1, 0.75), stripe = lacquer(c.accent)
  paint.side = 2
  const add = (g: BufferGeometry, material: MeshStandardMaterial) => {
    const m = new Mesh(g, material)
    m.castShadow = true
    group.add(m)
  }
  add(patch(-half, half, [crown], 1), paint)
  add(patch(WINDOW, half, [middle, jaw], 1), paint)
  add(patch(-half, -WINDOW, [middle, jaw], 1), paint)
  if (!open) add(patch(-WINDOW, WINDOW, [jaw], 1), paint)
  // The visor: across the eyes on a full face, pushed up over the brow on an open one.
  const glass = std('#1b2530', 0.6, 0.08, { transparent: true, opacity: 0.45 })
  glass.side = 2
  if (!open) add(patch(-WINDOW - 1, WINDOW + 1, [{ rows: 6, y: middle.y }], 1.012), glass)
  else add(patch(-WINDOW - 2, WINDOW + 2, [{ rows: 4, y: (_, t) => browAt + 0.045 - 0.04 * t }], 1.035), glass)

  const edge = (points: Vector3[], radius: number, material: MeshStandardMaterial) => add(new TubeGeometry(new CatmullRomCurve3(points), points.length * 3, radius, 6), material)
  const across = (from: number, to: number, y: (phi: number) => number, out = 1.004) => Array.from({ length: to - from + 1 }, (_, i) => point(phiAt(from + i), y(phiAt(from + i)), out))
  edge(across(-half, half, bottom), 0.008, trim)
  edge(across(-WINDOW, WINDOW, brow), 0.0045, trim)
  edge(across(-WINDOW, WINDOW, open ? bottom : chin), 0.0045, trim)
  for (const side of [-1, 1]) edge(Array.from({ length: 8 }, (_, k) => point(phiAt(side * WINDOW), brow(phiAt(side * WINDOW)) + (chin(phiAt(side * WINDOW)) - brow(phiAt(side * WINDOW))) * (k / 7), 1.004)), 0.0045, trim)
  // A stripe over the crown, front to back.
  for (const s of [-1, 1]) {
    const line: Vector3[] = []
    for (let k = 0; k <= 16; k++) {
      const a = (k / 16) * Math.PI // front, over the top, to the back
      const y = browAt + (top - browAt) * Math.sin(a) * 0.985
      const p = point(a < Math.PI / 2 ? 0 : Math.PI, y, 1.006)
      p.x = s * 0.022
      line.push(p)
    }
    edge(line, 0.0042, stripe)
  }
  // Chin vent, or the peak of an adventure lid.
  if (!open) edge(across(-3, 3, (phi) => (chinAt + bottom(phi)) / 2, 1.02), 0.007, trim)
  if (c.helmet === 'adventure') add(patch(-WINDOW, WINDOW, [{ rows: 1, y: () => browAt + 0.026 }], 1.02), trim)
  if (c.helmet === 'adventure') {
    const inner = across(-WINDOW + 1, WINDOW - 1, () => browAt + 0.022, 1.01)
    const outer = inner.map((p, i) => p.clone().add(new Vector3(0, 0.012, -0.05 * Math.sin((i / (inner.length - 1)) * Math.PI))))
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute([...inner, ...outer].flatMap((p) => p.toArray()), 3))
    const n = inner.length
    g.setIndex(Array.from({ length: n - 1 }, (_, i) => [i, i + n, i + 1, i + 1, i + n, i + n + 1]).flat())
    g.computeVertexNormals()
    const peak = stripe.clone()
    peak.side = 2
    add(g, peak)
  }
  return group
}

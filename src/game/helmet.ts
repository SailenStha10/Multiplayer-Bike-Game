// A helmet moulded to one rider's head: a shell that hugs the skull, a face opening with a visor,
// lining, vents and painted graphics. Built around the head joint, facing -z.
import { Box3, BufferGeometry, CanvasTexture, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, Float32BufferAttribute, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, SRGBColorSpace, TubeGeometry, Vector3 } from 'three'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Character } from '../config/characters'
import { lacquer, std } from './builder'

const COLUMNS = 64
/** Columns either side of straight ahead that the face opening covers. */
const WINDOW = 14
const VISOR = new MeshPhysicalMaterial({ color: '#0d1218', metalness: 0.2, roughness: 0.05, transparent: true, opacity: 0.66, clearcoat: 1, clearcoatRoughness: 0.02, side: 2 })
const VISOR_UP = new MeshPhysicalMaterial({ color: '#27323c', metalness: 0.1, roughness: 0.05, transparent: true, opacity: 0.42, clearcoat: 1, side: 2 })

/** Metres up the shell that the painted sheet covers, from its lower edge */
const LOW = -0.065
const liveries = new Map<string, MeshPhysicalMaterial>()

/** The shell's paint: a coloured ground with swept panels, pinstripes and a maker's name (made up), wrapped round it. */
function livery(c: Character): MeshStandardMaterial {
  if (typeof document === 'undefined') return lacquer(c.helmetColor)
  const key = `${c.helmet}|${c.helmetColor}|${c.accent}`, got = liveries.get(key)
  if (got) return got
  const canvas = document.createElement('canvas'), W = (canvas.width = 1024), H = (canvas.height = 512)
  const g = canvas.getContext('2d')!
  const base = new Color(c.helmetColor), dark = base.getHSL({ h: 0, s: 0, l: 0 }).l < 0.45
  const deep = `#${base.clone().multiplyScalar(dark ? 0.35 : 0.55).getHexString()}`, line = dark ? '#e9e7e1' : '#1b1d21'
  g.fillStyle = c.helmetColor
  g.fillRect(0, 0, W, H)
  /** A panel on both sides; x runs from the middle of the face (0) to the middle of the back (1), y from the crown down. */
  const panel = (points: [number, number, number, number][], start: [number, number], fill: string, edge?: string) => {
    for (const s of [-1, 1]) {
      const X = (x: number) => W / 2 + (s * x * W) / 2, Y = (y: number) => y * H
      g.beginPath()
      g.moveTo(X(start[0]), Y(start[1]))
      for (const [a, b, x, y] of points) g.quadraticCurveTo(X(a), Y(b), X(x), Y(y))
      g.closePath()
      g.fillStyle = fill
      g.fill()
      if (edge) { g.strokeStyle = edge; g.lineWidth = 5; g.stroke() }
    }
  }
  if (c.helmet === 'open') {
    panel([[0.5, 0.5, 1, 0.52], [1, 0.6, 1, 0.64], [0.5, 0.62, 0, 0.6]], [0, 0.48], c.accent === c.helmetColor ? '#7a2f22' : c.accent, line)
    panel([[0.02, 0.2, 0.03, 0.5], [0.01, 0.5, 0, 0.5]], [0, 0], '#7a2f22')
  } else {
    // Deep shade low on the jaw, then a blade of the second colour from the visor's hinge to the nape.
    panel([[0.25, 0.86, 0.45, 0.9], [0.8, 0.86, 1, 0.76], [1, 0.9, 1, 1], [0.5, 1, 0, 1]], [0, 0.9], deep)
    panel([[0.45, 0.3, 0.78, 0.36], [0.92, 0.4, 1, 0.5], [0.85, 0.52, 0.62, 0.56], [0.45, 0.6, 0.3, 0.74], [0.32, 0.55, 0.2, 0.42]], [0.2, 0.38], c.accent, line)
    panel([[0.55, 0.62, 0.86, 0.6], [0.7, 0.72, 0.52, 0.8], [0.44, 0.8, 0.36, 0.82]], [0.36, 0.76], c.helmet === 'sport' ? c.accent : deep)
    panel([[0.05, 0.12, 0.09, 0.3], [0.05, 0.33, 0, 0.34]], [0, 0], c.accent, line)
  }
  g.fillStyle = line
  g.textAlign = 'center'
  g.font = 'italic 800 34px system-ui, sans-serif'
  // The sheet is seen from behind once it is wrapped on, so the lettering is written backwards.
  for (const x of [0.2, 0.8].map((x) => (c.helmet === 'open' ? x : x < 0.5 ? x - 0.075 : x + 0.075))) { g.save(); g.translate(W * x, H * (c.helmet === 'open' ? 0.72 : 0.5)); g.scale(-1, 1); g.fillText('SAGAR', 0, 0); g.restore() }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const paint = new MeshPhysicalMaterial({ map, metalness: 0.15, roughness: 0.28, clearcoat: 1, clearcoatRoughness: 0.05, side: 2 })
  liveries.set(key, paint)
  return paint
}

export function helmetFor(c: Character, skull: Box3): Group {
  const open = c.helmet === 'open'
  // Padding between head and shell.
  const rx = Math.max(-skull.min.x, skull.max.x) + 0.017
  const top = skull.max.y + 0.009
  const cz = (skull.min.z + skull.max.z) / 2, rz = (skull.max.z - skull.min.z) / 2 + 0.02
  const cy = top * 0.42, ry = top - cy
  const browAt = 0.14, chinAt = open ? -0.02 : 0.046
  /** Lower edge: down over the jaw in front, higher at the nape. */
  const bottom = (phi: number) => (open ? 0.0 : -0.012) - (open ? 0 : 0.036) * Math.max(0, Math.cos(phi)) ** 2

  const point = (phi: number, y: number, out: number) => {
    const u = (y - cy) / ry
    // Domed above the ears, drawing in a little towards the neck.
    const r = u > 0 ? Math.max(0, 1 - Math.min(1, u) ** 2.3) ** (1 / 2.3) : 1 - 0.2 * Math.min(1, -u * 1.1) ** 2
    const front = Math.max(0, Math.cos(phi)), low = Math.min(1, Math.max(0, (browAt - y) / 0.09))
    // The chin bar stands forward and comes to a blunt point; the back of the crown is drawn out.
    const chinBar = open ? 0 : 0.024 * front ** 3 * low * low * (3 - 2 * low)
    const tail = 0.012 * Math.max(0, -Math.cos(phi)) ** 2 * Math.max(0, 1 - Math.abs(u - 0.25) * 1.4)
    return new Vector3(Math.sin(phi) * rx * r * out, cy + (y - cy) * (u > 0 ? out : 1), cz - Math.cos(phi) * (rz * r * out + chinBar) + tail)
  }
  const phiAt = (i: number) => (i / COLUMNS) * Math.PI * 2
  // The opening's corners are rounded off.
  const corner = (phi: number) => Math.min(1, Math.abs(Math.atan2(Math.sin(phi), Math.cos(phi))) / phiAt(WINDOW)) ** 5
  const brow = (phi: number) => browAt - 0.02 * corner(phi)
  const chin = (phi: number) => chinAt + (open ? 0 : 0.026 * corner(phi) - 0.006 * Math.max(0, Math.cos(phi * 2)))

  type Out = number | ((across: number, up: number) => number)
  /** A patch of the shell between columns `from` and `to`, through the height bands given. */
  function patch(from: number, to: number, bands: { rows: number; y: (phi: number, t: number) => number }[], out: Out) {
    const position: number[] = [], uv: number[] = [], index: number[] = []
    for (const band of bands) {
      const base = position.length / 3, width = to - from + 1
      for (let k = 0; k <= band.rows; k++) for (let i = from; i <= to; i++) {
        const y = band.y(phiAt(i), k / band.rows)
        position.push(...point(phiAt(i), y, typeof out === 'number' ? out : out((i - from) / (to - from), k / band.rows)).toArray())
        uv.push(i / COLUMNS + 0.5, (y - LOW) / (top - LOW))
      }
      for (let k = 0; k < band.rows; k++) for (let i = 0; i < to - from; i++) {
        const a = base + k * width + i, b = a + 1, d = a + width, e = d + 1
        index.push(a, d, b, b, d, e)
      }
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(position, 3))
    g.setIndex(index)
    // Lit as one smooth skin: the normals come from the joined shape, the paint keeps its own seam.
    const smooth = mergeVertices(g.clone(), 1e-5)
    smooth.computeVertexNormals()
    const key = (x: number, y: number, z: number) => `${Math.round(x * 1e4)},${Math.round(y * 1e4)},${Math.round(z * 1e4)}`
    const at = smooth.getAttribute('position'), n = smooth.getAttribute('normal'), found = new Map<string, number>()
    for (let i = 0; i < at.count; i++) found.set(key(at.getX(i), at.getY(i), at.getZ(i)), i)
    const normal: number[] = []
    for (let i = 0; i < position.length; i += 3) { const k = found.get(key(position[i], position[i + 1], position[i + 2])) ?? 0; normal.push(n.getX(k), n.getY(k), n.getZ(k)) }
    g.setAttribute('normal', new Float32BufferAttribute(normal, 3))
    g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
    return g
  }
  // Rows bunch towards the crown, where the shell curves most.
  const crown = { rows: 14, y: (phi: number, t: number) => brow(phi) + (top - brow(phi)) * Math.cos((t * Math.PI) / 2) }
  const middle = { rows: 8, y: (phi: number, t: number) => brow(phi) + (chin(phi) - brow(phi)) * t }
  const jaw = { rows: 7, y: (phi: number, t: number) => chin(phi) + (bottom(phi) - chin(phi)) * t }

  const half = COLUMNS / 2
  const group = new Group()
  const paint = livery(c), trim = std('#111214', 0.1, 0.75), second = lacquer(c.accent), lining = std('#1c1d20', 0, 1, { side: 2 }), steel = std('#b9bec4', 0.9, 0.3)
  const add = (g: BufferGeometry, material: MeshStandardMaterial, shadow = true) => {
    const m = new Mesh(g, material)
    m.castShadow = shadow
    group.add(m)
    return m
  }
  add(patch(-half, half, [crown], 1), paint)
  add(patch(WINDOW, half, [middle, jaw], 1), paint)
  add(patch(-half, -WINDOW, [middle, jaw], 1), paint)
  if (!open) add(patch(-WINDOW, WINDOW, [jaw], 1), paint)
  // The padded lining inside, seen round the face and from below.
  add(patch(WINDOW - 1, half, [middle, jaw], 0.955), lining, false)
  add(patch(-half, -WINDOW + 1, [middle, jaw], 0.955), lining, false)
  add(patch(-WINDOW, WINDOW, [{ rows: 2, y: (phi, t) => brow(phi) + 0.016 * (1 - t) }], 0.955), lining, false)
  if (!open) add(patch(-WINDOW, WINDOW, [jaw], 0.93), lining, false)

  const edge = (points: Vector3[], radius: number, material: MeshStandardMaterial) => add(new TubeGeometry(new CatmullRomCurve3(points), points.length * 3, radius, 6), material, false)
  const across = (from: number, to: number, y: (phi: number) => number, out = 1.004) => Array.from({ length: to - from + 1 }, (_, i) => point(phiAt(from + i), y(phiAt(from + i)), out))
  edge(across(-half, half, bottom, 0.99), 0.0065, trim)
  edge(across(-WINDOW, WINDOW, brow), 0.003, trim)
  edge(across(-WINDOW, WINDOW, open ? bottom : chin), 0.003, trim)
  for (const side of [-1, 1]) edge(Array.from({ length: 8 }, (_, k) => point(phiAt(side * WINDOW), brow(phiAt(side * WINDOW)) + (chin(phiAt(side * WINDOW)) - brow(phiAt(side * WINDOW))) * (k / 7), 1.004)), 0.003, trim)

  // The visor: smoked and wrapped round to its hinges on a full face, pushed up over the brow on an open one.
  if (open) add(patch(-WINDOW - 2, WINDOW + 2, [{ rows: 5, y: (_, t) => browAt + 0.062 - 0.05 * t }], (_, t) => 1.03 + 0.05 * t), VISOR_UP, false)
  else {
    add(patch(-WINDOW - 1, WINDOW + 1, [{ rows: 9, y: (phi, t) => brow(phi) + 0.005 + (chin(phi) - brow(phi) - 0.01) * t }], 1.022), VISOR, false)
    // Its lower lip and the tab that lifts it.
    edge(across(-WINDOW, WINDOW, (phi) => chin(phi) - 0.003, 1.026), 0.0024, trim)
    const tab = point(phiAt(-WINDOW + 5), chin(phiAt(-WINDOW + 5)) + 0.004, 1.04), lift = add(new CapsuleGeometry(0.0035, 0.012, 3, 8), trim, false)
    lift.position.copy(tab)
    lift.rotation.z = Math.PI / 2
  }
  for (const s of [-1, 1]) {
    const phi = phiAt(s * (WINDOW + (open ? 3 : 4))), at = point(phi, open ? browAt - 0.004 : (brow(phi) + chin(phi)) / 2, 1.012)
    // The arm back to the hinge, narrowing, and the hinge itself.
    if (!open) add(patch(s < 0 ? -WINDOW - 5 : WINDOW, s < 0 ? -WINDOW : WINDOW + 5, [{ rows: 4, y: (p, t) => {
      const k = Math.min(1, Math.max(0, (Math.abs(p) - phiAt(WINDOW)) / phiAt(5))), mid = (brow(p) + chin(p)) / 2, tall = (brow(p) - chin(p)) * (0.5 - 0.26 * k)
      return mid + tall * (1 - 2 * t)
    } }], 1.017), trim, false)
    const hinge = new Group()
    for (const [r, h, m] of [[open ? 0.011 : 0.017, 0.008, trim], [open ? 0.006 : 0.009, 0.0105, steel]] as const) {
      const disc = new Mesh(new CylinderGeometry(r, r * 1.08, h, 20), m)
      hinge.add(disc)
    }
    hinge.position.copy(at)
    hinge.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), new Vector3(Math.sin(phi), 0.05, -Math.cos(phi)).normalize())
    group.add(hinge)
    // The strap under the chin.
    if (open) edge([point(s * 1.5, 0.015, 0.95), new Vector3(s * rx * 0.72, -0.045, cz - rz * 0.35), new Vector3(s * 0.02, -0.068, cz - rz * 0.62)], 0.005, trim)
  }
  if (open) return group

  /** An air scoop standing off the shell: a painted hood, open and dark at its front. */
  const scoop = (from: number, to: number, y0: number, y1: number, high: number, material: MeshStandardMaterial) => {
    const hump = (a: number, t: number) => 1.002 + high * Math.sin(Math.PI * Math.min(1, Math.max(0, a))) ** 0.6 * (1 - t) ** 0.8
    add(patch(from, to, [{ rows: 6, y: (_, t) => y0 + (y1 - y0) * t }], hump), material)
    add(patch(from, to, [{ rows: 2, y: (_, t) => y0 - 0.0012 * t }], (a, t) => 1.002 + high * 0.86 * Math.sin(Math.PI * a) ** 0.6 * (1 - t)), trim, false)
  }
  for (const s of [-1, 1]) scoop(s * 5 - 2, s * 5 + 2, browAt + (top - browAt) * 0.42, browAt + (top - browAt) * 0.86, 0.05, second)
  // The chin's air intake: a dark slot with two bars.
  const mouth = (phi: number) => (chinAt + bottom(phi)) / 2
  add(patch(-5, 5, [{ rows: 3, y: (phi, t) => mouth(phi) + 0.0135 * Math.cos((phi / phiAt(5)) * Math.PI * 0.46) * (1 - 2 * t) }], 1.006), trim, false)
  for (const k of [-0.32, 0.32]) edge(across(-4, 4, (phi) => mouth(phi) + 0.0135 * k, 1.012), 0.0016, steel)
  for (const s of [-1, 1]) add(patch(s * 9 - 2, s * 9 + 2, [{ rows: 2, y: (phi, t) => mouth(phi) + 0.006 - 0.01 * t }], 1.007), trim, false)
  // A lip of a spoiler at the back, and the vents under it.
  const back = browAt + (top - browAt) * 0.3
  for (const [a, b] of [[half - 9, half], [-half, -half + 9]]) {
    add(patch(a, b, [{ rows: 6, y: (_, t) => back + 0.036 * (1 - t) }], (u, t) => 1.002 + (c.helmet === 'sport' ? 0.11 : 0.06) * t ** 1.6 * Math.sin(Math.PI * 0.5 * (a > 0 ? u : 1 - u)) ** 0.7), second)
    add(patch(a, b, [{ rows: 1, y: (_, t) => back - 0.004 * t }], (u, t) => 1.002 + (c.helmet === 'sport' ? 0.11 : 0.06) * (1 - t) * Math.sin(Math.PI * 0.5 * (a > 0 ? u : 1 - u)) ** 0.7), trim, false)
  }
  if (c.helmet === 'adventure') {
    // The peak: a long curved sun shade on two screws.
    const inner = across(-WINDOW + 1, WINDOW - 1, () => browAt + 0.026, 1.012), n = inner.length, rows = 6
    const position: number[] = [], index: number[] = []
    for (let k = 0; k <= rows; k++) inner.forEach((q, i) => {
      const t = k / rows, w = Math.sin((i / (n - 1)) * Math.PI)
      position.push(q.x * (1 - 0.16 * t), q.y + 0.03 * Math.sin(t * 1.9) + 0.012 * w * (1 - t * 0.6), q.z - 0.075 * t * w ** 0.7)
    })
    for (let k = 0; k < rows; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i; index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) }
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(position, 3))
    g.setIndex(index)
    g.computeVertexNormals()
    const peak = second.clone()
    peak.side = 2
    add(g, peak)
    for (const s of [-1, 1]) { const screw = add(new CylinderGeometry(0.009, 0.009, 0.007, 14), steel, false); screw.position.copy(inner[s < 0 ? 1 : n - 2]); screw.rotation.z = Math.PI / 2 }
  }
  return group
}

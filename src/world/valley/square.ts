// The life of Basantapur Durbar Square: sellers' mats and umbrellas, rickshaws, balloons, statues,
// animals, bollards, bins, boards, prayer flags and wires. The monuments are built in Blender; this
// is what stands about them. Where each thing stands is an estimate from the photos in references/,
// moved to the nearest open flagstones clear of roads and monuments, the same on every computer.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute, Group, InstancedMesh,
  LatheGeometry, LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { buildRider, sittingPose, walkingPose, type Pose } from '../../game/rider'
import { passerBy } from '../../game/people'
import type { Valley } from '../../shared/valley'
import { MAP } from '../map'
import { grain } from './stone'
import { thin, type Thin } from './thin'
import { townsfolk } from './townsfolk'

type Ring = [number, number][]
/** In metres from the valley middle */
export interface SquareData {
  paved: Ring[]
  landmarks: { clears: Ring[] }[]
  /** x, y, z, heading, size: where the guardians sit on their blocks */
  lions?: [number, number, number, number, number][]
  statues?: { bhairav?: [number, number, number, number] }
  /** Drawn from this near its middle, metres */
  reach?: number
}
type Collide = (vertices: Float32Array, indices: Uint32Array) => () => void

/** Spots wanted, x and z. Things are moved to the nearest free ground round them. */
const UMBRELLAS: Ring = [[-5668, -1500], [-5675, -1500], [-5682, -1500], [-5697, -1498], [-5705, -1503], [-5722, -1508], [-5664, -1600], [-5672, -1592], [-5748, -1560], [-5760, -1598], [-5805, -1560], [-5668, -1652]]
const MATS: Ring = [[-5672, -1508], [-5675.5, -1508.5], [-5679, -1509], [-5686, -1510], [-5689.5, -1510.5], [-5712, -1500], [-5716, -1501], [-5720, -1502], [-5680, -1493], [-5684, -1493], [-5688, -1493], [-5658, -1598], [-5704, -1496], [-5664, -1502]]
/** The benches stand in the Blender tile (scripts/blender/tile.py), so nothing is laid under them. */
const BENCHES: Ring = [[-5731, -1517], [-5724, -1516], [-5704, -1512], [-5697, -1511]]
const VEGETABLES: Ring = [[-5796, -1566], [-5800, -1554], [-5668, -1640]]
const RICKSHAWS: Ring = [[-5757, -1548], [-5761, -1549], [-5765, -1550], [-5656, -1520], [-5660, -1578]]
const BALLOONS: Ring = [[-5690, -1516], [-5752, -1566], [-5668, -1618]]
const BINS: Ring = [[-5663, -1515], [-5735, -1516], [-5756, -1555], [-5800, -1548], [-5670, -1572]]
const BOARDS: Ring = [[-5740, -1520], [-5763, -1560], [-5668, -1530]]
const DOGS: Ring = [[-5682, -1520], [-5764, -1572], [-5736, -1606], [-5662, -1662]]
const GOATS: Ring = [[-5806, -1544], [-5802, -1546]]
const SCOOTERS: Ring = [[-5656, -1508], [-5656, -1511], [-5815, -1556], [-5816, -1560]]
const GANESH: Ring = [[-5744, -1570], [-5672, -1666]]
const CHAITYA: Ring = [[-5752, -1580], [-5678, -1610]]
const SHRINE: Ring = [[-5796, -1538]]
/** Where people stand talking */
const TALKERS: Ring = [[-5676, -1515], [-5700, -1521], [-5729, -1508], [-5667, -1583], [-5757, -1570]]
/** Rows of wooden posts that keep cars off the flags: from, to */
const BOLLARDS: [number, number, number, number][] = [[-5658, -1492, -5658, -1526], [-5764, -1544, -5777, -1560], [-5722, -1520, -5750, -1526]]
/** Strings of prayer flags: from, to, height at the ends */
const FLAGS: [number, number, number, number, number][] = [[-5668, -1498, -5712, -1514, 6.5], [-5752, -1556, -5796, -1546, 7], [-5668, -1594, -5700, -1600, 7], [-5744, -1578, -5772, -1562, 6]]
/** Overhead wires: from, to */
const WIRES: [number, number, number, number][] = [[-5655, -1490, -5730, -1508], [-5730, -1508, -5800, -1540], [-5655, -1490, -5658, -1590], [-5658, -1590, -5668, -1668], [-5800, -1540, -5818, -1590]]

/** Where a square's things are wanted; each goes to the nearest open spot. */
export interface Layout {
  /** The middle, from the valley's middle */ at: [number, number]
  umbrellas: Ring; mats: Ring; benches: Ring; vegetables: Ring; rickshaws: Ring; balloons: Ring; bins: Ring; boards: Ring; dogs: Ring; goats: Ring; scooters: Ring; ganesh: Ring; chaitya: Ring; shrine: Ring; talkers: Ring
  bollards: [number, number, number, number][]; flags: [number, number, number, number, number][]; wires: [number, number, number, number][]
  /** Beside the temples: a trident with an offering table, racks of butter lamps, tall lights with loudspeakers */
  offerings?: Ring; lampstands?: Ring; lights?: Ring
  /** Taken already, by walls and monuments */ blocked?(x: number, z: number): boolean
}
const BASANTAPUR: Layout = {
  at: [-5715, -1565], umbrellas: UMBRELLAS, mats: MATS, benches: BENCHES, vegetables: VEGETABLES, rickshaws: RICKSHAWS, balloons: BALLOONS, bins: BINS, boards: BOARDS, dogs: DOGS, goats: GOATS, scooters: SCOOTERS,
  ganesh: GANESH, chaitya: CHAITYA, shrine: SHRINE, talkers: TALKERS, bollards: BOLLARDS, flags: FLAGS, wires: WIRES,
}

const hash = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) }
const inside = (ring: Ring, x: number, z: number) => ring.reduce((odd, a, i) => {
  const b = ring[(i + 1) % ring.length]
  return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd
}, false)

/** Finds open flagstones: the wanted spot, or the nearest one round it. */
export function openGround(data: Pick<SquareData, 'paved' | 'landmarks'>, roads: [number, number, number, number, number][], blocked?: Layout['blocked']) {
  const taken: [number, number, number][] = []
  const clears = data.landmarks.flatMap((l) => l.clears)
  // Only the roads about the square matter, out of however many are given.
  const xs = data.paved.flatMap((p) => p.map((q) => q[0])), zs = data.paved.flatMap((p) => p.map((q) => q[1]))
  const x0 = Math.min(...xs) - 30, x1 = Math.max(...xs) + 30, z0 = Math.min(...zs) - 30, z1 = Math.max(...zs) + 30
  const near = roads.filter(([ax, az, bx, bz]) => Math.max(ax, bx) > x0 && Math.min(ax, bx) < x1 && Math.max(az, bz) > z0 && Math.min(az, bz) < z1)
  const offRoad = (x: number, z: number, r: number) => near.every(([ax, az, bx, bz, half]) => {
    const dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    return Math.hypot(x - ax - dx * t, z - az - dz * t) > half + r + 0.5
  })
  // The cheap questions first.
  const free = (x: number, z: number, r: number) => taken.every(([a, b, s]) => Math.hypot(x - a, z - b) > r + s)
    && data.paved.some((p) => inside(p, x, z))
    && [0, 1, 2, 3, 4, 5, 6, 7].every((k) => !clears.some((c) => inside(c, x + Math.cos((k * Math.PI) / 4) * (r + 0.4), z + Math.sin((k * Math.PI) / 4) * (r + 0.4))))
    && offRoad(x, z, r)
    && !(blocked && (blocked(x, z) || [0, 1, 2, 3, 4, 5, 6, 7].some((k) => blocked(x + Math.cos((k * Math.PI) / 4) * r, z + Math.sin((k * Math.PI) / 4) * r))))
  const find = (x: number, z: number, r: number): [number, number] | null => {
    for (let ring = 0; ring <= 24; ring++) for (let k = 0; k < (ring ? 12 : 1); k++) {
      const a = k * (Math.PI / 6) + ring, px = x + Math.cos(a) * ring * 0.5, pz = z + Math.sin(a) * ring * 0.5
      if (free(px, pz, r)) { taken.push([px, pz, r]); return [px, pz] }
    }
    return null
  }
  /** Is something of the square's standing here? Mats are for walking round too. */
  const busy = (x: number, z: number) => taken.some(([a, b, s]) => Math.hypot(x - a, z - b) < s)
  return Object.assign(find, { busy })
}

/** A sheet of points, `across` by `along`, joined into one surface. */
function sheet(across: number, along: number, at: (u: number, v: number) => [number, number, number]) {
  const points: number[] = [], faces: number[] = []
  for (let j = 0; j <= along; j++) for (let i = 0; i <= across; i++) points.push(...at(i / across, j / along))
  for (let j = 0; j < along; j++) for (let i = 0; i < across; i++) {
    const a = j * (across + 1) + i, b = a + across + 1
    faces.push(a, a + 1, b, a + 1, b + 1, b)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((points.length / 3) * 2), 2))
  g.setIndex(faces)
  g.computeVertexNormals()
  return g
}

/** Turned goods and baskets: radius and height from the foot up. */
const turned = (profile: [number, number][], sides = 12) => new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), sides)
const WARES: [number, number][][] = [
  // bowl, butter lamp, water pot, hand bell, small stupa
  [[0, 0], [0.05, 0], [0.095, 0.035], [0.105, 0.075], [0.095, 0.075], [0.065, 0.03], [0, 0.022]],
  [[0, 0], [0.06, 0], [0.02, 0.02], [0.014, 0.085], [0.05, 0.11], [0.056, 0.135], [0, 0.125]],
  [[0, 0], [0.04, 0], [0.082, 0.05], [0.07, 0.115], [0.028, 0.15], [0.03, 0.19], [0.046, 0.205], [0, 0.2]],
  [[0, 0.004], [0.066, 0], [0.052, 0.03], [0.042, 0.085], [0.012, 0.105], [0.016, 0.16], [0, 0.168]],
  [[0, 0], [0.065, 0], [0.066, 0.025], [0.044, 0.03], [0.055, 0.075], [0.03, 0.11], [0.02, 0.12], [0.022, 0.14], [0.004, 0.2], [0, 0.2]],
]
const BRASS = ['#b8913c', '#8f6a2c', '#c9a557', '#7a5a34', '#9a7a52']

/** Many coloured shapes as one mesh. */
function shapes() {
  const parts: BufferGeometry[] = [], at = new Matrix4(), turn = new Quaternion(), euler = new Euler(0, 0, 0, 'YXZ'), color = new Color(), one = new Vector3(1, 1, 1), spot = new Vector3()
  /** `base` places a whole thing; x, y, z are within it. */
  const add = (g: BufferGeometry, base: Matrix4, colour: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    g.applyMatrix4(at.compose(spot.set(x, y, z), turn.setFromEuler(euler.set(rx, ry, rz)), one))
    // Laid flat along whichever way the face looks, at one repeat in 0.7 m.
    const p = g.getAttribute('position'), n3 = g.getAttribute('normal'), uv = g.getAttribute('uv')
    for (let i = 0; i < p.count; i++) {
      const flat = Math.abs(n3.getY(i)) > 0.7, side = Math.abs(n3.getX(i)) > Math.abs(n3.getZ(i))
      uv.setXY(i, (flat || !side ? p.getX(i) : p.getZ(i)) / 0.7, (flat ? p.getZ(i) : p.getY(i)) / 0.7)
    }
    color.set(colour)
    const n = g.getAttribute('position').count, c = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.set([color.r, color.g, color.b], i * 3)
    g.setAttribute('color', new BufferAttribute(c, 3))
    g.applyMatrix4(base)
    parts.push(g)
  }
  return {
    add,
    box: (base: Matrix4, colour: string, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rz = 0) => add(new BoxGeometry(w, h, d), base, colour, x, y, z, 0, ry, rz),
    rod: (base: Matrix4, colour: string, r: number, h: number, x: number, y: number, z: number, rx = 0, rz = 0, top = r) => add(new CylinderGeometry(top, r, h, 6), base, colour, x, y, z, rx, 0, rz),
    mesh(material: MeshStandardMaterial) {
      if (!parts.length) return null
      const g = mergeGeometries(parts)!
      parts.forEach((p) => p.dispose())
      const m = new Mesh(g, material)
      m.castShadow = m.receiveShadow = true
      return m
    },
  }
}

const CLOTH = ['#b3202a', '#1e5aa8', '#1f7a4a', '#e0a21c', '#7a2e86', '#d85a1a']
/** Cloth that has stood in the sun: what the sellers spread and shade themselves with. */
const FADED = ['#8e2f2c', '#2f4a68', '#55603a', '#a97c33', '#6d3f4e', '#a35a34']

/**
 * A layout for a square nobody has placed by hand: sellers along the walls, where the shade is, and the
 * rest in the open. Always the same for one outline. How many of each is an estimate from photographs.
 */
export function layoutOf(ring: Ring, blocked: (x: number, z: number) => boolean, many: { sellers: number; talkers: number; shrines?: number; rickshaws?: number; flags?: number; bollards?: Layout['bollards'] }): Layout {
  const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs)
  const edge: Ring = [], open: Ring = []
  for (let k = 0; k < 1500; k++) {
    const x = x0 + hash(k, 1.7) * (x1 - x0), z = z0 + hash(k, 5.3) * (z1 - z0)
    if (!inside(ring, x, z) || blocked(x, z)) continue
    const near = [0, 1, 2, 3, 4, 5, 6, 7].map((a) => [1.8, 3.4, 5].findIndex((d) => blocked(x + Math.cos((a * Math.PI) / 4) * d, z + Math.sin((a * Math.PI) / 4) * d)))
    if (near.some((n) => n === 0)) continue
    ;(near.some((n) => n > 0) ? edge : open).push([x, z])
  }
  const apart = (from: Ring, n: number, gap: number) => { const out: Ring = []; for (const q of from) { if (out.length >= n) break; if (out.every((o) => Math.hypot(o[0] - q[0], o[1] - q[1]) > gap)) { out.push(q); from.splice(from.indexOf(q), 1) } } return out }
  const flags: Layout['flags'] = []
  for (const a of open) { if (flags.length >= (many.flags ?? 2)) break; const b = open.find((q) => { const d = Math.hypot(a[0] - q[0], a[1] - q[1]); return d > 18 && d < 34 && flags.every((f) => Math.hypot(f[0] - q[0], f[1] - q[1]) > 12 && Math.hypot(f[0] - a[0], f[1] - a[1]) > 12) }); if (b) flags.push([a[0], a[1], b[0], b[1], 6.5]) }
  const n = many.sellers
  return {
    at: [(x0 + x1) / 2, (z0 + z1) / 2], blocked, benches: [], goats: [], wires: [], flags, bollards: many.bollards ?? [],
    umbrellas: apart([...edge], n, 5), mats: apart([...edge].reverse(), n, 5), vegetables: apart([...edge].slice(20), Math.ceil(n / 4), 8), bins: apart([...edge].slice(40), 3, 14), boards: apart([...edge].slice(60), 2, 20),
    rickshaws: apart([...open].reverse(), many.rickshaws ?? 0, 4), balloons: apart([...open].slice(8), n > 4 ? 2 : 1, 20), dogs: apart([...open].slice(30), 3, 14), scooters: apart([...edge].slice(80), many.rickshaws ? 2 : 0, 3),
    // Butter lamps and offerings belong to temples, not to parks and bus yards.
    offerings: many.shrines === 0 ? [] : apart([...edge].slice(30), n > 5 ? 2 : 1, 22), lampstands: many.shrines === 0 ? [] : apart([...edge].slice(55), 3, 16), lights: apart([...edge].slice(10), n > 5 ? 4 : 2, 26),
    ganesh: apart([...edge].slice(100), many.shrines ?? 1, 20), chaitya: apart([...open].slice(50), many.shrines ?? 1, 18), shrine: [], talkers: apart([...open].slice(14), many.talkers, 9),
  }
}

export function furnishSquare(valley: Valley, data: SquareData, collide: Collide, layout: Layout = BASANTAPUR) {
  const root = new Group()
  const middle = { x: valley.x + layout.at[0], z: valley.z + layout.at[1] }
  const roads: [number, number, number, number, number][] = []
  for (const c of MAP.net.chains) {
    if (!c.valley) continue
    for (let i = 1; i < c.points.length; i++) {
      const a = c.points[i - 1], b = c.points[i]
      if (Math.hypot(a[0] - middle.x, a[2] - middle.z) < 220) roads.push([a[0] - valley.x, a[2] - valley.z, b[0] - valley.x, b[2] - valley.z, c.half])
    }
  }
  const find = openGround(data, roads, layout.blocked)
  for (const [x, z] of layout.benches) find(x, z, 1.1)
  const solidAt: number[] = []
  const floor = (x: number, z: number) => valley.ground(valley.x + x, valley.z + z) + 0.06
  const place = (x: number, z: number, yaw: number, y = floor(x, z)) => new Matrix4().makeRotationY(yaw).setPosition(valley.x + x, y, valley.z + z)
  /** A box the bike and walkers cannot pass through. */
  const block = (base: Matrix4, w: number, h: number, d: number) => {
    const corner = (i: number) => new Vector3((i & 1 ? w : -w) / 2, i & 2 ? h : 0, (i & 4 ? d : -d) / 2).applyMatrix4(base)
    const faces = [0, 4, 6, 0, 6, 2, 1, 3, 7, 1, 7, 5, 0, 2, 3, 0, 3, 1, 4, 5, 7, 4, 7, 6, 2, 6, 7, 2, 7, 3]
    for (const i of faces) solidAt.push(...corner(i).toArray())
  }
  /** Each wanted spot that found room, with a heading that differs from spot to spot. */
  const each = (spots: Ring, room: number, make: (base: Matrix4, i: number, x: number, z: number) => void, yaw?: number) => spots.forEach(([wx, wz], i) => {
    const got = find(wx, wz, room)
    if (got) make(place(got[0], got[1], yaw === undefined ? hash(wx, wz) * Math.PI * 2 : yaw ? yaw + (hash(wx, wz) - 0.5) * 0.16 : 0), i, got[0], got[1])
  })

  const hard = shapes(), soft = shapes(), timber = shapes(), brass = shapes(), shade = shapes(), shine = shapes()
  const weave = grain('weave'), wood = grain('wood')
  const plain = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })
  const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.95, map: weave, side: DoubleSide })
  // Umbrella cloth, which is left out where it would fill the lens of the camera passing under it.
  const canopy = cloth.clone()
  canopy.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (length(vViewPosition) < 2.8) discard;')
  }
  // Balloon skin and fresh paint, which catch the sky.
  const glossy = new MeshStandardMaterial({ vertexColors: true, roughness: 0.18, envMapIntensity: 1.5 })
  const wooden = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, map: wood })
  const metal = new MeshStandardMaterial({ vertexColors: true, roughness: 0.34, metalness: 0.75, envMapIntensity: 1.4, side: DoubleSide })
  const ware = (at: Matrix4, kind: number, tone: number, x: number, y: number, z: number, s = 1) => brass.add(turned(WARES[kind % WARES.length]).scale(s, s, s), at, BRASS[tone % BRASS.length], x, y, z)
  /** A round basket heaped with marigolds, fruit or beads. */
  const basket = (at: Matrix4, x: number, y: number, z: number, r: number, goods: string[]) => {
    soft.add(turned([[0, 0], [r * 0.7, 0], [r, r * 0.55], [r * 1.06, r * 0.6], [r * 0.93, r * 0.6], [r * 0.66, r * 0.12], [0, r * 0.12]], 16), at, '#b08a52', x, y, z)
    for (let k = 0; k < 26; k++) {
      const a = k * 2.39996, out = r * 0.82 * Math.sqrt((k + 0.5) / 26)
      hard.add(new SphereGeometry(r * 0.2, 7, 5), at, goods[k % goods.length], x + Math.cos(a) * out, y + r * (0.68 - out / r * 0.3), z + Math.sin(a) * out)
    }
  }
  const props = new Map<string, Matrix4[]>()
  const prop = (name: string, base: Matrix4) => (props.get(name) ?? props.set(name, []).get(name)!).push(base)
  const lift = (base: Matrix4, x: number, y: number, z: number, s = 1, ry = 0) => base.clone().multiply(new Matrix4().makeRotationY(ry).scale(new Vector3(s, s, s)).setPosition(x, y, z))

  /** Where the stalls and cloths really landed, which is where their sellers stand. */
  const stalls: Ring = [], cloths: Ring = []
  // A seller under an umbrella: a sagging canopy on ribs, and a draped table of wares.
  each(layout.umbrellas, 1.3, (at, i, x, z) => {
    stalls.push([x, z])
    const colour = FADED[i % FADED.length], pale = i % 3 ? colour : '#d8cfb8'
    timber.rod(at, '#7a5a3c', 0.028, 2.45, 0, 1.22, -0.55)
    hard.rod(at, '#4a4a48', 0.16, 0.08, 0, 0.04, -0.55)
    hard.add(new SphereGeometry(0.05, 8, 6), at, '#3a2a20', 0, 2.5, -0.55)
    const R = 1.2
    for (let k = 0; k < 8; k++) {
      const rim = (u: number, out: number): [number, number, number] => {
        const a = ((k + u) * Math.PI) / 4
        // Ribs straight out; the cloth bellies down between them.
        const r = R * out * (1 - 0.05 * Math.sin(u * Math.PI) * out)
        return [Math.cos(a) * r, 2.47 - 0.42 * out ** 1.6 - 0.07 * Math.sin(u * Math.PI) * out, Math.sin(a) * r - 0.55]
      }
      shade.add(sheet(4, 4, (u, v) => rim(u, v)), at, k % 2 ? pale : colour)
      // The scalloped edge that hangs from the rim.
      shade.add(sheet(6, 1, (u, v) => { const [x, y, z] = rim(u, 1); return [x, y - v * (0.09 + 0.05 * Math.abs(Math.sin(u * Math.PI * 3))), z] }), at, k % 2 ? colour : pale)
      const a = (k * Math.PI) / 4
      shade.add(new CylinderGeometry(0.008, 0.008, 0.78, 4), at, '#6a5038', Math.cos(a) * 0.34, 2.14, Math.sin(a) * 0.34 - 0.55, 0, -a, 1.12)
    }
    for (const x of [-0.62, 0.62]) for (const z of [-0.32, 0.32]) timber.box(at, '#6b4a30', 0.06, 0.74, 0.06, x, 0.37, z)
    timber.box(at, '#8a6240', 1.4, 0.05, 0.78, 0, 0.765, 0)
    // The cloth hangs in folds round the front and sides.
    const skirt = FADED[(i + 2) % FADED.length]
    const hang = (ax: number, az: number, bx: number, bz: number) => soft.add(sheet(24, 3, (u, v) => {
      const fold = 0.035 * v * Math.sin(u * Math.PI * 14 + i)
      const nx = bz - az, nz = ax - bx, len = Math.hypot(nx, nz)
      return [ax + (bx - ax) * u + (nx / len) * fold, 0.79 - v * 0.46, az + (bz - az) * u + (nz / len) * fold]
    }), at, skirt)
    hang(-0.71, 0.4, 0.71, 0.4)
    hang(0.71, 0.4, 0.71, -0.4)
    hang(-0.71, -0.4, -0.71, 0.4)
    // Brass at one end, a basket at the other, small boxes between.
    for (let k = 0; k < 8; k++) ware(at, k + i, k + i * 3, -0.56 + (k % 4) * 0.19, 0.79, k < 4 ? -0.18 : 0.16, 0.85 + hash(i, k) * 0.25)
    basket(at, 0.42, 0.79, 0.04, 0.22, i % 2 ? ['#d88a1c', '#e0a52a', '#c96f14'] : ['#9c2f26', '#b8862f', '#5f7a35'])
    for (let k = 0; k < 3; k++) timber.box(at, ['#7a4a2a', '#8a2f24', '#5a3a24'][k], 0.14, 0.07, 0.1, 0.18, 0.825 + k * 0.001, -0.26 + k * 0.2, (hash(i, k + 9) - 0.5) * 0.5)
    block(at, 1.4, 1, 0.8)
  }, 0.1)
  // Wares laid out in rows on a bordered cloth on the ground, the way the square's curio sellers do.
  each(layout.mats, 1.2, (base, i, x, z) => {
    cloths.push([x, z])
    // Proud of the paving, which is not quite level under a whole cloth.
    const at = lift(base, 0, 0.05, 0)
    const colour = FADED[(i * 5) % FADED.length]
    soft.box(at, '#c9a86a', 1.8, 0.016, 1.3, 0, 0.008, 0)
    soft.box(at, colour, 1.68, 0.024, 1.18, 0, 0.012, 0)
    for (const x of [-0.92, 0.92]) for (let k = 0; k < 22; k++) soft.box(at, '#c9a86a', 0.07, 0.008, 0.016, x, 0.006, -0.62 + k * 0.059, (hash(k, i) - 0.5) * 0.5)
    // Brass in two neat ranks, then folded shawls, coils of beads and boxes.
    for (let k = 0; k < 14; k++) ware(at, (k % 7) % WARES.length + (i % 2), k + i, -0.68 + (k % 7) * 0.226, 0.024, k < 7 ? -0.4 : -0.14, 0.9 + hash(k, i) * 0.2)
    for (let k = 0; k < 3; k++) for (let n = 0; n < 3; n++) soft.box(at, FADED[(i + k * 2 + n) % FADED.length], 0.3, 0.028, 0.22, -0.56 + k * 0.34, 0.038 + n * 0.029, 0.25, (hash(k, n + i) - 0.5) * 0.12)
    for (let k = 0; k < 6; k++) hard.add(new TorusGeometry(0.075, 0.012, 5, 22), at, ['#7a2620', '#2f6a66', '#c7b58a', '#4a2e1c'][(k + i) % 4], 0.42 + (k % 3) * 0.17, 0.035, 0.16 + Math.floor(k / 3) * 0.19, Math.PI / 2)
    for (let k = 0; k < 3; k++) timber.box(at, '#6e4426', 0.16, 0.09, 0.12, 0.46 + k * 0.16, 0.07, 0.49)
  }, 0.1)
  each(layout.vegetables, 1.2, (base, i) => {
    const at = lift(base, 0, 0.05, 0)
    soft.box(at, '#8a7350', 1.9, 0.02, 1.4, 0, 0.01, 0)
    for (let k = 0; k < 4; k++) {
      const x = k % 2 ? 0.45 : -0.45, z = k < 2 ? -0.32 : 0.32
      soft.add(turned([[0, 0], [0.26, 0], [0.38, 0.17], [0.42, 0.19], [0.35, 0.19], [0.24, 0.05], [0, 0.05]], 18), at, '#b08a52', x, 0.02, z)
      prop('produce', lift(at, x, 0.14, z, 0.52, k * 1.7 + i))
    }
    block(at, 1.8, 0.4, 1.3)
  })
  // A pedal rickshaw: two wheels behind, one in front, a red seat under a folding hood.
  each(layout.rickshaws, 1.4, (at) => {
    const wheel = (x: number, z: number, r: number) => {
      hard.add(new TorusGeometry(r, 0.035, 6, 20), at, '#1c1c1e', x, r, z, 0, Math.PI / 2)
      for (let k = 0; k < 4; k++) hard.add(new BoxGeometry(0.012, r * 1.9, 0.012), at, '#c8c8c8', x, r, z, (k * Math.PI) / 4)
    }
    wheel(-0.52, -0.55, 0.36)
    wheel(0.52, -0.55, 0.36)
    wheel(0, 0.95, 0.34)
    soft.box(at, '#9a1f22', 1.0, 0.12, 0.55, 0, 0.72, -0.55)
    soft.box(at, '#c0262a', 1.0, 0.62, 0.1, 0, 1.08, -0.86)
    for (const x of [-0.52, 0.52]) {
      hard.box(at, '#e0a21c', 0.06, 0.32, 0.6, x, 0.88, -0.55)
      hard.rod(at, '#1e5aa8', 0.025, 0.75, x * 0.9, 1.5, -0.9)
    }
    // The hood, in slats of two colours.
    for (let k = 0; k < 6; k++) {
      const a = -0.2 + k * 0.36
      soft.add(new BoxGeometry(1.06, 0.02, 0.2), at, k % 2 ? '#c0262a' : '#e0a21c', 0, 1.72 + Math.sin(a) * 0.3, -0.62 - Math.cos(a) * 0.3, a - Math.PI / 2)
    }
    hard.rod(at, '#1e5aa8', 0.035, 1.35, 0, 0.55, 0.2, Math.PI / 2 - 0.12)
    hard.rod(at, '#1e5aa8', 0.035, 0.75, 0, 0.66, 0.82, 0.28)
    hard.box(at, '#1c1c1e', 0.55, 0.04, 0.04, 0, 1.05, 0.74)
    hard.box(at, '#2a1c14', 0.2, 0.09, 0.3, 0, 0.92, 0.3)
    block(at, 1.2, 1.5, 2.1)
  })
  each(layout.offerings ?? [], 1.7, (at) => {
    // The trident, gilt, on a stepped and moulded block of stone.
    const stone = '#a39c8e', x = -1
    for (const [w, y, h] of [[0.86, 0, 0.14], [0.66, 0.14, 0.1], [0.56, 0.24, 0.3], [0.68, 0.54, 0.07], [0.8, 0.61, 0.08]]) hard.box(at, stone, w, h, w, x, y + h / 2, 0)
    for (const a of [0, 1, 2, 3]) hard.add(new BoxGeometry(0.3, 0.16, 0.03).translate(0, 0, 0.285).rotateY((a * Math.PI) / 2), at, '#8b8477', x, 0.39, 0)
    brass.add(turned([[0.15, 0], [0.17, 0.05], [0.07, 0.12], [0.1, 0.18], [0.03, 0.25]], 14), at, '#d9a63a', x, 0.69, 0)
    brass.rod(at, '#d9a63a', 0.026, 2.1, x, 1.85, 0)
    brass.add(new SphereGeometry(0.075, 12, 8), at, '#d9a63a', x, 2.55, 0)
    for (const side of [-1, 1]) {
      brass.add(new TorusGeometry(0.2, 0.022, 6, 14, Math.PI / 2).rotateZ(side > 0 ? -Math.PI / 2 : Math.PI), at, '#d9a63a', x, 3.0, 0)
      brass.rod(at, '#d9a63a', 0.02, 0.34, x + side * 0.2, 3.15, 0, 0, side * -0.1, 0.004)
    }
    brass.rod(at, '#d9a63a', 0.024, 0.66, x, 3.14, 0, 0, 0, 0.004)
    soft.add(sheet(6, 6, (u, v) => [x + 0.02 + u * 0.24 + Math.sin(v * 7) * 0.02, 2.42 - v * 0.7, Math.sin(u * 7 + v * 3) * 0.045]), at, '#b3202a')
    soft.add(new TorusGeometry(0.09, 0.03, 6, 16), at, '#e08a18', x, 2.46, 0.02, 0.3)
    // The table under its red cloth with a gold hem, and what has been brought.
    const cloth = (ax: number, az: number, bx: number, bz: number) => {
      const nx = bz - az, nz = ax - bx, len = Math.hypot(nx, nz)
      const hem = (top: number, low: number, out: number) => sheet(26, 2, (u, v) => { const fold = out + 0.03 * Math.sin(u * Math.PI * 12); return [ax + (bx - ax) * u + (nx / len) * fold, top + (low - top) * v, az + (bz - az) * u + (nz / len) * fold] })
      soft.add(hem(0.72, 0.06, 0), at, '#b01822')
      soft.add(hem(0.2, 0.1, 0.006), at, '#dba528')
    }
    cloth(-0.4, 0.36, 1.3, 0.36); cloth(1.3, 0.36, 1.3, -0.36); cloth(-0.4, -0.36, -0.4, 0.36); cloth(1.3, -0.36, -0.4, -0.36)
    soft.box(at, '#b01822', 1.7, 0.03, 0.72, 0.45, 0.715, 0)
    basket(at, -0.05, 0.73, 0, 0.2, ['#e08a18', '#f0b02a', '#d8701a'])
    basket(at, 0.95, 0.73, 0.02, 0.18, ['#c03a2a', '#d8b04a', '#6a8a3a'])
    for (let k = 0; k < 5; k++) ware(at, k, k * 2, 0.24 + k * 0.12, 0.73, k % 2 ? -0.14 : 0.12, 0.95)
    block(lift(at, 0.45, 0, 0), 1.7, 1, 0.76)
    block(lift(at, x, 0, 0), 0.86, 1.6, 0.86)
  })
  // An iron rack of butter lamps on a stone slab.
  each(layout.lampstands ?? [], 1, (at) => {
    hard.box(at, '#8f8a7e', 1.5, 0.16, 0.8, 0, 0.08, 0)
    for (const x of [-0.6, 0.6]) for (const z of [-0.24, 0.24]) hard.rod(at, '#26221f', 0.018, 0.6, x, 0.44, z)
    for (const [y, z] of [[0.52, 0.24], [0.62, 0], [0.72, -0.24]]) {
      hard.box(at, '#26221f', 1.26, 0.03, 0.14, 0, y, z)
      for (let k = 0; k < 9; k++) {
        brass.add(turned([[0.02, 0], [0.015, 0.03], [0.045, 0.06], [0.036, 0.058], [0, 0.045]], 8), at, '#c8922e', -0.56 + k * 0.14, y + 0.015, z)
        if (hash(k, y) < 0.6) shine.add(new ConeGeometry(0.009, 0.045, 5), at, '#ffc75a', -0.56 + k * 0.14, y + 0.09, z)
      }
    }
    block(at, 1.4, 0.9, 0.7)
  })
  // A tall grey light with a pair of loudspeakers.
  each(layout.lights ?? [], 0.5, (at) => {
    hard.box(at, '#a8a195', 0.42, 0.24, 0.42, 0, 0.12, 0)
    hard.rod(at, '#8b9094', 0.075, 6.4, 0, 3.4, 0, 0, 0, 0.05)
    hard.rod(at, '#8b9094', 0.03, 1.3, 0, 6.55, 0.6, Math.PI / 2 - 0.12)
    hard.box(at, '#5d6266', 0.2, 0.09, 0.5, 0, 6.6, 1.3)
    shine.box(at, '#f4efdc', 0.15, 0.02, 0.36, 0, 6.545, 1.3)
    for (const side of [-1, 1]) hard.add(new CylinderGeometry(0.2, 0.05, 0.36, 12).rotateZ(-side * Math.PI / 2), at, '#c9ccca', side * 0.3, 5.1, 0)
    hard.box(at, '#7a7f83', 0.24, 0.36, 0.16, 0, 1.7, 0.1)
    block(at, 0.4, 3, 0.4)
  })
  each(layout.balloons, 0.7, (at, i) => {
    hard.rod(at, '#8a6a44', 0.025, 2.4, 0, 1.2, 0)
    hard.box(at, '#5c3826', 0.4, 0.05, 0.4, 0, 0.03, 0)
    for (let k = 0; k < 14; k++) {
      const a = k * 2.39996, r = 0.34 * Math.sqrt((k + 0.5) / 14)
      const x = Math.cos(a) * r * 1.6, y = 2.5 + (1 - r * 2) * 0.4 + hash(k, i) * 0.2, z = Math.sin(a) * r * 1.6
      shine.add(new SphereGeometry(0.125 + hash(i, k) * 0.035, 14, 10).scale(1, 1.25, 1), at, CLOTH[(k + i) % CLOTH.length], x, y, z)
      // The knot, and the string down to the pole.
      shine.add(new ConeGeometry(0.025, 0.05, 6), at, CLOTH[(k + i) % CLOTH.length], x, y - 0.18, z)
      const fall = new Vector3(-x, 2.05 - (y - 0.18), -z), length = fall.length()
      const thread = new CylinderGeometry(0.0035, 0.0035, length, 3)
      thread.applyQuaternion(new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), fall.normalize()))
      hard.add(thread, at, '#d8d4c8', x / 2, (y - 0.18 + 2.05) / 2, z / 2)
    }
    block(at, 0.3, 2, 0.3)
  })
  each(layout.bins, 0.8, (at) => {
    for (const [x, colour] of [[-0.3, '#1f7a4a'], [0.3, '#b3202a']] as const) {
      shine.add(new CylinderGeometry(0.23, 0.19, 0.68, 18), at, colour, x, 0.5, 0)
      for (const y of [0.27, 0.52, 0.74]) brass.add(new TorusGeometry(0.2 + (y - 0.16) * 0.058, 0.011, 5, 22), at, '#8a8d92', x, y, 0, Math.PI / 2)
      shine.add(turned([[0.25, 0], [0.24, 0.035], [0.14, 0.1], [0.03, 0.125], [0, 0.125]], 18), at, colour, x, 0.84, 0)
      hard.box(at, '#14161a', 0.16, 0.07, 0.02, x, 0.67, 0.222)
      hard.rod(at, '#22252a', 0.02, 0.95, x, 0.48, -0.27)
    }
    block(at, 1.1, 0.9, 0.5)
  })
  each(layout.boards, 0.9, (at) => {
    for (const x of [-0.55, 0.55]) hard.box(at, '#4a2e1e', 0.09, 2.0, 0.09, x, 1, 0)
    hard.box(at, '#5c3826', 1.2, 0.85, 0.07, 0, 1.4, 0)
    hard.box(at, '#e8e0cc', 1.02, 0.68, 0.02, 0, 1.4, 0.045)
    // Lines of writing, too small to read from the saddle.
    for (let k = 0; k < 7; k++) hard.box(at, '#4a4038', 0.82 - (k % 3) * 0.12, 0.025, 0.005, 0, 1.64 - k * 0.075, 0.058)
    hard.box(at, '#8f3a2a', 1.34, 0.06, 0.28, 0, 1.9, 0)
    block(at, 1.3, 2, 0.2)
  })
  for (const [ax, az, bx, bz] of layout.bollards) {
    const n = Math.floor(Math.hypot(bx - ax, bz - az) / 2.6)
    for (let k = 0; k <= n; k++) {
      const got = find(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, 0.15)
      if (!got) continue
      const at = place(got[0], got[1], 0)
      hard.box(at, '#a8a195', 0.34, 0.16, 0.34, 0, 0.07, 0)
      timber.box(at, '#5a3222', 0.17, 0.8, 0.17, 0, 0.5, 0)
      hard.box(at, '#2a1a14', 0.185, 0.04, 0.185, 0, 0.8, 0)
      timber.add(new CylinderGeometry(0.01, 0.125, 0.12, 4).rotateY(Math.PI / 4), at, '#5a3222', 0, 0.96, 0)
      block(at, 0.2, 0.9, 0.2)
    }
  }
  const wires: number[] = []
  /** A slender pole for flags and wires, and where its top is. */
  const posts = new Map<string, Vector3 | null>()
  const post = (x: number, z: number, height: number) => {
    const key = `${x},${z},${height}`
    if (!posts.has(key)) {
      const got = find(x, z, 0.3)
      if (got) {
        const at = place(got[0], got[1], 0)
        hard.rod(at, '#6a6e74', 0.09, height, 0, height / 2, 0, 0, 0, 0.05)
        block(at, 0.24, 3, 0.24)
        posts.set(key, new Vector3(0, height, 0).applyMatrix4(at))
      } else posts.set(key, null)
    }
    return posts.get(key)!
  }
  const hang = (a: Vector3, b: Vector3, sag: number, t: number) => a.clone().lerp(b, t).setY(a.y + (b.y - a.y) * t - sag * 4 * t * (1 - t))
  const line = (a: Vector3, b: Vector3, sag: number) => {
    for (let k = 0; k < 16; k++) wires.push(...hang(a, b, sag, k / 16).toArray(), ...hang(a, b, sag, (k + 1) / 16).toArray())
  }
  for (const [ax, az, bx, bz, h] of layout.flags) {
    const a = post(ax, az, h), b = post(bx, bz, h)
    if (!a || !b) continue
    const sag = 0.9, n = Math.floor(a.distanceTo(b) / 0.42), yaw = Math.atan2(-(b.z - a.z), b.x - a.x)
    line(a, b, sag)
    for (let k = 1; k < n; k++) {
      const p = hang(a, b, sag, k / n)
      soft.box(new Matrix4().makeRotationY(yaw).setPosition(p), ['#1e5aa8', '#f1ede0', '#b3202a', '#1f7a4a', '#e8b818'][k % 5], 0.3, 0.32, 0.004, 0, -0.18, 0, 0, (hash(k, h) - 0.5) * 0.25)
    }
  }
  for (const [ax, az, bx, bz] of layout.wires) {
    const a = post(ax, az, 7.5), b = post(bx, bz, 7.5)
    if (a && b) for (const drop of [0, 0.25, 0.55]) line(a.clone().setY(a.y - drop), b.clone().setY(b.y - drop), 0.5 + drop * 0.4)
  }

  // ---- the scanned models ----
  each(layout.dogs, 0.6, (at) => prop('dingo', at))
  each(layout.goats, 0.7, (at) => prop('goat', at))
  each(layout.scooters, 0.9, (at) => { prop('scooter', at); block(at, 0.6, 1, 1.8) }, Math.PI / 2)
  each(layout.ganesh, 0.9, (at) => {
    hard.box(at, '#8f4a32', 1.1, 0.5, 0.9, 0, 0.25, 0)
    hard.box(at, '#b9bcc0', 1.2, 0.08, 1.0, 0, 0.54, 0)
    prop('ganesh', lift(at, 0, 0.58, 0))
    block(at, 1.1, 1.5, 0.9)
  })
  each(layout.chaitya, 1.4, (at) => { prop('chaitya', at); block(at, 1.7, 2.2, 1.7) })
  each(layout.shrine, 1.5, (at) => { prop('shrine', at); block(at, 1.9, 2.4, 1.9) }, 0)
  // The guardians face the way their plinth does; the model looks along its own x.
  for (const [x, y, z, yaw, size] of data.lions ?? []) prop('lion', new Matrix4().makeRotationY(yaw - Math.PI / 2).scale(new Vector3(size, size, size)).setPosition(valley.x + x, valley.y + y, valley.z + z))
  const bhairav = data.statues?.bhairav
  if (bhairav) prop('bhairav', new Matrix4().makeRotationY(bhairav[3]).scale(new Vector3(1.35, 1.35, 1.35)).setPosition(valley.x + bhairav[0], valley.y + bhairav[1], valley.z + bhairav[2]))

  // The people: sellers behind their things, and others stopped to talk.
  const folk: { rider: ReturnType<typeof buildRider>; pose: (now: number) => void; /** What throws a shadow, and whether it does now: only near by, for a person is ten thousand triangles */ cast: Mesh[]; shaded: boolean }[] = []
  let count = 0
  const person = (x: number, z: number, yaw: number, pose: (now: number, seed: number) => Pose) => {
    const rider = buildRider(townsfolk(count)), seed = count++ * 1.9
    rider.setHelmet(false)
    passerBy(rider)
    rider.group.position.set(valley.x + x, floor(x, z), valley.z + z)
    rider.group.rotation.y = yaw
    const again = (now: number) => rider.pose(pose(now, seed))
    again(0)
    root.add(rider.group)
    block(place(x, z, yaw), 0.42, 1.5, 0.42)
    const cast: Mesh[] = []
    rider.group.traverse((o) => { if (o instanceof Mesh && o.castShadow) cast.push(o) })
    folk.push({ rider, pose: again, cast, shaded: true })
  }
  /** Standing at ease: the head turns, and now and then a hand comes up to make a point. */
  const standing = (now: number, seed: number) => {
    const p = walkingPose(0, 0)
    p.turn = Math.sin(now * 0.4 + seed) * 0.45
    const up = Math.max(0, Math.sin(now * 0.7 + seed * 2) - 0.55) * 2.2
    p.hands[1].y += up * 0.28
    p.hands[1].z -= up * 0.2
    return p
  }
  const seated = (now: number, seed: number) => {
    const p = sittingPose(0, false)
    // Hands resting on the knees; the pose is otherwise one for eating.
    p.hands[0].set(-0.13, 0.62, -0.27)
    p.hands[1].set(0.13, 0.62, -0.27)
    p.turn = Math.sin(now * 0.3 + seed) * 0.5
    return p
  }
  /** A spot in the frame of a stall or cloth: the rows all head the same way, near enough. */
  const beside = (x: number, z: number, dx: number, dz: number): [number, number] => [x + dx * Math.cos(0.1) + dz * Math.sin(0.1), z - dx * Math.sin(0.1) + dz * Math.cos(0.1)]
  // Those with cloths sit behind them on low stools; those with tables stand.
  for (const [x, z] of cloths.slice(0, 7)) {
    const [px, pz] = beside(x, z, 0.1, -1.02), at = place(px, pz, 0.1 + Math.PI)
    timber.box(at, '#8a6240', 0.36, 0.05, 0.3, 0, 0.47, 0.04)
    for (const lx of [-0.14, 0.14]) for (const lz of [-0.07, 0.15]) timber.box(at, '#6b4a30', 0.045, 0.46, 0.045, lx, 0.23, lz)
    person(px, pz, 0.1 + Math.PI, seated)
  }
  for (const [x, z] of stalls.slice(0, 5)) person(...beside(x, z, 0.38, -0.78), 0.1 + Math.PI, standing)
  layout.talkers.forEach(([x, z], group) => {
    const got = find(x, z, 0.9)
    if (!got) return
    const size = 2 + (group % 2)
    for (let k = 0; k < size; k++) {
      const a = (k / size) * Math.PI * 2 + group * 1.3
      // Facing the middle of the group: the people's noses point along -z.
      person(got[0] + Math.sin(a) * 0.55, got[1] + Math.cos(a) * 0.55, a, standing)
    }
  })

  const meshes = [hard.mesh(plain), soft.mesh(cloth), timber.mesh(wooden), brass.mesh(metal), shade.mesh(canopy), shine.mesh(glossy)]
  if (meshes[3]) meshes[3].castShadow = false // small wares
  meshes.forEach((m) => m && root.add(m))
  const string = new LineBasicMaterial({ color: '#1a1a1a' })
  const lines = new BufferGeometry()
  lines.setAttribute('position', new Float32BufferAttribute(wires, 3))
  root.add(new LineSegments(lines, string))

  const thins: Thin[] = []
  /** A copy whose numbers are ordinary ones, not squeezed into small whole numbers. */
  const loose = (g: BufferGeometry) => {
    const out = new BufferGeometry()
    for (const name of ['position', 'normal', 'uv']) {
      const a = g.getAttribute(name)
      if (!a) continue
      const list = new Float32Array(a.count * a.itemSize)
      for (let i = 0; i < a.count; i++) for (let k = 0; k < a.itemSize; k++) list[i * a.itemSize + k] = a.getComponent(i, k)
      out.setAttribute(name, new BufferAttribute(list, a.itemSize))
    }
    out.setIndex(g.getIndex())
    return out
  }

  let gone = false, fetched = false
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  /** The scanned models are only fetched once the rider comes this way. */
  const fetchProps = () => {
    fetched = true
    for (const [name, at] of props) {
      // The lighter shape for further off; the smallest props have none.
      const light = loader.loadAsync(`/models/props/${name}.far.glb`).catch(() => null)
      void loader.loadAsync(`/models/props/${name}.glb`).then(async (gltf) => {
        const afar: Mesh[] = []
        ;(await light)?.scene.traverse((o) => { if (o instanceof Mesh) afar.push(o) })
        if (gone) return
        let part = 0
        gltf.scene.updateMatrixWorld(true)
        const matrix = new Matrix4()
        gltf.scene.traverse((o) => {
          if (!(o instanceof Mesh)) return
          const mesh = new InstancedMesh(o.geometry, o.material, at.length)
          at.forEach((base, i) => mesh.setMatrixAt(i, matrix.multiplyMatrices(base, o.matrixWorld)))
          const simple = afar[part++]
          mesh.computeBoundingSphere()
          mesh.castShadow = mesh.receiveShadow = true
          root.add(mesh)
          if (!simple) return
          // Packed on its own scale, so it stands by its own measure: bake that into the shape.
          simple.updateWorldMatrix(true, false)
          const shape = loose(simple.geometry).applyMatrix4(simple.matrixWorld).applyMatrix4(matrix.copy(o.matrixWorld).invert())
          const far = new InstancedMesh(shape, o.material, at.length)
          far.boundingSphere = mesh.boundingSphere
          far.castShadow = far.receiveShadow = true
          root.add(far)
          thins.push(thin(mesh, Infinity, far, 18))
        })
      }).catch(() => {})
    }
  }

  let free: (() => void) | null = null
  return {
    root,
    busy: (x: number, z: number) => find.busy(x - valley.x, z - valley.z),
    update(x: number, z: number) {
      const away = Math.hypot(x - middle.x, z - middle.z)
      root.visible = away < (data.reach ?? 320)
      if (!fetched && away < 400) fetchProps()
      if (root.visible) for (const t of thins) t.update(x, z)
      // Too small a detail to draw from across the square.
      const now = performance.now() / 1000
      for (const one of folk) {
        const { rider, pose } = one
        const far = Math.hypot(x - rider.group.position.x, z - rider.group.position.z)
        rider.group.visible = far < (data.reach ? 45 : 60)
        const near = far < (data.reach ? 12 : 24)
        if (one.shaded !== near) { one.shaded = near; for (const m of one.cast) m.castShadow = one.shaded }
        if (far < 22) pose(now)
      }
      if (!free && away < 240 && solidAt.length) free = collide(new Float32Array(solidAt), Uint32Array.from({ length: solidAt.length / 3 }, (_, i) => i))
      else if (free && away > 320) { free(); free = null }
    },
    dispose() {
      gone = true
      free?.()
      root.traverse((o) => {
        if (o instanceof InstancedMesh) o.dispose()
        if (o instanceof Mesh || o instanceof LineSegments) o.geometry.dispose()
      })
      for (const m of [plain, cloth, canopy, glossy, wooden, metal, string]) m.dispose()
      weave.dispose()
      wood.dispose()
      root.removeFromParent()
    },
  }
}

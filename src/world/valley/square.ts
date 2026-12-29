// The life of Basantapur Durbar Square: sellers' mats and umbrellas, rickshaws, balloons, statues,
// animals, bollards, bins, boards, prayer flags and wires. The monuments are built in Blender; this
// is what stands about them. Where each thing stands is an estimate from the photos in references/,
// moved to the nearest open flagstones clear of roads and monuments, the same on every computer.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute, Group, InstancedMesh,
  LineBasicMaterial, LineSegments, Matrix4, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { CHARACTERS } from '../../config/characters'
import { buildRider, walkingPose } from '../../game/rider'
import type { Valley } from '../../shared/valley'
import { MAP } from '../map'

type Ring = [number, number][]
/** In metres from the valley middle */
export interface SquareData {
  paved: Ring[]
  landmarks: { clears: Ring[] }[]
  /** x, y, z, heading, size: where the guardians sit on their blocks */
  lions?: [number, number, number, number, number][]
  statues?: { bhairav?: [number, number, number, number] }
}
type Collide = (vertices: Float32Array, indices: Uint32Array) => () => void

/** Spots wanted, x and z. Things are moved to the nearest free ground round them. */
const UMBRELLAS: Ring = [[-5668, -1500], [-5676, -1497], [-5684, -1502], [-5697, -1498], [-5706, -1504], [-5722, -1508], [-5664, -1600], [-5672, -1590], [-5748, -1560], [-5760, -1598], [-5805, -1560], [-5668, -1652], [-5671, -1513], [-5694, -1512], [-5715, -1496], [-5662, -1508], [-5688, -1497]]
const MATS: Ring = [[-5672, -1508], [-5678, -1510], [-5686, -1510], [-5692, -1505], [-5700, -1508], [-5712, -1500], [-5718, -1502], [-5728, -1512], [-5680, -1494], [-5668, -1492], [-5690, -1493], [-5658, -1598], [-5674, -1503], [-5682, -1504], [-5704, -1496], [-5710, -1511], [-5664, -1502], [-5696, -1512], [-5722, -1497], [-5666, -1514]]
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
/** Rows of wooden posts that keep cars off the flags: from, to */
const BOLLARDS: [number, number, number, number][] = [[-5658, -1492, -5658, -1526], [-5764, -1544, -5777, -1560], [-5722, -1520, -5750, -1526]]
/** Strings of prayer flags: from, to, height at the ends */
const FLAGS: [number, number, number, number, number][] = [[-5668, -1498, -5712, -1514, 6.5], [-5752, -1556, -5796, -1546, 7], [-5668, -1594, -5700, -1600, 7], [-5744, -1578, -5772, -1562, 6]]
/** Overhead wires: from, to */
const WIRES: [number, number, number, number][] = [[-5655, -1490, -5730, -1508], [-5730, -1508, -5800, -1540], [-5655, -1490, -5658, -1590], [-5658, -1590, -5668, -1668], [-5800, -1540, -5818, -1590]]

const hash = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) }
const inside = (ring: Ring, x: number, z: number) => ring.reduce((odd, a, i) => {
  const b = ring[(i + 1) % ring.length]
  return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd
}, false)

/** Finds open flagstones: the wanted spot, or the nearest one round it. */
export function openGround(data: Pick<SquareData, 'paved' | 'landmarks'>, roads: [number, number, number, number, number][]) {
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

/** Many coloured shapes as one mesh. */
function shapes() {
  const parts: BufferGeometry[] = [], at = new Matrix4(), turn = new Quaternion(), euler = new Euler(0, 0, 0, 'YXZ'), color = new Color(), one = new Vector3(1, 1, 1), spot = new Vector3()
  /** `base` places a whole thing; x, y, z are within it. */
  const add = (g: BufferGeometry, base: Matrix4, colour: string, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => {
    g.applyMatrix4(at.compose(spot.set(x, y, z), turn.setFromEuler(euler.set(rx, ry, rz)), one)).applyMatrix4(base)
    g.deleteAttribute('uv')
    color.set(colour)
    const n = g.getAttribute('position').count, c = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.set([color.r, color.g, color.b], i * 3)
    g.setAttribute('color', new BufferAttribute(c, 3))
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

export function furnishSquare(valley: Valley, data: SquareData, collide: Collide) {
  const root = new Group()
  const middle = { x: valley.x - 5715, z: valley.z - 1565 }
  const roads: [number, number, number, number, number][] = []
  for (const c of MAP.net.chains) {
    if (!c.valley) continue
    for (let i = 1; i < c.points.length; i++) {
      const a = c.points[i - 1], b = c.points[i]
      if (Math.hypot(a[0] - middle.x, a[2] - middle.z) < 220) roads.push([a[0] - valley.x, a[2] - valley.z, b[0] - valley.x, b[2] - valley.z, c.half])
    }
  }
  const find = openGround(data, roads)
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
    if (got) make(place(got[0], got[1], yaw ?? hash(wx, wz) * Math.PI * 2), i, got[0], got[1])
  })

  const hard = shapes(), soft = shapes()
  const plain = new MeshStandardMaterial({ vertexColors: true, roughness: 0.7 })
  const cloth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: DoubleSide })
  const props = new Map<string, Matrix4[]>()
  const prop = (name: string, base: Matrix4) => (props.get(name) ?? props.set(name, []).get(name)!).push(base)
  const lift = (base: Matrix4, x: number, y: number, z: number, s = 1, ry = 0) => base.clone().multiply(new Matrix4().makeRotationY(ry).scale(new Vector3(s, s, s)).setPosition(x, y, z))

  // A seller under an umbrella: the pole, eight striped panels and a table of wares.
  each(UMBRELLAS, 1.3, (at, i) => {
    hard.rod(at, '#3a3a3a', 0.025, 2.3, 0, 1.15, -0.45)
    const stripes = [CLOTH[i % CLOTH.length], '#f1ede0']
    for (let k = 0; k < 8; k++) soft.add(new ConeGeometry(1.15, 0.42, 1, 1, true, (k * Math.PI) / 4, Math.PI / 4), at, stripes[k % 2], 0, 2.3, -0.45)
    hard.box(at, '#6b4a30', 1.3, 0.06, 0.75, 0, 0.74, 0)
    soft.box(at, CLOTH[(i + 2) % CLOTH.length], 1.32, 0.5, 0.77, 0, 0.47, 0)
    for (let k = 0; k < 14; k++) hard.add(new CylinderGeometry(0.035, 0.05, 0.08 + hash(i, k) * 0.14, 6), at, k % 3 ? '#c9a24a' : CLOTH[k % CLOTH.length], -0.52 + (k % 7) * 0.17, 0.86, k < 7 ? -0.18 : 0.14)
    block(at, 1.3, 1, 0.8)
  })
  // Wares laid out on a cloth on the ground, the way the square's curio sellers do.
  each(MATS, 1.2, (at, i) => {
    soft.box(at, i % 3 ? '#8f2a26' : '#2c4a70', 1.8, 0.03, 1.3, 0, 0.015, 0)
    for (let k = 0; k < 34; k++) {
      const x = -0.75 + (k % 7) * 0.25 + (hash(i, k) - 0.5) * 0.08, z = -0.5 + Math.floor(k / 7) * 0.25, h = 0.06 + hash(k, i) * 0.2
      if (k % 4 === 0) hard.add(new SphereGeometry(0.07, 8, 5), at, '#b98a2e', x, 0.09, z)
      else if (k % 4 === 1) hard.box(at, CLOTH[(k + i) % CLOTH.length], 0.16, 0.05, 0.2, x, 0.055, z, hash(k, 3))
      else hard.add(new ConeGeometry(0.055, h, 7), at, k % 2 ? '#c9a24a' : '#8a6a44', x, 0.03 + h / 2, z)
    }
  })
  each(VEGETABLES, 1.2, (at, i) => {
    soft.box(at, '#77603f', 1.9, 0.03, 1.4, 0, 0.015, 0)
    for (let k = 0; k < 4; k++) {
      const x = k % 2 ? 0.45 : -0.45, z = k < 2 ? -0.32 : 0.32
      hard.rod(at, '#a8834e', 0.34, 0.16, x, 0.11, z, 0, 0, 0.4)
      prop('produce', lift(at, x, 0.14, z, 0.52, k * 1.7 + i))
    }
    block(at, 1.8, 0.4, 1.3)
  })
  // A pedal rickshaw: two wheels behind, one in front, a red seat under a folding hood.
  each(RICKSHAWS, 1.4, (at) => {
    const wheel = (x: number, z: number, r: number) => {
      hard.add(new TorusGeometry(r, 0.035, 6, 20), at, '#1c1c1e', x, r, z, 0, Math.PI / 2)
      for (let k = 0; k < 4; k++) hard.add(new BoxGeometry(0.012, r * 1.9, 0.012), at, '#c8c8c8', x, r, z, (k * Math.PI) / 4)
    }
    wheel(-0.52, -0.55, 0.36)
    wheel(0.52, -0.55, 0.36)
    wheel(0, 0.95, 0.34)
    hard.box(at, '#9a1f22', 1.0, 0.12, 0.55, 0, 0.72, -0.55)
    hard.box(at, '#c0262a', 1.0, 0.62, 0.1, 0, 1.08, -0.86)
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
  each(BALLOONS, 0.7, (at, i) => {
    hard.rod(at, '#8a6a44', 0.025, 2.4, 0, 1.2, 0)
    hard.box(at, '#5c3826', 0.4, 0.05, 0.4, 0, 0.03, 0)
    for (let k = 0; k < 14; k++) {
      const a = k * 2.39996, r = 0.34 * Math.sqrt((k + 0.5) / 14)
      hard.add(new SphereGeometry(0.17, 10, 8).scale(1, 1.2, 1), at, CLOTH[(k + i) % CLOTH.length], Math.cos(a) * r * 1.5, 2.45 + (1 - r * 2) * 0.35 + hash(k, i) * 0.12, Math.sin(a) * r * 1.5)
    }
    block(at, 0.3, 2, 0.3)
  })
  each(BINS, 0.8, (at) => {
    for (const [x, colour] of [[-0.3, '#1f7a4a'], [0.3, '#b3202a']] as const) {
      hard.rod(at, colour, 0.2, 0.72, x, 0.5, 0, 0, 0, 0.25)
      hard.rod(at, '#22252a', 0.02, 0.95, x, 0.48, -0.27)
    }
    block(at, 1.1, 0.9, 0.5)
  })
  each(BOARDS, 0.9, (at) => {
    for (const x of [-0.55, 0.55]) hard.box(at, '#4a2e1e', 0.09, 2.0, 0.09, x, 1, 0)
    hard.box(at, '#5c3826', 1.2, 0.85, 0.07, 0, 1.4, 0)
    hard.box(at, '#e8e0cc', 1.02, 0.68, 0.02, 0, 1.4, 0.045)
    // Lines of writing, too small to read from the saddle.
    for (let k = 0; k < 7; k++) hard.box(at, '#4a4038', 0.82 - (k % 3) * 0.12, 0.025, 0.005, 0, 1.64 - k * 0.075, 0.058)
    hard.box(at, '#8f3a2a', 1.34, 0.06, 0.28, 0, 1.9, 0)
    block(at, 1.3, 2, 0.2)
  })
  for (const [ax, az, bx, bz] of BOLLARDS) {
    const n = Math.floor(Math.hypot(bx - ax, bz - az) / 2.6)
    for (let k = 0; k <= n; k++) {
      const got = find(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, 0.15)
      if (!got) continue
      const at = place(got[0], got[1], 0)
      hard.rod(at, '#4a2a1c', 0.09, 0.85, 0, 0.42, 0)
      hard.add(new SphereGeometry(0.11, 8, 6), at, '#4a2a1c', 0, 0.9, 0)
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
  for (const [ax, az, bx, bz, h] of FLAGS) {
    const a = post(ax, az, h), b = post(bx, bz, h)
    if (!a || !b) continue
    const sag = 0.9, n = Math.floor(a.distanceTo(b) / 0.42), yaw = Math.atan2(-(b.z - a.z), b.x - a.x)
    line(a, b, sag)
    for (let k = 1; k < n; k++) {
      const p = hang(a, b, sag, k / n)
      soft.box(new Matrix4().makeRotationY(yaw).setPosition(p), ['#1e5aa8', '#f1ede0', '#b3202a', '#1f7a4a', '#e8b818'][k % 5], 0.3, 0.32, 0.004, 0, -0.18, 0, 0, (hash(k, h) - 0.5) * 0.25)
    }
  }
  for (const [ax, az, bx, bz] of WIRES) {
    const a = post(ax, az, 7.5), b = post(bx, bz, 7.5)
    if (a && b) for (const drop of [0, 0.25, 0.55]) line(a.clone().setY(a.y - drop), b.clone().setY(b.y - drop), 0.5 + drop * 0.4)
  }

  // ---- the scanned models ----
  each(DOGS, 0.6, (at) => prop('dingo', at))
  each(GOATS, 0.7, (at) => prop('goat', at))
  each(SCOOTERS, 0.9, (at) => { prop('scooter', at); block(at, 0.6, 1, 1.8) }, Math.PI / 2)
  each(GANESH, 0.9, (at) => {
    hard.box(at, '#8f4a32', 1.1, 0.5, 0.9, 0, 0.25, 0)
    hard.box(at, '#b9bcc0', 1.2, 0.08, 1.0, 0, 0.54, 0)
    prop('ganesh', lift(at, 0, 0.58, 0))
    block(at, 1.1, 1.5, 0.9)
  })
  each(CHAITYA, 1.4, (at) => { prop('chaitya', at); block(at, 1.7, 2.2, 1.7) })
  each(SHRINE, 1.5, (at) => { prop('shrine', at); block(at, 1.9, 2.4, 1.9) }, 0)
  // The guardians face the way their plinth does; the model looks along its own x.
  for (const [x, y, z, yaw, size] of data.lions ?? []) prop('lion', new Matrix4().makeRotationY(yaw - Math.PI / 2).scale(new Vector3(size, size, size)).setPosition(valley.x + x, valley.y + y, valley.z + z))
  const bhairav = data.statues?.bhairav
  if (bhairav) prop('bhairav', new Matrix4().makeRotationY(bhairav[3]).scale(new Vector3(1.35, 1.35, 1.35)).setPosition(valley.x + bhairav[0], valley.y + bhairav[1], valley.z + bhairav[2]))

  const meshes = [hard.mesh(plain), soft.mesh(cloth)]
  meshes.forEach((m) => m && root.add(m))
  const string = new LineBasicMaterial({ color: '#1a1a1a' })
  const lines = new BufferGeometry()
  lines.setAttribute('position', new Float32BufferAttribute(wires, 3))
  root.add(new LineSegments(lines, string))

  // Sellers standing by their wares.
  const sellers = [...UMBRELLAS.slice(0, 5), ...MATS.slice(0, 5)].flatMap(([x, z], i) => {
    const got = find(x, z, 0.4)
    if (!got) return []
    const c = CHARACTERS[(i * 3 + 1) % CHARACTERS.length]
    const rider = buildRider({ ...c, outfit: 'real', backpack: false, gloves: c.skin, boots: '#3a2b20', jacket: ['#7a3b69', '#2f6b5a', '#8c5a2b', '#31507a'][i % 4], helmet: 'open' })
    rider.setHelmet(false)
    rider.group.position.set(valley.x + got[0], floor(got[0], got[1]), valley.z + got[1])
    rider.group.rotation.y = hash(x, z) * Math.PI * 2
    rider.pose(walkingPose(0, 0))
    root.add(rider.group)
    return [rider]
  })

  let gone = false, fetched = false
  const loader = new GLTFLoader()
  loader.setMeshoptDecoder(MeshoptDecoder)
  /** The scanned models are only fetched once the rider comes this way. */
  const fetchProps = () => {
    fetched = true
    for (const [name, at] of props) {
      loader.load(`/models/props/${name}.glb`, (gltf) => {
        if (gone) return
        gltf.scene.updateMatrixWorld(true)
        const matrix = new Matrix4()
        gltf.scene.traverse((o) => {
          if (!(o instanceof Mesh)) return
          const mesh = new InstancedMesh(o.geometry, o.material, at.length)
          at.forEach((base, i) => mesh.setMatrixAt(i, matrix.multiplyMatrices(base, o.matrixWorld)))
          mesh.computeBoundingSphere()
          mesh.castShadow = mesh.receiveShadow = true
          root.add(mesh)
        })
      })
    }
  }

  let free: (() => void) | null = null
  return {
    root,
    busy: (x: number, z: number) => find.busy(x - valley.x, z - valley.z),
    update(x: number, z: number) {
      const away = Math.hypot(x - middle.x, z - middle.z)
      root.visible = away < 320
      if (!fetched && away < 400) fetchProps()
      // Too small a detail to draw from across the square.
      for (const s of sellers) s.group.visible = Math.hypot(x - s.group.position.x, z - s.group.position.z) < 60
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
      for (const m of [plain, cloth, string]) m.dispose()
      root.removeFromParent()
    },
  }
}

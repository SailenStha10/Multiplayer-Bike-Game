// A rider with a sculpted face that blinks, seamless limbs posed by two-bone inverse kinematics,
// and a choice of clothes. The same figure rides, stands, walks and eats.
import { translucent } from '../world/shading'
import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Group, Mesh, MeshStandardMaterial, Quaternion, SphereGeometry, TorusGeometry, Vector3, type Material, type Object3D } from 'three'
import type { Character } from '../config/characters'
import { LEAP, strideLength, TURN_STRIDE } from '../physics/walkSim'
import { buildPerson, hasPerson } from './people'
import { Builder, lacquer, loft, MAT, std, UP, type Ring } from './builder'

function mesh(geometry: BufferGeometry, material: Material): Mesh {
  const m = new Mesh(geometry, material)
  m.castShadow = true
  return m
}

const dir = new Vector3()
function span(object: Object3D, from: Vector3, to: Vector3) {
  dir.subVectors(to, from)
  const length = dir.length()
  object.position.copy(from)
  object.quaternion.setFromUnitVectors(UP, dir.divideScalar(length || 1))
  object.scale.set(1, length, 1)
}

const axis = new Vector3(), side = new Vector3()
/** Where the middle joint goes for a limb of lengths a and b reaching from root to end. */
export function bend(root: Vector3, end: Vector3, a: number, b: number, hint: Vector3, out: Vector3) {
  axis.subVectors(end, root)
  const d = Math.min(a + b - 0.001, Math.max(Math.abs(a - b) + 0.001, axis.length()))
  axis.normalize()
  const x = (a * a - b * b + d * d) / (2 * d)
  side.copy(hint).addScaledVector(axis, -hint.dot(axis)).normalize()
  return out.copy(root).addScaledVector(axis, x).addScaledVector(side, Math.sqrt(Math.max(0, a * a - x * x)))
}

const RINGS = 22, SIDES = 12
/** One seamless sleeve or trouser leg that bends smoothly at the elbow or knee. */
class Limb {
  readonly mesh: Mesh
  private position = new Float32Array((RINGS * (SIDES + 1) + 2) * 3)
  private normal = new Float32Array((RINGS * (SIDES + 1) + 2) * 3)
  private centres = Array.from({ length: RINGS }, () => new Vector3())
  constructor(private radii: number[], material: Material, /** Ring from which `second` takes over (short sleeves) */ split = RINGS, second = material) {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(this.position, 3).setUsage(DynamicDrawUsage))
    g.setAttribute('normal', new BufferAttribute(this.normal, 3).setUsage(DynamicDrawUsage))
    const index: number[] = []
    for (let j = 0; j < RINGS - 1; j++) for (let i = 0; i < SIDES; i++) {
      const a = j * (SIDES + 1) + i, b = a + SIDES + 1
      index.push(a, a + 1, b, a + 1, b + 1, b)
    }
    const caps = RINGS * (SIDES + 1)
    for (let i = 0; i < SIDES; i++) index.push(caps, i + 1, i, caps + 1, (RINGS - 1) * (SIDES + 1) + i, (RINGS - 1) * (SIDES + 1) + i + 1)
    g.setIndex(index)
    if (split < RINGS) {
      g.addGroup(0, split * SIDES * 6, 0)
      g.addGroup(split * SIDES * 6, index.length - split * SIDES * 6, 1)
    }
    this.mesh = mesh(g, material)
    if (split < RINGS) this.mesh.material = [material, second]
    this.mesh.frustumCulled = false
  }

  set(a: Vector3, joint: Vector3, b: Vector3) {
    // Straight to the joint, a rounded corner, then straight on.
    const p = new Vector3(), q = new Vector3()
    p.copy(a).lerp(joint, 0.68)
    q.copy(joint).lerp(b, 0.32)
    this.centres.forEach((c, j) => {
      const t = j / (RINGS - 1)
      if (t < 0.34) c.copy(a).lerp(p, t / 0.34)
      else if (t > 0.66) c.copy(q).lerp(b, (t - 0.66) / 0.34)
      else {
        const u = (t - 0.34) / 0.32
        c.copy(p).multiplyScalar((1 - u) ** 2).addScaledVector(joint, 2 * u * (1 - u)).addScaledVector(q, u * u)
      }
    })
    const tangent = new Vector3(), n = new Vector3(1, 0, 0), m = new Vector3()
    for (let j = 0; j < RINGS; j++) {
      tangent.subVectors(this.centres[Math.min(RINGS - 1, j + 1)], this.centres[Math.max(0, j - 1)]).normalize()
      n.addScaledVector(tangent, -n.dot(tangent)).normalize()
      m.crossVectors(tangent, n)
      const at = (j / (RINGS - 1)) * (this.radii.length - 1)
      const k = Math.min(this.radii.length - 2, Math.floor(at))
      const r = this.radii[k] + (this.radii[k + 1] - this.radii[k]) * (at - k)
      for (let i = 0; i <= SIDES; i++) {
        const angle = (i / SIDES) * Math.PI * 2, c = Math.cos(angle), s = Math.sin(angle)
        const o = (j * (SIDES + 1) + i) * 3
        const nx = n.x * c + m.x * s, ny = n.y * c + m.y * s, nz = n.z * c + m.z * s
        this.normal[o] = nx; this.normal[o + 1] = ny; this.normal[o + 2] = nz
        this.position[o] = this.centres[j].x + nx * r
        this.position[o + 1] = this.centres[j].y + ny * r
        this.position[o + 2] = this.centres[j].z + nz * r
      }
    }
    const caps = RINGS * (SIDES + 1) * 3
    a.toArray(this.position, caps)
    b.toArray(this.position, caps + 3)
    tangent.subVectors(a, joint).normalize().toArray(this.normal, caps)
    tangent.subVectors(b, joint).normalize().toArray(this.normal, caps + 3)
    const g = this.mesh.geometry
    g.getAttribute('position').needsUpdate = true
    g.getAttribute('normal').needsUpdate = true
  }
}

const skinPaint = translucent(new MeshStandardMaterial({ vertexColors: true, roughness: 0.62 }), '#ff7a55', 0.35)
/** A head sculpted from a sphere: jaw, chin, cheeks, eye sockets, nose and lips. */
function skull(c: Character): Mesh {
  const g = new SphereGeometry(0.5, 56, 44)
  const p = g.getAttribute('position')
  const color = new Float32Array(p.count * 3)
  const skin = new Color(c.skin)
  const lips = skin.clone().lerp(new Color(c.female ? '#a8323c' : '#8a3f38'), c.female ? 0.75 : 0.45)
  const blush = skin.clone().lerp(new Color('#b4503f'), 0.22)
  const stubble = skin.clone().lerp(new Color(c.hair), 0.8)
  const paint = new Color()
  const bump = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => Math.exp(-(((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2))
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i) * 0.176, y = p.getY(i) * 0.232, z = p.getZ(i) * 0.2
    const front = Math.max(0, Math.min(1, -z / 0.07))
    if (y < -0.02) {
      const t = Math.min(1, (-y - 0.02) / 0.095)
      x *= 1 - t * t * (c.female ? 0.42 : 0.3)
      z *= 1 - t * t * 0.14
    }
    z -= front * bump(x, y, 0, -0.096, 0.028, 0.018) * 0.012 // chin
    z += front * (bump(x, y, 0.032, 0.014, 0.017, 0.012) + bump(x, y, -0.032, 0.014, 0.017, 0.012)) * 0.012 // eye sockets
    z -= front * bump(x, y, 0, 0.038, 0.06, 0.01) * 0.006 // brow
    z -= front * bump(x, y, 0, -0.012, 0.009, 0.026) * 0.017 // nose bridge
    z -= front * bump(x, y, 0, -0.028, 0.016, 0.011) * 0.015 // nose tip
    z -= front * bump(x, y, 0, -0.053, 0.022, 0.006) * 0.007 // upper lip
    z += front * bump(x, y, 0, -0.06, 0.02, 0.0025) * 0.005 // mouth line
    z -= front * bump(x, y, 0, -0.067, 0.02, 0.006) * 0.006 // lower lip
    p.setXYZ(i, x, y, z)
    paint.copy(skin)
    paint.lerp(blush, front * (bump(x, y, 0.045, -0.022, 0.018, 0.016) + bump(x, y, -0.045, -0.022, 0.018, 0.016)) * (c.female ? 1 : 0.5))
    if (c.beard) paint.lerp(stubble, front * Math.min(1, bump(x, y, 0, -0.088, 0.072, 0.034) * 1.5))
    paint.lerp(lips, front * Math.min(1, (bump(x, y, 0, -0.054, 0.019, 0.0045) + bump(x, y, 0, -0.066, 0.018, 0.005)) * 1.5))
    paint.toArray(color, i * 3)
  }
  g.setAttribute('color', new BufferAttribute(color, 3))
  g.computeVertexNormals()
  return mesh(g, skinPaint)
}

export function head(c: Character) {
  const group = new Group()
  group.add(skull(c))
  const skin = std(c.skin, 0, 0.6)
  const hair = std(c.hair, 0.12, 0.6)
  const b = new Builder()
  const white = std('#f3eee8', 0, 0.25), iris = std('#3a2012', 0, 0.15), pupil = std('#050302', 0, 0.1), shine = std('#ffffff', 0, 0.1, { emissive: '#ffffff', emissiveIntensity: 0.6 })
  for (const s of [-1, 1]) {
    b.blob([s * 0.031, 0.015, -0.081], [0.023, 0.014, 0.014], white)
    b.blob([s * 0.031, 0.015, -0.0875], [0.011, 0.011, 0.005], iris)
    b.blob([s * 0.031, 0.015, -0.0898], [0.0055, 0.0055, 0.002], pupil)
    b.blob([s * 0.031 + 0.0028, 0.0175, -0.0908], [0.0022, 0.0022, 0.001], shine)
    // Upper lid line and brow
    b.tube([[s * 0.018, 0.019, -0.0875], [s * 0.031, 0.0232, -0.0905], [s * 0.045, 0.019, -0.084]], 0.0016, c.female ? std('#0d0806', 0, 0.8) : hair)
    b.tube([[s * 0.014, 0.036, -0.094], [s * 0.032, 0.043, -0.095], [s * 0.05, 0.037, -0.084]], c.female ? 0.0022 : 0.0034, hair)
    b.blob([s * 0.089, 0.002, 0.008], [0.016, 0.046, 0.03], skin) // ears
    b.blob([s * 0.0075, -0.035, -0.102], [0.007, 0.005, 0.006], std('#3a201a', 0, 0.8)) // nostrils
    if (c.female) b.add(new TorusGeometry(0.006, 0.0012, 6, 12), MAT.gold, [s * 0.092, -0.028, 0.006], [0, Math.PI / 2, 0])
  }
  group.add(b.build())
  // Eyelids, shown for a blink.
  const lid = new Builder()
  for (const s of [-1, 1]) lid.blob([s * 0.031, 0.015, -0.0855], [0.026, 0.017, 0.014], skin)
  const lids = lid.build()
  lids.visible = false
  group.add(lids)

  const h = new Builder()
  const cap = (y: number, sx: number, sy: number, sz: number, tilt: number) =>
    h.add(new SphereGeometry(0.5, 40, 20, 0, Math.PI * 2, 0, Math.PI * 0.5), hair, [0, y, 0.008], [tilt, 0, 0], [sx, sy, sz])
  cap(0.028, 0.192, c.hairStyle === 'cropped' ? 0.19 : 0.22, 0.214, 0.34)
  h.blob([0, 0.022, 0.044], [0.172, 0.16, 0.13], hair)
  // Locks give the hair a surface.
  if (c.hairStyle !== 'cropped') for (let i = 0; i < 34; i++) {
    const a = (i / 34) * Math.PI * 2, r = 0.08
    const x = Math.cos(a) * r, z = Math.sin(a) * r * 1.1 + 0.012
    if (z < -0.045) continue
    h.tube([[x * 0.15, 0.132, z * 0.15], [x * 0.78, 0.11, z * 0.8], [x * 1.04, 0.055, z * 1.05]], 0.013, hair)
  }
  if (c.hairStyle === 'ponytail') h.tube([[0, 0.06, 0.09], [0, 0.03, 0.165], [0, -0.08, 0.17], [0.01, -0.2, 0.13]], 0.03, hair)
  if (c.hairStyle === 'long') for (let i = -4; i <= 4; i++) h.tube([[i * 0.018, 0.05, 0.085 - Math.abs(i) * 0.008], [i * 0.024, -0.06, 0.1 - Math.abs(i) * 0.012], [i * 0.022, -0.2 - (i % 2) * 0.02, 0.085 - Math.abs(i) * 0.008]], 0.016, hair)
  if (c.hairStyle === 'bun') h.blob([0, 0.105, 0.075], [0.088, 0.08, 0.088], hair)
  if (c.hairStyle === 'swept') for (let i = 0; i < 6; i++) h.tube([[-0.06 + i * 0.022, 0.1, -0.06], [-0.035 + i * 0.022, 0.138, -0.045], [0.0 + i * 0.015, 0.132, 0.02]], 0.012, hair)
  const locks = h.build()
  group.add(locks)
  if (c.beard) {
    const bb = new Builder()
    bb.tube([[-0.024, -0.047, -0.099], [0, -0.044, -0.104], [0.024, -0.047, -0.099]], 0.0045, hair)
    group.add(bb.build())
  }
  // A dhaka topi goes with daura suruwal.
  const topi = new Builder()
  if (c.outfit === 'daura' && !c.female) {
    topi.shell([{ p: [0, 0.115, -0.075], w: 0.064, h: 0.026 }, { p: [0, 0.148, -0.02], w: 0.082, h: 0.044, n: 3 }, { p: [0, 0.132, 0.072], w: 0.06, h: 0.025 }], std('#b9405a', 0, 0.9))
    for (let i = 0; i < 14; i++) topi.box([Math.cos(i * 2.4) * 0.07, 0.13 + (i % 3) * 0.018, -0.05 + (i % 5) * 0.026], [0.014, 0.014, 0.014], std(i % 2 ? '#f2e6c8' : '#1d1b1a', 0, 0.9))
  }
  const hat = topi.build()
  group.add(hat)

  const helmet = new Group()
  const shell = lacquer(c.helmetColor)
  const visor = std('#0c1016', 0.9, 0.06, { transparent: true, opacity: 0.55 })
  const e = new Builder()
  const open = c.helmet === 'open'
  e.add(new SphereGeometry(0.5, 40, 24, 0, Math.PI * 2, 0, Math.PI * (open ? 0.5 : 0.58)), shell, [0, 0.024, 0.008], [open ? 0.25 : 0.14, 0, 0], [0.265, 0.292, 0.295])
  e.add(new TorusGeometry(0.1, 0.012, 8, 28, Math.PI), MAT.rubber, [0, -0.02, 0.055], [-Math.PI / 2, 0, 0], [1.15, 1, 1])
  if (open) {
    for (const s of [-1, 1]) {
      e.shell([{ p: [s * 0.108, -0.04, -0.02], w: 0.016, h: 0.07 }, { p: [s * 0.112, -0.035, 0.06], w: 0.022, h: 0.08 }], shell)
      e.add(new TorusGeometry(0.03, 0.008, 8, 20), MAT.chrome, [s * 0.038, 0.098, -0.122], [-0.35, 0, 0])
      e.blob([s * 0.038, 0.098, -0.122], [0.056, 0.05, 0.014], visor, [-0.35, 0, 0])
    }
    e.add(new TorusGeometry(0.128, 0.009, 6, 36), MAT.leather, [0, 0.072, 0.008], [Math.PI / 2 - 0.25, 0, 0], [1.02, 1.12, 1])
  } else {
    e.tube([[-0.118, -0.04, 0.02], [-0.1, -0.082, -0.082], [0, -0.098, -0.14], [0.1, -0.082, -0.082], [0.118, -0.04, 0.02]], c.helmet === 'adventure' ? 0.036 : 0.033, shell)
    e.add(new SphereGeometry(0.5, 32, 14, Math.PI * 1.1, Math.PI * 0.8, Math.PI * 0.36, Math.PI * 0.27), visor, [0, 0.022, 0.0], [0, 0, 0], [0.272, 0.297, 0.305])
    for (const s of [-1, 1]) e.cyl([s * 0.133, 0.012, -0.012], 0.028, 0.012, MAT.plastic)
    e.blob([0, -0.09, -0.152], [0.07, 0.022, 0.03], MAT.plastic)
    for (const x of [-0.03, 0, 0.03]) e.box([x, -0.092, -0.168], [0.012, 0.016, 0.006], MAT.alloy)
  }
  if (c.helmet === 'adventure') e.shell([{ p: [0, 0.122, -0.2], w: 0.06, h: 0.006 }, { p: [0, 0.126, -0.12], w: 0.105, h: 0.01 }, { p: [0, 0.114, -0.07], w: 0.11, h: 0.008 }], lacquer(c.accent))
  if (c.helmet === 'sport') e.shell([{ p: [0, 0.072, 0.09], w: 0.07, h: 0.02 }, { p: [0, 0.058, 0.195], w: 0.085, h: 0.008 }], lacquer(c.accent))
  e.add(new TorusGeometry(0.141, 0.007, 6, 40, Math.PI), lacquer(c.accent), [0, 0.028, 0.01], [0, Math.PI / 2, 0], [1.02, 1.03, 1])
  helmet.add(e.build())
  group.add(helmet)

  return { group, helmet, locks, lids, hat }
}

/** How an empty hand is held: which way its fingers point, and which way the little finger lies from the first */
export interface HandShape { fingers: Vector3; little: Vector3; /** Closed, with the thumb up */ fist?: boolean }

export interface Pose {
  hip: Vector3
  chest: Vector3
  head: Vector3
  hands: [Vector3, Vector3]
  feet: [Vector3, Vector3]
  elbows: Vector3
  knees: Vector3
  /** Head turned left (+) or right (-), radians */
  turn?: number
  /** Each foot tipped onto its toes (+) or heel (-), radians */
  toes?: [number, number]
  /** Hands hang free, whatever is in front of them */
  loose?: boolean
  /** How firmly each hand holds a handlebar, 0..1; otherwise judged from where the hands are */
  grip?: [number, number]
  /** Which way each handgrip points, outwards, so the knuckles lie along it */
  bars?: [Vector3, Vector3]
  /** Empty hands: 0 relaxed, 1 a loose fist, as in running */
  curl?: number
  /** Hands held in a certain way, as in greeting */
  shape?: [HandShape | undefined, HandShape | undefined]
  /** Which way each knee points, when the legs do different things; replaces `knees` */
  legs?: [Vector3, Vector3]
  /** Shoulders turned about the spine, radians */
  twist?: number
  /** Hips turned about the spine, left (+), and dropped on the right (-), radians, as in walking */
  pelvis?: { yaw: number; list: number }
  /** Which way each elbow points, when the arms do different things; replaces `elbows` */
  arms?: [Vector3, Vector3]
  /** How hips and head are turned from upright and facing forward, for bending, lying and rolling */
  trunk?: Quaternion
  /** How each foot is turned from flat and facing forward; replaces `toes` */
  ankles?: [Quaternion, Quaternion]
  /** Head tipped back with the body when lying down, radians */
  recline?: number
}

export interface Rider {
  group: Group
  pose(p: Pose): void
  /** Where the right hand really is, in world space; false if the figure cannot say. */
  rightHand?(out: Vector3): boolean
  setHelmet(on: boolean): void
  /** A second helmet like the one worn, to leave on the bike */
  spareHelmet(): Object3D
  /** Where the worn helmet sits, in the figure's own directions */
  headAt(position: Vector3, turn: Quaternion): void
  /** Hide the head and torso so the rider's own view is not blocked */
  setFirstPerson(on: boolean): void
}

/** The torso and whatever makes this outfit what it is. Built with y running 0 (hips) to 1 (neck). */
function torsoOf(c: Character, k: number) {
  const outfit = c.outfit ?? 'suit'
  const main = outfit === 'leather' ? std(c.jacket, 0.3, 0.38) : std(c.jacket, 0.04, outfit === 'suit' ? 0.62 : 0.85)
  const accent = std(c.accent, 0.05, 0.6)
  const t = new Builder()
  const slim = outfit === 'tshirt' || outfit === 'daura' ? 0.92 : outfit === 'puffer' ? 1.1 : 1
  const waist = c.female ? 0.9 : 1
  const ring = (y: number, w: number, d: number): Ring => ({ p: [0, 0, y], w: w * slim, h: d * slim, n: 2.7 })
  const profile: Ring[] = [
    ring(0, 0.17 * k, 0.12), ring(0.18, 0.165 * k * waist, 0.112), ring(0.45, 0.172 * k * waist, 0.122), ring(0.72, 0.19 * k, 0.138),
    ring(0.9, 0.205 * k, 0.122), ring(1.0, 0.15 * k, 0.09), ring(1.06, 0.062, 0.056),
  ]
  t.add(loft(profile, 32, 5).rotateX(-Math.PI / 2), main)
  const front = -0.128 * slim
  if (outfit === 'suit') {
    t.box([0, 0.55, front - 0.002], [0.012, 0.78, 0.014], MAT.alloy)
    t.add(new TorusGeometry(0.17 * k, 0.012, 8, 32), MAT.leather, [0, 0.08, 0], [Math.PI / 2, 0, 0], [1, 0.74, 1])
    for (const s of [-1, 1]) t.box([s * 0.078 * k, 0.7, front - 0.006], [0.075, 0.07, 0.016], accent)
    t.box([0, 0.72, 0.14], [0.24 * k, 0.06, 0.012], accent)
    t.box([0, 0.6, 0.136], [0.2 * k, 0.012, 0.012], std('#e8eef0', 0.6, 0.2))
    for (const s of [-1, 1]) t.tube([[s * 0.06, 0.95, front + 0.02], [s * 0.15 * k, 0.8, front + 0.015], [s * 0.13 * k, 0.45, front + 0.02]], 0.006, accent)
  } else if (outfit === 'leather') {
    t.box([0.02, 0.5, front - 0.004], [0.012, 0.66, 0.012], MAT.chrome)
    for (const s of [-1, 1]) {
      t.box([s * 0.07, 0.86, front - 0.008], [0.085, 0.17, 0.016], std(c.jacket, 0.35, 0.3), [0, 0, s * 0.55])
      t.box([s * 0.085, 0.3, front - 0.004], [0.085, 0.01, 0.012], MAT.chrome, [0, 0, s * 0.4])
    }
    t.box([0, 0.96, front + 0.004], [0.06, 0.16, 0.012], std('#ece7dd', 0, 0.9))
    t.add(new TorusGeometry(0.17 * k, 0.014, 8, 32), std(c.jacket, 0.35, 0.35), [0, 0.06, 0], [Math.PI / 2, 0, 0], [1, 0.74, 1])
  } else if (outfit === 'puffer') {
    for (const y of [0.14, 0.3, 0.46, 0.62, 0.78]) t.add(new TorusGeometry(0.168 * k * (y > 0.6 ? 1.14 : waist), 0.03, 8, 36), main, [0, y, 0], [Math.PI / 2, 0, 0], [1, 0.74, 1])
    t.box([0, 0.5, front - 0.045], [0.014, 0.8, 0.012], MAT.plastic)
  } else if (outfit === 'hoodie') {
    t.blob([0, 0.94, 0.12], [0.24, 0.24, 0.11], main) // hood
    t.box([0, 0.24, front + 0.002], [0.2 * k, 0.2, 0.02], std(c.jacket, 0, 0.95))
    for (const s of [-1, 1]) t.rod([s * 0.035, 0.98, front + 0.035], [s * 0.04, 0.68, front - 0.01], 0.006, std('#e9e4da', 0, 0.9))
  } else if (outfit === 'tshirt') {
    t.blob([0, 0.66, front + 0.005], [0.12, 0.16, 0.012], accent)
    t.add(new TorusGeometry(0.158 * k, 0.012, 8, 32), MAT.leather, [0, 0.06, 0], [Math.PI / 2, 0, 0], [1, 0.74, 1])
  } else {
    // Daura / kurta: a long tunic with a crossed front tie and waistband.
    t.tube([[0.09 * k, 0.92, front + 0.03], [-0.02, 0.66, front - 0.004], [-0.11 * k, 0.4, front + 0.012]], 0.008, accent)
    for (const [x, y] of [[0.05, 0.8], [-0.07, 0.5]]) for (const s of [-1, 1]) t.rod([x, y, front], [x + s * 0.035, y - 0.08, front - 0.004], 0.004, accent)
    t.add(new TorusGeometry(0.152 * k, 0.03, 8, 32), accent, [0, 0.1, 0], [Math.PI / 2, 0, 0], [1, 0.76, 1])
  }
  if (c.backpack) {
    t.shell([{ p: [0, 0.34, 0.155], w: 0.09, h: 0.04, n: 4 }, { p: [0, 0.55, 0.2], w: 0.13, h: 0.075, n: 4 }, { p: [0, 0.84, 0.175], w: 0.1, h: 0.055, n: 4 }], std('#23262b', 0.05, 0.75))
    for (const s of [-1, 1]) t.tube([[s * 0.1, 0.82, 0.15], [s * 0.12, 1.0, 0.03], [s * 0.11, 0.82, -0.14], [s * 0.11, 0.55, -0.122]], 0.012, MAT.plastic)
  }
  return { group: t.build(), main }
}

export const UP_Y = new Vector3(0, 1, 0)
const RIGHT_X = new Vector3(1, 0, 0)

export function buildRider(c: Character): Rider {
  if (hasPerson(c.id)) return buildPerson(c)
  const group = new Group()
  const outfit = c.outfit ?? 'suit'
  const k = c.build * (c.female ? 0.96 : 1)
  const { group: parts, main } = torsoOf(c, k)
  const torso = new Group()
  torso.add(parts)
  group.add(torso)
  const skin = std(c.skin, 0, 0.62)
  const trousers = std(c.trousers, 0, outfit === 'suit' ? 0.7 : 0.9)
  const casual = outfit === 'tshirt' || outfit === 'hoodie' || outfit === 'daura'
  const boots = std(casual ? (outfit === 'daura' ? '#3a241a' : '#e7e4de') : c.boots, 0.15, 0.5)
  const gloves = std(c.gloves, 0.05, 0.55)

  const neck = new Limb([0.064, 0.056, 0.056], skin)
  const collar = mesh(new TorusGeometry(0.068, 0.022, 10, 28), main)
  const face = head(c)
  face.group.scale.setScalar(1.13)
  group.add(neck.mesh, collar, face.group)

  const pelvis = mesh(new SphereGeometry(0.5, 24, 16), trousers)
  pelvis.scale.set(0.3 * k * (c.female ? 1.06 : 1), 0.2, 0.22)
  group.add(pelvis)
  // The skirt of a tunic.
  let skirt: Mesh | null = null
  if (outfit === 'daura') {
    skirt = mesh(loft([{ p: [0, 0, 0], w: 0.182 * k, h: 0.126, n: 2.6 }, { p: [0, 0, 0.5], w: 0.212 * k, h: 0.15, n: 2.6 }, { p: [0, 0, 1], w: 0.232 * k, h: 0.172, n: 2.6 }], 28, 4).rotateX(-Math.PI / 2), main)
    group.add(skirt)
  }

  const sides = [-1, 1].map((s) => {
    const puff = outfit === 'puffer' ? 1.25 : outfit === 'hoodie' ? 1.1 : 1
    const arm = outfit === 'tshirt'
      ? new Limb([0.066 * k, 0.058, 0.043, 0.046, 0.034, 0.028], main, 8, skin)
      : new Limb([0.082 * k, 0.07, 0.056, 0.058, 0.048, 0.038].map((r) => r * puff), main)
    const loose = outfit === 'daura' ? [0.092, 0.08, 0.062, 0.05, 0.04, 0.036] : outfit === 'suit' || casual ? [0.108, 0.09, 0.07, 0.072, 0.058, 0.055] : [0.102, 0.084, 0.064, 0.064, 0.05, 0.046]
    const leg = new Limb(loose.map((r, i) => r * (i < 2 ? k : 1)), trousers)

    const h = new Builder()
    const bare = casual
    const hide = bare ? skin : gloves
    h.blob([0, 0, 0.005], [0.078, 0.042, 0.082], hide)
    for (let i = 0; i < 4; i++) {
      const x = -0.028 + i * 0.0187
      h.tube([[x, 0.01, -0.022], [x, 0.004, -0.058], [x, -0.026, -0.052], [x, -0.03, -0.026]], 0.0086, hide)
    }
    h.tube([[-s * 0.03, -0.002, 0.018], [-s * 0.046, -0.02, -0.002], [-s * 0.04, -0.032, -0.024]], 0.01, hide)
    if (!bare) {
      h.box([0, 0.023, -0.012], [0.068, 0.012, 0.032], std(c.accent, 0.3, 0.4))
      h.capsule([0, 0, 0.03], [0, 0, 0.066], 0.032, gloves)
    }
    const hand = h.build()

    const f = new Builder()
    const short = casual
    f.shell([{ p: [0, -0.008, -0.17], w: 0.036, h: 0.024 }, { p: [0, 0.002, -0.12], w: 0.053, h: 0.037, n: 3 }, { p: [0, 0.013, -0.02], w: 0.054, h: 0.05, n: 3 }, { p: [0, 0.018, 0.055], w: 0.047, h: 0.052 }], boots)
    f.box([0, -0.036, -0.055], [0.108, 0.022, 0.235], short && outfit !== 'daura' ? std('#f4f2ee', 0, 0.8) : MAT.rubber)
    if (short) for (let i = 0; i < 3; i++) f.box([0, 0.042 - i * 0.004, -0.07 - i * 0.022], [0.05, 0.006, 0.008], MAT.plastic)
    else {
      f.capsule([0, 0.02, 0.005], [0, 0.125, 0.005], 0.052, boots)
      f.box([0, 0.075, -0.05], [0.07, 0.018, 0.02], MAT.alloy)
    }
    const foot = f.build()
    const shoulder = mesh(new SphereGeometry(0.5, 20, 14), main)
    shoulder.scale.setScalar((outfit === 'tshirt' ? 0.068 : 0.083 * puff) * k * 1.8)
    group.add(arm.mesh, leg.mesh, hand, foot, shoulder)
    return { arm, leg, hand, foot, shoulder }
  })
  group.scale.setScalar(c.height * (c.female ? 0.985 : 1))

  const spine = new Vector3(), shoulderAt = new Vector3(), hipAt = new Vector3(), joint = new Vector3(), hint = new Vector3(), end = new Vector3()
  let firstPerson = false
  const phase = c.height * 7 + c.build * 13

  return {
    group,
    pose(p) {
      const now = performance.now() / 1000 + phase
      const scale = 1 / group.scale.x
      const hip = p.hip.clone().multiplyScalar(scale)
      const chest = p.chest.clone().multiplyScalar(scale)
      chest.y += Math.sin(now * 1.7) * 0.004 // breathing
      const headAt = p.head.clone().multiplyScalar(scale)
      headAt.lerp(chest, 0.14) // keeps the neck short
      span(torso, hip, chest)
      pelvis.position.copy(hip)
      spine.subVectors(chest, hip).normalize()
      neck.set(chest, joint.copy(chest).lerp(headAt, 0.5), end.copy(headAt).addScaledVector(spine, -0.055))
      collar.position.copy(chest).addScaledVector(spine, 0.03)
      collar.rotation.set(Math.PI / 2 + Math.atan2(spine.z, spine.y), 0, 0)
      face.group.position.copy(headAt)
      face.group.rotation.set(0, p.turn ?? 0, 0)
      if (p.trunk) face.group.quaternion.premultiply(p.trunk)
      face.lids.visible = now % 4.3 < 0.13
      if (skirt) {
        // Falls from the waist toward the knees.
        end.set((p.feet[0].x + p.feet[1].x) / 2, (p.feet[0].y + p.feet[1].y) / 2, (p.feet[0].z + p.feet[1].z) / 2).multiplyScalar(scale)
        const down = end.sub(hip).normalize()
        const seated = hip.y * group.scale.x < 0.75 || Math.abs(spine.z) > 0.2
        if (seated) down.set(0, -0.5, -0.87)
        span(skirt, shoulderAt.copy(hip).addScaledVector(spine, 0.05), joint.copy(hip).addScaledVector(down, 0.34))
      }

      sides.forEach((part, i) => {
        const s = i ? 1 : -1
        shoulderAt.copy(chest).addScaledVector(spine, -0.085).x += s * 0.176 * k
        part.shoulder.position.copy(shoulderAt)
        const hand = p.hands[i].clone().multiplyScalar(scale)
        if (p.arms) hint.copy(p.arms[i])
        else hint.set(s * p.elbows.x, p.elbows.y, p.elbows.z)
        bend(shoulderAt, hand, 0.3, 0.29, hint, joint)
        part.arm.set(shoulderAt, joint, hand)
        part.hand.position.copy(hand)

        hipAt.copy(hip).x += s * 0.092 * k
        const foot = p.feet[i].clone().multiplyScalar(scale)
        end.copy(foot).y += 0.085
        if (p.legs) hint.copy(p.legs[i])
        else hint.set(s * p.knees.x, p.knees.y, p.knees.z)
        bend(hipAt, end, 0.43, 0.43, hint, joint)
        part.leg.set(hipAt, joint, end)
        part.foot.position.copy(foot)
        if (p.ankles) part.foot.quaternion.copy(p.ankles[i])
        else part.foot.rotation.set(-(p.toes?.[i] ?? 0), 0, 0)
      })
    },
    spareHelmet: () => {
      const spare = face.helmet.clone()
      spare.scale.multiplyScalar(face.group.scale.x)
      return spare
    },
    headAt(position, turn) {
      face.helmet.getWorldPosition(position)
      group.worldToLocal(position)
      face.helmet.getWorldQuaternion(turn).premultiply(group.getWorldQuaternion(new Quaternion()).invert())
    },
    setHelmet(on) {
      face.helmet.visible = on
      face.locks.visible = !on || c.hairStyle === 'ponytail' || c.hairStyle === 'long'
      face.hat.visible = !on
    },
    setFirstPerson(on) {
      if (on === firstPerson) return
      firstPerson = on
      face.group.visible = neck.mesh.visible = collar.visible = !on
      torso.visible = !on
    },
  }
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

interface Seat { bars?: [Vector3, Vector3]; hip: Vector3; crouch: number; grips: [Vector3, Vector3]; pegs: [Vector3, Vector3] }
/** What the bike is doing, so the rider can move with it. */
export interface Motion {
  /** m/s */
  speed: number
  /** Bike roll, positive leaning right */
  lean: number
  /** 0..1 */
  brake: number
  /** 0..1, opening the throttle */
  drive: number
  /** 0..1, broken ground */
  rough: number
  /** Road slope, positive uphill */
  pitch: number
  /** 0..1, up on the pegs in the air */
  hop: number
  /** 0..1, pushing the bike backwards with the feet, and how far it has gone, metres */
  paddle: number
  back: number
  /** Drifting, foot out to the left (-) or right (+), up to 1 */
  slide: number
}

/** On a tall saddle a foot may not reach the ground flat: up on the toes, instead of a stretched leg. */
export function tiptoe(p: Pose): Pose {
  const toes = p.toes ?? [0, 0]
  p.feet.forEach((f, i) => {
    const aside = Math.hypot(f.x - p.hip.x - (i ? 0.092 : -0.092), f.z - p.hip.z)
    const lift = p.hip.y - 0.085 - Math.sqrt(Math.max(0, 0.855 ** 2 - aside ** 2)) - f.y
    if (lift <= 0) return
    f.y += lift
    toes[i] += Math.asin(Math.min(0.9, lift / 0.19))
  })
  p.toes = toes
  return p
}

/** Metres the bike rolls back while each foot makes one step, and the share of that the foot stands still on the ground. */
const PADDLE = 0.6, PLANTED = 0.64
/** Where a foot is in its step: how far behind its middle place (+), and off the ground. */
function paddling(back: number, i: 0 | 1, pace: number) {
  const t = (((back / pace + i * 0.5) % 1) + 1) % 1
  // On the ground it stays while the bike rolls back over it, so it moves forward as the rider sees it.
  if (t < PLANTED) return { z: pace * (PLANTED / 2 - t), y: 0 }
  const u = (t - PLANTED) / (1 - PLANTED)
  return { z: pace * PLANTED * (smooth(u) - 0.5), y: 0.05 * Math.sin(u * Math.PI) }
}

/** `steer` -1..1 turns the head into the corner; `stopped` 0..1 puts the left foot down. */
export function ridingPose(model: Seat, steer = 0, halted = 0, motion: Partial<Motion> = {}): Pose {
  const { speed = 0, lean: roll = 0, brake = 0, drive = 0, rough = 0, pitch = 0, hop = 0, paddle = 0, back = 0, slide = 0 } = motion
  const stopped = Math.max(halted, paddle), out = Math.abs(slide), inside = slide > 0 ? 1 : 0
  const moving = 1 - stopped
  const now = performance.now() / 1000
  const tuck = smooth((Math.abs(speed) - 12) / 26) // crouch behind the screen at speed
  const stand = Math.max(hop, rough * moving * smooth((Math.abs(speed) - 2) / 6)) // up on the pegs over bad ground, or for a hop
  const into = Math.max(-1, Math.min(1, roll / 0.6)) * moving // shift the body into the corner
  const jolt = stand * Math.sin(now * 17) * 0.012
  const crouch = model.crouch * (1 - stopped * 0.35) + tuck * 0.2 + drive * 0.06 - brake * 0.12 + pitch * 0.7 * moving + stand * 0.14
  const lean = Math.max(-0.05, Math.min(1.15, crouch))
  const hip = model.hip.clone().add(v(into * 0.075, stand * 0.1 + jolt, -brake * 0.05 + tuck * 0.03))
  const chest = v(into * 0.13 * (1 - out * 1.5), hip.y + Math.cos(lean) * 0.5 + Math.sin(now * 1.6) * 0.003, hip.z - Math.sin(lean) * 0.5)
  // The foot goes down on the side the bike leans to, as high up the bike as the ground is there.
  const right = smooth((roll - 0.04) / 0.12), ground = 0.05 + 0.38 * Math.tan(Math.min(0.6, Math.abs(roll)))
  const down = (i: 0 | 1, much: number) => model.pegs[i].clone().lerp(v(i ? 0.38 : -0.38, ground, model.pegs[i].z + 0.02), much)
  // On a tall bike the rider sits lower into the saddle, slides forward and steps shorter, feet close in.
  const tall = Math.max(0, Math.min(1, (model.hip.y - 0.87) / 0.14)), wide = 0.33 - 0.06 * tall, pace = PADDLE * (1 - tall * 0.35)
  hip.y -= paddle * tall * 0.055
  chest.y -= paddle * tall * 0.055
  /** Both feet down, pushing by turns, each at the height of the ground on its own side. */
  const foot = (i: 0 | 1) => {
    const at = down(i, stopped * (i ? right : 1 - right))
    if (out > 0 && i === inside) {
      // Drifting: the inside leg is held out ahead with the boot skimming the road, ready to catch the bike.
      // From a tall saddle, or with little lean, the leg reaches less far.
      const short = Math.max(0, 1 - Math.abs(roll) / 0.6) * (0.5 + 0.5 * tall), x = 0.46 - 0.14 * short, ahead = 0.46 - 0.24 * short, skim = 0.012 * (1 + Math.sin(now * 31))
      at.lerp(v(i ? x : -x, 0.05 + x * Math.tan(Math.min(0.75, Math.abs(roll))) + skim, model.hip.z - ahead), out)
    }
    if (paddle <= 0) return at
    const step = paddling(back, i, pace)
    return at.lerp(v(i ? wide : -wide, 0.05 + (i ? 0.38 : -0.38) * Math.tan(Math.max(-0.6, Math.min(0.6, roll))) + step.y, model.pegs[i].z * (1 - tall) + model.hip.z * tall - 0.06 + step.z), paddle)
  }
  // The body rocks with the push, and the rider glances back over the shoulder.
  const push = paddle * Math.cos((back / pace) * Math.PI * 4)
  hip.z += push * 0.006
  chest.z += push * 0.012 - paddle * 0.03
  chest.x += paddle * 0.03
  const across = model.grips[1].clone().sub(model.grips[0]).normalize()
  return tiptoe({
    hip,
    chest,
    grip: [1, 1],
    bars: model.bars ? [model.bars[0].clone(), model.bars[1].clone()] : [across.clone().negate(), across],
    head: v(chest.x * 0.9, chest.y + 0.21 - tuck * 0.02, chest.z - 0.04 - lean * 0.05),
    hands: [model.grips[0].clone().add(v(0, 0.022, 0.012)), model.grips[1].clone().add(v(0, 0.022, 0.012))],
    feet: [foot(0), foot(1)],
    // Elbows bend out further when braced under braking or tucked in.
    elbows: v(0.8 + brake * 0.3 - tuck * 0.3, -0.6, 0.2),
    // The inside knee opens out through a corner; knees hug the tank otherwise.
    knees: v(0.25 + stopped * 0.2 + Math.abs(into) * 0.35 - tuck * 0.1, 0.3, -1),
    turn: -steer * 0.45 * (1 - out) - paddle * 0.4,
    // Heel first, toes up, on the boot that is out.
    toes: inside ? [0, -0.22 * out] : [-0.22 * out, 0],
  })
}

const mix = (from: number, to: number, t: number) => from + (to - from) * t
const smooth = (t: number) => { const x = Math.max(0, Math.min(1, t)); return x * x * (3 - 2 * x) }
/** How far the gait phase advances per metre at this speed (m/s), so planted feet never slide. */
export const strideRate = (speed: number) => (Math.PI * 2) / strideLength(speed)

export interface Moves {
  /** 0..1 off the ground */
  air?: number
  /** Upward speed in the air, metres per second; once down, what it was on landing */
  flight?: number
  /** 0..1 knees bent */
  crouch?: number
  /** 0..1 gathering for a jump, arms drawn back */
  load?: number
  /** Leaning forward (+) or back (-), radians */
  lean?: number
  /** Turning on the spot, right (+) or left (-), up to 1 */
  spin?: number
}

/** Upper arm and forearm, and where the shoulder sits from the chest, for swinging arms */
const ARM = [0.285, 0.265], SHOULDER = v(0.185, -0.06, 0.005)
/** A curve from a to b that sets out and arrives at the given speeds. */
const glide = (a: number, b: number, out: number, into: number, t: number) => { const u = t * t, w = u * t; return (2 * w - 3 * u + 1) * a + (w - 2 * u + t) * out + (3 * u - 2 * w) * b + (w - u) * into }

/**
 * Standing, walking and running. `phase` (radians) goes round once per `strideLength(speed)`
 * metres, so a planted foot stays where it is on the ground while the body passes over it. When
 * someone turns on the spot it goes round once per `TURN_STRIDE` radians: the feet step round.
 * In a jump the legs stretch at take-off, are drawn up at the top and reach for the ground again;
 * at a run one leads and the other trails, and the leading foot is the one that lands.
 */
export function walkingPose(phase: number, speed: number, { air = 0, flight: speedUp, crouch = 0, load = 0, lean = 0, spin = 0 }: Moves = {}): Pose {
  const now = performance.now() / 1000
  const pace = Math.abs(speed)
  const amount = smooth(pace / 0.7)
  const run = smooth((pace - 1.9) / 1.6), sprint = smooth((pace - 3) / 1.8)
  const idle = 1 - amount
  // Walking always has a foot down; running has moments with neither.
  const planted = mix(0.6, 0.3, run)
  const reach = planted * strideLength(pace)
  const front = reach * mix(0.47, 0.42, run), back = reach - front
  const heel = mix(0.6, 1.02, run)
  // Where in the jump: 1 leaving the ground, 0 at the top, -1 coming down.
  const flight = speedUp === undefined ? 0 : Math.max(-1, Math.min(1, speedUp / LEAP))
  const tuck = air * smooth((0.88 - flight) / 0.55) * smooth((flight + 1) / 0.6), launch = air * smooth((flight - 0.45) / 0.4), falling = air * smooth(-flight / 0.7)
  const bound = smooth(pace / 3.2), ahead = (((phase / (Math.PI * 2)) % 1) + 1) % 1 >= 0.5 ? -1 : 1

  const leg = (side: number) => {
    const u = (((phase / (Math.PI * 2) + (side > 0 ? 0.5 : 0)) % 1) + 1) % 1
    let z: number, toe: number, up = 0
    // Turned from the body: left behind while planted, then swung ahead into the turn.
    let yaw = planted * TURN_STRIDE * 0.5 * spin * (1 - air)
    if (u < planted) {
      const t = u / planted
      z = mix(-front, back, t)
      yaw *= t * 2 - 1
      // Lands on the heel, rolls over the sole and pushes off with the toes.
      toe = -0.27 * (1 - smooth(t / 0.2)) * (1 - run) + heel * smooth((t - 0.52) / 0.48)
    } else {
      const t = (u - planted) / (1 - planted), pull = (reach / planted) * (1 - planted)
      // The foot trails off the ground, is carried through and is already drawing back as it lands.
      z = glide(back, -front, pull * mix(0.55, 0.42, run), pull * mix(0.25, 0.3, run), t)
      yaw *= 1 - smooth(t) * 2
      // Walking, the sole skims past the ground; running, the heel is flung up behind before the knee drives on.
      const kick = Math.max(0, Math.sin(Math.PI * Math.min(1, t / 0.72)))
      toe = mix(mix(heel, -0.27, smooth(t * 1.25)), mix(heel, -0.05, smooth((t - 0.15) / 0.75)) + kick * 0.42 * (0.5 + sprint * 0.5), run)
      up = mix(Math.sin(Math.PI * t ** 0.62) * 0.062, Math.sin(Math.PI * t ** 0.74) ** 1.15 * mix(0.26, 0.42, sprint), run)
      up = Math.max(up * amount, Math.sin(Math.PI * t) * 0.045 * Math.abs(spin))
    }
    toe *= amount
    const lead = side === ahead, tiptoe = launch * 0.95 * (1 - run * (lead ? 1 : 0.2))
    const at = v(side * mix(0.1, 0.075, amount), 0.06 + up + Math.max(0, Math.sin(Math.max(toe, tiptoe))) * 0.14, z * amount)
    // Drawn up under the body from a stand; at a run one knee drives forward and the other leg trails.
    const drawn = v(side * 0.12, 0.23 + (side < 0 ? 0.05 : 0), 0.06), stride = lead ? v(side * 0.09, 0.33, -0.47) : v(side * 0.09, 0.34, 0.5)
    return { at: at.applyAxisAngle(UP_Y, yaw).lerp(drawn.lerp(stride, bound), tuck), toe: mix(Math.max(toe, tiptoe), mix(0.5, lead ? 0.12 : 1.25, bound), tuck) - falling * (1 - tuck) * 0.12 * (1 - bound), yaw }
  }
  const left = leg(-1), right = leg(1)

  // Walking vaults over a straight leg; running sinks onto it and springs off.
  const over = Math.cos(2 * (phase - planted * Math.PI)), onto = Math.cos(phase - planted * Math.PI)
  const bob = over * mix(0.017, -0.04, run) * amount * (1 - air)
  const hipY = 0.985 - mix(0.028, 0.06, run) * amount + bob - crouch * 0.25 + launch * 0.03
  const sway = Math.sin(now * 0.7) * 0.012 * idle - onto * 0.024 * amount * (1 - run * 0.5) * (1 - air)
  const tilt = 0.035 * amount + 0.15 * run + lean + crouch * 0.52 + tuck * 0.12 * (1 - bound * 0.5) - launch * 0.06
  const chest = v(sway * 0.4, hipY + Math.cos(tilt) * 0.485, crouch * 0.09 - Math.sin(tilt) * 0.485)

  // The hips turn with the leading leg and drop toward the one in the air; the shoulders go the other way.
  const swing = Math.cos(phase - planted * Math.PI * 0.2) * amount * (1 - tuck * 0.4)
  const hips = -swing * mix(0.085, 0.13, run), shoulders = swing * mix(0.07, 0.17, run)
  const hand = (side: number) => {
    const s = swing * side
    // Angles of the upper arm (forward +) and the elbow, and how far the arm is held out.
    let arm = mix(s > 0 ? s * 0.36 : s * 0.42, s > 0 ? s * 0.55 - 0.12 : s * 0.85 - 0.12, run), elbow = mix(0.2 + Math.max(0, s) * 0.3, 1.5 + s * 0.28, run), out = mix(0.11, 0.16, run)
    // Drawn back to gather, thrown up at take-off, wide to come down, and forward to steady the landing.
    const steady = Math.max(0, crouch - load * 0.6) * (1 - air)
    arm += -0.8 * load + steady * 0.75
    elbow += 0.35 * load + steady * 0.5
    out += steady * 0.25
    const high = air * smooth((1 - flight) / 0.8) * smooth((flight + 1) / 0.6) * (1 - bound * 0.65)
    arm = mix(arm, 1.4, high)
    elbow = mix(elbow, 0.55, high)
    out = mix(out, 0.45, Math.max(high, tuck * bound * 0.8))
    arm = mix(arm, 0.55, falling * (1 - tuck) * (1 - bound * 0.6))
    out = mix(out, 0.75, falling * (1 - tuck) * (1 - bound * 0.4))
    const at = v(side * SHOULDER.x, SHOULDER.y, SHOULDER.z).applyAxisAngle(UP_Y, shoulders).add(chest)
    const flat = (angle: number, length: number, o: number) => v(side * Math.sin(o) * length, -Math.cos(angle) * Math.cos(o) * length, -Math.sin(angle) * Math.cos(o) * length)
    // Running, the forearm crosses a little in front of the chest.
    return at.add(flat(arm, ARM[0], out)).add(flat(arm + elbow, ARM[1], out * 0.6 - run * (0.3 + Math.max(0, s) * 0.3) * (1 - tuck)))
  }

  return {
    hip: v(sway, hipY, crouch * 0.09),
    chest,
    // The head rides level over it all.
    head: v(sway * 0.2, chest.y + 0.235 - bob * 0.25, chest.z - 0.01 - tilt * 0.03),
    hands: [hand(-1), hand(1)],
    feet: [left.at, right.at],
    toes: [left.toe, right.toe],
    ...(spin && {
      ankles: [left, right].map((f) => new Quaternion().setFromAxisAngle(UP_Y, f.yaw).multiply(new Quaternion().setFromAxisAngle(RIGHT_X, -f.toe))) as [Quaternion, Quaternion],
      legs: [left, right].map((f) => v(0, 0, -1).applyAxisAngle(UP_Y, f.yaw)) as [Vector3, Vector3],
    }),
    loose: true,
    curl: 0.75 * run * (1 - air * 0.6),
    pelvis: { yaw: hips * (1 - air), list: -onto * mix(0.06, 0.045, run) * amount * (1 - air) },
    twist: shoulders - hips * (1 - air),
    elbows: v(0.4, -0.3 * run, 1),
    knees: v(0, 0, -1),
    // Standing still, look about now and then.
    turn: -spin * 0.3 + (1 - Math.abs(spin)) * idle * (1 - air) * Math.max(-0.7, Math.min(0.7, Math.sin(now * 0.45) * 1.6 * Math.max(0, Math.sin(now * 0.17)))),
  }
}

/** Someone who has stopped: weight on one leg, reading a phone, looking about or talking with their hands. */
export function standingPose(seed: number, doing: 'phone' | 'look' | 'talk', now: number): Pose {
  const p = walkingPose(seed, 0), t = now + seed * 3, lean = Math.sin(t * 0.21) > 0 ? 1 : -1, ease = smooth(Math.abs(Math.sin(t * 0.21)) * 4)
  const shift = 0.028 * lean * ease
  p.hip.x += shift
  p.chest.x += shift * 0.45
  p.head.x += shift * 0.3
  p.feet[lean > 0 ? 0 : 1].z -= 0.07 * ease
  if (doing === 'phone') {
    p.hands[1] = v(0.09, p.chest.y - 0.2 + Math.sin(t * 1.1) * 0.006, -0.27)
    p.arms = [v(-0.4, 0, 1), v(0.5, -0.8, 0.35)]
    p.head.z -= 0.045
    p.recline = -0.42
    p.turn = -0.1
  } else if (doing === 'talk') {
    const beat = smooth(Math.sin(t * 0.8) * 2)
    p.hands[1] = v(0.24, p.chest.y - 0.33 + beat * (0.13 + Math.sin(t * 3.1) * 0.035), -0.17 - beat * 0.1)
    p.arms = [v(-0.4, 0, 1), v(0.7, -0.7, 0.4)]
    p.recline = Math.sin(t * 2.3) * 0.035
  }
  return p
}

/**
 * On a stool half a metre high, at a table or with the hands in the lap. `bite` 0..1 lifts the right
 * hand to the mouth; `drink` tips the head back for a sip instead of bending to a mouthful.
 */
export function sittingPose(bite: number, table = true, drink = false): Pose {
  const now = performance.now() / 1000
  // Nobody sits like a statue: the weight shifts slowly, and between bites the eyes wander.
  const shift = Math.sin(now * 0.41) * 0.012 + Math.sin(now * 0.23 + 1) * 0.01
  const idle = 1 - bite
  const wander = Math.max(-1, Math.min(1, Math.sin(now * 0.37) * 1.8)) * smooth(Math.sin(now * 0.19 + 0.6) * 2)
  // Leaning on the table, or with a rounder back over the lap.
  const lean = (table ? 0.2 : 0.14) + bite * (drink ? -0.05 : 0.1) + Math.sin(now * 0.29) * 0.015
  // Chews after each mouthful.
  const chew = drink ? 0 : idle * smooth(Math.sin(now * 0.8) * 3) * Math.sin(now * 8) * 0.02
  const hip = v(shift * 0.4, 0.6, 0.03)
  const chest = v(shift, hip.y + Math.cos(lean) * 0.475 + Math.sin(now * 1.6) * 0.003, hip.z - Math.sin(lean) * 0.475)
  const head = v(shift * 0.8, chest.y + 0.228, chest.z - 0.03 - lean * 0.1)
  const rest = table ? v(0.17, 0.81, -0.36) : v(0.13, 0.76, -0.3)
  const mouth = v(0.05, head.y - 0.1, head.z - 0.13)
  const right = rest.lerp(mouth, bite).add(v(0.05, 0, -0.03).multiplyScalar(Math.sin(Math.PI * bite)))
  return {
    hip, chest, head,
    hands: [table ? v(-0.2, 0.8, -0.32) : v(-0.13, 0.74, -0.28), right],
    feet: table ? [v(-0.12, 0.06, -0.4), v(0.13, 0.06, -0.46)] : [v(-0.1, 0.06, -0.42), v(0.1, 0.06, -0.42)],
    loose: true,
    elbows: v(0.7, -0.6, 0.35),
    knees: v(0.12, 0.6, -1),
    turn: idle * wander * 0.5,
    // Sits on the hips, tipped a little back, rather than folding at the waist.
    trunk: new Quaternion().setFromAxisAngle(v(1, 0, 0), -lean * 0.4 * bite),
    recline: chew + (drink ? bite * 0.28 - idle * 0.06 : -0.12 - (1 - Math.abs(wander)) * idle * 0.16),
  }
}

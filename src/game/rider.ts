// A jointed rider in full gear. Limbs are posed each frame with two-bone inverse kinematics,
// so hands follow the grips, feet stay on the pegs, and the same figure can walk and sit.
import { Group, Mesh, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry, type Material, type Object3D } from 'three'
import type { Character } from '../config/characters'
import { Builder, lacquer, loft, MAT, std, UP, type Ring } from './builder'

/** A tapered limb from y = 0 to y = 1 with a padded profile. */
function limb(radii: number[], depth = 1): BufferGeometry {
  const rings: Ring[] = radii.map((r, i) => ({ p: [0, 0, i / (radii.length - 1)], w: r, h: r * depth, n: 2.3 }))
  return loft(rings, 14, 3).rotateX(-Math.PI / 2)
}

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
function bend(root: Vector3, end: Vector3, a: number, b: number, hint: Vector3, out: Vector3) {
  axis.subVectors(end, root)
  const d = Math.min(a + b - 0.001, Math.max(Math.abs(a - b) + 0.001, axis.length()))
  axis.normalize()
  const x = (a * a - b * b + d * d) / (2 * d)
  side.copy(hint).addScaledVector(axis, -hint.dot(axis)).normalize()
  return out.copy(root).addScaledVector(axis, x).addScaledVector(side, Math.sqrt(Math.max(0, a * a - x * x)))
}

function head(c: Character) {
  const group = new Group()
  const skin = std(c.skin, 0, 0.6)
  const b = new Builder()
  b.shell([
    { p: [0, -0.01, -0.1], w: 0.03, h: 0.045 }, { p: [0, 0, -0.07], w: 0.082, h: 0.11 }, { p: [0, 0.008, 0], w: 0.092, h: 0.125 },
    { p: [0, 0.012, 0.07], w: 0.075, h: 0.105 }, { p: [0, 0.015, 0.1], w: 0.03, h: 0.05 },
  ], skin)
  b.capsule([0, 0.005, -0.1], [0, -0.03, -0.112], 0.014, skin) // nose
  for (const s of [-1, 1]) {
    b.blob([s * 0.033, 0.018, -0.096], [0.024, 0.014, 0.012], std('#f4efe9', 0, 0.3))
    b.blob([s * 0.033, 0.018, -0.102], [0.01, 0.011, 0.006], std('#2a1a10', 0, 0.2))
    b.box([s * 0.034, 0.043, -0.098], [0.042, 0.008, 0.008], std(c.hair, 0, 0.9))
    b.blob([s * 0.093, 0, 0.005], [0.022, 0.048, 0.032], skin)
  }
  b.blob([0, -0.058, -0.088], [0.042, 0.011, 0.014], std('#8e4a40', 0, 0.5)) // mouth
  group.add(b.build())

  const hair = std(c.hair, 0.1, 0.75)
  const h = new Builder()
  const cap = (y: number, sx: number, sy: number, sz: number) =>
    h.add(new SphereGeometry(0.5, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), hair, [0, y, 0.01], [0.28, 0, 0], [sx, sy, sz])
  cap(0.022, 0.205, c.hairStyle === 'cropped' ? 0.23 : 0.27, 0.235)
  h.blob([0, 0.03, 0.055], [0.18, 0.15, 0.12], hair)
  if (c.hairStyle === 'ponytail') h.tube([[0, 0.05, 0.1], [0, 0.02, 0.17], [0, -0.09, 0.18], [0.01, -0.19, 0.15]], 0.028, hair)
  if (c.hairStyle === 'long') h.shell([{ p: [0, 0, 0.04], w: 0.1, h: 0.09 }, { p: [0, -0.11, 0.075], w: 0.105, h: 0.06 }, { p: [0, -0.21, 0.085], w: 0.075, h: 0.025 }].map((r) => ({ ...r, p: r.p as [number, number, number] })), hair)
  if (c.hairStyle === 'bun') h.blob([0, 0.11, 0.07], [0.09, 0.08, 0.09], hair)
  if (c.hairStyle === 'swept') h.blob([0.015, 0.115, -0.04], [0.16, 0.07, 0.12], hair, [0.25, 0, -0.2])
  const locks = h.build()
  group.add(locks)
  if (c.beard) {
    const bb = new Builder()
    bb.shell([{ p: [0, -0.07, -0.085], w: 0.028, h: 0.02 }, { p: [0, -0.078, -0.055], w: 0.07, h: 0.045 }, { p: [0, -0.06, -0.01], w: 0.088, h: 0.045 }], hair)
    group.add(bb.build())
  }

  const helmet = new Group()
  const shell = lacquer(c.helmetColor)
  const visor = std('#0c1016', 0.9, 0.06, { transparent: true, opacity: 0.82 })
  const e = new Builder()
  const open = c.helmet === 'open'
  // Crown and back
  e.add(new SphereGeometry(0.5, 32, 20, 0, Math.PI * 2, 0, Math.PI * (open ? 0.5 : 0.58)), shell, [0, 0.022, 0.008], [open ? 0.25 : 0.14, 0, 0], [0.265, 0.285, 0.29])
  e.add(new TorusGeometry(0.1, 0.012, 8, 28, Math.PI), MAT.rubber, [0, -0.02, 0.055], [-Math.PI / 2, 0, 0], [1.15, 1, 1])
  if (open) {
    for (const s of [-1, 1]) {
      e.shell([{ p: [s * 0.108, -0.04, -0.02], w: 0.016, h: 0.07 }, { p: [s * 0.112, -0.035, 0.06], w: 0.022, h: 0.08 }], shell)
      e.add(new TorusGeometry(0.03, 0.008, 8, 20), MAT.chrome, [s * 0.038, 0.095, -0.118], [-0.35, 0, 0])
      e.blob([s * 0.038, 0.095, -0.118], [0.056, 0.05, 0.014], visor, [-0.35, 0, 0])
    }
    e.add(new TorusGeometry(0.128, 0.009, 6, 36), MAT.leather, [0, 0.07, 0.008], [Math.PI / 2 - 0.25, 0, 0], [1.02, 1.1, 1])
  } else {
    // Chin bar
    e.tube([[-0.115, -0.04, 0.02], [-0.098, -0.078, -0.082], [0, -0.092, -0.142], [0.098, -0.078, -0.082], [0.115, -0.04, 0.02]], c.helmet === 'adventure' ? 0.036 : 0.033, shell)
    e.add(new SphereGeometry(0.5, 28, 12, Math.PI * 1.1, Math.PI * 0.8, Math.PI * 0.36, Math.PI * 0.27), visor, [0, 0.02, 0.0], [0, 0, 0], [0.272, 0.29, 0.3])
    for (const s of [-1, 1]) e.cyl([s * 0.133, 0.012, -0.012], 0.028, 0.012, MAT.plastic)
    e.blob([0, -0.085, -0.155], [0.07, 0.022, 0.03], MAT.plastic)
  }
  if (c.helmet === 'adventure') e.shell([{ p: [0, 0.118, -0.2], w: 0.06, h: 0.006 }, { p: [0, 0.122, -0.12], w: 0.105, h: 0.01 }, { p: [0, 0.11, -0.07], w: 0.11, h: 0.008 }], lacquer(c.accent))
  if (c.helmet === 'sport') e.shell([{ p: [0, 0.07, 0.09], w: 0.07, h: 0.02 }, { p: [0, 0.055, 0.19], w: 0.085, h: 0.008 }], lacquer(c.accent))
  e.add(new TorusGeometry(0.139, 0.007, 6, 32, Math.PI), lacquer(c.accent), [0, 0.025, 0.01], [0, Math.PI / 2, 0], [1.02, 1.02, 1])
  helmet.add(e.build())
  group.add(helmet)

  return { group, helmet, locks }
}

export interface Pose {
  hip: Vector3
  chest: Vector3
  head: Vector3
  hands: [Vector3, Vector3]
  feet: [Vector3, Vector3]
  elbows: Vector3
  knees: Vector3
}

export interface Rider {
  group: Group
  pose(p: Pose): void
  setHelmet(on: boolean): void
  /** Hide the head and torso so the rider's own view is not blocked */
  setFirstPerson(on: boolean): void
}

export function buildRider(c: Character): Rider {
  const group = new Group()
  const jacket = std(c.jacket, 0.05, 0.68)
  const accent = std(c.accent, 0.05, 0.6)
  const trousers = std(c.trousers, 0, 0.82)
  const armour = std(c.jacket, 0.1, 0.62)
  const boots = std(c.boots, 0.15, 0.5)
  const gloves = std(c.gloves, 0.05, 0.55)
  const k = c.build

  // Torso: a jacket shell from hips (y 0) to shoulders (y 1), with zip, stripes and pads.
  const torso = new Group()
  const t = new Builder()
  const ring = (y: number, w: number, d: number): Ring => ({ p: [0, 0, y], w, h: d, n: 2.8 })
  const body = loft([ring(0, 0.16 * k, 0.118), ring(0.18, 0.152 * k, 0.112), ring(0.45, 0.166 * k, 0.126), ring(0.72, 0.2 * k, 0.14), ring(0.9, 0.212 * k, 0.124), ring(1.0, 0.152 * k, 0.092), ring(1.06, 0.06, 0.055)], 28, 4).rotateX(-Math.PI / 2)
  t.add(body, jacket)
  t.box([0, 0.55, -0.133], [0.012, 0.78, 0.014], MAT.alloy) // zip
  t.add(new TorusGeometry(0.158 * k, 0.014, 8, 32), MAT.leather, [0, 0.08, 0], [Math.PI / 2, 0, 0], [1, 0.74, 1]) // belt
  for (const s of [-1, 1]) t.box([s * 0.075 * k, 0.7, -0.137], [0.075, 0.07, 0.016], accent)
  t.box([0, 0.72, 0.142], [0.24 * k, 0.06, 0.012], accent)
  t.box([0, 0.6, 0.135], [0.2 * k, 0.012, 0.012], std('#e8eef0', 0.6, 0.2)) // reflective strip
  if (c.backpack) {
    t.shell([{ p: [0, 0.34, 0.15], w: 0.09, h: 0.04, n: 4 }, { p: [0, 0.55, 0.19], w: 0.13, h: 0.075, n: 4 }, { p: [0, 0.84, 0.17], w: 0.1, h: 0.055, n: 4 }], std('#23262b', 0.05, 0.75))
    for (const s of [-1, 1]) t.tube([[s * 0.1, 0.82, 0.14], [s * 0.12, 1.0, 0.03], [s * 0.11, 0.82, -0.13], [s * 0.11, 0.55, -0.11]], 0.012, MAT.plastic)
  }
  torso.add(t.build())
  group.add(torso)

  const neck = mesh(limb([0.052, 0.046]), std(c.skin, 0, 0.6))
  const collar = mesh(new TorusGeometry(0.062, 0.022, 10, 28), jacket)
  const face = head(c)
  face.group.scale.setScalar(1.1)
  group.add(neck, collar, face.group)

  const pelvis = mesh(new SphereGeometry(0.5, 20, 14), trousers)
  pelvis.scale.set(0.31 * k, 0.21, 0.225)
  group.add(pelvis)

  const sides = [-1, 1].map((s) => {
    const upper = mesh(limb([0.084 * k, 0.074 * k, 0.062, 0.058]), jacket)
    const fore = mesh(limb([0.062, 0.064, 0.05, 0.042]), jacket)
    const shoulder = mesh(new SphereGeometry(0.5, 16, 12), armour)
    shoulder.scale.set(0.15 * k, 0.16, 0.165)
    const elbow = mesh(new SphereGeometry(0.062, 16, 12), armour)
    const thigh = mesh(limb([0.118 * k, 0.108, 0.08], 1.05), trousers)
    const shin = mesh(limb([0.08, 0.084, 0.066, 0.062]), trousers)
    const knee = mesh(new SphereGeometry(0.081, 16, 12), std(c.trousers, 0.1, 0.65))

    // Gloved hand with fingers curled round the grip
    const h = new Builder()
    h.blob([0, 0, 0.005], [0.085, 0.052, 0.085], gloves)
    for (let i = 0; i < 4; i++) {
      const x = -0.03 + i * 0.02
      h.tube([[x, 0.012, -0.02], [x, 0.004, -0.058], [x, -0.028, -0.05], [x, -0.032, -0.022]], 0.0095, gloves)
    }
    h.capsule([-s * 0.035, -0.005, 0.015], [-s * 0.045, -0.032, -0.02], 0.012, gloves)
    h.box([0, 0.028, -0.012], [0.07, 0.012, 0.035], std(c.accent, 0.3, 0.4)) // knuckle guard
    h.capsule([0, 0, 0.035], [0, 0, 0.07], 0.035, gloves) // cuff
    const hand = h.build()

    const f = new Builder()
    f.shell([{ p: [0, 0.0, -0.17], w: 0.038, h: 0.028 }, { p: [0, 0.005, -0.12], w: 0.055, h: 0.04, n: 3 }, { p: [0, 0.015, -0.02], w: 0.056, h: 0.052, n: 3 }, { p: [0, 0.02, 0.055], w: 0.048, h: 0.055 }], boots)
    f.box([0, -0.034, -0.055], [0.108, 0.024, 0.24], MAT.rubber)
    f.capsule([0, 0.02, 0.005], [0, 0.13, 0.005], 0.052, boots)
    f.box([0, 0.075, -0.05], [0.07, 0.018, 0.02], MAT.alloy) // buckle
    const foot = f.build()

    group.add(upper, fore, shoulder, elbow, thigh, shin, knee, hand, foot)
    return { upper, fore, shoulder, elbow, thigh, shin, knee, hand, foot }
  })
  group.scale.setScalar(c.height)

  const spine = new Vector3(), shoulderAt = new Vector3(), hipAt = new Vector3(), joint = new Vector3(), hint = new Vector3(), tmp = new Vector3()
  let firstPerson = false

  return {
    group,
    pose(p) {
      // Targets arrive in real units; undo the height scaling.
      const scale = 1 / c.height
      const hip = tmp.copy(p.hip).multiplyScalar(scale).clone()
      const chest = p.chest.clone().multiplyScalar(scale)
      const headAt = p.head.clone().multiplyScalar(scale)
      span(torso, hip, chest)
      pelvis.position.copy(hip)
      spine.subVectors(chest, hip).normalize()
      span(neck, chest, joint.copy(headAt).addScaledVector(spine, -0.06))
      collar.position.copy(chest).addScaledVector(spine, 0.03)
      collar.rotation.set(Math.PI / 2 + Math.atan2(spine.z, spine.y), 0, 0)
      face.group.position.copy(headAt)

      sides.forEach((part, i) => {
        const s = i ? 1 : -1
        shoulderAt.copy(chest).addScaledVector(spine, -0.055).x += s * 0.215 * k
        const hand = p.hands[i].clone().multiplyScalar(scale)
        hint.set(s * p.elbows.x, p.elbows.y, p.elbows.z)
        bend(shoulderAt, hand, 0.3, 0.29, hint, joint)
        part.shoulder.position.copy(shoulderAt)
        span(part.upper, shoulderAt, joint)
        span(part.fore, joint, hand)
        part.elbow.position.copy(joint)
        part.hand.position.copy(hand)

        hipAt.copy(hip).x += s * 0.095 * k
        const foot = p.feet[i].clone().multiplyScalar(scale)
        const ankle = foot.clone()
        ankle.y += 0.09
        hint.set(s * p.knees.x, p.knees.y, p.knees.z)
        bend(hipAt, ankle, 0.43, 0.43, hint, joint)
        span(part.thigh, hipAt, joint)
        span(part.shin, joint, ankle)
        part.knee.position.copy(joint)
        part.foot.position.copy(foot)
      })
    },
    setHelmet(on) {
      face.helmet.visible = on
      face.locks.visible = !on || c.hairStyle === 'ponytail' || c.hairStyle === 'long'
    },
    setFirstPerson(on) {
      if (on === firstPerson) return
      firstPerson = on
      face.group.visible = neck.visible = collar.visible = !on
      torso.visible = !on
      for (const part of sides) part.shoulder.visible = !on
    },
  }
}

const v = (x: number, y: number, z: number) => new Vector3(x, y, z)

export function ridingPose(model: { hip: Vector3; crouch: number; grips: [Vector3, Vector3]; pegs: [Vector3, Vector3] }, lookBack = 0): Pose {
  const { hip, crouch } = model
  const chest = v(0, hip.y + Math.cos(crouch) * 0.5, hip.z - Math.sin(crouch) * 0.5)
  return {
    hip,
    chest,
    head: v(lookBack, chest.y + 0.2, chest.z - 0.04 - crouch * 0.05),
    hands: [model.grips[0].clone().add(v(0, 0.022, 0.012)), model.grips[1].clone().add(v(0, 0.022, 0.012))],
    feet: model.pegs,
    elbows: v(0.8, -0.6, 0.2),
    knees: v(0.25, 0.3, -1),
  }
}

/** phase advances with distance walked; amount fades the stride in and out. */
export function walkingPose(phase: number, amount: number): Pose {
  const swing = Math.sin(phase) * 0.28 * amount
  const bob = Math.abs(Math.cos(phase)) * 0.03 * amount
  const step = (s: number) => v(s * 0.11, 0.06 + Math.max(0, Math.cos(phase) * s) * 0.09 * amount, swing * s)
  return {
    hip: v(0, 0.995 + bob, 0),
    chest: v(0, 1.48 + bob, -0.03 * amount),
    head: v(0, 1.71 + bob, -0.04 * amount),
    hands: [v(-0.3, 0.93 + bob, swing * 0.9), v(0.3, 0.93 + bob, -swing * 0.9)],
    feet: [step(-1), step(1)],
    elbows: v(0.3, 0, 1),
    knees: v(0, 0, -1),
  }
}

/** On a stool 0.48 m high with a table in front. `bite` 0..1 lifts the right hand to the mouth. */
export function sittingPose(bite: number): Pose {
  const right = v(0.17, 0.8, -0.38).lerp(v(0.04, 1.14, -0.2), bite)
  return {
    hip: v(0, 0.56, 0.02),
    chest: v(0, 1.05, -0.08 - bite * 0.03),
    head: v(0, 1.27, -0.12 - bite * 0.03),
    hands: [v(-0.19, 0.79, -0.36), right],
    feet: [v(-0.14, 0.06, -0.44), v(0.14, 0.06, -0.44)],
    elbows: v(0.8, -0.4, 0.4),
    knees: v(0.15, 0.6, -1),
  }
}

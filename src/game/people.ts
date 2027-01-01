import { helmetFor } from './helmet'
// Scanned-quality people (Microsoft Rocketbox, MIT). Their skeletons follow the same poses as the
// built-in riders, so one set of riding, walking and eating poses drives both.
import { Color, Euler, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3, type Bone, type Object3D, Box3, SkinnedMesh, Sphere } from 'three'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
import type { Character } from '../config/characters'
import { gltfLoader } from '../world/geometry'
import { accessories, dress, tailor } from './outfits'
import { bend, UP_Y, type Pose, type Rider } from './rider'

import { translucent } from '../world/shading'
import { whileShown } from '../world/still'
const RIGHT_X = new Vector3(1, 0, 0)
/** From where a pose puts a foot up to the ankle joint */
const ANKLE = 0.045

export const PASSERS = ['didi', 'bahini', 'dai', 'suman', 'tenzing', 'sabina', 'bikash', 'rohan', 'hari']
const IDS = ['aasha', 'bikash', 'dawa', 'sabina', 'suman', 'tenzing', 'didi', 'bahini', 'dai', 'aayush', 'kiran', 'hari', 'rohan', 'clara']
const models = new Map<string, Object3D>()
const skinLit = new WeakSet<MeshStandardMaterial>()

export const hasPerson = (id: string) => models.has(id)

/** Load everyone once, before the first screen. A model that fails leaves the built-in rider. */
export async function loadPeople() {
  await Promise.all(IDS.map(async (id) => {
    try {
      const { scene } = await gltfLoader.loadAsync(`/people/${id}.glb`)
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return
        o.castShadow = true
        o.frustumCulled = false
        const m = o.material as MeshStandardMaterial
        if (m.name.includes('opacity')) Object.assign(m, { alphaTest: 0.4, transparent: false, depthWrite: true, side: 2 })
        if (m.map) m.map.anisotropy = 8
        m.envMapIntensity = 0.8
      })
      tailor(scene)
      models.set(id, scene)
    } catch (error) {
      console.warn(`Could not load the person "${id}"`, error)
    }
  }))
}

const a = new Vector3(), b = new Vector3(), c = new Vector3()
const rolled = new Quaternion(), hipTurn = new Euler()
const q = new Quaternion(), parentQ = new Quaternion(), worldQ = new Quaternion()

/** Turn a bone so that the line to its child points along `direction` (world space). */
function aim(bone: Bone, child: Object3D, direction: Vector3) {
  bone.getWorldPosition(a)
  child.getWorldPosition(b)
  q.setFromUnitVectors(b.sub(a).normalize(), c.copy(direction).normalize())
  bone.getWorldQuaternion(worldQ).premultiply(q)
  bone.parent!.getWorldQuaternion(parentQ).invert()
  bone.quaternion.copy(parentQ.multiply(worldQ))
  bone.updateWorldMatrix(false, true)
}

export function buildPerson(who: Character): Rider {
  const group = new Group()
  const body = clone(models.get(who.id)!)
  body.rotation.y = Math.PI // they are made facing +z, the game's riders face -z
  group.add(body)
  dress(body, who)
  if (who.tone) body.traverse((o) => {
    if (!(o instanceof Mesh) || (o.material as MeshStandardMaterial).name.includes('body')) return
    const m = (o.material as MeshStandardMaterial).clone()
    m.color.multiply(new Color(who.tone))
    o.material = m
  })
  // Light softens into skin and glows at its edges.
  body.traverse((o) => {
    const m = o instanceof Mesh ? (o.material as MeshStandardMaterial) : null
    if (m && m.name.includes('head') && !m.name.includes('opacity') && !skinLit.has(m)) skinLit.add(translucent(m, '#ff7a55', 0.35))
  })
  const extras = accessories(who)
  for (const e of extras) group.add(e.object)

  const bones = new Map<string, Bone>()
  body.traverse((o) => { if ((o as Bone).isBone) bones.set(o.name.replace(/^Bip01_?/, ''), o as Bone) })
  const get = (name: string) => bones.get(name)!
  const headMeshes: Mesh[] = []
  body.traverse((o) => { if (o instanceof Mesh && !(o.material as MeshStandardMaterial).name.includes('body')) headMeshes.push(o) })

  // Remember the pose they were made in; every frame starts from it.
  group.updateWorldMatrix(true, true)
  const rest = [...bones.values()].map((bone) => ({ bone, position: bone.position.clone(), quaternion: bone.quaternion.clone() }))
  const restWorld = new Map(['Head', 'L_Foot', 'R_Foot', 'Pelvis'].map((n) => [n, get(n).getWorldQuaternion(new Quaternion())]))
  const length = (from: string, to: string) => get(from).getWorldPosition(new Vector3()).distanceTo(get(to).getWorldPosition(new Vector3()))
  const size = {
    upperArm: length('L_UpperArm', 'L_Forearm'), forearm: length('L_Forearm', 'L_Hand'),
    /** Wrist to knuckles */
    palm: bones.has('L_Finger2') ? length('L_Hand', 'L_Finger2') : 0.095,
    thigh: length('L_Thigh', 'L_Calf'), calf: length('L_Calf', 'L_Foot'),
  }
  // Poses are written for someone whose hips stand 0.985 m up.
  const hipWide = Math.abs(get('L_Thigh').getWorldPosition(new Vector3()).x)
  const scale = (0.95 / get('Pelvis').getWorldPosition(new Vector3()).y) * who.height
  body.scale.setScalar(scale)

  const palm = size.palm * scale
  /** 0..1: on some hands the first finger joint is well past the knuckle, so the fingers must fold later and more */
  const late = Math.min(1, Math.max(0, (palm - 0.1) / 0.025)), mixed = (x: number, y: number) => x + (y - x) * late
  const CURL = [[0, mixed(-0.8, -1), mixed(-0.6, -0.1)], [0, mixed(-0.86, -0.88), mixed(0.5, 0.48)], [0, mixed(-0.1, -0.22), 0.97]] as [number, number, number][]
  const SLOPE = new Vector3(0, mixed(-0.32, -0.42), -1).normalize()

  // Measure the skull and hair above the neck, so the helmet fits this head.
  group.updateWorldMatrix(true, true)
  const headBone = get('Head'), headAt = headBone.getWorldPosition(new Vector3())
  const skull = new Box3(), point = new Vector3()
  body.traverse((o) => {
    if (!(o instanceof SkinnedMesh) || (o.material as MeshStandardMaterial).name.includes('body')) return
    const index = o.skeleton.bones.indexOf(headBone)
    if (index < 0) return
    const position = o.geometry.getAttribute('position'), joints = o.geometry.getAttribute('skinIndex'), weights = o.geometry.getAttribute('skinWeight')
    for (let i = 0; i < position.count; i++) {
      let onHead = 0
      for (let k = 0; k < 4; k++) if (joints.getComponent(i, k) === index) onHead += weights.getComponent(i, k)
      if (onHead < 0.9) continue
      point.fromBufferAttribute(position, i).applyMatrix4(o.bindMatrix).applyMatrix4(o.skeleton.boneInverses[index]).applyMatrix4(headBone.matrixWorld).sub(headAt)
      if (point.y > 0.03) skull.expandByPoint(point) // long hair below may show
    }
  })
  if (skull.isEmpty()) skull.set(new Vector3(-0.1, 0.03, -0.13), new Vector3(0.1, 0.23, 0.12))
  // Made when first worn: it is slow to build, and passers-by never need one.
  let helmet: Object3D | null = null
  const headRest = headBone.getWorldQuaternion(new Quaternion()).invert()
  const turned = new Quaternion()

  const world = new Quaternion()
  const target = new Vector3(), root = new Vector3(), joint = new Vector3(), hint = new Vector3(), dir = new Vector3()
  const toWorld = (local: Vector3, out: Vector3) => group.localToWorld(out.copy(local))
  const along = (local: Vector3, out: Vector3) => out.copy(local).applyQuaternion(world)

  function limb(upper: string, lower: string, end: string, goal: Vector3, lengthA: number, lengthB: number, towards: Vector3) {
    const k = group.getWorldScale(a).x
    get(upper).getWorldPosition(root)
    bend(root, goal, lengthA * k, lengthB * k, towards, joint)
    aim(get(upper), get(lower), dir.subVectors(joint, root))
    get(lower).getWorldPosition(root)
    aim(get(lower), get(end), dir.subVectors(goal, root))
  }

  /** Aim a hand or finger joint, part of the way while the hand is still closing. */
  const open = new Quaternion()
  const barX = new Vector3(), barY = new Vector3(), barZ = new Vector3()
  const wrist = new Vector3(), tip = new Vector3(), axis = new Vector3(), have = new Vector3(), want = new Vector3()
  function close(bone: Bone, child: Object3D, direction: Vector3, amount: number) {
    open.copy(bone.quaternion)
    aim(bone, child, direction)
    if (amount >= 1) return
    bone.quaternion.slerpQuaternions(open, bone.quaternion.clone(), amount)
    bone.updateWorldMatrix(false, true)
  }

  /** Turn a last joint, which has nothing to aim at, by the angle between two directions. */
  function tipOver(bone: Bone, was: Vector3, now: Vector3, amount: number) {
    q.setFromUnitVectors(was.normalize(), now.normalize())
    open.identity().slerp(q, amount)
    bone.getWorldQuaternion(worldQ).premultiply(open)
    bone.parent!.getWorldQuaternion(parentQ).invert()
    bone.quaternion.copy(parentQ.multiply(worldQ))
    bone.updateWorldMatrix(false, true)
  }

  /** Turn a hand about its own length until the knuckles run the way the grip does, palm down. */
  function level(hand: Bone, middle: Object3D, inner: Object3D, outer: Object3D, outward: Vector3, amount: number) {
    hand.getWorldPosition(wrist)
    axis.copy(middle.getWorldPosition(tip)).sub(wrist).normalize()
    have.copy(outer.getWorldPosition(tip)).sub(inner.getWorldPosition(wrist)).projectOnPlane(axis).normalize()
    want.copy(outward).projectOnPlane(axis).normalize()
    const angle = Math.atan2(tip.crossVectors(have, want).dot(axis), have.dot(want)) * Math.min(1, amount)
    hand.getWorldQuaternion(worldQ).premultiply(q.setFromAxisAngle(axis, angle))
    hand.parent!.getWorldQuaternion(parentQ).invert()
    hand.quaternion.copy(parentQ.multiply(worldQ))
    hand.updateWorldMatrix(false, true)
  }

  function keepLevel(name: string, turn = 0, tip = 0, base?: Quaternion) {
    const bone = get(name)
    worldQ.copy(world)
    if (base) worldQ.multiply(base)
    if (turn) worldQ.multiply(q.setFromAxisAngle(UP_Y, turn))
    if (tip) worldQ.multiply(q.setFromAxisAngle(RIGHT_X, -tip))
    // rest orientation was measured with the group unrotated
    worldQ.multiply(restWorld.get(name)!)
    bone.parent!.getWorldQuaternion(parentQ).invert()
    bone.quaternion.copy(parentQ.multiply(worldQ))
    bone.updateWorldMatrix(false, true)
  }

  // A relaxed hand and a loose fist, worked out once; every empty hand is somewhere between the two.
  const fingers = (['L', 'R'] as const).flatMap((s, n) => {
    const hand = get(`${s}_Hand`), joint = (name: string) => bones.get(`${s}_Finger${name}`), side = n ? 1 : -1
    const middle = joint('2'), index = joint('1'), little = joint('4')
    if (!middle || !index || !little) return []
    const at = (o: Object3D) => o.getWorldPosition(new Vector3())
    const way = at(middle).sub(at(hand)).normalize(), across = at(little).sub(at(index)).projectOnPlane(way).normalize()
    const palm = way.clone().cross(across).multiplyScalar(side)
    const all = [0, 1, 2, 3, 4].flatMap((f) => ['', '1', '2'].map((j) => joint(`${f}${j}`)).filter((b): b is Bone => !!b))
    const open = all.map((b) => b.quaternion.clone())
    const held = [[12, 38, 62], [62, 150, 200]].map((bends, tight) => {
      for (let f = 1; f <= 4; f++) for (let j = 0; j < 2; j++) {
        const from = joint(`${f}${j || ''}`), to = joint(`${f}${j + 1}`)
        // The outer fingers curl a little more.
        const turn = ((bends[j] + (tight ? 0 : f * 3)) * Math.PI) / 180
        if (from && to) close(from, to, way.clone().multiplyScalar(Math.cos(turn)).addScaledVector(palm, Math.sin(turn)).addScaledVector(across, (f - 2.5) * 0.03), 1)
      }
      const thumb = joint('0'), mid = joint('01'), end = joint('02')
      if (thumb && mid) close(thumb, mid, way.clone().addScaledVector(across, tight ? -0.15 : -0.45).addScaledVector(palm, tight ? 0.75 : 0.35), 0.8)
      if (mid && end) close(mid, end, way.clone().addScaledVector(across, tight ? 0.5 : -0.15).addScaledVector(palm, tight ? 0.7 : 0.3), 1)
      const now = all.map((b) => b.quaternion.clone())
      all.forEach((b, i) => b.quaternion.copy(open[i]))
      hand.updateWorldMatrix(false, true)
      return now
    })
    return all.map((bone, i) => ({ bone, relaxed: held[0][i], fist: held[1][i] }))
  })

  const phase = who.height * 7 + who.build * 13
  let firstPerson = false

  return {
    group,
    pose(p: Pose) {
      for (const r of rest) { r.bone.position.copy(r.position); r.bone.quaternion.copy(r.quaternion) }
      for (const f of fingers) f.bone.quaternion.slerpQuaternions(f.relaxed, f.fist, p.curl ?? 0)
      group.updateWorldMatrix(true, true)
      group.getWorldQuaternion(world)
      const now = performance.now() / 1000 + phase
      const auto = !p.loose && p.hands[0].z < -0.2 ? 1 : 0 // hands held out to the bars

      const pelvis = get('Pelvis')
      // Standing or walking, the hips come down as far as these legs need to reach the ground.
      const reach = (size.thigh + size.calf) * scale * 0.999, upright = Math.min(1, Math.max(0, (p.hip.y - 0.88) / 0.04))
      let sink = 0
      for (const i of [0, 1] as const) {
        const f = p.feet[i], onGround = Math.min(1, Math.max(0, 1 - (f.y - 0.065) / 0.03))
        const aside = Math.hypot(f.x - p.hip.x - (i ? hipWide : -hipWide), f.z - p.hip.z)
        const need = p.hip.y - 0.02 - (f.y + ANKLE) - Math.sqrt(Math.max(0, reach * reach - aside * aside))
        sink = Math.max(sink, Math.min(0.04, need) * onGround * upright)
      }
      toWorld(target.copy(p.hip).setY(p.hip.y - 0.02 - sink), target)
      pelvis.position.copy(pelvis.parent!.worldToLocal(target))
      pelvis.updateWorldMatrix(false, true)

      if (p.trunk) keepLevel('Pelvis', 0, 0, p.trunk)
      else if (p.pelvis) keepLevel('Pelvis', 0, 0, rolled.setFromEuler(hipTurn.set(0, p.pelvis.yaw, p.pelvis.list, 'YXZ')))
      // Spine from hips to chest, then the neck up toward the head, with a little breathing.
      along(dir.subVectors(p.chest, p.hip), hint)
      aim(get('Spine'), get('Neck'), hint)
      // Shoulders turn against the hips as someone walks.
      if (p.twist) {
        const spine = get('Spine2')
        spine.getWorldQuaternion(worldQ).premultiply(q.setFromAxisAngle(UP_Y, p.twist))
        spine.parent!.getWorldQuaternion(parentQ).invert()
        spine.quaternion.copy(parentQ.multiply(worldQ))
        spine.updateWorldMatrix(false, true)
      }
      get('Spine2').scale.setScalar(1 + Math.sin(now * 1.7) * 0.006)
      along(dir.subVectors(p.head, p.chest), hint)
      hint.normalize().lerp(p.trunk ? a.set(0, 1, 0).applyQuaternion(p.trunk).applyQuaternion(world) : a.set(0, 1, 0), 0.35)
      aim(get('Neck'), get('Head'), hint)
      keepLevel('Head', p.turn ?? 0, -(p.recline ?? 0), p.trunk)

      // Eyes blink every few seconds.
      if (now % 4.3 < 0.13) for (const s of ['L', 'R']) {
        const lid = bones.get(`${s}EyeBlinkTop`)
        if (!lid) continue
        lid.getWorldPosition(target).y -= 0.009
        lid.position.copy(lid.parent!.worldToLocal(target))
      }

      for (const [s, i] of [['L', 0], ['R', 1]] as const) {
        const side = i ? 1 : -1
        along(p.arms ? hint.copy(p.arms[i]) : hint.set(side * p.elbows.x, p.elbows.y, p.elbows.z), dir)
        const elbow = dir.clone()
        // The hand target is the grip: the knuckles go just over the top of it, and the wrist as far behind as this palm is long.
        toWorld(target.copy(p.hands[i]), target)
        const grip = p.grip?.[i] ?? auto
        // Directions for a closed hand: x outwards along this grip, y up, z back towards the rider.
        const bar = p.bars?.[i]
        if (bar) { barX.copy(bar).multiplyScalar(side); barZ.crossVectors(barX, UP_Y).normalize(); barY.crossVectors(barZ, barX) }
        else { barX.set(1, 0, 0); barY.set(0, 1, 0); barZ.set(0, 0, 1) }
        const held = (x: number, y: number, z: number, out: Vector3) => along(c.set(0, 0, 0).addScaledVector(barX, x).addScaledVector(barY, y).addScaledVector(barZ, z), out)
        target.addScaledVector(held(-side * 0.008, mixed(0.01, 0.001) - palm * SLOPE.y, mixed(-0.02, -0.04) - palm * SLOPE.z, b), grip)
        limb(`${s}_UpperArm`, `${s}_Forearm`, `${s}_Hand`, target.clone(), size.upperArm * scale, size.forearm * scale, elbow)
        const hand = get(`${s}_Hand`), middle = bones.get(`${s}_Finger2`)
        const shape = p.shape?.[i]
        if (shape && middle) {
          const joint = (n: string) => bones.get(`${s}_Finger${n}`), way = along(shape.fingers, c).clone().normalize(), across = along(shape.little, c).clone().normalize()
          const palm = way.clone().cross(across).multiplyScalar(side)
          close(hand, middle, way, 1)
          if (joint('1') && joint('4')) level(hand, middle, joint('1')!, joint('4')!, across, 1)
          // Fingers together and straight, or folded into the palm.
          for (let f = 1; f <= 4; f++) for (const [a0, b0, k] of [['', '1', 0], ['1', '2', 1]] as const) {
            const from = joint(`${f}${a0}`), to = joint(`${f}${b0}`)
            if (from && to) close(from, to, shape.fist ? palm.clone().addScaledVector(way, k ? -1.1 : 0.25) : way, shape.fist ? 1 : 0.8)
          }
          if (joint('0') && joint('01') && joint('02')) {
            const thumb = shape.fist ? across.clone().negate().addScaledVector(way, 0.2) : way.clone().addScaledVector(across, -0.45)
            close(joint('0')!, joint('01')!, thumb, 0.8)
            close(joint('01')!, joint('02')!, shape.fist ? across.clone().negate() : thumb, 1)
          }
        } else if (grip && middle) {
          close(hand, middle, held(0, SLOPE.y, SLOPE.z, hint).clone(), grip)
          const index = bones.get(`${s}_Finger1`), little = bones.get(`${s}_Finger4`)
          if (index && little) level(hand, middle, index, little, held(side, 0, 0, hint).clone(), grip)
          // The thumb goes under the grip, pointing inward.
          const thumb = bones.get(`${s}_Finger0`), mid = bones.get(`${s}_Finger01`), end = bones.get(`${s}_Finger02`)
          if (thumb && mid) close(thumb, mid, held(-side * 0.55, -0.65, -0.52, hint).clone(), grip)
          if (mid && end) close(mid, end, held(-side * 0.9, -0.3, -0.3, hint).clone(), grip)
          for (let f = 1; f <= 4; f++) {
            const joints = [`${s}_Finger${f}`, `${s}_Finger${f}1`, `${s}_Finger${f}2`, `${s}_Finger${f}Nub`].map((n) => bones.get(n))
            // Over the top, down the front, and back underneath.
            for (let j = 0; j < 3; j++) {
              const way = held(...CURL[j], hint).clone(), from = joints[j], to = joints[j + 1]
              if (from && to) close(from, to, way, grip)
              // These skeletons end at the last joint: the fingertip is turned on from the way the joint before it points.
              else if (from && j) tipOver(from, held(...CURL[j - 1], a).clone(), way, grip)
            }
          }
        }

        along(p.legs ? hint.copy(p.legs[i]) : hint.set(side * p.knees.x, p.knees.y, p.knees.z), dir)
        const knee = dir.clone()
        toWorld(target.copy(p.feet[i]).setY(p.feet[i].y + ANKLE), target)
        limb(`${s}_Thigh`, `${s}_Calf`, `${s}_Foot`, target.clone(), size.thigh * scale, size.calf * scale, knee)
        if (p.ankles) keepLevel(`${s}_Foot`, 0, 0, p.ankles[i])
        else {
          const tip = p.toes?.[i] ?? 0, toes = bones.get(`${s}_Toe0`)
          keepLevel(`${s}_Foot`, 0, tip)
          // Pushing off, the toes stay flat on the ground; they straighten as the foot leaves it.
          const flat = tip > 0 ? Math.min(1, Math.max(0, 1 - (p.feet[i].y - 0.06 - Math.sin(tip) * 0.14) / 0.06)) : 0
          if (toes && flat) {
            toes.getWorldQuaternion(worldQ).premultiply(q.setFromAxisAngle(along(a.set(1, 0, 0), b), tip * flat))
            toes.parent!.getWorldQuaternion(parentQ).invert()
            toes.quaternion.copy(parentQ.multiply(worldQ))
            toes.updateWorldMatrix(false, true)
          }
        }
      }

      for (const e of extras) {
        e.object.visible = !firstPerson && !(helmet?.visible && e.bone === 'Head')
        if (e.bone === 'Eyes') get('LEye').getWorldPosition(target).add(get('REye').getWorldPosition(joint)).multiplyScalar(0.5)
        else get(e.bone).getWorldPosition(target)
        e.object.position.copy(group.worldToLocal(target))
        if (e.bone === 'Head' || e.bone === 'Eyes') {
          // Hats and glasses go with the head, and a hat sits on this person's own crown.
          get('Head').getWorldQuaternion(e.object.quaternion).multiply(headRest).premultiply(group.getWorldQuaternion(turned).invert())
          if (e.hat) e.object.scale.set((skull.max.x - skull.min.x) / 0.18, 1, (skull.max.z - skull.min.z) / 0.225)
          e.object.position.add(a.set(0, e.lift + (e.hat ? skull.max.y : 0), e.back + (e.hat ? (skull.max.z + skull.min.z) / 2 : 0)).applyQuaternion(e.object.quaternion))
          continue
        }
        e.object.position.y += e.lift
        e.object.position.z += e.back
        e.object.rotation.y = e.bone === 'Neck' ? p.twist ?? 0 : 0
        if (e.bone === 'Pelvis') {
          // Wide enough for the stride, front and back; sitting down, there is only the lap.
          let out = 0, bent = false
          for (const s of ['L', 'R']) {
            get(`${s}_Thigh`).getWorldPosition(root); get(`${s}_Calf`).getWorldPosition(joint)
            const drop = root.y - joint.y, reach = Math.hypot(joint.x - root.x, joint.z - root.z)
            if (drop < 0.3 * scale) bent = true
            out = Math.max(out, reach)
          }
          e.object.visible &&= !bent
          e.object.scale.z = 1 + Math.max(0, out - 0.04) * 4.4
        }
      }

      if (helmet?.visible) {
        get('Head').getWorldPosition(target)
        helmet.position.copy(group.worldToLocal(target))
        // Tip and turn exactly as the head does.
        get('Head').getWorldQuaternion(helmet.quaternion).multiply(headRest)
        helmet.quaternion.premultiply(group.getWorldQuaternion(turned).invert())
      }
    },
    rightHand(out) {
      const hand = bones.get('R_Finger2') ?? get('R_Hand')
      hand.getWorldPosition(out)
      return true
    },
    spareHelmet: () => helmetFor(who, skull),
    headAt(position, turn) {
      get('Head').getWorldPosition(position)
      group.worldToLocal(position)
      get('Head').getWorldQuaternion(turn).multiply(headRest).premultiply(group.getWorldQuaternion(turned).invert())
    },
    setHelmet(on) {
      if (on && !helmet) {
        helmet = helmetFor(who, skull)
        helmet.scale.setScalar(firstPerson ? 0 : 1)
        group.add(helmet)
      }
      if (helmet) helmet.visible = on
    },
    setFirstPerson(on) {
      if (on === firstPerson) return
      firstPerson = on
      for (const m of headMeshes) m.visible = !on
      helmet?.scale.setScalar(on ? 0 : 1)
    },
  }
}

/** For people met in the street: not drawn when out of view, and their bones left alone while hidden. */
export function passerBy(rider: Rider): Rider {
  rider.group.updateWorldMatrix(true, true)
  const middle = rider.group.getWorldPosition(new Vector3()).add(new Vector3(0, 0.95, 0))
  rider.group.traverse((o) => {
    if (!(o instanceof SkinnedMesh)) return
    // Room for any stride, as seen from the mesh, which moves with the person.
    o.boundingSphere = new Sphere(middle.clone(), 1.5).applyMatrix4(o.matrixWorld.clone().invert())
    o.frustumCulled = true
  })
  whileShown(rider.group)
  return rider
}

/** Is it this person's turn to move their limbs? Every frame close by, less often further off. */
export const turnToMove = (away: number, frame: number, n: number) => away < 14 || (frame + n) % (away < 32 ? 2 : 3) === 0

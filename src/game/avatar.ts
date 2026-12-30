// A bike with its rider, ready to add to a scene. An installed glTF model replaces the built-in bike.
import { Box3, Group, Mesh, Quaternion, Raycaster, Vector3, type Object3D } from 'three'
import type { BikeConfig } from '../config/bikes'
import type { Character } from '../config/characters'
import { gltfLoader } from '../world/geometry'
import { decodeCustom } from '../config/custom'
import { buildBike } from './bikeMesh'
import { fitParts } from './custom'
import { buildRider, ridingPose } from './rider'

interface Installed { file: string; turn: number }
let installed: Promise<Record<string, Installed>> | null = null
const list = () => (installed ??= fetch('/assets/bikes/index.json').then((r) => r.json()).catch(() => ({})))

export function buildAvatar(bike: BikeConfig, character: Character, style = '') {
  const custom = decodeCustom(style)
  const model = buildBike(custom.paint ? { ...bike, color: custom.paint } : bike)
  fitParts(model, bike, custom)
  const rider = buildRider(character)
  rider.pose(ridingPose(model))
  const group = new Group()
  group.add(model.group, rider.group)
  const helmet = tankHelmet(model.group, rider, group)
  list().then(async (entries) => {
    const entry = entries[bike.id]
    if (!entry) return
    const { scene } = await gltfLoader.loadAsync(`/assets/bikes/${entry.file}`)
    scene.rotation.y = (entry.turn * Math.PI) / 180
    const size = new Box3().setFromObject(scene).getSize(new Vector3())
    if (size.x > size.z) scene.rotation.y += Math.PI / 2
    scene.scale.setScalar((bike.wheelbase * 1.45) / new Box3().setFromObject(scene).getSize(new Vector3()).z)
    const box = new Box3().setFromObject(scene)
    const centre = box.getCenter(new Vector3())
    scene.position.set(-centre.x, -box.min.y, -centre.z)
    scene.traverse((o) => { if (o instanceof Mesh) o.castShadow = true })
    model.group.visible = false
    group.add(scene)
  })
  return { group, model, rider, helmet }
}

/** Where along the bike the helmet is left: on the tank, in front of the saddle */
const TANK = -0.17

/**
 * The helmet left on the bike. `rest` is its place on the tank, found by feeling down on to this
 * bike's own shape; `show` puts it there (0), part of the way to the rider's head, or away (null).
 */
function tankHelmet(bike: Group, rider: ReturnType<typeof buildRider>, group: Group) {
  bike.updateWorldMatrix(true, true)
  const top = (z: number) => new Raycaster(new Vector3(0, 1.6, z), new Vector3(0, -1, 0)).intersectObject(bike, true)[0]?.point.y ?? 0.9
  const heights = [-0.1, 0, 0.1].map((z) => Math.min(1.25, top(TANK + z)))
  const rest = new Vector3(0, Math.max(...heights) + 0.05, TANK)
  const slope = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.max(-0.3, Math.min(0.3, Math.atan2(heights[0] - heights[2], 0.2) * 0.7)))
  const head = new Vector3(), turn = new Quaternion(), world = new Quaternion()
  let spare: Object3D | null = null
  return {
    rest,
    show(carry: number | null) {
      if (carry === null || carry >= 1) { if (spare) spare.visible = false; return }
      if (!spare) group.add((spare = rider.spareHelmet()))
      spare.visible = true
      spare.position.copy(rest)
      spare.quaternion.copy(slope)
      if (!carry) return
      rider.headAt(head, turn)
      rider.group.localToWorld(head)
      group.worldToLocal(head)
      turn.premultiply(rider.group.getWorldQuaternion(world)).premultiply(group.getWorldQuaternion(world).invert())
      spare.position.lerp(head, carry)
      // Up and over in front of the face.
      spare.position.z -= Math.sin(Math.PI * carry) * 0.12
      spare.quaternion.slerp(turn, carry)
    },
  }
}
export type Avatar = ReturnType<typeof buildAvatar>

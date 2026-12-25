// A bike with its rider, ready to add to a scene. An installed glTF model replaces the built-in bike.
import { Box3, Group, Mesh, Vector3 } from 'three'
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
  return { group, model, rider }
}
export type Avatar = ReturnType<typeof buildAvatar>

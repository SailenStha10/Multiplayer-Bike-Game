// One small offscreen renderer draws a still of every bike and rider for the pick lists.
import { ACESFilmicToneMapping, Box3, DirectionalLight, Group, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { bikeById } from '../config/bikes'
import { characterById } from '../config/characters'
import { buildBike } from '../game/bikeMesh'
import { buildRider, walkingPose } from '../game/rider'

let kit: { renderer: WebGLRenderer; scene: Scene; camera: PerspectiveCamera } | null = null
function setup() {
  const renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
  renderer.setSize(320, 240)
  renderer.toneMapping = ACESFilmicToneMapping
  const scene = new Scene()
  scene.environment = new PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture
  const sun = new DirectionalLight('#fff2dd', 2)
  sun.position.set(3, 4, -2)
  scene.add(sun)
  return { renderer, scene, camera: new PerspectiveCamera(28, 4 / 3, 0.1, 50) }
}

const cache = new Map<string, string>()

/** A bike, a whole rider, or a rider's face */
export function thumbnail(kind: 'bike' | 'rider' | 'face', id: string): string {
  const key = `${kind}:${id}`
  const got = cache.get(key)
  if (got) return got
  kit ??= setup()
  const { renderer, scene, camera } = kit
  const holder = new Group()
  if (kind === 'bike') holder.add(buildBike(bikeById(id)).group)
  else {
    const rider = buildRider(characterById(id))
    rider.setHelmet(false)
    rider.pose({ ...walkingPose(0, 0), turn: 0 })
    holder.add(rider.group)
  }
  scene.add(holder)
  // Skinned people report their bounds in their own unposed space, so riders are framed by size.
  const box = new Box3().setFromObject(holder)
  const centre = kind === 'face' ? new Vector3(0, characterById(id).female ? 1.6 : 1.7, 0) : kind === 'rider' ? new Vector3(0, 0.9, 0) : box.getCenter(new Vector3())
  const reach = kind === 'face' ? 0.62 : kind === 'rider' ? 2.3 : box.getSize(new Vector3()).length()
  const from = kind === 'bike' ? new Vector3(1, 0.3, -0.55) : new Vector3(0.32, 0.1, -1)
  camera.position.copy(centre).addScaledVector(from.normalize(), reach * (kind === 'bike' ? 1.65 : 1.75))
  camera.lookAt(centre)
  renderer.render(scene, camera)
  const url = renderer.domElement.toDataURL('image/png')
  scene.remove(holder)
  cache.set(key, url)
  return url
}

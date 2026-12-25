import { BufferAttribute, BufferGeometry, Mesh, type Object3D } from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)

/** Unpack quantised glTF attributes into plain floats in world space. */
function toWorld(mesh: Mesh): BufferGeometry {
  const source = mesh.geometry
  const out = new BufferGeometry()
  for (const [name, attr] of Object.entries(source.attributes)) {
    const size = attr.itemSize
    const data = new Float32Array(attr.count * size)
    for (let i = 0; i < attr.count; i++) for (let k = 0; k < size; k++) data[i * size + k] = attr.getComponent(i, k)
    out.setAttribute(name, new BufferAttribute(data, size))
  }
  if (source.index) out.setIndex(source.index.clone())
  mesh.updateWorldMatrix(true, false)
  out.applyMatrix4(mesh.matrixWorld)
  out.computeBoundingSphere()
  return out
}

export async function loadParts(url: string): Promise<{ name: string; geometry: BufferGeometry; source: Mesh }[]> {
  const gltf = await loader.loadAsync(url)
  const parts: { name: string; geometry: BufferGeometry; source: Mesh }[] = []
  gltf.scene.traverse((o: Object3D) => {
    if (o instanceof Mesh) parts.push({ name: o.name || o.parent?.name || '', geometry: toWorld(o), source: o })
  })
  return parts
}
export { loader as gltfLoader }

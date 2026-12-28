// The parts of the valley built in Blender (scripts/blender): 250 m tiles and landmarks, loaded as
// the rider comes near. The files carry shapes, colours and material names; the look comes from
// here. Where a tile has loaded, the generated buildings and poles under it are left out.
import {
  BufferGeometry, Color, DoubleSide, Group, Material, Mesh, MeshStandardMaterial, Object3D, Vector3,
} from 'three'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Valley } from '../../shared/valley'
import type { Kit, Surface } from './kit'

interface Manifest {
  /** x0, z0, x1, z1 in metres from the valley middle */
  tiles: { file: string; rect: [number, number, number, number] }[]
  landmarks: { file: string; tile: string }[]
}

type Collide = (vertices: Float32Array, indices: Uint32Array) => () => void

interface Model {
  file: string
  /** In world coordinates */
  rect: [number, number, number, number]
  /** Is this the tile that clears the generated town? */
  clears: boolean
  state: 'idle' | 'loading' | 'ready' | 'failed'
  group?: Group
  lods: Object3D[]
  solid: Object3D | null
  free: (() => void) | null
}

/** How near a tile must be for each level of detail */
const DETAIL = { low: [40, 180], medium: [90, 280], high: [170, 420] }
/** Ground surfaces throw no shadow worth drawing */
const FLAT = new Set(['concrete', 'paving', 'sign', 'glass', 'lit', 'string', 'lamp'])

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)

export function makeModels(kit: Kit, valley: Valley, collide: Collide) {
  const flat = (p: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial({ vertexColors: true, ...p })
  const own = {
    paint: flat({ roughness: 0.75 }),
    gilt: flat({ roughness: 0.32, metalness: 0.85 }),
    metal: flat({ roughness: 0.45, metalness: 0.55 }),
    foliage: flat({ roughness: 1, side: DoubleSide }),
    glass: new MeshStandardMaterial({ color: '#1d2a33', roughness: 0.08, metalness: 0.65, envMapIntensity: 2.2 }),
    lit: new MeshStandardMaterial({ color: '#2a3038', roughness: 0.15, metalness: 0.4, emissive: new Color('#ffbf66'), emissiveIntensity: 0 }),
    lamp: flat({ roughness: 0.3, emissive: new Color('#ffdf9a'), emissiveIntensity: 0.05 }),
    string: flat({ roughness: 0.5, emissive: new Color('#ffc24d'), emissiveIntensity: 0 }),
  }
  const look = (name: string): Material => (own as Record<string, Material>)[name] ?? kit.surfaces[name as Surface] ?? own.paint

  const root = new Group()
  const models: Model[] = []
  let gone = false
  /** Goes up whenever the set of cleared squares changes */
  let version = 0

  const toWorld = ([x0, z0, x1, z1]: [number, number, number, number]): [number, number, number, number] => [valley.x + x0, valley.z + z0, valley.x + x1, valley.z + z1]
  void fetch('/models/valley/manifest.json').then((r) => (r.ok ? r.json() : null)).then((m: Manifest | null) => {
    if (!m || gone) return
    const add = (file: string, rect: [number, number, number, number], clears: boolean) => models.push({ file, rect: toWorld(rect), clears, state: 'idle', lods: [], solid: null, free: null })
    for (const t of m.tiles) add(t.file, t.rect, true)
    for (const l of m.landmarks) {
      const tile = m.tiles.find((t) => t.file === l.tile)
      if (tile) add(l.file, tile.rect, false)
    }
  }).catch(() => {})

  function load(model: Model) {
    model.state = 'loading'
    loader.load(`/models/valley/${model.file}`, (gltf) => {
      if (gone) return
      const group = gltf.scene
      group.position.set(valley.x, valley.y, valley.z)
      group.traverse((o) => {
        if (!(o instanceof Mesh)) return
        const name = (o.material as Material).name
        ;(o.material as Material).dispose()
        o.material = look(name)
        o.castShadow = !FLAT.has(name)
        o.receiveShadow = name !== 'lamp' && name !== 'string'
      })
      model.lods = [0, 1, 2].map((k) => group.getObjectByName(`lod${k}`)!).filter(Boolean)
      model.solid = group.getObjectByName('collision') ?? null
      model.solid?.removeFromParent()
      model.solid?.position.add(group.position)
      model.solid?.updateMatrixWorld(true)
      model.group = group
      root.add(group)
      model.state = 'ready'
      if (model.clears) version++
    }, undefined, () => { model.state = 'failed' })
  }

  /** One solid mesh out of the collision shapes, at their places in the world. */
  function harden(solid: Object3D) {
    const vertices: number[] = [], indices: number[] = []
    const v = new Vector3()
    solid.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const g = o.geometry as BufferGeometry
      const p = g.getAttribute('position'), index = g.getIndex()!, base = vertices.length / 3
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); vertices.push(v.x, v.y, v.z) }
      for (let i = 0; i < index.count; i++) indices.push(base + index.getX(i))
    })
    return indices.length ? collide(new Float32Array(vertices), new Uint32Array(indices)) : null
  }

  return {
    root,
    get version() { return version },
    /** The squares cleared of generated buildings */
    cleared: () => models.filter((m) => m.clears && m.state === 'ready').map((m) => m.rect),
    update(x: number, z: number, quality: keyof typeof DETAIL, far: number, night: number) {
      own.lit.emissiveIntensity = night * 1.2
      own.lamp.emissiveIntensity = 0.05 + night * 2.2
      own.string.emissiveIntensity = night * 2.4
      const [near, middle] = DETAIL[quality]
      for (const m of models) {
        const [x0, z0, x1, z1] = m.rect
        const d = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1))
        if (m.state === 'idle' && d < far) load(m)
        if (m.state !== 'ready') continue
        m.group!.visible = d < far + 120
        const level = d < near ? 0 : d < middle ? 1 : 2
        m.lods.forEach((o, i) => { o.visible = i === level })
        if (m.solid && !m.free && d < 150) m.free = harden(m.solid)
        else if (m.free && d > 220) { m.free(); m.free = null }
      }
    },
    dispose() {
      gone = true
      for (const m of models) {
        m.free?.()
        for (const o of [m.group, m.solid]) o?.traverse((c) => { if (c instanceof Mesh) c.geometry.dispose() })
      }
      for (const material of Object.values(own)) material.dispose()
      root.removeFromParent()
    },
  }
}
export type Models = ReturnType<typeof makeModels>

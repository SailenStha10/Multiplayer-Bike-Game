import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useRef } from 'react'
import {
  BufferGeometry, Group, InstancedMesh, Material, Mesh, Object3D, Vector3,
} from 'three'
import { QUALITY } from '../config/quality'
import { useSettings, useUi } from '../state/store'
import { focus } from '../state/live'
import { loadParts } from './geometry'
import { KAGBENI, type ChunkInfo } from './map'
import { materials, planarUv, type Materials } from './materials'
import { PLANTS } from './plants'

interface Chunk {
  info: ChunkInfo
  group: Group
  lods: (Group | 'loading' | undefined)[]
  shown: number
  scatter: Group | null
  colliders: unknown[] | null
}

const SCATTER_UP = new Object3D()
export function instances(geometry: BufferGeometry, material: Material, items: ChunkInfo['scatter']['rock'], count: number, sink: number, shadow: boolean) {
  const mesh = new InstancedMesh(geometry, material, count)
  for (let i = 0; i < count; i++) {
    const [x, y, z, s, turn] = items[i]
    SCATTER_UP.position.set(x, y - sink * s, z)
    SCATTER_UP.rotation.set(0, turn, 0)
    SCATTER_UP.scale.setScalar(s)
    SCATTER_UP.updateMatrix()
    mesh.setMatrixAt(i, SCATTER_UP.matrix)
  }
  mesh.castShadow = shadow
  mesh.receiveShadow = true
  mesh.computeBoundingSphere()
  return mesh
}

async function loadLod(key: string, lod: number, mats: Materials) {
  const group = new Group()
  for (const part of await loadParts(`/world/kagbeni/chunks/${key}_${lod}.glb`)) {
    const name = part.name as 'terrain' | 'walls' | 'trim'
    if (name === 'walls') planarUv(part.geometry, 3, true)
    const mesh = new Mesh(part.geometry, mats[name] ?? mats.trim)
    mesh.name = name
    mesh.receiveShadow = true
    mesh.castShadow = name !== 'terrain' || lod === 0
    group.add(mesh)
  }
  return group
}

/** Streams terrain chunks around the rider: finer meshes, plants and colliders only where they are needed. */
export function KagbeniWorld() {
  const qualityName = useSettings((s) => s.quality)
  const quality = QUALITY[qualityName]
  const { world, rapier } = useRapier()
  const root = useRef<Group>(null)
  const chunks = useRef<Chunk[]>([])
  const rock = useRef<{ geometry: BufferGeometry; material: Material } | null>(null)
  const roadsReady = useRef(false)
  const timer = useRef(1)

  const trimesh = (g: BufferGeometry) =>
    world.createCollider(rapier.ColliderDesc.trimesh(new Float32Array(g.getAttribute('position').array), new Uint32Array(g.index!.array)))

  useEffect(() => {
    const mats = materials(quality.normalMaps)
    const holder = root.current!
    let alive = true
    const made: ReturnType<typeof trimesh>[] = []
    chunks.current = KAGBENI.chunks.map((info) => {
      const group = new Group()
      holder.add(group)
      return { info, group, lods: [], shown: -1, scatter: null, colliders: null }
    })
    roadsReady.current = false

    loadParts('/world/kagbeni/roads.glb').then((parts) => {
      if (!alive) return
      for (const part of parts) {
        const name = part.name as keyof Materials
        planarUv(part.geometry, name === 'water' ? 9 : name === 'asphalt' ? 3 : 4)
        const mesh = new Mesh(part.geometry, mats[name])
        mesh.receiveShadow = true
        holder.add(mesh)
        if (name !== 'water' && name !== 'paint') made.push(trimesh(part.geometry))
      }
      roadsReady.current = true
    })
    loadParts('/world/kagbeni/far.glb').then((parts) => {
      if (alive) holder.add(new Mesh(parts[0].geometry, mats.far))
    })
    loadParts('/assets/rock.glb').then((parts) => {
      const g = parts[0].geometry
      g.computeBoundingBox()
      const size = g.boundingBox!.getSize(new Vector3())
      const s = 1.3 / Math.max(size.x, size.y, size.z)
      g.translate(0, -g.boundingBox!.min.y, 0).scale(s, s, s)
      const material = (parts[0].source.material as import('three').MeshStandardMaterial)
      material.color.set('#d8c7ae')
      rock.current = { geometry: g, material }
    })

    return () => {
      alive = false
      made.forEach((c) => world.removeCollider(c, false))
      chunks.current.forEach((c) => (c.colliders as ReturnType<typeof trimesh>[] | null)?.forEach((x) => world.removeCollider(x, false)))
      chunks.current = []
      holder.clear()
    }
  }, [qualityName, world])

  useFrame((_, dt) => {
    const water = materials(quality.normalMaps).water.normalMap
    if (water) water.offset.y -= dt * 0.12
    if ((timer.current += dt) < 0.25) return
    timer.current = 0
    const mats = materials(quality.normalMaps)
    const reach = KAGBENI.chunkSize * 0.75
    let waiting = 0

    for (const chunk of chunks.current) {
      const { info } = chunk
      const d = Math.max(0, Math.hypot(info.x - focus.x, info.z - focus.z) - reach)
      const lod = d < quality.lod0 ? 0 : d < quality.lod1 ? 1 : 2
      const solid = d < 60

      const need = (level: number) => {
        if (chunk.lods[level] === undefined) {
          chunk.lods[level] = 'loading'
          loadLod(info.key, level, mats).then((g) => {
            chunk.lods[level] = g
            g.visible = false
            chunk.group.add(g)
          })
        }
        const got = chunk.lods[level]
        return got === 'loading' ? undefined : got
      }

      const wanted = need(lod)
      if (wanted && chunk.shown !== lod) {
        chunk.lods.forEach((g) => g && g !== 'loading' && (g.visible = false))
        wanted.visible = true
        chunk.shown = lod
      }
      if (chunk.shown < 0) waiting++

      if (solid && !chunk.colliders) {
        const fine = need(0)
        if (!fine) waiting++
        else {
          chunk.colliders = (fine.children as Mesh[]).map((m) => trimesh(m.geometry))
          for (const [kind, radius, half] of [['tree', 0.18, 1], ['poplar', 0.2, 2]] as const) {
            for (const [x, y, z, s] of info.scatter[kind]) {
              chunk.colliders.push(world.createCollider(rapier.ColliderDesc.cylinder(half * s, radius * s).setTranslation(x, y + half * s, z)))
            }
          }
          for (const [x, y, z, s] of info.scatter.rock) {
            if (s > 0.9) chunk.colliders.push(world.createCollider(rapier.ColliderDesc.ball(0.5 * s).setTranslation(x, y + 0.2 * s, z)))
          }
        }
      } else if (d > 200 && chunk.colliders) {
        ;(chunk.colliders as ReturnType<typeof trimesh>[]).forEach((c) => world.removeCollider(c, false))
        chunk.colliders = null
      }

      const green = d < quality.scatter && rock.current
      if (green && !chunk.scatter) {
        const g = (chunk.scatter = new Group())
        const count = (list: unknown[]) => Math.ceil(list.length * quality.density)
        const { scatter } = info
        if (scatter.rock.length) g.add(instances(rock.current!.geometry, rock.current!.material, scatter.rock, count(scatter.rock), 0.15, true))
        for (const kind of ['tree', 'poplar', 'shrub'] as const) {
          if (!scatter[kind].length) continue
          const plant = PLANTS[kind]
          const leaf = kind === 'tree' ? mats.apple : mats[kind]
          g.add(instances(plant.leaves, leaf, scatter[kind], count(scatter[kind]), 0, kind !== 'shrub'))
          if (plant.wood) g.add(instances(plant.wood, mats.bark, scatter[kind], count(scatter[kind]), 0.05, true))
        }
        chunk.group.add(g)
      }
      if (chunk.scatter) chunk.scatter.visible = !!green
    }

    const ready = roadsReady.current && waiting === 0
    if (ready !== useUi.getState().worldReady) useUi.setState({ worldReady: ready })
  })

  return <group ref={root} />
}

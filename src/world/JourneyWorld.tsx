import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Group, Mesh, MeshStandardMaterial, Vector3, type Material } from 'three'
import { QUALITY } from '../config/quality'
import { focus } from '../state/live'
import { useSettings, useUi } from '../state/store'
import { loadParts } from './geometry'
import { MAP, type Region } from './map'
import { materials, planarUv } from './materials'
import { PLANTS } from './plants'
import { CHUNK, journeyChunk, terrainField } from './terrainGen'
import { instances } from './World'

type Ground = ReturnType<typeof journeyChunk>
interface Cell { cx: number; cz: number; group: Group; ground?: Ground; scatter?: Group; collider?: unknown }

function strip(region: Region, from: number, to: number, left: number, right: number, liftL: number, liftR: number, keep?: (i: number) => boolean) {
  const points = region.roads[0].points
  const position: number[] = []
  const edge = (i: number, off: number, lift: number) => {
    const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1
    return [points[i][0] - (dz / l) * off, points[i][1] + lift, points[i][2] + (dx / l) * off]
  }
  for (let i = from; i < to; i++) {
    if (keep && !keep(i)) continue
    const [a, b, c, d] = [edge(i, left, liftL), edge(i, right, liftR), edge(i + 1, left, liftL), edge(i + 1, right, liftR)]
    position.push(...a, ...b, ...c, ...b, ...d, ...c)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.computeVertexNormals()
  return g
}

/** A ring of far peaks that travels with the rider; taller and snowier in the mountains. */
function backdrop() {
  const around = 160, position: number[] = [], color: number[] = [], index: number[] = []
  // The innermost ring is a floor under everything, so the ground never ends in open sky.
  const radius = [1, 900, 1500, 2000, 2600]
  for (let r = 0; r < radius.length; r++) for (let i = 0; i <= around; i++) {
    const a = ((i % around) / around) * Math.PI * 2
    const jag = 0.55 + 0.25 * Math.sin(a * 7 + r * 2) + 0.14 * Math.sin(a * 19 + r) + 0.07 * Math.sin(a * 43)
    const h = r < 2 ? -70 : [140, 330, -100][r - 2] * (r === 3 ? jag * 1.2 : jag)
    position.push(Math.cos(a) * radius[r], h, Math.sin(a) * radius[r])
    color.push(...(h > 230 ? [0.9, 0.93, 0.97] : r > 2 ? [0.3, 0.36, 0.42] : [0.16, 0.2, 0.12]))
  }
  for (let r = 0; r < radius.length - 1; r++) for (let i = 0; i < around; i++) {
    const a = r * (around + 1) + i, b = a + around + 1
    index.push(a, a + 1, b, a + 1, b + 1, b)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(color), 3))
  g.setIndex(index)
  g.computeVertexNormals()
  return new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 1, side: 2 }))
}

export function JourneyWorld() {
  const qualityName = useSettings((s) => s.quality)
  const quality = QUALITY[qualityName]
  const { world, rapier } = useRapier()
  const root = useRef<Group>(null)
  const state = useRef<{ cells: Cell[]; field: ReturnType<typeof terrainField>; far: Mesh; rock: { geometry: BufferGeometry; material: Material } | null } | null>(null)
  const timer = useRef(1)

  const trimesh = (g: BufferGeometry) => {
    const position = g.getAttribute('position')
    const index = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: position.count }, (_, i) => i)
    return world.createCollider(rapier.ColliderDesc.trimesh(new Float32Array(position.array), index))
  }

  useEffect(() => {
    const region = MAP
    const mats = materials(quality.normalMaps)
    const holder = root.current!
    const field = terrainField(region)
    const made: ReturnType<typeof trimesh>[] = []
    const [x0, z0, x1, z1] = region.area
    const cells: Cell[] = []
    for (let cx = Math.floor(x0 / CHUNK); cx <= Math.floor(x1 / CHUNK); cx++) for (let cz = Math.floor(z0 / CHUNK); cz <= Math.floor(z1 / CHUNK); cz++) {
      if (field.nearest((cx + 0.5) * CHUNK, (cz + 0.5) * CHUNK).d > 260) continue
      const group = new Group()
      holder.add(group)
      cells.push({ cx, cz, group })
    }

    // Road, shoulders and centre line, in lengths so off-screen parts are culled.
    const last = region.roads[0].points.length - 1
    const surface = region.roads[0].points
    for (let from = 0; from < last; from += 80) {
      const to = Math.min(last, from + 80)
      const parts: [BufferGeometry, Material, boolean][] = [
        [strip(region, from, to, -3.6, 3.6, 0.02, 0.02, (i) => !surface[i][3]), mats.asphalt, true],
        [strip(region, from, to, -3.6, 3.6, 0.02, 0.02, (i) => !!surface[i][3]), mats.gravel, true],
        [strip(region, from, to, -5.4, -3.6, -0.7, 0.02), mats.shoulder, true],
        [strip(region, from, to, 3.6, 5.4, 0.02, -0.7), mats.shoulder, true],
        [strip(region, from, to, -0.07, 0.07, 0.034, 0.034, (i) => !surface[i][3] && i % 4 < 2), mats.paint, false],
      ]
      for (const [geometry, material, solid] of parts) {
        if (!geometry.getAttribute('position').count) continue
        planarUv(geometry, material === mats.asphalt ? 3 : 4)
        const mesh = new Mesh(geometry, material)
        mesh.receiveShadow = true
        holder.add(mesh)
        if (solid) made.push(trimesh(geometry))
      }
    }
    const far = backdrop()
    holder.add(far)
    state.current = { cells, field, far, rock: null }
    loadParts('/assets/rock.glb').then((parts) => {
      const g = parts[0].geometry
      g.computeBoundingBox()
      const size = g.boundingBox!.getSize(new Vector3())
      const s = 1.3 / Math.max(size.x, size.y, size.z)
      g.translate(0, -g.boundingBox!.min.y, 0).scale(s, s, s)
      if (state.current) state.current.rock = { geometry: g, material: parts[0].source.material as Material }
    })

    return () => {
      made.forEach((c) => world.removeCollider(c, false))
      state.current?.cells.forEach((c) => c.collider && world.removeCollider(c.collider as ReturnType<typeof trimesh>, false))
      state.current = null
      holder.clear()
    }
  }, [qualityName, world])

  useFrame((_, dt) => {
    const s = state.current
    if (!s) return
    s.far.position.set(focus.x, MAP.roads[0].points[s.field.nearest(focus.x, focus.z).i][1], focus.z)
    if ((timer.current += dt) < 0.2) return
    timer.current = 0
    const mats = materials(quality.normalMaps)
    const view = quality.lod1
    let waiting = 0, built = 0
    // Nearest first, a few per pass, so riding never stalls on terrain generation.
    const order = s.cells.map((c) => ({ c, d: Math.max(0, Math.hypot((c.cx + 0.5) * CHUNK - focus.x, (c.cz + 0.5) * CHUNK - focus.z) - 90) })).sort((a, b) => a.d - b.d)
    for (const { c, d } of order) {
      const wanted = d < view
      c.group.visible = wanted
      if (!wanted) continue
      if (!c.ground) {
        if (built >= 4) { if (d < 60) waiting++; continue }
        built++
        c.ground = journeyChunk(s.field, MAP, c.cx, c.cz)
        const mesh = new Mesh(c.ground.geometry, mats.hills)
        mesh.receiveShadow = true
        c.group.add(mesh)
      }
      if (d < 60 && !c.collider) c.collider = trimesh(c.ground.geometry)
      else if (d > 220 && c.collider) {
        world.removeCollider(c.collider as ReturnType<typeof trimesh>, false)
        c.collider = undefined
      }
      const green = d < quality.scatter
      if (green && !c.scatter && s.rock) {
        const g = (c.scatter = new Group())
        const { scatter } = c.ground
        const count = (list: unknown[]) => Math.ceil(list.length * quality.density)
        if (scatter.rock.length) g.add(instances(s.rock.geometry, s.rock.material, scatter.rock, count(scatter.rock), 0.15, true))
        for (const kind of ['tree', 'poplar', 'shrub'] as const) {
          if (!scatter[kind].length) continue
          const plant = PLANTS[kind]
          // Green in the lowlands; the high valleys keep their autumn colours.
          const lush = MAP.zone![s.field.nearest((c.cx + 0.5) * CHUNK, (c.cz + 0.5) * CHUNK).i] < 3
          g.add(instances(plant.leaves, kind === 'shrub' ? mats.shrub : lush ? mats.leaf : kind === 'tree' ? mats.apple : mats.poplar, scatter[kind], count(scatter[kind]), 0, kind !== 'shrub'))
          if (plant.wood) g.add(instances(plant.wood, mats.bark, scatter[kind], count(scatter[kind]), 0.05, true))
        }
        c.group.add(g)
      }
      if (c.scatter) c.scatter.visible = green
    }
    const ready = waiting === 0
    if (ready !== useUi.getState().worldReady) useUi.setState({ worldReady: ready })
  })

  return <group ref={root} />
}

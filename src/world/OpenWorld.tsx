// Open Nepal, streamed in 128 m chunks around the rider: land, roads, water, buildings and trees.
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useRef } from 'react'
import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3, type Material } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { CHARACTERS } from '../config/characters'
import { QUALITY } from '../config/quality'
import { Builder, std } from '../game/builder'
import { PASSERS } from '../game/people'
import { buildRider, walkingPose } from '../game/rider'
import { noise, type Building, type Nepal } from '../shared/nepal'
import type { Stop } from '../shared/region'
import { distant, focus } from '../state/live'
import { useSettings, useUi } from '../state/store'
import { BAKED, bake, buildBuilding, footprint, lamp, type Baked } from './architecture'
import { loadParts } from './geometry'
import { MAP, type Scatter } from './map'
import { materials, planarUv } from './materials'
import { PLANTS } from './plants'
import { buildStop, SOLIDS } from './structures'
import { water, waterTime } from './water'
import { instances } from './World'

const SIZE = 128
const UP = new Vector3(0, 1, 0)
const chunkKey = (x: number, z: number) => `${Math.floor(x / SIZE)},${Math.floor(z / SIZE)}`
const rand = (x: number, z: number) => { const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s) }

interface Contents { segments: [number, number][]; buildings: Building[]; stops: Stop[]; rivers: [number, number][] }
interface Chunk {
  cx: number; cz: number
  group: Group
  /** 0 = fine, 1 = coarse, -1 = not built yet */
  level: number
  gone?: boolean
  scatter?: Record<'rock' | 'shrub' | 'tree' | 'poplar' | 'pine', Scatter[]>
  plants?: Group
  keepers?: Group
  solids?: BufferGeometry[]
  colliders?: unknown[]
  /** Every collider is in place */
  solid?: boolean
}
/** Work done in small steps, so no single frame has to wait for it. */
type Job = Generator<void, void>

/** Sort everything in the world into the chunk it falls in. */
function sortIntoChunks(world: Nepal) {
  const all = new Map<string, Contents>()
  const at = (x: number, z: number) => {
    const k = chunkKey(x, z)
    let c = all.get(k)
    if (!c) all.set(k, (c = { segments: [], buildings: [], stops: [], rivers: [] }))
    return c
  }
  world.net.chains.forEach((chain, n) => {
    for (let i = 0; i < chain.points.length - 1; i++) at(chain.points[i][0], chain.points[i][2]).segments.push([n, i])
  })
  world.buildingSites.forEach((b) => at(b.x, b.z).buildings.push(b))
  world.stops.forEach((s) => at(s.x, s.z).stops.push(s))
  world.rivers.forEach((r, n) => r.points.forEach((p, i) => i < r.points.length - 1 && at(p[0], p[2]).rivers.push([n, i])))
  return all
}

function geometry(position: number[], uv?: number[]) {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  if (uv) g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2))
  g.computeVertexNormals()
  return g
}

/** A point `off` metres right of point i of a line. */
function edge(points: ArrayLike<number>[], i: number, off: number, lift: number) {
  const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
  const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1
  return [points[i][0] - (dz / l) * off, points[i][1] + lift, points[i][2] + (dx / l) * off]
}
function quad(out: number[], points: ArrayLike<number>[], i: number, left: number, right: number, liftL: number, liftR: number) {
  const a = edge(points, i, left, liftL), b = edge(points, i, right, liftR), c = edge(points, i + 1, left, liftL), d = edge(points, i + 1, right, liftR)
  out.push(...a, ...b, ...c, ...b, ...d, ...c)
}

const TINT: [number, number, number][] = [[0.72, 1.04, 0.52], [0.66, 0.98, 0.5], [0.66, 0.88, 0.54], [0.92, 0.94, 0.8], [1.2, 1.0, 0.8]]

/** Nothing in a chunk moves, so work out its place once rather than every frame. */
function freeze(o: Object3D) {
  o.updateMatrixWorld(true)
  o.traverse((c) => { c.matrixAutoUpdate = false })
}

/**
 * An invisible speck of every material the world can use. Drawn while the ride loads, so that
 * the graphics card prepares them all then, not when the first river or pine comes into view.
 */
function specks(normalMaps: boolean) {
  const m = materials(normalMaps)
  const g = new BufferGeometry()
  for (const name of ['position', 'normal', 'color', 'tint']) g.setAttribute(name, new BufferAttribute(new Float32Array(9), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array(6), 2))
  const group = new Group()
  const add = (mesh: Mesh, shadow: boolean) => {
    mesh.frustumCulled = false
    mesh.receiveShadow = true
    mesh.castShadow = shadow
    group.add(mesh)
  }
  for (const material of [m.hills, m.asphalt, m.gravel, m.shoulder, m.paint, water(), BAKED.pane, BAKED.glow]) add(new Mesh(g, material), false)
  add(new Mesh(g, BAKED.solid), true)
  // Shop signs, then the lettering on bikes: each has its own picture but they share these shaders.
  for (const look of [{ side: DoubleSide }, { transparent: true, depthWrite: false }]) {
    const sign = new Mesh(g, new MeshStandardMaterial({ map: m.asphalt.map, ...look }))
    add(sign, true)
    sign.receiveShadow = false
  }
  for (const material of [m.leaf, m.needle, m.apple, m.poplar, m.bark, m.shrub]) add(new InstancedMesh(g, material, 1), material !== m.shrub)
  return group
}

function* ground(world: Nepal, cx: number, cz: number, cell: number): Generator<void, BufferGeometry> {
  const n = SIZE / cell + 1, w = n + 2
  const h = new Float32Array(w * w)
  for (let j = 0; j < w; j++) {
    for (let i = 0; i < w; i++) h[j * w + i] = world.height(cx * SIZE + (i - 1) * cell, cz * SIZE + (j - 1) * cell)
    yield
  }
  const position: number[] = [], normal: number[] = [], color: number[] = [], tint: number[] = []
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (!i) yield
    const x = cx * SIZE + i * cell, z = cz * SIZE + j * cell
    const k = (j + 1) * w + i + 1
    const dx = h[k + 1] - h[k - 1], dz = h[k + w] - h[k - w]
    const l = Math.hypot(dx, 2 * cell, dz)
    const zone = world.zone(x, z)
    const paved = world.paved(x, z)
    const near = world.net.nearest(x, z, 1)
    const wet = world.rivers.length && h[k] < (near?.y ?? h[k]) - 2.2
    const farm = !paved && zone < 3 && noise(x / 45 + 9, z / 45) > 0.6 && (!near || near.dist > 12) ? 1 : 0
    position.push(x, h[k], z)
    normal.push(-dx / l, (2 * cell) / l, -dz / l)
    // Cobbled squares in the valley and lake towns; earth and shingle elsewhere.
    const cobbled = paved && ['city', 'newar', 'lake'].includes(world.styleAt(x, z) ?? '')
    color.push(farm, Math.max(0, Math.min(1, (1 - (2 * cell) / l - 0.16) / 0.2)), cobbled ? 1 : paved || wet ? 0.5 : 0)
    tint.push(...(paved ? [1.02, 0.88, 0.8] : TINT[zone]))
  }
  const index: number[] = []
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const a = j * n + i
    index.push(a, a + n, a + 1, a + 1, a + n, a + n + 1)
  }
  // A skirt round the edge hides the joins between fine and coarse chunks.
  const rim = [...Array(n).keys()].map((i) => i)
    .concat([...Array(n).keys()].map((j) => j * n + n - 1), [...Array(n).keys()].map((i) => n * n - 1 - i), [...Array(n).keys()].map((j) => (n - 1 - j) * n))
  const base = position.length / 3
  for (const v of rim) {
    position.push(position[v * 3], position[v * 3 + 1] - 6, position[v * 3 + 2])
    for (const list of [normal, color, tint]) list.push(list[v * 3], list[v * 3 + 1], list[v * 3 + 2])
  }
  for (let i = 0; i < rim.length - 1; i++) index.push(rim[i], rim[i + 1], base + i, rim[i + 1], base + i + 1, base + i)
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('normal', new BufferAttribute(new Float32Array(normal), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(color), 3))
  g.setAttribute('tint', new BufferAttribute(new Float32Array(tint), 3))
  g.setIndex(index)
  g.computeBoundingSphere()
  return g
}

function* scatterFor(world: Nepal, c: Contents, cx: number, cz: number): Generator<void, NonNullable<Chunk['scatter']>> {
  const out: NonNullable<Chunk['scatter']> = { rock: [], shrub: [], tree: [], poplar: [], pine: [] }
  for (let j = 0; j < SIZE; j += 8) for (let i = 0; i < SIZE; i += 8) {
    if (!i) yield
    const x = cx * SIZE + i + rand(cx * SIZE + i, cz * SIZE + j) * 7, z = cz * SIZE + j + rand(cz * SIZE + j, cx * SIZE + i) * 7
    const near = world.net.nearest(x, z, 1)
    if (near && near.dist < near.half + 4) continue
    if (world.paved(x, z) && rand(z, x) > 0.06) continue
    if (c.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < 7) || c.stops.some((s) => Math.hypot(s.x - x, s.z - z) < 11)) continue
    const y = world.height(x, z)
    if (world.height(x + 3, z) < y - 2.5 || (near && y < near.y - 3)) continue
    const zone = world.zone(x, z), r = rand(x, z), patch = noise(x / 60, z / 60)
    const item: Scatter = [x, y, z, 0.7 + rand(z, x) * 0.9, r * 6.28]
    const trees = [0.2, 0.55, 0.55, 0.35, 0.015][zone] * (patch > 0.45 ? 1 : 0.14)
    if (r < trees) {
      const kind = zone === 3 ? (r < trees * 0.8 ? 'pine' : 'poplar') : zone === 2 ? (r < trees / 2 ? 'pine' : 'tree') : zone === 4 ? 'poplar' : 'tree'
      out[kind].push(item)
    } else if (r > 0.87) out[zone >= 3 && r > 0.93 ? 'rock' : 'shrub'].push(item)
  }
  return out
}

const siteMatrix = (x: number, y: number, z: number, facing: number) => {
  const o = new Object3D()
  o.position.set(x, y, z)
  o.rotation.y = -facing
  o.updateMatrix()
  return o.matrix
}

const models = new Map<string, Baked>()
function modelFor(b: Building): Baked {
  const k = `${b.style}|${b.kind}|${b.variant}`
  let got = models.get(k)
  if (!got) models.set(k, (got = bake(buildBuilding(b.style, b.kind, b.variant)).baked))
  return got
}
const stopModels = new Map<string, ReturnType<typeof bake>>()
let lampModel: Baked | null = null

/** Bridge railings and piers where the land drops away under a road. */
function bridge(world: Nepal, c: Contents) {
  const b = new Builder()
  const concrete = std('#a8a39a', 0, 0.9), rail = std('#c9c4b8', 0, 0.7), red = std('#b5392b', 0.3, 0.5)
  let any = false
  for (const [n, i] of c.segments) {
    const chain = world.net.chains[n]
    const p = chain.points[i], q = chain.points[i + 1]
    const drop = p[1] - world.height(p[0], p[2])
    if (drop < 2.2) continue
    any = true
    const heading = Math.atan2(q[0] - p[0], -(q[2] - p[2])), length = Math.hypot(q[0] - p[0], q[2] - p[2])
    const rx = Math.cos(heading), rz = Math.sin(heading)
    const mx = (p[0] + q[0]) / 2, mz = (p[2] + q[2]) / 2, my = (p[1] + q[1]) / 2
    b.box([mx, my - 0.35, mz], [chain.half * 2 + 1, 0.5, length + 0.3], concrete, [0, -heading, 0])
    for (const side of [-1, 1]) {
      const off = side * (chain.half + 0.35)
      b.box([mx + rx * off, my + 0.85, mz + rz * off], [0.14, 0.14, length + 0.2], red, [0, -heading, 0])
      b.box([p[0] + rx * off, p[1] + 0.4, p[2] + rz * off], [0.18, 1.0, 0.18], rail)
    }
    if (i % 5 === 0) b.box([p[0], p[1] - drop / 2 - 0.5, p[2]], [1.4, drop, 1.4], concrete, [0, -heading, 0])
  }
  return any ? bake(b.build()).baked : null
}

export function OpenWorld() {
  const qualityName = useSettings((s) => s.quality)
  const quality = QUALITY[qualityName]
  const { world, rapier } = useRapier()
  const root = useRef<Group>(null)
  const state = useRef<{ contents: Map<string, Contents>; chunks: Map<string, Chunk>; far: Mesh; rock: { geometry: BufferGeometry; material: Material } | null; job: Job | null; queue: (() => Job)[]; urgent: boolean } | null>(null)
  const timer = useRef(1)
  const warm = useRef<{ specks: Group; time: number } | null>(null)

  const trimesh = (g: BufferGeometry) => {
    const position = g.getAttribute('position')
    const index = g.index ? new Uint32Array(g.index.array) : Uint32Array.from({ length: position.count }, (_, i) => i)
    return world.createCollider(rapier.ColliderDesc.trimesh(new Float32Array(position.array), index))
  }
  const drop = (chunk: Chunk) => {
    chunk.colliders?.forEach((c) => world.removeCollider(c as ReturnType<typeof trimesh>, false))
    chunk.colliders = undefined
    chunk.solid = false
  }
  const clear = (group: Object3D) => {
    group.traverse((o) => {
      if (o instanceof Mesh && o.userData.owned) o.geometry.dispose()
      if (o instanceof InstancedMesh) o.dispose()
    })
    group.clear()
  }
  const dispose = (chunk: Chunk) => {
    drop(chunk)
    chunk.gone = true
    distant.delete(chunk.group)
    if (chunk.plants) distant.delete(chunk.plants)
    clear(chunk.group)
    chunk.group.removeFromParent()
  }

  useEffect(() => {
    const open = MAP as Nepal
    const holder = root.current!
    const far = backdrop()
    holder.add(far)
    warm.current = { specks: specks(quality.normalMaps), time: 0 }
    holder.add(warm.current.specks)
    state.current = { contents: sortIntoChunks(open), chunks: new Map(), far, rock: null, job: null, queue: [], urgent: true }
    for (const lake of open.lakes) {
      const ring: number[] = [], uv: number[] = []
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2, b = ((i + 1) / 48) * Math.PI * 2
        ring.push(lake.x, lake.y, lake.z, lake.x + Math.cos(b) * (lake.radius + 2), lake.y, lake.z + Math.sin(b) * (lake.radius + 2), lake.x + Math.cos(a) * (lake.radius + 2), lake.y, lake.z + Math.sin(a) * (lake.radius + 2))
        uv.push(0.5, i, 0.99, i + 1, 0.99, i)
      }
      holder.add(new Mesh(geometry(ring, uv), water()))
      // A few painted wooden boats, as on Phewa.
      const boats = new Builder()
      for (let i = 0; i < 9; i++) {
        const x = lake.x + Math.cos(i * 2.4) * lake.radius * (0.3 + (i % 3) * 0.2), z = lake.z + Math.sin(i * 2.4) * lake.radius * (0.3 + (i % 3) * 0.2)
        boats.blob([x, lake.y + 0.08, z], [1.1, 0.5, 3.8], std(['#c0392b', '#1f6fb2', '#e0a21b'][i % 3], 0, 0.6), [0, i * 1.3, 0])
        boats.blob([x, lake.y + 0.24, z], [0.8, 0.2, 3.1], std('#5a3a22', 0, 0.9), [0, i * 1.3, 0])
      }
      holder.add(boats.build())
    }
    loadParts('/assets/rock.glb').then((parts) => {
      const g = parts[0].geometry
      g.computeBoundingBox()
      const size = g.boundingBox!.getSize(new Vector3())
      const s = 1.3 / Math.max(size.x, size.y, size.z)
      g.translate(0, -g.boundingBox!.min.y, 0).scale(s, s, s)
      if (!state.current) return
      const material = parts[0].source.material as Material
      state.current.rock = { geometry: g, material }
      const speck = new InstancedMesh((warm.current!.specks.children[0] as Mesh).geometry, material, 1)
      speck.frustumCulled = false
      speck.castShadow = speck.receiveShadow = true
      warm.current!.specks.add(speck)
    })
    return () => {
      state.current?.chunks.forEach(dispose)
      state.current = null
      holder.clear()
    }
  }, [qualityName, world])

  /** Build aside, then swap in, so the old version stays on screen until the new one is whole. */
  function* build(chunk: Chunk, level: number): Job {
    if (chunk.gone || chunk.level === level) return
    const s = state.current!
    const made = new Group()
    const open = MAP as Nepal
    const mats = materials(quality.normalMaps)
    const c = s.contents.get(`${chunk.cx},${chunk.cz}`) ?? { segments: [], buildings: [], stops: [], rivers: [] }
    const solids: BufferGeometry[] = []
    const add = (g: BufferGeometry, material: Material, shadow = false) => {
      const mesh = new Mesh(g, material)
      mesh.receiveShadow = true
      mesh.castShadow = shadow
      mesh.userData.owned = true
      made.add(mesh)
      return mesh
    }

    const land = yield* ground(open, chunk.cx, chunk.cz, level ? 16 : 4)
    add(land, mats.hills)
    solids.push(land)

    // Roads
    const lists = { asphalt: [] as number[], gravel: [] as number[], shoulder: [] as number[], paint: [] as number[] }
    let step = 0
    for (const [n, i] of c.segments) {
      if (++step % 6 === 0) yield
      const chain = open.net.chains[n], p = chain.points
      // Slightly different heights stop crossing roads flickering.
      const lift = { highway: 0.04, street: 0.028, lane: 0.018 }[chain.kind] + (n % 7) * 0.0009
      const h = chain.half
      quad(p[i][3] ? lists.gravel : lists.asphalt, p, i, -h, h, lift, lift)
      // No verge where it would lie across another road, as at junctions.
      for (const s of [-1, 1]) {
        const e = edge(p, i, s * (h + 1), 0), f = edge(p, i + 1, s * (h + 1), 0)
        const other = open.net.nearest((e[0] + f[0]) / 2, (e[2] + f[2]) / 2, 1)
        if (other && other.chain !== n && other.dist < other.half + 1) continue
        if (s < 0) quad(lists.shoulder, p, i, -h - 1.6, -h, -0.45, 0)
        else quad(lists.shoulder, p, i, h, h + 1.6, 0, -0.45)
      }
      if (chain.kind === 'highway' && !p[i][3] && i % 4 < 2 && i > 2 && i < p.length - 4) quad(lists.paint, p, i, -0.07, 0.07, lift + 0.012, lift + 0.012)
    }
    for (const name of ['asphalt', 'gravel', 'shoulder', 'paint'] as const) {
      if (!lists[name].length) continue
      const g = geometry(lists[name])
      planarUv(g, name === 'asphalt' ? 3 : 4)
      add(g, mats[name])
      if (name !== 'paint') solids.push(g)
      yield
    }

    // Water
    const wet: number[] = [], uv: number[] = []
    for (const [n, i] of c.rivers) {
      const river = open.rivers[n], p = river.points, w = river.halfWidth + 2.5
      quad(wet, p, i, -w, w, 0, 0)
      uv.push(0, i * 8, 1, i * 8, 0, (i + 1) * 8, 1, i * 8, 1, (i + 1) * 8, 0, (i + 1) * 8)
    }
    if (wet.length) add(geometry(wet, uv), water())

    // Buildings, stops, street lamps and bridges share three materials.
    const parts: Record<keyof typeof BAKED, BufferGeometry[]> = { solid: [], pane: [], glow: [] }
    const place = (model: Baked, matrix = siteMatrix(0, 0, 0, 0)) => {
      for (const k of ['solid', 'pane', 'glow'] as const) if (model[k]) parts[k].push(model[k]!.clone().applyMatrix4(matrix))
    }
    for (const b of c.buildings) {
      place(modelFor(b), siteMatrix(b.x, b.y, b.z, b.facing))
      yield
    }
    for (const stop of c.stops) {
      const k = `${stop.kind}|${stop.variant}|${stop.name}`
      let model = stopModels.get(k)
      if (!model) stopModels.set(k, (model = bake(buildStop(stop))))
      const matrix = siteMatrix(stop.x, stop.y, stop.z, stop.facing)
      place(model.baked, matrix)
      for (const sign of model.keep) {
        const mesh = sign.clone()
        mesh.applyMatrix4(matrix)
        made.add(mesh)
      }
      yield
    }
    if (!level) {
      lampModel ??= bake(lamp()).baked
      for (const [n, i] of c.segments) {
        const chain = open.net.chains[n]
        if (chain.kind !== 'street' || i !== 3) continue
        const [x, y, z] = edge(chain.points, i, chain.half + 0.8, 0)
        const p = chain.points
        place(lampModel, siteMatrix(x, y, z, Math.atan2(p[i + 1][0] - p[i][0], -(p[i + 1][2] - p[i][2])) - Math.PI / 2))
      }
    }
    yield
    const span = bridge(open, c)
    if (span) place(span)
    yield
    for (const k of ['solid', 'pane', 'glow'] as const) {
      if (!parts[k].length) continue
      const merged = mergeGeometries(parts[k])
      parts[k].forEach((g) => g.dispose())
      yield
      merged.computeBoundingSphere() // otherwise done in the middle of drawing
      add(merged, BAKED[k], !level && k === 'solid')
      yield
    }
    const scatter = level ? undefined : yield* scatterFor(open, c, chunk.cx, chunk.cz)
    if (chunk.gone) return clear(made)
    freeze(made)
    drop(chunk)
    if (chunk.plants) distant.delete(chunk.plants)
    clear(chunk.group)
    chunk.group.add(made)
    chunk.plants = chunk.keepers = undefined
    chunk.level = level
    chunk.scatter = scatter
    chunk.solids = solids
  }

  function* solidify(chunk: Chunk): Job {
    if (chunk.gone || chunk.colliders || chunk.level !== 0) return
    const s = state.current!
    const c = s.contents.get(`${chunk.cx},${chunk.cz}`)
    const list: unknown[] = (chunk.colliders = [])
    for (const g of chunk.solids!) {
      list.push(trimesh(g))
      yield
    }
    const box = (x: number, y: number, z: number, hx: number, hy: number, hz: number, facing: number) => {
      const turn = new Quaternion().setFromAxisAngle(UP, -facing)
      list.push(world.createCollider(rapier.ColliderDesc.cuboid(hx, hy, hz).setTranslation(x, y, z).setRotation(turn)))
    }
    for (const b of c?.buildings ?? []) {
      const f = footprint(b)
      if (f) box(b.x, b.y + f[0], b.z, f[1], f[2], f[3], b.facing)
    }
    const v = new Vector3()
    for (const stop of c?.stops ?? []) {
      const at = (local: [number, number, number]) => v.set(...local).applyAxisAngle(UP, -stop.facing).add(new Vector3(stop.x, stop.y, stop.z))
      for (const [centre, half] of SOLIDS[stop.kind]) { const p = at(centre); box(p.x, p.y, p.z, half[0], half[1], half[2], stop.facing) }
      const p = at([0, -0.52, -0.6])
      box(p.x, p.y, p.z, stop.kind === 'stall' ? 2.5 : 6, 0.5, stop.kind === 'stall' ? 3 : 4.8, stop.facing)
    }
    for (const kind of ['tree', 'poplar', 'pine'] as const) for (const [x, y, z, k] of chunk.scatter?.[kind] ?? []) {
      list.push(world.createCollider(rapier.ColliderDesc.cylinder(k, 0.18 * k).setTranslation(x, y + k, z)))
    }
    chunk.solid = true
  }

  function* plant(chunk: Chunk): Job {
    const s = state.current!
    if (chunk.gone || chunk.plants || !chunk.scatter || !s.rock) return
    const g = new Group()
    const { scatter } = chunk
    const mats = materials(quality.normalMaps)
    const count = (list: unknown[]) => Math.ceil(list.length * quality.density)
    if (scatter.rock.length) g.add(instances(s.rock.geometry, s.rock.material, scatter.rock, count(scatter.rock), 0.15, true))
    const lush = (MAP as Nepal).zone((chunk.cx + 0.5) * SIZE, (chunk.cz + 0.5) * SIZE) < 3
    for (const kind of ['tree', 'poplar', 'pine', 'shrub'] as const) {
      if (!scatter[kind].length) continue
      yield
      const model = PLANTS[kind]
      const leaf = kind === 'shrub' ? mats.shrub : kind === 'pine' ? mats.needle : lush ? mats.leaf : kind === 'tree' ? mats.apple : mats.poplar
      g.add(instances(model.leaves, leaf, scatter[kind], count(scatter[kind]), 0, kind !== 'shrub'))
      if (model.wood) g.add(instances(model.wood, mats.bark, scatter[kind], count(scatter[kind]), 0.05, true))
    }
    if (chunk.gone) return clear(g)
    freeze(g)
    chunk.plants = g
    chunk.group.add(g)
  }

  /** People behind the counters. */
  function* staff(chunk: Chunk): Job {
    if (chunk.gone || chunk.keepers) return
    const keepers = new Group()
    for (const stop of state.current!.contents.get(`${chunk.cx},${chunk.cz}`)?.stops ?? []) {
      if (stop.kind !== 'restaurant' && stop.kind !== 'stall') continue
      const n = Math.abs(Math.round(stop.x))
      const who = CHARACTERS[n % CHARACTERS.length]
      const keeper = buildRider({ ...who, id: PASSERS[n % PASSERS.length], outfit: 'real', backpack: false, gloves: who.skin, boots: '#3a2b20', jacket: ['#7a3b69', '#2f6b5a', '#8c5a2b'][n % 3] })
      keeper.setHelmet(false)
      keeper.pose(walkingPose(0, 0))
      const holder = new Group()
      holder.position.set(stop.x, stop.y, stop.z)
      holder.rotation.y = -stop.facing
      keeper.group.position.set(0.6, 0, stop.kind === 'stall' ? 1.45 : 1)
      holder.add(keeper.group)
      keepers.add(holder)
      yield
    }
    if (chunk.gone) return
    freeze(keepers)
    chunk.keepers = keepers
    chunk.group.add(keepers)
  }

  /** Get on with the queue for a few milliseconds; longer when the rider would otherwise wait. */
  function work(s: NonNullable<typeof state.current>) {
    const until = performance.now() + (!useUi.getState().worldReady ? 14 : s.urgent ? 6 : 3)
    do {
      if (!s.job) s.job = s.queue.shift()?.() ?? null
      if (!s.job) return
      if (s.job.next().done) s.job = null
    } while (performance.now() < until)
  }

  useFrame((_, dt) => {
    waterTime.value += dt
    const s = state.current
    if (!s) return
    s.far.position.set(focus.x, focus.y, focus.z)
    const w = warm.current
    if (w?.specks.visible && useUi.getState().screen === 'ride' && useUi.getState().worldReady && (w.time += dt) > 3) w.specks.visible = false
    work(s)
    if ((timer.current += dt) < 0.12) return
    timer.current = 0
    const view = Math.min(quality.lod1 + 40, 640)
    const reach = Math.ceil(view / SIZE) + 1
    const gx = Math.floor(focus.x / SIZE), gz = Math.floor(focus.z / SIZE)
    const distance = (cx: number, cz: number) => Math.max(0, Math.hypot((cx + 0.5) * SIZE - focus.x, (cz + 0.5) * SIZE - focus.z) - 90)
    const wanted: { cx: number; cz: number; d: number }[] = []
    for (let cx = gx - reach; cx <= gx + reach; cx++) for (let cz = gz - reach; cz <= gz + reach; cz++) {
      const d = distance(cx, cz)
      if (d < view) wanted.push({ cx, cz, d })
    }
    wanted.sort((a, b) => a.d - b.d)
    // Nearest first. The list is remade each pass; work() carries it out between frames.
    s.queue = []
    s.urgent = false
    let waiting = 0
    const near = Math.max(110, quality.lod0 * 0.8)
    // Lay solid ground well ahead of the bike, but only hold the ride for what is underfoot.
    const solidAt = Math.min(130, near), hold = useUi.getState().worldReady ? 35 : 70
    for (const { cx, cz, d } of wanted) {
      const k = `${cx},${cz}`
      const level = d < near ? 0 : 1
      let chunk = s.chunks.get(k)
      if (!chunk) {
        chunk = { cx, cz, level: -1, group: new Group() }
        s.chunks.set(k, chunk)
        root.current!.add(chunk.group)
      }
      const c = chunk
      if (c.level !== level && (c.level < 0 || level === 0 || d > quality.lod0 + 60)) s.queue.push(() => build(c, level))
      if (d < solidAt && !c.solid) {
        s.urgent = true
        s.queue.push(() => solidify(c))
        if (d < hold) waiting++
      } else if (d > 200 && c.colliders) drop(c)

      const green = d < quality.scatter && !!c.scatter
      if (green && !c.plants && s.rock) s.queue.push(() => plant(c))
      if (c.plants) {
        c.plants.visible = green
        if (d > 90) distant.add(c.plants)
        else distant.delete(c.plants)
      }
      if (d < 90 && c.level >= 0 && !c.keepers) s.queue.push(() => staff(c))
      if (c.keepers) c.keepers.visible = d < 90
      if (d > 260) distant.add(c.group)
      else distant.delete(c.group)
      c.group.visible = true
    }
    for (const [k, chunk] of s.chunks) {
      const d = distance(chunk.cx, chunk.cz)
      if (d > view + 180) { dispose(chunk); s.chunks.delete(k) } else if (d >= view) chunk.group.visible = false
    }
    const ready = waiting === 0
    if (ready !== useUi.getState().worldReady) useUi.setState({ worldReady: ready })
  })

  return <group ref={root} />
}

/** A ring of far peaks that travels with the rider. */
function backdrop() {
  const around = 160, position: number[] = [], color: number[] = [], index: number[] = []
  const radius = [1, 900, 1500, 2000, 2600]
  for (let r = 0; r < radius.length; r++) for (let i = 0; i <= around; i++) {
    const a = ((i % around) / around) * Math.PI * 2
    const jag = 0.55 + 0.25 * Math.sin(a * 7 + r * 2) + 0.14 * Math.sin(a * 19 + r) + 0.07 * Math.sin(a * 43)
    const h = r < 2 ? -90 : [140, 330, -100][r - 2] * (r === 3 ? jag * 1.2 : jag)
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
  const mesh = new Mesh(g, new MeshStandardMaterial({ vertexColors: true, roughness: 1, side: 2 }))
  mesh.userData.owned = true
  return mesh
}

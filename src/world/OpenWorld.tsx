// Open Nepal, streamed in 128 m chunks around the rider: land, roads, water, buildings and trees.
import { planned } from '../shared/pads'
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useRef } from 'react'
import { BufferAttribute, BufferGeometry, DoubleSide, Group, InstancedMesh, Mesh, MeshStandardMaterial, Object3D, Quaternion, Vector3, type Material } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { characterById, CHARACTERS } from '../config/characters'
import { QUALITY } from '../config/quality'
import { Builder, std } from '../game/builder'
import { buildRider, walkingPose } from '../game/rider'
import { inValley } from '../shared/valley'
import { still } from './still'
import { OLD_TOWNS } from './valley/tones'
import { landOf, type Use } from './valley/land'
import { noise, UNDER, type Building, type Nepal } from '../shared/nepal'
import type { Stop } from '../shared/region'
import { distant, focus, valleyFloor } from '../state/live'
import { useSettings, useUi } from '../state/store'
import { BAKED, bake, buildBuilding, footprint, type Baked } from './architecture'
import { loadParts } from './geometry'
import { formOf } from './homes'
import { imported } from './imported'
import { MAP, type Scatter } from './map'
import { materials, planarUv } from './materials'
import { DRIVABLE, quad, roadsideFor, SURFACES, type Block } from './roadside'
import { FAR_PLANTS, PLANTS } from './plants'
import { retire } from './retire'
import { SERVERS } from './station'
import { buildStop, SOLIDS } from './structures'
import { flowing, muddy, water, waterTime } from './water'
import { instances } from './World'

const SIZE = 128
/** What the people at a pump wear, by its paint (station.ts) */
const PUMP_SHIRT = ['#a82a22', '#1f4f8f', '#1f6b47', '#1c6f78']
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
  /** Whether its plants are the full-detail ones */
  near?: boolean
  scatter?: Record<'rock' | 'shrub' | 'tree' | 'poplar' | 'pine' | 'rhododendron' | 'bamboo' | 'grass', Scatter[]>
  plants?: Group
  keepers?: Group
  solids?: BufferGeometry[]
  blocks?: Block[]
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
    if (chain.valley) return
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

const TINT: [number, number, number][] = [[0.72, 1.04, 0.52], [0.66, 0.98, 0.5], [0.66, 0.88, 0.54], [0.92, 0.94, 0.8], [1.2, 1.0, 0.8]]

/** Nothing in a chunk moves, so work out its place once rather than every frame. */
function freeze(o: Object3D) {
  still(o)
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
  for (const material of [m.hills, ...SURFACES.map((name) => m[name]), water(), muddy(), BAKED.pane, BAKED.glow]) add(new Mesh(g, material), false)
  add(new Mesh(g, BAKED.solid), true)
  add(new Mesh(g, m.rock), true)
  // Shop signs, then the lettering on bikes: each has its own picture but they share these shaders.
  for (const look of [{ side: DoubleSide }, { transparent: true, depthWrite: false }]) {
    const sign = new Mesh(g, new MeshStandardMaterial({ map: m.asphalt.map, ...look }))
    add(sign, true)
    sign.receiveShadow = false
  }
  for (const material of [m.leaf, m.needle, m.apple, m.poplar, m.gurans, m.bamboo, m.bark, m.cane, m.blossom, m.jacaranda, m.bougain, m.shrub, m.grass]) add(new InstancedMesh(g, material, 1), material !== m.shrub && material !== m.grass)
  return group
}

/** How built over a spot of the valley is, 0 to 1: how many of five places round it have a street near. */
function builtUp(world: Nepal, x: number, z: number) {
  let near = 0
  for (const [dx, dz] of [[0, 0], [45, 0], [-45, 0], [0, 45], [0, -45]]) {
    const n = world.net.nearest(x + dx, z + dz, 1)
    if (n && n.dist < 32 && world.net.chains[n.chain].valley) near++
  }
  return Math.max(0, Math.min(1, (near - 1) / 3))
}

function oldTown(world: Nepal, x: number, z: number) {
  const o = world.valleyOrigin, v = world.valley
  if (!o || !v) return false
  return OLD_TOWNS.some(([lat, lon, r]) => Math.hypot(x - v.x - (lon - o.lon) * 111320 * Math.cos((o.lat * Math.PI) / 180), z - v.z + (lat - o.lat) * 110540) < r)
}

/** The colour of the valley's ground by its use, and how far it is tilled (r) or gravelled (b). */
const USES: Record<Use, { tint: number[]; soil?: number; grit?: number }> = {
  park: { tint: [0.42, 0.92, 0.42] }, grass: { tint: [0.5, 0.94, 0.46] }, wood: { tint: [0.34, 0.66, 0.36] }, field: { tint: [0.56, 0.96, 0.46] }, pitch: { tint: [0.54, 0.98, 0.5] },
  pond: { tint: [0.34, 0.5, 0.36] }, parking: { tint: [0.7, 0.92, 1.14], grit: 0.5 }, riverside: { tint: [0.5, 0.86, 0.5] }, grounds: { tint: [0.6, 0.98, 0.6], grit: 0.05 },
}
/** Swayambhu's hill, from the valley's middle: under its old trees lie leaves and bare earth, not lawn. */
const FOREST = [-7462, -2892, -7074, -2615]
const inForest = (x: number, z: number) => x > FOREST[0] && z > FOREST[1] && x < FOREST[2] && z < FOREST[3]
const FLOOR = { tint: [0.27, 0.42, 0.21], soil: 0, grit: 0.05 }
function* ground(world: Nepal, cx: number, cz: number, cell: number): Generator<void, BufferGeometry> {
  const n = SIZE / cell + 1, w = n + 2
  const h = new Float32Array(w * w)
  for (let j = 0; j < w; j++) {
    for (let i = 0; i < w; i++) h[j * w + i] = world.height(cx * SIZE + (i - 1) * cell, cz * SIZE + (j - 1) * cell)
    yield
  }
  const position: number[] = [], normal: number[] = [], color: number[] = [], tint: number[] = []
  const slope = Float32Array.from(h)
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    if (!i) yield
    const x = cx * SIZE + i * cell, z = cz * SIZE + j * cell
    const k = (j + 1) * w + i + 1
    const dx = slope[k + 1] - slope[k - 1], dz = slope[k + w] - slope[k - w]
    const l = Math.hypot(dx, 2 * cell, dz)
    const zone = world.zone(x, z)
    const paved = world.paved(x, z)
    const near = world.net.nearest(x, z, 1)
    const water = world.shore(x, z)
    const wet = water.d < 7
    // Seen from afar in coarse steps, the land must still not rise through a road or hide a river.
    if (cell > 4) {
      if (near && near.dist < near.half + cell) h[k] -= 0.3
      if (water.d < (world.valley && inValley(world.valley, x, z) ? cell * 0.65 : 2)) h[k] = Math.min(h[k], water.y - 1)
    }
    const farm = !paved && zone < 3 && noise(x / 45 + 9, z / 45) > 0.6 && (!near || near.dist > 12) ? 1 : 0
    position.push(x, h[k], z)
    normal.push(-dx / l, (2 * cell) / l, -dz / l)
    // Cobbled squares in the valley and lake towns; earth and shingle elsewhere.
    const cobbled = paved && ['city', 'newar', 'lake'].includes(world.styleAt(x, z) ?? '')
    // The valley's open ground: grass in the country, dust and grit where streets crowd together,
    // and brick underfoot in the old towns.
    const city = !!world.valley && inValley(world.valley, x, z)
    const built = city ? builtUp(world, x, z) : 0
    const brick = built > 0.3 && oldTown(world, x, z) && !wet
    const use = city && !brick ? landOf(world.valley!.x, world.valley!.z).at(x, z) : null
    if (use) {
      // Fields lie in small plots, some green and some freshly dug.
      const { tint: shade, soil = 0, grit = 0 } = ['wood', 'grass', 'park', 'grounds'].includes(use) && inForest(x - world.valley!.x, z - world.valley!.z) ? FLOOR : USES[use], plot = rand(Math.floor((x + z * 0.3) / 17), Math.floor((z - x * 0.3) / 11)), dug = use === 'field' && plot < 0.35 ? 1 : soil
      const tone = use === 'field' ? 0.82 + plot * 0.4 : 0.92 + noise(x / 26, z / 26) * 0.2
      color.push(dug, Math.max(0, Math.min(1, (1 - (2 * cell) / l - 0.16) / 0.2)), grit)
      tint.push(...shade.map((v) => v * tone))
      continue
    }
    color.push(city && built > 0.3 ? 0 : farm, Math.max(0, Math.min(1, (1 - (2 * cell) / l - 0.16) / 0.2)), city ? (brick ? 1 : built * (near && near.dist < near.half + 4 ? 0.3 : noise(x / 17 + 3, z / 17) > 0.6 ? 0.2 : 0.04)) : cobbled ? 1 : paved || wet ? 0.5 : 0)
    const green = noise(x / 70 + 5, z / 70) > 0.5 ? [0.46, 0.86, 0.44] : [0.56, 0.86, 0.54]
    // Between the houses: worn earth here, weeds and grass there, and swept ground by the streets.
    const patch = noise(x / 17 + 3, z / 17), dust = near && near.dist < near.half + (built > 0.4 ? 6 : 2.6) ? [0.68, 0.88, 1.08] : patch > 0.72 ? [0.67, 0.87, 0.98] : patch > 0.5 ? [0.62, 0.94, 0.66] : [0.48, 0.9, 0.46]
    tint.push(...(city ? (brick ? [1, 0.84, 0.76] : green.map((g, i) => g + (dust[i] - g) * built)) : paved ? [1.02, 0.88, 0.8] : TINT[zone]))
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

function* scatterFor(world: Nepal, c: Contents, cx: number, cz: number, step: number): Generator<void, NonNullable<Chunk['scatter']>> {
  const out: NonNullable<Chunk['scatter']> = { rock: [], shrub: [], tree: [], poplar: [], pine: [], rhododendron: [], bamboo: [], grass: [] }
  for (let j = 0; j < SIZE; j += 8) for (let i = 0; i < SIZE; i += 8) {
    if (!i) yield
    const x = cx * SIZE + i + rand(cx * SIZE + i, cz * SIZE + j) * 7, z = cz * SIZE + j + rand(cz * SIZE + j, cx * SIZE + i) * 7
    const near = world.net.nearest(x, z, 1)
    if (near && near.dist < near.half + 4) continue
    const bored = near && world.net.chains[near.chain].tunnel
    if (bored && near.i >= bored[0] - 3 && near.i < bored[1] + 3 && near.dist < near.half + 16) continue
    if ((world.valley && inValley(world.valley, x, z, 60)) || (world.paved(x, z) && rand(z, x) > 0.06)) continue
    if (world.shore(x, z).d < 3) continue
    if (c.buildings.some((b) => Math.hypot(b.x - x, b.z - z) < 7) || c.stops.some((s) => Math.hypot(s.x - x, s.z - z) < 11)) continue
    const y = world.height(x, z)
    if (world.height(x + 3, z) < y - 2.5 || (near && y < near.y - 3)) continue
    const zone = world.zone(x, z), r = rand(x, z), patch = noise(x / 60, z / 60)
    const item: Scatter = [x, y, z, 0.7 + rand(z, x) * 0.9, r * 6.28]
    const trees = [0.2, 0.55, 0.55, 0.35, 0.015][zone] * (patch > 0.45 ? 1 : 0.14)
    if (r < trees) {
      const kind = zone === 3 ? (r < trees * 0.8 ? 'pine' : 'poplar') : zone === 2 ? (r < trees / 2 ? 'pine' : 'tree') : zone === 4 ? 'poplar' : 'tree'
      if (zone === 2 && rand(x + 5, z) < 0.35) out.rhododendron.push(item)
      else if (zone <= 1 && rand(x, z + 5) < 0.18) out.bamboo.push(item)
      else out[kind].push(item)
    } else if (r > 0.87) out[zone >= 3 && r > 0.93 ? 'rock' : 'shrub'].push(item)
  }
  // Long grass along the verges and across the meadows.
  for (let j = 0; j < SIZE; j += step) for (let i = 0; i < SIZE; i += step) {
    if (!i) yield
    const x = cx * SIZE + i + rand(j + cz, i + cx * 7) * step, z = cz * SIZE + j + rand(i + cx, j + cz * 5) * step
    if (world.paved(x, z) || noise(x / 23 + 3, z / 23) < 0.48) continue
    // In the valley's towns, only on the green patches: tufts on bare earth look like spikes.
    if (world.valley && inValley(world.valley, x, z) && noise(x / 17 + 3, z / 17) > 0.5) continue
    const near = world.net.nearest(x, z, 1)
    const v = world.valley
    if (near && near.dist < near.half + (v && inValley(v, x, z) && near.half >= 2.2 ? 3.4 : 1.9)) continue
    if (v && planned(x - v.x, z - v.z, 1)) continue
    const zone = world.zone(x, z)
    if (zone === 4 || world.shore(x, z).d < 1.5) continue
    const y = world.height(x, z)
    if (near && y < near.y - 3) continue
    out.grass.push([x, y, z, 0.7 + rand(z, x) * 0.8, rand(x, z) * 6.28])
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
  const form = formOf(b)
  const k = `${b.style}|${b.kind}|${b.variant}|${form}`
  let got = models.get(k)
  if (!got) models.set(k, (got = bake(buildBuilding(b.style, b.kind, b.variant, form)).baked))
  return got
}
const stopModels = new Map<string, ReturnType<typeof bake>>()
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
    retire(chunk.colliders ?? [])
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
      const ring: number[] = [], uv: number[] = [], run: number[] = []
      const far = lake.radius + UNDER, rim = 0.5 + (0.47 * far) / lake.radius
      for (let i = 0; i < 48; i++) {
        const a = (i / 48) * Math.PI * 2, b = ((i + 1) / 48) * Math.PI * 2
        ring.push(lake.x, lake.y, lake.z, lake.x + Math.cos(b) * far, lake.y, lake.z + Math.sin(b) * far, lake.x + Math.cos(a) * far, lake.y, lake.z + Math.sin(a) * far)
        uv.push(0.5, i, rim, i + 1, rim, i)
        run.push(0, 0, -1, Math.cos(b) * far, Math.sin(b) * far, -1, Math.cos(a) * far, Math.sin(a) * far, -1)
      }
      holder.add(new Mesh(flowing(geometry(ring, uv), run), water()))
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

    const land = yield* ground(open, chunk.cx, chunk.cz, level ? (c.rivers.length ? 8 : 16) : 4)
    add(land, mats.hills).userData.ground = true
    solids.push(land)

    // Roads and all that lines them
    const road = roadsideFor(open, c.segments, !level)
    yield
    for (const name of SURFACES) {
      if (!road.lists[name].length) continue
      const g = geometry(road.lists[name])
      planarUv(g, name === 'asphalt' ? 3 : name === 'lining' || name === 'rock' ? 6 : 3.2, name === 'lining' || name === 'rock')
      add(g, mats[name], name === 'rock' && !level).userData.ground = true
      if (DRIVABLE.includes(name)) solids.push(g)
      yield
    }
    chunk.blocks = road.blocks

    // Water
    const wet: number[] = [], uv: number[] = [], run: number[] = []
    for (const [n, i] of c.rivers) {
      const river = open.rivers[n], p = river.points, w = river.halfWidth + UNDER, side = (0.47 * w) / river.halfWidth
      quad(wet, p, i, -w, w, 0, 0)
      uv.push(0.5 - side, i * 8, 0.5 + side, i * 8, 0.5 - side, (i + 1) * 8, 0.5 + side, i * 8, 0.5 + side, (i + 1) * 8, 0.5 - side, (i + 1) * 8)
      // How steeply it falls at either end, for the white water.
      const fall = (k: number) => { const a = p[Math.max(0, k - 1)], b = p[Math.min(p.length - 1, k + 1)]; return (a[1] - b[1]) / (Math.hypot(b[0] - a[0], b[2] - a[2]) || 1) }
      const f = fall(i), g = fall(i + 1)
      run.push(-w, i * 8, f, w, i * 8, f, -w, (i + 1) * 8, g, w, i * 8, f, w, (i + 1) * 8, g, -w, (i + 1) * 8, g)
    }
    if (wet.length) add(flowing(geometry(wet, uv), run), water())

    // Buildings, stops, street lamps and bridges share three materials.
    const parts: Record<keyof typeof BAKED, BufferGeometry[]> = { solid: [], pane: [], glow: [] }
    const place = (model: Baked, matrix = siteMatrix(0, 0, 0, 0)) => {
      for (const k of ['solid', 'pane', 'glow'] as const) if (model[k]) parts[k].push(model[k]!.clone().applyMatrix4(matrix))
    }
    for (const b of c.buildings) {
      const form = formOf(b)
      const own = form && imported.get(form)
      if (!own) { place(modelFor(b), siteMatrix(b.x, b.y, b.z, b.facing)); yield; continue }
      const house = own[b.variant % own.length].clone()
      house.position.set(b.x, b.y, b.z)
      house.rotation.y = -b.facing
      made.add(house)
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
    place(bake(road.group).baked)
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
    const scatter = level ? undefined : yield* scatterFor(open, c, chunk.cx, chunk.cz, quality.grass)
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
    for (const block of chunk.blocks ?? []) box(...block.at, ...block.half, -block.yaw)
    for (const b of c?.buildings ?? []) {
      const f = footprint(b)
      if (f) box(b.x, b.y + f[0], b.z, f[1], f[2], f[3], b.facing)
    }
    const v = new Vector3()
    for (const stop of c?.stops ?? []) {
      const at = (local: [number, number, number]) => v.set(...local).applyAxisAngle(UP, -stop.facing).add(new Vector3(stop.x, stop.y, stop.z))
      for (const [centre, half] of SOLIDS[stop.kind]) { const p = at(centre); box(p.x, p.y, p.z, half[0], half[1], half[2], stop.facing) }
      const home = stop.kind === 'home'
      const p = at([0, -0.52, -0.6])
      box(p.x, p.y, p.z, stop.kind === 'stall' ? 2.5 : home ? 3.7 : 6, 0.5, stop.kind === 'stall' ? 3 : home ? 4.2 : 4.8, stop.facing)
    }
    for (const kind of ['tree', 'poplar', 'pine', 'rhododendron'] as const) for (const [x, y, z, k] of chunk.scatter?.[kind] ?? []) {
      list.push(world.createCollider(rapier.ColliderDesc.cylinder(k, 0.18 * k).setTranslation(x, y + k, z)))
    }
    chunk.solid = true
  }

  /** Trees, rocks and grass, in full near the rider and lighter further off. */
  function* plant(chunk: Chunk, near: boolean): Job {
    const s = state.current!
    if (chunk.gone || (chunk.plants && chunk.near === near) || !chunk.scatter || !s.rock) return
    const g = new Group()
    const { scatter } = chunk
    const mats = materials(quality.normalMaps)
    const count = (list: unknown[]) => Math.ceil(list.length * quality.density)
    if (scatter.rock.length) g.add(instances(s.rock.geometry, s.rock.material, scatter.rock, count(scatter.rock), 0.15, near))
    const lush = (MAP as Nepal).zone((chunk.cx + 0.5) * SIZE, (chunk.cz + 0.5) * SIZE) < 3
    for (const kind of ['tree', 'poplar', 'pine', 'rhododendron', 'bamboo', 'shrub', 'grass'] as const) {
      // Grass is only worth drawing close by.
      if (!scatter[kind].length || (kind === 'grass' && !near)) continue
      yield
      const own = kind === 'tree' && imported.get('tree')
      if (own) {
        own[0].traverse((o) => { if (o instanceof Mesh) g.add(instances(o.geometry, o.material as Material, scatter.tree, count(scatter.tree), 0, near)) })
        continue
      }
      const model = (near ? PLANTS : FAR_PLANTS)[kind]
      const leaf = kind === 'shrub' ? mats.shrub : kind === 'pine' ? mats.needle : kind === 'rhododendron' ? mats.gurans : kind === 'bamboo' ? mats.bamboo : kind === 'grass' ? mats.grass : lush ? mats.leaf : kind === 'tree' ? mats.apple : mats.poplar
      g.add(instances(model.leaves, leaf, scatter[kind], count(scatter[kind]), 0, near && kind !== 'shrub' && kind !== 'grass'))
      if (model.wood) g.add(instances(model.wood, kind === 'bamboo' ? mats.cane : mats.bark, scatter[kind], count(scatter[kind]), 0.05, near))
    }
    if (chunk.gone) return clear(g)
    freeze(g)
    if (chunk.plants) {
      distant.delete(chunk.plants)
      chunk.plants.removeFromParent()
      clear(chunk.plants)
    }
    chunk.plants = g
    chunk.near = near
    chunk.group.add(g)
  }

  /** People behind the counters. */
  function* staff(chunk: Chunk): Job {
    if (chunk.gone || chunk.keepers) return
    const keepers = new Group()
    for (const stop of state.current!.contents.get(`${chunk.cx},${chunk.cz}`)?.stops ?? []) {
      if (stop.kind !== 'restaurant' && stop.kind !== 'stall' && stop.kind !== 'petrol') continue
      const n = Math.abs(Math.round(stop.x))
      const who = CHARACTERS[n % CHARACTERS.length]
      const holder = new Group()
      holder.position.set(stop.x, stop.y, stop.z)
      holder.rotation.y = -stop.facing
      // Men, to match the shopkeeper's recorded voice. At a pump two people in its colours serve.
      const spots: [number, number, number][] = stop.kind === 'petrol' ? SERVERS : [[0.6, stop.kind === 'stall' ? 1.45 : 1, 0]]
      spots.forEach(([x, z, turn], i) => {
        const id = ['dai', 'suman', 'tenzing', 'bikash'][(n + i) % 4], shirt = PUMP_SHIRT[stop.variant % 4]
        const keeper = stop.kind === 'petrol'
          ? buildRider({ ...characterById(`${id}|tshirt`), jacket: shirt, accent: shirt, trousers: '#23272f', backpack: false, gloves: who.skin, boots: '#17181a', wears: ['cap'] })
          : buildRider({ ...who, id, outfit: 'real', backpack: false, gloves: who.skin, boots: '#3a2b20', jacket: ['#7a3b69', '#2f6b5a', '#8c5a2b'][n % 3] })
        keeper.setHelmet(false)
        keeper.pose(walkingPose(0, 0))
        keeper.group.position.set(x, 0, z)
        keeper.group.rotation.y = turn
        holder.add(keeper.group)
      })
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
    // In the Kathmandu valley the sky carries the real skyline; the made-up peaks would hide it.
    const valley = (MAP as Nepal).valley
    s.far.visible = !valley || !inValley(valley, focus.x, focus.z)
    const w = warm.current
    if (w?.specks.visible && useUi.getState().screen === 'ride' && useUi.getState().worldReady && (w.time += dt) > 3) w.specks.visible = false
    work(s)
    if ((timer.current += dt) < 0.12) return
    timer.current = 0
    const view = Math.min(quality.lod1 + 40, 800)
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
      // Full trees close by; light ones, with no shadows, further off.
      const lavish = d < quality.near + (c.near ? 30 : 0)
      if (green && s.rock && (!c.plants || c.near !== lavish)) s.queue.push(() => plant(c, lavish))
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
    const ready = waiting === 0 && valleyFloor.laid(focus.x, focus.z, useUi.getState().worldReady ? 2 : 12)
    if (ready !== useUi.getState().worldReady) useUi.setState({ worldReady: ready })
  })

  return <group ref={root} />
}

/** Ranges of far peaks that travel with the rider: green ridges, then rock, then the snows. */
function backdrop() {
  const around = 360, position: number[] = [], color: number[] = [], index: number[] = []
  const ridge = (a: number, seed: number) => {
    // Noise sampled round a circle, so the range joins up with itself.
    let h = 0, amplitude = 1, frequency = 3
    for (let octave = 0; octave < 5; octave++) {
      h += amplitude * (1 - Math.abs(noise(Math.cos(a) * frequency + seed, Math.sin(a) * frequency + seed * 2) * 2 - 1))
      amplitude *= 0.5
      frequency *= 2.1
    }
    return h / 1.94
  }
  const layers = [
    { radius: 1100, height: 190, seed: 11, low: [0.13, 0.19, 0.1], high: [0.22, 0.27, 0.14], snow: 9e9 },
    { radius: 1800, height: 330, seed: 37, low: [0.16, 0.21, 0.19], high: [0.3, 0.3, 0.29], snow: 260 },
    { radius: 2700, height: 690, seed: 71, low: [0.2, 0.25, 0.32], high: [0.36, 0.37, 0.42], snow: 340 },
  ]
  const ROWS = 9
  for (const layer of layers) {
    const first = position.length / 3
    for (let i = 0; i <= around; i++) {
      const a = ((i % around) / around) * Math.PI * 2
      const top = layer.height * ridge(a, layer.seed) ** 1.7
      for (let k = 0; k <= ROWS; k++) {
        const t = k / ROWS, rough = noise(i * 0.31 + layer.seed, k * 0.9) - 0.5
        const r = layer.radius + (1 - t) * layer.radius * 0.16 + rough * 60
        const y = -90 + (top + 90) * t + rough * 26 * t * (1 - t) * 4
        position.push(Math.cos(a) * r, y, Math.sin(a) * r)
        const snowy = y > layer.snow + noise(i * 0.17, k * 1.7) * 90 - 45
        const shade = 0.82 + noise(i * 0.23 + k * 0.4, layer.seed) * 0.36
        const c = snowy ? [0.92, 0.94, 0.99] : layer.low.map((v, n) => v + (layer.high[n] - v) * t)
        color.push(c[0] * shade, c[1] * shade, c[2] * shade)
      }
    }
    for (let i = 0; i < around; i++) for (let k = 0; k < ROWS; k++) {
      const p = first + i * (ROWS + 1) + k, q = p + ROWS + 1
      index.push(p, p + 1, q, q, p + 1, q + 1)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('color', new BufferAttribute(new Float32Array(color), 3))
  g.setIndex(index)
  const faceted = g.toNonIndexed()
  faceted.computeVertexNormals()
  const material = new MeshStandardMaterial({ vertexColors: true, roughness: 1, side: 2 })
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying float vAway;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAway = length(position.xz);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vAway;')
      .replace('#include <fog_fragment>', 'gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, clamp((vAway - 700.0) / 4200.0, 0.1, 0.5));')
  }
  const mesh = new Mesh(faceted, material)
  mesh.userData.owned = true
  return mesh
}

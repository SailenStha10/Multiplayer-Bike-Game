// Kathmandu, Lalitpur and Bhaktapur on screen, streamed a square at a time: plain blocks far off,
// the full street close by with its colliders, and people and parked bikes about the rider.
import { inside } from './dwelling'
import { OPEN_GROUNDS } from './known'
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useRef } from 'react'
import {
  BufferGeometry, Color, Euler, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, Object3D, Quaternion, Vector3,
} from 'three'
import { CHARACTERS } from '../../config/characters'
import { QUALITY } from '../../config/quality'
import { buildRider, standingPose, strideRate, walkingPose, type Rider } from '../../game/rider'
import { townsfolk } from './townsfolk'
import { VALLEY_SUNK, type Nepal } from '../../shared/nepal'
import { inValley, type Valley } from '../../shared/valley'
import { gameMinutes } from '../../state/clock'
import { distant, focus, valleyFloor } from '../../state/live'
import { useSettings, useUi } from '../../state/store'
import { MAP } from '../map'
import { parkedVehicle } from '../vehicles'
import { passerBy, turnToMove } from '../../game/people'
import { still } from '../still'
import { pack } from './pack'
import { thin, type Thin } from './thin'
import { gangaBusy } from './ganga'
import { blockSteps, TILE, type House } from './build'
import { makeCity, type City } from './city'
import { makeCrossings, type Crossings } from './crossings'
import { farHouses, farRoads, makeFar, type Far } from './far'
import { dressSteps, type Dressed } from './dress'
import { drawDress } from './drawdress'
import { landOf } from './land'
import { makeZebras, townBy } from './zebras'
import { roughOf } from './rough'
import { materials } from '../materials'
import { drawWaterside, waterside } from './waterside'
import { OLD_TOWNS } from './tones'
import { setBack } from './setback'
import { makeModels, type Models } from './models'
import { bridged, BRIDGES, crossingOf } from './footbridges'
import { makePlaces, type Places } from './places'
import { makeKit, PARTS, SMALL, SMALL_TO, type Kit, type Part, type Surface } from './kit'

/** How far full streets and plain blocks are drawn, and how many people are about */
const RANGE = { low: { full: 20, far: 340, people: 4, dress: 110 }, medium: { full: 55, far: 560, people: 8, dress: 210 }, high: { full: 85, far: 750, people: 14, dress: 300 }, ultra: { full: 85, far: 750, people: 14, dress: 300 } }
/** Extra people strolling in Basantapur Durbar Square, which is never empty */
const STROLLERS = { low: 3, medium: 9, high: 16, ultra: 16 }
const warm = new Color('#ffd9a0')
const STOP_ROOM = { hotel: 13, restaurant: 8, petrol: 10, home: 7, stall: 4.5 } as Record<string, number>

interface Square { i: number; j: number; area: [number, number, number, number]; houses: House[]; chains: number[] }
interface Plain { group: Group; blocks: Object3D }
interface Full {
  group: Group; colliders: { handle: number }[]; dispose(): void
  /** Repeated parts, thinned out with distance */ thins: Thin[]
  sellers: [number, number, number, number][]
  /** Everything to be sent to the graphics card, a little a frame, before any of it is shown; then null */ coming: Object3D[] | null
}

/** What stands beside the roads and in the yards of one square (dress.ts) */
interface Beside { group: Group; thins: Thin[]; made: Dressed; settled: boolean; solid: { handle: number }[] | null }

/**
 * A speck of every material the streets can use, too thin to see, drawn while the ride loads: the
 * graphics card prepares them all then, not when the first shop or bus comes into view.
 */
function specks(kit: Kit, far: Far) {
  const group = new Group()
  const flat = pack(new Float32Array(9), new Float32Array(6), new Float32Array(9).fill(1), 3)
  const add = (o: Mesh, shadow: boolean) => { o.frustumCulled = false; o.castShadow = shadow; o.receiveShadow = true; group.add(o) }
  for (const m of new Set([...Object.values(kit.houses), ...Object.values(kit.surfaces), far.houses, far.road, far.paint])) add(new Mesh(flat, m), m !== kit.houses.shade)
  for (const [geometry, material] of Object.values(kit.parts)) {
    const one = new InstancedMesh(geometry, material, 1)
    one.setMatrixAt(0, new Matrix4().makeScale(0, 0, 0))
    one.setColorAt(0, new Color())
    add(one, true)
  }
  const bike = parkedVehicle('motorbike', 0)
  bike.scale.setScalar(0.0001)
  bike.traverse((o) => { o.frustumCulled = false })
  group.add(bike)
  return still(group)
}

/** Sorted once: which roads cross which square. */
function roadsBySquare(world: Nepal, valley: Valley) {
  const x0 = valley.x - valley.halfX, z0 = valley.z - valley.halfZ
  const out = new Map<string, Set<number>>()
  world.net.chains.forEach((chain, c) => {
    if (!chain.valley) return
    for (let i = 1; i < chain.points.length; i++) {
      const a = chain.points[i - 1], b = chain.points[i]
      const key = `${Math.floor(((a[0] + b[0]) / 2 - x0) / TILE)},${Math.floor(((a[2] + b[2]) / 2 - z0) / TILE)}`
      ;(out.get(key) ?? out.set(key, new Set()).get(key)!).add(c)
    }
  })
  return out
}

/** Buildings arrive a file at a time; a house under a stop or a road from outside is left out. */
let overways: Dressed['paths'] | null = null
/** The ways over the overhead bridges, worked out once. */
const overhead = (valley: Valley) => (overways ??= BRIDGES.flatMap((b) => b.stairs.flatMap((a, i) => b.stairs.slice(i + 1).flatMap((c) => {
  const way = crossingOf(b, a, c, (x, z) => valley.ground(valley.x + x, valley.z + z) - valley.y)
  return way ? [{ line: way.line.map(([x, z]): [number, number] => [valley.x + x, valley.z + z]), up: 1, ys: way.ys.map((y) => y + valley.y) }] : []
}))))

function loader(world: Nepal, valley: Valley) {
  const x0 = valley.x - valley.halfX, z0 = valley.z - valley.halfZ
  const have = new Set(valley.files)
  const asked = new Set<string>()
  const squares = new Map<string, House[]>()
  const through = world.net.chains.filter((c) => !c.valley).flatMap((c) => c.points.filter((p) => inValley(valley, p[0], p[2])).map((p) => [p[0], p[2], c.half + 2.5]))
  const clear = (p: [number, number][]) => {
    let cx = 0, cz = 0, r = 0
    for (const [x, z] of p) { cx += x / p.length; cz += z / p.length }
    for (const [x, z] of p) r = Math.max(r, Math.hypot(x - cx, z - cz))
    return !p.some(([x, z]) => world.works!.dug(x, z, 0.4)) && !world.works!.dug(cx, cz, 0.4) && !world.stops.some((s) => Math.hypot(s.x - cx, s.z - cz) < STOP_ROOM[s.kind] + Math.min(r, 8)) && !through.some(([x, z, gap]) => Math.hypot(x - cx, z - cz) < gap + Math.min(r, 10))
  }
  const fetchFile = async (i: number, j: number) => {
    const name = `${i}_${j}`
    if (!have.has(name) || asked.has(name)) return
    asked.add(name)
    const response = await fetch(`/world/valley/t/${name}.json`)
    if (!response.ok) return void asked.delete(name)
    const rows: number[][] = await response.json()
    // Floors for each, from the map or the height survey (scripts/build-city.mjs).
    const floors: number[] = await fetch(`/world/valley/h/${name}.json`).then((r) => (r.ok ? r.json() : [])).catch(() => [])
    const lists = new Map<string, House[]>()
    for (const [n, [mapped, kind, ...xz]] of rows.entries()) {
      const levels = floors[n] || mapped
      const drawn: [number, number][] = []
      for (let k = 0; k < xz.length; k += 2) drawn.push([x0 + i * valley.file + xz[k] / 10, z0 + j * valley.file + xz[k + 1] / 10])
      const p = clear(drawn) && setBack(world.net, drawn)
      if (!p) continue
      const key = `${Math.floor((p[0][0] - x0) / TILE)},${Math.floor((p[0][1] - z0) / TILE)}`
      ;(lists.get(key) ?? lists.set(key, []).get(key)!).push({ p, levels, kind })
    }
    // Every square of the file is now known, empty or not.
    const each = valley.file / TILE
    for (let a = 0; a < each; a++) for (let b = 0; b < each; b++) {
      const key = `${i * each + a},${j * each + b}`
      squares.set(key, lists.get(key) ?? [])
    }
  }
  return {
    /** The buildings of a square, or undefined while they are on the way. */
    get(a: number, b: number) {
      const i = Math.floor((a * TILE) / valley.file), j = Math.floor((b * TILE) / valley.file)
      if (!have.has(`${i}_${j}`)) return []
      const found = squares.get(`${a},${b}`)
      if (!found) void fetchFile(i, j)
      return found
    },
  }
}

/** Where people sell near by: in the shops' doorways and behind the stalls. Vendors.tsx fills them. */
export const selling: { spots: () => [number, number, number, number][][] } = { spots: () => [] }

export function ValleyWorld() {
  const name = useSettings((s) => s.quality)
  const root = useRef<Group>(null)
  const bounce = useRef<HemisphereLight>(null)
  const state = useRef<{ city: City | null; models: Models | null; places: Places | null; crossings: Crossings | null; cleared: number; far: Far; kit: Kit; plain: Map<string, Plain>; full: Map<string, Full>; beside: Map<string, Beside>; age: number } | null>(null)
  const crowd = useRef<{ walkers: { rider: Rider; stroll: boolean; to: number[]; path: Dressed['paths'][number] | null; along: number; way: 1 | -1; pace: number; still: number; doing: 'phone' | 'look' | 'talk'; /** Who they walk beside, or -1 */ with: number; room: number; phase: number }[] }>({ walkers: [] })
  const shared = useRef<{ roads: Map<string, Set<number>>; files: ReturnType<typeof loader>; newar: (x: number, z: number) => boolean; town: (x: number, z: number) => boolean; zebras: (chain: number) => number[] } | null>(null)
  const timer = useRef(1)
  const { world, rapier } = useRapier()

  useEffect(() => {
    const nepal = MAP as Nepal
    const valley = nepal.valley
    if (!valley) return
    const centres = OLD_TOWNS.map(([lat, lon, r]) => {
      const vd = nepal.valleyOrigin!
      return [valley.x + (lon - vd.lon) * 111320 * Math.cos((vd.lat * Math.PI) / 180), valley.z - (lat - vd.lat) * 110540, r]
    })
    const town = townBy(nepal.net)
    shared.current = { zebras: makeZebras(nepal.net, landOf(valley.x, valley.z)), roads: roadsBySquare(nepal, valley), files: loader(nepal, valley), newar: (x, z) => centres.some(([cx, cz, r]) => Math.hypot(x - cx, z - cz) < r),
      // Streets close by on most sides: the banks of a river are walled there.
      town }
  }, [])

  useEffect(() => {
    const quality = QUALITY[name]
    const holder = root.current!
    const kit = makeKit(quality.normalMaps), valley = (MAP as Nepal).valley
    const collide = (vertices: Float32Array, indices: Uint32Array) => {
      const made = world.createCollider(rapier.ColliderDesc.trimesh(vertices, indices))
      return () => world.removeCollider(made, false)
    }
    const far = makeFar(quality.normalMaps), models = valley && makeModels(kit, valley, collide, quality.normalMaps, far.road)
    const crossings = valley ? makeCrossings(kit, MAP.net, valley, (MAP as Nepal).works!, collide) : null
    const places = valley ? makePlaces(kit, valley, quality.normalMaps, collide, MAP.net) : null
    const city = valley && shared.current ? makeCity(valley, MAP.net, shared.current.newar, name, (x, z) => OPEN_GROUNDS.some((ring) => inside(x - valley.x, z - valley.z, ring)) || !!models && (models.covered(x, z) || models.paved(x, z) || models.busy(x, z)) || !!places?.cleared(x, z, 1) || ['pitch', 'parking', 'pond', 'field'].includes(landOf(valley.x, valley.z).at(x, z) ?? '')) : null
    const s = { city, models: models ?? null, places, crossings, cleared: 0, far, kit, plain: new Map<string, Plain>(), full: new Map<string, Full>(), beside: new Map<string, Beside>(), age: 0 }
    state.current = s
    if (valley) valleyFloor.laid = (x, z, reach) => {
      if (!inValley(valley, x, z)) return true
      if (crossings && !crossings.solid(x, z)) return false
      if (places && !places.solid(x, z)) return false
      if (reach > 5 && models && !models.laid(x, z, 250)) return false
      const x0 = valley.x - valley.halfX, z0 = valley.z - valley.halfZ, at = (v: number) => Math.floor(v / TILE)
      for (let a = at(x - x0 - reach); a <= at(x - x0 + reach); a++) for (let b = at(z - z0 - reach); b <= at(z - z0 + reach); b++) {
        if (a >= 0 && b >= 0 && a * TILE < valley.halfX * 2 && b * TILE < valley.halfZ * 2 && !s.full.has(`${a},${b}`)) return false
      }
      return true
    }
    if (models) holder.add(models.root)
    if (crossings) holder.add(crossings.root)
    if (places) holder.add(places.root)
    if (city) holder.add(city.root)
    const warmth = valley ? specks(kit, s.far) : null
    if (warmth) holder.add(warmth)
    warming.current = { specks: warmth, time: 0 }
    const walkers = Array.from({ length: (MAP as Nepal).valley ? RANGE[name].people + STROLLERS[name] : 0 }, (_, i) => {
      const rider = buildRider(townsfolk(i >= RANGE[name].people ? i + 4 : i * 2 + 1))
      rider.setHelmet(false)
      passerBy(rider)
      rider.group.visible = false
      holder.add(rider.group)
      return { rider, stroll: i >= RANGE[name].people, to: [0, 0], path: null, along: 0, way: (i % 3 ? 1 : -1) as 1 | -1, pace: 1.1, still: 0, doing: 'look' as const, with: i < RANGE[name].people && i % 4 === 3 ? i - 1 : -1, room: 0, phase: i * 1.7 }
    })
    crowd.current = { walkers }
    selling.spots = () => [...s.full.values()].filter((f) => !f.coming).map((f) => f.sellers).concat([...s.beside.values()].map((b) => b.made.built.sellers))
    return () => {
      selling.spots = () => []
      valleyFloor.laid = () => true
      job.current = null
      for (const t of s.plain.values()) drop(t.group)
      for (const t of s.full.values()) t.dispose()
      dressing.current = null
      for (const b of s.beside.values()) clearBeside(b)
      s.models?.dispose()
      s.crossings?.dispose()
      s.places?.dispose()
      s.far.dispose()
      s.city?.dispose()
      s.kit.dispose()
      holder.clear()
      state.current = null
    }
  }, [name])

  function drop(group: Group) {
    group.traverse((o) => { if (o instanceof InstancedMesh) o.dispose(); else if (o instanceof Mesh && o.userData.shared !== true) o.geometry.dispose() })
    group.removeFromParent()
  }

  function clearBeside(b: Beside) {
    b.solid?.forEach((c) => world.removeCollider(c as Parameters<typeof world.removeCollider>[0], false))
    b.group.traverse((o) => { if (o instanceof InstancedMesh) o.dispose(); else if (o instanceof Mesh) o.geometry.dispose() })
    b.group.removeFromParent()
  }
  /** Footpaths, trees, walls and yards of one square; needs the houses of those round it too. */
  function* buildBeside(square: Square, houses: House[], valley: Valley, kit: Kit, models: Models | null, reach: number): Generator<void, Beside> {
    const nepal = MAP as Nepal
    const made = yield* dressSteps({
      net: nepal.net, land: landOf(valley.x, valley.z), works: nepal.works!, houses, ground: valley.ground, town: shared.current!.town, stops: nepal.stops, x: valley.x, z: valley.z,
      zebras: shared.current!.zebras, rough: roughOf(nepal.net, valley.x, valley.z),
      stairs: (x, z) => bridged(x - valley.x, z - valley.z, 0.5, true),
      campus: (x, z) => !!models?.campus(x, z),
      own: (x, z) => !!state.current?.places?.own(x, z, 0.6) || !!models && (models.tiled(x, z) || models.covered(x, z) || models.paved(x, z) || models.busy(x, z)),
    }, square.chains, square.area)
    const { group, thins } = yield* drawDress(made, kit, materials(QUALITY[name].normalMaps), valley.ground, reach)
    return { group, thins, made, settled: false, solid: null }
  }

  /** The full street of one square, a little at a time. */
  function* buildFull(square: Square, valley: Valley, kit: Kit, models: Models | null): Generator<void, Full> {
    const built = yield* blockSteps(MAP.net, square.houses, square.chains, square.area, valley.ground, shared.current!.newar, {
      covered: (x, z) => models?.covered(x, z) ?? false,
      newRoad: (x, z) => models?.newRoad(x, z) ?? false,
      paved: (x, z) => models?.paved(x, z) ?? false,
      grounds: (x, z) => !!models?.grounds(x, z) || !!state.current?.places?.own(x, z, 0.6),
      fronts: (x, z) => models?.fronts(x, z) ?? false,
      campus: (x, z) => models?.campus(x, z) ?? false,
    }, { net: MAP.net, houses: square.houses, x: valley.x, z: valley.z })
    const group = new Group()
    const matrix = new Matrix4(), turn = new Quaternion(), euler = new Euler(0, 0, 0, 'YXZ'), at = new Vector3(), size = new Vector3(), color = new Color()
    for (const [surface, data] of Object.entries(built.tile.surfaces)) {
      const g = pack(data.pos, data.uv, data.col, 4)
      yield
      const mesh = new Mesh(g, kit.houses[surface as Surface])
      mesh.receiveShadow = surface !== 'shade'
      mesh.castShadow = surface !== 'shade' && surface !== 'paving' && surface !== 'dark'
      group.add(mesh)
    }
    const small: Object3D[] = [], thins: Thin[] = []
    for (const [part, list] of Object.entries(built.tile.parts)) {
      const [geometry, material] = kit.parts[part as Part]
      const mesh = new InstancedMesh(geometry, material, list.length)
      list.forEach((p, i) => {
        turn.setFromEuler(euler.set(p.tilt, p.turn, 0))
        mesh.setMatrixAt(i, matrix.compose(at.set(p.x, p.y, p.z), turn, size.set(p.sx, p.sy, p.sz)))
        mesh.setColorAt(i, color.set(p.color))
      })
      mesh.castShadow = !!PARTS[part as Part].shadow
      mesh.receiveShadow = true
      mesh.computeBoundingSphere()
      if (PARTS[part as Part].tier === 'near') small.push(mesh)
      group.add(mesh)
      const lite = kit.lite[part as Part]
      if (lite) {
        const far = new InstancedMesh(lite, material, list.length)
        far.setColorAt(0, color)
        far.castShadow = mesh.castShadow
        far.receiveShadow = true
        far.boundingSphere = mesh.boundingSphere
        group.add(far)
        thins.push(thin(mesh, Infinity, far, 26))
      } else if (SMALL.includes(part as Part)) thins.push(thin(mesh, SMALL_TO))
      yield
    }
    if (built.wires.length) {
      const lines = new BufferGeometry()
      lines.setAttribute('position', new Float32BufferAttribute(built.wires, 3))
      group.add(new LineSegments(lines, new LineBasicMaterial({ color: '#151515' })))
    }
    // A scooter or two left against the shop fronts.
    built.shops.filter((_, i) => i % 9 === 4).slice(0, 4).forEach((spot, i) => {
      const bike = parkedVehicle('motorbike', i + square.i)
      bike.position.set(spot.x + Math.sin(spot.turn) * 0.12, valley.ground(spot.x, spot.z), spot.z + Math.cos(spot.turn) * 0.12)
      bike.rotation.y = spot.turn + Math.PI / 2
      group.add(bike)
      small.push(bike)
    })
    // Too small to make out in a mirror.
    small.forEach((o) => distant.add(o))
    const [x0, z0, x1, z1] = square.area
    // The ground itself, four metres a step, reaching a step past the square so there are no seams.
    const STEP = 4, nx = Math.ceil((x1 - x0) / STEP) + 1, nz = Math.ceil((z1 - z0) / STEP) + 1
    const floor = new Float32Array((nx + 1) * (nz + 1) * 3), faces = new Uint32Array(nx * nz * 6)
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = x0 + i * STEP, z = z0 + j * STEP
      // As the terrain is drawn, level plots under the stops included.
      floor.set([x, (MAP as Nepal).height(x, z) + VALLEY_SUNK, z], (j * (nx + 1) + i) * 3)
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + nx + 1
      faces.set([a, b, a + 1, a + 1, b, b + 1], (j * nx + i) * 6)
    }
    const colliders = [
      world.createCollider(rapier.ColliderDesc.trimesh(floor, faces)),
      ...built.poles.map(([x, z]) => world.createCollider(rapier.ColliderDesc.cylinder(2, 0.13).setTranslation(x, valley.ground(x, z) + 2, z))),
    ]
    const wet = waterside((MAP as Nepal).works!, MAP.net, valley.ground, square.area, shared.current!.town).solid
    if (wet.length) colliders.push(world.createCollider(rapier.ColliderDesc.trimesh(new Float32Array(wet), Uint32Array.from({ length: wet.length / 3 }, (_, i) => i))))
    if (built.solid.length) {
      const solid = new Float32Array(built.solid)
      colliders.push(world.createCollider(rapier.ColliderDesc.trimesh(solid, Uint32Array.from({ length: solid.length / 3 }, (_, i) => i))))
    }
    return {
      group: still(group), colliders, thins, sellers: built.sellers, coming: [...group.children],
      dispose() {
        small.forEach((o) => distant.delete(o))
        colliders.forEach((c) => world.removeCollider(c as Parameters<typeof world.removeCollider>[0], false))
        group.traverse((o) => { if (o instanceof LineSegments) (o.material as LineBasicMaterial).dispose() })
        group.traverse((o) => { if (o instanceof InstancedMesh) o.dispose(); else if ((o instanceof Mesh || o instanceof LineSegments) && !o.userData.shared) o.geometry.dispose() })
        group.removeFromParent()
      },
    }
  }

  /**
   * Sends a finished square to the graphics card piece by piece, drawing nothing of it yet: all at
   * once would stop the ride for a moment. True when the whole square is there and shown.
   */
  function arrive(full: Full, urgent: boolean) {
    if (!full.coming) return true
    const left = full.coming
    let bytes = 0
    if (!urgent) while (left.length && bytes < 900_000) {
      const o = left.pop()!
      if (o instanceof InstancedMesh) { o.userData.count = o.count; o.count = 0; bytes += o.instanceMatrix.array.byteLength }
      else if (o instanceof Mesh) { o.geometry.setDrawRange(0, 0); for (const a of Object.values((o.geometry as BufferGeometry).attributes)) bytes += (a as { array: ArrayBufferView }).array.byteLength }
      else continue
      o.frustumCulled = false
      o.visible = true
      if (!left.length) return false
    }
    if (left.length && !urgent) return false
    for (const o of full.group.children) {
      o.visible = true
      o.frustumCulled = true
      if (o instanceof InstancedMesh) o.count = o.userData.count ?? o.count
      else if (o instanceof Mesh) o.geometry.setDrawRange(0, Infinity)
    }
    full.coming = null
    for (const t of full.thins) t.update(focus.x, focus.z)
    return true
  }

  const was = useRef({ x: 0, z: 0 })
  const beat = useRef(0)
  const warming = useRef<{ specks: Group | null; time: number }>({ specks: null, time: 0 })
  /** The square being built */
  const job = useRef<{ key: string; steps: Generator<void, Full> } | null>(null)
  const dressing = useRef<{ key: string; steps: Generator<void, Beside> } | null>(null)

  useFrame((_, dt) => {
    const nepal = MAP as Nepal
    const valley = nepal.valley, s = state.current, sh = shared.current, holder = root.current
    if (!valley || !s || !sh || !holder) return
    const range = RANGE[name]

    // ---- people on the streets near the rider ----
    const fast = Math.hypot(focus.x - was.current.x, focus.z - was.current.z) / Math.max(dt, 0.001) > 1.2
    was.current = { x: focus.x, z: focus.z }
    /** Out of the way of a rider on the move: round them at arm's length, never through. */
    const aside = (g: Group) => {
      const dx = g.position.x - focus.x, dz = g.position.z - focus.z, d = Math.hypot(dx, dz)
      if (!fast || d > 1.6) return
      const x = focus.x + (dx / (d || 1)) * 1.6, z = focus.z + (dz / (d || 1)) * 1.6
      g.position.set(x, valley.ground(x, z), z)
    }
    const frame = ++beat.current
    const heat = warming.current
    if (heat.specks && useUi.getState().screen === 'ride' && useUi.getState().worldReady && (heat.time += dt) > 3) {
      heat.specks.traverse((o) => { if (o instanceof InstancedMesh) o.dispose() })
      heat.specks.removeFromParent()
      heat.specks = null
    }
    for (const [n, w] of crowd.current.walkers.entries()) {
      const g = w.rider.group
      if (g.visible && Math.hypot(g.position.x - focus.x, g.position.z - focus.z) > 70) g.visible = false
      if (w.stroll) {
        // Wandering from spot to spot over the flagstones.
        // Nor into the rider, nor through the sellers' things.
        const open = (x: number, z: number) => !!s.models?.paved(x, z) && !s.models.covered(x, z) && !s.models.busy(x, z) && !gangaBusy(x, z) && Math.hypot(x - focus.x, z - focus.z) > 2.2
        const spot = (x: number, z: number, reach: number) => {
          const a = Math.random() * Math.PI * 2, d = 6 + Math.random() * reach
          const p = [x + Math.cos(a) * d, z + Math.sin(a) * d]
          return open(p[0], p[1]) ? p : null
        }
        if (!g.visible) {
          const from = spot(focus.x, focus.z, 40)
          if (!from) continue
          g.position.set(from[0], valley.ground(from[0], from[1]), from[1])
          w.to = [...from]
          g.visible = true
        }
        aside(g)
        const dx = w.to[0] - g.position.x, dz = w.to[1] - g.position.z, left = Math.hypot(dx, dz)
        const step = 0.9 * Math.min(dt, 0.1)
        const x = g.position.x + (dx / (left || 1)) * step, z = g.position.z + (dz / (left || 1)) * step
        // Arrived, or something in the way: somewhere else.
        if (left < 0.5 || !open(x, z)) { w.to = spot(g.position.x, g.position.z, 18) ?? w.to; continue }
        g.position.set(x, valley.ground(x, z), z)
        g.rotation.y = -Math.atan2(dx, -dz)
        w.phase += Math.min(dt, 0.1) * 0.9 * strideRate(0.9)
        if (turnToMove(Math.hypot(g.position.x - focus.x, g.position.z - focus.z), frame, n)) w.rider.pose(walkingPose(w.phase, 0.9))
        continue
      }
      const now = performance.now() / 1000
      // The second of a pair keeps step beside the first, turned a little toward them.
      const lead = w.with >= 0 ? crowd.current.walkers[w.with] : null
      if (lead) {
        const o = lead.rider.group
        if (!o.visible || !lead.path || lead.room < 1.5) { g.visible = false; continue }
        const side = 0.31 * (lead.way > 0 ? 1 : -1), c = Math.cos(o.rotation.y), k = Math.sin(o.rotation.y)
        g.position.set(o.position.x + c * side * 2, o.position.y, o.position.z - k * side * 2)
        g.rotation.y = o.rotation.y + (lead.still > now ? Math.sign(side) * 1.25 : 0)
        g.visible = true
        const pace = lead.still > now ? 0 : lead.pace
        w.phase += Math.min(dt, 0.1) * pace * strideRate(Math.max(pace, 0.5))
        if (turnToMove(Math.hypot(g.position.x - focus.x, g.position.z - focus.z), frame, n)) w.rider.pose(pace ? walkingPose(w.phase, pace) : standingPose(w.phase, 'talk', now))
        continue
      }
      if (!g.visible) {
        if (Math.random() > 0.05) continue
        // Any pavement within sight; now and then the edge of a lane that has none.
        const near = [...s.beside.values()].flatMap((b) => b.made.paths).filter((p) => p.line.some(([x, z]) => Math.hypot(x - focus.x, z - focus.z) < 58))
        const kerbed = near.filter((p) => p.up > 0), over = overhead(valley).filter((p) => p.line.some(([x, z]) => Math.hypot(x - focus.x, z - focus.z) < 58))
        // One in three takes an overhead bridge where there is one.
        const pool = over.length && Math.random() < 0.33 ? over : kerbed.length && Math.random() < 0.85 ? kerbed : near
        if (!pool.length) continue
        w.path = pool[Math.floor(Math.random() * pool.length)]
        w.along = Math.random() * (w.path.line.length - 1)
        w.way = Math.random() < 0.5 ? 1 : -1
        w.pace = 0.95 + ((n * 7) % 5) * 0.09
        w.room = w.path.up && !w.path.ys ? 2 : 0
        w.still = 0
      }
      const { line, up, ys } = w.path!, at = Math.min(line.length - 2, Math.floor(w.along)), a = line[at], b = line[at + 1]
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, resting = w.still > now
      if (!resting) w.along += (w.way * w.pace * Math.min(dt, 0.1)) / long
      if (w.along <= 0 || w.along >= line.length - 1) {
        // The end of the pavement: stop, look about, and go back the other way.
        w.along = Math.max(0.001, Math.min(line.length - 1.001, w.along))
        w.way = w.way > 0 ? -1 : 1
        w.still = now + 2 + Math.random() * 5
      } else if (!resting && Math.random() < dt * 0.025) { w.still = now + 4 + Math.random() * 9; w.doing = Math.random() < 0.55 ? 'phone' : 'look' }
      const i = Math.min(line.length - 2, Math.floor(w.along)), p = line[i], q = line[i + 1], t = w.along - i
      const px = p[0] + (q[0] - p[0]) * t, pz = p[1] + (q[1] - p[1]) * t
      g.position.set(px, ys ? ys[i] + (ys[i + 1] - ys[i]) * t : valley.ground(px, pz) + up, pz)
      // Never appear right on top of the rider.
      if (!g.visible && Math.hypot(px - focus.x, pz - focus.z) < 12) continue
      const heading = -Math.atan2((q[0] - p[0]) * w.way, -(q[1] - p[1]) * w.way)
      // Turn round as a person does, not in one frame.
      const away2 = Math.atan2(Math.sin(heading - g.rotation.y), Math.cos(heading - g.rotation.y))
      g.rotation.y = g.visible ? g.rotation.y + away2 * Math.min(1, dt * 5) : heading
      g.visible = true
      aside(g)
      if (!resting) w.phase += Math.min(dt, 0.1) * w.pace * strideRate(w.pace)
      if (turnToMove(Math.hypot(g.position.x - focus.x, g.position.z - focus.z), frame, n)) w.rider.pose(resting ? standingPose(w.phase, w.doing, now) : walkingPose(w.phase, w.pace))
    }

    s.places?.update(focus.x, focus.z, range.far, performance.now() / 1000)
    s.models?.fly(focus.x, focus.z, performance.now() / 1000, Math.min(dt, 0.1))

    const clock = gameMinutes() / 60
    const dark = Math.max(0, Math.min(1, clock < 12 ? (6.2 - clock) / 1.4 : (clock - 17.8) / 1.2))
    s.city?.update(focus.x, focus.z, dark, dt)
    s.models?.night(dark)

    // ---- the squares ----
    const x0 = valley.x - valley.halfX, z0 = valley.z - valley.halfZ
    const gx = Math.floor((focus.x - x0) / TILE), gz = Math.floor((focus.z - z0) / TILE)
    const away = (a: number, b: number) => Math.hypot(Math.max(0, x0 + a * TILE - focus.x, focus.x - x0 - (a + 1) * TILE), Math.max(0, z0 + b * TILE - focus.z, focus.z - z0 - (b + 1) * TILE))
    // The Blender models are known: the squares under them are built again without what they replace.
    if (s.models && s.models.version !== s.cleared) {
      s.cleared = s.models.version
      dressing.current = null
      for (const b of s.beside.values()) clearBeside(b)
      s.beside.clear()
      job.current = null
      const areas = s.models.areas()
      const touches = (key: string) => {
        const [a, b] = key.split(',').map(Number)
        return areas.some(([cx0, cz0, cx1, cz1]) => x0 + a * TILE < cx1 && x0 + (a + 1) * TILE > cx0 && z0 + b * TILE < cz1 && z0 + (b + 1) * TILE > cz0)
      }
      for (const [key, t] of s.full) if (touches(key)) { t.dispose(); s.full.delete(key) }
      for (const [key, t] of s.plain) if (touches(key)) { drop(t.group); s.plain.delete(key); s.city?.near(...(key.split(',').map(Number) as [number, number]), false) }
    }
    const square = (a: number, b: number): Square | null => {
      const houses = sh.files.get(a, b)?.filter((h) => { const x = h.p.reduce((t, q) => t + q[0] / h.p.length, 0), z = h.p.reduce((t, q) => t + q[1] / h.p.length, 0); return !s.models?.covered(x, z) && !s.places?.cleared(x, z) })
      return !houses ? null : { i: a, j: b, houses, chains: [...(sh.roads.get(`${a},${b}`) ?? [])], area: [x0 + a * TILE, z0 + b * TILE, x0 + (a + 1) * TILE, z0 + (b + 1) * TILE] }
    }
    // One square a frame, the nearest first: full streets before plain blocks.
    const reach = Math.ceil(range.far / TILE)
    let full: [number, number, number] | null = null, plain: [number, number, number] | null = null
    for (let a = gx - reach; a <= gx + reach; a++) for (let b = gz - reach; b <= gz + reach; b++) {
      if (a < 0 || b < 0 || a * TILE >= valley.halfX * 2 || b * TILE >= valley.halfZ * 2) continue
      const d = away(a, b), key = `${a},${b}`
      if (d < range.full && !s.full.has(key) && (!full || d < full[2])) full = [a, b, d]
      if (d < range.far && !s.plain.has(key) && (!plain || d < plain[2])) plain = [a, b, d]
    }
    if (!job.current) {
      const next = full && square(full[0], full[1])
      if (next) job.current = { key: `${next.i},${next.j}`, steps: buildFull(next, valley, s.kit, s.models) }
    }
    const work = job.current
    if (work) {
      // A few milliseconds a frame, so that riding stays smooth; all at once if the rider is already there.
      const [a, b] = work.key.split(',').map(Number), until = performance.now() + (away(a, b) < 12 ? 24 : 5)
      while (performance.now() < until) {
        const step = work.steps.next()
        if (!step.done) continue
        for (const o of step.value.coming!) o.visible = false
        holder.add(step.value.group)
        s.full.set(work.key, step.value)
        job.current = null
        break
      }
    } else if (plain) {
      const sq = square(plain[0], plain[1])
      if (sq) {
        const group = new Group()
        const blocks = farHouses(s.far, sq.houses, valley.ground, (x, z) => sh.newar(x, z) || !!s.models?.newRoad(x, z), { net: nepal.net, houses: sq.houses, x: valley.x, z: valley.z })
        // The plain blocks throw shade too, or the street's shadows would stop at the next square.
        blocks.traverse((o) => { o.castShadow = o.receiveShadow = true })
        group.add(blocks, farRoads(s.far, nepal.net, sq.chains, sq.area, valley.ground, valley, sh.zebras, roughOf(nepal.net, valley.x, valley.z)))
        const wet = waterside(nepal.works!, nepal.net, valley.ground, sq.area, (x, z) => sh.town(x, z))
        if (wet.pieces.length || wet.water.pos.length) group.add(drawWaterside(wet, s.kit))
        holder.add(still(group))
        s.plain.set(`${sq.i},${sq.j}`, { group, blocks })
        s.city?.near(sq.i, sq.j, true)
      }
    }

    // What stands beside the roads comes after the streets themselves.
    s.age += dt
    const known = !s.models || s.models.version > 0 || s.age > 10
    if (known && !dressing.current && !job.current) {
      let next: [number, number, number] | null = null
      const r = Math.ceil(range.dress / TILE)
      for (let a = gx - r; a <= gx + r; a++) for (let b = gz - r; b <= gz + r; b++) {
        if (a < 0 || b < 0 || a * TILE >= valley.halfX * 2 || b * TILE >= valley.halfZ * 2) continue
        const d = away(a, b)
        if (d < range.dress && !s.beside.has(`${a},${b}`) && (!next || d < next[2])) next = [a, b, d]
      }
      const sq = next && square(next[0], next[1])
      if (sq) {
        const round: House[] = []
        let all = true
        for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const h = sh.files.get(sq.i + a, sq.j + b); if (h) round.push(...h); else all = false }
        if (all) dressing.current = { key: `${sq.i},${sq.j}`, steps: buildBeside(sq, round, valley, s.kit, s.models, range.dress) }
      }
    }
    const side = dressing.current
    if (side) {
      const [a, b] = side.key.split(',').map(Number), until = performance.now() + (away(a, b) < 12 ? 12 : 3.5)
      while (performance.now() < until) {
        const step = side.steps.next()
        if (!step.done) continue
        holder.add(step.value.group)
        for (const t of step.value.thins) t.update(focus.x, focus.z)
        s.beside.set(side.key, step.value)
        dressing.current = null
        break
      }
    }

    for (const [key, t] of s.full) {
      if (!t.coming) continue
      const [a, b] = key.split(',').map(Number), blocks = s.plain.get(key)?.blocks
      if (arrive(t, away(a, b) < 12) && blocks) blocks.visible = false
      break
    }

    if ((timer.current += dt) < 0.3) return
    timer.current = 0
    for (const [key, t] of s.full) {
      const [a, b] = key.split(',').map(Number)
      if (away(a, b) > range.full + 60) { t.dispose(); s.full.delete(key) } else if (!t.coming) for (const part of t.thins) part.update(focus.x, focus.z)
    }
    for (const [key, t] of s.beside) {
      const [a, b] = key.split(',').map(Number), d = away(a, b)
      if (d > range.dress + 120) { clearBeside(t); s.beside.delete(key); continue }
      // Far squares hold only what never changes with distance.
      const far = d > range.dress + 20
      if (!far || !t.settled) for (const part of t.thins) part.update(focus.x, focus.z)
      t.settled = far
      if (d < 45 && !t.solid) {
        const hard = new Float32Array(t.made.solid)
        t.solid = t.made.built.poles.map(([x, z]) => world.createCollider(rapier.ColliderDesc.cylinder(1.5, 0.13).setTranslation(x, valley.ground(x, z) + 1.5, z)))
        if (hard.length) t.solid.push(world.createCollider(rapier.ColliderDesc.trimesh(hard, Uint32Array.from({ length: hard.length / 3 }, (_, i) => i))))
      } else if (d > 90 && t.solid) { t.solid.forEach((c) => world.removeCollider(c as Parameters<typeof world.removeCollider>[0], false)); t.solid = null }
    }
    for (const [key, t] of s.plain) {
      const [a, b] = key.split(',').map(Number)
      if (away(a, b) > range.far + 150) { drop(t.group); s.plain.delete(key); s.city?.near(a, b, false) } else t.blocks.visible = s.full.get(key)?.coming !== null
    }
    const hour = gameMinutes() / 60
    const night = Math.max(0, Math.min(1, hour < 12 ? (6.2 - hour) / 1.4 : (hour - 17.8) / 1.2))
    s.kit.glow.lit.emissiveIntensity = night * 1.2
    s.kit.glow.signs.emissiveIntensity = night * 0.55
    s.kit.glow.rooms.emissiveIntensity = 0.42 + night * 0.5
    s.kit.glow.panes.emissiveIntensity = night * 0.8
    s.kit.glow.plates.emissiveIntensity = night * 0.75
    for (const lamp of s.kit.glow.lamps) lamp.emissiveIntensity = night * 3
    s.far.houses.emissiveIntensity = night * 0.8
    s.models?.update(focus.x, focus.z, name, range.far, night)
    s.crossings?.update(focus.x, focus.z, range.far)
    // Light thrown back and forth between close walls, which the sky alone does not give.
    // At night New Road is lit by its own lamps and shop fronts.
    const lamps = s.models?.newRoad(focus.x, focus.z) ? night : 0
    if (bounce.current) {
      bounce.current.intensity = inValley(valley, focus.x, focus.z) ? 1 - night * 0.85 + lamps * 1.3 : 0
      bounce.current.color.set('#dfe8f5').lerp(warm, lamps)
      bounce.current.groundColor.set('#b4a493').lerp(warm, lamps)
    }
  })

  return (
    <>
      <hemisphereLight ref={bounce} args={['#dfe8f5', '#b4a493', 0]} />
      <group ref={root} />
    </>
  )
}

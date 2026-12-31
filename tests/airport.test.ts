// The airport's halls stand open to a walker, and their walls do not. The gate lets both roads through.
import { readFileSync } from 'node:fs'
import { NodeIO, type Node } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { describe, expect, it } from 'vitest'
import { WalkSim, type Footing } from '../src/physics/walkSim'
import { buildNepal } from '../src/shared/nepal'

const valley = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8'))).valley!
const level = (x: number, z: number) => valley.ground(valley.x + x, valley.z + z) - valley.y

/** What a walker feels of a model's collision shape, and of the ground. */
async function footing(file: string): Promise<Footing> {
  await MeshoptDecoder.ready
  const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(`public/models/valley/landmarks/${file}.glb`)
  const points: number[] = [], v = [0, 0, 0]
  const walk = (node: Node) => {
    const m = node.getWorldMatrix()
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const at = prim.getAttribute('POSITION')!, ix = prim.getIndices()!
      for (let i = 0; i < ix.getCount(); i++) {
        at.getElement(ix.getScalar(i), v)
        points.push(...[0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]))
      }
    }
    node.listChildren().forEach(walk)
  }
  walk(doc.getRoot().getDefaultScene()!.listChildren().find((n) => n.getName() === 'collision')!)
  const shape = new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3))
  const solid = new Mesh(shape, new MeshBasicMaterial({ side: DoubleSide })), ray = new Raycaster()
  const cast = (x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) => {
    ray.set(new Vector3(x, y, z), new Vector3(dx, dy, dz))
    ray.far = far
    return ray.intersectObject(solid)[0]
  }
  return {
    below: (x, y, z) => Math.max(level(x, z), y + 0.5 - (cast(x, y + 0.5, z, 0, -1, 0, 9)?.distance ?? 99)),
    ahead(x, y, z, dx, dz, reach) {
      const hit = cast(x, y, z, dx, 0, dz, reach)
      if (!hit) return null
      const n = hit.face!.normal, side = n.x * dx + n.z * dz > 0 ? -1 : 1, flat = Math.hypot(n.x, n.z)
      return flat < 0.75 ? null : { distance: hit.distance, nx: (n.x * side) / flat, nz: (n.z * side) / flat }
    },
  }
}


type Frame = { at: [number, number]; turn: number }
/** As in scripts/blender/airport.py: u along the front, v out of it. */
const INTERNATIONAL: Frame = { at: [-830.1, -1114.6], turn: Math.atan2(157.6, -63.9) }
const DOMESTIC: Frame = { at: [-627.5, -1390.35], turn: Math.atan2(25.85, 19.3) }
const place = ({ at, turn }: Frame, u: number, v: number): [number, number] =>
  [at[0] + u * Math.cos(turn) - v * Math.sin(turn), at[1] + u * Math.sin(turn) + v * Math.cos(turn)]

/** Walks straight on from outside a door and says how far in (less than 0) or out one comes to stand. */
function enter(ground: Footing, frame: Frame, u: number, from: number, to: number, seconds = 8) {
  const me = new WalkSim(), a = place(frame, u, from), b = place(frame, u, to)
  me.place(a[0], ground.below(a[0], level(...a) + 0.8, a[1])!, a[1], Math.atan2(b[0] - a[0], a[1] - b[1]))
  for (let i = 0; i < seconds * 30; i++) me.step(1 / 30, { move: 1, turn: 0, run: false, jump: false }, ground)
  const { x, z } = me.position
  return -(x - frame.at[0]) * Math.sin(frame.turn) + (z - frame.at[1]) * Math.cos(frame.turn)
}

describe('Tribhuvan airport', () => {
  it('lets one walk into departures and arrivals by their doors, and nowhere else', async () => {
    const ground = await footing('airport')
    for (const door of [30, 52]) expect(enter(ground, INTERNATIONAL, door, 22, -9, 32)).toBeLessThan(-6)
    // The rail where people wait stands before the way out: one walks round its end.
    expect(enter(ground, INTERNATIONAL, 148.5, 22, -9, 28)).toBeLessThan(6)
    expect(enter(ground, INTERNATIONAL, 128.5, 8, -9)).toBeLessThan(-4)
    // and out again
    expect(enter(ground, INTERNATIONAL, 128.5, -5, 9)).toBeGreaterThan(4)
    for (const wall of [20, 41, 70, 110, 145]) expect(enter(ground, INTERNATIONAL, wall, 5, -9)).toBeGreaterThan(0)
  }, 60_000)

  it('lets one walk into the domestic terminal', async () => {
    const ground = await footing('airport-domestic')
    for (const door of [9, 22]) expect(enter(ground, DOMESTIC, door, door === 9 ? 21 : 13, -9, 32)).toBeLessThan(-4)
    expect(enter(ground, DOMESTIC, 15.5, 5, -9)).toBeGreaterThan(0)
  }, 60_000)

  it('leaves both roads through the Golden Gate open to a rider', async () => {
    const ground = await footing('airport-gate')
    const roads: [number, number][][] = [[[-1115.2, -1222.1], [-1096.7, -1232.3], [-1093.3, -1233.9], [-1076.5, -1241.2]], [[-1067.6, -1237.1], [-1090.8, -1229], [-1094.1, -1227.3]]]
    for (const road of roads) for (let i = 1; i < road.length; i++) {
      const [a, b] = [road[i - 1], road[i]], long = Math.hypot(b[0] - a[0], b[1] - a[1])
      for (const side of [-1.8, 0, 1.8]) for (const high of [0.5, 1.6]) {
        const x = a[0] - ((b[1] - a[1]) / long) * side, z = a[1] + ((b[0] - a[0]) / long) * side
        expect(ground.ahead(x, level(x, z) + high, z, (b[0] - a[0]) / long, (b[1] - a[1]) / long, long)).toBeNull()
      }
    }
  }, 60_000)
})

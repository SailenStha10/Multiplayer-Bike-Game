// Swayambhu's hill can be climbed on foot by the eastern stairway, and one can walk round the great stupa.
import { readFileSync } from 'node:fs'
import { NodeIO, type Node } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three'
import { beforeAll, describe, expect, it } from 'vitest'
import { WalkSim, type Footing } from '../src/physics/walkSim'
import { buildNepal } from '../src/shared/nepal'

type Spot = [number, number]
const valley = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8'))).valley!
const level = (x: number, z: number) => valley.ground(valley.x + x, valley.z + z) - valley.y
const STEPS: Spot[] = (JSON.parse(readFileSync('scripts/blender/data/central.json', 'utf8')) as { grounds: Record<string, Spot[]> }).grounds['24707651']
const [X, Z] = [-7354.3, -2755.9]
let ground: Footing

/** What a walker feels of the hill's collision shape. Its triangles are sorted by 8 m squares, as there are many. */
beforeAll(async () => {
  await MeshoptDecoder.ready
  const doc = await new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read('public/models/valley/landmarks/swayambhu.glb')
  const cells = new Map<string, number[]>(), v = [0, 0, 0]
  const walk = (node: Node) => {
    const m = node.getWorldMatrix()
    for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const at = prim.getAttribute('POSITION')!, ix = prim.getIndices()!
      for (let i = 0; i < ix.getCount(); i += 3) {
        const t: number[] = []
        for (let k = 0; k < 3; k++) {
          at.getElement(ix.getScalar(i + k), v)
          t.push(...[0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]))
        }
        const [x0, x1] = [Math.min(t[0], t[3], t[6]), Math.max(t[0], t[3], t[6])], [z0, z1] = [Math.min(t[2], t[5], t[8]), Math.max(t[2], t[5], t[8])]
        for (let a = Math.floor(x0 / 8); a <= Math.floor(x1 / 8); a++) for (let b = Math.floor(z0 / 8); b <= Math.floor(z1 / 8); b++) {
          const key = `${a},${b}`
          cells.set(key, [...(cells.get(key) ?? []), ...t])
        }
      }
    }
    node.listChildren().forEach(walk)
  }
  walk(doc.getRoot().getDefaultScene()!.listChildren().find((n) => n.getName() === 'collision')!)
  const material = new MeshBasicMaterial({ side: DoubleSide }), ray = new Raycaster()
  const solid = new Map([...cells].map(([key, points]) => [key, new Mesh(new BufferGeometry().setAttribute('position', new BufferAttribute(new Float32Array(points), 3)), material)]))
  const cast = (x: number, y: number, z: number, dx: number, dy: number, dz: number, far: number) => {
    ray.set(new Vector3(x, y, z), new Vector3(dx, dy, dz))
    ray.far = far
    const near = new Set([[x, z], [x + dx * far, z + dz * far]].map(([a, b]) => `${Math.floor(a / 8)},${Math.floor(b / 8)}`))
    return [...near].flatMap((key) => (solid.has(key) ? ray.intersectObject(solid.get(key)!) : [])).sort((a, b) => a.distance - b.distance)[0]
  }
  ground = {
    below: (x, y, z) => Math.max(level(x, z), y + 0.5 - (cast(x, y + 0.5, z, 0, -1, 0, 9)?.distance ?? 99)),
    ahead(x, y, z, dx, dz, reach) {
      const hit = cast(x, y, z, dx, 0, dz, reach)
      if (!hit) return null
      const n = hit.face!.normal, side = n.x * dx + n.z * dz > 0 ? -1 : 1, flat = Math.hypot(n.x, n.z)
      return flat < 0.75 ? null : { distance: hit.distance, nx: (n.x * side) / flat, nz: (n.z * side) / flat }
    },
  }
}, 60_000)

/** Goes from one spot to the next, turning to each. Returns the spots not reached in time, and where the walker ended. */
function follow(route: Spot[]) {
  const me = new WalkSim(), missed: Spot[] = [], face = (to: Spot) => Math.atan2(to[0] - me.position.x, me.position.z - to[1])
  me.place(route[0][0], ground.below(route[0][0], level(...route[0]) + 1.5, route[0][1])!, route[0][1], face(route[1]))
  for (const to of route.slice(1)) {
    let left = 30 * (4 + Math.hypot(to[0] - me.position.x, to[1] - me.position.z))
    while (Math.hypot(to[0] - me.position.x, to[1] - me.position.z) > 0.7 && left-- > 0) {
      me.heading = face(to)
      me.step(1 / 30, { move: 1, turn: 0, run: true, jump: false }, ground)
    }
    if (left <= 0) missed.push(to)
  }
  return { missed, height: me.position.y }
}

describe('Swayambhu', () => {
  it('lets one walk up the eastern stairway, from the road to the hilltop', () => {
    // On the right-hand half: a rail runs up the middle.
    const up = STEPS.map((p, i): Spot => {
      const a = STEPS[Math.max(0, i - 1)], b = STEPS[Math.min(STEPS.length - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1])
      return [p[0] - ((b[1] - a[1]) / d) * 1.1, p[1] + ((b[0] - a[0]) / d) * 1.1]
    })
    if (level(...STEPS[0]) > level(...STEPS.at(-1)!)) up.reverse()
    const { missed, height } = follow(up)
    expect(missed).toEqual([])
    expect(height).toBeGreaterThan(76)
  }, 60_000)

  it('lets one walk right round the stupa', () => {
    const round = Array.from({ length: 37 }, (_, k): Spot => [X + Math.sin((k * Math.PI) / 18) * 15.7, Z + Math.cos((k * Math.PI) / 18) * 15.7])
    const { missed, height } = follow(round)
    expect(missed).toEqual([])
    expect(Math.abs(height - 78.9)).toBeLessThan(0.6)
  }, 60_000)

  it('does not let one walk through the stupa', () => {
    expect(follow([[X, Z + 20], [X, Z]]).missed).toHaveLength(1)
  }, 60_000)
})

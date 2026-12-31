// Bhaktapur's plinths can be climbed on foot, by the stairs only.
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

/** Walks straight on for some seconds and says how high above the start one ends. */
function climb(ground: Footing, from: [number, number], to: [number, number], seconds = 14) {
  const me = new WalkSim(), y = ground.below(from[0], level(...from) + 0.4, from[1])!
  me.place(from[0], y, from[1], Math.atan2(to[0] - from[0], from[1] - to[1]))
  let top = y
  for (let i = 0; i < seconds * 30; i++) {
    me.step(1 / 30, { move: 1, turn: 0, run: true, jump: false }, ground)
    top = Math.max(top, me.position.y)
  }
  return top - y
}

describe('Bhaktapur', () => {
  it("lets one walk up Nyatapola's stairs, and not up the side of its plinth", async () => {
    const ground = await footing('taumadhi')
    expect(climb(ground, [6339, 2072.2], [6345.3, 2054.9])).toBeGreaterThan(5.6)
    expect(climb(ground, [6331, 2050], [6345.3, 2054.9])).toBeLessThan(1)
  }, 60_000)

  it('lets one walk up to Vatsala and Fasidega', async () => {
    const ground = await footing('bhaktapur')
    expect(climb(ground, [6241.6, 1988.95], [6248.8, 1988.3])).toBeGreaterThan(1.9)
    expect(climb(ground, [6299.4, 1960], [6299.4, 1944.5])).toBeGreaterThan(5.2)
  }, 60_000)
})

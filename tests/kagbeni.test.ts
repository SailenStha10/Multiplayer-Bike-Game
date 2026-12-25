import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import RAPIER from '@dimforge/rapier3d-compat'
import { MeshoptDecoder } from 'meshoptimizer'
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { bikeById } from '../src/config/bikes'
import { BikeSim } from '../src/physics/bikeSim'
import { activateRegion, findRoute, loadData, MAP, spotOnRoute, surfaceAt } from '../src/world/map'

beforeAll(async () => {
  await RAPIER.init()
  await MeshoptDecoder.ready
  vi.stubGlobal('fetch', async (url: string) => ({ json: async () => JSON.parse(readFileSync(`public${url}`, 'utf8')) }))
  await loadData()
  activateRegion('south')
})

/** The same road colliders the game builds. */
async function roadWorld() {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 })
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder })
  const doc = await io.read('public/world/kagbeni/roads.glb')
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh()
    if (!mesh || ['water', 'paint'].includes(node.getName())) continue
    const m = node.getWorldMatrix()
    for (const prim of mesh.listPrimitives()) {
      const p = prim.getAttribute('POSITION')!
      const out = new Float32Array(p.getCount() * 3)
      for (let i = 0; i < p.getCount(); i++) {
        const [x, y, z] = p.getElement(i, [0, 0, 0])
        out.set([m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14]], i * 3)
      }
      world.createCollider(RAPIER.ColliderDesc.trimesh(out, new Uint32Array(prim.getIndices()!.getArray()!)))
    }
  }
  return world
}

describe('Kagbeni stretch', () => {
  it.each([['south', 'north'], ['north', 'village']])('can be ridden from %s to %s without leaving the road', async (from, to) => {
    const world = await roadWorld()
    const route = findRoute(from, to)
    const start = spotOnRoute(route, 4)
    const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(start.x, start.y, start.z))
    world.createCollider(RAPIER.ColliderDesc.cuboid(0.22, 0.25, 0.75).setFriction(0.2), body)
    world.step()
    const sim = new BikeSim(RAPIER, world, body, bikeById('himalayan450'), surfaceAt)
    sim.reset(start.x, start.y, start.z, start.heading)

    let along = 4, lowest = 0, widest = 0, i = 0
    for (; i < 60 * 600 && along < route.length - 6; i++) {
      const p = body.translation()
      let near = 0
      route.points.forEach((q, j) => { if (Math.abs(route.at[j] - along) < 30 && Math.hypot(q[0] - p.x, q[2] - p.z) < Math.hypot(route.points[near][0] - p.x, route.points[near][2] - p.z)) near = j })
      along = Math.max(along, route.at[near])
      // Look 20 m up the road and slow down for any bend coming.
      const dirAt = (s: number) => {
        const j = Math.max(1, route.at.findIndex((v) => v >= Math.min(s, route.length)))
        return Math.atan2(route.points[j][0] - route.points[j - 1][0], -(route.points[j][2] - route.points[j - 1][2]))
      }
      const bend = Math.max(...[4, 8, 12, 16, 20].map((d) => { const a = dirAt(along + d) - dirAt(along); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) }))
      const hairpin = bend > 1.8
      const aim = route.points.findIndex((_, j) => route.at[j] > along + (hairpin ? 4 : 6))
      const target = route.points[aim < 0 ? route.points.length - 1 : aim]
      let error = Math.atan2(target[0] - p.x, -(target[2] - p.z)) - sim.state.heading
      error = Math.atan2(Math.sin(error), Math.cos(error))
      const want = hairpin ? 2.2 : bend > 0.5 || Math.abs(error) > 0.25 ? 3.5 : 9
      sim.step(1 / 60, { throttle: sim.state.speed < want ? 0.7 : 0, brake: sim.state.speed > want + 1 ? 0.6 : 0, steer: Math.max(-1, Math.min(1, error * 3)), rearBrake: false })
      world.step()
      widest = Math.max(widest, Math.hypot(route.points[near][0] - p.x, route.points[near][2] - p.z))
      lowest = Math.min(lowest, p.y - route.points[near][1])
    }
    console.log(`${from} to ${to}: ${Math.round(route.length)} m in ${Math.round(i / 60)} s, widest ${widest.toFixed(1)} m, lowest ${lowest.toFixed(2)} m`)
    expect(along).toBeGreaterThanOrEqual(route.length - 8)
    expect(lowest).toBeGreaterThan(-0.5)
    expect(widest).toBeLessThan(5.5) // road (3.6 m) plus shoulder (1.6 m)
  }, 30000)

  it('has six places to travel between', () => {
    expect(MAP.places.map((p) => p.id)).toEqual(['south', 'bend', 'jeep', 'village', 'bridge', 'north'])
    for (const a of MAP.places) for (const b of MAP.places) if (a !== b) expect(findRoute(a.id, b.id).length).toBeLessThan(5000)
  })
})

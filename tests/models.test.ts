// The models built in Blender (scripts/build-area.mjs) are whole, and do not close the road.
import { existsSync, readFileSync, statSync } from 'node:fs'
import { NodeIO, type Node } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { MeshoptDecoder } from 'meshoptimizer'
import { describe, expect, it } from 'vitest'
import { buildNepal } from '../src/shared/nepal'

const OUT = 'public/models/valley'
const manifest: { tiles: { file: string; bytes: number }[]; landmarks: { file: string; bytes: number }[] } = JSON.parse(readFileSync(`${OUT}/manifest.json`, 'utf8'))

async function read(file: string) {
  await MeshoptDecoder.ready
  return new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder }).read(`${OUT}/${file}`)
}

let land: unknown
/** Every corner under a node, in the file's own metres. */
function corners(node: Node): number[][] {
  const out: number[][] = [], m = node.getWorldMatrix(), v = [0, 0, 0]
  for (const prim of node.getMesh()?.listPrimitives() ?? []) {
    const p = prim.getAttribute('POSITION')!
    for (let i = 0; i < p.getCount(); i++) {
      p.getElement(i, v)
      out.push([0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]))
    }
  }
  return out.concat(node.listChildren().flatMap(corners))
}

describe('valley models', () => {
  it('has every file the manifest names, with three levels of detail, collision and named materials', async () => {
    expect(manifest.tiles.length).toBeGreaterThan(0)
    for (const entry of [...manifest.tiles, ...manifest.landmarks]) {
      expect(existsSync(`${OUT}/${entry.file}`)).toBe(true)
      expect(statSync(`${OUT}/${entry.file}`).size).toBe(entry.bytes)
      const root = (await read(entry.file)).getRoot()
      expect(root.getDefaultScene()!.listChildren().map((n) => n.getName()).sort()).toEqual(['collision', 'lod0', 'lod1', 'lod2'])
      // The game gives each surface its look by name, so they must not have been merged.
      expect(root.listMaterials().length).toBeGreaterThan(1)
    }
  }, 30_000)

  // Every part modelled for level ground is carried down where the land falls away (scripts/settle.mjs).
  it.each(['basantapur', 'tundikhel', 'swayambhu', 'pashupati', 'patan', 'bhaktapur', 'taumadhi', 'boudha', 'boudha-n', 'boudha-e', 'boudha-s', 'boudha-w', 'singha-durbar', 'shital-niwas', 'airport', 'airport-domestic', 'airport-gate', 'teaching', 'norvic', 'grande', 'thapathali', 'pulchowk', 'padmakanya', 'telecom', 'telecomhq', 'dharahara', 'stadium', 'cricket', 'army', 'bhadrakali', 'narayanhiti', 'dreams', 'ratnapark', 'funpark'])('%s stands on the ground', async (name) => {
    // @ts-expect-error a plain script
    const { groundLevel, settle } = await import('../scripts/settle.mjs')
    land ??= await groundLevel()
    const doc = await read(`landmarks/${name}.glb`)
    for (const n of doc.getRoot().getDefaultScene()!.listChildren()) if (n.getName() !== 'lod0') n.dispose()
    const [[, , left]] = settle(doc, land, 0.2)
    expect(left).toBeLessThan(7)
  }, 60_000)

  // Name, and each gate: x, z and the direction across it. The way through is clear for 5 m on both sides. (Narayanhiti's
  // gate stands over a mapped lane, which the road test covers.)
  it.each([
    ['stadium', [[-4983.5, -478.5, -0.43, -0.9]]],
    ['cricket', [[-7341.4, 1210.5, 0.83, -0.56]]],
    ['army', [[-4843.6, -840.4, 0.92, -0.38]]],
    ['ratnapark', [[-4908.6, -1820.6, 0.93, 0.37]]],
    ['funpark', [[-4466.0, -1307.6, 0.99, 0.15]]],
    ['dreams', [[-4957.4, -2639.6, 1, 0.16]]],
    ['bhadrakali', [[-4740.5, -1006.5, 0.91, -0.41], [-4727.0, -1029.5, -0.15, -0.99]]],
    ['teaching', [[-3413.65, -4998.7, 0.93, 0.37], [-3382.48, -4991.28, 0.39, -0.92], [-3502.8, -5012.73, -0.95, -0.32], [-3345.22, -5076.68, 0.34, -0.94], [-3516.11, -5142.89, 0.64, -0.77]]],
    ['norvic', [[-4495.74, 52.31, -0.86, -0.51], [-4532.0, 21.6, 0.76, 0.65]]],
    ['grande', [[-3857.76, -6982.06, -1.0, -0.03], [-3839.22, -6982.07, -0.99, -0.12], [-3881.26, -6985.86, -0.14, 0.99], [-3818.7, -6930.07, 0.6, -0.8]]],
  ] as [string, number[][]][])('can be entered at every gate: %s', async (name, gates) => {
    // @ts-expect-error a plain script
    const { groundLevel } = await import('../scripts/settle.mjs')
    land ??= await groundLevel()
    const solid = (await read(`landmarks/${name}.glb`)).getRoot().getDefaultScene()!.listChildren().find((n) => n.getName() === 'collision')!
    // Bhadrakali's shrine stands 3 m inside its gate, with paths round both sides.
    const deep = name === 'bhadrakali' ? 2 : 5
    const bad: string[] = []
    const walk = (n: Node): Node[] => [n, ...n.listChildren().flatMap(walk)]
    for (const node of walk(solid)) for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const p = prim.getAttribute('POSITION')!, index = prim.getIndices()!, m = node.getWorldMatrix()
      const at = (i: number) => { const v = p.getElement(index.getScalar(i), [0, 0, 0]); return [0, 1, 2].map((k) => m[k] * v[0] + m[k + 4] * v[1] + m[k + 8] * v[2] + m[k + 12]) }
      for (let i = 0; i < index.getCount(); i += 3) {
        const t = [at(i), at(i + 1), at(i + 2)], ys = t.map((q) => q[1])
        for (const [gx, gz, a, b] of gates) {
          const l = Math.hypot(a, b), u = t.map((q) => ((q[0] - gx) * a + (q[2] - gz) * b) / l), v = t.map((q) => ((q[2] - gz) * a - (q[0] - gx) * b) / l)
          if (Math.min(...u) > 1 || Math.max(...u) < -1 || Math.min(...v) > deep || Math.max(...v) < -deep) continue
          const g = (land as (x: number, z: number) => number)(gx, gz)
          // Something upright, at the height of a bike: a wall, a rail or a post, not a step or a lintel.
          if (Math.max(...ys) - Math.min(...ys) > 0.5 && Math.min(...ys) < g + 1.5 && Math.max(...ys) > g + 0.6) bad.push(`${gx}, ${gz}: ${v.map((q) => q.toFixed(1))}`)
        }
      }
    }
    expect([...new Set(bad)]).toEqual([])
  }, 60_000)

  it('leaves both lanes of New Road open through the gate', async () => {
    const root = (await read('landmarks/new-road-gate.glb')).getRoot()
    const solid = root.getDefaultScene()!.listChildren().find((n) => n.getName() === 'collision')!
    const points = corners(solid)
    // What a rider could hit: from the road to above their head.
    const low = points.filter((p) => p[1] < Math.min(...points.map((q) => q[1])) + 3)
    const gateX = (85.313094 - 85.365) * 111320 * Math.cos((27.69 * Math.PI) / 180), gateZ = -(27.703271 - 27.69) * 110540
    for (const lane of [3.9, 8.2]) {
      const across = low.map((p) => p[2] - (gateZ + lane)).filter((d) => Math.abs(d) < 0.9)
      expect(across, `lane ${lane} m south of the gate's node`).toEqual([])
    }
    // And the piers themselves are there to be hit.
    expect(low.some((p) => Math.abs(p[0] - gateX) < 5 && Math.abs(p[2] - (gateZ + 1.3)) < 1.2)).toBe(true)
  })

  it.each(['basantapur', 'dharahara', 'tundikhel', 'boudha', 'boudha-n', 'boudha-e', 'boudha-s', 'boudha-w', 'swayambhu', 'pashupati', 'patan', 'bhaktapur', 'taumadhi', 'airport', 'airport-domestic', 'airport-gate', 'airfield', 'singha-durbar', 'parliament', 'supreme-court', 'shital-niwas', 'teaching', 'norvic', 'grande', 'thapathali', 'pulchowk', 'padmakanya', 'telecom', 'telecomhq', 'stadium', 'cricket', 'army', 'bhadrakali', 'narayanhiti', 'dreams', 'ratnapark', 'funpark'])('leaves every road past %s open', async (name) => {
    const root = (await read(`landmarks/${name}.glb`)).getRoot()
    const solid = root.getDefaultScene()!.listChildren().find((n) => n.getName() === 'collision')!
    const points = corners(solid)
    const xs = points.map((p) => p[0]), zs = points.map((p) => p[2])
    const box = [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]
    // The road middles, with a bike's half width on each side.
    const valley = JSON.parse(readFileSync('public/world/nepal.json', 'utf8')).valley
    const spots: number[][] = []
    for (const road of valley.roads) {
      const line = road.slice(6).map((n: number) => [valley.nodes[n * 2] / 10, valley.nodes[n * 2 + 1] / 10])
      for (let i = 1; i < line.length; i++) {
        const [a, b] = [line[i - 1], line[i]]
        const steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])) || 1
        for (let k = 0; k <= steps; k++) {
          const x = a[0] + ((b[0] - a[0]) * k) / steps, z = a[1] + ((b[1] - a[1]) * k) / steps
          if (x > box[0] && x < box[2] && z > box[1] && z < box[3]) spots.push([x, z])
        }
      }
    }
    // Few roads pass the smallest of them.
    expect(spots.length).toBeGreaterThan(20)
    // How near each road spot comes to each triangle of the collision shapes, seen from above.
    const toEdge = (x: number, z: number, a: number[], b: number[]) => {
      const dx = b[0] - a[0], dz = b[1] - a[1]
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1)))
      return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t)
    }
    const covers = (x: number, z: number, t: number[][]) => {
      const side = (a: number[], b: number[]) => (b[0] - a[0]) * (z - a[1]) - (b[1] - a[1]) * (x - a[0])
      const d = [side(t[0], t[1]), side(t[1], t[2]), side(t[2], t[0])]
      return (d.every((v) => v > 1e-6) || d.every((v) => v < -1e-6))
    }
    const hit = new Set<string>()
    const walk = (node: Node): Node[] => [node, ...node.listChildren().flatMap(walk)]
    for (const node of walk(solid)) for (const prim of node.getMesh()?.listPrimitives() ?? []) {
      const position = prim.getAttribute('POSITION')!, index = prim.getIndices()!, m = node.getWorldMatrix()
      const at = (i: number) => {
        const v = position.getElement(index.getScalar(i), [0, 0, 0])
        return [m[0] * v[0] + m[4] * v[1] + m[8] * v[2] + m[12], m[2] * v[0] + m[6] * v[1] + m[10] * v[2] + m[14]]
      }
      for (let t = 0; t < index.getCount(); t += 3) {
        const tri = [at(t), at(t + 1), at(t + 2)]
        const [ax, az, bx, bz] = [Math.min(tri[0][0], tri[1][0], tri[2][0]) - 1, Math.min(tri[0][1], tri[1][1], tri[2][1]) - 1, Math.max(tri[0][0], tri[1][0], tri[2][0]) + 1, Math.max(tri[0][1], tri[1][1], tri[2][1]) + 1]
        for (const [x, z] of spots) {
          if (x < ax || x > bx || z < az || z > bz) continue
          if (covers(x, z, tri) || Math.min(toEdge(x, z, tri[0], tri[1]), toEdge(x, z, tri[1], tri[2]), toEdge(x, z, tri[2], tri[0])) < 0.6) hit.add(`${x.toFixed(0)},${z.toFixed(0)}`)
        }
      }
    }
    expect([...hit]).toEqual([])
  }, 90_000)

  it('builds nothing over a home, a petrol pump or a place to eat', async () => {
    const world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8')))
    const valley = world.valley!
    for (const entry of manifest.landmarks) {
      const solid = (await read(entry.file)).getRoot().getDefaultScene()!.listChildren().find((n) => n.getName() === 'collision')!
      const points = corners(solid)
      const xs = points.map((p) => p[0]), zs = points.map((p) => p[2])
      const [ax, bx, az, bz] = [Math.min(...xs) - 6, Math.max(...xs) + 6, Math.min(...zs) - 6, Math.max(...zs) + 6]
      for (const stop of world.stops) {
        const x = stop.x - valley.x, z = stop.z - valley.z
        if (x < ax || x > bx || z < az || z > bz) continue
        const near = points.filter((p) => Math.abs(p[0] - x) < 6 && Math.abs(p[2] - z) < 6)
        expect(near.length, `${entry.file} at ${stop.kind} ${x.toFixed(0)}, ${z.toFixed(0)}`).toBe(0)
      }
    }
  }, 90_000)
})

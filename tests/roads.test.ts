import { readFileSync } from 'node:fs'
import { MeshStandardMaterial, type Mesh } from 'three'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildNepal, type Nepal } from '../src/shared/nepal'
import { farRoads, joinRadius, type Far } from '../src/world/valley/far'
import { intrusion, setBack } from '../src/world/valley/setback'

let world: Nepal
beforeAll(() => { world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8'))) }, 60_000)

describe('valley junctions and turns', () => {
  it('have no gaps in the tarmac', () => {
    const net = world.net, valley = world.valley!
    const material = new MeshStandardMaterial()
    const far = { road: material, paint: material } as unknown as Far
    // Every 40th place where roads meet.
    const nodes = net.nodes.map((_, i) => i).filter((i) => joinRadius(net, i) > 0 && net.chains[net.nodes[i].links[0]].valley).filter((_, k) => k % 40 === 0)
    expect(nodes.length).toBeGreaterThan(200)
    for (const i of nodes) {
      const n = net.nodes[i], radius = joinRadius(net, i)
      const group = farRoads(far, net, n.links, [n.x - 20, n.z - 20, n.x + 20, n.z + 20], valley.ground)
      // Flat pieces share their corners, so the triangles are read through the list of corners.
      const g = (group.children[0] as Mesh).geometry, p = g.getAttribute('position'), corner = g.getIndex()!
      const covered = (x: number, z: number) => {
        for (let t = 0; t < corner.count; t += 3) {
          const side = [0, 1, 2].map((k) => {
            const a = corner.getX(t + k), b = corner.getX(t + ((k + 1) % 3))
            return (p.getX(b) - p.getX(a)) * (z - p.getZ(a)) - (p.getZ(b) - p.getZ(a)) * (x - p.getX(a))
          })
          if (side.every((s) => s <= 1e-6) || side.every((s) => s >= -1e-6)) return true
        }
        return false
      }
      for (let k = 0; k < 24; k++) {
        const a = (k / 24) * Math.PI * 2, d = radius * 0.9
        expect(covered(n.x + Math.cos(a) * d, n.z + Math.sin(a) * d), `junction ${i} at ${Math.round(n.x - valley.x)}, ${Math.round(n.z - valley.z)}`).toBe(true)
      }
    }
  })
})

describe('valley buildings', () => {
  it('stand clear of the roads', () => {
    const data = JSON.parse(readFileSync('public/world/nepal.json', 'utf8')).valley
    const v = world.valley!
    let houses = 0, dropped = 0
    // Every 25th file of buildings.
    for (const name of (data.files as string[]).filter((_, k) => k % 25 === 0)) {
      const [i, j] = name.split('_').map(Number)
      for (const [, , ...xz] of JSON.parse(readFileSync(`public/world/valley/t/${name}.json`, 'utf8')) as number[][]) {
        const drawn: [number, number][] = []
        for (let k = 0; k < xz.length; k += 2) drawn.push([v.x - v.halfX + i * data.file + xz[k] / 10, v.z - v.halfZ + j * data.file + xz[k + 1] / 10])
        houses++
        const p = setBack(world.net, drawn)
        if (!p) { dropped++; continue }
        p.forEach((a, e) => expect(intrusion(world.net, a, p[(e + 1) % p.length]), `file ${name}`).toBeNull())
      }
    }
    expect(houses).toBeGreaterThan(5000)
    expect(dropped / houses).toBeLessThan(0.02)
  }, 60000)
})

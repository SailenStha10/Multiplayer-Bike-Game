// The overhead bridges: clear of the traffic below, nothing standing on a carriageway, and stairs that a
// walker can really climb from the footpath to the deck. And the birds: whole shapes, wings open and shut.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildNepal, type Nepal } from '../src/shared/nepal'
import { BRIDGES, bridged, CLEAR, crossingOf, drawBridge, footOf, WIDE } from '../src/world/valley/footbridges'
import { makeBirds } from '../src/world/valley/birds'
import type { Made } from '../src/world/valley/places'

let world: Nepal
const made: Made[] = []
beforeAll(() => {
  world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8')))
  const v = world.valley!
  for (const b of BRIDGES) made.push(drawBridge(b, v.ground, v, (x, z, m) => world.net.covered(x, z, -1, m)))
}, 60_000)

describe('overhead bridges', () => {
  it('stands where the city has them: round Tundikhel, on the Ring Road and by the District Court', () => {
    expect(BRIDGES.length).toBeGreaterThan(30)
    for (const [x, z] of [[-4800, -1790], [-5077, -1126], [-5058, -1430], [-4348, -592], [-3948, -247], [-2959, 180]]) expect(BRIDGES.some((b) => b.decks.some((d) => d.some((p) => Math.hypot(p[0] - x, p[1] - z) < 45))), `${x} ${z}`).toBe(true)
  })
  it('leaves room under every deck, and every carriageway open', () => {
    const v = world.valley!
    for (const b of BRIDGES) {
      let crossed = false
      for (const d of b.decks) for (let i = 1; i < d.length; i++) for (let t = 0; t <= 1; t += 0.05) {
        const n = world.net.nearest(v.x + d[i - 1][0] + (d[i][0] - d[i - 1][0]) * t, v.z + d[i - 1][1] + (d[i][1] - d[i - 1][1]) * t, 1)
        if (n && n.dist < n.half) { crossed = true; expect(v.y + b.level - n.y, `${b.id}`).toBeGreaterThan(CLEAR) }
      }
      expect(crossed, `${b.id} crosses a road`).toBe(true)
      for (const p of b.piers) expect(world.net.covered(v.x + p[0], v.z + p[1], -1, 0.3), `${b.id} pier`).toBe(false)
    }
    // Whatever is solid and lower than a lorry is off the road.
    made.forEach((m, k) => { const s = m.frame.pen.built.solid; for (let i = 0; i < s.length; i += 9) {
      const x = (s[i] + s[i + 3] + s[i + 6]) / 3, z = (s[i + 2] + s[i + 5] + s[i + 8]) / 3, low = Math.min(s[i + 1], s[i + 4], s[i + 7])
      if (low < v.ground(x, z) + 4.6) expect(world.net.covered(x, z, -1, 0), `${BRIDGES[k].id} at ${(x - v.x).toFixed(0)} ${(z - v.z).toFixed(0)}`).toBe(false)
    } })
  })
  it('can be climbed: from the ground at the foot of each stair to the deck, no step too high, nothing in the way', () => {
    const v = world.valley!
    BRIDGES.forEach((b, k) => {
      expect(b.stairs.length, `${b.id}`).toBeGreaterThan(1)
      const s = made[k].frame.pen.built.solid
      /** The highest floor under a spot, no higher than `from`. */
      const floor = (x: number, z: number, from: number) => { let best = v.ground(v.x + x, v.z + z)
        for (let i = 0; i < s.length; i += 9) {
          const [ax, ay, az, bx, by, bz, cx, cy, cz] = s.slice(i, i + 9), px = v.x + x, pz = v.z + z, d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz)
          if (Math.abs(d) < 1e-6) continue
          const p = ((bz - cz) * (px - cx) + (cx - bx) * (pz - cz)) / d, q = ((cz - az) * (px - cx) + (ax - cx) * (pz - cz)) / d
          if (p < -1e-6 || q < -1e-6 || p + q > 1 + 1e-6) continue
          const y = ay * p + by * q + cy * (1 - p - q)
          if (y <= from && y > best) best = y
        }
        return best }
      for (const t of b.stairs) {
        const foot = footOf(t), off = t.fold * (WIDE + 0.2), at = (u: number, w: number) => [t.from[0] + t.dir[0] * u - t.dir[1] * w, t.from[1] + t.dir[1] * u + t.dir[0] * w]
        const way = t.fold ? [at(-0.3, off), at(t.long + 0.7, off), at(t.long + 0.7, 0), at(-0.8, 0)] : [at(t.long + 0.25, 0), at(-0.8, 0)]
        let y = v.ground(v.x + foot[0], v.z + foot[1])
        for (let i = 1; i < way.length; i++) { const l = Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]), n = Math.ceil(l / 0.12)
          for (let q = 0; q <= n; q++) { const x = way[i - 1][0] + ((way[i][0] - way[i - 1][0]) * q) / n, z = way[i - 1][1] + ((way[i][1] - way[i - 1][1]) * q) / n, next = floor(x, z, y + 0.35); expect(Math.abs(next - y), `${b.id} stair at ${x.toFixed(1)} ${z.toFixed(1)}`).toBeLessThan(0.36); y = next } }
        expect(y, `${b.id} reaches the deck`).toBeCloseTo(v.y + b.level, 1)
      }
    })
  })
  it('gives people a way over: down to the ground at both ends, never steeper than the steps', () => {
    const v = world.valley!, land = (x: number, z: number) => v.ground(v.x + x, v.z + z) - v.y
    for (const b of BRIDGES) {
      const ways = b.stairs.flatMap((a, i) => b.stairs.slice(i + 1).map((c) => crossingOf(b, a, c, land))).filter((w) => !!w)
      expect(ways.length, `${b.id}`).toBeGreaterThan(0)
      for (const { line, ys } of ways) {
        expect(Math.abs(ys[0] - land(...line[0]))).toBeLessThan(0.3); expect(Math.abs(ys.at(-1)! - land(...line.at(-1)!))).toBeLessThan(0.3)
        for (let i = 1; i < line.length; i++) { const d = Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]); expect(Math.abs(ys[i] - ys[i - 1]), `${b.id}`).toBeLessThan(d * 0.62 + 0.01) }
      }
    }
  })
  it('draws finite shapes of a sensible size, and knows its own ground', () => {
    made.forEach((m, k) => { const t = m.frame.pen.built.tile, n = Object.values(t.parts).reduce((s, p) => s + p!.length, 0)
      for (const s of Object.values(t.surfaces)) expect(s!.pos.every(Number.isFinite)).toBe(true)
      for (const p of Object.values(t.parts).flat()) expect([p!.x, p!.y, p!.z, p!.turn, p!.tilt].every(Number.isFinite), `${BRIDGES[k].id}`).toBe(true)
      expect(n, `${BRIDGES[k].id}`).toBeLessThan(6500) })
    const [x, z] = BRIDGES[0].piers[0]
    expect(bridged(x, z, 0, true)).toBe(true)
    expect(bridged(x + 300, z, 1)).toBe(false)
  })
})

describe('birds', () => {
  it('walk on the ground, go up when someone comes and settle again', () => {
    const birds = makeBirds(() => 10, [[0, 0, 5, 40], [0, 0, 5, 40]])
    expect(birds.count, 'the same flock twice is one flock').toBe(1)
    const mesh = birds.root.children[0] as unknown as { instanceMatrix: { array: Float32Array }; geometry: { getAttribute(n: string): { array: Float32Array } } }
    const heights = () => Array.from({ length: 40 }, (_, i) => mesh.instanceMatrix.array[i * 16 + 13] - 10), open = () => Array.from({ length: 40 }, (_, i) => mesh.geometry.getAttribute('state').array[i * 4])
    for (const name of ['position', 'folded', 'normal']) expect([...mesh.geometry.getAttribute(name).array].every(Number.isFinite), name).toBe(true)
    let time = 0
    const run = (x: number, seconds: number) => { for (let i = 0; i < seconds * 30; i++) { time += 1 / 30; birds.update(x, 0, time, 1 / 30) } }
    run(40, 6)
    expect(Math.max(...heights())).toBeLessThan(0.05)
    expect(Math.max(...open())).toBe(0)
    run(0, 4)
    expect(heights().filter((h) => h > 1.5).length).toBeGreaterThan(30)
    expect(Math.min(...heights())).toBeGreaterThan(-0.01)
    run(40, 45)
    expect(heights().filter((h) => h < 0.1).length, 'back on the ground').toBeGreaterThan(36)
    birds.dispose()
  })
})

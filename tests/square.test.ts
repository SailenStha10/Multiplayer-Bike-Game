// What stands about Basantapur keeps off the roads and out of the monuments, so it stops nobody.
import { readFileSync } from 'node:fs'
import { expect, test } from 'vitest'
import { openGround } from '../src/world/valley/square'

const manifest = JSON.parse(readFileSync('public/models/valley/manifest.json', 'utf8'))
const valley = JSON.parse(readFileSync('public/world/nepal.json', 'utf8')).valley
const roads: [number, number, number, number, number][] = valley.roads.flatMap((road: number[]) => {
  const line = road.slice(6).map((n) => [valley.nodes[n * 2] / 10, valley.nodes[n * 2 + 1] / 10])
  return line.slice(1).map((b, i) => [line[i][0], line[i][1], b[0], b[1], road[0] / 10] as [number, number, number, number, number])
})

test('things in the square are put on open flagstones, clear of the roads', () => {
  const find = openGround(manifest, roads)
  let found = 0
  for (let x = -5800; x <= -5660; x += 14) for (let z = -1640; z <= -1495; z += 14) {
    const spot = find(x, z, 1.2)
    if (!spot) continue
    found++
    // The tightest road decides; one check a spot, since one for each of the valley's roads took minutes.
    let spare = Infinity
    for (const [ax, az, bx, bz, half] of roads) {
      const dx = bx - ax, dz = bz - az
      const t = Math.max(0, Math.min(1, ((spot[0] - ax) * dx + (spot[1] - az) * dz) / (dx * dx + dz * dz || 1)))
      spare = Math.min(spare, Math.hypot(spot[0] - ax - dx * t, spot[1] - az - dz * t) - half)
    }
    expect(spare).toBeGreaterThan(1.6)
    expect(find.busy(spot[0], spot[1])).toBe(true)
  }
  expect(found).toBeGreaterThan(40)
// Asking for a hundred spots, many off the flags, searches far more than the game does.
}, 90_000)

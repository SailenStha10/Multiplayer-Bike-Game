// Boudhanath's terraces are walked as in reality: in by the north gate, up the stairs, not over the walls.
import { describe, expect, it } from 'vitest'
import { climb, footing } from './footing'

/** The stupa's own frame, as in scripts/blender/boudha.py: `u` to its east, `v` to its south, from the middle of the terraces. */
const TURN = (-9.4 * Math.PI) / 180, [X, Z] = [-301.65 + 3.1 * Math.cos(TURN), -3480.25 - 3.1 * Math.sin(TURN)]
const at = (u: number, v: number): [number, number] => [X + u * Math.cos(TURN) + v * Math.sin(TURN), Z - u * Math.sin(TURN) + v * Math.cos(TURN)]

describe('Boudhanath', () => {
  it('lets one in by either arch of the north gate and up to the first terrace', async () => {
    const ground = await footing('boudha')
    for (const u of [1.85, -6.05]) expect(climb(ground, at(u, -54), at(u, -30), 6)).toBeGreaterThan(3.7)
  }, 60_000)

  it('lets one on from terrace to terrace to the foot of the dome, on every side', async () => {
    const ground = await footing('boudha')
    for (const [u, v] of [[0, -35], [0, 37], [38, 0], [-38, 0]]) expect(climb(ground, [...at(u, v), 4.2], at(0, 0), 10)).toBeGreaterThan(5)
  }, 60_000)

  it('lets nobody up the walls', async () => {
    const ground = await footing('boudha')
    expect(climb(ground, at(-10, 43), at(-10, 0), 8)).toBeLessThan(1)
    expect(climb(ground, [...at(10, 37), 4.2], at(10, 0), 8)).toBeLessThan(0.5)
  }, 60_000)
})

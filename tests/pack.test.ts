import { describe, expect, it } from 'vitest'
import { pack } from '../src/world/valley/pack'

describe('street geometry sent to the graphics card', () => {
  const p = [[0, 0, 0], [2, 0, 0], [2, 3, 0], [0, 3, 0]], uv = [[0, 0], [1, 0], [1, 1], [0, 1]], c = [[1.25, 0.5, 0.25, 1], [0.1, 0.5, 0.25, 1], [1, 0.02, 0.25, 1], [1, 0.5, 0.25, 0.5]]
  const order = [0, 1, 2, 0, 2, 3]
  const list = (from: number[][], more: number[][] = []) => [...order.map((i) => from[i]), ...more].flat()

  it('draws the same shape in the same colours', () => {
    const g = pack(list(p, [p[0], p[3], p[1]]), list(uv, [uv[0], uv[3], uv[1]]), list(c, [c[0], c[3], c[1]]), 4)
    const index = [...g.getIndex()!.array], at = g.getAttribute('position'), tone = g.getAttribute('color'), facing = g.getAttribute('normal'), spot = g.getAttribute('uv')
    // Four corners for the flat piece, three for the loose triangle.
    expect(at.count).toBe(7)
    expect(index.length).toBe(9)
    const want = [...order, 0, 3, 1]
    index.forEach((v, i) => {
      for (let k = 0; k < 3; k++) expect(at.getComponent(v, k)).toBe(p[want[i]][k])
      for (let k = 0; k < 2; k++) expect(spot.getComponent(v, k)).toBe(uv[want[i]][k])
      for (let k = 0; k < 4; k++) expect(tone.getComponent(v, k)).toBeCloseTo(c[want[i]][k], 2)
      expect(facing.getZ(v)).toBeCloseTo(i < 6 ? 1 : -1, 2)
    })
    expect(g.boundingSphere!.radius).toBeCloseTo(Math.hypot(2, 3) / 2, 5)
  })
  it('takes colours without a strength', () => {
    const g = pack(list(p), list(uv), list(c.map((v) => v.slice(0, 3))), 3)
    expect(g.getAttribute('color').getComponent(0, 0)).toBeCloseTo(1.25, 2)
    expect(g.getAttribute('color').getW(3)).toBe(1)
  })
})

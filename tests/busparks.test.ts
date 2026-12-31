// The bus parks: every place people know is there, nothing solid stands on a road, vehicles do not
// touch each other, and every lane and way in can be ridden.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildNepal } from '../src/shared/nepal'
import { outside } from '../src/shared/pads'
import { clutter, drawPark, HALF, PARKS, parkOn, taken, WAITING } from '../src/world/valley/busparks'

const map = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8'))), valley = map.valley!
const ground = (x: number, z: number) => valley.ground(x, z)
const corners = (x: number, z: number, turn: number, w: number, l: number) => { const c = Math.cos(turn), s = Math.sin(turn); return [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [x + a * w * c + b * l * s, z - a * w * s + b * l * c]) }

describe('bus parks', () => {
  it('has Gongabu, Sundhara and the other parks, with buses and micro-buses in them', () => {
    expect(PARKS.map((p) => p.id)).toEqual(expect.arrayContaining(['gongabu', 'sundhara', 'lagankhel', 'bagbazar', 'bhaktapur', 'swayambhu']))
    expect(PARKS.find((p) => p.id === 'gongabu')!.bays.length).toBeGreaterThan(150)
    expect(PARKS.find((p) => p.id === 'sundhara')!.bays.filter((b) => b[3]).length).toBeGreaterThan(15)
    for (const p of PARKS) expect(p.bays.length, p.id).toBeGreaterThan(1)
  })
  it('parks nothing on a road and nothing in anything else', () => {
    for (const p of PARKS) p.bays.forEach((b, i) => {
      const [w, l] = HALF[b[3]]
      for (const [x, z] of [...corners(b[0], b[1], b[2], w, l), [b[0], b[1]]]) {
        expect(map.net.covered(valley.x + x, valley.z + z, -1, 0), `${p.id} ${b}`).toBe(false)
        p.bays.forEach((o, k) => { if (k !== i && Math.hypot(o[0] - x, o[1] - z) < 6) { const c = Math.cos(o[2]), s = Math.sin(o[2]), dx = x - o[0], dz = z - o[1]; expect(Math.abs(dx * c - dz * s) < HALF[o[3]][0] && Math.abs(dx * s + dz * c) < HALF[o[3]][1], `${p.id} ${b} in ${o}`).toBe(false) } })
      }
    })
  })
  it.each(PARKS.map((p) => p.id))('%s has nothing solid standing on its roads', (id) => {
    const p = PARKS.find((q) => q.id === id)!, solid = drawPark(p, ground, valley).frame.pen.built.solid, bad: string[] = []
    for (let i = 0; i < solid.length; i += 9) {
      const ys = [solid[i + 1], solid[i + 4], solid[i + 7]], x = (solid[i] + solid[i + 3] + solid[i + 6]) / 3, z = (solid[i + 2] + solid[i + 5] + solid[i + 8]) / 3, g = ground(x, z)
      expect(Number.isFinite(ys[0] + ys[1] + ys[2])).toBe(true)
      if (Math.max(...ys) > g + 0.35 && Math.min(...ys) < g + 3.2 && map.net.covered(x, z, -1, 0)) bad.push(`${(x - valley.x).toFixed(1)},${(z - valley.z).toFixed(1)}`)
    }
    expect(bad).toEqual([])
  })
  it('sets its luggage, bins and boards down clear of the lanes', () => {
    let many = 0
    for (const p of PARKS) for (const [kind, x, z] of clutter(p, (x, z) => !map.net.covered(valley.x + x, valley.z + z, -1, 0.3))) { many++; expect(map.net.covered(valley.x + x, valley.z + z, -1, 0), `${p.id} ${kind}`).toBe(false) }
    expect(many).toBeGreaterThan(300)
  })
  it('knows its own ground, and only clears the houses it stands in for', () => {
    const p = PARKS.find((q) => q.id === 'gongabu')!, [h] = p.halls, x = h.reduce((s, q) => s + q[0] / h.length, 0), z = h.reduce((s, q) => s + q[1] / h.length, 0)
    expect(outside(h as [number, number][], x, z)).toBeLessThan(0)
    expect(parkOn(x, z, 0, true)).toBe(true)
    expect(parkOn(p.bays[0][0], p.bays[0][1], 0, true)).toBe(false)
    expect(parkOn(p.bays[0][0], p.bays[0][1])).toBe(true)
    expect(taken(p, p.bays[0][0], p.bays[0][1])).toBe(true)
    expect(parkOn(-5745, -1580)).toBe(false)
    expect(WAITING.length).toBeGreaterThan(5)
  })
})

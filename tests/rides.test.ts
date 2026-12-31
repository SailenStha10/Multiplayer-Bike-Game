// The Fun Park's moving rides: they follow from the clock alone, stop at night, and stay where they belong.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { outside } from '../src/shared/pads'
import { boat, chairs, CLOSES, dodgem, OPENS, RIDES, running, swing, track } from '../src/world/valley/rides'

const places = JSON.parse(readFileSync('scripts/blender/data/places.json', 'utf8')).funpark as { id: number; p: [number, number][] }[]

describe('the Fun Park rides', () => {
  it('run by day and stand still by night', () => {
    expect(running(3 * 60)).toBe(running(5 * 60))
    expect(running(CLOSES + 5)).toBe(running(23 * 60))
    expect(running(OPENS + 90)).toBe(90)
    expect(swing(0)).toBe(0)
  })
  it('never jump from one moment to the next', () => {
    for (let t = 0; t < 700; t += 0.02) {
      expect(Math.abs(swing(t + 0.02) - swing(t)), `ship ${t}`).toBeLessThan(0.05)
      const a = chairs(t), b = chairs(t + 0.02)
      expect(Math.abs(b.turn - a.turn), `chairs ${t}`).toBeLessThan(0.03)
      expect(Math.abs(b.lean - a.lean)).toBeLessThan(0.02)
    }
    expect(Math.hypot(track(1).x - track(0).x, track(1).y - track(0).y, track(1).z - track(0).z)).toBeLessThan(1e-6)
  })
  it('keep the boats on the pond and the bumper cars on their floor, apart', () => {
    const pond = places.find((o) => o.id === 112798694)!.p
    for (let t = 0; t < 660; t += 0.5) {
      for (let i = 0; i < RIDES.boats.count; i++) { const b = boat(i, t); expect(outside(pond, b.x, b.z), `boat ${i} ${t}`).toBeLessThan(-1.2) }
      const cars = Array.from({ length: RIDES.dodgems.count }, (_, i) => dodgem(i, t))
      cars.forEach((a, i) => {
        expect(Math.abs(a.x - RIDES.dodgems.x)).toBeLessThan(6.6)
        expect(Math.abs(a.z - RIDES.dodgems.z)).toBeLessThan(6.4)
        cars.slice(i + 1).forEach((b) => expect(Math.hypot(a.x - b.x, a.z - b.z), `cars at ${t}`).toBeGreaterThan(1.15))
      })
    }
  })
})

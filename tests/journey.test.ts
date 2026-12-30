import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DESTINATIONS, START, VALLEY_PLACES } from '../src/shared/destinations'
import { applyAction, morningAfter, newJourney, stepJourney, type Journey, type RiderSpot } from '../src/shared/journey'
import { buildNepal } from '../src/shared/nepal'

const world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8')))
const at = (j: Journey): RiderSpot => ({ x: j.stops[j.next].x, z: j.stops[j.next].z })
const far: RiderSpot = { x: 1e6, z: 1e6 }

describe('journeys', () => {
  it('has a mark on a road for every plan', () => {
    for (const d of DESTINATIONS.slice(1)) {
      const j = applyAction(world, newJourney(), { type: 'plan', meet: 'd:kathmandu', dest: d.id })
      expect(j.stops[0].kind).toBe('meet')
      expect(j.stops.length, `${d.name}: ${j.stops.map((s) => s.name).join(' | ')}`).toBeGreaterThanOrEqual(5) // meet, three checkpoints, destination
      for (const s of j.stops) expect(world.net.nearest(s.x, s.z, 4)!.dist, `${d.name} ${s.name}`).toBeLessThan(45)
    }
  })

  it('moves on only when every rider has arrived, then sleeps, and rides back', () => {
    let j = applyAction(world, newJourney(), { type: 'plan', meet: 'd:kathmandu', dest: 'd:kaski' })
    j = stepJourney(j, new Map([['a', at(j)], ['b', far]]))
    expect(j.next).toBe(0)
    expect(j.arrived).toEqual(['a'])
    // The first rider may wander off again: arriving counts once.
    j = stepJourney(j, new Map([['a', far], ['b', at(j)]]))
    expect([j.stage, j.next]).toEqual(['ride', 1])
    while (j.stage === 'ride') j = stepJourney(j, new Map([['a', at(j)], ['b', at(j)]]))
    expect(j.stage).toBe('stay')
    expect(applyAction(world, j, { type: 'return' })).toBe(j) // not before morning
    j = applyAction(world, morningAfter(j), { type: 'return' })
    expect([j.stage, j.dest, j.returning]).toEqual(['ride', 'd:kathmandu', true])
    while (j.stage === 'ride') j = stepJourney(j, new Map([['a', at(j)]]))
    expect(j.stage).toBe('plan')
  })

  it('runs between any two landmarks of the valley, on its roads and inside it', () => {
    const v = world.valley!
    for (const d of VALLEY_PLACES.filter((p) => p.id !== START)) {
      const j = applyAction(world, newJourney(), { type: 'plan', meet: START, dest: d.id })
      expect([j.stage, j.stops[0].place, j.stops[j.stops.length - 1].place]).toEqual(['meet', START, d.id])
      for (const s of j.stops) {
        expect(world.net.nearest(s.x, s.z, 4)!.dist, `${d.name} ${s.name}`).toBeLessThan(45)
        expect(Math.abs(s.x - v.x) < v.halfX && Math.abs(s.z - v.z) < v.halfZ, `${d.name} ${s.name} is outside`).toBe(true)
      }
      // The road itself must not leave the valley either, or a rider would be turned back on the way.
      const a = world.sights!.find((p) => p.id === START)!, b = world.sights!.find((p) => p.id === d.id)!
      for (const [x, , z] of world.net.route(a.x, a.z, world.net.nodeAt(b.x, b.z)).points) expect(Math.min(v.halfX - Math.abs(x - v.x), v.halfZ - Math.abs(z - v.z)), d.name).toBeGreaterThan(95)
    }
  })

  it('extends the journey from the destination', () => {
    let j = applyAction(world, newJourney(), { type: 'plan', meet: 'd:kathmandu', dest: 'd:kaski' })
    while (j.stage === 'meet' || j.stage === 'ride') j = stepJourney(j, new Map([['a', at(j)]]))
    // Straight on without a night there, or after one.
    expect(applyAction(world, j, { type: 'extend', dest: 'd:mustang' })).toMatchObject({ stage: 'ride', dest: 'd:mustang' })
    j = applyAction(world, morningAfter(j), { type: 'extend', dest: 'd:mustang' })
    expect([j.stage, j.dest, j.next, j.stops[j.stops.length - 1].place]).toEqual(['ride', 'd:mustang', 0, 'd:mustang'])
  })
})

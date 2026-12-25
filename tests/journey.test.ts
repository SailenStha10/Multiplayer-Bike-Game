import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DESTINATIONS } from '../src/shared/destinations'
import { applyAction, homeOf, morningAfter, newJourney, stepJourney, type Journey, type RiderSpot } from '../src/shared/journey'
import { buildNepal } from '../src/shared/nepal'

const world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8')))
const at = (j: Journey): RiderSpot => ({ x: j.stops[j.next].x, z: j.stops[j.next].z })
const far: RiderSpot = { x: 1e6, z: 1e6 }

describe('journeys', () => {
  it('has ten houses in every home town, and a mark on a road for every plan', () => {
    for (const d of DESTINATIONS) expect(new Set(Array.from({ length: 10 }, (_, i) => homeOf(world, d.id, i)?.id)).size, d.name).toBe(10)
    for (const d of DESTINATIONS.slice(1)) {
      const j = applyAction(world, newJourney(), { type: 'plan', meet: 'd:kathmandu', dest: d.id })
      expect(j.stops[0].kind).toBe('meet')
      expect(j.stops.length, `${d.name}: ${j.stops.map((s) => s.name).join(' | ')}`).toBeGreaterThanOrEqual(5) // meet, three checkpoints, destination
      for (const s of j.stops) expect(world.net.nearest(s.x, s.z, 4)!.dist, `${d.name} ${s.name}`).toBeLessThan(45)
    }
  })

  it('moves on only when every rider has arrived, then sleeps, and goes home', () => {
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
    expect(j.stage).toBe('home')
    const door = { x: 10, z: 10 }
    j = stepJourney(j, new Map([['a', { ...door, home: door }]]))
    expect(j.stage).toBe('plan')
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

import { expect, test } from 'vitest'
import { FAR_PLANTS, PLANTS } from '../src/world/plants'

const top = (g: { computeBoundingBox(): void; boundingBox: { max: { y: number } } | null }) => { g.computeBoundingBox(); return g.boundingBox!.max.y }

test('seen from afar, leaves still have wood under them, and no stem stands out above them', () => {
  for (const kind of Object.keys(PLANTS) as (keyof typeof PLANTS)[]) {
    const near = PLANTS[kind], far = FAR_PLANTS[kind]
    expect(!!far.wood, kind).toBe(!!near.wood)
    // The tip of a cane may show by a few centimetres.
    if (far.wood) expect(top(far.wood), kind).toBeLessThan(top(far.leaves) + 0.1)
  }
  // Bamboo is all canes: every one is kept.
  expect(top(FAR_PLANTS.bamboo.wood!)).toBeCloseTo(top(PLANTS.bamboo.wood!), 1)
})

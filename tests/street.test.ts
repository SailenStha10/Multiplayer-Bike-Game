import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildNepal } from '../src/shared/nepal'
import { buildStreet, lightColour } from '../src/shared/street'

const data = JSON.parse(readFileSync(new URL('../public/world/nepal.json', import.meta.url), 'utf8'))

describe('road furniture', () => {
  it('is the same for everyone and includes every kind', () => {
    const items = buildStreet(buildNepal(data))
    expect(buildStreet(buildNepal(data))).toEqual(items)
    for (const kind of ['light', 'police', 'direction', 'works', 'warning', 'cow', 'dog'] as const) {
      expect(items.filter((i) => i.kind === kind).length, kind).toBeGreaterThan(3)
    }
  }, 30_000)

  it('has no speed breakers or potholes', () => {
    expect(buildStreet(buildNepal(data)).some((i) => /breaker|pothole/.test(i.kind))).toBe(false)
  }, 30_000)

  it('never shows green on both pairs of arms at once', () => {
    for (let t = 0; t < 48; t += 0.5) expect([lightColour(7, 0, t), lightColour(7, 1, t)].filter((c) => c !== 'red').length).toBeLessThan(2)
  })
})

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (path: string) => readFileSync(`public/world/${path}`)
const valley = JSON.parse(read('nepal.json').toString()).valley

// `npm run city` must be run again whenever the valley's buildings change.
describe('the city seen from far off', () => {
  it('has a height for every building, in step with the streets', () => {
    let buildings = 0
    for (const name of valley.files as string[]) {
      const rows: number[][] = JSON.parse(read(`valley/t/${name}.json`).toString())
      const floors: number[] = JSON.parse(read(`valley/h/${name}.json`).toString())
      expect(floors.length, name).toBe(rows.length)
      expect(floors.every((n) => n >= 0 && n <= 60), name).toBe(true)
      buildings += rows.length
    }
    const city = read('valley/city.bin')
    // All but those that a modelled place stands on (653 so far; Boudhanath's ring and the airport took the most).
    const kept = city.readUInt32LE(12)
    expect(kept).toBeLessThanOrEqual(buildings)
    expect(kept).toBeGreaterThan(buildings - 800)
    const cells = city.readUInt32LE(0) * city.readUInt32LE(4)
    expect(city.length).toBe(16 + (cells + 1) * 4 + kept * 10)
  })
})

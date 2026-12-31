// Bhaktapur's plinths can be climbed on foot, by the stairs only.
import { describe, expect, it } from 'vitest'
import { climb, footing } from './footing'

describe('Bhaktapur', () => {
  it("lets one walk up Nyatapola's stairs, and not up the side of its plinth", async () => {
    const ground = await footing('taumadhi')
    expect(climb(ground, [6339, 2072.2], [6345.3, 2054.9])).toBeGreaterThan(5.6)
    expect(climb(ground, [6331, 2050], [6345.3, 2054.9])).toBeLessThan(1)
  }, 60_000)

  it('lets one walk up to Vatsala and Fasidega', async () => {
    const ground = await footing('bhaktapur')
    expect(climb(ground, [6241.6, 1988.95], [6248.8, 1988.3])).toBeGreaterThan(1.9)
    expect(climb(ground, [6299.4, 1960], [6299.4, 1944.5])).toBeGreaterThan(5.2)
  }, 60_000)
})

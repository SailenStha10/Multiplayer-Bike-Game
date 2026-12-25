import { describe, expect, it } from 'vitest'
import { score, topScores } from '../server/boards'
import { decodeCustom, encodeCustom, STOCK } from '../src/config/custom'
import { dailyFor, levelOf, weeklyFor, xpFor } from '../src/shared/progress'
import { applySeat, release, type Seat, type Spot } from '../src/shared/seats'

function setup() {
  const players = new Map<string, Seat>(['a', 'b', 'c'].map((id) => [id, { id, connected: true, pillion: '', borrowed: '' }]))
  const spots = new Map<string, Spot>()
  const place = (id: string, walking: boolean, speed = 0) => spots.set(id, { x: 0, z: 0, speed, walking, walkX: 1, walkZ: 0, bikeX: 0, bikeZ: 0 })
  return { players, place, act: (id: string, a: Parameters<typeof applySeat>[3]) => applySeat(players, (p) => spots.get(p), id, a) }
}

describe('seats', () => {
  it('takes one passenger on a stopped bike, swaps seats and lets them off', () => {
    const { players, place, act } = setup()
    place('a', false); place('b', true); place('c', true)
    expect(act('b', { type: 'ride-with', who: 'a' }).changed).toBe(true)
    expect(act('c', { type: 'ride-with', who: 'a' }).changed).toBe(false) // the seat is taken
    expect(act('a', { type: 'swap' })).toEqual({ changed: true, drive: 'b' })
    expect([players.get('b')!.borrowed, players.get('a')!.pillion]).toEqual(['a', 'b'])
    place('b', false)
    expect(act('b', { type: 'swap' }).changed).toBe(true) // and back to the owner
    expect([players.get('a')!.borrowed, players.get('b')!.pillion]).toEqual(['', 'a'])
    expect(act('b', { type: 'hop-off' }).changed).toBe(true)
  })

  it('lends a parked bike, but not a moving or ridden one, and frees it when someone leaves', () => {
    const { players, place, act } = setup()
    place('a', false); place('b', true)
    expect(act('b', { type: 'borrow', who: 'a' }).changed).toBe(false)
    place('a', true)
    expect(act('b', { type: 'borrow', who: 'a' }).changed).toBe(true)
    release(players, 'a')
    expect(players.get('b')!.borrowed).toBe('')
  })
})

describe('records', () => {
  it('keeps only sensible scores, best first', () => {
    score('d:kaski>d:syangja', 'Asha', 80); score('d:kaski>d:syangja', 'Asha', 95); score('d:kaski>d:syangja', 'Bikash', 70)
    score('d:kaski>d:syangja', 'Cheat', 1); score('<script>', 'x', 10)
    expect(topScores()).toEqual({ 'd:kaski>d:syangja': [{ name: 'Bikash', value: 70 }, { name: 'Asha', value: 80 }] })
  })

  it('levels up with XP and sets different challenges by day', () => {
    expect([levelOf(0), levelOf(xpFor(4)), levelOf(xpFor(4) - 1)]).toEqual([1, 4, 3])
    expect(dailyFor(1).map((c) => c.id)).not.toEqual(dailyFor(2).map((c) => c.id))
    expect(new Set(weeklyFor(3).map((c) => c.id)).size).toBe(2)
  })

  it('refuses unknown bike parts', () => {
    expect(decodeCustom(encodeCustom({ ...STOCK, rim: '#d4af37', guard: true }))).toMatchObject({ rim: '#d4af37', guard: true })
    expect(decodeCustom('red|rocket|x')).toEqual(STOCK)
  })
})

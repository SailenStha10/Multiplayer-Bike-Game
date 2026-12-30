import { Server } from '@colyseus/core'
import { Client, type Room } from '@colyseus/sdk'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { RideRoom } from '../server/room'
import { CODE_ALPHABET, ROOM, type Lobby, type MissionState, type Pose } from '../src/shared/protocol'

const PORT = 2599
const server = new Server({ transport: new WebSocketTransport(), greet: false })
beforeAll(async () => {
  // These rides use the rest of Nepal and Kagbeni; the lock has its own test.
  RideRoom.valleyOnly = false
  server.define(ROOM, RideRoom).filterBy(['open'])
  await server.listen(PORT)
})
afterAll(() => server.gracefullyShutdown(false))

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))

interface Sim { room: Room; lobby?: Lobby; poses: Map<string, Pose>; mission?: MissionState; kicked: boolean; chat: string[] }
function watch(room: Room): Sim {
  const sim: Sim = { room, poses: new Map(), kicked: false, chat: [] }
  room.onMessage('lobby', (l: Lobby) => (sim.lobby = l))
  room.onMessage('poses', (p: [string, Pose][]) => (sim.poses = new Map(p)))
  room.onMessage('mission', (m: MissionState) => (sim.mission = m))
  room.onMessage('kicked', () => (sim.kicked = true))
  room.onMessage('chat', (c: { text: string }) => sim.chat.push(c.text))
  room.onMessage('start', () => {})
  room.onMessage('horn', () => {})
  room.onMessage('morning', () => {})
  return sim
}
const client = () => new Client(`ws://localhost:${PORT}`)
const create = async (limit: number, name = 'Host') => watch(await client().create(ROOM, { limit, name }))
const join = async (code: string, name: string) => watch(await client().joinById(code, { name }))

describe('rooms', () => {
  it('gives a readable code and enforces the limit and bad codes', async () => {
    const host = await create(2, 'Asha')
    const code = host.room.roomId
    expect(code).toHaveLength(6)
    expect([...code].every((c) => CODE_ALPHABET.includes(c))).toBe(true)
    const friend = await join(code, 'Asha')
    await sleep(150)
    expect(host.lobby!.players.map((p) => p.name)).toEqual(['Asha', 'Asha 2'])
    await expect(join(code, 'Late')).rejects.toThrow(/Room is full/)
    await expect(join('ZZZZZZ', 'Lost')).rejects.toThrow()
    await friend.room.leave()
    await host.room.leave()
  })

  it('runs 10 simulated riders, with host controls and a group mission', async () => {
    const host = await create(10)
    const riders = [host]
    for (let i = 1; i < 10; i++) riders.push(await join(host.room.roomId, `Rider ${i}`))
    await expect(join(host.room.roomId, 'Eleven')).rejects.toThrow(/Room is full/)

    host.room.send('limit', { limit: 2 })
    host.room.send('route', { from: 'south', to: 'village' })
    host.room.send('start')
    await sleep(200)
    expect(host.lobby!.limit).toBe(10) // cannot drop below those joined
    expect(riders[9].lobby!.started).toBe(true)

    riders.forEach((r, i) => r.room.send('pose', [i, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0]))
    await sleep(300)
    expect(riders[0].poses.size).toBe(10)

    riders[3].room.send('chat', 'Chiya khane?')
    riders[3].room.send('start') // ignored: not the host
    await sleep(150)
    expect(riders[7].chat).toContain('Chiya khane?')

    host.room.send('kick', { id: riders[9].room.sessionId })
    await sleep(200)
    expect(riders[9].kicked).toBe(true)
    expect(host.lobby!.players).toHaveLength(9)

    const { places } = (await import('../public/world/kagbeni/manifest.json')).default
    const village = places.find((p) => p.id === 'village')!
    riders.slice(0, 9).forEach((r) => r.room.send('pose', [village.x, 0, village.z, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))
    await sleep(700)
    expect(host.mission).toMatchObject({ id: 'arrive', done: true })

    // Host leaves: the role passes on.
    await host.room.leave()
    await sleep(200)
    expect(riders[1].lobby!.hostId).toBe(riders[1].room.sessionId)
    await Promise.all(riders.slice(1, 9).map((r) => r.room.leave()))
  }, 30000)

  it('greets arrivals in the valley, lets them stay the night and sends the group on from there', async () => {
    const host = await create(4, 'Asha')
    const friend = await join(host.room.roomId, 'Bikash')
    let mornings = 0
    friend.room.onMessage('morning', () => mornings++)
    const { places } = (await import('../public/world/kagbeni/manifest.json')).default
    const at = (id: string) => places.find((p) => p.id === id)!
    const ride = (sim: Sim, id: string, speed = 0) => sim.room.send('pose', [at(id).x, 0, at(id).z, 0, 0, 0, speed, 0, 0, 0, 0, 0, 0, 0, 0, 0])
    host.room.send('route', { from: 'south', to: 'village' })
    host.room.send('start')
    await sleep(150)
    ride(host, 'south'); ride(friend, 'south')
    host.room.send('sleep', true) // ignored: not there yet
    await sleep(250)
    expect(host.lobby).toMatchObject({ arrived: [], sleeping: [], journey: null })

    // On foot counts as well: the bike is left down the road.
    host.room.send('pose', [0, 0, 500, 0, 0, 0, 0, 0, 1, at('village').x + 5, 0, at('village').z, 0, 0, 0, 0])
    await sleep(250)
    expect(friend.lobby!.arrived).toEqual([host.room.sessionId])
    expect(friend.chat).toContain('Asha has reached Kagbeni village.')
    ride(friend, 'village', 8)
    await sleep(250)
    expect(host.lobby!.arrived).toHaveLength(2)

    // One goes to bed and waits, and may change their mind; once both have, it is morning.
    host.room.send('sleep', true)
    await sleep(250)
    expect(friend.lobby!.sleeping).toEqual([host.room.sessionId])
    expect(friend.chat).toContain('Asha has checked in for the night.')
    host.room.send('sleep', false)
    friend.room.send('sleep', true)
    await sleep(250)
    expect(host.lobby!.sleeping).toEqual([friend.room.sessionId])
    expect(mornings).toBe(0)
    host.room.send('sleep', true)
    await sleep(250)
    expect(mornings).toBe(1)
    expect(host.lobby!.sleeping).toEqual([])
    expect(Math.abs(host.lobby!.clock - 390)).toBeLessThan(3)

    friend.room.send('route', { from: 'village', to: 'north' }) // ignored: not the host
    await sleep(150)
    expect(host.lobby!.to).toBe('village')
    host.room.send('route', { from: 'village', to: 'north' })
    await sleep(250)
    expect(friend.lobby).toMatchObject({ from: 'village', to: 'north', arrived: [] })
    expect(friend.chat.at(-1)).toMatch(/Lo Manthang road lookout/)
    await friend.room.leave()
    await host.room.leave()
  }, 20000)

  it('at the end of a journey the group may ride straight on, but not while someone sleeps', async () => {
    const host = await create(3, 'Asha')
    const friend = await join(host.room.roomId, 'Bikash')
    host.room.send('start')
    await sleep(200)
    friend.room.send('journey', { type: 'plan', meet: 'd:kathmandu', dest: 'd:kaski' })
    await sleep(400)
    for (let i = 0; i < 12 && host.lobby!.journey!.stage !== 'stay'; i++) {
      const { stops, next } = host.lobby!.journey!, s = stops[next]
      for (const r of [host, friend]) r.room.send('pose', [s.x, s.y, s.z, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0])
      await sleep(250)
    }
    expect(host.lobby!.journey!.stage).toBe('stay')
    host.room.send('sleep', true)
    friend.room.send('journey', { type: 'extend', dest: 'd:mustang' })
    await sleep(250)
    expect(host.lobby!.journey!.stage).toBe('stay')
    host.room.send('sleep', false)
    await sleep(150)
    friend.room.send('journey', { type: 'extend', dest: 'd:mustang' })
    await sleep(400)
    expect(host.lobby!.journey).toMatchObject({ stage: 'ride', dest: 'd:mustang', arrived: [] })
    await friend.room.leave()
    await host.room.leave()
  }, 20000)

  it('uses six digits, and passes the night only when everyone has checked in', async () => {
    const host = watch(await client().create(ROOM, { name: 'Asha', limit: 3 }))
    expect(host.room.roomId).toMatch(/^\d{6}$/)
    const friend = watch(await client().joinById(host.room.roomId, { name: 'Bikash' }))
    host.room.send('clock', { minutes: 22 * 60 })
    host.room.send('sleep', true)
    await sleep(200)
    expect(friend.lobby!.sleeping).toHaveLength(1)
    expect(friend.lobby!.clock).toBeGreaterThan(21 * 60)
    friend.room.send('sleep', true)
    await sleep(200)
    expect(host.lobby!.sleeping).toHaveLength(0)
    expect(Math.round(host.lobby!.clock / 10)).toBe(39) // half past six
    await host.room.leave()
    await friend.room.leave()
  })

  it('runs a journey: any rider sets the plan, and it moves on only when all have ridden in', async () => {
    const host = watch(await client().create(ROOM, { name: 'Asha', limit: 3 }))
    const friend = watch(await client().joinById(host.room.roomId, { name: 'Bikash' }))
    host.room.send('start')
    await sleep(300)
    expect(host.lobby!.journey!.stage).toBe('plan')
    friend.room.send('journey', { type: 'plan', meet: 'd:kathmandu', dest: 'd:kaski' })
    await sleep(400)
    const meet = host.lobby!.journey!.stops[0]
    const pose = (walking: number): Pose => [meet.x, meet.y, meet.z, 0, 0, 0, 0, 0, walking, meet.x, meet.y, meet.z, 0, 0, 0, 0]
    host.room.send('pose', pose(0))
    friend.room.send('pose', pose(1)) // on foot: not there yet
    await sleep(400)
    expect([host.lobby!.journey!.next, host.lobby!.journey!.arrived.length]).toEqual([0, 1])
    friend.room.send('pose', pose(0))
    await sleep(400)
    expect([friend.lobby!.journey!.stage, friend.lobby!.journey!.next]).toEqual(['ride', 1])
    await host.room.leave()
    await friend.room.leave()
  })

  it('keeps rides inside the Kathmandu valley while the rest is locked', async () => {
    RideRoom.valleyOnly = true
    try {
      const host = await create(2)
      await sleep(150)
      expect(host.lobby).toMatchObject({ from: 'v:new-road', to: 'v:boudha' })
      host.room.send('route', { from: 'south', to: 'village' })
      host.room.send('route', { from: 'd:kathmandu', to: 'd:kaski' })
      host.room.send('start')
      await sleep(200)
      host.room.send('journey', { type: 'plan', meet: 'v:new-road', dest: 'd:kaski' })
      await sleep(300)
      expect(host.lobby).toMatchObject({ from: 'v:new-road', to: 'v:boudha', journey: { stage: 'plan' } })
      host.room.send('journey', { type: 'plan', meet: 'v:new-road', dest: 'v:patan' })
      await sleep(400)
      expect(host.lobby!.journey).toMatchObject({ stage: 'meet', dest: 'v:patan' })
      await host.room.leave()
    } finally {
      RideRoom.valleyOnly = false
    }
  })

  it('holds a dropped rider’s slot and lets them back in', async () => {
    const host = await create(2)
    const friend = await join(host.room.roomId, 'Bikash')
    friend.room.reconnection.enabled = false
    const token = friend.room.reconnectionToken
    friend.room.connection.close()
    await sleep(300)
    expect(host.lobby!.players[1]).toMatchObject({ name: 'Bikash', connected: false })
    await expect(join(host.room.roomId, 'Other')).rejects.toThrow(/Room is full/)
    const back = watch(await client().reconnect(token))
    await sleep(300)
    expect(host.lobby!.players[1].connected).toBe(true)
    await back.room.leave()
    await host.room.leave()
  })

  it('puts strangers in one public world, where nearby riders can team up', async () => {
    const open = async (name: string) => watch(await client().joinOrCreate(ROOM, { name, open: true }))
    const a = await open('Asha'), b = await open('Bikash')
    const own = await create(4, 'Private')
    const invited: { from: string }[] = []
    b.room.onMessage('invited', (m: { from: string }) => invited.push(m))
    a.room.onMessage('invited', () => {})
    for (const s of [a, b]) { s.room.onMessage('boards', () => {}); s.room.send('hello') }
    await sleep(300)
    expect(a.room.roomId).toBe(b.room.roomId)
    expect(own.room.roomId).not.toBe(a.room.roomId)
    expect([a.lobby!.open, a.lobby!.hostId, a.lobby!.started, a.lobby!.players.length]).toEqual([true, '', true, 2])
    const at = (x: number): Pose => [x, 0, 0, 0, 0, 0, 0, 0, 0, x, 0, 0, 0, 0, 0, 0]
    a.room.send('pose', at(0)); b.room.send('pose', at(500))
    await sleep(200)
    a.room.send('invite', { to: b.room.sessionId })
    await sleep(200)
    expect(invited).toHaveLength(0) // too far away
    b.room.send('pose', at(20))
    await sleep(200)
    a.room.send('invite', { to: b.room.sessionId })
    await sleep(200)
    b.room.send('accept', { from: invited[0].from })
    await sleep(200)
    b.room.send('dest', { place: 'd:kaski' })
    await sleep(200)
    const group = a.lobby!.players.map((p) => p.group)
    expect(group[0]).toBeTruthy()
    expect(group[1]).toBe(group[0])
    expect(a.lobby!.dests[group[0]]).toBe('d:kaski')
    await Promise.all([a, b, own].map((s) => s.room.leave()))
  })
})

describe('the public world', () => {
  const enter = async (name: string, tab?: string) => watch(await client().joinOrCreate(ROOM, { name, open: true, tab }))
  const vanish = (sim: Sim) => { sim.room.reconnection.enabled = false; sim.room.connection.close(4010) }

  it('opens a second world when one is full, even with everyone joining at once', async () => {
    const all = await Promise.all(Array.from({ length: 35 }, (_, i) => enter(`P${i}`)))
    const sizes = new Map<string, number>()
    for (const s of all) sizes.set(s.room.roomId, (sizes.get(s.room.roomId) ?? 0) + 1)
    expect([...sizes.values()].sort((a, b) => a - b)).toEqual([5, 30])
    await Promise.all(all.map((s) => s.room.leave()))
  }, 20000)

  it('lets new riders in while the seats of closed tabs are still held', async () => {
    const all = await Promise.all(Array.from({ length: 30 }, (_, i) => enter(`P${i}`)))
    all.forEach(vanish)
    await sleep(300)
    const late = await Promise.all(Array.from({ length: 5 }, (_, i) => enter(`Late ${i}`)))
    expect(new Set(late.map((s) => s.room.roomId)).size).toBe(1)
    await Promise.all(late.map((s) => s.room.leave()))
  }, 20000)

  it('gives a refreshed page its place back, and starts a rejoining rider', async () => {
    const asha = await enter('Asha', 'a'), first = await enter('Bikash', 'b')
    const id = asha.room.roomId
    expect(first.room.roomId).toBe(id)
    vanish(first)
    await sleep(200)
    const again = await enter('Bikash', 'b')
    await sleep(200)
    expect(asha.lobby!.players.map((p) => p.name)).toEqual(['Asha', 'Bikash'])
    const token = again.room.reconnectionToken
    vanish(again)
    await sleep(200)
    const back = watch(await client().reconnect(token))
    let started = false
    back.room.onMessage('start', () => (started = true))
    back.room.send('hello')
    await sleep(200)
    expect(started).toBe(true)
    expect(asha.lobby!.players.every((p) => p.connected)).toBe(true)
    await Promise.all([asha.room.leave(), back.room.leave()])
  }, 20000)
})

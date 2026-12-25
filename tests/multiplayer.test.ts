import { Server } from '@colyseus/core'
import { Client, type Room } from '@colyseus/sdk'
import { WebSocketTransport } from '@colyseus/ws-transport'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { RideRoom } from '../server/room'
import { CODE_ALPHABET, ROOM, type Lobby, type MissionState, type Pose } from '../src/shared/protocol'

const PORT = 2599
const server = new Server({ transport: new WebSocketTransport(), greet: false })
beforeAll(async () => {
  server.define(ROOM, RideRoom)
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

    riders.forEach((r, i) => r.room.send('pose', [i, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0, 0]))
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
    riders.slice(0, 9).forEach((r) => r.room.send('pose', [village.x, 0, village.z, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))
    await sleep(700)
    expect(host.mission).toMatchObject({ id: 'arrive', done: true })

    // Host leaves: the role passes on.
    await host.room.leave()
    await sleep(200)
    expect(riders[1].lobby!.hostId).toBe(riders[1].room.sessionId)
    await Promise.all(riders.slice(1, 9).map((r) => r.room.leave()))
  }, 30000)

  it('greets arrivals, lets them stay the night and sends the group on from there', async () => {
    const host = await create(4, 'Asha')
    const friend = await join(host.room.roomId, 'Bikash')
    const woken: string[][] = []
    friend.room.onMessage('morning', (ids: string[]) => woken.push(ids))
    host.room.onMessage('morning', () => {})
    const { places } = (await import('../public/world/kagbeni/manifest.json')).default
    const at = (id: string) => places.find((p) => p.id === id)!
    const ride = (sim: Sim, id: string, speed = 0) => sim.room.send('pose', [at(id).x, 0, at(id).z, 0, 0, 0, speed, 0, 0, 0, 0, 0, 0])
    host.room.send('route', { from: 'south', to: 'village' })
    host.room.send('start')
    await sleep(150)
    ride(host, 'south'); ride(friend, 'south')
    host.room.send('stay') // ignored: not there yet
    await sleep(250)
    expect(host.lobby).toMatchObject({ arrived: [], asleep: [] })

    // On foot counts as well: the bike is left down the road.
    host.room.send('pose', [0, 0, 500, 0, 0, 0, 0, 0, 1, at('village').x + 5, 0, at('village').z, 0])
    await sleep(250)
    expect(friend.lobby!.arrived).toEqual([host.room.sessionId])
    expect(friend.chat).toContain('Asha has reached Kagbeni village.')
    ride(friend, 'village', 8)
    await sleep(250)
    expect(host.lobby!.arrived).toHaveLength(2)

    // One goes to bed and waits; once both have, morning comes soon.
    host.room.send('stay')
    await sleep(3500)
    expect(friend.lobby!.asleep).toEqual([host.room.sessionId])
    expect(woken).toHaveLength(0)
    friend.room.send('stay')
    await sleep(3500)
    expect(woken).toHaveLength(1)
    expect(woken[0]).toHaveLength(2)
    expect(host.lobby!.asleep).toEqual([])
    expect(Math.abs(host.lobby!.clock - 390)).toBeLessThan(3)

    // A friend who stays up does not hold morning back for ever.
    friend.room.send('stay')
    await sleep(15600)
    expect(woken).toHaveLength(2)

    friend.room.send('route', { from: 'village', to: 'north' }) // ignored: not the host
    await sleep(150)
    expect(host.lobby!.to).toBe('village')
    host.room.send('route', { from: 'village', to: 'north' })
    await sleep(250)
    expect(friend.lobby).toMatchObject({ from: 'village', to: 'north', arrived: [] })
    expect(friend.chat.at(-1)).toMatch(/Lo Manthang road lookout/)
    await friend.room.leave()
    await host.room.leave()
  }, 40000)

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
})

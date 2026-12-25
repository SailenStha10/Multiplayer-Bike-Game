import { Room, ServerError, type Client } from '@colyseus/core'
import { readFileSync } from 'node:fs'
import { BIKES } from '../src/config/bikes'
import { appearanceKey, characterById } from '../src/config/characters'
import { buildNepal, type National } from '../src/shared/nepal'
import { atDestination, MISSIONS, personAway, startMission, stepMission, type MissionContext, type MissionProgress } from '../src/shared/missions'
import {
  cleanName, CODE_ALPHABET, CODE_LENGTH, DEFAULT_LIMIT, HOLD_SECONDS, MAX_LIMIT, MIN_LIMIT, MORNING, NIGHT_SECONDS, POSE_LENGTH,
  type Lobby, type MissionId, type PlayerInfo, type Pose,
} from '../src/shared/protocol'

interface Place { id: string; name: string; x: number; z: number }
const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/world/${file}`, import.meta.url), 'utf8'))
const KAGBENI: Place[] = read('kagbeni/manifest.json').places
const NEPAL = buildNepal(read('nepal.json') as National)
const isDistrict = (id: unknown) => NEPAL.places.some((p) => p.id === id)
const isLocal = (id: unknown) => KAGBENI.some((p) => p.id === id)

/** Where each mission happens, for either kind of map. */
function missionContext(places: Place[], to: string): MissionContext {
  const at = (id: string) => places.find((p) => p.id === id)
  const destination = at(to)!
  return { destination, viewpoint: at('view') ?? at('bend')!, village: at('village') ?? destination }
}

/** The towns, plus the halfway point of this trip for the viewpoint mission. */
function tripPlaces(from: string, to: string): Place[] {
  const a = NEPAL.places.find((p) => p.id === from)!, b = NEPAL.places.find((p) => p.id === to)!
  const route = NEPAL.net.route(a.x, a.z, NEPAL.net.nodeAt(b.x, b.z))
  const mid = route.points[Math.floor(route.points.length / 2)]
  return [...NEPAL.places, { id: 'view', name: 'Halfway viewpoint', info: '', x: mid[0], z: mid[2] }]
}

const usedCodes = new Set<string>()
function newCode() {
  let code = ''
  do code = Array.from({ length: CODE_LENGTH }, () => CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)]).join('')
  while (usedCodes.has(code))
  usedCodes.add(code)
  return code
}

const bikeId = (id: unknown) => (BIKES.some((b) => b.id === id) ? (id as string) : 'himalayan450')
/** Keep only a known rider, outfit and colour. */
const characterId = (value: unknown) => {
  const c = characterById(typeof value === 'string' ? value : '')
  return appearanceKey({ characterId: c.id, outfit: c.outfit!, outfitColor: c.jacket })
}

export class RideRoom extends Room {
  maxClients = 64 // the host's limit is enforced in onJoin
  private players = new Map<string, PlayerInfo>()
  private poses = new Map<string, Pose>()
  private hostId = ''
  private limit = DEFAULT_LIMIT
  private from = 'd:kathmandu'
  private to = 'd:kaski'
  private places: Place[] = tripPlaces('d:kathmandu', 'd:kaski')
  private clockSet = { minutes: 8 * 60, at: Date.now() }
  private mission: MissionProgress = startMission('arrive')
  private started = false
  private arrived = new Set<string>()
  private asleep = new Set<string>()
  private night: { clear(): void } | null = null
  private nightEnds = 0

  onCreate(options: { limit?: number }) {
    this.roomId = newCode()
    this.limit = this.clampLimit(options?.limit)

    this.onMessage('profile', (client, m: { name?: string; bike?: string; character?: string; ready?: boolean }) => {
      const p = this.players.get(client.sessionId)
      if (!p) return
      if (m.name !== undefined) p.name = cleanName(m.name)
      if (m.bike !== undefined) p.bike = bikeId(m.bike)
      if (m.character !== undefined) p.character = characterId(m.character)
      if (m.ready !== undefined) p.ready = !!m.ready
      this.sendLobby()
    })
    this.onHost('limit', (m: { limit: number }) => {
      // Never below the number already in the room.
      this.limit = Math.max(this.players.size, this.clampLimit(m.limit))
      this.sendLobby()
    })
    this.onHost('route', (m: { from: string; to: string }) => {
      // Both ends must be districts, or both places in the Kagbeni valley.
      const journey = isDistrict(m.from) && isDistrict(m.to)
      if (m.from === m.to || !(journey || (isLocal(m.from) && isLocal(m.to)))) return
      this.from = m.from
      this.to = m.to
      this.places = journey ? tripPlaces(m.from, m.to) : KAGBENI
      this.mission = startMission(this.mission.id)
      this.arrived.clear()
      this.sendLobby()
      this.sendMission()
      if (this.started) this.announce(`Next destination: ${this.placeName()}. Follow the yellow line.`)
    })
    this.onHost('mission', (m: { id: MissionId }) => {
      if (!MISSIONS.some((x) => x.id === m.id)) return
      this.mission = startMission(m.id)
      this.sendLobby()
      this.sendMission()
    })
    this.onHost('clock', (m: { minutes?: number }) => {
      if (!Number.isFinite(m.minutes)) return
      this.clockSet = { minutes: ((m.minutes! % 1440) + 1440) % 1440, at: Date.now() }
      this.sendLobby()
    })
    this.onHost('start', () => {
      this.started = true
      this.arrived.clear()
      this.mission = startMission(this.mission.id)
      this.sendLobby()
      this.broadcast('start')
      this.sendMission()
    })
    this.onHost('kick', (m: { id: string }) => {
      if (m.id === this.hostId) return
      const target = this.clients.find((c) => c.sessionId === m.id)
      this.remove(m.id)
      target?.send('kicked')
      target?.leave(4000)
    })

    this.onMessage('pose', (client, pose: Pose) => {
      if (Array.isArray(pose) && pose.length === POSE_LENGTH && pose.every((v) => Number.isFinite(v) && Math.abs(v) < 40000)) {
        this.poses.set(client.sessionId, pose)
      }
    })
    this.onMessage('chat', (client, text: unknown) => {
      const p = this.players.get(client.sessionId)
      const message = typeof text === 'string' ? text.trim().slice(0, 140) : ''
      if (p && message) this.broadcast('chat', { name: p.name, text: message })
    })
    this.onMessage('stay', (client) => {
      const p = this.players.get(client.sessionId)
      if (!p?.connected || !this.arrived.has(p.id) || this.asleep.has(p.id)) return
      this.asleep.add(p.id)
      this.announce(`${p.name} is staying the night in ${this.placeName()}.`)
      this.sendLobby()
      this.settleNight()
    })
    this.onMessage('horn', (client) => this.broadcast('horn', client.sessionId, { except: client }))

    // Positions go out 15 times a second; missions are judged at the same rate.
    this.clock.setInterval(() => this.tick(1 / 15), 1000 / 15)
  }

  onJoin(client: Client, options: { name?: string; bike?: string; character?: string }) {
    if (this.players.size >= this.limit) throw new ServerError(4001, 'Room is full')
    this.players.set(client.sessionId, { id: client.sessionId, name: this.uniqueName(cleanName(options?.name)), bike: bikeId(options?.bike), character: characterId(options?.character), ready: false, connected: true })
    if (!this.players.has(this.hostId)) this.hostId = client.sessionId
    this.sendLobby()
    this.clock.setTimeout(() => this.sendMission(), 300)
  }

  async onDrop(client: Client) {
    const p = this.players.get(client.sessionId)
    if (!p) return
    p.connected = false
    this.forget(client.sessionId)
    this.passHost(client.sessionId)
    this.sendLobby()
    // The slot is held; onLeave runs if the rider does not come back in time.
    this.allowReconnection(client, HOLD_SECONDS).catch(() => {})
  }

  onReconnect(client: Client) {
    const p = this.players.get(client.sessionId)
    if (p) p.connected = true
    this.sendLobby()
    this.sendMission()
  }

  onLeave(client: Client) {
    this.remove(client.sessionId)
  }

  onDispose() {
    usedCodes.delete(this.roomId)
  }

  private onHost<T>(type: string, handler: (message: T) => void) {
    this.onMessage(type, (client, message: T) => client.sessionId === this.hostId && handler(message ?? ({} as T)))
  }

  private clampLimit(n: unknown) {
    return Math.max(MIN_LIMIT, Math.min(MAX_LIMIT, Math.round(Number(n) || DEFAULT_LIMIT)))
  }

  private uniqueName(name: string) {
    const taken = new Set([...this.players.values()].map((p) => p.name))
    let candidate = name
    for (let i = 2; taken.has(candidate); i++) candidate = `${name.slice(0, 13)} ${i}`
    return candidate
  }

  private passHost(leaving: string) {
    if (this.hostId !== leaving) return
    const next = [...this.players.values()].find((p) => p.connected && p.id !== leaving)
    if (next) this.hostId = next.id
  }

  private remove(id: string) {
    if (!this.players.has(id)) return
    this.passHost(id)
    this.players.delete(id)
    this.forget(id)
    this.sendLobby()
  }

  private sendLobby() {
    const lobby: Lobby = {
      code: this.roomId, hostId: this.hostId, limit: this.limit, from: this.from, to: this.to,
      mission: this.mission.id, clock: (this.clockSet.minutes + (Date.now() - this.clockSet.at) / 1000) % 1440, started: this.started, players: [...this.players.values()],
      arrived: [...this.arrived], asleep: [...this.asleep],
    }
    this.broadcast('lobby', lobby)
  }

  /** Someone is no longer on the road. */
  private forget(id: string) {
    this.poses.delete(id)
    this.arrived.delete(id)
    this.asleep.delete(id)
    this.settleNight()
  }

  /** Morning comes soon after the first rider goes to bed, sooner once everyone has. */
  private settleNight() {
    if (!this.asleep.size) {
      this.night?.clear()
      this.night = null
      return
    }
    const awake = [...this.players.values()].some((p) => p.connected && !this.asleep.has(p.id))
    const wait = awake ? NIGHT_SECONDS * 1000 : 3000
    if (this.night && this.nightEnds <= Date.now() + wait) return
    this.night?.clear()
    this.nightEnds = Date.now() + wait
    this.night = this.clock.setTimeout(() => {
      this.night = null
      this.clockSet = { minutes: MORNING, at: Date.now() }
      this.broadcast('morning', [...this.asleep])
      this.asleep.clear()
      this.sendLobby()
    }, wait)
  }

  private placeName() {
    return this.places.find((p) => p.id === this.to)?.name ?? 'the destination'
  }

  /** News of the ride, shown among the chat. */
  private announce(text: string) {
    this.broadcast('chat', { name: 'Ride', text })
  }

  /** Who has reached the destination, and who has since ridden off again. */
  private checkArrivals() {
    const { destination } = this.context()
    let changed = false
    for (const [id, pose] of this.poses) {
      if (!this.arrived.has(id)) {
        if (!atDestination(pose, destination)) continue
        this.arrived.add(id)
        this.announce(`${this.players.get(id)?.name} has reached ${this.placeName()}.`)
        changed = true
      } else if (!this.asleep.has(id) && personAway(pose, destination) > 150) {
        this.arrived.delete(id)
        changed = true
      }
    }
    if (changed) this.sendLobby()
  }

  private sendMission() {
    const { id, progress, done, detail } = this.mission
    this.broadcast('mission', { id, progress, done, detail })
  }

  private context(): MissionContext {
    return missionContext(this.places, this.to)
  }

  private ticks = 0
  private tick(dt: number) {
    if (!this.poses.size) return
    this.broadcast('poses', [...this.poses])
    if (!this.started) return
    this.checkArrivals()
    const wasDone = this.mission.done
    stepMission(this.mission, this.poses, this.context(), dt)
    if (++this.ticks % 5 === 0 || this.mission.done !== wasDone) this.sendMission()
  }
}

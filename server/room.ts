import { Room, ServerError, type Client } from '@colyseus/core'
import { readFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { BIKES } from '../src/config/bikes'
import { decodeCustom, encodeCustom } from '../src/config/custom'
import { isDestination, START, VALLEY_ONLY } from '../src/shared/destinations'
import { placeOf } from '../src/shared/region'
import { appearanceKey, characterById, riderFor } from '../src/config/characters'
import { applyAction, morningAfter, newJourney, stepJourney, type Journey, type JourneyAction, type RiderSpot } from '../src/shared/journey'
import { buildNepal, type National } from '../src/shared/nepal'
import { applySeat, release, type SeatAction, type Spot } from '../src/shared/seats'
import { score, topScores } from './boards'
import { atDestination, MISSIONS, personAway, startMission, stepMission, type MissionContext, type MissionProgress } from '../src/shared/missions'
import {
  cleanName, INVITE_REACH, PUBLIC_LIMIT, CODE_ALPHABET, CODE_LENGTH, DEFAULT_LIMIT, HOLD_SECONDS, PUBLIC_HOLD_SECONDS, MAX_LIMIT, MIN_LIMIT, MORNING, POSE_LENGTH,
  type Lobby, type MissionId, type PlayerInfo, type Pose,
} from '../src/shared/protocol'

interface Place { id: string; name: string; x: number; z: number }
const read = (file: string) => JSON.parse(readFileSync(new URL(`../public/world/${file}`, import.meta.url), 'utf8'))
const KAGBENI: Place[] = read('kagbeni/manifest.json').places
const NEPAL = buildNepal(read('nepal.json') as National)
const isPlace = (id: unknown): id is string => typeof id === 'string' && !!placeOf(NEPAL, id)
const isLocal = (id: unknown) => KAGBENI.some((p) => p.id === id)
/** Where a ride goes before anyone has chosen */
const FIRST = 'v:boudha'

/** Where each mission happens, for either kind of map. */
function missionContext(places: Place[], to: string): MissionContext {
  const at = (id: string) => places.find((p) => p.id === id)
  const destination = at(to)!
  return { destination, viewpoint: at('view') ?? at('bend')!, village: at('village') ?? destination }
}

/** The towns, plus the halfway point of this trip for the viewpoint mission. */
function tripPlaces(from: string, to: string): Place[] {
  const a = placeOf(NEPAL, from)!, b = placeOf(NEPAL, to)!
  const route = NEPAL.net.route(a.x, a.z, NEPAL.net.nodeAt(b.x, b.z))
  const mid = route.points[Math.floor(route.points.length / 2)]
  return [...NEPAL.places, ...NEPAL.sights!, { id: 'view', name: 'Halfway viewpoint', info: '', x: mid[0], z: mid[2] }]
}

const LAN = Object.values(networkInterfaces()).flat().find((n) => n && n.family === 'IPv4' && !n.internal)?.address ?? ''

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
  return appearanceKey({ characterId: riderFor(c.id), outfit: c.outfit!, outfitColor: c.jacket })
}

export class RideRoom extends Room {
  /** Keep rides inside the Kathmandu valley */
  static valleyOnly = VALLEY_ONLY
  maxClients = 64 // the host's limit is enforced in onJoin
  private players = new Map<string, PlayerInfo>()
  private poses = new Map<string, Pose>()
  private hostId = ''
  private limit = DEFAULT_LIMIT
  private from = START
  private to = FIRST
  private places: Place[] = tripPlaces(START, FIRST)
  private clockSet = { minutes: 8 * 60, at: Date.now() }
  private mission: MissionProgress = startMission('arrive')
  private started = false
  private arrived = new Set<string>()
  private sleeping = new Set<string>()
  private journey: Journey | null = null
  private open = false
  /** Which browser tab each rider came from, so a refreshed page takes its old seat back */
  private tabs = new Map<string, string>()
  private held = new Map<string, { reject: Function }>()
  private dests = new Map<string, string>()
  /** Invitations waiting for an answer: who was asked, by whom */
  private invites = new Map<string, Set<string>>()

  onCreate(options: { limit?: number; open?: boolean }) {
    this.roomId = newCode()
    this.open = !!options?.open
    this.limit = this.open ? PUBLIC_LIMIT : this.clampLimit(options?.limit)
    if (this.open) {
      // The matchmaker opens another world once this many are in.
      this.maxClients = PUBLIC_LIMIT
      // Always under way, with no host and no shared journey.
      this.started = true
      this.mission = startMission('none')
    } else this.setPrivate()

    this.onMessage('profile', (client, m: { name?: string; bike?: string; character?: string; ready?: boolean; style?: string }) => {
      const p = this.players.get(client.sessionId)
      if (!p) return
      if (m.name !== undefined) p.name = cleanName(m.name)
      if (m.bike !== undefined) p.bike = bikeId(m.bike)
      if (m.character !== undefined) p.character = characterId(m.character)
      if (m.ready !== undefined) p.ready = !!m.ready
      if (m.style !== undefined) p.style = encodeCustom(decodeCustom(m.style))
      this.sendLobby()
    })
    this.onHost('limit', (m: { limit: number }) => {
      // Never below the number already in the room.
      this.limit = Math.max(this.players.size, this.clampLimit(m.limit))
      this.sendLobby()
    })
    this.onHost('route', (m: { from: string; to: string }) => {
      // Both ends must be on the open map, or both places in the Kagbeni valley.
      const journey = this.mayRide(m.from) && this.mayRide(m.to)
      if (m.from === m.to || !(journey || (!RideRoom.valleyOnly && isLocal(m.from) && isLocal(m.to)))) return
      this.from = m.from
      this.to = m.to
      this.places = journey ? tripPlaces(m.from, m.to) : KAGBENI
      this.mission = startMission(this.mission.id)
      this.arrived.clear()
      if (!this.journey) this.sleeping.clear()
      this.sendLobby()
      this.sendMission()
      if (this.started && !this.journey) this.announce(`Next destination: ${this.placeName()}. Follow the yellow line.`)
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
      this.sleeping.clear()
      this.journey = isPlace(this.from) ? newJourney() : null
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
    // Any rider may set the plan from the group chat.
    this.onMessage('journey', (_client, action: JourneyAction) => {
      if (!this.journey || !action) return
      // Nobody is ridden away from while they sleep.
      if ((this.journey.stage === 'stay' || this.journey.stage === 'decide') && this.sleeping.size) return
      if ('dest' in action && !this.mayRide(action.dest)) return
      if ('meet' in action && !this.mayRide(action.meet)) return
      const next = applyAction(NEPAL, this.journey, action)
      if (next !== this.journey) this.moveOn(next)
    })
    this.onMessage('chat', (client, text: unknown) => {
      const p = this.players.get(client.sessionId)
      const message = typeof text === 'string' ? text.trim().slice(0, 140) : ''
      if (p && message) this.broadcast('chat', { name: p.name, text: message })
    })
    // The night passes once every rider still here has checked in to a hotel.
    this.onMessage('sleep', (client, on: unknown) => {
      const p = this.players.get(client.sessionId)
      // On a ride without a journey the hotel is at the destination.
      if (!p?.connected || (this.started && !this.journey && !this.arrived.has(p.id))) return
      // Strangers in the public world do not wait for one another.
      if (this.open) {
        if (on) client.send('morning')
        return
      }
      if (on && !this.sleeping.has(p.id)) {
        this.sleeping.add(p.id)
        this.announce(`${p.name} has checked in for the night.`)
      } else if (!on) this.sleeping.delete(p.id)
      this.settleNight()
    })
    this.onMessage('horn', (client) => this.broadcast('horn', client.sessionId, { except: client }))
    this.onMessage('hello', (client) => {
      this.sendLobby()
      if (this.open) client.send('start')
    })

    // ---- riding groups ----
    this.onMessage('invite', (client, m: { to?: string }) => {
      const from = this.players.get(client.sessionId), to = this.players.get(String(m?.to))
      const a = this.spot(client.sessionId), b = to && this.spot(to.id)
      if (!from || !to || from === to || !a || !b || Math.hypot(a.x - b.x, a.z - b.z) > INVITE_REACH) return
      const asked = this.invites.get(to.id) ?? new Set<string>()
      this.invites.set(to.id, asked.add(from.id))
      this.clients.find((c) => c.sessionId === to.id)?.send('invited', { from: from.id, name: from.name })
    })
    this.onMessage('accept', (client, m: { from?: string }) => {
      const me = this.players.get(client.sessionId), from = this.players.get(String(m?.from))
      if (!me || !from || !this.invites.get(me.id)?.delete(from.id)) return
      from.group ||= from.id
      me.group = from.group
      this.tidyGroups()
      this.sendLobby()
    })
    this.onMessage('leave-group', (client) => {
      const me = this.players.get(client.sessionId)
      if (!me) return
      me.group = ''
      this.tidyGroups()
      this.sendLobby()
    })
    // Anyone in a group may set where it is heading; '' clears it.
    this.onMessage('dest', (client, m: { place?: string }) => {
      const me = this.players.get(client.sessionId)
      if (!me?.group) return
      if (this.mayRide(m?.place)) this.dests.set(me.group, m.place!)
      else this.dests.delete(me.group)
      this.sendLobby()
    })

    // ---- seats ----
    this.onMessage('seat', (client, action: SeatAction) => {
      if (!action) return
      const result = applySeat(this.players, (id) => this.spot(id), client.sessionId, action)
      if (!result.changed) return
      this.sendLobby()
      const bike = this.poses.get(client.sessionId)
      if (result.drive && bike) this.clients.find((c) => c.sessionId === result.drive)?.send('drive', { x: bike[0], y: bike[1], z: bike[2], heading: bike[3] })
    })

    // ---- voice: the browsers talk directly; this only introduces them ----
    this.onMessage('voice', (client, on: unknown) => {
      const p = this.players.get(client.sessionId)
      if (p) p.voice = !!on
      this.sendLobby()
    })
    this.onMessage('rtc', (client, m: { to?: string; data?: unknown }) => {
      const data = m?.data
      if (!data || JSON.stringify(data).length > 12_000) return
      this.clients.find((c) => c.sessionId === m.to)?.send('rtc', { from: client.sessionId, data })
    })

    // ---- leaderboards ----
    this.onMessage('score', (client, m: { board?: unknown; value?: unknown }) => {
      const p = this.players.get(client.sessionId)
      if (p) score(m?.board, p.name, m?.value)
    })
    this.onMessage('boards', (client) => client.send('boards', topScores()))

    // Positions go out 15 times a second; missions are judged at the same rate.
    this.clock.setInterval(() => this.tick(1 / 15), 1000 / 15)
  }

  onJoin(client: Client, options: { name?: string; bike?: string; character?: string; style?: string; tab?: string }) {
    const tab = typeof options?.tab === 'string' ? options.tab.slice(0, 40) : ''
    if (this.open && tab) for (const [id, from] of [...this.tabs]) if (from === tab && !this.players.get(id)?.connected) {
      this.remove(id)
      this.held.get(id)?.reject()
    }
    if (this.players.size >= this.limit) throw new ServerError(4001, 'Room is full')
    this.players.set(client.sessionId, { id: client.sessionId, name: this.uniqueName(cleanName(options?.name)), bike: bikeId(options?.bike), character: characterId(options?.character), ready: false, style: encodeCustom(decodeCustom(options?.style)), connected: true, group: '', pillion: '', borrowed: '', voice: false })
    if (tab) this.tabs.set(client.sessionId, tab)
    if (!this.open && !this.players.has(this.hostId)) this.hostId = client.sessionId
    this.sendLobby()
    this.clock.setTimeout(() => this.sendMission(), 300)
  }

  async onDrop(client: Client) {
    const p = this.players.get(client.sessionId)
    if (!p) return
    p.connected = false
    p.voice = false
    p.pillion = p.borrowed = ''
    this.forget(client.sessionId)
    this.passHost(client.sessionId)
    this.settleNight()
    // The slot is held; onLeave runs if the rider does not come back in time.
    const seat = this.allowReconnection(client, this.open ? PUBLIC_HOLD_SECONDS : HOLD_SECONDS)
    this.held.set(client.sessionId, seat)
    seat.catch(() => {}).finally(() => this.held.delete(client.sessionId))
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

  /** A place on the open map that is not locked */
  private mayRide(id: unknown): id is string {
    return isPlace(id) && (!RideRoom.valleyOnly || isDestination(id))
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
    this.tabs.delete(id)
    if (!this.players.has(id)) return
    this.passHost(id)
    this.players.delete(id)
    this.forget(id)
    this.invites.delete(id)
    this.tidyGroups()
    this.settleNight()
  }

  private sendLobby() {
    const lobby: Lobby = {
      code: this.roomId, hostId: this.hostId, limit: this.limit, from: this.from, to: this.to,
      mission: this.mission.id, clock: (this.clockSet.minutes + (Date.now() - this.clockSet.at) / 1000) % 1440, started: this.started, sleeping: [...this.sleeping], lan: LAN, players: [...this.players.values()],
      journey: this.journey, arrived: [...this.arrived], open: this.open, dests: Object.fromEntries(this.dests),
    }
    this.broadcast('lobby', lobby)
  }

  /** Someone is no longer on the road. */
  private forget(id: string) {
    release(this.players, id)
    this.poses.delete(id)
    this.arrived.delete(id)
    this.sleeping.delete(id)
  }

  /** Morning comes once every rider still here has checked in. */
  private settleNight() {
    const here = [...this.players.values()].filter((p) => p.connected)
    if (here.length && here.every((p) => this.sleeping.has(p.id))) {
      this.sleeping.clear()
      this.clockSet = { minutes: MORNING, at: Date.now() }
      this.broadcast('morning')
      if (this.journey) this.journey = morningAfter(this.journey)
    }
    this.sendLobby()
  }

  /** Where a rider and their own bike are, from the last position they sent. */
  private spot(id: string): Spot | undefined {
    const p = this.poses.get(id)
    if (!p) return
    const walking = p[8] !== 0
    return { x: p[walking ? 9 : 0], z: p[walking ? 11 : 2], speed: p[6], walking, walkX: p[9], walkZ: p[11], bikeX: p[0], bikeZ: p[2] }
  }

  /** A group of one is no group. */
  private tidyGroups() {
    const size = new Map<string, number>()
    for (const p of this.players.values()) if (p.group) size.set(p.group, (size.get(p.group) ?? 0) + 1)
    for (const p of this.players.values()) if (p.group && size.get(p.group)! < 2) p.group = ''
    for (const id of this.dests.keys()) if ((size.get(id) ?? 0) < 2) this.dests.delete(id)
  }

  private placeName() {
    return this.places.find((p) => p.id === this.to)?.name ?? 'the destination'
  }

  /** News of the ride, shown among the chat. */
  private announce(text: string) {
    this.broadcast('chat', { name: 'Ride', text })
  }

  /** On rides without a journey: who has reached the destination, and who has since ridden off again. */
  private checkArrivals() {
    const { destination } = this.context()
    let changed = false
    for (const [id, pose] of this.poses) {
      if (!this.arrived.has(id)) {
        if (!atDestination(pose, destination)) continue
        this.arrived.add(id)
        this.announce(`${this.players.get(id)?.name} has reached ${this.placeName()}.`)
        changed = true
      } else if (!this.sleeping.has(id) && personAway(pose, destination) > 150) {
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
    const context = missionContext(this.places, this.to)
    const last = this.journey?.stops[this.journey.stops.length - 1]
    return last ? { ...context, destination: last, village: last } : context
  }

  private moveOn(next: Journey) {
    const planned = next.dest !== this.journey!.dest && next.stops.length
    this.journey = next
    if (planned) {
      this.from = next.meet
      this.to = next.dest
      this.places = tripPlaces(this.from === this.to ? (this.to === START ? FIRST : START) : this.from, this.to)
      this.mission = startMission(this.mission.id)
      this.sendMission()
    }
    this.sendLobby()
  }

  /** Where each rider still here is. */
  private riderSpots() {
    const spots = new Map<string, RiderSpot>()
    ;[...this.players.values()].forEach((p) => {
      // A passenger arrives when their driver does.
      const pose = this.poses.get(p.pillion || p.id)
      if (!p.connected) return
      // Someone whose position is not in yet has not arrived anywhere.
      spots.set(p.id, { x: pose ? pose[pose[8] ? 9 : 0] : 1e9, z: pose ? pose[pose[8] ? 11 : 2] : 1e9, walking: !!pose?.[8] })
    })
    return spots
  }

  private ticks = 0
  private tick(dt: number) {
    if (!this.poses.size) return
    this.broadcast('poses', [...this.poses])
    if (!this.started) return
    if (this.journey) {
      const next = stepJourney(this.journey, this.riderSpots())
      if (next !== this.journey) this.moveOn(next)
    } else this.checkArrivals()
    const wasDone = this.mission.done
    stepMission(this.mission, this.poses, this.context(), dt)
    if (++this.ticks % 5 === 0 || this.mission.done !== wasDone) this.sendMission()
  }
}

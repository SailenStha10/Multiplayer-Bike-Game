// A group journey: plan it in the group chat, gather at the meeting point, ride from checkpoint to
// checkpoint together, sleep at the destination, then head home or carry on. The server runs this for
// a group and the browser runs the same rules for a solo rider.
import type { Region, Stop } from './region'

export type Stage =
  /** At home, choosing where to meet and where to go */
  | 'plan'
  /** Riding to the meeting point, then on from checkpoint to checkpoint */
  | 'meet' | 'ride'
  /** At the destination, waiting for everyone to sleep */
  | 'stay'
  /** A new morning: go home or go further */
  | 'decide'
  /** Back where the trip started, each riding to their own door */
  | 'home'

export interface Waypoint { place: string; name: string; kind: 'meet' | 'checkpoint' | 'destination'; x: number; y: number; z: number }

export interface Journey {
  stage: Stage
  /** Where the group first met: the way home leads here */
  meet: string
  dest: string
  stops: Waypoint[]
  /** The stop everyone is heading for */
  next: number
  /** Riders who have reached it */
  arrived: string[]
  returning: boolean
}

export type JourneyAction = { type: 'plan'; meet: string; dest: string } | { type: 'extend'; dest: string } | { type: 'return' }

export const newJourney = (): Journey => ({ stage: 'plan', meet: '', dest: '', stops: [], next: 0, arrived: [], returning: false })

/** A point in front of a building, in its own directions, as a world position. */
export function inFront(stop: Stop, x: number, z: number) {
  const c = Math.cos(stop.facing), s = Math.sin(stop.facing)
  return { x: stop.x + c * x - s * z, y: stop.y, z: stop.z + s * x + c * z }
}

/** Each rider in a town has their own house. */
export function homeOf(world: Region, place: string, slot: number): Stop | undefined {
  const homes = world.stops.filter((s) => s.kind === 'home' && s.name === `home:${place}`)
  return homes[slot % Math.max(1, homes.length)]
}

function nearestStop(world: Region, placeId: string, kind: Stop['kind']): Stop | undefined {
  const place = world.places.find((p) => p.id === placeId)
  if (!place) return
  let best: Stop | undefined, distance = 260
  for (const s of world.stops) {
    const d = Math.hypot(s.x - place.x, s.z - place.z)
    if (s.kind === kind && d < distance) { best = s; distance = d }
  }
  return best
}

function waypoint(world: Region, placeId: string, kind: Waypoint['kind']): Waypoint {
  const place = world.places.find((p) => p.id === placeId)!
  const stop = nearestStop(world, placeId, kind === 'destination' ? 'hotel' : 'restaurant')
  const at = stop ? inFront(stop, 0, kind === 'destination' ? -5 : -3.5) : { x: place.x, y: world.net.snap(place.x, place.z).y, z: place.z }
  const name = stop && kind === 'destination' ? `${stop.name}, ${place.name}` : place.name
  return { place: placeId, name, kind, ...at }
}

/** Towns spread along the way, where the group pulls in before going on. */
function checkpoints(world: Region, from: string, to: string): Waypoint[] {
  const a = world.places.find((p) => p.id === from)!, b = world.places.find((p) => p.id === to)!
  const route = world.net.route(a.x, a.z, world.net.nodeAt(b.x, b.z))
  const passed: { id: string; at: number }[] = []
  for (const p of world.places) {
    if (p.id === from || p.id === to || !nearestStop(world, p.id, 'restaurant')) continue
    let best = 60, at = -1
    route.points.forEach((q, i) => {
      const d = Math.hypot(q[0] - p.x, q[2] - p.z)
      if (d < best) { best = d; at = route.at[i] }
    })
    if (at > route.length * 0.12 && at < route.length * 0.88) passed.push({ id: p.id, at })
  }
  const count = Math.max(1, Math.min(3, Math.round(route.length / 3500)))
  const chosen = new Map<string, number>()
  for (let k = 1; k <= count; k++) {
    const aim = (route.length * k) / (count + 1)
    const best = passed.filter((p) => !chosen.has(p.id)).sort((x, y) => Math.abs(x.at - aim) - Math.abs(y.at - aim))[0]
    if (best) chosen.set(best.id, best.at)
  }
  if (chosen.size) return [...chosen].sort((x, y) => x[1] - y[1]).map(([id]) => waypoint(world, id, 'checkpoint'))
  // No town on the way: pull in at the roadside restaurant nearest the middle.
  let best: Stop | undefined, off = Infinity
  for (const s of world.stops) {
    if (s.kind !== 'restaurant') continue
    route.points.forEach((q, i) => {
      const along = route.at[i] / route.length
      if (along > 0.15 && along < 0.85 && Math.hypot(q[0] - s.x, q[2] - s.z) < 40 && Math.abs(along - 0.5) < off) { best = s; off = Math.abs(along - 0.5) }
    })
  }
  return best ? [{ place: best.id, name: best.name, kind: 'checkpoint', ...inFront(best, 0, -3.5) }] : []
}

const leg = (world: Region, from: string, to: string) => [...checkpoints(world, from, to), waypoint(world, to, 'destination')]

/** The journey after someone's choice, or the same one if the choice does not fit this moment. */
export function applyAction(world: Region, j: Journey, action: JourneyAction): Journey {
  const known = (id: string) => world.places.some((p) => p.id === id)
  if (action.type === 'plan' && j.stage === 'plan' && known(action.meet) && known(action.dest) && action.meet !== action.dest) {
    return { ...newJourney(), stage: 'meet', meet: action.meet, dest: action.dest, stops: [waypoint(world, action.meet, 'meet'), ...leg(world, action.meet, action.dest)] }
  }
  if (j.stage !== 'decide') return j
  if (action.type === 'extend' && known(action.dest) && action.dest !== j.dest) {
    return { ...j, stage: 'ride', dest: action.dest, stops: leg(world, j.dest, action.dest), next: 0, arrived: [], returning: false }
  }
  if (action.type === 'return') {
    if (j.dest === j.meet) return { ...j, stage: 'home', arrived: [] }
    return { ...j, stage: 'ride', dest: j.meet, stops: leg(world, j.dest, j.meet), next: 0, arrived: [], returning: true }
  }
  return j
}

export interface RiderSpot { x: number; z: number; /** Not on the bike, so not yet arrived anywhere on the road */ walking?: boolean; /** This rider's own front door */ home?: { x: number; z: number } }

/** Move the journey on as riders arrive. Returns the same object if nothing changed. */
export function stepJourney(j: Journey, riders: Map<string, RiderSpot>): Journey {
  if (riders.size === 0 || (j.stage !== 'meet' && j.stage !== 'ride' && j.stage !== 'home')) return j
  const goal = j.stops[j.next]
  const there = (r: RiderSpot) => (j.stage === 'home' ? !!r.home && Math.hypot(r.x - r.home.x, r.z - r.home.z) < 9 : !r.walking && Math.hypot(r.x - goal.x, r.z - goal.z) < (goal.kind === 'meet' ? 18 : 40))
  const fresh = [...riders].filter(([id, r]) => !j.arrived.includes(id) && there(r)).map(([id]) => id)
  const arrived = fresh.length ? [...j.arrived, ...fresh] : j.arrived
  if (![...riders.keys()].every((id) => arrived.includes(id))) return fresh.length ? { ...j, arrived } : j
  if (j.stage === 'home') return newJourney()
  const next = j.next + 1
  if (next < j.stops.length) return { ...j, stage: 'ride', next, arrived: [] }
  return { ...j, stage: j.returning ? 'home' : 'stay', arrived: [] }
}

/** Everyone has slept. */
export const morningAfter = (j: Journey): Journey => (j.stage === 'stay' ? { ...j, stage: 'decide' } : j)

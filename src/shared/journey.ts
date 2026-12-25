// A group journey: plan it in the group chat, gather at the meeting point, ride from checkpoint to
// checkpoint together, sleep at the destination, then head home or carry on. The server runs this for
// a group and the browser runs the same rules for a solo rider.
import type { Region, Stop } from './region'

export type Stage =
  /** The public world, where there is no shared journey */
  | 'free'
  /** At home, choosing where to meet and where to go */
  | 'plan'
  /** Riding to the meeting point, then on from checkpoint to checkpoint */
  | 'meet' | 'ride'
  /** At the destination: sleep, or ride straight on */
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

const townNear = (world: Region, x: number, z: number) => [...world.places].sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))[0].name

function waypoint(world: Region, placeId: string, kind: Waypoint['kind']): Waypoint {
  const place = world.places.find((p) => p.id === placeId)!
  const stop = nearestStop(world, placeId, kind === 'destination' ? 'hotel' : 'restaurant')
  const at = stop ? inFront(stop, 0, kind === 'destination' ? -5 : -3.5) : { x: place.x, y: world.net.snap(place.x, place.z).y, z: place.z }
  const name = stop && kind === 'destination' ? `${stop.name}, ${place.name}` : place.name
  return { place: placeId, name, kind, ...at }
}

/** Places to pull in along the way, evenly spread: towns, or a highway service area with a pump. */
function checkpoints(world: Region, from: string, to: string): Waypoint[] {
  const a = world.places.find((p) => p.id === from)!, b = world.places.find((p) => p.id === to)!
  const route = world.net.route(a.x, a.z, world.net.nodeAt(b.x, b.z))
  /** Distance along the route to the closest point, if it passes within `reach`. */
  const passes = (x: number, z: number, reach: number) => {
    let best = reach, at = -1
    route.points.forEach((q, i) => {
      if (Math.abs(q[0] - x) > reach || Math.abs(q[2] - z) > reach) return
      const d = Math.hypot(q[0] - x, q[2] - z)
      if (d < best) { best = d; at = route.at[i] }
    })
    return at
  }
  const options: { at: number; town: boolean; make: () => Waypoint }[] = []
  for (const p of world.places) {
    if (p.id === from || p.id === to || !nearestStop(world, p.id, 'restaurant')) continue
    const at = passes(p.x, p.z, 60)
    if (at >= 0) options.push({ at, town: true, make: () => waypoint(world, p.id, 'checkpoint') })
  }
  const pumps = world.stops.filter((s) => s.kind === 'petrol')
  for (const s of world.stops) {
    if (s.kind !== 'restaurant') continue
    const at = passes(s.x, s.z, 40)
    if (at >= 0 && pumps.some((p) => Math.hypot(p.x - s.x, p.z - s.z) < 160)) options.push({ at, town: false, make: () => ({ place: s.id, name: `${s.name} near ${townNear(world, s.x, s.z)}`, kind: 'checkpoint', ...inFront(s, 0, -3.5) }) })
  }
  const count = Math.max(3, Math.min(6, Math.round(route.length / 2200)))
  const gap = route.length / (count + 1)
  const chosen: typeof options = []
  for (let k = 1; k <= count; k++) {
    // A town is preferred unless a service area is much better placed.
    const score = (o: (typeof options)[number]) => Math.abs(o.at - gap * k) + (o.town ? 0 : gap * 0.3)
    const best = options
      .filter((o) => o.at > route.length * 0.08 && o.at < route.length * 0.92 && chosen.every((c) => Math.abs(c.at - o.at) > gap * 0.45))
      .sort((x, y) => score(x) - score(y))[0]
    if (best) chosen.push(best)
  }
  return chosen.sort((x, y) => x.at - y.at).map((o) => o.make())
}

const leg = (world: Region, from: string, to: string) => [...checkpoints(world, from, to), waypoint(world, to, 'destination')]

/** The journey after someone's choice, or the same one if the choice does not fit this moment. */
export function applyAction(world: Region, j: Journey, action: JourneyAction): Journey {
  const known = (id: string) => world.places.some((p) => p.id === id)
  if (action.type === 'plan' && j.stage === 'plan' && known(action.meet) && known(action.dest) && action.meet !== action.dest) {
    return { ...newJourney(), stage: 'meet', meet: action.meet, dest: action.dest, stops: [waypoint(world, action.meet, 'meet'), ...leg(world, action.meet, action.dest)] }
  }
  // At the destination the group may ride straight on; the way home waits for the morning.
  if (j.stage !== 'decide' && j.stage !== 'stay') return j
  if (action.type === 'extend' && known(action.dest) && action.dest !== j.dest) {
    return { ...j, stage: 'ride', dest: action.dest, stops: leg(world, j.dest, action.dest), next: 0, arrived: [], returning: false }
  }
  if (action.type === 'return' && j.stage === 'decide') {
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

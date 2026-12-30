// Where the rider should be heading right now: what the directions, marks and minimap point at.
import { useNet } from '../net/client'
import { placePoint } from '../shared/progress'
import { MAP, placeById } from '../world/map'
import { useJourney } from './journey'
import { activityPoint } from './progress'
import { useSettings, useUi } from './store'

export interface Target { x: number; y: number; z: number; name: string; title: string; kind: 'meet' | 'checkpoint' | 'destination' | 'place' }

export function currentTarget(): Target | null {
  if (MAP.kind !== 'open') {
    const p = placeById(useSettings.getState().to)
    return { x: p.x, y: MAP.net.snap(p.x, p.z).y, z: p.z, name: p.name, title: p.name, kind: 'place' }
  }
  // A place picked on the map comes before the plan, until it is reached or cleared.
  const pin = useUi.getState().pin
  if (pin) return { x: pin.x, y: MAP.net.snap(pin.x, pin.z).y, z: pin.z, name: pin.name, title: pin.name, kind: 'place' }
  const job = activityPoint()
  if (job) return { ...job, name: job.name, kind: 'place' }
  const { lobby: room, myId: me } = useNet.getState()
  const group = room?.players.find((p) => p.id === me)?.group
  const place = group && room!.dests[group] ? placePoint(MAP, room!.dests[group]) : null
  if (place) return { ...place, title: `Group destination, ${place.name}`, kind: 'destination' }
  const j = useJourney.getState()
  if (j.stage === 'free') return null
  if (j.stage === 'meet' || j.stage === 'ride' || j.stage === 'stay') {
    const stop = j.stops[Math.min(j.next, j.stops.length - 1)]
    const between = j.stops.filter((s) => s.kind === 'checkpoint')
    const title = stop.kind === 'meet' ? `Meeting point, ${stop.name}` : stop.kind === 'destination' ? stop.name : `Checkpoint ${between.indexOf(stop) + 1} of ${between.length}, ${stop.name}`
    return { ...stop, title }
  }
  if (j.stage === 'decide' && j.stops.length) return { ...j.stops[j.stops.length - 1], title: j.stops[j.stops.length - 1].name }
  return null
}

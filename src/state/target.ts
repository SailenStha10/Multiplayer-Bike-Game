// Where the rider should be heading right now: what the directions, marks and minimap point at.
import { useNet } from '../net/client'
import { MAP, placeById } from '../world/map'
import { myHome, useJourney } from './journey'
import { useSettings } from './store'

export interface Target { x: number; y: number; z: number; name: string; title: string; kind: 'meet' | 'checkpoint' | 'destination' | 'home' | 'place' }

export function currentTarget(): Target | null {
  if (MAP.kind !== 'open') {
    const p = placeById(useSettings.getState().to)
    return { x: p.x, y: MAP.net.snap(p.x, p.z).y, z: p.z, name: p.name, title: p.name, kind: 'place' }
  }
  const j = useJourney.getState()
  if (j.stage === 'meet' || j.stage === 'ride' || j.stage === 'stay') {
    const stop = j.stops[Math.min(j.next, j.stops.length - 1)]
    const between = j.stops.filter((s) => s.kind === 'checkpoint')
    const title = stop.kind === 'meet' ? `Meeting point, ${stop.name}` : stop.kind === 'destination' ? stop.name : `Checkpoint ${between.indexOf(stop) + 1} of ${between.length}, ${stop.name}`
    return { ...stop, title }
  }
  const { lobby, myId } = useNet.getState()
  const home = myHome(Math.max(0, lobby?.players.findIndex((p) => p.id === myId) ?? 0))
  if (j.stage === 'decide' && j.stops.length) return { ...j.stops[j.stops.length - 1], title: j.stops[j.stops.length - 1].name }
  return home ? { ...home.door, name: 'Home', title: 'your home', kind: 'home' } : null
}

// Whether this rider has reached the end of a group ride. Both kinds of ride answer here: journeys
// on the open map, and the valley ride where the server lists who is at the destination.
import { useNet } from '../net/client'
import { useJourney } from './journey'
import { focus } from './live'
import { useUi } from './store'

export interface Arrival {
  /** Which arrival this is, so its card opens once; empty when not there */
  key: string
  /** The town or place reached */
  place: string
  /** On a journey, not the valley ride */
  journey: boolean
  /** The group may ride on: everyone is here */
  ready: boolean
  /** A night has been spent here, so the way home is open too */
  rested: boolean
  here: string[]
}
const NOT_THERE: Arrival = { key: '', place: '', journey: false, ready: false, rested: false, here: [] }

export function arrivalNow(): Arrival {
  const { lobby, myId } = useNet.getState()
  if (useUi.getState().solo || !lobby?.started) return NOT_THERE
  if (!lobby.journey) {
    return lobby.arrived.includes(myId) ? { key: lobby.to, place: lobby.to, journey: false, ready: true, rested: false, here: lobby.arrived } : NOT_THERE
  }
  const j = useJourney.getState()
  const together = j.stage === 'stay' || j.stage === 'decide'
  const first = j.stage === 'ride' && !j.returning && j.next === j.stops.length - 1 && j.arrived.includes(myId)
  if (!together && !first) return NOT_THERE
  const rested = j.stage === 'decide'
  return { key: j.dest + (rested ? '|rested' : ''), place: j.dest, journey: true, ready: together, rested, here: together ? lobby.players.filter((p) => p.connected).map((p) => p.id) : j.arrived }
}

/** The arrival whose card has already been shown. */
export const seen = { key: '' }

/** Close enough to the destination for "press E" to bring the choices back. */
export function atArrival() {
  const now = arrivalNow()
  if (!now.key) return false
  const { stops } = useJourney.getState()
  const last = stops[stops.length - 1]
  return !now.journey || (!!last && Math.hypot(focus.x - last.x, focus.z - last.z) < 120)
}

// The journey as this browser sees it, and the group chat notices that go with it.
import { create } from 'zustand'
import { send } from '../net/client'
import { applyAction, homeOf, inFront, newJourney, type Journey, type JourneyAction } from '../shared/journey'
import { MAP } from '../world/map'
import { useSettings, useUi } from './store'

export const useJourney = create(() => newJourney())

export interface Notice { id: number; text: string; at: number }
export const useNotices = create(() => ({ list: [] as Notice[] }))
let count = 0
export const notify = (text: string) => useNotices.setState((s) => ({ list: [...s.list.slice(-11), { id: ++count, text, at: Date.now() }] }))

const nameOf = (id: string) => MAP.places.find((p) => p.id === id)?.name ?? id
const label = (j: Journey) => {
  const stop = j.stops[j.next]
  if (stop.kind === 'meet') return `meeting point at ${stop.name}`
  if (stop.kind === 'destination') return stop.name
  return `checkpoint at ${stop.name}`
}

/** Take on a new state of the journey, telling the rider what changed. */
export function setJourney(j: Journey) {
  const was = useJourney.getState()
  useJourney.setState(j, true)
  if (was.stage === j.stage && was.next === j.next && was.dest === j.dest) return
  if (j.stage === 'plan') notify(was.stage === 'plan' ? 'Where shall we ride? Open the group chat to set the plan.' : 'Home again. Open the group chat to plan the next ride.')
  else if (j.stage === 'meet') notify(`Plan set: meet at ${nameOf(j.meet)}, then ride to ${nameOf(j.dest)}. Next stop: ${label(j)}.`)
  else if (j.stage === 'ride') notify(`${was.stage === 'ride' || was.stage === 'meet' ? 'Everyone is here! ' : ''}Next stop: ${label(j)}.`)
  else if (j.stage === 'stay') notify('You have all arrived! Check in at the marked hotel to rest.')
  else if (j.stage === 'decide') notify('Good morning! Ride home, or carry the journey on? Open the group chat.')
  else notify('Back where you started. Now ride to your own door.')
}

/** A choice made in the group chat. */
export function act(action: JourneyAction) {
  if (useUi.getState().solo) setJourney(applyAction(MAP, useJourney.getState(), action))
  else send('journey', action)
}

/** This rider's house, given their place in the group. */
export function myHome(slot: number) {
  const home = homeOf(MAP, useSettings.getState().home, slot)
  return home && { stop: home, door: inFront(home, 0, -3.6) }
}

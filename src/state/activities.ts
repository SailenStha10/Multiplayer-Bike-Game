// Starting jobs, and noticing when they are done.
import { levelOf, neighbours, placePoint, STORY, TRIALS } from '../shared/progress'
import { useNet, send } from '../net/client'
import { MAP } from '../world/map'
import { notify } from './journey'
import { record, reward, useActivity, useProgress } from './progress'
import { warn } from './road'
import { useTrip } from './store'

const REACH = 20

export function startDelivery(x: number, z: number) {
  const choices = neighbours(MAP, x, z, 5)
  const town = choices[Math.floor(Math.random() * choices.length)]
  const goal = town && placePoint(MAP, town.id)
  if (!goal) return
  const pay = Math.round(150 + Math.hypot(goal.x - x, goal.z - z) / 5)
  useActivity.setState({ now: { type: 'delivery', goal, pay, damage: useTrip.getState().damage } })
  notify(`Parcel loaded. Take it to ${goal.name}: ${pay} coins if it arrives unbroken.`)
}

/** The trials on offer: from a town to its neighbour. */
export function trials() {
  return TRIALS.flatMap((id) => {
    const start = placePoint(MAP, id)
    const to = start && neighbours(MAP, start.x, start.z, 2)[1]
    const goal = to && placePoint(MAP, to.id)
    if (!start || !goal) return []
    const par = Math.round(Math.hypot(goal.x - start.x, goal.z - start.z) / 14) + 15
    return [{ id: `${id}>${to.id}`, name: `${start.name} to ${goal.name}`, start, goal, par }]
  })
}

export function startTrial(id: string) {
  const t = trials().find((t) => t.id === id)
  if (!t) return
  useActivity.setState({ now: { type: 'trial', ...t, startedAt: 0 } })
  notify(`Time trial: ride to the start line in ${t.start.name}. The clock starts when you cross it.`)
}

export function startStory() {
  const chapter = useProgress.getState().chapter % STORY.length
  const goal = placePoint(MAP, STORY[chapter].place)
  if (!goal) return
  useActivity.setState({ now: { type: 'story', chapter, goal } })
  notify(`${STORY[chapter].title}: ${STORY[chapter].text}`)
}

export const freeRide = () => useActivity.setState({ now: null })

/** Called a few times a second while on the bike. */
export function stepActivity(x: number, z: number) {
  const a = useActivity.getState().now
  if (!a) return
  const near = (p: { x: number; z: number }) => Math.hypot(x - p.x, z - p.z) < REACH
  if (a.type === 'trial') {
    if (!a.startedAt) {
      if (near(a.start)) { useActivity.setState({ now: { ...a, startedAt: performance.now() } }); warn('Go!') }
      return
    }
    if (!near(a.goal)) return
    const seconds = Math.round((performance.now() - a.startedAt) / 100) / 10
    const best = useProgress.getState().best[a.id]
    if (!best || seconds < best) useProgress.setState((s) => ({ best: { ...s.best, [a.id]: seconds } }))
    const beat = seconds <= a.par
    reward(beat ? 150 : 60, beat ? 120 : 40)
    record('trials', 1)
    send('score', { board: a.id, value: seconds })
    notify(`Finished ${a.name} in ${seconds} s${beat ? ', under par!' : `. Par is ${a.par} s.`}`)
  } else {
    if (!near(a.goal)) return
    if (a.type === 'delivery') {
      // Knocks on the way come out of the fee.
      const broken = Math.max(0, useTrip.getState().damage - a.damage)
      const pay = Math.round(a.pay * Math.max(0.2, 1 - broken * 1.5))
      reward(80, pay)
      record('deliveries', 1)
      notify(`Delivered to ${a.goal.name}: ${pay} coins${pay < a.pay ? ' (the parcel was knocked about)' : ''}.`)
    } else {
      useProgress.setState({ chapter: a.chapter + 1 })
      reward(200, 150)
      record('chapters', 1)
      notify(`Chapter finished: ${STORY[a.chapter].title}`)
    }
  }
  useActivity.setState({ now: null })
  // Friends compare XP on the board.
  if (useNet.getState().myId) send('score', { board: 'level', value: levelOf(useProgress.getState().xp) })
}

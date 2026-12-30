// Sleeping at a hotel: the screen goes dark and it is morning. In a group the server moves the
// clock once everyone has checked in.
import { send } from '../net/client'
import { MORNING } from '../shared/protocol'
import { arrivalNow, seen } from './arrival'
import { setClock } from './clock'
import { morningAfter } from '../shared/journey'
import { setJourney, useJourney } from './journey'
import { record } from './progress'
import { useTrip, useUi } from './store'

export const ROOM_PRICE = 1200

const refund = () => useTrip.setState((s) => ({ money: s.money + s.room, spent: s.spent - s.room, room: 0 }))

/** Take a room. A rider short of money pays what they have, so nobody is left out. */
export function checkIn() {
  refund()
  useTrip.setState((s) => {
    const room = Math.min(s.money, ROOM_PRICE)
    return { money: s.money - room, spent: s.spent + room, room }
  })
  if (useUi.getState().solo) wake()
  else send('sleep', true)
}

/** Give the room back before the night has passed. */
export function checkOut() {
  send('sleep', false)
  refund()
}

export function wake() {
  record('nights', 1)
  const ui = useUi.getState()
  if (ui.solo) {
    setTimeout(() => setClock(MORNING), 900)
    setJourney(morningAfter(useJourney.getState()))
  }
  useTrip.setState({ energy: 100, room: 0 })
  if (ui.panel === 'asleep') {
    // The sun comes up over the hotel, then the choices for the new day.
    useUi.setState({ panel: 'dawn' })
    setTimeout(() => {
      if (useUi.getState().panel !== 'dawn') return
      const { key } = arrivalNow()
      if (key) seen.key = key
      useUi.setState({ panel: key ? 'arrived' : null })
    }, 3800)
    return
  }
  useUi.setState({ panel: null, night: true })
  setTimeout(() => useUi.setState({ night: false }), 3200)
}

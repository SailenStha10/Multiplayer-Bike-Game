// Sleeping at a hotel: the screen goes dark and it is morning. In a group the server moves the
// clock once everyone has checked in.
import { MORNING } from '../shared/protocol'
import { setClock } from './clock'
import { record } from './progress'
import { useTrip, useUi } from './store'

export const ROOM_PRICE = 1200

export function wake() {
  record('nights', 1)
  useUi.setState({ panel: null, night: true })
  if (useUi.getState().solo) setTimeout(() => setClock(MORNING), 900)
  useTrip.setState({ energy: 100 })
  setTimeout(() => useUi.setState({ night: false }), 3200)
}

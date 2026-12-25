// What pressing G would do right now, and what to tell the rider.
import type { Vector3 } from 'three'
import { useNet } from '../net/client'
import type { SeatAction } from '../shared/seats'
import { remotePoses } from '../state/live'

export function seatOptions(riding: boolean, speed: number, me: Vector3): { action?: SeatAction; prompt: string } {
  const { lobby, myId } = useNet.getState()
  const none = { prompt: '' }
  const self = lobby?.players.find((p) => p.id === myId)
  if (!lobby || !self) return none
  if (self.pillion) {
    const stopped = Math.abs(remotePoses.get(self.pillion)?.pose[6] ?? 0) < 1.5
    return stopped ? { action: { type: 'hop-off' }, prompt: 'G  Get off the back' } : none
  }
  if (riding) {
    const passenger = lobby.players.find((p) => p.pillion === myId)
    return passenger && remotePoses.get(passenger.id)?.pose[8] === 4 && speed < 1.5 ? { action: { type: 'swap' }, prompt: `G  Swap seats with ${passenger.name}` } : none
  }
  for (const p of lobby.players) {
    const r = p.id !== myId && p.connected ? remotePoses.get(p.id)?.pose : undefined
    if (!r || p.pillion || Math.hypot(r[0] - me.x, r[2] - me.z) > 3.5) continue
    if (lobby.players.some((o) => o.id !== myId && (o.pillion === p.id || o.borrowed === p.id))) continue
    if (r[8] === 0 && Math.abs(r[6]) < 1.5) return { action: { type: 'ride-with', who: p.id }, prompt: `G  Ride pillion with ${p.name}` }
    // Not while they are climbing on or off it.
    if (r[8] !== 0 && r[8] !== 5 && r[8] !== 6 && !self.borrowed) return { action: { type: 'borrow', who: p.id }, prompt: `G  Ride ${p.name}’s bike` }
  }
  return self.borrowed ? { action: { type: 'give-back' }, prompt: 'G  Hand the bike back' } : none
}

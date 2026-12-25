// Who is sitting where: riding pillion, borrowing a friend's bike and swapping seats. The server
// owns this; it is plain code so it can be tested on its own.

export interface Seat {
  id: string
  connected: boolean
  /** The rider whose pillion seat you are on, or '' */
  pillion: string
  /** The rider whose bike you are riding instead of your own, or '' */
  borrowed: string
}
export interface Spot { x: number; z: number; speed: number; walking: boolean; walkX: number; walkZ: number; bikeX: number; bikeZ: number }
export type SeatAction = { type: 'ride-with'; who: string } | { type: 'borrow'; who: string } | { type: 'hop-off' } | { type: 'give-back' } | { type: 'swap' }

const REACH = 5
/** Below this a bike counts as stopped, m/s */
const STILL = 1.5

/** Apply one rider's request if it makes sense. Returns the id of a new driver after a swap. */
export function applySeat(players: Map<string, Seat>, where: (id: string) => Spot | undefined, id: string, action: SeatAction): { changed: boolean; drive?: string } {
  const me = players.get(id)
  const no = { changed: false }
  if (!me) return no
  if (action.type === 'hop-off') {
    const driver = players.get(me.pillion), at = driver && where(driver.id)
    if (!me.pillion || (at && Math.abs(at.speed) > STILL && driver!.connected)) return no
    me.pillion = ''
    return { changed: true }
  }
  if (action.type === 'give-back') {
    if (!me.borrowed) return no
    me.borrowed = ''
    return { changed: true }
  }
  if (action.type === 'swap') {
    // The driver hands the handlebar to their passenger.
    const passenger = [...players.values()].find((p) => p.pillion === id && p.connected)
    const at = where(id)
    if (!passenger || !at || at.walking || Math.abs(at.speed) > STILL) return no
    const bike = me.borrowed || me.id
    passenger.borrowed = bike === passenger.id ? '' : bike
    passenger.pillion = ''
    me.borrowed = ''
    me.pillion = passenger.id
    return { changed: true, drive: passenger.id }
  }
  const other = players.get(action.who)
  const mine = where(id), theirs = other && where(other.id)
  if (!other || other === me || !other.connected || !mine || !theirs || me.pillion || other.pillion) return no
  // You have to be on foot beside their bike.
  if (!mine.walking || Math.hypot(mine.walkX - theirs.bikeX, mine.walkZ - theirs.bikeZ) > REACH) return no
  const taken = [...players.values()].some((p) => p.id !== id && p.connected && (p.borrowed === other.id || p.pillion === other.id))
  if (taken) return no
  if (action.type === 'ride-with') {
    if (theirs.walking || Math.abs(theirs.speed) > STILL) return no
    me.pillion = other.id
    me.borrowed = ''
  } else {
    if (!theirs.walking || me.borrowed) return no
    me.borrowed = other.id
  }
  return { changed: true }
}

/** Nobody is left sitting on a rider who has gone. */
export function release(players: Map<string, Seat>, gone: string) {
  for (const p of players.values()) {
    if (p.pillion === gone) p.pillion = ''
    if (p.borrowed === gone) p.borrowed = ''
  }
}

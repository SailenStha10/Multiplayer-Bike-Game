// Everyday talk at restaurants, chiya stalls and pumps, and on the street.
import { say, type LineId } from './voice'

const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]
const last = new Map<string, number>()
/** At most once in `seconds` for the same place and occasion. */
function fresh(key: string, seconds = 45) {
  const now = performance.now()
  if (now - (last.get(key) ?? -1e9) < seconds * 1000) return false
  last.set(key, now)
  return true
}
const s = (female: boolean) => (female ? 'f' : 'm')

export function welcome(stop: { id: string; kind: string }, female: boolean) {
  if (!fresh(`welcome ${stop.id}`)) return
  const who = female ? 'bahini' : 'bhai'
  if (stop.kind === 'petrol') say([`petrol_${who}`])
  else say([`hello_${who}`, stop.kind === 'stall' ? 'call_chiya' : pick<LineId>(['call_momo', 'call_thakali'])])
}
export const ask = (stop: { id: string }, female: boolean) => fresh(`ask ${stop.id}`) && say([`ask_${s(female)}`, 'menu'])
export const order = (dish: string, female: boolean) => say([`order_${dish}_${s(female)}` as LineId, 'coming'])
export const afterwards = (female: boolean) => say(['liked', `thanks_${s(female)}`])
export const filled = () => say(['filled'])

/** A passer-by speaks to the rider; `distance` in metres. */
export function greet(female: boolean, distance = 2) {
  if (fresh('greet', 7)) say([`greet${Math.floor(Math.random() * 6)}_${s(female)}` as LineId], Math.max(0.25, 1 - distance / 14))
}
/** Two neighbours passing the time within earshot. */
export function chatter(distance: number) {
  if (!fresh('chatter', 16)) return
  const first = Math.random() < 0.5 ? 0 : 2
  say([`chat${first}` as LineId, `chat${first + 1}` as LineId], Math.max(0.2, 0.8 - distance / 30))
}
/** A shopkeeper calling to the street. */
export function call(kind: string, distance: number) {
  if (kind !== 'petrol' && fresh('call', 14)) say([kind === 'stall' ? 'call_chiya' : pick<LineId>(['call_momo', 'call_thakali'])], Math.max(0.2, 1 - distance / 30))
}

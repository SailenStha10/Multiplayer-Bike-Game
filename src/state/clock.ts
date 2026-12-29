// The time of day. One real second is one game minute, so a day lasts 24 minutes.
import { create } from 'zustand'

export const START_TIMES = [
  { minutes: 5 * 60 + 40, name: 'Sunrise' },
  { minutes: 8 * 60, name: 'Morning' },
  { minutes: 12 * 60, name: 'Noon' },
  { minutes: 16 * 60 + 40, name: 'Golden hour' },
  { minutes: 17 * 60 + 40, name: 'Evening' },
  { minutes: 21 * 60, name: 'Night' },
]

/** `minutes` after midnight at the moment `at` (performance.now). */
const origin = { minutes: 8 * 60, at: 0 }
export function setClock(minutes: number) {
  origin.minutes = minutes
  origin.at = performance.now()
}
/** The home screen keeps its own fixed light, without disturbing the ride's clock. */
const held = { minutes: null as number | null }
export const holdClock = (minutes: number | null) => void (held.minutes = minutes)
export const gameMinutes = () => held.minutes ?? (origin.minutes + (performance.now() - origin.at) / 1000) % 1440

export const useClock = create(() => ({ minutes: 8 * 60 }))

export function period(minutes: number): string {
  const h = minutes / 60
  if (h < 5 || h >= 19.5) return 'Night'
  if (h < 5.75) return 'Dawn'
  if (h < 7) return 'Sunrise'
  if (h < 11) return 'Morning'
  if (h < 14) return 'Noon'
  if (h < 17) return 'Afternoon'
  if (h < 18.75) return 'Sunset'
  return 'Evening'
}
export const clockText = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`

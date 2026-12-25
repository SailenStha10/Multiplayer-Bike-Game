// The speed limit where you are, and what the police have had from you.
import { create } from 'zustand'
import { notify } from './journey'
import { useTrip } from './store'

export const useRoad = create(() => ({ limit: 80, warning: '', warnedAt: 0, fines: 0, fined: 0 }))

export function warn(text: string) {
  useRoad.setState({ warning: text, warnedAt: Date.now() })
}

export function fine(rupees: number, why: string) {
  useTrip.setState((t) => ({ money: Math.max(0, t.money - rupees) }))
  useRoad.setState((s) => ({ fines: s.fines + 1, fined: s.fined + rupees }))
  warn(`${why}: fined Rs ${rupees}`)
  notify(`Traffic police: ${why.toLowerCase()}. Rs ${rupees} fine.`)
}

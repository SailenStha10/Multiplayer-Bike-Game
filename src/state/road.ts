// Short warnings from the road: a dog, a cow, a speed breaker taken too fast.
import { create } from 'zustand'

export const useRoad = create(() => ({ warning: '', warnedAt: 0 }))

export function warn(text: string) {
  useRoad.setState({ warning: text, warnedAt: Date.now() })
}

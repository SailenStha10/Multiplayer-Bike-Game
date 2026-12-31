// The switches on the handlebar, and what the rider's arms are saying.
import { create } from 'zustand'
import { record } from './progress'

export type Lamp = 0 | 1 | 2 // off, low beam, high beam
export const GESTURES = ['', 'Wave', 'Namaste', 'Thumbs up', 'Follow me'] as const

export const useControls = create(() => ({
  engine: true,
  lamp: 0 as Lamp,
  /** -1 left, 1 right, 0 off */
  indicator: 0 as -1 | 0 | 1,
  gesture: 0,
  gestureAt: 0,
}))

export const toggleEngine = () => useControls.setState((s) => ({ engine: !s.engine }))
export const cycleLamp = () => useControls.setState((s) => ({ lamp: ((s.lamp + 1) % 3) as Lamp }))
export const indicate = (side: -1 | 1) => useControls.setState((s) => ({ indicator: s.indicator === side ? 0 : side }))
export const gesture = (n: number) => { record('gestures', 1); useControls.setState({ gesture: n, gestureAt: performance.now() }) }
/** The gesture still being made, if any. */
export const gesturing = () => {
  const { gesture: g, gestureAt } = useControls.getState()
  return g && performance.now() - gestureAt < 2600 ? g : 0
}

/** Packed into one number for friends: lamp, indicators and whether the engine runs, the brake light, and the back wheel spinning on the spot. */
export function packFlags(brake = false, spin = false, nose = false) {
  const { engine, lamp, indicator } = useControls.getState()
  return lamp + (indicator < 0 ? 4 : 0) + (indicator > 0 ? 8 : 0) + (engine ? 0 : 16) + (brake ? 32 : 0) + (spin ? 64 : 0) + (nose ? 128 : 0)
}
export const unpackFlags = (f: number) => ({ lamp: (f & 3) as Lamp, left: !!(f & 4), right: !!(f & 8), engine: !(f & 16), brake: !!(f & 32), spin: !!(f & 64), /** Up on a sliding front tyre */ nose: !!(f & 128) })

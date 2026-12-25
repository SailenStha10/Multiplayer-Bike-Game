import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { START_FUEL } from '../config/economy'
import type { QualityName } from '../config/quality'
import type { Surface } from '../config/surfaces'
import type { MissionId, MissionState } from '../shared/protocol'

export const CAMERAS = [
  { id: 'classic', name: 'Classic' },
  { id: 'far', name: 'Far sight' },
  { id: 'pov', name: 'Rider view' },
  { id: 'orbit', name: '360°' },
] as const
export type CameraMode = (typeof CAMERAS)[number]['id']

interface Settings {
  name: string
  bikeId: string
  characterId: string
  budget: number
  camera: CameraMode
  quality: QualityName
  from: string
  to: string
  mission: MissionId
}

export const useSettings = create<Settings>()(
  persist((): Settings => ({ name: '', bikeId: 'himalayan450', characterId: 'aasha', budget: 3000, camera: 'classic', quality: 'medium', from: 'd:kathmandu', to: 'd:kaski', mission: 'none' }), { name: 'chunari-settings-v3' }),
)

export const useUi = create(() => ({
  screen: 'home' as 'home' | 'setup' | 'ride',
  solo: true,
  menu: false,
  bigMap: false,
  chatting: false,
  worldReady: false,
  /** Bumped to move the rider back to the start of the route. */
  spawn: 0,
  mode: 'riding' as 'riding' | 'walking' | 'eating',
  /** A hint such as "Press E to order" */
  prompt: '',
  panel: null as null | 'food' | 'fuel',
  panelStop: '',
}))

/** Money, petrol and energy for the current ride. */
export const useTrip = create(() => ({ money: 3000, fuel: 0.45, energy: 100, meal: '', spent: 0 }))

/** Live values for the dashboard. */
export const useHud = create(() => ({
  kmh: 0, gear: 'N', rpm: 1200, surface: 'asphalt' as Surface, boostLeft: 0, boostWait: 0, x: 0, z: 0, heading: 0,
}))

export const useMission = create((): MissionState => ({ id: 'none', progress: 0, done: false, detail: '' }))

export const cycleCamera = () =>
  useSettings.setState((s) => ({ camera: CAMERAS[(CAMERAS.findIndex((c) => c.id === s.camera) + 1) % CAMERAS.length].id }))

export const startRiding = () => {
  useTrip.setState({ money: useSettings.getState().budget, fuel: START_FUEL, energy: 100, meal: '', spent: 0 })
  useUi.setState((s) => ({ screen: 'ride', menu: false, bigMap: false, mode: 'riding', panel: null, prompt: '', spawn: s.spawn + 1 }))
}

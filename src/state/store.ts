import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { OutfitId } from '../config/characters'
import { START_FUEL } from '../config/economy'
import { START, VALLEY_ONLY, isDestination } from '../shared/destinations'
import { riderFor } from '../config/characters'
import { setClock } from './clock'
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
  outfit: OutfitId
  outfitColor: string
  /** Time of day a ride begins, minutes after midnight */
  startTime: number
  budget: number
  camera: CameraMode
  sound: boolean
  /** 0..1 each */
  bikeVolume: number
  worldVolume: number
  voiceVolume: number
  quality: QualityName
  from: string
  to: string
  mission: MissionId
  /** Change gear yourself */
  manual: boolean
  /** How fast the locked mouse turns the view, 1 as made */
  mouse: number
  /** The done-up parts of your bike, see config/custom */
  style: string
}

export const useSettings = create<Settings>()(
  persist((): Settings => ({ name: '', bikeId: 'himalayan450', characterId: 'dawa', outfit: 'suit', outfitColor: '', startTime: 1000, budget: 3000, camera: 'classic', sound: true, bikeVolume: 0.6, worldVolume: 0.5, voiceVolume: 0.9, quality: 'medium', mouse: 1, from: START, to: 'v:boudha', mission: 'none', manual: false, style: '' }), {
    name: 'chunari-settings-v4', version: 3,
    migrate: (old) => {
      const s = { ...(old as Settings), characterId: riderFor((old as Settings).characterId), outfit: 'suit' as const }
      if (!isDestination(s.from) || VALLEY_ONLY) s.from = START
      if (!isDestination(s.to) || s.to === s.from) s.to = 'v:boudha'
      return s
    },
  }),
)

export const useUi = create(() => ({
  /** The title screen, shown once when the game is opened */
  title: true,
  screen: 'home' as 'home' | 'ride',
  solo: true,
  menu: false,
  bigMap: false,
  /** Where the rider is being put down, shown until the streets there are laid */
  arriving: '',
  /** A place picked on the full map to be shown the way to */
  pin: null as null | { x: number; z: number; name: string },
  chatting: false,
  /** The game holds the mouse; it turns the view */
  mouseLocked: false,
  worldReady: false,
  /** Bumped to move the rider back to the start of the route. */
  spawn: 0,
  /** 'mounting' and 'dismounting' last as long as the move takes; 'eating' includes sitting down and getting up */
  mode: 'riding' as 'riding' | 'walking' | 'eating' | 'mounting' | 'dismounting' | 'pillion',
  /** A hint such as "Press E to order" */
  prompt: '',
  /** 'arrived' offers what to do at the destination; 'asleep' and 'dawn' are the night there */
  panel: null as null | 'food' | 'fuel' | 'hotel' | 'phone' | 'jobs' | 'riders' | 'arrived' | 'asleep' | 'dawn',
  panelStop: '',
  /** The dark of a night passing */
  night: false,
  /** Thrown off and not yet back on */
  crashed: false,
}))

/** Money, petrol and energy for the current ride. */
export const useTrip = create(() => ({ money: 3000, fuel: 0.6, energy: 100, meal: '', spent: 0, km: 0, damage: 0, /** Paid for tonight's bed, until morning */ room: 0 }))

/** Live values for the dashboard. */
export const useHud = create(() => ({
  kmh: 0, gear: 'N', rpm: 1200, surface: 'asphalt' as Surface, boostLeft: 0, boostWait: 0, x: 0, z: 0, heading: 0,
}))

export const useMission = create((): MissionState => ({ id: 'none', progress: 0, done: false, detail: '' }))

export const cycleCamera = () =>
  useSettings.setState((s) => ({ camera: CAMERAS[(CAMERAS.findIndex((c) => c.id === s.camera) + 1) % CAMERAS.length].id }))

export const startRiding = () => {
  useTrip.setState({ money: useSettings.getState().budget, fuel: START_FUEL, energy: 100, meal: '', spent: 0, km: 0, damage: 0, room: 0 })
  // In a group the server keeps the time.
  if (useUi.getState().solo) setClock(useSettings.getState().startTime)
  useUi.setState((s) => ({ screen: 'ride', menu: false, bigMap: false, pin: null, arriving: 'New Road Gate', mode: 'riding', panel: null, prompt: '', night: false, crashed: false, spawn: s.spawn + 1 }))
}

// Types shared by the browser and the Colyseus server.
import type { Journey } from './journey'
export const SERVER_PORT = 2567
export const ROOM = 'ride'
export const CODE_LENGTH = 6
/** Digits only, so a code is easy to read out and to type on any device. */
export const CODE_ALPHABET = '0123456789'
/** Where the clock jumps to after a night's sleep. */
export const MORNING = 6 * 60 + 30
export const MIN_LIMIT = 2
export const MAX_LIMIT = 10
export const DEFAULT_LIMIT = 4
export const HOLD_SECONDS = 120
/** The same in the public world, where nobody is waiting for them */
export const PUBLIC_HOLD_SECONDS = 20
/** Riders in one public world */
export const PUBLIC_LIMIT = 30
/** How close you must be to invite someone to your group, metres */
export const INVITE_REACH = 80

export interface PlayerInfo {
  id: string
  name: string
  bike: string
  character: string
  ready: boolean
  /** Riding group in the public world, or '' */
  group: string
  /** Whose pillion seat they are on, and whose bike they have borrowed; see shared/seats */
  pillion: string
  borrowed: string
  /** Has voice chat switched on */
  voice: boolean
  /** How the bike is done up, see config/custom */
  style: string
  /** The town this rider lives in */
  home: string
  connected: boolean
}

export interface Lobby {
  code: string
  hostId: string
  limit: number
  from: string
  to: string
  mission: MissionId
  /** Minutes after midnight in the game, when this was sent */
  clock: number
  started: boolean
  /** Riders who have checked in to sleep */
  sleeping: string[]
  /** An address other devices on the same network can use to reach the server */
  lan: string
  players: PlayerInfo[]
  /** The public world: anyone may join, and nobody is in charge */
  open: boolean
  /** Where each riding group is heading, by group */
  dests: Record<string, string>
  /** Open Nepal rides only */
  journey: Journey | null
  /** Who is at the destination now, on rides without a journey */
  arrived: string[]
}

/**
 * Bike: x, y, z, heading, lean, pitch, speed, steer. Rider: mode (0 riding, 1 walking, 2 seated,
 * 3 jumping, 4 pillion, 5 getting on, 6 getting off, 7 sitting down, 8 getting up,
 * 9 climbing on behind someone, 10 climbing off again), then where they
 * are on foot: x, y, z, heading, then seconds into a fall (negative if thrown left) or into modes 5 to
 * 10 (negative in 9 if the helmet was on already), then handlebar switches (see state/controls) and the gesture being made. In modes 2, 7 and 8 the
 * steer slot is instead which way they turned to sit (0 with no table).
 */
export type Pose = [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number, number]
export const POSE_LENGTH = 16

export type MissionId = 'none' | 'arrive' | 'convoy' | 'photo' | 'chai'

export interface MissionState {
  id: MissionId
  /** 0..1 */
  progress: number
  done: boolean
  detail: string
}

export const cleanName = (name: unknown): string =>
  (typeof name === 'string' ? name.replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 16) : '') || 'Rider'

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

export interface PlayerInfo {
  id: string
  name: string
  bike: string
  character: string
  ready: boolean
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
  /** Open Nepal rides only */
  journey: Journey | null
  /** Who is at the destination now, on rides without a journey */
  arrived: string[]
}

/**
 * Bike: x, y, z, heading, lean, pitch, speed, steer. Rider: mode (0 riding, 1 walking, 2 seated,
 * 3 jumping), then where they are on foot: x, y, z, heading, then seconds into a fall (negative if
 * thrown left).
 */
export type Pose = [number, number, number, number, number, number, number, number, number, number, number, number, number, number]
export const POSE_LENGTH = 14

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

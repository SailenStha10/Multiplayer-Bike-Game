// Types shared by the browser and the Colyseus server.
export const SERVER_PORT = 2567
export const ROOM = 'ride'
export const CODE_LENGTH = 6
/** No 0/O, 1/I/L, so codes are easy to read out. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const MIN_LIMIT = 2
export const MAX_LIMIT = 10
export const DEFAULT_LIMIT = 4
export const HOLD_SECONDS = 120
/** Once one rider has gone to bed, how long the others have to join before morning comes */
export const NIGHT_SECONDS = 15
/** Guests wake at 6:30 */
export const MORNING = 6 * 60 + 30

export interface PlayerInfo {
  id: string
  name: string
  bike: string
  character: string
  ready: boolean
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
  players: PlayerInfo[]
  /** Who is at the destination now */
  arrived: string[]
  /** Who has gone to bed in the hotel there */
  asleep: string[]
}

/**
 * Bike: x, y, z, heading, lean, pitch, speed, steer. Rider: mode (0 riding, 1 walking, 2 seated,
 * 3 jumping),
 * then where they are on foot: x, y, z, heading.
 */
export type Pose = [number, number, number, number, number, number, number, number, number, number, number, number, number]
export const POSE_LENGTH = 13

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

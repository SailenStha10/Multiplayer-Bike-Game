// Fast-changing values read every frame; kept out of React state on purpose.
import { Vector3, type Object3D } from 'three'
import type { Pose } from '../shared/protocol'

/** Where the world should be detailed: the local rider, or the menu camera. */
export const focus = new Vector3()
/** Latest pose of every other rider. */
export const remotePoses = new Map<string, { pose: Pose; at: number }>()
export const myPose: Pose = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
/** Scenery too far away to be worth drawing in the mirrors. */
export const distant = new Set<Object3D>()
export const orbit = { yaw: 0, pitch: 0.3, distance: 7 }
/** How far the mouse has turned the other cameras from where they would look, radians (right and down are positive), and when */
export const look = { yaw: 0, pitch: 0, at: -Infinity }

/** Is the valley's solid ground laid within this many metres of a spot? The ride waits for it. */
export const valleyFloor = { laid: (_x: number, _z: number, _reach: number): boolean => true }

/** Lets a test put the bike somewhere (used in development only). */
export const debug: { gl?: import('three').WebGLRenderer; scene?: import('three').Scene; teleport?: { x: number; y: number; z: number; heading: number }; vehicle?: { x: number; y: number; z: number; heading: number; kind: string }; crash?: boolean } = {}

/** The house the rider is standing in, if any: its roof comes off and the camera looks in. */
export const indoors = { id: '', kind: '' as '' | 'home' | 'hotel', x: 0, y: 0, z: 0, facing: 0 }

/** What the road is doing to the bike: speed to keep after a knock (1 = untouched). */
export const bump = { keep: 1 }

/** Set when the bike must jump somewhere: a borrowed bike, the handlebar passed over, or a place picked on the map. */
export const rideFrom: { at: null | { x: number; y: number; z: number; heading: number } } = { at: null }

/** Climbing on or off behind someone: watched from the side, like getting on one's own bike. */
export const climbing = { on: false, /** Getting on or off the bike on its left (-1) or right (1) */ side: -1 }

/** How far the picture is bent like an action camera's, 0..1. */
export const lens = { bend: 0, /** How much of the blur of speed is shown, 0 to 1 */ blur: 1, /** Metres from the camera to the bike, which stays sharp */ bike: 0 }

/** Where the rider is during a fall, for the camera. */
export const fallen = { x: 0, z: 0 }

/** The passer-by close enough to talk to, if any; `engage` makes them stop and face you. */
export const nearby: { walker: null | { female: boolean; engage(): void } } = { walker: null }

/** The next turn on the way, for the bike's own screen. */
export const nav: { turn?: { type: string; metres: number } } = {}

// Fast-changing values read every frame; kept out of React state on purpose.
import { Vector3, type Object3D } from 'three'
import type { Pose } from '../shared/protocol'

/** Where the world should be detailed: the local rider, or the menu camera. */
export const focus = new Vector3()
/** Latest pose of every other rider. */
export const remotePoses = new Map<string, { pose: Pose; at: number }>()
export const myPose: Pose = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]
/** Scenery too far away to be worth drawing in the mirrors. */
export const distant = new Set<Object3D>()
export const orbit = { yaw: 0, pitch: 0.3, distance: 7 }

/** The next turn on the way, for the bike's own screen. */
export const nav: { turn?: { type: string; metres: number } } = {}

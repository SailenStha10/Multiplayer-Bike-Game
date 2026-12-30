// Shape of a rideable area, whether it is the detailed Kagbeni build or open Nepal.
import type { Network } from './network'

export interface Place {
  /** The middle of a landmark whose x and z are at the road beside it */
  toward?: [number, number]
 id: string; name: string; info: string; x: number; z: number }
export type StopKind = 'restaurant' | 'stall' | 'petrol' | 'hotel' | 'home' | 'house'
export interface Stop {
  id: string
  kind: StopKind
  name: string
  x: number
  y: number
  z: number
  /** Heading whose forward direction points from the stop back to the road */
  facing: number
  variant: number
}

export interface River { name: string; halfWidth: number; points: [number, number, number][] }

export interface Region {
  kind: 'kagbeni' | 'open'
  title: string
  net: Network
  rivers: River[]
  buildings: [number, number][][]
  places: Place[]
  /** The valley's landmarks, each at the roadside where a rider arrives */
  sights?: Place[]
  stops: Stop[]
  area: number[]
  /** Real altitude in metres at a position */
  altitude(x: number, z: number): number
}

/** A town or a landmark. */
export const placeOf = (world: Region, id: string) => world.places.find((p) => p.id === id) ?? world.sights?.find((p) => p.id === id)

/** A stop at `offset` metres to one side of a road point; side -1 is the left of travel. */
export function beside(p: number[], heading: number, side: number, offset: number, kind: StopKind, id: string, name: string, variant = 0): Stop {
  return {
    id, kind, name, variant,
    x: p[0] + Math.cos(heading) * side * offset, y: p[1], z: p[2] + Math.sin(heading) * side * offset,
    facing: heading - (side * Math.PI) / 2,
  }
}

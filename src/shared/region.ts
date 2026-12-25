// Shape of a rideable area, whether it comes from the detailed Kagbeni build or a generated journey.
export interface Road { id: string; name: string; halfWidth: number; points: [number, number, number, number][] }
export interface Place { id: string; name: string; info: string; x: number; z: number }
export type StopKind = 'restaurant' | 'stall' | 'petrol' | 'house'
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

export interface Region {
  kind: 'kagbeni' | 'journey'
  title: string
  roads: Road[]
  rivers: { halfWidth: number; points: [number, number, number][] }[]
  buildings: [number, number][][]
  places: Place[]
  stops: Stop[]
  area: number[]
  base: number
  /** Real altitude in metres at each point of the first road (journeys only) */
  altitude?: number[]
  /** Landscape type at each point of the first road (journeys only) */
  zone?: number[]
}

export const ZONES = ['Terai plains', 'Middle hills', 'High hills', 'Mountain valleys', 'High desert']

const RIGHT = (heading: number) => [Math.cos(heading), Math.sin(heading)] as const

/** A stop beside road point `i`; side -1 is the left of the direction of travel. */
export function beside(road: Road, i: number, side: number, offset: number, kind: StopKind, id: string, name: string, variant = 0): Stop {
  const n = road.points.length
  const j = Math.max(1, Math.min(n - 2, i))
  const a = road.points[j - 1], b = road.points[j + 1], p = road.points[j]
  const heading = Math.atan2(b[0] - a[0], -(b[2] - a[2]))
  const [rx, rz] = RIGHT(heading)
  return { id, kind, name, variant, x: p[0] + rx * side * offset, y: p[1], z: p[2] + rz * side * offset, facing: heading - (side * Math.PI) / 2 }
}

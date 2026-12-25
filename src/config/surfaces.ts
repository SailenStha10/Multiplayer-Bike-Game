export type Surface = 'asphalt' | 'gravel' | 'mud' | 'grass' | 'snow' | 'water'

export interface SurfaceProps {
  label: string
  /** Tyre friction coefficient for a bike with no off-road ability */
  grip: number
  /** Friction for the best off-road bike */
  offroadGrip: number
  /** Rolling resistance for a road bike; off-road tyres roll better on loose ground */
  drag: number
}

export const SURFACES: Record<Surface, SurfaceProps> = {
  asphalt: { label: 'Asphalt', grip: 1.0, offroadGrip: 0.95, drag: 0.018 },
  gravel: { label: 'Gravel', grip: 0.5, offroadGrip: 0.8, drag: 0.06 },
  mud: { label: 'Mud', grip: 0.3, offroadGrip: 0.62, drag: 0.13 },
  snow: { label: 'Snow', grip: 0.72, offroadGrip: 0.86, drag: 0.035 },
  water: { label: 'Water', grip: 0.4, offroadGrip: 0.6, drag: 0.1 },
  grass: { label: 'Rough ground', grip: 0.45, offroadGrip: 0.72, drag: 0.09 },
}

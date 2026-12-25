export type QualityName = 'low' | 'medium' | 'high'

export interface Quality {
  dpr: number
  /** Shadow map size; 0 turns shadows off */
  shadow: number
  /** Chunks nearer than this use the finest mesh */
  lod0: number
  /** Chunks nearer than this use the middle mesh */
  lod1: number
  /** Rocks, shrubs and trees are drawn within this distance */
  scatter: number
  /** Fraction of scatter items drawn */
  density: number
  normalMaps: boolean
  /** Glow and colour grading */
  effects: boolean
}

export const QUALITY: Record<QualityName, Quality> = {
  low: { dpr: 0.8, shadow: 0, lod0: 120, lod1: 260, scatter: 140, density: 0.4, normalMaps: false, effects: false },
  medium: { dpr: 1, shadow: 1024, lod0: 200, lod1: 480, scatter: 220, density: 0.65, normalMaps: true, effects: true },
  high: { dpr: 1.5, shadow: 2048, lod0: 360, lod1: 800, scatter: 420, density: 1, normalMaps: true, effects: true },
}

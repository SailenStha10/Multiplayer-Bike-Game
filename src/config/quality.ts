export type QualityName = 'low' | 'medium' | 'high' | 'ultra'

export interface Quality {
  /** Drawing resolution, in pixels per screen pixel: at least `sharp`, at most `dpr` */
  sharp: number
  dpr: number
  /** Shadow map size; 0 turns shadows off */
  shadow: number
  /** Half-width of the area that casts shadows, metres */
  shadowRange: number
  /** The same two in the Kathmandu valley, where whole streets should lie in shadow */
  cityShadow: number
  cityShadowRange: number
  /** Chunks nearer than this use the finest mesh */
  lod0: number
  /** Chunks nearer than this use the middle mesh */
  lod1: number
  /** Rocks, shrubs and trees are drawn within this distance */
  scatter: number
  /** Fraction of scatter items drawn */
  density: number
  /** Full-detail plants and grass within this distance */
  near: number
  /** Spacing of grass tufts, metres */
  grass: number
  normalMaps: boolean
  /** Glow and colour grading */
  effects: boolean
  /** Soft shading where things meet, and crisper edges */
  occlusion: boolean
  /** How many looks each pixel takes round itself for that shading */
  shade: number
  /** Anti-aliasing samples */
  samples: number
  /** Thickness of the haze */
  fog: number
  /** May the game lower the resolution by itself to stay smooth? */
  adaptive: boolean
}

export const QUALITY: Record<QualityName, Quality> = {
  low: { sharp: 0.7, dpr: 0.75, shadow: 0, shadowRange: 30, cityShadow: 0, cityShadowRange: 30, lod0: 110, lod1: 240, scatter: 110, density: 0.3, near: 22, grass: 7, normalMaps: false, effects: false, occlusion: false, shade: 7, samples: 0, fog: 0.0026, adaptive: true },
  medium: { sharp: 1, dpr: 1.15, shadow: 1024, shadowRange: 35, cityShadow: 2048, cityShadowRange: 70, lod0: 200, lod1: 480, scatter: 220, density: 0.65, near: 45, grass: 3.2, normalMaps: true, effects: true, occlusion: false, shade: 7, samples: 0, fog: 0.0016, adaptive: true },
  // Sharp enough that the difference from Ultra is hard to see on a laptop, for about half the pixels.
  high: { sharp: 1.25, dpr: 1.5, shadow: 4096, shadowRange: 60, cityShadow: 4096, cityShadowRange: 100, lod0: 320, lod1: 760, scatter: 440, density: 1, near: 110, grass: 2.2, normalMaps: true, effects: true, occlusion: true, shade: 12, samples: 0, fog: 0.001, adaptive: false },
  // Every pixel of a Retina screen: for strong graphics chips, and never chosen automatically.
  ultra: { sharp: 1.5, dpr: 2, shadow: 4096, shadowRange: 60, cityShadow: 4096, cityShadowRange: 100, lod0: 320, lod1: 760, scatter: 440, density: 1, near: 110, grass: 2.2, normalMaps: true, effects: true, occlusion: true, shade: 16, samples: 0, fog: 0.001, adaptive: false },
}

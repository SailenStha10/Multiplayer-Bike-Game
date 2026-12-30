// Ground levelled by people, which the height survey rounds off: Rani Pokhari's precinct, the terrace
// of Swayambhu's stupa, and the ponds of the valley, each with its water. Metres from the valley's middle
// and above its floor. Made by scripts/make-pools.py; scripts/blender/common.py reads the same file.
import DATA from './pads.json'

export type Ring = number[][]
export interface Pad {
  name: string; ring: Ring; level: number; blend: number
  /** Holds water, this far below its edge */ pool?: number
  /** The water's own outline, where it is smaller than the ring */ water?: Ring
}
export const PADS = DATA as Pad[]

/** The mandala island at Maitighar (way 938729525), and Rani Pokhari's forecourt on Kantipath */
export const ISLAND: Ring = [[-4408, -516], [-4414, -512], [-4418, -508], [-4422, -500], [-4423, -495], [-4420, -485], [-4416, -479], [-4409, -475], [-4398, -472], [-4388, -474], [-4381, -478], [-4376, -487], [-4373, -497], [-4368.5, -526], [-4369, -533], [-4372, -535], [-4380, -534], [-4386, -531]]
export const FORE: Ring = [[-4998, -1999], [-4983, -1999], [-4983, -1942], [-4997.5, -1942]]
export const TOWER: [number, number] = [-4745, -1958]
/** Ground drawn from a plan of its own (src/world/valley/places.ts): nothing else grows or stands here. */
export function planned(u: number, v: number, margin = 0) {
  if (u < -5010 || u > -4350 || v < -2060 || v > -420) return false
  return outside(PADS.find((p) => p.name === 'rani-pokhari')!.ring, u, v) < 1 + margin || outside(FORE, u, v) < margin || outside(ISLAND, u, v) < margin || Math.hypot(u - TOWER[0], v - TOWER[1]) < 5 + margin
}

const CELL = 128, cells = new Map<number, number[]>(), NONE: number[] = []
const key = (x: number, z: number) => (Math.floor(x / CELL) + 512) * 1024 + Math.floor(z / CELL) + 512
PADS.forEach(({ ring, blend }, n) => {
  const xs = ring.map((q) => q[0]), zs = ring.map((q) => q[1]), m = Math.max(blend, 45)
  for (let a = Math.floor((Math.min(...xs) - m) / CELL); a <= Math.floor((Math.max(...xs) + m) / CELL); a++) for (let b = Math.floor((Math.min(...zs) - m) / CELL); b <= Math.floor((Math.max(...zs) + m) / CELL); b++) {
    const k = key(a * CELL, b * CELL)
    ;(cells.get(k) ?? cells.set(k, []).get(k)!).push(n)
  }
})
export const padsNear = (x: number, z: number) => cells.get(key(x, z)) ?? NONE

/** Metres outside a ring; negative inside it. */
export function outside(ring: Ring, x: number, z: number) {
  let d = Infinity, odd = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j], [bx, bz] = ring[i], dx = bx - ax, dz = bz - az
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    d = Math.min(d, Math.hypot(x - ax - dx * t, z - az - dz * t))
    if ((az > z) !== (bz > z) && x < (dx * (z - az)) / dz + ax) odd = !odd
  }
  return odd ? -d : d
}

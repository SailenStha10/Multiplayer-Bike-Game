// What the ground of the valley is used for, from OpenStreetMap (scripts/extract-land.py): parks,
// fields, woods, school yards, parking, mapped walls and trees. Only drawn, never sent to the server.
export const LAND = ['park', 'grass', 'wood', 'field', 'pitch', 'pond', 'parking', 'riverside', 'grounds'] as const
export type Use = typeof LAND[number]
interface Raw { areas: number[][]; lines: number[][]; trees: number[]; zebras: number[]; stops: number[]; signals: number[] }
type P2 = [number, number]
type Rect = [number, number, number, number]

const CELL = 64
const key = (x: number, z: number) => Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)

let raw: Raw | null = null
export async function loadLand() {
  raw ??= await fetch('/world/valley/land.json').then((r) => (r.ok ? r.json() : null)).catch(() => null)
}

export interface Line { kind: 0 | 1 | 2 | 3; p: P2[] }
/** `x`, `z`: where the middle of the valley lies in the game. */
export function makeLand(data: Raw | null, x: number, z: number) {
  const shapes = (data?.areas ?? []).map(([kind, ...xz]) => {
    const p = new Float32Array(xz.length), box: Rect = [Infinity, Infinity, -Infinity, -Infinity]
    for (let i = 0; i < xz.length; i += 2) {
      const a = (p[i] = x + xz[i] / 10), b = (p[i + 1] = z + xz[i + 1] / 10)
      box[0] = Math.min(box[0], a); box[1] = Math.min(box[1], b); box[2] = Math.max(box[2], a); box[3] = Math.max(box[3], b)
    }
    return { use: LAND[kind], p, box }
  })
  // Smallest first in every cell: a pitch inside a park is a pitch.
  const cells = new Map<number, number[]>()
  for (let n = shapes.length - 1; n >= 0; n--) {
    const [x0, z0, x1, z1] = shapes[n].box
    for (let a = Math.floor(x0 / CELL); a <= Math.floor(x1 / CELL); a++) for (let b = Math.floor(z0 / CELL); b <= Math.floor(z1 / CELL); b++) {
      const k = a * 4096 + b
      ;(cells.get(k) ?? cells.set(k, []).get(k)!).push(n)
    }
  }
  const lines: Line[] = (data?.lines ?? []).map(([kind, ...xz]) => ({ kind: kind as Line['kind'], p: Array.from({ length: xz.length / 2 }, (_, i) => [x + xz[i * 2] / 10, z + xz[i * 2 + 1] / 10] as P2) }))
  const points = (list: number[] = []) => Array.from({ length: Math.floor(list.length / 2) }, (_, i) => [x + list[i * 2] / 10, z + list[i * 2 + 1] / 10] as P2)
  return {
    shapes, lines, trees: points(data?.trees), zebras: points(data?.zebras), signals: points(data?.signals), stops: points(data?.stops),
    /** The use of the ground here, or null where the map says nothing. */
    at(px: number, pz: number): Use | null {
      for (const n of cells.get(key(px, pz)) ?? []) {
        const { p, box, use } = shapes[n]
        if (px < box[0] || px > box[2] || pz < box[1] || pz > box[3]) continue
        let odd = false
        for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) if ((p[i + 1] > pz) !== (p[j + 1] > pz) && px < ((p[j] - p[i]) * (pz - p[i + 1])) / (p[j + 1] - p[i + 1]) + p[i]) odd = !odd
        if (odd) return use
      }
      return null
    },
  }
}
export type Land = ReturnType<typeof makeLand>
let made: Land | null = null
export const landOf = (x: number, z: number): Land => (made ??= makeLand(raw, x, z))

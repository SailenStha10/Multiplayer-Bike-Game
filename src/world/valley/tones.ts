// The colours and heights of ordinary valley buildings, shared by the blocks near and far so that
// one turns into the other without a change.
import { Color } from 'three'

const hash = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) }
const colours = (list: string[]) => list.map((c) => new Color(c))
/** Weathered brick and bare concrete mostly, as the city is from above, with a few painted fronts. */
const WALLS = colours(['#955844', '#85503f', '#a36c54', '#7a4c3e', '#c4baa6', '#b0a088', '#a8845c', '#98807a', '#b0aca2', '#85928e', '#9d8784', '#858d99'])
const OLD = colours(['#94503c', '#834534', '#a5624a', '#7a4132'])
/** Flat concrete roofs, brick terraces, red tin and tiles, and here and there blue or green sheet. */
const ROOFS = colours(['#8a857b', '#77726a', '#989185', '#625e58', '#7e6b5e', '#7a5040', '#6a3c32', '#9c968a', '#55687c', '#5a6b58'])
const TILES = colours(['#7a4535', '#6b3c30', '#84533f', '#5e3a2d', '#6d4a35'])

const pick = (list: Color[], x: number, z: number, k: number) => list[Math.floor(hash(x * k, z) * list.length)]

export const wallTone = (x: number, z: number, old: boolean) => pick(old ? OLD : WALLS, x, z, 1.7)
export const roofTone = (x: number, z: number, old: boolean) => pick(old ? TILES : ROOFS, x, z, 2.3)

/** The old brick squares and the streets round them: latitude, longitude, radius in metres */
export const OLD_TOWNS: [number, number, number][] = [[27.6727, 85.3251, 330], [27.6722, 85.4281, 420], [27.6716, 85.4374, 260], [27.7042, 85.3074, 220]]

/** Floors, where neither the map nor the survey says. */
export const guessFloors = (x: number, z: number, old: boolean) => (old ? 3 : 2 + Math.floor(hash(x, z) * 3.4))

export function heightOf(floors: number, kind: number, x: number, z: number, old: boolean) {
  const n = floors || guessFloors(x, z, old)
  return kind === 1 ? Math.max(5, n * 2.6) : 3.3 + (n - 1) * 2.9
}

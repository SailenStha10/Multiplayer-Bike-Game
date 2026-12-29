// The colours and heights of ordinary valley buildings, shared by the blocks near and far so that
// one turns into the other without a change.
import { Color } from 'three'

const hash = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) }
const colours = (list: string[]) => list.map((c) => new Color(c))
/** What city walls are: the colour seen from afar, then the surface and paint close up. Repeats are commoner. */
const LOOKS: [far: string, surface: 'brick' | 'oldbrick' | 'plaster' | 'concrete', near: string][] = [
  ['#86604f', 'brick', '#f1e4da'], ['#93705d', 'brick', '#fff0e4'], ['#7b5849', 'brick', '#e6d9cf'], ['#806256', 'oldbrick', '#f4ece6'],
  ['#cfc4aa', 'plaster', '#efe4c8'], ['#cfc4aa', 'plaster', '#ece0c4'], ['#d0cdc4', 'plaster', '#f0ede4'], ['#d0cdc4', 'plaster', '#f2f0ea'],
  ['#b3b1aa', 'plaster', '#cfcec8'], ['#a19b8e', 'concrete', '#d6d2c8'], ['#99938a', 'concrete', '#c9c5bb'],
  ['#c59a83', 'plaster', '#e3b196'], ['#c9ae74', 'plaster', '#e6c983'], ['#98abb3', 'plaster', '#afc6d0'], ['#b39f83', 'plaster', '#d2bb98'],
  ['#ba9691', 'plaster', '#dbb2ab'], ['#a0ad92', 'plaster', '#bdcbab'], ['#b08a72', 'plaster', '#cfa388'],
]
const WALLS = colours(LOOKS.map((l) => l[0]))
const OLD = colours(['#94503c', '#834534', '#a5624a', '#7a4132'])
/** Flat concrete roofs, brick terraces, red tin and tiles, and here and there blue or green sheet. */
const ROOFS = colours(['#8a857b', '#77726a', '#989185', '#625e58', '#7e6b5e', '#7a5040', '#6a3c32', '#9c968a', '#55687c', '#5a6b58'])
const TILES = colours(['#7a4535', '#6b3c30', '#84533f', '#5e3a2d', '#6d4a35'])

const pick = (list: Color[], x: number, z: number, k: number) => list[Math.floor(hash(x * k, z) * list.length)]

export const wallTone = (x: number, z: number, old: boolean) => pick(old ? OLD : WALLS, x, z, 1.7)
export const roofTone = (x: number, z: number, old: boolean) => pick(old ? TILES : ROOFS, x, z, 2.3)

/** The same choice as `wallTone`, as close up: the surface and its paint. */
export function wallLook(x: number, z: number) {
  const [, surface, paint] = LOOKS[Math.floor(hash(x * 1.7, z) * LOOKS.length)]
  return { surface, paint }
}

/** The old brick squares and the streets round them: latitude, longitude, radius in metres */
export const OLD_TOWNS: [number, number, number][] = [[27.6727, 85.3251, 330], [27.6722, 85.4281, 420], [27.6716, 85.4374, 260], [27.7042, 85.3074, 220],
  // Asan and Indrachowk, Kirtipur and Thimi: middles by eye from the map, not surveyed edges.
  [27.7072, 85.3118, 170], [27.6783, 85.2775, 260], [27.6805, 85.3875, 300]]

/** Floors, where neither the map nor the survey says. */
export const guessFloors = (x: number, z: number, old: boolean) => (old ? 3 : 2 + Math.floor(hash(x, z) * 3.4))

export function heightOf(floors: number, kind: number, x: number, z: number, old: boolean) {
  const n = floors || guessFloors(x, z, old)
  return kind === 1 ? Math.max(5, n * 2.6) : 3.3 + (n - 1) * 2.9
}

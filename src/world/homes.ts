// Newer and odder houses mixed in among the regional ones: flat-roofed villas, small modern homes,
// log cabins and the odd ruin. Fronts face local -Z, like the rest.
import { Builder, MAT, std } from '../game/builder'
import type { Building } from '../shared/nepal'
import { PANE } from './architecture'

export type Form = 'modern' | 'mini' | 'cabin' | 'ruin'

/** Which plots hold something different. Follows from the position, so everyone agrees. */
export function formOf(b: Building): Form | null {
  if (b.kind !== 'house' || b.style === 'mustang') return null
  const s = Math.sin(b.x * 12.9898 + b.z * 78.233) * 43758.5453, r = s - Math.floor(s)
  const [modern, mini, cabin, ruin] = {
    city: [0.18, 0.1, 0, 0.025], newar: [0, 0, 0, 0.025], lake: [0.18, 0.14, 0.05, 0.01], terai: [0.08, 0.14, 0.05, 0.02],
    hill: [0.07, 0.1, 0.2, 0.025], mountain: [0, 0, 0.3, 0.02],
  }[b.style]
  if (r < modern) return 'modern'
  if (r < modern + mini) return 'mini'
  if (r < modern + mini + cabin) return 'cabin'
  return r < modern + mini + cabin + ruin ? 'ruin' : null
}

const c = (hex: string, rough = 0.9) => std(hex, 0, rough)
const STONE = c('#8b8378'), CHAR = c('#2e3135'), WHITE = c('#eeebe4'), TIMBER = c('#8a5a34'), LOG = c('#6d4526'), LOGEND = c('#c29a68')
const RAIL = () => MAT.cast

function glazing(b: Builder, x: number, y: number, z: number, w: number, h: number, bars: number) {
  b.box([x, y, z], [w + 0.14, h + 0.14, 0.06], CHAR)
  b.box([x, y, z - 0.035], [w, h, 0.02], PANE)
  for (let i = 1; i < bars; i++) b.box([x - w / 2 + (w * i) / bars, y, z - 0.055], [0.05, h, 0.02], CHAR)
}
const planter = (b: Builder, x: number, y: number, z: number) => {
  b.box([x, y + 0.2, z], [0.5, 0.4, 0.5], CHAR)
  b.blob([x, y + 0.62, z], [0.62, 0.6, 0.62], c('#3f6b32'))
}

function modern(b: Builder, v: number) {
  const main = c(['#eeebe4', '#d9d4ca', '#f2efe8', '#c9ccd0'][v]), accent = c(['#8a5a34', '#4a4d52', '#b0643a', '#2f4a5c'][v])
  b.box([0, -1.2, 0], [6, 2.4, 4.8], STONE)
  // Ground floor, set back under the floor above
  b.box([-0.4, 1.5, 0.25], [4.8, 3, 4.1], main)
  glazing(b, -1.1, 1.25, -1.84, 2.6, 2.3, 4)
  b.box([1.25, 1.1, -1.83], [0.95, 2.2, 0.08], accent)
  b.box([1.55, 1.1, -1.9], [0.05, 0.5, 0.05], MAT.chrome)
  // Upper floor, cantilevered and clad
  b.box([0.3, 4.45, -0.1], [5.4, 2.8, 4.6], accent)
  b.box([-0.9, 4.45, -2.42], [2.9, 2.9, 0.08], main)
  glazing(b, -0.9, 4.4, -2.47, 2.4, 1.9, 3)
  for (let x = 0.9; x < 2.9; x += 0.19) b.box([x, 4.45, -2.46], [0.07, 2.8, 0.08], TIMBER) // timber slats
  b.box([0.3, 5.95, -0.1], [5.7, 0.2, 4.9], CHAR)
  b.box([-0.4, 3.08, -0.15], [5.6, 0.16, 4.9], CHAR)
  // Roof terrace rail, garage wall and planting
  b.box([2.45, 1.5, 0.9], [0.9, 3, 2.8], CHAR)
  for (let x = -2.3; x <= 2.9; x += 0.65) b.box([x, 6.35, -2.45], [0.04, 0.6, 0.04], RAIL())
  b.box([0.3, 6.66, -2.45], [5.4, 0.06, 0.06], RAIL())
  planter(b, -2.5, 0, -2.1)
  planter(b, 2.2, 0, -2.1)
}

function mini(b: Builder, v: number) {
  const wall = c(['#f2efe8', '#2f3338', '#dfe3da', '#e8dccb'][v]), roof = c(['#3b3f45', '#9a4c34', '#44606a', '#55504a'][v])
  const w = 4.8, d = 4.2
  b.box([0, -1.2, 0], [w + 0.3, 2.4, d + 0.3], STONE)
  b.box([0, 1.45, 0], [w, 2.9, d], wall)
  // A single steep pitch with a deep porch
  const rise = 1.4, slope = Math.hypot(w + 0.5, rise)
  b.box([0, 3.6, -0.25], [slope, 0.16, d + 1.2], roof, [0, 0, Math.atan2(rise, w + 0.5)])
  for (let i = 0; i < 5; i++) b.box([-w / 2 + 0.5 + i * 0.95, 2.95 + (i * rise) / 10, 0], [0.9, (i + 0.5) * (rise / 5.4), d - 0.05], wall)
  glazing(b, -1.05, 1.4, -d / 2 - 0.04, 2, 2.2, 3)
  b.box([1.3, 1.1, -d / 2 - 0.04], [0.95, 2.2, 0.08], TIMBER)
  glazing(b, 1.3, 2.65, -d / 2 - 0.04, 0.9, 0.4, 1)
  b.box([0, 0.06, -d / 2 - 0.6], [w, 0.12, 1.1], TIMBER) // deck
  b.rod([-w / 2 + 0.15, 0, -d / 2 - 1.05], [-w / 2 + 0.15, 2.9, -d / 2 - 1.05], 0.05, CHAR)
  planter(b, 2.1, 0, -d / 2 - 0.5)
}

function cabin(b: Builder, v: number) {
  const w = 5.2, d = 4.2, h = 2.7
  b.box([0, -1.15, 0], [w + 0.4, 2.3, d + 0.4], STONE)
  b.box([0, h / 2, 0], [w - 0.35, h, d - 0.35], c('#4a2f1b'))
  // Round logs, crossed and jutting at the corners
  for (let i = 0; i < 9; i++) {
    const y = 0.16 + i * 0.3
    for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) b.cyl([0, y, z], 0.16, w + 0.35, LOG, [0, 0, Math.PI / 2], 9)
    for (const x of [-w / 2 + 0.1, w / 2 - 0.1]) b.cyl([x, y + 0.15, 0], 0.16, d + 0.35, LOG, [Math.PI / 2, 0, 0], 9)
    for (const x of [-w / 2 - 0.08, w / 2 + 0.08]) for (const z of [-d / 2 + 0.1, d / 2 - 0.1]) b.cyl([x, y, z], 0.13, 0.03, LOGEND, [0, 0, Math.PI / 2], 9)
  }
  for (const x of [-1.5, 1.5]) {
    glazing(b, x, 1.45, -d / 2 - 0.09, 0.85, 0.8, 2)
    for (const s of [-1, 1]) b.box([x + s * 0.66, 1.45, -d / 2 - 0.12], [0.32, 0.92, 0.06], c(['#2f6b4a', '#7a2a1e', '#2b5f8a', '#8a6a2a'][v]))
  }
  b.box([0, 1.05, -d / 2 - 0.1], [1, 2.05, 0.1], TIMBER)
  // Steep shingled roof over a porch
  const rise = 1.7, half = d / 2 + 0.5, slope = Math.hypot(half, rise), a = Math.atan2(rise, half)
  const shingle = c(['#5a4632', '#3f4a3a', '#6a3a2a', '#4a4a50'][v])
  for (const s of [-1, 1]) {
    b.box([0, h + rise / 2, (s * half) / 2], [w + 0.9, 0.14, slope], shingle, [s * a, 0, 0])
    for (let k = 1; k < 7; k++) b.box([0, h + rise * (1 - k / 7) + 0.09, (s * half * k) / 7], [w + 0.92, 0.05, 0.07], c('#2f251b'), [s * a, 0, 0])
  }
  for (const s of [-1, 1]) for (let k = 0; k < 4; k++) b.box([s * (w / 2 - 0.15), h + 0.2 + k * 0.38, 0], [0.16, 0.4, d * (1 - k / 4.3)], LOG)
  b.box([1.6, h + 1.5, 0.7], [0.55, 1.5, 0.55], STONE)
  for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) b.rod([x, 0, -d / 2 - 0.55], [x, h - 0.1, -d / 2 - 0.55], 0.09, LOG)
  for (let i = 0; i < 10; i++) b.cyl([-w / 2 - 0.45, 0.14 + Math.floor(i / 4) * 0.22, -0.7 + (i % 4) * 0.24], 0.11, 0.5, LOG, [0, 0, Math.PI / 2], 8)
}

/** A storm- or quake-broken house: jagged walls, a slumped floor and rubble. */
function ruin(b: Builder, v: number) {
  const brick = c('#9c4a32'), mortar = c('#b7ab97')
  const w = 5.4, d = 4.4
  b.box([0, -1.2, 0], [w + 0.3, 2.4, d + 0.3], STONE)
  const jag = (i: number, k: number) => { const s = Math.sin(i * 7.3 + k * 3.1 + v) * 9137.3; return s - Math.floor(s) }
  for (let i = 0; i < 9; i++) {
    const x = -w / 2 + 0.3 + i * 0.6
    b.box([x, (0.8 + jag(i, 1) * 3.4) / 2, d / 2 - 0.15], [0.6, 0.8 + jag(i, 1) * 3.4, 0.3], i % 4 === 3 ? mortar : brick)
    if (i < 3 || i > 5) b.box([x, (0.3 + jag(i, 2) * 2.2) / 2, -d / 2 + 0.15], [0.6, 0.3 + jag(i, 2) * 2.2, 0.3], brick)
  }
  for (let i = 0; i < 6; i++) for (const s of [-1, 1]) {
    const h = 0.5 + jag(i, s + 3) * 2.8
    b.box([s * (w / 2 - 0.15), h / 2, -d / 2 + 0.5 + i * 0.68], [0.3, h, 0.68], brick)
  }
  b.box([0.5, 1.3, 0.7], [3.4, 0.22, 2.4], c('#8d8a83'), [0.34, 0.1, -0.22]) // fallen slab
  for (let i = 0; i < 34; i++) b.box([jag(i, 5) * w - w / 2, 0.12 + jag(i, 6) * 0.3, jag(i, 7) * (d + 1) - d / 2 - 1], [0.15 + jag(i, 8) * 0.45, 0.12 + jag(i, 9) * 0.25, 0.2 + jag(i, 4) * 0.3], i % 3 ? brick : mortar, [jag(i, 1), jag(i, 2) * 6, jag(i, 3)])
  for (let i = 0; i < 5; i++) b.rod([-2 + i, 1.6 + jag(i, 2), d / 2 - 0.2], [-1.6 + i * 0.8, 2.6 + jag(i, 4), -0.2], 0.05, c('#4a3421'))
}

export function buildHome(b: Builder, form: Form, variant: number) {
  ;({ modern, mini, cabin, ruin })[form](b, variant)
}

/** Small things that make an ordinary house look lived in. */
export function trimmings(b: Builder, variant: number) {
  b.rod([2.95, 0, -2.36], [2.95, 2.8, -2.36], 0.05, MAT.cast) // drainpipe
  b.box([-2.62, 1.5, -2.45], [0.34, 0.46, 0.12], c('#7c8288', 0.5)) // meter box
  for (let i = 0; i < 2 + (variant % 3); i++) {
    const x = -2.6 + i * 0.36
    b.cyl([x, 0.14, -2.75], 0.13, 0.28, c('#a4593a'), [0, 0, 0], 8)
    b.blob([x, 0.38, -2.75], [0.3, 0.28, 0.3], c(i % 2 ? '#3f7a35' : '#c2416b'))
  }
  if (variant % 2) b.box([2.2, 0.42, -2.8], [1.1, 0.07, 0.35], c('#6e4a2c'))
  if (variant === 2) b.box([1.6, 0.22, -2.8], [0.08, 0.4, 0.3], c('#6e4a2c'))
}

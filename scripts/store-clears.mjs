// Ground taken by the stores, malls and the parliament at New Baneshwor (stores.ts, icc.ts), as rings in
// metres from the valley's middle: the far city leaves it bare, as it does under the modelled monuments.
import { readFileSync } from 'node:fs'

const turned = (at, angle, corners) => corners.map(([u, v]) => [at[0] + u * Math.cos(angle) - v * Math.sin(angle), at[1] + u * Math.sin(angle) + v * Math.cos(angle)])
const box = ([x, z], r) => [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]
const stores = JSON.parse(readFileSync('src/world/valley/stores.json', 'utf8'))
/** The terminal and platform roofs of the bus parks (busparks.ts). */
const parks = JSON.parse(readFileSync('src/world/valley/busparks.json', 'utf8'))
/** The hall with its plaza, and its south gate: the same rectangles as `hallGround` in icc.ts. */
const hall = [[[-70, -87], [70, -87], [70, 14], [-70, 14]], [[-80, 0], [80, 0], [66, 70], [36, 100], [36, 134], [-40, 134], [-40, 100], [-66, 70]]]
export const storeClears = [
  ...stores.flatMap((s) => [s.ring, turned(s.at, s.angle, [[s.lot[0], -1], [s.lot[1], -1], [s.lot[1], s.lot[2]], [s.lot[0], s.lot[2]]]), ...s.gone.map((g) => box(g, 3))]),
  ...parks.flatMap((p) => [...p.halls, ...p.roofs]),
  ...hall.map((ring) => turned([-2724.8, 71.3], 0.152, ring)),
]

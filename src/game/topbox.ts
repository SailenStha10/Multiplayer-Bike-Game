// A hard top box: moulded shell, painted lid, lock, hinges, reflectors, a pad for the passenger's back, and its rack.
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Material } from 'three'
import { MAT, std, type Builder, type V3 } from './builder'

/** `y` is the height of its floor, `z` its middle, and `frame` where the rack is bolted to the bike. */
export function topBox(b: Builder, y: number, z: number, paint: Material, frame: V3[]) {
  const block = (at: V3, size: V3, r: number, mat: Material, tilt = 0) => b.add(new RoundedBoxGeometry(...size, 4, r), mat, at, [tilt, 0, 0])
  const red = std('#b3120f', 0.1, 0.18, { emissive: '#3a0200' }), steel = MAT.alloy
  // Shell: a foot, the tub, and a stepped waist under the lid.
  block([0, y + 0.018, z], [0.3, 0.036, 0.27], 0.014, MAT.black)
  block([0, y + 0.1, z], [0.42, 0.165, 0.37], 0.05, MAT.plastic)
  block([0, y + 0.165, z], [0.452, 0.05, 0.4], 0.022, MAT.plastic)
  // Lid: a rubber seal, the painted dome, and a raised panel with a carrying rail.
  block([0, y + 0.193, z], [0.444, 0.012, 0.392], 0.005, MAT.rubber)
  block([0, y + 0.236, z], [0.456, 0.085, 0.404], 0.04, paint)
  block([0, y + 0.275, z + 0.005], [0.35, 0.03, 0.29], 0.014, paint)
  block([0, y + 0.289, z + 0.005], [0.25, 0.01, 0.2], 0.004, MAT.black)
  for (const s of [-1, 1]) {
    b.tube([[s * 0.15, y + 0.283, z - 0.11], [s * 0.15, y + 0.312, z - 0.09], [s * 0.15, y + 0.312, z + 0.09], [s * 0.15, y + 0.283, z + 0.11]], 0.006, MAT.chrome)
    // Ribs along the sides, and hinges at the front edge.
    for (const k of [0, 1, 2]) block([s * 0.208, y + 0.07 + k * 0.03, z], [0.012, 0.01, 0.25], 0.004, MAT.black)
    b.rod([s * 0.13 - 0.03, y + 0.193, z - 0.204], [s * 0.13 + 0.03, y + 0.193, z - 0.204], 0.008, steel)
    // Wrap-round reflectors at the back corners.
    block([s * 0.165, y + 0.165, z + 0.196], [0.1, 0.036, 0.018], 0.007, red)
    block([s * 0.222, y + 0.165, z + 0.15], [0.016, 0.036, 0.09], 0.006, red)
    // Screws that hold the shell to its plate.
    b.cyl([s * 0.15, y + 0.04, z + 0.136], 0.008, 0.006, steel, [Math.PI / 2, 0, 0], 8)
  }
  // Latch with its key barrel, and a handle under it.
  block([0, y + 0.178, z + 0.202], [0.1, 0.075, 0.02], 0.008, MAT.black)
  b.cyl([0, y + 0.19, z + 0.214], 0.013, 0.008, MAT.chrome, [Math.PI / 2, 0, 0], 24)
  b.box([0, y + 0.19, z + 0.2185], [0.002, 0.012, 0.002], MAT.black)
  b.tube([[-0.05, y + 0.1, z + 0.18], [-0.045, y + 0.09, z + 0.212], [0.045, y + 0.09, z + 0.212], [0.05, y + 0.1, z + 0.18]], 0.008, MAT.black)
  // The passenger leans on this.
  block([0, y + 0.13, z - 0.2], [0.3, 0.13, 0.04], 0.018, MAT.leather, -0.06)
  // Rack: a tubular hoop with cross bars, a plate, and stays down to the bike.
  const hoop: V3[] = [[-0.11, y - 0.012, z - 0.2], [-0.125, y - 0.012, z + 0.06], [-0.1, y - 0.012, z + 0.16], [0, y - 0.012, z + 0.18], [0.1, y - 0.012, z + 0.16], [0.125, y - 0.012, z + 0.06], [0.11, y - 0.012, z - 0.2]]
  b.tube(hoop, 0.009, MAT.chrome)
  for (const d of [-0.14, -0.02, 0.1]) b.rod([-0.12, y - 0.012, z + d], [0.12, y - 0.012, z + d], 0.007, MAT.chrome)
  b.box([0, y - 0.002, z - 0.02], [0.2, 0.004, 0.24], MAT.black)
  for (const [x, fy, fz] of frame) for (const s of [-1, 1]) {
    const at = Math.max(z - 0.18, Math.min(z + 0.06, fz + 0.06))
    b.rod([s * x, fy, fz], [s * 0.118, y - 0.012, at], 0.008, MAT.chrome)
    b.blob([s * x, fy, fz], [0.022, 0.022, 0.022], MAT.black)
  }
}

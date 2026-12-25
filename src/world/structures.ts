// Roadside buildings. Each is modelled with its front toward local -Z (the road).
import { CanvasTexture, DoubleSide, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three'
import { Builder, lacquer, MAT, std, type V3 } from '../game/builder'
import type { Stop } from '../shared/region'

/** Solid boxes for physics: [centre, half extents] in the stop's local space. */
export const SOLIDS: Record<Stop['kind'], [V3, V3][]> = {
  restaurant: [[[0, 1.6, 2.85], [3.6, 1.6, 1.65]], [[0.6, 0.55, 0.55], [1.5, 0.55, 0.25]], ...[-4.6, -3.1, -1.6, 3, 4.5].map((x): [V3, V3] => [[x, 0.36, -1.05], [0.55, 0.36, 0.35]])],
  stall: [[[0, 0.55, 0.6], [1.2, 0.55, 0.6]]],
  petrol: [[[-1.6, 0.8, -0.6], [0.35, 0.8, 0.25]], [[1.6, 0.8, -0.6], [0.35, 0.8, 0.25]], [[0, 1.3, 3.2], [2, 1.3, 1.2]]],
  house: [[[0, 2, 0], [3, 2, 2.4]]],
  // Four walls with a doorway, and the bed
  home: [[[0, 1.35, 2.7], [3.1, 1.35, 0.1]], [[-3, 1.35, 0], [0.1, 1.35, 2.7]], [[3, 1.35, 0], [0.1, 1.35, 2.7]], [[-1.95, 1.35, -2.7], [1.15, 1.35, 0.1]], [[1.95, 1.35, -2.7], [1.15, 1.35, 0.1]], [[-2.05, 0.3, 1.45], [0.75, 0.3, 1.05]]],
  // Upper floors, then the walls, doorway, desk and beds of the ground floor
  hotel: [[[0, 7.6, 4.6], [8, 4.4, 3]], [[0, 1.6, 7.5], [8, 1.6, 0.1]], [[-7.9, 1.6, 4.6], [0.1, 1.6, 3]], [[7.9, 1.6, 4.6], [0.1, 1.6, 3]], [[-4.7, 1.6, 1.7], [3.3, 1.6, 0.1]], [[4.7, 1.6, 1.7], [3.3, 1.6, 0.1]], [[0, 0.55, 6.3], [1.6, 0.55, 0.35]], ...[-6.4, -4.2, 4.2, 6.4].map((x): [V3, V3] => [[x, 0.3, 6.2], [0.7, 0.3, 1.05]]), [[-7.6, 1, -1.5], [0.5, 1, 0.5]], [[7.6, 1, -1.5], [0.5, 1, 0.5]]],
}
/** The hotel's front door, where a guest checks in. */
export const DOOR: V3 = [0, 0, 0.6]
/** Where a customer stands to order or fill up, and where they sit, in local space. */
export const COUNTER: V3 = [0.6, 0, -0.1]
/** Restaurant tables; each has a stool on both sides. */
const TABLES = [-4.6, -3.1, -1.6, 3, 4.5]
const TABLE_Z = -0.6
/** A seat for every rider: x, z and whether they sit with their back to the building. */
export const SEATS: Record<'restaurant' | 'stall', [number, number, 0 | 1][]> = {
  restaurant: [...TABLES.map((x): [number, number, 0 | 1] => [x, TABLE_Z, 0]), ...TABLES.map((x): [number, number, 0 | 1] => [x, TABLE_Z - 0.9, 1])],
  stall: [[-1.6, -0.2, 0], [1.6, -0.2, 0], [-0.8, -0.9, 0], [0.8, -0.9, 0], [-2.2, -1, 0], [2.2, -1, 0], [-1.5, -1.8, 0], [0, -1.8, 0], [1.5, -1.8, 0], [0, -0.9, 0]],
}
export const PUMP: V3 = [0, 0, -0.9]

function sign(title: string, sub: string, background: string, width: number): Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 128
  const g = canvas.getContext('2d')!
  g.fillStyle = background
  g.fillRect(0, 0, 512, 128)
  g.strokeStyle = '#f6e7b4'
  g.lineWidth = 6
  g.strokeRect(6, 6, 500, 116)
  g.textAlign = 'center'
  g.fillStyle = '#fff'
  g.font = '700 46px system-ui'
  g.fillText(title, 256, 58, 480)
  g.font = '32px system-ui'
  g.fillStyle = '#f6e7b4'
  g.fillText(sub, 256, 102, 480)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  const mesh = new Mesh(new PlaneGeometry(width, width / 4), new MeshStandardMaterial({ map, roughness: 0.7, side: DoubleSide }))
  mesh.rotation.y = Math.PI
  return mesh
}

const WOOD = std('#6e4a2c', 0, 0.8)
const WHITE = std('#eee8da', 0, 0.9)
const STONE = std('#8d857a', 0, 0.95)
const BRICK = std('#a65f46', 0, 0.95)
const MUD = std('#c9a57c', 0, 0.95)
const OCHRE = std('#8d3324', 0, 0.85)
const GLASS = std('#22303c', 0.7, 0.15)
const TIN = std('#4f7f8a', 0.6, 0.45)
const RUST = std('#9b4a35', 0.5, 0.55)
const SLATE = std('#4b4f57', 0.2, 0.8)
const GOLDISH = std('#c9a14a', 0.8, 0.35)

function pad(b: Builder, width: number, front: number, back: number) {
  // Deep enough to stay grounded on a slope; top sits level with the road.
  b.box([0, -1.55, (front + back) / 2], [width, 3, back - front], STONE)
  b.box([0, -0.035, (front + back) / 2], [width - 0.3, 0.04, back - front - 0.3], std('#9c9486', 0, 1))
}

function windows(b: Builder, y: number, z: number, xs: number[]) {
  for (const x of xs) {
    b.box([x, y, z], [0.95, 1.05, 0.08], WOOD)
    b.box([x, y, z - 0.05], [0.75, 0.85, 0.02], GLASS)
    b.box([x, y, z - 0.065], [0.04, 0.85, 0.01], WOOD)
    b.box([x, y - 0.6, z - 0.08], [1.15, 0.08, 0.18], WOOD)
  }
}

function gableRoof(b: Builder, y: number, z: number, width: number, depth: number, mat: ReturnType<typeof std>) {
  const rise = depth * 0.22
  const slope = Math.hypot(depth / 2, rise), angle = Math.atan2(rise, depth / 2)
  for (const s of [-1, 1]) {
    b.box([0, y + rise / 2, z + (s * depth) / 4], [width, 0.07, slope + 0.15], mat, [s * angle, 0, 0])
    for (let x = -width / 2 + 0.2; x < width / 2; x += 0.45) b.box([x, y + rise / 2 + 0.05, z + (s * depth) / 4], [0.07, 0.04, slope + 0.15], mat, [s * angle, 0, 0])
  }
  b.box([0, y + rise + 0.03, z], [width, 0.08, 0.18], mat)
}

function table(b: Builder, x: number, z: number) {
  b.box([x, 0.73, z - 0.45], [1.1, 0.06, 0.7], WOOD)
  for (const sx of [-0.48, 0.48]) for (const sz of [-0.28, 0.28]) b.rod([x + sx, 0, z - 0.45 + sz], [x + sx, 0.72, z - 0.45 + sz], 0.03, WOOD)
  b.cyl([x, 0.47, z + 0.05], 0.2, 0.06, std('#b3202c', 0, 0.6), [0, 0, 0])
  b.rod([x, 0, z + 0.05], [x, 0.45, z + 0.05], 0.035, MAT.black)
  b.cyl([x, 0.47, z - 0.95], 0.2, 0.06, std('#b3202c', 0, 0.6), [0, 0, 0])
  b.rod([x, 0, z - 0.95], [x, 0.45, z - 0.95], 0.035, MAT.black)
  b.cyl([x + 0.35, 0.82, z - 0.55], 0.04, 0.12, std('#d8d8d8', 0.9, 0.3), [0, 0, 0])
}

export function buildStop(stop: Stop): Group {
  const b = new Builder()
  const group = new Group()
  const place = (mesh: Mesh, x: number, y: number, z: number) => {
    mesh.position.set(x, y, z)
    group.add(mesh)
  }

  if (stop.kind === 'restaurant') {
    const wall = [WHITE, MUD, BRICK][stop.variant]
    pad(b, 12, -5.4, 4.8)
    b.box([0, 1.6, 2.85], [7.2, 3.2, 3.3], wall)
    b.box([0, 3.3, 2.85], [7.5, 0.22, 3.6], OCHRE)
    gableRoof(b, 3.45, 2.85, 7.8, 4, [TIN, RUST, SLATE][stop.variant])
    b.box([-1.7, 1.05, 1.17], [1.15, 2.1, 0.08], WOOD)
    b.box([-1.7, 1.05, 1.12], [0.9, 1.9, 0.03], GLASS)
    windows(b, 1.7, 1.18, [0, 1.7, 3])
    // Awning on posts, counter with pots, tables
    b.box([0, 2.55, 0.25], [7.4, 0.07, 1.9], [RUST, TIN, OCHRE][stop.variant], [-0.16, 0, 0])
    for (const x of [-3.6, 3.6]) b.rod([x, 0, -0.6], [x, 2.42, -0.6], 0.06, WOOD)
    b.box([0.6, 0.55, 0.55], [3, 1.1, 0.5], WOOD)
    b.box([0.6, 1.13, 0.55], [3.15, 0.07, 0.65], std('#3b3b3f', 0.6, 0.3))
    for (const x of [-0.4, 0.3, 1.1]) {
      b.cyl([x, 1.3, 0.55], 0.19, 0.26, MAT.alloy, [0, 0, 0])
      b.blob([x, 1.45, 0.55], [0.4, 0.1, 0.4], MAT.chrome)
    }
    for (let i = 0; i < 5; i++) b.cyl([1.55 + (i % 3) * 0.13, 1.25 + Math.floor(i / 3) * 0.16, 0.55], 0.05, 0.15, lacquer(['#c0392b', '#e8b12d', '#2e7d32'][i % 3]), [0, 0, 0])
    for (const x of TABLES) table(b, x, TABLE_Z)
    for (const x of [-5.6, 5.6]) {
      b.cyl([x, 0.25, -0.2], 0.28, 0.5, std('#a2502f', 0, 0.9), [0, 0, 0])
      b.blob([x, 0.8, -0.2], [0.8, 0.75, 0.8], std('#3f6b32', 0, 0.9))
    }
    place(sign(stop.name, 'भोजनालय · Khana · Chiya', '#7d2a1c', 5.4), 0, 3.05, 1.0)
  } else if (stop.kind === 'stall') {
    pad(b, 5, -5.4, 2.2)
    b.box([0, 0.55, 0.6], [2.4, 1.1, 1.2], [std('#2e7d6b', 0.2, 0.6), std('#2b5f9e', 0.2, 0.6), WOOD][stop.variant])
    b.box([0, 1.13, 0.6], [2.6, 0.07, 1.35], WOOD)
    for (const x of [-1.2, 1.2]) for (const z of [0.05, 1.2]) b.rod([x, 1.1, z], [x, 2.35, z], 0.035, MAT.alloy)
    for (let i = 0; i < 8; i++) b.box([-1.22 + i * 0.35, 2.42, 0.45], [0.35, 0.05, 1.9], i % 2 ? WHITE : std('#c0392b', 0, 0.7), [-0.18, 0, 0])
    b.cyl([-0.6, 1.33, 0.5], 0.17, 0.3, MAT.chrome, [0, 0, 0])
    b.tube([[-0.45, 1.3, 0.5], [-0.32, 1.42, 0.5], [-0.3, 1.5, 0.5]], 0.022, MAT.chrome)
    for (let i = 0; i < 6; i++) b.cyl([0.05 + (i % 3) * 0.14, 1.23, 0.35 + Math.floor(i / 3) * 0.16], 0.045, 0.1, std('#f1ede4', 0, 0.4), [0, 0, 0])
    for (const x of [0.65, 0.95]) {
      b.cyl([x, 1.34, 0.65], 0.12, 0.34, std('#cfe3ea', 0.2, 0.1, { transparent: true, opacity: 0.45 }), [0, 0, 0])
      b.blob([x, 1.26, 0.65], [0.2, 0.18, 0.2], std('#d69a48', 0, 0.8))
    }
    for (const [x, z] of SEATS.stall) {
      b.box([x, 0.45, z], [0.4, 0.06, 0.4], WOOD)
      b.rod([x, 0, z], [x, 0.43, z], 0.05, WOOD)
    }
    place(sign(stop.name, 'चिया · Tea & snacks', '#1f5f50', 2.6), 0, 2.75, -0.25)
  } else if (stop.kind === 'petrol') {
    pad(b, 12, -5.4, 4.8)
    for (const x of [-3.4, 3.4]) b.box([x, 2.1, -0.6], [0.28, 4.2, 0.28], WHITE)
    b.box([0, 4.35, -0.6], [8.6, 0.45, 4], WHITE)
    b.box([0, 4.35, -2.62], [8.62, 0.36, 0.05], lacquer('#c4201d'))
    for (const x of [-1.6, 1.6]) {
      b.box([x, 0.08, -0.6], [1.1, 0.16, 0.8], STONE)
      b.box([x, 0.88, -0.6], [0.7, 1.45, 0.45], lacquer('#c4201d'))
      b.box([x, 1.68, -0.6], [0.76, 0.18, 0.5], WHITE)
      b.box([x, 1.25, -0.835], [0.44, 0.3, 0.02], std('#0b1b12', 0.2, 0.3, { emissive: '#1d6b3a' }))
      b.tube([[x + 0.36, 1.2, -0.6], [x + 0.62, 0.55, -0.7], [x + 0.52, 0.45, -0.85], [x + 0.38, 0.95, -0.85]], 0.028, MAT.rubber)
      b.box([x + 0.38, 1.02, -0.85], [0.09, 0.16, 0.09], MAT.black)
      for (const s of [-1, 1]) b.rod([x + s * 0.7, 0, -0.6], [x + s * 0.7, 0.6, -0.6], 0.05, std('#e8b12d', 0.3, 0.5))
    }
    b.box([0, 1.3, 3.2], [4, 2.6, 2.4], WHITE)
    b.box([0, 2.68, 3.2], [4.3, 0.18, 2.7], OCHRE)
    windows(b, 1.5, 1.95, [-1, 1])
    place(sign(stop.name, 'पेट्रोल · Petrol · डिजेल', '#a3150f', 5.2), 0, 4.95, -2.6)
    const price = sign('Rs 170 / L', 'Petrol', '#123c6b', 1.8)
    place(price, -5.2, 2, -3.2)
    b.rod([-5.2, 0, -3.18], [-5.2, 1.8, -3.18], 0.07, MAT.alloy)
  } else if (stop.kind === 'home') {
    const wall = [WHITE, MUD, std('#e6d3a8', 0, 0.9)][stop.variant]
    // Ground and floor
    b.box([0, -1.55, -0.6], [7.4, 3, 8.4], STONE)
    b.box([0, -0.03, 0], [5.9, 0.05, 5.3], std('#8a6a48', 0, 0.85))
    b.box([0, -0.03, -3.9], [2, 0.04, 2.2], std('#9c9486', 0, 1))
    for (const [x, z, w, d] of [[0, 2.7, 6.2, 0.2], [-3, 0, 0.2, 5.6], [3, 0, 0.2, 5.6], [-1.95, -2.7, 2.3, 0.2], [1.95, -2.7, 2.3, 0.2]]) b.box([x, 1.35, z], [w, 2.7, d], wall)
    b.box([0, 2.5, -2.7], [1.6, 0.4, 0.2], wall)
    for (const x of [-0.84, 0.84]) b.box([x, 1.15, -2.7], [0.1, 2.3, 0.26], WOOD)
    b.box([-1.3, 1.1, -2.25], [0.08, 2.2, 0.8], WOOD) // the door, standing open
    for (const x of [-1.95, 1.95]) windows(b, 1.5, -2.83, [x])
    // Bed, table and stool, shelf and rug
    b.box([-2.05, 0.25, 1.45], [1.5, 0.5, 2.1], WOOD)
    b.box([-2.05, 0.56, 1.35], [1.4, 0.14, 1.85], std(['#6b3a78', '#2f5d7a', '#3f6b4a'][stop.variant], 0, 0.95))
    b.box([-2.05, 0.68, 2.2], [0.9, 0.14, 0.38], WHITE)
    b.box([2.1, 0.72, 1.7], [1.1, 0.07, 0.8], WOOD)
    for (const x of [1.65, 2.55]) for (const z of [1.4, 2]) b.rod([x, 0, z], [x, 0.7, z], 0.035, WOOD)
    b.cyl([2.1, 0.86, 1.7], 0.07, 0.18, MAT.chrome, [0, 0, 0])
    b.cyl([2.1, 0.45, 0.95], 0.24, 0.07, WOOD, [0, 0, 0])
    b.box([0.2, 1.7, 2.55], [1.6, 0.06, 0.25], WOOD)
    for (let i = 0; i < 6; i++) b.box([-0.45 + i * 0.25, 1.88, 2.55], [0.12, 0.3, 0.16], lacquer(['#c0392b', '#e8b12d', '#2e7d32'][i % 3]))
    b.box([0.4, 0.005, -0.2], [2.2, 0.01, 1.6], std('#3f6f86', 0, 1))
  } else if (stop.kind === 'hotel') {
    const wall = [WHITE, std('#e3c9a0', 0, 0.9), std('#b5553f', 0, 0.9)][stop.variant]
    const roof = [OCHRE, TIN, SLATE][stop.variant]
    pad(b, 20, -8, 8)
    b.box([0, 7.6, 4.6], [16, 8.8, 6], wall)
    // The ground floor: lobby, reception and beds
    for (const [x, z, w, d] of [[0, 7.5, 16, 0.2], [-7.9, 4.6, 0.2, 6], [7.9, 4.6, 0.2, 6], [-4.7, 1.7, 6.6, 0.2], [4.7, 1.7, 6.6, 0.2]]) b.box([x, 1.6, z], [w, 3.2, d], wall)
    b.box([0, 2.85, 1.7], [2.8, 0.7, 0.2], wall)
    b.box([0, -0.02, 4.6], [15.8, 0.04, 5.8], std('#7d5a3c', 0, 0.7))
    b.box([0, 3.17, 4.6], [15.8, 0.04, 5.8], std('#efe6d2', 0, 0.95))
    b.box([0, 0.01, 3.8], [2.6, 0.02, 4], std('#2f4f73', 0, 0.95))
    b.box([0, 0.55, 6.3], [3.2, 1.1, 0.7], WOOD)
    b.box([0, 1.13, 6.3], [3.4, 0.07, 0.85], GOLDISH)
    b.box([0, 2.2, 7.36], [2.2, 0.9, 0.06], std('#1d2f5e', 0, 0.6))
    for (const x of [-6.4, -4.2, 4.2, 6.4]) {
      b.box([x, 0.25, 6.2], [1.4, 0.5, 2.1], WOOD)
      b.box([x, 0.55, 6.05], [1.3, 0.14, 1.8], std('#2f5d7a', 0, 0.95))
      b.box([x, 0.68, 6.95], [0.85, 0.14, 0.36], WHITE)
      b.box([x + 0.95, 0.3, 7.1], [0.35, 0.6, 0.35], WOOD)
      b.blob([x + 0.95, 0.75, 7.1], [0.24, 0.24, 0.24], std('#ffe9b0', 0, 0.6, { emissive: '#8a6a20' }))
    }
    for (const x of [-5.6, 5.6]) {
      // Sofas and a low table by the door
      b.box([x, 0.3, 2.6], [2.2, 0.35, 0.75], std('#6b3a78', 0, 0.95))
      b.box([x, 0.72, 2.28], [2.2, 0.6, 0.2], std('#6b3a78', 0, 0.95))
      b.box([x, 0.4, 3.7], [1.1, 0.07, 0.6], WOOD)
      b.rod([x, 0, 3.7], [x, 0.37, 3.7], 0.07, WOOD)
    }
    for (let floor = 0; floor < 4; floor++) {
      const y = 1.6 + floor * 2.8
      for (const x of [-6.2, -3.7, 3.7, 6.2]) windows(b, y + 0.2, 1.57, [x])
      if (floor) {
        windows(b, y + 0.2, 1.57, [-1.2, 1.2])
        b.box([0, y - 1.15, 1.2], [16.2, 0.14, 0.9], STONE)
        for (let x = -7.9; x <= 7.9; x += 0.45) b.rod([x, y - 1.1, 0.8], [x, y - 0.35, 0.8], 0.02, MAT.alloy)
        b.box([0, y - 0.33, 0.8], [16.1, 0.06, 0.07], WOOD)
      }
    }
    b.box([0, 12.15, 4.6], [16.6, 0.35, 6.6], roof)
    gableRoof(b, 12.3, 4.6, 17, 7, roof)
    // Entrance: porch, glass doors, steps and potted palms
    b.box([0, 2.95, 0], [6, 0.3, 3.4], roof)
    for (const x of [-2.8, 2.8]) b.box([x, 1.4, -1.5], [0.34, 2.8, 0.34], WHITE)
    for (const x of [-1.45, 1.45]) b.box([x, 1.25, 1.55], [0.12, 2.5, 0.3], GOLDISH) // the doors stand open
    b.box([0, 0.04, -0.2], [5.6, 0.08, 3], std('#8c2f2a', 0, 0.95))
    for (const x of [-7.6, 7.6]) {
      b.cyl([x, 0.45, -1.5], 0.45, 0.9, std('#a2502f', 0, 0.9), [0, 0, 0])
      b.blob([x, 1.55, -1.5], [1.2, 1.5, 1.2], std('#3f6b32', 0, 0.9))
    }
    place(sign(stop.name, 'होटल · Hotel · Rooms', '#1d2f5e', 8), 0, 3.85, -1.72)
  } else {
    const style = stop.variant
    const wall = [WHITE, MUD, STONE, BRICK][style % 4]
    b.box([0, -1.2, 0], [6.2, 2.5, 5], STONE)
    b.box([0, 1.4, 0], [6, 2.8, 4.6], wall)
    windows(b, 1.35, -2.31, [-2, 2])
    b.box([0, 1.0, -2.31], [1, 2, 0.08], WOOD)
    if (style === 1) {
      b.box([0, 2.95, 0], [6.3, 0.28, 4.9], OCHRE)
      b.box([0, 3.2, 0], [6.2, 0.25, 4.8], std('#5d4730', 0, 1)) // firewood parapet
    } else {
      b.box([0, 4, 0.1], [5.8, 2.4, 4.3], style === 2 ? WHITE : wall)
      windows(b, 3.9, -2.06, [-1.8, 0, 1.8])
      b.box([0, 2.85, -2.35], [6.2, 0.12, 0.8], WOOD)
      for (let x = -3; x <= 3; x += 0.5) b.rod([x, 2.9, -2.7], [x, 3.5, -2.7], 0.025, WOOD)
      b.box([0, 3.52, -2.7], [6.1, 0.07, 0.08], WOOD)
      gableRoof(b, 5.2, 0.1, 6.6, 5.2, [TIN, SLATE, RUST][style % 3])
    }
  }
  group.add(b.build())
  return group
}

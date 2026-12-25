// The cars, buses and trucks of a Nepali highway, built in code. Fronts face local -Z.
import { Group } from 'three'
import { Builder, lacquer, MAT, std, type Ring, type V3 } from '../game/builder'

export type VehicleKind = 'car' | 'bus' | 'truck' | 'motorbike'
export interface Vehicle { group: Group; wheels: Group[]; radius: number }
/** [half width, half height, half length] */
export const SIZE: Record<VehicleKind, V3> = { car: [0.82, 0.75, 1.95], bus: [1.18, 1.45, 4.1], truck: [1.16, 1.4, 3.5], motorbike: [0.36, 0.8, 1] }

const glass = std('#1c2b38', 0.7, 0.08)
const paint = ['#c42b2b', '#e7e9ec', '#1f4f9c', '#3b3f45', '#d98c1f', '#2f7d5b']

function wheel(radius: number, width: number) {
  const b = new Builder()
  b.cyl([0, 0, 0], radius, width, MAT.rubber)
  b.cyl([0, 0, 0], radius * 0.58, width + 0.02, MAT.alloy)
  for (let i = 0; i < 5; i++) b.box([0, Math.cos(i * 1.257) * radius * 0.3, Math.sin(i * 1.257) * radius * 0.3], [width + 0.04, 0.08, 0.08], MAT.black)
  return b.build()
}

function car(b: Builder, v: number) {
  const body = lacquer(paint[v % paint.length])
  const shell = (rings: Ring[], mat = body) => b.shell(rings, mat)
  shell([
    { p: [0, 0.55, -1.95], w: 0.55, h: 0.18, n: 4 }, { p: [0, 0.62, -1.7], w: 0.8, h: 0.27, n: 4 }, { p: [0, 0.68, -0.8], w: 0.83, h: 0.32, n: 5 },
    { p: [0, 0.7, 0.9], w: 0.83, h: 0.34, n: 5 }, { p: [0, 0.68, 1.75], w: 0.8, h: 0.33, n: 4 }, { p: [0, 0.62, 1.95], w: 0.6, h: 0.22, n: 3 },
  ])
  shell([
    { p: [0, 0.95, -0.85], w: 0.7, h: 0.05 }, { p: [0, 1.2, -0.35], w: 0.72, h: 0.3, n: 4 }, { p: [0, 1.24, 0.6], w: 0.73, h: 0.33, n: 4 },
    { p: [0, 1.15, 1.35], w: 0.7, h: 0.22, n: 3 }, { p: [0, 0.95, 1.7], w: 0.62, h: 0.04 },
  ], glass)
  b.box([0, 1.54, 0.3], [1.32, 0.07, 1.15], body)
  for (const z of [-0.2, 0.5]) for (const x of [-0.735, 0.735]) b.box([x, 1.22, z], [0.03, 0.55, 0.09], body)
  for (const x of [-0.56, 0.56]) {
    b.box([x, 0.68, -1.92], [0.32, 0.14, 0.06], MAT.lamp)
    b.box([x, 0.74, 1.93], [0.26, 0.16, 0.06], MAT.tail)
    b.box([x * 1.62, 1.06, -0.6], [0.18, 0.12, 0.1], body)
  }
  b.box([0, 0.42, -1.93], [1.3, 0.16, 0.1], MAT.plastic)
  b.box([0, 0.42, 1.93], [1.4, 0.18, 0.1], MAT.plastic)
  b.box([0, 0.55, -1.99], [0.52, 0.14, 0.02], std('#b81f1f', 0, 0.5)) // Nepali private plate
}

function bus(b: Builder, v: number) {
  const body = lacquer(['#1d6fb8', '#c0392b', '#1f8a5a', '#e0a21b'][v % 4])
  const band = lacquer(['#f2f2ee', '#f4c430', '#e8552e'][v % 3])
  b.box([0, 0.95, 0], [2.36, 0.95, 8.2], body)
  b.box([0, 1.85, 0.05], [2.28, 0.9, 8.0], glass)
  b.box([0, 2.45, 0], [2.36, 0.36, 8.2], body)
  b.box([0, 1.3, 0], [2.38, 0.22, 8.22], band)
  b.box([0, 0.72, 0], [2.39, 0.08, 8.22], band)
  for (let z = -4.05; z <= 4.1; z += 1.01) for (const x of [-1.16, 1.16]) b.box([x, 1.86, z], [0.06, 0.92, 0.1], body)
  // Roof rack with bundles, as every long-distance bus has.
  for (const x of [-1, 1]) b.box([x, 2.82, 0.4], [0.06, 0.06, 6], MAT.alloy)
  for (let z = -2.6; z <= 3.4; z += 1.2) b.box([0, 2.72, z], [2, 0.05, 0.06], MAT.alloy)
  for (let i = 0; i < 6; i++) b.box([-0.55 + (i % 2) * 1.1, 2.93, -1.6 + Math.floor(i / 2) * 1.5], [0.8, 0.36, 1.1], std(['#6b4a2e', '#2f4a6b', '#7a2f3a'][i % 3], 0, 0.9))
  b.box([0, 1.85, -4.08], [2.2, 0.95, 0.06], glass)
  b.box([0, 2.45, -4.12], [1.8, 0.24, 0.02], std('#f7e9b0', 0, 0.5, { emissive: '#6b5a20' }))
  for (const x of [-0.82, 0.82]) {
    b.box([x, 0.8, -4.12], [0.36, 0.2, 0.04], MAT.lamp)
    b.box([x, 0.85, 4.12], [0.3, 0.3, 0.04], MAT.tail)
    b.rod([x * 1.45, 1.7, -4], [x * 1.62, 1.95, -4.3], 0.025, MAT.black)
    b.box([x * 1.62, 1.95, -4.3], [0.14, 0.36, 0.08], MAT.black)
  }
  b.box([0, 0.5, -4.12], [2.4, 0.25, 0.2], MAT.plastic)
  b.box([0, 0.5, 4.12], [2.4, 0.25, 0.2], MAT.plastic)
}

function truck(b: Builder, v: number) {
  const cab = lacquer(['#c95f1a', '#2a6b3f', '#1b5a96', '#b32626'][v % 4])
  const trim = lacquer(['#f4c430', '#e8e4da', '#d6336c'][v % 3])
  // Cab
  b.box([0, 1.35, -2.55], [2.3, 1.5, 1.7], cab)
  b.box([0, 1.82, -3.42], [2.1, 0.62, 0.06], glass)
  for (const x of [-1.16, 1.16]) b.box([x, 1.8, -2.6], [0.03, 0.6, 1.1], glass)
  b.box([0, 2.22, -2.55], [2.34, 0.18, 1.8], trim)
  b.box([0, 2.45, -3.05], [1.9, 0.3, 0.5], cab) // painted crown over the windscreen
  b.box([0, 2.46, -3.32], [1.6, 0.18, 0.04], trim)
  b.box([0, 1.0, -3.44], [1.3, 0.42, 0.05], MAT.chrome)
  b.box([0, 0.62, -3.45], [2.36, 0.3, 0.22], trim)
  for (const x of [-0.85, 0.85]) {
    b.cyl([x, 1.0, -3.44], 0.14, 0.06, MAT.lamp, [Math.PI / 2, 0, 0])
    b.box([x, 0.95, 3.5], [0.26, 0.18, 0.04], MAT.tail)
    b.box([x * 1.5, 1.8, -3.3], [0.14, 0.34, 0.08], MAT.black)
  }
  // Open body with painted boards, and its load under tarpaulin
  b.box([0, 0.95, 0.9], [2.32, 0.14, 5.1], MAT.cast)
  for (const x of [-1.14, 1.14]) {
    b.box([x, 1.55, 0.9], [0.1, 1.1, 5.1], cab)
    for (let z = -1.4; z <= 3.3; z += 0.94) b.box([x * 1.05, 1.55, z], [0.04, 0.82, 0.5], trim)
  }
  b.box([0, 1.55, 3.46], [2.32, 1.1, 0.1], cab)
  b.box([0, 1.55, 3.52], [1.7, 0.6, 0.02], trim)
  b.shell([{ p: [0, 2.1, -1.5], w: 1.0, h: 0.1 }, { p: [0, 2.3, -0.6], w: 1.1, h: 0.45 }, { p: [0, 2.38, 1.4], w: 1.1, h: 0.55 }, { p: [0, 2.1, 3.3], w: 1.0, h: 0.12 }], std('#3f5a46', 0, 0.95))
  for (const x of [-0.7, 0.7]) b.box([x, 0.65, 0.2], [0.18, 0.3, 6.4], MAT.black)
}

/** Somebody else's motorbike and its rider, simple enough to have many of. */
function motorbike(b: Builder, v: number) {
  const body = lacquer(paint[v % paint.length]), shirt = std(paint[(v + 2) % paint.length], 0, 0.85)
  b.blob([0, 0.75, -0.2], [0.34, 0.3, 0.6], body)
  b.box([0, 0.72, 0.35], [0.26, 0.12, 0.7], MAT.plastic)
  b.rod([0, 0.34, -0.66], [0, 0.95, -0.5], 0.05, MAT.alloy)
  b.rod([-0.3, 1, -0.45], [0.3, 1, -0.45], 0.022, MAT.black)
  b.blob([0, 0.92, -0.6], [0.2, 0.18, 0.14], MAT.lamp)
  b.rod([0, 0.85, 0.22], [0, 1.38, 0.02], 0.17, shirt)
  b.blob([0, 1.6, -0.02], [0.3, 0.3, 0.32], lacquer(paint[(v + 4) % paint.length]))
  for (const s of [-1, 1]) {
    b.rod([s * 0.19, 1.34, 0.02], [s * 0.27, 1.02, -0.42], 0.05, shirt)
    b.rod([s * 0.1, 0.82, 0.25], [s * 0.2, 0.62, -0.2], 0.08, MAT.plastic)
    b.rod([s * 0.2, 0.62, -0.2], [s * 0.19, 0.3, -0.12], 0.06, MAT.plastic)
  }
}

export function buildVehicle(kind: VehicleKind, variant: number): Vehicle {
  const b = new Builder()
  ;({ car, bus, truck, motorbike })[kind](b, variant)
  const group = b.build()
  const radius = kind === 'car' ? 0.34 : kind === 'motorbike' ? 0.31 : 0.52
  const [hw, , hl] = SIZE[kind]
  const axles = kind === 'motorbike' ? [-0.7, 0.7] : kind === 'car' ? [-1.3, 1.25] : kind === 'bus' ? [-2.8, 2.5] : [-2.5, 1.4, 2.6]
  const wheels: Group[] = []
  for (const z of axles) for (const side of kind === 'motorbike' ? [0] : [-1, 1]) {
    const w = wheel(radius, kind === 'car' ? 0.22 : kind === 'motorbike' ? 0.11 : 0.34)
    w.position.set(side * (hw - 0.08), radius, kind === 'motorbike' ? z : z * (hl / Math.max(hl, Math.abs(z) + 0.5)))
    group.add(w)
    wheels.push(w)
  }
  return { group, wheels, radius }
}

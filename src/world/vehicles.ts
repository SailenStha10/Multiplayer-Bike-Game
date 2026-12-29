// The cars, buses and trucks of a Nepali highway, built in code. Fronts face local -Z.
import { BufferAttribute, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, type BufferGeometry, type Material } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Builder, lacquer, MAT, std, type Ring, type V3 } from '../game/builder'

export type VehicleKind = 'car' | 'bus' | 'truck' | 'motorbike'
export interface Vehicle { group: Group; wheels: Group[]; radius: number }
/** [half width, half height, half length] */
export const SIZE: Record<VehicleKind, V3> = { car: [0.82, 0.75, 1.95], bus: [1.18, 1.45, 4.1], truck: [1.16, 1.4, 3.5], motorbike: [0.36, 0.8, 1] }

const glass = std('#1c2b38', 0.7, 0.08)
const paint = ['#c42b2b', '#e7e9ec', '#1f4f9c', '#3b3f45', '#d98c1f', '#2f7d5b']

/** Matt and metal parts of every vehicle in one material: how shiny and how bright each is, corner by corner. */
const plainLook = new MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1 })
const glossLook = new MeshPhysicalMaterial({ vertexColors: true, metalness: 1, roughness: 1, clearcoat: 1, clearcoatRoughness: 0.08 })
for (const m of [plainLook, glossLook]) {
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aLook; varying vec3 vLook;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = aLook;')
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLook;')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor *= vLook.x; roughnessFactor *= vLook.y;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vColor.rgb * vLook.z;')
  }
  m.customProgramCacheKey = () => 'vehicle'
}

/** One or two meshes in place of one for every material. */
function merged(parts: Group): Group {
  const lists = new Map<Material, BufferGeometry[]>()
  parts.updateMatrixWorld(true)
  parts.traverse((o) => {
    if (!(o instanceof Mesh)) return
    const from = o.material as MeshStandardMaterial, g = (o.geometry as BufferGeometry).clone().applyMatrix4(o.matrixWorld)
    const look = from instanceof MeshPhysicalMaterial ? glossLook : plainLook
    const n = g.getAttribute('position').count, color = new Float32Array(n * 3), finish = new Float32Array(n * 3)
    const light = (c: { r: number; g: number; b: number }) => c.r + c.g + c.b
    const glow = (light(from.emissive) * from.emissiveIntensity) / Math.max(0.01, light(from.color))
    for (let i = 0; i < n; i++) { from.color.toArray(color, i * 3); finish.set([from.metalness, from.roughness, glow], i * 3) }
    g.deleteAttribute('uv')
    g.setAttribute('color', new BufferAttribute(color, 3))
    g.setAttribute('aLook', new BufferAttribute(finish, 3))
    ;(lists.get(look) ?? lists.set(look, []).get(look)!).push(g)
  })
  const group = new Group()
  for (const [material, list] of lists) {
    const mesh = new Mesh(mergeGeometries(list), material)
    mesh.castShadow = true
    mesh.geometry.computeBoundingSphere()
    // Shared by every vehicle of this look: never thrown away.
    mesh.userData.shared = true
    group.add(mesh)
  }
  return group
}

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

/** How many different paint jobs each kind has */
const LOOKS: Record<VehicleKind, number> = { car: 6, bus: 12, truck: 12, motorbike: 6 }
const moulds = new Map<string, { body: Group; wheel: Group }>()
const wheels = new Map<VehicleKind, Group>()
const radiusOf = (kind: VehicleKind) => (kind === 'car' ? 0.34 : kind === 'motorbike' ? 0.31 : 0.52)

/** Shapes are made once for each look, and every vehicle after that shares them. */
function mould(kind: VehicleKind, variant: number) {
  const look = variant % LOOKS[kind], key = `${kind}${look}`
  let made = moulds.get(key)
  if (!made) {
    const b = new Builder()
    ;({ car, bus, truck, motorbike })[kind](b, look)
    let rim = wheels.get(kind)
    if (!rim) wheels.set(kind, (rim = merged(wheel(radiusOf(kind), kind === 'car' ? 0.22 : kind === 'motorbike' ? 0.11 : 0.34))))
    moulds.set(key, (made = { body: merged(b.build()), wheel: rim }))
  }
  return made
}

/** Makes the next look nobody has asked for yet, so none has to be made during a ride. False when all are. */
export function warmVehicles(): boolean {
  for (const kind of Object.keys(LOOKS) as VehicleKind[]) for (let v = 0; v < LOOKS[kind]; v++) {
    if (!moulds.has(`${kind}${v}`)) { mould(kind, v); return true }
  }
  return false
}

export function buildVehicle(kind: VehicleKind, variant: number): Vehicle {
  const from = mould(kind, variant)
  const group = from.body.clone()
  const radius = radiusOf(kind)
  const [hw, , hl] = SIZE[kind]
  const axles = kind === 'motorbike' ? [-0.7, 0.7] : kind === 'car' ? [-1.3, 1.25] : kind === 'bus' ? [-2.8, 2.5] : [-2.5, 1.4, 2.6]
  const turning: Group[] = []
  for (const z of axles) for (const side of kind === 'motorbike' ? [0] : [-1, 1]) {
    const w = from.wheel.clone()
    w.position.set(side * (hw - 0.08), radius, kind === 'motorbike' ? z : z * (hl / Math.max(hl, Math.abs(z) + 0.5)))
    group.add(w)
    turning.push(w)
  }
  return { group, wheels: turning, radius }
}

const parked = new Map<string, Group>()
/** One that will never move: wheels and all in one piece. */
export function parkedVehicle(kind: VehicleKind, variant: number): Group {
  const key = `${kind}${variant % LOOKS[kind]}`
  let whole = parked.get(key)
  if (!whole) {
    const { group } = buildVehicle(kind, variant)
    group.updateMatrixWorld(true)
    const lists = new Map<Material, BufferGeometry[]>()
    group.traverse((o) => { if (o instanceof Mesh) (lists.get(o.material) ?? lists.set(o.material, []).get(o.material)!).push(o.geometry.clone().applyMatrix4(o.matrixWorld)) })
    whole = new Group()
    for (const [material, list] of lists) {
      const mesh = new Mesh(mergeGeometries(list), material)
      mesh.castShadow = mesh.userData.shared = true
      whole.add(mesh)
    }
    parked.set(key, whole)
  }
  return whole.clone()
}

/** Vehicles out of sight wait here to be used again, rather than being thrown away and made anew. */
const idle = new Map<string, Vehicle[]>()
export function takeVehicle(kind: VehicleKind, variant: number): Vehicle {
  return idle.get(`${kind}${variant % LOOKS[kind]}`)?.pop() ?? buildVehicle(kind, variant)
}
export function giveBack(vehicle: Vehicle, kind: VehicleKind, variant: number) {
  vehicle.group.removeFromParent()
  vehicle.group.visible = true
  vehicle.group.position.set(0, 0, 0)
  vehicle.group.rotation.set(0, 0, 0)
  for (const w of vehicle.wheels) w.rotation.set(0, 0, 0)
  const key = `${kind}${variant % LOOKS[kind]}`
  ;(idle.get(key) ?? idle.set(key, []).get(key)!).push(vehicle)
}

// The cars, buses and trucks of a Nepali highway, built in code. Fronts face local -Z.
import { BoxGeometry, BufferAttribute, CapsuleGeometry, Color, CylinderGeometry, Group, Mesh, TorusGeometry, MeshPhysicalMaterial, MeshStandardMaterial, type BufferGeometry, type Material } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { coarse } from './valley/coarse'
import { Builder, lacquer, MAT, std, type Ring, type V3 } from '../game/builder'

export type VehicleKind = 'car' | 'bus' | 'truck' | 'motorbike' | 'microbus'
export interface Vehicle { group: Group; wheels: Group[]; radius: number; /** Draw it in full, or simply when far off */ detail(full: boolean): void }
/** [half width, half height, half length] */
export const SIZE: Record<VehicleKind, V3> = { car: [0.82, 0.75, 1.95], bus: [1.18, 1.45, 4.1], truck: [1.16, 1.4, 3.5], motorbike: [0.36, 0.8, 1], microbus: [0.95, 1.1, 2.7] }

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
function merged(parts: Group, dusty = false): Group {
  const lists = new Map<Material, BufferGeometry[]>()
  parts.updateMatrixWorld(true)
  parts.traverse((o) => {
    if (!(o instanceof Mesh)) return
    const from = o.material as MeshStandardMaterial, g = (o.geometry as BufferGeometry).clone().applyMatrix4(o.matrixWorld)
    const look = from instanceof MeshPhysicalMaterial ? glossLook : plainLook
    const n = g.getAttribute('position').count, color = new Float32Array(n * 3), finish = new Float32Array(n * 3)
    const light = (c: { r: number; g: number; b: number }) => c.r + c.g + c.b
    const glow = (light(from.emissive) * from.emissiveIntensity) / Math.max(0.01, light(from.color))
    const at = g.getAttribute('position'), dull = dusty && !glow
    for (let i = 0; i < n; i++) {
      // Road dust: thickest along the sills and thinning out toward the windows.
      const k = dull ? Math.max(0, Math.min(1, (0.95 - at.getY(i)) / 0.75)) ** 1.5 * 0.5 : 0
      color.set([from.color.r + (0.3 - from.color.r) * k, from.color.g + (0.235 - from.color.g) * k, from.color.b + (0.165 - from.color.b) * k], i * 3)
      finish.set([from.metalness * (1 - k), from.roughness + (0.95 - from.roughness) * k, glow], i * 3)
    }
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

const STEEL = std('#aeb3b8', 0.9, 0.35), INDIA = std('#f2f1ea', 0.1, 0.4), PLATE = std('#b81f1f', 0, 0.5), LENS = std('#dfe6ea', 0.4, 0.06), GRILLE = std('#0c0d0f', 0.3, 0.4)
/** A ring standing upright and facing sideways, for tyres, rims and wheel arches. */
const hoop = (b: Builder, at: V3, radius: number, tube: number, mat: Material, arc = Math.PI * 2, sides = 8, round = 26) => b.add(new TorusGeometry(radius, tube, sides, round, arc), mat, at, [0, Math.PI / 2, 0])

function wheel(kind: VehicleKind, radius: number, width: number) {
  const b = new Builder()
  if (kind === 'motorbike') {
    // A round tyre, thin rim, brake disc and spokes.
    hoop(b, [0, 0, 0], radius - 0.05, 0.05, MAT.rubber, Math.PI * 2, 10, 30)
    hoop(b, [0, 0, 0], radius - 0.095, 0.016, STEEL, Math.PI * 2, 6, 26)
    b.cyl([0, 0, 0], 0.045, 0.13, MAT.cast)
    b.cyl([0.045, 0, 0], 0.11, 0.008, STEEL)
    for (let i = 0; i < 10; i++) { const a = (i * Math.PI) / 5, r = radius - 0.1; b.add(new CylinderGeometry(0.004, 0.004, r, 4), STEEL, [i % 2 ? 0.02 : -0.02, (Math.cos(a) * r) / 2, (Math.sin(a) * r) / 2], [a, 0, 0]) }
    return b.build()
  }
  const heavy = kind === 'bus' || kind === 'truck', rim = radius * (heavy ? 0.56 : 0.66)
  b.cyl([0, 0, 0], radius - 0.02, width - 0.06, MAT.rubber, undefined, 28)
  for (const x of [-1, 1]) hoop(b, [x * (width / 2 - 0.045), 0, 0], radius - 0.045, 0.045, MAT.rubber, Math.PI * 2, 8, 28)
  for (const x of [-1, 1]) {
    // The rim's lip, a dark well behind the spokes, and the nuts round the hub.
    hoop(b, [x * (width / 2 - 0.01), 0, 0], rim, 0.016, STEEL)
    b.cyl([x * (width / 2 - 0.05), 0, 0], rim, 0.02, heavy ? MAT.alloy : MAT.black)
    b.cyl([x * (width / 2 - 0.02), 0, 0], rim * 0.26, 0.06, heavy ? MAT.cast : STEEL)
    const n = heavy ? 8 : 5
    for (let i = 0; i < n; i++) {
      const a = (i * Math.PI * 2) / n
      if (heavy) b.cyl([x * (width / 2 - 0.02), Math.cos(a) * rim * 0.45, Math.sin(a) * rim * 0.45], 0.022, 0.05, MAT.cast, undefined, 6)
      else b.add(new BoxGeometry(0.03, rim * 0.95, 0.075), STEEL, [x * (width / 2 - 0.03), Math.cos(a) * rim * 0.52, Math.sin(a) * rim * 0.52], [a, 0, 0])
    }
  }
  return b.build()
}

/** A number plate with a hint of its figures, facing the way `z` points. */
function plate(b: Builder, x: number, y: number, z: number, mat: Material = PLATE, ink: Material = INDIA) {
  const out = Math.sign(z)
  b.box([x, y, z], [0.46, 0.13, 0.015], mat)
  for (let i = 0; i < 6; i++) b.box([x - 0.17 + i * 0.068, y + (i % 2 ? 0.008 : -0.004), z + out * 0.009], [0.036, 0.062, 0.004], ink)
}

type Body = 'hatch' | 'taxi' | 'suv' | 'van'
const BODIES: Body[] = ['hatch', 'taxi', 'hatch', 'suv', 'van', 'suv']
const CARS = ['#b3262a', '#eceae4', '#2a5596', '#34383e', '#e6e4dc', '#7d8a86']
function car(b: Builder, v: number) {
  const type = BODIES[v % 6], body = lacquer(CARS[v % 6]), shell = (rings: Ring[], mat: Material = body) => b.shell(rings, mat as MeshStandardMaterial)
  const tall = type === 'suv' ? 0.12 : type === 'van' ? 0.1 : 0, arch = type === 'suv' ? MAT.plastic : body, axles = [-1.27, 1.22]
  if (type === 'van') {
    // The little one-box microvan that carries half the valley.
    shell([{ p: [0, 0.7, -1.94], w: 0.66, h: 0.3, n: 6 }, { p: [0, 0.74, -1.84], w: 0.76, h: 0.36, n: 8 }, { p: [0, 0.76, -1.4], w: 0.79, h: 0.38, n: 9 }, { p: [0, 0.76, 1.7], w: 0.79, h: 0.38, n: 9 }, { p: [0, 0.74, 1.93], w: 0.74, h: 0.34, n: 8 }])
    shell([{ p: [0, 1.12, -1.8], w: 0.72, h: 0.04, n: 6 }, { p: [0, 1.38, -1.5], w: 0.73, h: 0.29, n: 7 }, { p: [0, 1.42, -1.1], w: 0.735, h: 0.33, n: 8 }, { p: [0, 1.42, 1.6], w: 0.735, h: 0.33, n: 8 }, { p: [0, 1.38, 1.88], w: 0.71, h: 0.27, n: 7 }], glass)
    shell([{ p: [0, 1.73, -1.42], w: 0.6, h: 0.03, n: 6 }, { p: [0, 1.77, -1.0], w: 0.71, h: 0.05, n: 7 }, { p: [0, 1.77, 1.5], w: 0.71, h: 0.05, n: 7 }, { p: [0, 1.72, 1.86], w: 0.62, h: 0.03, n: 6 }])
    for (const x of [-1, 1]) {
      b.rod([x * 0.73, 1.1, -1.78], [x * 0.65, 1.74, -1.36], 0.035, body)
      for (const z of [-0.62, 0.42, 1.5]) b.box([x * 0.735, 1.42, z], [0.035, 0.66, 0.11], body)
      b.box([x * 0.795, 1.0, 0.45], [0.012, 0.03, 1.95], MAT.black) // the sliding door's rail
      b.box([x * 0.8, 0.84, 0], [0.012, 0.05, 3.3], std('#c4262b', 0.1, 0.4))
    }
    for (const z of [-0.5, 0.35, 1.2]) b.box([0, 1.83, z], [1.25, 0.03, 0.03], STEEL)
    for (const x of [-0.56, 0.56]) b.box([x, 1.85, 0.35], [0.03, 0.03, 1.9], STEEL)
  } else {
    const y = tall * 0.6
    shell([
      { p: [0, 0.54 + y, -1.95], w: 0.62, h: 0.19 + tall * 0.5, n: 6 }, { p: [0, 0.6 + y, -1.84], w: 0.77, h: 0.27 + tall * 0.5, n: 7 }, { p: [0, 0.635 + y, -1.45], w: 0.81, h: 0.305 + tall * 0.6, n: 7 }, { p: [0, 0.66 + y, -0.95], w: 0.815, h: 0.325 + tall * 0.6, n: 8 },
      { p: [0, 0.67 + y, 0.9], w: 0.82, h: 0.335 + tall * 0.6, n: 8 }, { p: [0, 0.68 + y, 1.7], w: 0.8, h: 0.335 + tall * 0.6, n: 7 }, { p: [0, 0.65 + y, 1.94], w: 0.72, h: 0.28 + tall * 0.5, n: 6 },
    ])
    const t = tall
    shell([
      { p: [0, 0.98 + t, -1.0], w: 0.7, h: 0.03, n: 5 }, { p: [0, 1.17 + t, -0.52], w: 0.715, h: 0.22, n: 6 }, { p: [0, 1.22 + t, 0.05], w: 0.715, h: 0.27, n: 7 },
      { p: [0, 1.21 + t, 1.2], w: 0.705, h: 0.265, n: 7 }, { p: [0, 1.12 + t, 1.7], w: 0.68, h: 0.15, n: 6 }, { p: [0, 0.99 + t, 1.87], w: 0.66, h: 0.03, n: 5 },
    ], glass)
    shell([{ p: [0, 1.435 + t, -0.36], w: 0.55, h: 0.015, n: 6 }, { p: [0, 1.483 + t, 0.05], w: 0.645, h: 0.035, n: 6 }, { p: [0, 1.48 + t, 1.15], w: 0.635, h: 0.035, n: 6 }, { p: [0, 1.42 + t, 1.55], w: 0.56, h: 0.02, n: 6 }])
    for (const x of [-1, 1]) {
      b.rod([x * 0.69, 0.98 + t, -0.99], [x * 0.605, 1.46 + t, -0.26], 0.033, body)
      b.box([x * 0.688, 1.22 + t, 0.24], [0.035, 0.5, 0.09], MAT.black, [0, 0, x * 0.14])
      b.rod([x * 0.7, 0.98 + t, 1.72], [x * 0.605, 1.46 + t, 1.3], 0.055, body)
      // Rubber round the glass, and the crease along the doors.
      b.box([x * 0.735, 0.985 + t, 0.35], [0.02, 0.022, 2.5], type === 'suv' ? STEEL : MAT.black)
      b.box([x * 0.823, 0.8 + t, 0.05], [0.012, 0.018, 2.9], body)
      if (type === 'suv') b.rod([x * 0.58, 1.55 + t, -0.1], [x * 0.58, 1.55 + t, 1.3], 0.018, STEEL)
    }
    // Bonnet lines, wipers and the aerial.
    for (const x of [-0.52, 0.52]) b.box([x, 0.93 + t, -1.35], [0.012, 0.012, 0.75], MAT.black, [-0.075, 0, 0])
    for (const x of [-0.3, 0.22]) b.rod([x, 1.03 + t, -0.99], [x + 0.32, 1.12 + t, -0.83], 0.007, MAT.black)
    b.rod([0.3, 1.5 + t, 1.2], [0.3, 1.78 + t, 1.4], 0.005, MAT.black)
  }
  const low = tall * 0.6, nose = -1.955
  for (const x of [-1, 1]) {
    for (const z of type === 'van' ? [-0.58, 0.44, 1.4] : [-0.74, 0.24, 1.08]) b.box([x * (type === 'van' ? 0.793 : 0.821), 0.72 + low, z], [0.006, 0.5, 0.01], GRILLE)
    for (const z of [0.06, 0.92]) b.box([x * (type === 'van' ? 0.8 : 0.832), 0.86 + low, z], [0.024, 0.028, 0.15], type === 'hatch' ? body : STEEL)
    b.box([x * 0.79, 0.35, 0], [0.05, 0.1, 1.85], MAT.plastic)
    for (const z of axles) {
      b.cyl([x * 0.73, 0.36, z], 0.4, 0.17, MAT.black)
      hoop(b, [x * (type === 'van' ? 0.775 : 0.8), 0.36, z], 0.405, type === 'suv' ? 0.042 : 0.024, arch, Math.PI, 6, 18)
      b.box([x * 0.72, 0.24, z + 0.42], [0.16, 0.2, 0.014], MAT.rubber)
    }
    // Mirrors on their stalks, with glass that shows the road behind.
    const my = (type === 'van' ? 1.16 : 1.04) + tall, mz = type === 'van' ? -1.5 : -0.72
    b.rod([x * 0.72, my - 0.04, mz], [x * 0.86, my, mz], 0.014, MAT.black)
    b.blob([x * 0.92, my + 0.01, mz], [0.17, 0.14, 0.12], type === 'van' ? MAT.black : body)
    b.box([x * 0.92, my + 0.01, mz + 0.055], [0.13, 0.095, 0.014], LENS)
    // Lamps: a clear lens over the reflector, with the indicator beside it.
    b.blob([x * 0.57, 0.7 + low, -1.875], [0.34, 0.17, 0.14], LENS)
    b.blob([x * 0.53, 0.7 + low, -1.905], [0.15, 0.13, 0.1], MAT.lamp)
    b.blob([x * 0.72, 0.69 + low, -1.82], [0.09, 0.12, 0.12], MAT.amber)
    b.blob([x * 0.55, 0.42, nose], [0.12, 0.1, 0.05], LENS)
    b.box([x * 0.66, 0.8 + low, 1.9], [0.15, type === 'van' ? 0.3 : 0.22, 0.09], MAT.tail)
    b.box([x * 0.66, 0.66 + low, 1.9], [0.15, 0.05, 0.095], MAT.amber)
    b.box([x * 0.6, 0.42, 1.965], [0.18, 0.05, 0.02], MAT.tail)
  }
  // The small things: washers, a tax sticker, a rear wiper, heater wires, reflectors, the fuel flap,
  // tow hook and the lamps over the number plate.
  {
    const up = type === 'van' ? 0.36 : tall
    for (const x of [-0.24, 0.24]) b.box([x, 0.955 + tall, -1.12], [0.03, 0.012, 0.025], MAT.black)
    b.box([type === 'van' ? 0.42 : 0.4, 1.32 + up * 0.7, type === 'van' ? -1.6 : -0.42], [0.09, 0.07, 0.006], INDIA, [-0.9, 0, 0])
    b.rod([-0.05, 1.08 + up, 1.86], [0.28, 1.16 + up, type === 'van' ? 1.93 : 1.74], 0.007, MAT.black)
    for (let i = 0; i < 4; i++) b.box([0, 1.13 + up + i * 0.045, type === 'van' ? 1.94 : 1.71 - i * 0.045], [0.92, 0.004, 0.004], std('#5a3a30', 0, 0.8))
    b.box([-(type === 'van' ? 0.8 : 0.826), 0.86 + low, 1.44], [0.008, 0.15, 0.15], GRILLE)
    b.box([-(type === 'van' ? 0.803 : 0.829), 0.86 + low, 1.44], [0.008, 0.135, 0.135], body)
    for (const x of [-1, 1]) {
      b.box([x * 0.13, (type === 'van' ? 0.72 : 0.87 + low), type === 'van' ? 1.96 : 1.975], [0.07, 0.022, 0.03], LENS)
      b.box([x * 0.814, 0.7 + low, -1.05], [0.016, 0.035, 0.08], MAT.amber)
      b.box([x * 0.62, 0.33, 2.0], [0.1, 0.03, 0.012], MAT.tail)
      // A line of chrome or rubber along the sill, and a guard on each door edge.
      b.box([x * (type === 'van' ? 0.798 : 0.826), 0.52 + low, 0.02], [0.014, 0.05, 1.75], type === 'hatch' ? MAT.plastic : STEEL)
    }
    b.box([-0.42, 0.33, -2.0], [0.05, 0.05, 0.03], MAT.black)
    // Garlands hung on the grille for luck, and a lemon with chillies below the bumper.
    if (v % 3 === 1) for (let i = 0; i < 9; i++) b.blob([-0.32 + i * 0.08, 0.79 + low - Math.sin((i / 8) * Math.PI) * 0.09, -1.99], [0.06, 0.06, 0.05], std(i % 2 ? '#e8861c' : '#f2b41c', 0, 0.9))
    if (v % 2) { b.rod([0.3, 0.4, -2.0], [0.3, 0.27, -2.0], 0.005, MAT.black); b.blob([0.3, 0.27, -2.0], [0.045, 0.05, 0.045], std('#d8cf3a', 0, 0.7)); for (const x of [-0.02, 0.02]) b.rod([0.3 + x, 0.24, -2.0], [0.3 + x * 1.8, 0.17, -2.0], 0.008, std('#3f7a30', 0, 0.7)) }
    if (type === 'suv') { b.cyl([0, 0.92 + tall, 2.06], 0.3, 0.16, MAT.rubber, [Math.PI / 2, 0, 0], 20); b.cyl([0, 0.92 + tall, 2.145], 0.19, 0.02, STEEL, [Math.PI / 2, 0, 0], 18) }
  }
  // Grille with chrome bars, bumpers and the exhaust.
  b.box([0, 0.68 + low, nose], [0.66, 0.13, 0.03], GRILLE)
  for (const y of [0.65, 0.71]) b.box([0, y + low, nose - 0.017], [0.64, 0.012, 0.012], STEEL)
  b.blob([0, 0.68 + low, nose - 0.02], [0.13, 0.09, 0.025], MAT.chrome)
  const bumper = type === 'hatch' ? body : MAT.plastic
  shell([{ p: [0, 0.42, -2.0], w: 0.6, h: 0.07, n: 5 }, { p: [0, 0.43, -1.93], w: 0.77, h: 0.1, n: 6 }, { p: [0, 0.43, -1.8], w: 0.8, h: 0.1, n: 6 }], bumper)
  shell([{ p: [0, 0.43, 1.8], w: 0.8, h: 0.1, n: 6 }, { p: [0, 0.43, 1.93], w: 0.77, h: 0.1, n: 6 }, { p: [0, 0.42, 2.0], w: 0.6, h: 0.07, n: 5 }], bumper)
  b.box([0, 0.36, -1.99], [0.8, 0.06, 0.03], GRILLE)
  b.rod([0.45, 0.27, 1.6], [0.45, 0.27, 2.0], 0.028, STEEL)
  // Private plates are white on red, taxis black on white, vans white on black.
  const [mat, ink] = type === 'taxi' ? [INDIA, GRILLE] : type === 'van' ? [GRILLE, INDIA] : [PLATE, INDIA]
  plate(b, 0, 0.5, -2.02, mat, ink)
  plate(b, 0, type === 'van' ? 0.62 : 0.78 + low, type === 'van' ? 1.97 : 1.99, mat, ink)
  if (type === 'taxi') {
    b.box([0, 1.57, 0.35], [0.46, 0.13, 0.16], std('#f2c224', 0, 0.4, { emissive: new Color('#7a5a00') }))
    b.box([0, 1.57, 0.265], [0.34, 0.06, 0.006], GRILLE)
    for (const x of [-1, 1]) for (let i = 0; i < 12; i++) b.box([x * 0.828, 0.62 + (i % 2) * 0.045, -0.7 + i * 0.13], [0.006, 0.045, 0.13], GRILLE)
  }
}

/** The white Hiace that carries most of the valley: one long box, a coloured stripe, luggage under a tarpaulin on the roof. */
function microbus(b: Builder, v: number) {
  const body = lacquer(['#f1f0ea', '#e9e8e2', '#f1f0ea', '#d5d8da'][v % 4]), band = std(['#2f7d3a', '#b3262a', '#1f4f9c', '#2f7d3a'][v % 4], 0.1, 0.4)
  const shell = (rings: Ring[], mat: Material = body) => b.shell(rings, mat as MeshStandardMaterial)
  shell([{ p: [0, 0.74, -2.7], w: 0.8, h: 0.34, n: 6 }, { p: [0, 0.8, -2.58], w: 0.9, h: 0.42, n: 8 }, { p: [0, 0.82, -2.0], w: 0.94, h: 0.45, n: 9 }, { p: [0, 0.82, 2.45], w: 0.94, h: 0.45, n: 9 }, { p: [0, 0.8, 2.7], w: 0.88, h: 0.42, n: 8 }])
  shell([{ p: [0, 1.24, -2.5], w: 0.85, h: 0.04, n: 6 }, { p: [0, 1.56, -2.0], w: 0.87, h: 0.36, n: 7 }, { p: [0, 1.6, -1.5], w: 0.88, h: 0.4, n: 8 }, { p: [0, 1.6, 2.35], w: 0.88, h: 0.4, n: 8 }, { p: [0, 1.56, 2.64], w: 0.84, h: 0.34, n: 7 }], glass)
  shell([{ p: [0, 1.96, -1.9], w: 0.74, h: 0.04, n: 6 }, { p: [0, 2.03, -1.35], w: 0.86, h: 0.08, n: 7 }, { p: [0, 2.03, 2.25], w: 0.86, h: 0.08, n: 7 }, { p: [0, 1.97, 2.62], w: 0.76, h: 0.04, n: 6 }])
  for (const x of [-1, 1]) {
    b.rod([x * 0.87, 1.22, -2.48], [x * 0.78, 1.99, -1.84], 0.045, body)
    for (const z of [-1.0, 0.15, 1.3, 2.4]) b.box([x * 0.885, 1.6, z], [0.035, 0.8, 0.13], body)
    b.box([x * 0.95, 1.05, 0], [0.012, 0.09, 4.7], band)
    b.box([x * 0.95, 0.92, 0], [0.012, 0.03, 4.7], band)
    b.box([x * 0.95, 1.18, 0.75], [0.012, 0.03, 2.5], MAT.black) // the sliding door's rail
    b.rod([x * 0.88, 1.35, -2.3], [x * 1.05, 1.45, -2.38], 0.014, MAT.black)
    b.box([x * 1.08, 1.5, -2.38], [0.15, 0.26, 0.07], MAT.black)
    b.box([x * 1.08, 1.5, -2.342], [0.12, 0.22, 0.01], LENS)
    b.blob([x * 0.66, 0.9, -2.64], [0.36, 0.22, 0.14], LENS)
    b.blob([x * 0.66, 0.9, -2.68], [0.15, 0.15, 0.09], MAT.lamp)
    b.box([x * 0.84, 1.05, 2.68], [0.12, 0.42, 0.05], MAT.tail)
    for (const z of [-1.72, 1.5]) { b.cyl([x * 0.86, 0.35, z], 0.43, 0.18, MAT.black); hoop(b, [x * 0.945, 0.35, z], 0.43, 0.025, MAT.plastic, Math.PI, 6, 16) }
    for (const y of [2.16, 2.3]) b.box([x * 0.78, y, 0.5], [0.03, 0.03, 3.6], STEEL)
  }
  for (let z = -1.3; z <= 2.3; z += 0.72) { b.box([0, 2.16, z], [1.56, 0.025, 0.035], STEEL); for (const x of [-1, 1]) b.box([x * 0.78, 2.2, z], [0.025, 0.2, 0.025], STEEL) }
  // Luggage under a tarpaulin on most, tied down.
  if (v % 4 !== 1) {
    shell([{ p: [0, 2.32, -1.0], w: 0.55, h: 0.1, n: 4 }, { p: [0, 2.4, -0.5], w: 0.68, h: 0.2, n: 5 }, { p: [0, 2.44, 0.7], w: 0.7, h: 0.25, n: 5 }, { p: [0, 2.36, 1.9], w: 0.6, h: 0.14, n: 4 }], std(['#2f5f9a', '#2f5f9a', '#4a6a45', '#b5652a'][v % 4], 0, 0.85))
    for (const z of [-0.4, 0.5, 1.4]) b.tube([[-0.78, 2.2, z], [-0.66, 2.62, z], [0.66, 2.62, z], [0.78, 2.2, z]], 0.01, INDIA)
  }
  b.box([0, 1.86, -2.12], [1.0, 0.16, 0.03], std('#f7e9b0', 0, 0.5))
  b.box([0, 0.86, -2.71], [0.78, 0.15, 0.03], GRILLE)
  b.box([0, 0.55, -2.68], [1.76, 0.22, 0.16], body)
  b.box([0, 0.5, 2.7], [1.76, 0.18, 0.14], MAT.plastic)
  for (const x of [-0.45, 0.25]) b.rod([x, 1.27, -2.5], [x + 0.42, 1.5, -2.32], 0.009, MAT.black)
  plate(b, 0, 0.55, -2.78, GRILLE)
  plate(b, 0, 0.72, 2.77, GRILLE)
}

function bus(b: Builder, v: number) {
  const body = lacquer(['#1d6fb8', '#eeeee8', '#c0392b', '#e9e7dd', '#1f8a5a', '#f1efe8', '#1d6fb8', '#eeeee8', '#d99a1b', '#e9e7dd', '#1f8a5a', '#c0392b'][v]), band = lacquer(['#f2f2ee', '#d8542a', '#f4c430', '#1f5fa8', '#f2f2ee', '#2f8a4a', '#f4c430', '#8a2f7a', '#b3262a', '#e07a1e', '#e8552e', '#f2f2ee'][v])
  const shell = (rings: Ring[], mat: Material) => b.shell(rings, mat as MeshStandardMaterial)
  // Rounded corners, a raked front, and a belt of glass right round.
  shell([{ p: [0, 0.98, -4.12], w: 1.02, h: 0.42, n: 8 }, { p: [0, 0.98, -3.95], w: 1.17, h: 0.5, n: 12 }, { p: [0, 0.98, 3.95], w: 1.17, h: 0.5, n: 12 }, { p: [0, 0.98, 4.12], w: 1.06, h: 0.44, n: 8 }], body)
  shell([{ p: [0, 1.84, -4.06], w: 1.02, h: 0.44, n: 8 }, { p: [0, 1.86, -3.85], w: 1.14, h: 0.5, n: 12 }, { p: [0, 1.86, 3.95], w: 1.14, h: 0.5, n: 12 }, { p: [0, 1.86, 4.08], w: 1.04, h: 0.44, n: 8 }], glass)
  shell([{ p: [0, 2.44, -4.06], w: 0.98, h: 0.16, n: 7 }, { p: [0, 2.46, -3.85], w: 1.16, h: 0.22, n: 9 }, { p: [0, 2.46, 3.95], w: 1.16, h: 0.22, n: 9 }, { p: [0, 2.44, 4.1], w: 1.02, h: 0.16, n: 7 }], body)
  for (const x of [-1, 1]) {
    b.box([x * 1.175, 1.3, 0.1], [0.02, 0.2, 7.7], band)
    b.box([x * 1.178, 0.74, 0.1], [0.02, 0.07, 7.7], band)
    b.box([x * 1.178, 1.06, 0.1], [0.012, 0.03, 7.7], STEEL)
    // Pillars, sliding panes and their catches.
    for (let z = -3.4; z <= 3.7; z += 1.01) { b.box([x * 1.15, 1.86, z], [0.05, 0.94, 0.1], body); b.box([x * 1.152, 1.86, z + 0.5], [0.025, 0.9, 0.03], STEEL) }
    b.box([x * 1.152, 2.08, 0.15], [0.024, 0.025, 7.1], STEEL)
    b.box([x * 1.18, 0.62, 0.7], [0.012, 0.36, 1.5], MAT.black) // luggage hold
    for (const z of [-2.72, 2.42]) { b.cyl([x * 1.08, 0.52, z], 0.6, 0.22, MAT.black); hoop(b, [x * 1.17, 0.52, z], 0.61, 0.03, MAT.plastic, Math.PI, 6, 18); b.box([x * 1.04, 0.3, z + 0.68], [0.3, 0.34, 0.02], MAT.rubber) }
    for (let z = -3.2; z < 4; z += 1.2) b.box([x * 1.185, 2.36, z], [0.015, 0.05, 0.1], MAT.amber)
    // Long arms hold the mirrors out in front.
    b.tube([[x * 1.02, 2.35, -4.02], [x * 1.22, 2.36, -4.32], [x * 1.26, 2.1, -4.36]], 0.02, MAT.black)
    b.box([x * 1.26, 1.9, -4.36], [0.17, 0.4, 0.08], MAT.black)
    b.box([x * 1.26, 1.9, -4.315], [0.14, 0.36, 0.012], LENS)
    b.blob([x * 0.8, 0.86, -4.1], [0.36, 0.24, 0.14], LENS)
    b.blob([x * 0.8, 0.86, -4.14], [0.17, 0.17, 0.1], MAT.lamp)
    b.box([x * 1.0, 0.86, -4.05], [0.1, 0.2, 0.1], MAT.amber)
    b.box([x * 0.9, 0.98, 4.1], [0.2, 0.3, 0.05], MAT.tail)
    b.box([x * 0.9, 0.78, 4.1], [0.2, 0.08, 0.05], MAT.amber)
  }
  // The door, on the kerb side.
  b.box([-1.18, 1.46, -3.0], [0.02, 1.8, 0.86], GRILLE)
  for (const z of [-3.2, -2.8]) b.box([-1.187, 1.52, z], [0.018, 1.45, 0.34], glass)
  b.rod([-1.2, 1.0, -2.52], [-1.2, 2.0, -2.52], 0.018, STEEL)
  // Roof rack with bundles under rope, a ladder up the back.
  for (const x of [-1, 1]) for (const y of [2.74, 2.92]) b.box([x, y, 0.4], [0.035, 0.035, 6], STEEL)
  for (let z = -2.6; z <= 3.4; z += 1) { b.box([0, 2.74, z], [2, 0.03, 0.04], STEEL); for (const x of [-1, 1]) b.box([x, 2.82, z], [0.03, 0.2, 0.03], STEEL) }
  for (let i = 0; i < 6; i++) b.blob([-0.5 + (i % 2) * 1, 2.95, -1.6 + Math.floor(i / 2) * 1.5], [0.95, 0.5, 1.25], std(['#6b4a2e', '#2f4a6b', '#7a2f3a', '#4a6a4a'][i % 4], 0, 0.9))
  for (const x of [0.35, 0.75]) b.rod([x, 0.6, 4.18], [x, 2.75, 4.18], 0.018, STEEL)
  for (let y = 0.8; y < 2.7; y += 0.32) b.box([0.55, y, 4.18], [0.4, 0.025, 0.025], STEEL)
  // The board over the windscreen, split glass, wipers and grille.
  b.box([0, 2.44, -4.09], [1.7, 0.24, 0.03], std('#f7e9b0', 0, 0.5, { emissive: new Color('#6b5a20') }))
  for (let i = 0; i < 7; i++) b.box([-0.6 + i * 0.2, 2.44, -4.108], [0.12, 0.13, 0.006], PLATE)
  b.box([0, 1.84, -4.09], [0.05, 0.86, 0.04], body)
  for (const x of [-0.75, 0.2]) b.rod([x, 1.42, -4.13], [x + 0.45, 1.85, -4.13], 0.01, MAT.black)
  b.box([0, 0.95, -4.13], [0.95, 0.3, 0.03], GRILLE)
  for (let i = 0; i < 4; i++) b.box([0, 0.85 + i * 0.07, -4.15], [0.93, 0.014, 0.014], STEEL)
  for (const z of [-4.12, 4.12]) b.box([0, 0.5, z], [2.3, 0.24, 0.2], MAT.plastic)
  plate(b, 0, 0.52, -4.24, GRILLE)
  plate(b, 0, 0.72, 4.16, GRILLE)
}

function truck(b: Builder, v: number) {
  const cab = lacquer(['#c95f1a', '#2a6b3f', '#1b5a96', '#b32626'][v % 4]), trim = lacquer(['#f4c430', '#e8e4da', '#d6336c'][v % 3]), second = lacquer(['#d6336c', '#2a8fc4', '#f0ede2'][v % 3])
  const shell = (rings: Ring[], mat: Material) => b.shell(rings, mat as MeshStandardMaterial)
  // Cab, rounded at the corners, with its painted crown.
  shell([{ p: [0, 1.3, -3.46], w: 1.0, h: 0.66, n: 8 }, { p: [0, 1.36, -3.3], w: 1.14, h: 0.76, n: 12 }, { p: [0, 1.36, -1.75], w: 1.15, h: 0.76, n: 12 }], cab)
  b.box([0, 1.8, -3.46], [1.96, 0.58, 0.05], glass)
  b.box([0, 1.8, -3.48], [0.05, 0.6, 0.05], trim)
  for (const x of [-1, 1]) {
    b.box([x * 1.15, 1.78, -2.62], [0.03, 0.54, 0.95], glass)
    b.box([x * 1.155, 1.1, -2.62], [0.012, 0.6, 1.05], second)
    b.box([x * 1.17, 1.32, -2.25], [0.03, 0.035, 0.16], STEEL)
    b.box([x * 1.12, 0.62, -2.62], [0.2, 0.05, 0.6], STEEL)
    b.tube([[x * 1.05, 2.0, -3.36], [x * 1.34, 2.05, -3.55], [x * 1.36, 1.9, -3.56]], 0.018, MAT.black)
    b.box([x * 1.36, 1.72, -3.56], [0.16, 0.36, 0.06], MAT.black)
    b.box([x * 1.36, 1.72, -3.525], [0.13, 0.32, 0.01], LENS)
    b.cyl([x * 0.82, 0.98, -3.48], 0.15, 0.06, LENS, [Math.PI / 2, 0, 0])
    b.cyl([x * 0.82, 0.98, -3.505], 0.09, 0.05, MAT.lamp, [Math.PI / 2, 0, 0])
    b.blob([x * 1.04, 1.02, -3.42], [0.14, 0.14, 0.12], MAT.amber)
    // Painted eyes over the bumper ward off bad luck.
    b.cyl([x * 0.55, 0.62, -3.575], 0.085, 0.012, INDIA, [Math.PI / 2, 0, 0], 18)
    b.cyl([x * 0.55, 0.62, -3.583], 0.045, 0.012, GRILLE, [Math.PI / 2, 0, 0], 14)
    b.box([x * 0.85, 0.95, 3.5], [0.26, 0.18, 0.04], MAT.tail)
  }
  b.box([0, 2.22, -2.6], [2.34, 0.14, 1.75], trim)
  shell([{ p: [0, 2.44, -3.5], w: 0.85, h: 0.13, n: 5 }, { p: [0, 2.46, -3.2], w: 0.98, h: 0.19, n: 6 }, { p: [0, 2.42, -2.7], w: 0.94, h: 0.12, n: 6 }], cab)
  for (let i = 0; i < 7; i++) b.blob([-0.72 + i * 0.24, 2.45, -3.5], [0.15, 0.15, 0.05], i % 2 ? trim : second)
  for (let i = 0; i < 13; i++) b.rod([-1.02 + i * 0.17, 2.14, -3.52], [-1.02 + i * 0.17, 1.98, -3.53], 0.018, i % 2 ? trim : PLATE) // tassels
  b.box([0, 1.02, -3.49], [1.25, 0.4, 0.05], GRILLE)
  for (let i = 0; i < 5; i++) b.box([0, 0.87 + i * 0.075, -3.52], [1.22, 0.022, 0.02], MAT.chrome)
  b.box([0, 0.62, -3.46], [2.36, 0.3, 0.22], trim)
  plate(b, 0, 0.62, -3.58, GRILLE)
  // Open body: painted panels between posts, a chain, and its load under a roped tarpaulin.
  b.box([0, 0.95, 0.9], [2.32, 0.14, 5.1], MAT.cast)
  for (const x of [-1, 1]) {
    b.box([x * 1.13, 1.55, 0.9], [0.08, 1.1, 5.1], cab)
    for (let z = -1.5; z <= 3.4; z += 0.95) {
      b.box([x * 1.18, 1.55, z], [0.05, 1.14, 0.07], trim)
      if (z < 3) { b.box([x * 1.175, 1.62, z + 0.475], [0.02, 0.6, 0.7], second); b.blob([x * 1.185, 1.62, z + 0.475], [0.02, 0.34, 0.34], trim) }
    }
    b.box([x * 1.18, 2.09, 0.9], [0.06, 0.06, 5.1], STEEL)
    for (const z of [1.2, 2.45]) b.box([x * 1.02, 0.4, z + 0.62], [0.36, 0.44, 0.02], MAT.rubber)
    b.box([x * 1.0, 0.62, -0.6], [0.36, 0.4, 0.8], STEEL) // fuel tank
  }
  b.box([0, 1.55, 3.46], [2.32, 1.1, 0.1], cab)
  b.box([0, 1.6, 3.52], [1.7, 0.6, 0.02], second)
  for (let i = 0; i < 8; i++) b.box([-0.63 + i * 0.18, 1.6, 3.535], [0.11, 0.2, 0.006], INDIA)
  plate(b, 0, 1.12, 3.53, GRILLE)
  shell([{ p: [0, 2.1, -1.55], w: 1.0, h: 0.1 }, { p: [0, 2.3, -0.7], w: 1.1, h: 0.42 }, { p: [0, 2.38, 0.5], w: 1.1, h: 0.55 }, { p: [0, 2.33, 1.5], w: 1.12, h: 0.5 }, { p: [0, 2.36, 2.4], w: 1.09, h: 0.5 }, { p: [0, 2.1, 3.35], w: 1.0, h: 0.12 }], std(['#3f5a46', '#2f5f9a', '#8a5a34'][v % 3], 0, 0.95))
  for (let z = -0.8; z < 3; z += 0.75) rope(b, z)
  for (const x of [-0.7, 0.7]) b.box([x, 0.65, 0.2], [0.18, 0.3, 6.4], MAT.black)
}
/** A rope over a truck's load. */
const rope = (b: Builder, z: number) => b.tube([[-1.14, 2.1, z], [-1.03, 2.55, z], [-0.5, 2.86, z], [0.5, 2.86, z], [1.03, 2.55, z], [1.14, 2.1, z]], 0.014, std('#c9b88a', 0, 0.95))

const SKIN = std('#a8734e', 0, 0.6), JEANS = [std('#33496e', 0, 0.9), std('#2a2d33', 0, 0.9), std('#5a5440', 0, 0.9)]
/** Somebody else's motorbike with them on it: the same machine as those parked, ridden by a whole person. */
function motorbike(b: Builder, v: number) {
  standing(b, v, false)
  const shirt = std(['#3f5573', '#8c3b33', '#4a4d52', '#c9bfae', '#2f6660', '#7a5238'][v % 6], 0, 0.9), jeans = JEANS[v % 3], lid = lacquer(['#17181b', '#e7e9ec', '#b3262a', '#1f4f9c', '#d9a21b', '#3b3f45'][(v + 1) % 6])
  // Hips, a back curved a little forward, and square shoulders.
  b.blob([0, 0.92, 0.27], [0.34, 0.26, 0.32], jeans)
  b.add(new CapsuleGeometry(0.145, 0.3, 6, 16), shirt, [0, 1.17, 0.17], [-0.26, 0, 0], [1.2, 1, 0.8])
  b.capsule([-0.14, 1.375, 0.09], [0.14, 1.375, 0.09], 0.085, shirt)
  b.rod([0, 1.4, 0.07], [0, 1.52, 0.03], 0.055, SKIN)
  // A helmet with its visor, vent and rim.
  b.blob([0, 1.625, 0.015], [0.27, 0.285, 0.32], lid)
  b.blob([0, 1.635, -0.055], [0.235, 0.135, 0.225], glass)
  b.blob([0, 1.545, -0.075], [0.2, 0.09, 0.19], lid)
  b.box([0, 1.755, -0.06], [0.07, 0.02, 0.09], MAT.black)
  for (const s of [-1, 1]) {
    b.capsule([s * 0.2, 1.36, 0.08], [s * 0.29, 1.15, -0.1], 0.052, shirt)
    b.capsule([s * 0.29, 1.15, -0.1], [s * 0.32, 1.07, -0.3], 0.042, v % 2 ? SKIN : shirt)
    b.blob([s * 0.325, 1.05, -0.35], [0.075, 0.075, 0.11], v % 3 ? SKIN : MAT.black)
    b.capsule([s * 0.1, 0.89, 0.22], [s * 0.2, 0.77, -0.13], 0.078, jeans)
    b.capsule([s * 0.2, 0.77, -0.13], [s * 0.17, 0.43, 0.08], 0.056, jeans)
    b.blob([s * 0.18, 0.35, 0.04], [0.095, 0.1, 0.26], v % 2 ? MAT.black : std('#e8e6e0', 0, 0.8))
    b.box([s * 0.18, 0.305, 0.04], [0.09, 0.025, 0.25], MAT.rubber)
  }
  // A rucksack on some, a parcel strapped behind others.
  if (v % 3 === 0) b.add(new CapsuleGeometry(0.13, 0.17, 5, 12), std('#2b2f38', 0, 0.85), [0, 1.2, 0.35], [-0.2, 0, 0], [1.05, 1, 0.72])
  else if (v % 3 === 1) { b.box([0, 0.98, 0.72], [0.4, 0.26, 0.34], std('#a97f4e', 0, 0.9)); b.box([0, 0.98, 0.72], [0.41, 0.27, 0.03], MAT.black) }
}

/** A motorbike or scooter left standing, with nobody on it. */
function standing(b: Builder, v: number, stand = true) {
  const body = lacquer(paint[v % paint.length]), seat = MAT.leather
  for (const s of [-1, 1]) { b.rod([s * 0.075, 0.32, -0.7], [s * 0.075, 0.98, -0.47], 0.024, MAT.alloy); b.rod([s * 0.09, 0.31, 0.7], [s * 0.1, 0.72, 0.52], 0.022, MAT.chrome) }
  b.rod([-0.34, 1.02, -0.36], [0.34, 1.02, -0.36], 0.015, MAT.black)
  for (const s of [-1, 1]) {
    b.rod([s * 0.34, 1.02, -0.36], [s * 0.36, 0.99, -0.26], 0.02, MAT.rubber)
    b.rod([s * 0.24, 1.03, -0.38], [s * 0.32, 1.2, -0.42], 0.007, MAT.black)
    b.blob([s * 0.33, 1.23, -0.42], [0.13, 0.08, 0.03], MAT.black)
    b.blob([s * 0.17, 0.86, -0.58], [0.05, 0.05, 0.07], MAT.amber)
  }
  b.shell([{ p: [0, 0.62, -0.98], w: 0.05, h: 0.02 }, { p: [0, 0.68, -0.75], w: 0.07, h: 0.035 }, { p: [0, 0.62, -0.42], w: 0.05, h: 0.03 }], body)
  if (v % 3 === 2) {
    // A scooter: leg shield, flat floor and a full tail.
    b.shell([{ p: [0, 0.98, -0.5], w: 0.14, h: 0.09 }, { p: [0, 0.75, -0.47], w: 0.2, h: 0.2, n: 4 }, { p: [0, 0.42, -0.34], w: 0.2, h: 0.13, n: 4 }], body)
    b.box([0, 0.34, -0.05], [0.34, 0.07, 0.56], MAT.plastic)
    b.shell([{ p: [0, 0.5, 0.18], w: 0.13, h: 0.18, n: 3 }, { p: [0, 0.6, 0.45], w: 0.19, h: 0.2, n: 3 }, { p: [0, 0.68, 0.9], w: 0.11, h: 0.1, n: 3 }], body)
    b.shell([{ p: [0, 0.78, 0.12], w: 0.13, h: 0.03, n: 4 }, { p: [0, 0.8, 0.4], w: 0.16, h: 0.05, n: 4 }, { p: [0, 0.84, 0.85], w: 0.12, h: 0.035, n: 4 }], seat)
    b.blob([0, 0.97, -0.56], [0.17, 0.13, 0.07], MAT.lamp)
  } else {
    b.shell([{ p: [0, 0.8, -0.42], w: 0.1, h: 0.06 }, { p: [0, 0.86, -0.24], w: 0.15, h: 0.12 }, { p: [0, 0.83, 0.02], w: 0.12, h: 0.1 }, { p: [0, 0.77, 0.16], w: 0.07, h: 0.05 }], body)
    b.shell([{ p: [0, 0.78, 0.1], w: 0.09, h: 0.03, n: 4 }, { p: [0, 0.8, 0.34], w: 0.14, h: 0.05, n: 4 }, { p: [0, 0.87, 0.8], w: 0.1, h: 0.04, n: 4 }], seat)
    b.shell([{ p: [0, 0.68, 0.12], w: 0.11, h: 0.09, n: 4 }, { p: [0, 0.71, 0.5], w: 0.11, h: 0.08, n: 4 }, { p: [0, 0.79, 0.9], w: 0.05, h: 0.03 }], body)
    b.box([0, 0.42, -0.02], [0.24, 0.24, 0.36], MAT.cast)
    b.box([0, 0.6, -0.1], [0.2, 0.2, 0.18], MAT.alloy)
    b.rod([0, 0.86, -0.42], [0, 0.34, -0.26], 0.03, MAT.black)
    b.rod([0.1, 0.4, -0.3], [0.13, 0.27, 0.1], 0.024, MAT.chrome)
    b.rod([0.13, 0.27, 0.1], [0.17, 0.4, 0.85], 0.045, MAT.chrome)
    b.blob([0, 0.9, -0.57], [0.17, 0.17, 0.12], MAT.lamp)
  }
  b.box([0, 0.72, 0.93], [0.15, 0.07, 0.04], MAT.tail)
  b.box([0, 0.55, 0.97], [0.2, 0.13, 0.015], std('#b81f1f', 0, 0.5))
  if (stand) b.rod([-0.1, 0.3, 0.02], [-0.27, 0.01, 0.1], 0.014, MAT.black)
  // Mudguards, chain, pegs, levers and cables: what the eye looks for up close.
  b.add(new TorusGeometry(0.335, 0.045, 5, 16, Math.PI * 0.62), v % 3 === 2 ? body : MAT.black, [0, 0.31, 0.7], [0, Math.PI / 2, 0], [1, 1, 1])
  b.box([-0.085, 0.31, 0.36], [0.02, 0.06, 0.66], MAT.black)
  for (const s of [-1, 1]) {
    b.box([s * 0.2, 0.32, 0.03], [0.16, 0.025, 0.05], MAT.rubber)
    b.box([s * 0.17, 0.42, 0.42], [0.11, 0.022, 0.04], MAT.rubber)
    b.rod([s * 0.24, 1.0, -0.42], [s * 0.36, 0.99, -0.38], 0.005, STEEL)
    b.tube([[s * 0.24, 1.02, -0.38], [s * 0.15, 1.02, -0.52], [s * 0.05, 0.8, -0.5]], 0.006, MAT.black)
    b.blob([s * 0.14, 0.74, 0.86], [0.05, 0.045, 0.06], MAT.amber)
  }
  b.box([0, 1.07, -0.44], [0.17, 0.06, 0.09], MAT.black, [0.5, 0, 0])
  b.tube([[-0.13, 0.78, 0.62], [-0.12, 0.87, 0.92], [0.12, 0.87, 0.92], [0.13, 0.78, 0.62]], 0.012, STEEL)
  // Bars that guard the engine and a passenger's clothes, clocks, a brake caliper, the plate's lamp.
  if (v % 3 !== 2) b.tube([[-0.05, 0.62, -0.36], [-0.27, 0.56, -0.34], [-0.28, 0.36, -0.3], [-0.08, 0.28, -0.24]], 0.012, STEEL)
  if (v % 3 !== 2) b.tube([[0.05, 0.62, -0.36], [0.27, 0.56, -0.34], [0.28, 0.36, -0.3], [0.08, 0.28, -0.24]], 0.012, STEEL)
  b.tube([[-0.13, 0.7, 0.46], [-0.18, 0.6, 0.5], [-0.18, 0.42, 0.66], [-0.13, 0.36, 0.72]], 0.009, STEEL)
  b.tube([[-0.13, 0.68, 0.84], [-0.18, 0.58, 0.82], [-0.18, 0.42, 0.7]], 0.009, STEEL)
  for (const x of [-0.045, 0.045]) b.cyl([x, 1.105, -0.42], 0.037, 0.016, LENS, [1.0, 0, 0], 14)
  b.box([0.075, 0.4, -0.61], [0.035, 0.09, 0.06], MAT.cast)
  b.box([0, 0.63, 0.965], [0.07, 0.022, 0.03], LENS)
  b.rod([0.16, 1.02, -0.4], [0.16, 1.02, -0.34], 0.012, std('#b81f1f', 0, 0.5))
  for (const s of [-1, 1]) b.box([s * 0.1, 0.42, -0.62], [0.012, 0.05, 0.03], MAT.amber)
  // Some have a helmet left on the mirror, or a bag on the hook.
  if (stand && v % 4 === 1) { b.blob([0.34, 1.12, -0.36], [0.25, 0.24, 0.29], lacquer('#2a2d33')); b.blob([0.34, 1.12, -0.42], [0.21, 0.11, 0.21], glass) }
  if (v % 3 !== 2) {
    // Fins on the barrel, the crankcase cover, and a kick-start.
    for (let i = 0; i < 5; i++) b.box([0, 0.53 + i * 0.035, -0.1], [0.235, 0.01, 0.215], MAT.cast)
    b.cyl([0.115, 0.4, 0.03], 0.1, 0.045, STEEL)
    b.cyl([-0.115, 0.4, 0.05], 0.085, 0.04, MAT.cast)
    b.rod([0.15, 0.4, 0.14], [0.19, 0.5, 0.22], 0.01, STEEL)
    b.box([0, 0.62, -0.985], [0.17, 0.11, 0.012], PLATE)
  }
}

/** How many different paint jobs each kind has */
const LOOKS: Record<VehicleKind, number> = { car: 6, bus: 12, truck: 12, motorbike: 6, microbus: 4 }
const moulds = new Map<string, { body: Group; wheel: Group; far: Group }>()
const wheels = new Map<VehicleKind, Group>()
const radiusOf = (kind: VehicleKind) => (kind === 'car' ? 0.34 : kind === 'microbus' ? 0.35 : kind === 'motorbike' ? 0.31 : 0.52)

/** Shapes are made once for each look, and every vehicle after that shares them. */
function mould(kind: VehicleKind, variant: number) {
  const look = variant % LOOKS[kind], key = `${kind}${look}`
  let made = moulds.get(key)
  if (!made) {
    const b = new Builder()
    ;({ car, bus, truck, motorbike, microbus })[kind](b, look)
    let rim = wheels.get(kind)
    if (!rim) wheels.set(kind, (rim = merged(wheel(kind, radiusOf(kind), kind === 'car' || kind === 'microbus' ? 0.22 : kind === 'motorbike' ? 0.11 : 0.34))))
    const body = merged(b.build(), true), far = new Group()
    // The whole thing in far fewer triangles, wheels standing still, for the other end of the street.
    const whole = body.clone()
    whole.add(...wheelsOf(kind, rim))
    whole.updateMatrixWorld(true)
    const lists = new Map<Material, BufferGeometry[]>()
    whole.traverse((o) => { if (o instanceof Mesh) (lists.get(o.material) ?? lists.set(o.material, []).get(o.material)!).push(o.geometry.clone().applyMatrix4(o.matrixWorld)) })
    for (const [material, list] of lists) {
      const mesh = new Mesh(coarse(mergeGeometries(list), kind === 'motorbike' ? 0.08 : kind === 'car' ? 0.13 : kind === 'microbus' ? 0.16 : 0.2), material)
      mesh.castShadow = mesh.userData.shared = true
      far.add(mesh)
    }
    moulds.set(key, (made = { body, wheel: rim, far }))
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

/** Its wheels, each in its place. */
function wheelsOf(kind: VehicleKind, rim: Group): Group[] {
  const [hw, , hl] = SIZE[kind], out: Group[] = []
  const axles = kind === 'motorbike' ? [-0.7, 0.7] : kind === 'car' ? [-1.27, 1.22] : kind === 'microbus' ? [-1.72, 1.5] : kind === 'bus' ? [-2.8, 2.5] : [-2.5, 1.4, 2.6]
  for (const z of axles) for (const side of kind === 'motorbike' ? [0] : [-1, 1]) {
    const w = rim.clone()
    w.position.set(side * (hw - 0.08), radiusOf(kind), kind === 'motorbike' ? z : z * (hl / Math.max(hl, Math.abs(z) + 0.5)))
    out.push(w)
  }
  return out
}

export function buildVehicle(kind: VehicleKind, variant: number): Vehicle {
  const from = mould(kind, variant)
  const group = from.body.clone()
  const radius = radiusOf(kind)
  const turning = wheelsOf(kind, from.wheel)
  group.add(...turning)
  const far = from.far.clone()
  far.visible = false
  group.add(far)
  const fine = group.children.filter((o) => o !== far)
  return { group, wheels: turning, radius, detail(full) { if (far.visible === !full) return; far.visible = !full; for (const o of fine) o.visible = full } }
}

const parked = new Map<string, Group>()
/** One that will never move: wheels and all in one piece. */
export function parkedVehicle(kind: VehicleKind, variant: number): Group {
  const key = `${kind}${variant % LOOKS[kind]}`
  let whole = parked.get(key)
  if (!whole) {
    let { group } = buildVehicle(kind, variant)
    group.children.at(-1)!.removeFromParent() // the simple shape
    if (kind === 'motorbike') {
      const b = new Builder()
      standing(b, variant % LOOKS.motorbike)
      const wheels = buildVehicle(kind, variant).wheels
      group = merged(b.build(), true)
      group.add(...wheels)
      // Resting on its stand.
      group.rotation.z = 0.1
    }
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

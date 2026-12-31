// The parts of the valley built in Blender (scripts/blender): 250 m tiles and landmarks, loaded as
// the rider comes near, with the trees, parked bikes and pigeons that stand in them. The files carry
// shapes, colours and material names; the look comes from here, out of the same textures as the
// generated streets.
import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, Group, InstancedMesh, Material, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Quaternion, Vector3,
} from 'three'
import { noParking } from './known'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import type { Valley } from '../../shared/valley'
import { materials } from '../materials'
import { PLANTS } from '../plants'
import { stained, mottled, weathered } from '../shading'
import { still } from '../still'
import { parkedVehicle } from '../vehicles'
import { chainlink, granite } from './airside'
import { asRoad } from './far'
import { boudhaArt } from './boudhaart'
import { makeBirds, type Birds } from './birds'
import { farCopy } from './coarse'
import { SCALE, type Kit, type Surface } from './kit'
import { WAITING } from './busparks'
import { furnishSquare, layoutOf, type SquareData } from './square'
import { carved, courses, flagstone, herringbone } from './stone'
import { SLAB_REPEAT, slabs } from './shopart'
import { makeStatue } from './statue'
import { makeRides } from './rides'
import { thin, type Thin } from './thin'

/** x0, z0, x1, z1 */
type Rect = [number, number, number, number]
/** Everything in metres from the valley middle */
interface Manifest {
  tiles: { file: string; rect: Rect }[]
  landmarks: { file: string; rect: Rect; clears: [number, number][][]; /** Its grounds: no street poles or wires */ grounds?: [number, number][][]; /** A walled campus: inside there are only lawns and trees, never shops, stalls or street fences */ campus?: [number, number][][]; tall?: boolean; /** Guardians of its own, set down when it is furnished */ lions?: SquareData['lions'] }[]
  newRoad: [number, number][][]
  /** Outlines of the flagged ground of Basantapur Durbar Square */
  paved: [number, number][][]
  /** x, z, size */
  trees: [number, number, number][]
  shrubs: [number, number, number][]
  /** x, z, heading */
  bikes: [number, number, number][]
  /** x, z, radius, how many */
  flocks: [number, number, number, number][]
  lions?: SquareData['lions']
  statues?: SquareData['statues']
}

type Collide = (vertices: Float32Array, indices: Uint32Array) => () => void

interface Model {
  file: string
  /** In world coordinates */
  rect: Rect
  /** Seen from across the city */
  tall?: boolean
  state: 'idle' | 'loading' | 'ready' | 'failed'
  group?: Group
  lods: Object3D[]
  solid: Object3D | null
  free: (() => void) | null
}


/** How near a tile must be for each level of detail */
const DETAIL = { low: [40, 170], medium: [85, 260], high: [160, 420], ultra: [160, 420] }
/** Shut in by houses, two squares side by side: each at its finest only from within or close by */
const ENCLOSED = /bhaktapur|taumadhi|patan|boudha-/
/** Too small in those squares for a shadow of their own */
const SMALL = new Set(['gilt', 'lattice', 'metal', 'cloth', 'dark'])
/** Ground surfaces and thin things throw no shadow worth drawing */
const FLAT = new Set(['concrete', 'paving', 'road', 'sign', 'glass', 'lit', 'string', 'lamp', 'tarmac', 'marking', 'lawn', 'slabs', 'herring', 'clear', 'blueglass', 'panel', 'stonefloor', 'chain'])

/** A round outline. */
const circle = (x: number, z: number, r: number): [number, number][] => Array.from({ length: 20 }, (_, k) => [x + Math.cos((k * Math.PI) / 10) * r, z + Math.sin((k * Math.PI) / 10) * r])
/** The ring people walk round Boudhanath (OpenStreetMap), and the ground beside it: outwards, then back along the inner edge */
const KORA: [number, number][] = [[-238.2, -3460.4], [-254.6, -3439], [-269.7, -3428.7], [-292.4, -3423.2], [-307.3, -3424.3], [-325, -3429.7], [-341.6, -3442.7], [-349.9, -3458.9], [-351.1, -3483.2], [-349.3, -3495.3], [-345.8, -3503.4], [-334.9, -3517.3], [-317.9, -3527.7], [-297.8, -3533], [-284.3, -3532.7], [-269.5, -3528.5], [-263.4, -3522.7], [-256.3, -3509.9], [-251.5, -3492], [-243.3, -3484.4]]
const around = (line: [number, number][], out: number, back: number) => {
  const off = (by: number) => [...line, line[0]].map(([x, z]): [number, number] => { const d = Math.hypot(x + 300, z + 3480); return [x + ((x + 300) / d) * by, z + ((z + 3480) / d) * by] })
  return [...off(out), ...off(back).reverse()]
}
/** The old squares besides Basantapur: where people sell and gather, from the valley's middle. The numbers are estimates. */
const COURTS: { id: string; at: [number, number]; ring: [number, number][]; sellers: number; talkers: number; shrines?: number; rickshaws?: number; flags?: number; /** How far off its stalls and people are drawn, metres from the middle: less where houses hide them */ reach?: number; bollards?: [number, number, number, number][]; /** Taken by something that is no model and no house */ blocked?(x: number, z: number): boolean }[] = [
  ...WAITING,
  { id: 'patan', at: [-3932, 1862], ring: [[-3944, 1770], [-3916, 1777], [-3908, 1798], [-3919.5, 1812], [-3933, 1866], [-3944, 1914], [-3952, 1899], [-3990, 1870], [-3978, 1850], [-3966, 1822], [-3958, 1802], [-3948, 1784]], sellers: 8, talkers: 5, rickshaws: 2, shrines: 0, flags: 0, reach: 125, bollards: [[-3924, 1792, -3913.5, 1795]] },
  { id: 'boudha', at: [-295, -3480], ring: around(KORA, 6.5, -5), sellers: 7, talkers: 5, shrines: 0, flags: 0 },
  { id: 'pashupati', at: [-1610, -2262], ring: [[-1690, -2330], [-1545, -2330], [-1545, -2195], [-1690, -2195]], sellers: 8, talkers: 5, shrines: 2, flags: 1 },
  { id: 'swayambhu', at: [-7354, -2756], ring: circle(-7354.3, -2755.9, 27), sellers: 5, talkers: 3, flags: 0 },
  { id: 'bhadrakali', at: [-4757, -1019], ring: [[-4775, -1026], [-4737, -1026], [-4736, -1004], [-4775, -1003]], sellers: 5, talkers: 3, shrines: 1, flags: 0 },
  { id: 'ratnapark', at: [-4906, -1772], ring: [[-4975, -1828], [-4915, -1806], [-4860, -1786], [-4845, -1715], [-4900, -1732], [-4975, -1755]], sellers: 5, talkers: 7, shrines: 0, flags: 0 },
  { id: 'tundikhel', at: [-4920, -1440], ring: [[-5020, -1400], [-4825, -1400], [-4825, -1530], [-5000, -1530]], sellers: 4, talkers: 8, shrines: 0, flags: 0 },
  { id: 'funpark', at: [-4482, -1230], ring: [[-4512, -1300], [-4452, -1290], [-4446, -1200], [-4460, -1182], [-4510, -1190]], sellers: 7, talkers: 6, shrines: 0, flags: 2 },
  { id: 'dreams', at: [-4943, -2663], ring: [[-4990, -2690], [-4915, -2690], [-4915, -2645], [-4990, -2645]], sellers: 0, talkers: 5, shrines: 0, flags: 0 },
  { id: 'narayanhiti', at: [-4640, -2690], ring: [[-4675, -2715], [-4590, -2705], [-4600, -2640], [-4670, -2640]], sellers: 0, talkers: 4, shrines: 0, flags: 0 },
  { id: 'stadium', at: [-4992, -478], ring: [[-5003, -490], [-4975, -488], [-4972, -462], [-4996, -462]], sellers: 3, talkers: 2, shrines: 0, flags: 0 },
  { id: 'cricket', at: [-7340, 1225], ring: [[-7362, 1246], [-7336, 1243], [-7330, 1222], [-7350, 1222]], sellers: 2, talkers: 3, shrines: 0, flags: 1 },
  { id: 'bhaktapur', at: [6235, 1982], ring: [[6184, 1965], [6199, 1964], [6279, 1972], [6289, 1957], [6310, 1957], [6312, 1996], [6270, 1983], [6262, 2013], [6244, 2010], [6245, 1996], [6203, 1991], [6184, 1989]], sellers: 7, talkers: 5, shrines: 0, rickshaws: 2, flags: 0, reach: 125 },
  { id: 'taumadhi', at: [6336, 2085], ring: [[6330, 2060], [6312, 2098], [6345, 2110], [6362, 2103], [6366, 2079], [6350, 2073]], sellers: 5, talkers: 3, shrines: 0, rickshaws: 2, flags: 0, reach: 95 },
]

const loader = new GLTFLoader()
loader.setMeshoptDecoder(MeshoptDecoder)

export function makeModels(kit: Kit, valley: Valley, collide: Collide, maps: boolean, /** The look of every road */ street: MeshStandardMaterial) {
  const flat = (p: ConstructorParameters<typeof MeshStandardMaterial>[0]) => new MeshStandardMaterial({ vertexColors: true, ...p })
  const plaster = kit.surfaces.plaster as MeshStandardMaterial, concrete = kit.surfaces.concrete as MeshStandardMaterial
  const worn = flagstone(), screen = carved(), brickway = courses(), long = slabs(), herring = herringbone()
  // The scripts give these a repeat of 1.6 m; twice that before the pattern comes round again.
  for (const t of [brickway.map, brickway.normalMap]) t.repeat.set(0.5, 0.5)
  // Bricks a quarter of a metre long, laid slantwise to the palace.
  for (const t of [herring.map, herring.normalMap]) { t.repeat.set(0.8, 0.8); t.rotation = Math.PI / 4 }
  for (const t of [long.map, long.normalMap]) t.repeat.set(1 / SLAB_REPEAT[0], 1 / SLAB_REPEAT[1])
  /** The same brick as elsewhere, warmed to the orange or red of the old palaces. */
  const warmed = (from: Material, red: number, green: number, blue: number) => {
    const m = from.clone() as MeshStandardMaterial
    m.onBeforeCompile = from.onBeforeCompile
    m.customProgramCacheKey = from.customProgramCacheKey
    m.color.setRGB(red, green, blue)
    // Light thrown up from the paving, which the sky alone does not give a wall in shade.
    m.emissiveMap = m.map
    m.emissive.setRGB(1, 0.55, 0.38)
    return m
  }
  const laid = (from: MeshStandardMaterial, by: number) => {
    const m = from.clone()
    m.onBeforeCompile = from.onBeforeCompile
    m.customProgramCacheKey = from.customProgramCacheKey
    Object.assign(m, { polygonOffset: true, polygonOffsetFactor: -by, polygonOffsetUnits: -by * 4 })
    return m
  }
  const own = {
    // Painted stucco and dressed stone: the grain of the textures, in their own colours.
    render: weathered(flat({ roughness: 0.62, normalMap: plaster.normalMap, aoMap: plaster.aoMap }), 0.16),
    /** The army headquarters: fresh white paint, bright in the shade too. */
    whitewash: flat({ roughness: 0.6, normalMap: plaster.normalMap, emissive: new Color('#ffffff'), emissiveIntensity: 0.1 }),
    stone: weathered(flat({ roughness: 0.72, map: worn, normalMap: concrete.normalMap, color: new Color('#cdc8c0') }), 0.38),
    lattice: flat({ roughness: 0.7, map: screen }),
    slabs: weathered(flat({ roughness: 0.82, map: long.map, normalMap: maps ? long.normalMap : null }), 0.3),
    brick: warmed(kit.surfaces.brick, 2.5, 1.22, 0.74),
    oldbrick: warmed(kit.surfaces.oldbrick, 2.5, 1.22, 0.74),
    paint: flat({ roughness: 0.55 }),
    // The airfield lies flat on the ground and its markings on that: each is drawn in front of what
    // it covers, or it would flicker from far off.
    // The same tarmac as every other road; the airfield keeps its pale one.
    tarmac: laid(street, 2),
    road: laid(street, 2),
    apron: laid(kit.surfaces.road as MeshStandardMaterial, 2),
    // The same grass as on every other green in the valley.
    lawn: laid(kit.surfaces.lawn as MeshStandardMaterial, 1),
    marking: flat({ roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -16 }),
    gilt: flat({ roughness: 0.26, metalness: 0.9, envMapIntensity: 1.8, emissive: new Color('#3a2500'), emissiveIntensity: 0.25 }),
    metal: flat({ roughness: 0.38, metalness: 0.65 }),
    cloth: flat({ roughness: 0.85, side: DoubleSide }),
    foliage: flat({ roughness: 1, side: DoubleSide }),
    /** Nepal Telecom's bands of blue, and clear panes: the cone over Dharahara's stump, jets of water */
    blueglass: flat({ roughness: 0.14, metalness: 0.35, envMapIntensity: 1.6 }),
    clear: flat({ color: new Color('#cfe6ea'), roughness: 0.06, metalness: 0.1, envMapIntensity: 2, transparent: true, opacity: 0.3, depthWrite: false, side: DoubleSide }),
    glass: new MeshStandardMaterial({ color: '#1d2a33', roughness: 0.06, metalness: 0.7, envMapIntensity: 2.4 }),
    lit: new MeshStandardMaterial({ color: '#2a3038', roughness: 0.15, metalness: 0.4, emissive: new Color('#ffbf66'), emissiveIntensity: 0 }),
    lamp: flat({ roughness: 0.3, emissive: new Color('#ffdf9a'), emissiveIntensity: 0.05 }),
    string: flat({ roughness: 0.5, emissive: new Color('#ffc24d'), emissiveIntensity: 0 }),
  }
  /** Some surfaces come already worn, and the change cannot be made twice. */
  const weary = (m: MeshStandardMaterial) => (m.customProgramCacheKey().includes('worn') ? m : weathered(m, 0.2))
  const aged = (from: Material) => mottled(stained(weary(from as MeshStandardMaterial), 0.38), 0.34, '#4a3b30')
  /** The game's roof tiles, a shade duller. A copy: the towns keep theirs. */
  const roofing = () => {
    const from = kit.surfaces.tiles as MeshStandardMaterial, tiles = from.clone()
    tiles.onBeforeCompile = from.onBeforeCompile
    tiles.customProgramCacheKey = from.customProgramCacheKey
    tiles.color.set('#bba79c')
    return tiles
  }
  /**
   * The better colours, first made for Basantapur and now on every old square and temple.
   * The plaster picture is grey, so its colour is turned up to leave the walls limewash white.
   */
  const redone = {
    render: stained(weathered(flat({ roughness: 0.8, map: plaster.map, color: new Color(2.3, 2.18, 1.98), normalMap: plaster.normalMap, aoMap: plaster.aoMap }), 0.16), 0.3),
    // A wall of one brick from end to end looks new: these have patches, repairs and rain runs.
    brick: aged(warmed(kit.surfaces.brick, 1.8, 1.2, 0.95)),
    oldbrick: aged(warmed(kit.surfaces.oldbrick, 1.8, 1.2, 0.95)),
    // Old tiles darken and green in places, and no two slopes have weathered alike.
    tiles: mottled(weary(roofing()), 0.55, '#3f3a22'),
    paving: weathered(flat({ roughness: 0.88, color: new Color().setRGB(0.42, 0.58, 0.68), map: brickway.map, normalMap: maps ? brickway.normalMap : null }), 0.34),
    herring: mottled(weathered(flat({ roughness: 0.9, color: new Color().setRGB(0.42, 0.58, 0.68), map: herring.map, normalMap: maps ? herring.normalMap : null }), 0.34), 0.2, '#5a4a3a'),
  }
  /** Bhaktapur's own: warm pale stone, oiled brown timber and browner tiles, with light thrown up from the brick floor. */
  const lifted = (from: Material, colour: [number, number, number], fill: number) => {
    const m = laid(from as MeshStandardMaterial, 0)
    m.polygonOffset = false
    m.color.setRGB(...colour)
    m.emissiveMap = m.map
    m.emissive.setRGB(1, 0.8, 0.6)
    m.emissiveIntensity = fill
    return m
  }
  const bhaktapur = {
    stone: lifted(own.stone, [1, 0.89, 0.75], 0.13),
    wood: lifted(kit.surfaces.wood, [1.7, 1.45, 1.25], 0.1),
    tiles: lifted(redone.tiles, [0.52, 0.6, 0.55], 0.03),
    // Laid over the lanes too, so drawn in front of them however far off.
    herring: laid(redone.herring, 3),
    slabs: laid(own.slabs, 3),
  }
  /** Swayambhu's: greyer stone, worn flags laid over the hill, and Bhaktapur's browner timber and tiles. */
  const swayambhu = {
    stone: lifted(own.stone, [1, 0.95, 0.87], 0.1),
    slabs: laid(own.slabs, 3),
    wood: bhaktapur.wood,
    tiles: bhaktapur.tiles,
  }
  /** The airport's own: orange terracotta brick, signs that shine by themselves, a polished floor and wire fences. */
  const airport = {
    brick: mottled(warmed(kit.surfaces.brick, 2.7, 1.3, 0.62), 0.2, '#8a5a40'),
    render: redone.render,
    tiles: redone.tiles,
    tarmac: own.apron,
    panel: new MeshBasicMaterial({ vertexColors: true }),
    stonefloor: flat({ roughness: 0.28, metalness: 0.05, map: granite(), envMapIntensity: 0.7 }),
    chain: flat({ roughness: 0.6, metalness: 0.3, map: chainlink(), alphaTest: 0.32, side: DoubleSide }),
  }
  /** Boudhanath's own: the painted sheet, terraces of red-brown wash with years of rain in them, streaks of lime, and the ring's brick floor. */
  const art = boudhaArt(maps ? 2 : 1)
  const boudha = {
    render: lifted(redone.render, [2.3, 2.18, 1.98], 0),
    boudhaart: flat({ roughness: 0.7, map: art, emissive: new Color('#ffffff'), emissiveMap: art, emissiveIntensity: 0.04 }),
    concrete: mottled(weathered(flat({ roughness: 0.92, map: plaster.map, color: new Color(1.95, 1.9, 1.82), normalMap: plaster.normalMap, aoMap: plaster.aoMap }), 0.4), 0.3, '#5a3c32'),
    marking: flat({ roughness: 0.95, map: plaster.map, color: new Color(2.4, 2.3, 2.1), polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }),
    wood: lifted(kit.surfaces.wood, [2.3, 1.95, 1.7], 0.12),
    brick: lifted(redone.brick, [2.7, 1.95, 1.6], 0.16),
    tiles: lifted(redone.tiles, [0.72, 0.72, 0.68], 0.05),
    herring: laid(redone.herring, 3),
    slabs: laid(own.slabs, 3),
  }
  /** Patan's: orange-brown tiles, red brick, dark weathered stone and a tan brick floor. */
  const patan = {
    stone: lifted(own.stone, [0.82, 0.73, 0.62], 0.12),
    wood: lifted(kit.surfaces.wood, [2.0, 1.62, 1.3], 0.42),
    tiles: lifted(redone.tiles, [1.05, 1.24, 0.96], 0.08),
    brick: lifted(redone.brick, [2.45, 1.7, 1.45], 0.62),
    oldbrick: lifted(redone.oldbrick, [2.45, 1.7, 1.45], 0.62),
    herring: laid(redone.herring, 3),
    paving: laid(redone.paving, 0),
    gilt: laid(own.gilt, 0),
  }
  // Gilt copper in the palace's shade, warm rather than green.
  patan.gilt.emissive.set('#6b3d0c')
  patan.gilt.emissiveIntensity = 0.5
  patan.paving.color.setRGB(0.62, 0.55, 0.45)
  patan.herring.color.setRGB(0.62, 0.55, 0.45)
  // After dark the palace is lit warmly, as monuments are: its own colours, faintly glowing, and the
  // carved windows a little more, as from lamps behind them. The strengths are estimates.
  const glow = Object.entries({ render: 0.05, brick: 0.3, oldbrick: 0.3, lattice: 0.6 }).map(([name, strength]) => {
    const material = ((redone as Record<string, Material>)[name] ?? (own as Record<string, Material>)[name]) as MeshStandardMaterial
    // A copy for the lattice: the other squares share the first one.
    const lit = name === 'lattice' ? material.clone() : material
    if (name === 'lattice') (redone as Record<string, Material>)[name] = lit
    lit.emissive = new Color('#ffa858')
    lit.emissiveMap = lit.map
    lit.emissiveIntensity = 0
    return { material: lit, strength }
  })
  /** 0 by day, 1 at night. */
  const night = (dark: number) => { for (const g of glow) g.material.emissiveIntensity = g.strength * dark }
  const BASANTAPUR = /basantapur|bhadrakali|patan|bhaktapur|taumadhi|boudha|pashupati|swayambhu|tiles\/15_2[45]/
  const airside = (file: string) => /airport|airfield/.test(file)
  const look = (name: string, file: string): Material => (airside(file) ? (airport as Record<string, Material>)[name] : undefined) ?? (name === 'render' && file.includes('army') ? own.whitewash : /bhaktapur|taumadhi/.test(file) ? (bhaktapur as Record<string, Material>)[name] : /patan/.test(file) ? (patan as Record<string, Material>)[name] : /boudha/.test(file) ? (boudha as Record<string, Material>)[name] : undefined)
    ?? (/landmarks\/swayambhu/.test(file) ? (swayambhu as Record<string, Material>)[name] : undefined)
    ?? (BASANTAPUR.test(file) ? (redone as Record<string, Material>)[name] : undefined)
    ?? (own as Record<string, Material>)[name] ?? kit.surfaces[name as Surface] ?? own.paint
  const plants = materials(maps)

  const root = new Group()
  const models: Model[] = []
  const parked: Thin[] = []
  let birds: Birds | null = null
  /** Trees and shrubs, a block of the town to a mesh, so that only those near are drawn. */
  const woods: { x: number; z: number; meshes: InstancedMesh[] }[] = []
  let manifest: Manifest | null = null
  /** The other old squares, furnished once the rider is near and it is known where their walls stand. */
  const courts = COURTS.map((c) => ({ ...c, made: null as ReturnType<typeof furnishSquare> | null, asked: false }))
  let square: ReturnType<typeof furnishSquare> | null = null
  let statue: ReturnType<typeof makeStatue> | null = null
  let rides: ReturnType<typeof makeRides> | null = null
  let dark = 0
  let gone = false
  /** Goes up once the town the models replace is known */
  let version = 0

  const toWorld = ([x0, z0, x1, z1]: Rect): Rect => [valley.x + x0, valley.z + z0, valley.x + x1, valley.z + z1]
  const groundAt = (x: number, z: number) => valley.ground(x, z)

  function furnish(m: Manifest) {
    const size = new Vector3(), at = new Vector3(), turn = new Quaternion(), up = new Vector3(0, 1, 0), matrix = new Matrix4(), shade = new Color()
    const plant = (all: [number, number, number][], kind: 'tree' | 'shrub', y: number) => {
      const model = PLANTS[kind]
      const blocks = new Map<string, [number, number, number][]>()
      for (const t of all) {
        const key = `${Math.floor(t[0] / 150)},${Math.floor(t[1] / 150)}`
        blocks.set(key, [...(blocks.get(key) ?? []), t])
      }
      for (const [key, list] of blocks) {
        const meshes = [new InstancedMesh(model.leaves, kind === 'shrub' ? plants.shrub : plants.leaf, list.length)]
        if (model.wood) meshes.push(new InstancedMesh(model.wood, plants.bark, list.length))
        list.forEach(([x, z, s], i) => {
          const wx = valley.x + x, wz = valley.z + z
          matrix.compose(at.set(wx, groundAt(wx, wz) + y, wz), turn.setFromAxisAngle(up, i * 2.4), size.setScalar(s))
          meshes.forEach((mesh) => mesh.setMatrixAt(i, matrix))
          // The old wood on Swayambhu's hill is darker than the town's trees, and no two crowns are alike.
          if (Math.hypot(x + 7290, z + 2750) < 260) meshes[0].setColorAt(i, shade.setRGB(0.4 + ((i * 7) % 10) * 0.024, 0.46 + ((i * 3) % 10) * 0.024, 0.36 + ((i * 7) % 10) * 0.012))
        })
        for (const mesh of meshes) {
          mesh.computeBoundingSphere()
          mesh.castShadow = mesh.receiveShadow = true
          mesh.userData.shared = true
          root.add(mesh)
        }
        const [i, j] = key.split(',').map(Number)
        woods.push({ x: valley.x + (i + 0.5) * 150, z: valley.z + (j + 0.5) * 150, meshes })
      }
    }
    plant(m.trees, 'tree', 0)
    plant(m.shrubs, 'shrub', 0.55)
    // Parked bikes of one colour are drawn together, and none from further off than they can be made out.
    const sorts = new Map<number, Matrix4[]>()
    m.bikes.forEach(([x, z, heading], i) => {
      // None along streets where parking is banned.
      if (noParking(x, z)) return
      const wx = valley.x + x, wz = valley.z + z, sort = (i * 7 + 3) % 6
      ;(sorts.get(sort) ?? sorts.set(sort, []).get(sort)!).push(new Matrix4().makeRotationY(heading).setPosition(wx, groundAt(wx, wz), wz))
    })
    for (const [sort, places] of sorts) for (const part of parkedVehicle('motorbike', sort).children as Mesh[]) {
      const [mesh, far] = [part.geometry, farCopy(part.geometry, 0.09)].map((shape) => {
        const mesh = new InstancedMesh(shape, part.material, places.length)
        places.forEach((at, i) => mesh.setMatrixAt(i, at))
        mesh.computeBoundingSphere()
        mesh.castShadow = true
        mesh.userData.shared = true
        root.add(mesh)
        return mesh
      })
      parked.push(thin(mesh, 160, far, 16))
    }
    birds = makeBirds(groundAt, m.flocks.map(([x, z, r, n]) => [valley.x + x, valley.z + z, r, n]))
    root.add(birds.root)
  }

  void fetch('/models/valley/manifest.json').then((r) => (r.ok ? r.json() : null)).then((m: Manifest | null) => {
    if (!m || gone) return
    manifest = m
    for (const t of [...m.tiles, ...m.landmarks]) models.push({ file: t.file, rect: toWorld(t.rect), tall: 'tall' in t && !!t.tall, state: 'idle', lods: [], solid: null, free: null })
    furnish(m)
    square = furnishSquare(valley, m, collide)
    root.add(square.root)
    statue = makeStatue(valley)
    root.add(statue.root)
    rides = makeRides(valley)
    root.add(rides.root)
    version++
  }).catch(() => {})

  /** Lawns come without texture coordinates: the grass is laid on the ground itself, by the metre. */
  function asGrass(o: Mesh) {
    const p = o.geometry.getAttribute('position'), uv = new Float32Array(p.count * 2), v = new Vector3()
    o.updateWorldMatrix(true, false)
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); uv[i * 2] = v.x / SCALE.lawn; uv[i * 2 + 1] = v.z / SCALE.lawn }
    o.geometry.setAttribute('uv', new BufferAttribute(uv, 2))
  }

  function load(model: Model) {
    model.state = 'loading'
    loader.load(`/models/valley/${model.file}`, (gltf) => {
      if (gone) return
      const group = gltf.scene
      group.position.set(valley.x, valley.y, valley.z)
      group.traverse((o) => {
        if (!(o instanceof Mesh)) return
        const name = (o.material as Material).name
        ;(o.material as Material).dispose()
        o.material = look(name, model.file)
        if (name === 'lawn') asGrass(o)
        if (name === 'road' || (name === 'tarmac' && !airside(model.file))) asRoad(o)
        o.castShadow = !FLAT.has(name) && !((ENCLOSED.test(model.file) || /boudha/.test(model.file)) && SMALL.has(name))
        o.receiveShadow = name !== 'lamp' && name !== 'string'
      })
      model.lods = [0, 1, 2].map((k) => group.getObjectByName(`lod${k}`)!).filter(Boolean)
      model.solid = group.getObjectByName('collision') ?? null
      model.solid?.removeFromParent()
      model.solid?.position.add(group.position)
      model.solid?.updateMatrixWorld(true)
      model.group = group
      root.add(still(group))
      model.state = 'ready'
    }, undefined, () => { model.state = 'failed' })
  }

  /** One solid mesh out of the collision shapes, at their places in the world. */
  function harden(solid: Object3D) {
    const vertices: number[] = [], indices: number[] = []
    const v = new Vector3()
    solid.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const g = o.geometry as BufferGeometry
      const p = g.getAttribute('position'), index = g.getIndex()!, base = vertices.length / 3
      for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); vertices.push(v.x, v.y, v.z) }
      for (let i = 0; i < index.count; i++) indices.push(base + index.getX(i))
    })
    return indices.length ? collide(new Float32Array(vertices), new Uint32Array(indices)) : null
  }

  /** Where walls, steps and statues stand, on a half metre grid: from the collision shapes, above the paving. */
  function standing(solid: Object3D) {
    const cells = new Set<number>(), v = [new Vector3(), new Vector3(), new Vector3()], key = (x: number, z: number) => (Math.floor(x * 2) + 40000) * 80000 + Math.floor(z * 2) + 40000
    solid.traverse((o) => {
      if (!(o instanceof Mesh)) return
      const g = o.geometry as BufferGeometry, p = g.getAttribute('position'), index = g.getIndex()!
      for (let i = 0; i < index.count; i += 3) {
        v.forEach((q, k) => q.fromBufferAttribute(p, index.getX(i + k)).applyMatrix4(o.matrixWorld))
        const land = groundAt(v[0].x, v[0].z), high = Math.max(v[0].y, v[1].y, v[2].y)
        // A roof counts too, or the inside of a house would look open.
        if (high < land + 0.25) continue
        const n = Math.max(1, Math.ceil(Math.max(v[0].distanceTo(v[1]), v[1].distanceTo(v[2]), v[2].distanceTo(v[0])) / 0.45))
        if (n > 400) continue
        for (let a = 0; a <= n; a++) for (let b = 0; a + b <= n; b++) { const s = a / n, t = b / n, r = 1 - s - t; cells.add(key(v[0].x * r + v[1].x * s + v[2].x * t - valley.x, v[0].z * r + v[1].z * s + v[2].z * t - valley.z)) }
      }
    })
    return (x: number, z: number) => cells.has(key(x, z))
  }

  const fly = (x: number, z: number, time: number, dt: number) => { birds?.update(x, z, time, dt); rides?.update(x, z, dark) }

  let yards: { ring: [number, number][]; x0: number; x1: number; z0: number; z1: number }[] | null = null
  const boxed = (ring: [number, number][]) => ({ ring, x0: Math.min(...ring.map((q) => q[0])), x1: Math.max(...ring.map((q) => q[0])), z0: Math.min(...ring.map((q) => q[1])), z1: Math.max(...ring.map((q) => q[1])) })
  const campuses = () => (yards ??= manifest?.landmarks.flatMap((l) => (l.campus ?? []).map(boxed)) ?? null) ?? []
  let bounds: { ring: [number, number][]; x0: number; x1: number; z0: number; z1: number }[] | null = null
  const within = (ring: [number, number][], x: number, z: number) => ring.reduce((odd, a, i) => {
    const b = ring[(i + 1) % ring.length]
    return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd
  }, false)

  return {
    root,
    get version() { return version },
    /** Areas the models change, in world coordinates: the generated town is built again there. */
    areas: () => [...(manifest?.tiles ?? []), ...(manifest?.landmarks ?? []).filter((l) => l.grounds)].map((t) => toWorld(t.rect)),
    /** In the grounds of a public building, where no street poles or wires stand. */
    grounds: (x: number, z: number) => manifest?.landmarks.some((l) => l.grounds?.some((c) => within(c, x - valley.x, z - valley.z))) ?? false,
    campus: (x: number, z: number) => campuses().some((c) => { const u = x - valley.x, v = z - valley.z; return u >= c.x0 && u <= c.x1 && v >= c.z0 && v <= c.z1 && within(c.ring, u, v) }),
    /** Is a monument standing here, in place of the generated buildings? */
    covered: (x: number, z: number) => {
      // Each outline with the box it fits in, as most spots are far from all of them.
      const u = x - valley.x, v = z - valley.z
      bounds ??= manifest?.landmarks.flatMap((l) => l.clears.map(boxed)) ?? null
      return bounds?.some((b) => u >= b.x0 && u <= b.x1 && v >= b.z0 && v <= b.z1 && within(b.ring, u, v)) ?? false
    },
    /** On a stretch of street made in Blender, footpaths and all. */
    tiled: (x: number, z: number) => manifest?.tiles.some((t) => x - valley.x >= t.rect[0] - 2 && x - valley.x < t.rect[2] + 2 && z - valley.z >= t.rect[1] - 2 && z - valley.z < t.rect[3] + 2) ?? false,
    /** In the square, where the flagstones lie instead of the generated brick. */
    paved(x: number, z: number) {
      return manifest?.paved.some((ring) => within(ring, x - valley.x, z - valley.z)) ?? false
    },
    /** A stall, a statue, a rickshaw or the like stands here. */
    busy: (x: number, z: number) => (square?.busy(x, z) ?? false) || courts.some((c) => c.made?.busy(x, z)),
    /** On Basantapur's open square, where the buildings round it show their fronts. */
    fronts(x: number, z: number) {
      const u = x - valley.x, v = z - valley.z
      return u > -5860 && u < -5640 && v > -1710 && v < -1470 && this.paved(x, z)
    },
    /** Along New Road: its painted fronts, and no overhead wires. */
    newRoad(x: number, z: number, reach = 17) {
      const px = x - valley.x, pz = z - valley.z
      return manifest?.newRoad.some((line) => line.some((b, i) => {
        if (!i) return false
        const a = line[i - 1], dx = b[0] - a[0], dz = b[1] - a[1]
        const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz || 1)))
        return Math.hypot(px - a[0] - dx * t, pz - a[1] - dz * t) < reach
      })) ?? false
    },
    update(x: number, z: number, quality: keyof typeof DETAIL, far: number, night: number) {
      dark = night
      own.lit.emissiveIntensity = night * 1.2
      own.whitewash.emissiveIntensity = 0.1 * (1 - night)
      own.lamp.emissiveIntensity = 0.05 + night * 2.2
      own.string.emissiveIntensity = night * 2.4
      for (const wall of [own.brick, own.oldbrick]) (wall as MeshStandardMaterial).emissiveIntensity = 0.2 * (1 - night)
      // By day light thrown up from the floor; by night the temples stand in lamplight, as in photos.
      for (const [m, day, dark] of [[bhaktapur.stone, 0.13, 0.2], [bhaktapur.wood, 0.1, 0.09], [bhaktapur.tiles, 0.03, 0.015], [patan.stone, 0.12, 0.2], [patan.wood, 0.42, 0.14], [patan.tiles, 0.08, 0.03], [patan.brick, 0.62, 0.24], [patan.oldbrick, 0.62, 0.24], [boudha.render, 0, 0.07], [boudha.wood, 0.12, 0.09], [boudha.brick, 0.16, 0.14], [boudha.tiles, 0.06, 0.02]] as const) m.emissiveIntensity = day + (dark - day) * night
      boudha.boudhaart.emissiveIntensity = 0.04 + night * 0.5
      for (const wall of [redone.brick, redone.oldbrick]) wall.emissiveIntensity = 0.06 * (1 - night)
      square?.update(x, z)
      statue?.update(x, z)
      for (const c of courts) {
        c.made?.update(x, z)
        if (c.asked || Math.hypot(valley.x + c.at[0] - x, valley.z + c.at[1] - z) > 260) continue
        const model = models.find((m) => m.file === `landmarks/${c.id}.glb`)
        if (model && model.state !== 'ready') continue
        c.asked = true
        const lay = (blocked: (x: number, z: number) => boolean) => {
          if (gone) return
          c.made = furnishSquare(valley, { reach: c.reach, paved: [c.ring], landmarks: [], lions: manifest?.landmarks.find((l) => l.file === `landmarks/${c.id}.glb`)?.lions }, collide, layoutOf(c.ring, blocked, c))
          root.add(c.made.root)
        }
        if (model?.solid) { lay(standing(model.solid)); break }
        // No model of its own: the houses and temples of the map stand round it.
        const i = Math.floor((c.at[0] + valley.halfX) / valley.file), j = Math.floor((c.at[1] + valley.halfZ) / valley.file), near = [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => `${i + a}_${j + b}`)).filter((f) => valley.files.includes(f))
        void Promise.all(near.map((f) => fetch(`/world/valley/t/${f}.json`).then((r) => r.json() as Promise<number[][]>).then((list) => {
          const [a, b] = f.split('_').map(Number)
          return list.map(([, , ...xz]) => Array.from({ length: xz.length / 2 }, (_, k) => [a * valley.file - valley.halfX + xz[k * 2] / 10, b * valley.file - valley.halfZ + xz[k * 2 + 1] / 10] as [number, number])).filter((p) => Math.hypot(p[0][0] - c.at[0], p[0][1] - c.at[1]) < 160)
        }))).then((all) => { const houses = all.flat(); lay((u, v) => !!c.blocked?.(u, v) || houses.some((p) => within(p, u, v))) }).catch(() => {})
        break
      }
      for (const bikes of parked) bikes.update(x, z)
      // Beyond this the far city's own trees are enough.
      for (const wood of woods) for (const mesh of wood.meshes) mesh.visible = Math.hypot(wood.x - x, wood.z - z) < far * 0.7
      const [near, middle] = DETAIL[quality]
      for (const m of models) {
        const [x0, z0, x1, z1] = m.rect
        const d = Math.hypot(Math.max(0, x0 - x, x - x1), Math.max(0, z0 - z, z - z1))
        // The ground of New Road is fetched from far off, so that it is there before anyone sees it.
        const reach = m.tall ? 6000 : m.file.startsWith('tiles/') ? Math.max(far, 900) : far
        if (m.state === 'idle' && d < reach) load(m)
        if (m.state !== 'ready') continue
        m.group!.visible = d < reach + 120
        const level = d < (ENCLOSED.test(m.file) ? near * 0.4 : near) ? 0 : d < middle ? 1 : 2
        m.lods.forEach((o, i) => { o.visible = i === level })
        if (m.solid && !m.free && d < 150) m.free = harden(m.solid)
        else if (m.free && d > 220) { m.free(); m.free = null }
      }
    },
    /** Is the ground round here in place? */
    laid: (x: number, z: number, reach: number) => models.every((m) => !m.file.startsWith('tiles/') || m.state === 'ready' || m.state === 'failed' || Math.hypot(Math.max(0, m.rect[0] - x, x - m.rect[2]), Math.max(0, m.rect[1] - z, z - m.rect[3])) > reach),
    fly,
    night,
    dispose() {
      gone = true
      // Before the rest: its own shapes and materials go with it.
      square?.dispose()
      for (const c of courts) c.made?.dispose()
      statue?.dispose()
      rides?.dispose()
      long.map.dispose()
      long.normalMap.dispose()
      worn.dispose()
      art.dispose()
      screen.dispose()
      brickway.map.dispose()
      brickway.normalMap.dispose()
      herring.map.dispose()
      herring.normalMap.dispose()
      for (const m of models) {
        m.free?.()
        for (const o of [m.group, m.solid]) o?.traverse((c) => { if (c instanceof Mesh) c.geometry.dispose() })
      }
      root.traverse((o) => { if (o instanceof InstancedMesh) o.dispose() })
      birds?.dispose()
      for (const material of [...Object.values(own), ...Object.values(redone), ...Object.values(bhaktapur), ...Object.values(swayambhu), ...Object.values(airport), ...Object.values(boudha), ...Object.values(patan)]) material.dispose()
      root.removeFromParent()
    },
  }
}
export type Models = ReturnType<typeof makeModels>

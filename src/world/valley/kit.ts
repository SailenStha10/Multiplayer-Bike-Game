// What the streets of the valley quarters are built from: surfaces, repeated parts and the painted signboards.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DoubleSide,
  IcosahedronGeometry, Material, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry, Vector2,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { tex } from '../materials'
import { mottled, raised, shrinking, stained, weathered } from '../shading'
import { glazing, panels, plates } from './cladding'
import { artSheet } from './art'
import { decalSheet } from './decals'
import { boards, hangings, rooms } from './shopart'

/** Invented shop names, so that no real business is shown. */
const SIGNS: [string, string][] = [
  ['चिया पसल', 'TEA HOUSE'], ['हिमाल ट्रेकिङ', 'TREKKING GEAR'], ['मोमो घर', 'MOMO HOUSE'], ['पश्मिना हाउस', 'PASHMINA'],
  ['पुस्तक पसल', 'BOOKS & MAPS'], ['नमस्ते गेस्ट हाउस', 'GUEST HOUSE'], ['थकाली भान्सा', 'THAKALI KITCHEN'], ['सगरमाथा टुर्स', 'TOURS & TICKETS'],
  ['थाङ्का कला', 'THANGKA ART'], ['औषधि पसल', 'PHARMACY'], ['मनी एक्सचेन्ज', 'MONEY EXCHANGE'], ['काठ कला', 'WOOD CRAFTS'],
  ['ऊनी कपडा', 'WOOL & FELT'], ['बाजा पसल', 'MUSIC SHOP'], ['मिठाई भण्डार', 'SWEETS'], ['साइकल मर्मत', 'BIKE REPAIR'],
  ['गरम मसला', 'SPICES & TEA'], ['छापाखाना', 'PRINT & COPY'], ['फलफूल पसल', 'FRESH FRUIT'], ['लुगा सिलाई', 'TAILOR'],
  ['रुफटप क्याफे', 'ROOFTOP CAFÉ'], ['खुकुरी घर', 'KHUKURI HOUSE'], ['दूध डेरी', 'DAIRY'], ['किराना पसल', 'GENERAL STORE'],
  ['हार्डवेयर', 'HARDWARE'], ['मोबाइल मर्मत', 'MOBILE REPAIR'], ['स्टेशनरी', 'STATIONERY'], ['कपडा पसल', 'CLOTHES'],
  ['चिया पसल', 'TEA & SNACKS'],
]
/** Signs a neighbourhood street would have, and not only the tourist quarter */
const LOCAL = /TEA|MOMO|PHARMACY|SWEETS|BIKE REPAIR|SPICES|PRINT|FRUIT|TAILOR|DAIRY|GENERAL|HARDWARE|MOBILE|STATIONERY|CLOTHES/
const PAINTS: [string, string][] = [
  ['#b3262a', '#fff3d6'], ['#14407c', '#ffffff'], ['#1d6a45', '#fdf4cf'], ['#e8b21e', '#43120c'],
  ['#f0ead8', '#9c1f1f'], ['#5a2a6e', '#ffe9a8'], ['#1b1b1f', '#f2c230'], ['#c8551b', '#fff8ec'],
]
export const SIGN_COLS = 4, SIGN_ROWS = 10
const signAt = (i: number) => SIGNS[(i * 7) % SIGNS.length]
export const EVERYDAY = Array.from({ length: SIGN_COLS * SIGN_ROWS }, (_, i) => i).filter((i) => LOCAL.test(signAt(i)[1]))

function signAtlas() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 960
  const g = canvas.getContext('2d')!
  for (let i = 0; i < SIGN_COLS * SIGN_ROWS; i++) {
    const [nepali, english] = signAt(i)
    const [back, ink] = PAINTS[(i * 5 + Math.floor(i / 8)) % PAINTS.length]
    const x = (i % SIGN_COLS) * 256, y = Math.floor(i / SIGN_COLS) * 96
    g.fillStyle = back
    g.fillRect(x, y, 256, 96)
    g.strokeStyle = ink
    g.lineWidth = 3
    g.strokeRect(x + 6, y + 6, 244, 84)
    g.fillStyle = ink
    g.textAlign = 'center'
    g.font = 'bold 40px "Kohinoor Devanagari", "Noto Sans Devanagari", system-ui'
    g.fillText(nepali, x + 128, y + 50, 228)
    g.font = 'bold 19px system-ui'
    g.fillText(english, x + 128, y + 78, 228)
    // Sun-faded and streaked, not fresh from the painter.
    g.fillStyle = 'rgba(255,240,210,0.09)'
    g.fillRect(x, y, 256, 96)
    g.fillStyle = 'rgba(40,28,18,0.16)'
    for (let s = 0; s < 14; s++) g.fillRect(x + ((s * 83 + i * 37) % 250), y, 1 + (s % 4), 20 + ((s * 29 + i * 11) % 70))
  }
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 16
  return t
}

export type Surface = 'brick' | 'oldbrick' | 'plaster' | 'concrete' | 'wood' | 'tiles' | 'road' | 'paving' | 'sign' | 'dark' | 'shade' | 'tin'
  /** Pictures for Ganga Path's shops (shopart.ts) */
  | 'room' | 'board' | 'hang'
  /** Mown or weedy ground, and dug earth */
  | 'lawn' | 'soil'
  /** Curtain-wall glass, cladding panels, and the malls' name boards and posters (cladding.ts) */
  | 'glazing' | 'panel' | 'plate'
  /** Marks of age and use, laid over the rest (decals.ts) */
  | 'decal'
  /** Wall paintings, hoardings and parking signs (art.ts) */
  | 'art'
/** Metres covered by one repeat of each texture */
export const SCALE: Record<Surface, number> = { brick: 2, oldbrick: 2.2, plaster: 3, concrete: 3.5, wood: 1.6, tiles: 2, road: 4, paving: 2.6, sign: 1, dark: 1, shade: 1, tin: 1.4, room: 1, board: 1, hang: 1, lawn: 4, soil: 5, decal: 1, art: 1, glazing: 12, panel: 6, plate: 1 }

export type Part = 'frame' | 'glass' | 'lit' | 'leaves' | 'roll' | 'rail' | 'ac' | 'pipe' | 'tank' | 'gas' | 'crate' | 'sack' | 'pot' | 'bush' | 'goods' | 'cloth' | 'flag' | 'coil' | 'pole' | 'box' | 'strut' | 'finial'
  | 'slide' | 'grill' | 'trim' | 'curtain' | 'baluster' | 'steel' | 'pane' | 'post' | 'solar' | 'pv' | 'dish' | 'heap' | 'lattice'
  | 'louvre' | 'sash' | 'pediment' | 'stripe' | 'stand' | 'leafy' | 'lamppost' | 'lampglass' | 'mast'
  /** Beside the roads (dress.ts): a plain drum and cone one unit across, a tall road light and its lens, a bench, a shelter's bars */
  | 'drum' | 'cone' | 'light' | 'lens' | 'bench' | 'grate' | 'fence' | 'crop'
  /** One storey of a fluted column against a wall, with its foot and leafy capital */
  | 'pilaster'
/** 'near' parts are dropped first as they recede, then 'far' ones; the walls always stay. */
export const PARTS: Record<Part, { tier: 'far' | 'near'; shadow?: boolean }> = {
  frame: { tier: 'far' }, glass: { tier: 'far' }, lit: { tier: 'far' }, leaves: { tier: 'far' }, roll: { tier: 'far' },
  rail: { tier: 'far', shadow: true }, ac: { tier: 'near', shadow: true }, pipe: { tier: 'near' }, tank: { tier: 'far', shadow: true },
  gas: { tier: 'near', shadow: true }, crate: { tier: 'near', shadow: true }, sack: { tier: 'near' }, pot: { tier: 'near' }, bush: { tier: 'near', shadow: true },
  goods: { tier: 'near' }, cloth: { tier: 'far', shadow: true }, flag: { tier: 'far' }, coil: { tier: 'near' }, pole: { tier: 'far', shadow: true }, box: { tier: 'near', shadow: true },
  strut: { tier: 'far' }, finial: { tier: 'far', shadow: true },
  slide: { tier: 'far' }, grill: { tier: 'near' }, trim: { tier: 'far' }, curtain: { tier: 'near' }, baluster: { tier: 'far', shadow: true },
  steel: { tier: 'far', shadow: true }, pane: { tier: 'far' }, post: { tier: 'far', shadow: true }, solar: { tier: 'far', shadow: true },
  pv: { tier: 'far', shadow: true }, dish: { tier: 'near' }, heap: { tier: 'near', shadow: true }, lattice: { tier: 'far' },
  louvre: { tier: 'far' }, sash: { tier: 'far' }, pediment: { tier: 'far' }, stripe: { tier: 'far', shadow: true }, stand: { tier: 'near', shadow: true }, leafy: { tier: 'near', shadow: true },
  lamppost: { tier: 'far', shadow: true }, lampglass: { tier: 'far' }, mast: { tier: 'far', shadow: true },
  drum: { tier: 'far', shadow: true }, cone: { tier: 'far', shadow: true }, light: { tier: 'far', shadow: true }, lens: { tier: 'far' }, bench: { tier: 'near', shadow: true }, grate: { tier: 'near' }, fence: { tier: 'far', shadow: true }, crop: { tier: 'near' },
  pilaster: { tier: 'far' },
}

/** Small things that shrink away between these distances: by then they are a pixel or two across. */
export const SMALL: Part[] = ['gas', 'crate', 'sack', 'pot', 'bush', 'goods', 'coil', 'grill', 'dish', 'heap', 'grate', 'crop']
export const SMALL_FROM = 52, SMALL_TO = 70

const box = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => new BoxGeometry(w, h, d).translate(x, y, z)

export function makeKit(maps: boolean) {
  const textured = (name: string, extra: object = {}) => {
    const m = new MeshStandardMaterial({ map: tex(`th_${name}_diff`, true), vertexColors: true, roughness: 0.95, ...extra })
    if (maps) {
      const arm = tex(`th_${name}_arm`, false)
      Object.assign(m, { normalMap: tex(`th_${name}_nor`, false), normalScale: new Vector2(1, 1), aoMap: arm, roughnessMap: arm, roughness: 1 })
    }
    return m
  }
  const signs = signAtlas(), art = { room: rooms(), board: boards(), hang: hangings(), panel: panels(), plate: plates() }, [paneMap, paneFinish, paneLight] = glazing()
  const clear = (m: MeshStandardMaterial) => {
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\n  if (length(vViewPosition) < 2.8) discard;')
    }
    m.customProgramCacheKey = () => 'clear'
    return m
  }
  const flat = (color: string, roughness = 0.8, extra: object = {}) => new MeshStandardMaterial({ color, roughness, ...extra })
  const glass = flat('#1d2a33', 0.08, { metalness: 0.65, envMapIntensity: 2.4 })
  const lit = flat('#2a3038', 0.15, { metalness: 0.4, emissive: new Color('#ffbf66'), emissiveIntensity: 0, envMapIntensity: 1.8 })
  const signMaterial = new MeshStandardMaterial({ map: signs, vertexColors: true, roughness: 0.55, emissiveMap: signs, emissive: new Color('#ffffff'), emissiveIntensity: 0, side: DoubleSide })

  const surfaces: Record<Surface, Material> = {
    brick: textured('brick'), oldbrick: textured('oldbrick'), plaster: textured('plaster'), concrete: textured('concrete'),
    wood: textured('wood'), road: textured('road'),
    tiles: new MeshStandardMaterial({ map: tex('roof_diff', true), normalMap: maps ? tex('roof_nor', false) : null, color: '#d0b0a0', vertexColors: true, roughness: 0.85, side: DoubleSide }), paving: textured('paving'), sign: signMaterial,
    dark: new MeshStandardMaterial({ vertexColors: true, roughness: 1 }),
    lawn: mottled(weathered(new MeshStandardMaterial({ map: tex('grass_diff', true), normalMap: maps ? tex('ground_nor', false) : null, color: '#a9b79a', vertexColors: true, roughness: 1 }), 0.1), 0.35, '#6d6a35'),
    soil: new MeshStandardMaterial({ map: tex('field_diff', true), normalMap: maps ? tex('field_nor', false) : null, vertexColors: true, roughness: 1 }),
    // Lit from inside, so that a shop does not go black when its front is in shade.
    room: new MeshStandardMaterial({ map: art.room, vertexColors: true, roughness: 0.9, emissiveMap: art.room, emissive: new Color('#ffe2b8'), emissiveIntensity: 0.42 }),
    board: new MeshStandardMaterial({ map: art.board, vertexColors: true, roughness: 0.5 }),
    hang: new MeshStandardMaterial({ map: art.hang, vertexColors: true, roughness: 0.95, alphaTest: 0.5, side: DoubleSide }),
    glazing: new MeshStandardMaterial({ map: paneMap, vertexColors: true, roughnessMap: paneFinish, metalnessMap: paneFinish, roughness: 1, metalness: 1, envMapIntensity: 1.5, emissiveMap: paneLight, emissive: new Color('#ffffff'), emissiveIntensity: 0 }),
    panel: new MeshStandardMaterial({ map: art.panel, vertexColors: true, roughness: 0.42, metalness: 0.12 }),
    plate: new MeshStandardMaterial({ map: art.plate, vertexColors: true, roughness: 0.5, emissiveMap: art.plate, emissive: new Color('#ffffff'), emissiveIntensity: 0 }),
    // Corrugated sheet, painted or rusting.
    tin: textured('shutter', { metalness: 0.2, side: DoubleSide }),
    decal: new MeshStandardMaterial({ map: decalSheet(), vertexColors: true, transparent: true, depthWrite: false, roughness: 0.95, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }),
    art: new MeshStandardMaterial({ map: artSheet(), vertexColors: true, roughness: 0.85, alphaTest: 0.5, side: DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }),
    // Soft shading where things meet: cheap, and there at every quality.
    shade: new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }),
  }
  for (const name of ['road', 'concrete', 'plaster', 'brick', 'paving'] as const) weathered(surfaces[name] as MeshStandardMaterial, name === 'road' ? 0.45 : 0.22)
  if (maps) for (const name of ['brick', 'oldbrick', 'paving'] as const) raised(surfaces[name] as MeshStandardMaterial, 0.022)


  const shutter = textured('shutter', { vertexColors: false, metalness: 0.25 })
  const roll = new PlaneGeometry(1, 1)
  const uv = roll.getAttribute('uv') as BufferAttribute
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i), uv.getY(i) * 1.4)

  // Flat where it can be: there are thousands of windows.
  const flatPart = (w: number, h: number, x: number, y: number, z: number) => new PlaneGeometry(w, h).translate(x, y, z)
  const solidPart = (w: number, h: number, d: number, x: number, y: number, z: number) => box(w, h, d, x, y, z)
  const frame = mergeGeometries([
    solidPart(1.3, 0.09, 0.2, 0, -0.54, 0.09), flatPart(1.14, 0.08, 0, 0.53, 0.09), flatPart(0.08, 1.05, -0.53, 0, 0.09),
    flatPart(0.08, 1.05, 0.53, 0, 0.09), flatPart(0.045, 1, 0, 0, 0.04), flatPart(1, 0.045, 0, 0.14, 0.04),
  ])
  // Uprights are two crossed blades: thin from any side.
  const rail = mergeGeometries([solidPart(1, 0.06, 0.07, 0, 1, 0), flatPart(1, 0.04, 0, 0.15, 0),
    ...[-0.4, -0.2, 0, 0.2, 0.4].flatMap((x) => [flatPart(0.03, 1, x, 0.5, 0), flatPart(0.03, 1, 0, 0.5, 0).rotateY(Math.PI / 2).translate(x, 0, 0)])])
  const gas = mergeGeometries([new CylinderGeometry(0.16, 0.16, 0.55, 12).translate(0, 0.3, 0), new CylinderGeometry(0.08, 0.1, 0.1, 10).translate(0, 0.62, 0)])
  const crate = mergeGeometries([-0.14, 0, 0.14].flatMap((y) => [box(0.44, 0.09, 0.3, 0, y + 0.19, 0)]))
  const sack = new IcosahedronGeometry(0.26, 0).scale(1, 1.15, 0.85).translate(0, 0.27, 0)
  // A few clumps of leaves at different heights, not one ball.
  const bush = mergeGeometries([[0, 0.42, 0, 0.12], [0.11, 0.37, 0.05, 0.09], [-0.1, 0.39, -0.03, 0.1], [0.02, 0.55, -0.04, 0.08], [-0.05, 0.34, 0.1, 0.08]]
    .map(([x, y, z, r]) => new IcosahedronGeometry(r, 0).translate(x, y, z)))
  const flag = new PlaneGeometry(0.26, 0.3).translate(0, -0.16, 0)
  const cloth = new PlaneGeometry(1, 1, 8, 2)
  const fold = cloth.getAttribute('position') as BufferAttribute
  // Folds, deeper toward the loose lower edge.
  for (let i = 0; i < fold.count; i++) fold.setZ(i, Math.sin(fold.getX(i) * 22) * 0.045 * (0.8 - fold.getY(i)))
  cloth.computeVertexNormals()
  cloth.rotateX(-Math.PI / 2 + 0.38).translate(0, 0, 0.42)

  // ---- parts of ordinary houses: each one unit wide and high, or as noted ----
  const bar = (w: number, h: number, x: number, y: number, z: number) => flatPart(w, h, x, y, z)
  const blades = (x: number, y: number, h: number, t: number) => [flatPart(t, h, x, y, 0), flatPart(t, h, 0, y, 0).rotateY(Math.PI / 2).translate(x, 0, 0)]
  /** Aluminium: two sliding sashes one behind the other, under a fixed light. */
  const slide = mergeGeometries([
    bar(1, 0.05, 0, 0.475, 0.05), bar(1, 0.05, 0, -0.475, 0.05), bar(0.035, 1, -0.4825, 0, 0.05), bar(0.035, 1, 0.4825, 0, 0.05),
    bar(1, 0.035, 0, 0.24, 0.05), bar(0.05, 0.72, 0.02, -0.12, 0.05), bar(0.03, 0.72, -0.03, -0.12, 0.035),
  ])
  const grill = mergeGeometries([...[-0.4, -0.24, -0.08, 0.08, 0.24, 0.4].map((x) => bar(0.02, 1, x, 0, 0.09)), bar(1, 0.02, 0, 0.3, 0.095), bar(1, 0.02, 0, -0.3, 0.095)])
  /** A plain raised surround, just outside the opening. */
  const trim = mergeGeometries([box(1.16, 0.09, 0.07, 0, 0.545, 0.03), box(1.24, 0.09, 0.12, 0, -0.545, 0.05), box(0.08, 1, 0.07, -0.54, 0, 0.03), box(0.08, 1, 0.07, 0.54, 0, 0.03)])
  const turned = (x: number) => mergeGeometries([new CylinderGeometry(0.045, 0.075, 0.3, 5, 1, true).translate(x, 0.45, 0), new CylinderGeometry(0.06, 0.045, 0.16, 5, 1, true).translate(x, 0.68, 0), new CylinderGeometry(0.075, 0.055, 0.14, 5, 1, true).translate(x, 0.23, 0)])
  /** A metre of cement balusters between its two rails. */
  const baluster = mergeGeometries([box(1, 0.12, 0.2, 0, 0.82, 0), box(1, 0.16, 0.18, 0, 0.08, 0), ...[-0.4, -0.2, 0, 0.2, 0.4].map(turned)])
  /** The same from further off: square posts for turned ones. */
  const plainBaluster = mergeGeometries([box(1, 0.12, 0.2, 0, 0.82, 0), box(1, 0.16, 0.18, 0, 0.08, 0), ...[-0.4, -0.2, 0, 0.2, 0.4].map((x) => new CylinderGeometry(0.06, 0.075, 0.6, 4, 1, true).translate(x, 0.46, 0))])
  const steel = mergeGeometries([solidPart(1, 0.05, 0.05, 0, 0.95, 0), ...[0.25, 0.45, 0.65].map((y) => bar(1, 0.025, 0, y, 0)), ...blades(-0.48, 0.48, 0.96, 0.045)])
  const pane = mergeGeometries([bar(0.96, 0.82, 0, 0.5, 0)])
  /** Slanting panel, its frame and the white drum along the top. */
  const solar = mergeGeometries([box(1.7, 0.06, 1.5).rotateX(0.62).translate(0, 0.62, 0), box(0.05, 1.05, 0.05, -0.8, 0.5, -0.6), box(0.05, 1.05, 0.05, 0.8, 0.5, -0.6)].map((g) => g.toNonIndexed()))
  const pv = mergeGeometries([...[-0.52, 0.52].map((x) => box(1, 0.04, 1.65).rotateX(0.45).translate(x, 0.55, 0)), box(2.05, 0.05, 0.05, 0, 0.18, 0.7), box(0.05, 0.85, 0.05, -0.9, 0.42, -0.65), box(0.05, 0.85, 0.05, 0.9, 0.42, -0.65)])
  const dish = mergeGeometries([new CylinderGeometry(0.42, 0.08, 0.14, 12, 1, true).rotateX(1.0).translate(0, 0.75, 0.05), new CylinderGeometry(0.03, 0.03, 0.75, 5).translate(0, 0.37, 0)])
  /** Slanting laths of a carved window, crossing. */
  const lattice = mergeGeometries([...[-0.42, -0.28, -0.14, 0, 0.14, 0.28, 0.42].map((x) => bar(0.035, 1, x, 0, 0.05)), ...[-0.4, -0.2, 0, 0.2, 0.4].map((y) => bar(1, 0.035, 0, y, 0.055))])
  const both = { side: DoubleSide }
  // ---- Ganga Path ----
  /** A pair of closed shutters with slats, one unit wide and high. */
  const louvre = mergeGeometries([-0.25, 0.25].flatMap((x) => [
    box(0.06, 1, 0.05, x - 0.21, 0, 0.025), box(0.06, 1, 0.05, x + 0.21, 0, 0.025), ...[-0.47, 0, 0.47].map((y) => box(0.48, 0.06, 0.05, x, y, 0.025)),
    ...Array.from({ length: 12 }, (_, i) => new PlaneGeometry(0.37, 0.085).rotateX(-0.55).translate(x, -0.41 + i * 0.0745, 0.02)),
  ]))
  /** A painted window of six panes, its frame standing out. */
  const sash = mergeGeometries([box(1.06, 0.06, 0.07, 0, 0.5, 0.03), box(1.06, 0.06, 0.07, 0, -0.5, 0.03), box(0.06, 1, 0.07, -0.5, 0, 0.03), box(0.06, 1, 0.07, 0.5, 0, 0.03), box(0.05, 1, 0.05, 0, 0, 0.025), box(1, 0.035, 0.04, 0, 0.2, 0.02), box(1, 0.035, 0.04, 0, -0.16, 0.02)])
  /** A low gable over a window, on its moulding. */
  const gable = (w: number, h: number, d: number, y: number) => {
    const g = new BufferGeometry(), a = [-w / 2, y, d], b = [w / 2, y, d], c = [0, y + h, d], e = [-w / 2, y, 0], f = [w / 2, y, 0], t = [0, y + h, 0]
    g.setAttribute('position', new BufferAttribute(new Float32Array([a, b, c, b, f, t, b, t, c, e, a, c, e, c, t].flat()), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array(30), 2))
    g.computeVertexNormals()
    return g
  }
  const pediment = mergeGeometries([gable(1.3, 0.3, 0.16, 0.1), gable(1.05, 0.2, 0.2, 0.13), box(1.36, 0.1, 0.2, 0, 0.05, 0.1).toNonIndexed(), box(1.1, 0.14, 0.09, 0, -0.07, 0.045).toNonIndexed()])
  /** Half a column, one storey (one unit) tall and about a third of a metre wide. */
  const pilaster = (() => {
    const pos: number[] = [], N = 14
    const tri = (...v: number[][]) => { for (const p of v) pos.push(...p) }
    const ring = (y: number, r: number, flute: number) => Array.from({ length: N + 1 }, (_, i) => { const a = (i / N) * Math.PI, q = i % 2 ? r - flute : r; return [-Math.cos(a) * q, y, Math.sin(a) * q * 0.8 + 0.02] })
    const band = (a: number[][], b: number[][]) => { for (let i = 0; i < N; i++) tri(a[i], a[i + 1], b[i + 1], a[i], b[i + 1], b[i]) }
    band(ring(0.09, 0.145, 0.022), ring(0.8, 0.125, 0.018))
    band(ring(0.8, 0.14, 0.03), ring(0.9, 0.2, 0.045))
    band(ring(0.045, 0.19, 0), ring(0.09, 0.15, 0))
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
    g.setAttribute('uv', new BufferAttribute(new Float32Array((pos.length / 3) * 2), 2))
    g.computeVertexNormals()
    const plain = [box(0.42, 0.045, 0.24, 0, 0.022, 0.12), box(0.44, 0.03, 0.24, 0, 0.915, 0.12), box(0.36, 0.07, 0.2, 0, 0.965, 0.1), ...[-1, 1].flatMap((s) => [box(0.09, 0.03, 0.09, s * 0.17, 0.885, 0.17), box(0.07, 0.025, 0.07, s * 0.1, 0.845, 0.15)])]
    return mergeGeometries([g, ...plain.map((b) => b.toNonIndexed())])
  })()
  /** Every other stripe of an awning, sloping out one unit; the strips between are put on again beside them. */
  const stripe = mergeGeometries([0, 1, 2, 3, 4, 5, 6].flatMap((i) => {
    const w = 1 / 14, x = -0.5 + (i * 2 + 0.5) * w
    return [new PlaneGeometry(w, 1.08).rotateX(-1.12).translate(x, -0.235, 0.485), new PlaneGeometry(w, 0.16).translate(x, -0.55, 0.972)]
  }))
  /** An iron stand for a row of flower pots. */
  const stand = mergeGeometries([box(1.6, 0.03, 0.42, 0, 0.36, 0), ...[-0.72, 0.72].flatMap((x) => [-0.17, 0.17].map((z) => box(0.035, 0.36, 0.035, x, 0.18, z))), box(1.5, 0.025, 0.025, 0, 0.12, -0.17), box(1.5, 0.025, 0.025, 0, 0.12, 0.17)])
  /** Broad leaves arching out of a pot. */
  const leafy = mergeGeometries(Array.from({ length: 26 }, (_, i) => {
    const long = 0.26 + ((i * 7) % 5) * 0.045, leaf = new PlaneGeometry(0.13, long, 2, 3), at = leaf.getAttribute('position') as BufferAttribute
    for (let k = 0; k < at.count; k++) {
      const f = at.getY(k) / long + 0.5, x = at.getX(k) * Math.sin(Math.PI * Math.min(0.97, f * 0.86 + 0.13))
      at.setXYZ(k, x, f * long * (1 - f * 0.25), f * f * long * 0.75 - Math.abs(x) * 0.5)
    }
    leaf.computeVertexNormals()
    return leaf.rotateX(((i * 5) % 7) * 0.12).rotateY(i * 2.39996).translate(Math.sin(i * 2.4) * 0.05, 0.02 + (i % 4) * 0.045, Math.cos(i * 2.4) * 0.05)
  }))
  /** A cast iron street lamp: stepped foot, tapering post, and a scrolled arm toward +z. */
  const lamppost = mergeGeometries([
    new CylinderGeometry(0.2, 0.24, 0.22, 10).translate(0, 0.11, 0), new CylinderGeometry(0.13, 0.18, 0.5, 10).translate(0, 0.47, 0), new CylinderGeometry(0.17, 0.17, 0.06, 10).translate(0, 0.74, 0),
    new CylinderGeometry(0.05, 0.085, 3.5, 8).translate(0, 2.5, 0), new CylinderGeometry(0.09, 0.09, 0.08, 8).translate(0, 3.1, 0), new CylinderGeometry(0.005, 0.05, 0.42, 6).translate(0, 4.45, 0),
    new TorusGeometry(0.3, 0.022, 5, 20).rotateY(Math.PI / 2).translate(0, 3.86, 0.34), new TorusGeometry(0.13, 0.018, 5, 14).rotateY(Math.PI / 2).translate(0, 3.86, 0.34), new CylinderGeometry(0.024, 0.024, 0.9, 6).rotateX(Math.PI / 2).translate(0, 4.18, 0.45),
    new CylinderGeometry(0.02, 0.02, 0.14, 5).translate(0, 4.1, 0.86), new CylinderGeometry(0.05, 0.2, 0.12, 8).translate(0, 3.99, 0.86), new CylinderGeometry(0.12, 0.09, 0.03, 8).translate(0, 3.6, 0.86),
  ])
  const lampglass = new CylinderGeometry(0.17, 0.1, 0.32, 8).translate(0, 3.77, 0.86)
  /** A steel power pole on a cement foot, with cross arms. */
  const mast = mergeGeometries([new CylinderGeometry(0.075, 0.12, 8.6, 10).translate(0, 4.3, 0), new CylinderGeometry(0.24, 0.36, 0.26, 12).translate(0, 0.13, 0), ...[7.2, 7.7, 8.2].map((y) => box(1.3, 0.07, 0.07, 0, y, 0)), ...[7.2, 7.7, 8.2].flatMap((y) => [-0.55, -0.25, 0.25, 0.55].map((x) => new CylinderGeometry(0.035, 0.045, 0.14, 6).translate(x, y + 0.1, 0)))])

  // ---- beside the roads ----
  /** A road light: steel pole with its arm out toward +z, and a solar panel on top. */
  const light = mergeGeometries([
    new CylinderGeometry(0.045, 0.085, 7, 8).translate(0, 3.5, 0), new CylinderGeometry(0.15, 0.19, 0.5, 8).translate(0, 0.25, 0),
    new CylinderGeometry(0.03, 0.03, 1.7, 6).rotateX(Math.PI / 2 - 0.2).translate(0, 6.75, 0.8), box(0.24, 0.1, 0.6, 0, 6.95, 1.75), box(0.9, 0.04, 0.6).rotateX(0.5).translate(0, 7.25, 0), box(0.2, 0.3, 0.18, 0, 6.2, -0.1),
  ].map((g) => g.toNonIndexed()))
  /** Wooden slats on two stone blocks. */
  const bench = mergeGeometries([-0.17, 0, 0.17].map((z) => box(1.7, 0.05, 0.14, 0, 0.46, z)).concat([-0.62, 0.62].map((x) => box(0.2, 0.44, 0.46, x, 0.22, 0))))
  const grate = mergeGeometries([box(0.62, 0.012, 0.05, 0, 0, -0.2), box(0.62, 0.012, 0.05, 0, 0, 0.2), ...[-0.29, -0.2, -0.1, 0, 0.1, 0.2, 0.29].map((x) => box(0.035, 0.012, 0.42, x, 0, 0))])
  /** A metre of iron railing with pointed bars. */
  const fence = mergeGeometries([box(1, 0.045, 0.03, 0, 1.0, 0), box(1, 0.045, 0.03, 0, 0.2, 0), box(0.06, 1.2, 0.06, -0.5, 0.6, 0), ...[-0.36, -0.22, -0.08, 0.06, 0.2, 0.34].map((x) => box(0.022, 1.16, 0.022, x, 0.58, 0))])
  /** A clump of vegetables or young maize. */
  const crop = mergeGeometries(Array.from({ length: 7 }, (_, i) => new PlaneGeometry(0.16, 0.42, 1, 2).translate(0, 0.21, 0).rotateX(0.35 + (i % 3) * 0.22).rotateY(i * 0.9)))

  const parts: Record<Part, [BufferGeometry, Material]> = {
    drum: [new CylinderGeometry(0.5, 0.5, 1, 12).translate(0, 0.5, 0), flat('#ffffff', 0.6)],
    cone: [new CylinderGeometry(0.02, 0.5, 1, 8, 1, true).translate(0, 0.5, 0), flat('#ffffff', 0.85, { side: DoubleSide, flatShading: true })],
    light: [light, flat('#8b9196', 0.45, { metalness: 0.6 })],
    lens: [box(0.18, 0.03, 0.46, 0, 6.89, 1.75), new MeshStandardMaterial({ color: '#f4efe2', roughness: 0.3, emissive: new Color('#ffdca0'), emissiveIntensity: 0 })],
    bench: [bench, flat('#8a6a4c', 0.8)],
    grate: [grate, flat('#2a2b2d', 0.6, { metalness: 0.5 })],
    fence: [fence, flat('#ffffff', 0.55, { metalness: 0.4 })],
    crop: [crop, flat('#ffffff', 0.8, { side: DoubleSide })],
    slide: [slide, flat('#ffffff', 0.4, { metalness: 0.35 })],
    grill: [grill, flat('#ffffff', 0.6, { metalness: 0.4 })],
    trim: [trim, flat('#ffffff', 0.85)],
    curtain: [new PlaneGeometry(1, 1).translate(0, 0, 0.026), flat('#ffffff', 0.9)],
    baluster: [baluster, flat('#ffffff', 0.85, both)],
    steel: [steel, flat('#c9ccce', 0.25, { metalness: 0.85, ...both })],
    pane: [pane, new MeshStandardMaterial({ color: '#9fc0c4', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.38, depthWrite: false, envMapIntensity: 1.6, side: DoubleSide })],
    post: [box(1, 1, 1, 0, 0.5, 0), textured('plaster', { vertexColors: false })],
    solar: [solar, flat('#16202e', 0.18, { metalness: 0.5, envMapIntensity: 1.6 })],
    pv: [pv, flat('#142036', 0.15, { metalness: 0.55, envMapIntensity: 1.6 })],
    dish: [dish, flat('#c4c4be', 0.6, both)],
    heap: [new IcosahedronGeometry(1, 1).scale(1, 0.55, 1), textured('concrete', { vertexColors: false })],
    lattice: [lattice, flat('#ffffff', 0.85)],
    louvre: [louvre, flat('#ffffff', 0.7, both)],
    sash: [sash, flat('#ffffff', 0.6)],
    pediment: [pediment, flat('#ffffff', 0.85)],
    pilaster: [pilaster, flat('#ffffff', 0.85)],
    stripe: [stripe, clear(flat('#ffffff', 0.9, both))],
    stand: [stand, flat('#1c1c1e', 0.5, { metalness: 0.6 })],
    leafy: [leafy, flat('#ffffff', 0.7, both)],
    lamppost: [lamppost, flat('#191a1c', 0.45, { metalness: 0.6 })],
    lampglass: [lampglass, new MeshStandardMaterial({ color: '#efe6d0', roughness: 0.3, emissive: new Color('#ffcf85'), emissiveIntensity: 0 })],
    mast: [mast, flat('#6f757a', 0.5, { metalness: 0.5 })],
    frame: [frame, flat('#ffffff', 0.7)],
    glass: [new PlaneGeometry(1, 1).translate(0, 0, 0.02), glass],
    lit: [new PlaneGeometry(1, 1).translate(0, 0, 0.021), lit],
    leaves: [mergeGeometries([box(0.46, 1.08, 0.04, -0.8, 0, 0.06), box(0.46, 1.08, 0.04, 0.8, 0, 0.06)]), textured('wood', { vertexColors: false })],
    roll: [roll, shutter],
    rail: [rail, flat('#ffffff', 0.55, { metalness: 0.5, side: DoubleSide })],
    ac: [mergeGeometries([box(0.78, 0.5, 0.26, 0, 0, 0.13), box(0.5, 0.36, 0.02, -0.08, 0, 0.27)]), flat('#d9d9d2', 0.6)],
    pipe: [new CylinderGeometry(0.05, 0.05, 1, 6).translate(0, 0.5, 0.06), flat('#77736b', 0.7)],
    tank: [mergeGeometries([new CylinderGeometry(0.55, 0.6, 1.1, 14).translate(0, 1, 0), box(0.9, 0.45, 0.9, 0, 0.22, 0)]), flat('#ffffff', 0.6)],
    gas: [gas, flat('#b7342c', 0.45, { metalness: 0.4 })],
    crate: [crate, textured('wood', { vertexColors: false })],
    sack: [sack, flat('#ffffff', 1, { flatShading: true })],
    pot: [new CylinderGeometry(0.17, 0.12, 0.3, 12).translate(0, 0.15, 0), flat('#9a5238', 0.9)],
    bush: [bush, flat('#3f6b2c', 1, { flatShading: true })],
    goods: [box(1, 1, 1), flat('#ffffff', 0.95)],
    // Awnings and hung cloth give way to the camera, or passing under one fills the lens.
    cloth: [cloth, clear(flat('#ffffff', 0.9, { side: DoubleSide }))],
    flag: [flag, flat('#ffffff', 0.9, { side: DoubleSide })],
    coil: [new TorusGeometry(0.3, 0.035, 5, 14), flat('#131313', 0.7)],
    pole: [new CylinderGeometry(0.09, 0.14, 7.4, 8).translate(0, 3.7, 0), textured('concrete', { vertexColors: false })],
    box: [box(1, 1, 1), flat('#ffffff', 0.75)],
    strut: [box(1, 1, 1), flat('#ffffff', 0.8)],
    // The gilt pinnacle of a temple.
    finial: [mergeGeometries([new CylinderGeometry(0.28, 0.42, 0.22, 12).translate(0, 0.11, 0), new IcosahedronGeometry(0.26, 1).translate(0, 0.42, 0), new CylinderGeometry(0.02, 0.14, 0.7, 10).translate(0, 0.95, 0)]
      .map((g) => (g.index ? g.toNonIndexed() : g))), flat('#d9a828', 0.25, { metalness: 0.9 })],
  }

  for (const part of SMALL) shrinking(parts[part][1] as MeshStandardMaterial, SMALL_FROM, SMALL_TO)

  /**
   * The walls and roofs of ordinary houses, aged: patches and rain runs on brick, dull mossy tiles,
   * streaked paint and concrete. Copies, so that the monuments keep their own.
   */
  const old = (name: Surface, stain: number, mottle: number, moss: string, tone?: string) => {
    const from = surfaces[name] as MeshStandardMaterial, m = from.clone()
    m.onBeforeCompile = from.onBeforeCompile
    m.customProgramCacheKey = from.customProgramCacheKey
    if (tone) m.color.set(tone)
    if (!m.customProgramCacheKey().includes('worn')) weathered(m, 0.2)
    if (stain) stained(m, stain)
    return mottled(m, mottle, moss)
  }
  const houses: Record<Surface, Material> = {
    ...surfaces,
    brick: old('brick', 0.32, 0.3, '#4a3b30'),
    oldbrick: old('oldbrick', 0.32, 0.3, '#4a3b30'),
    plaster: old('plaster', 0.26, 0.14, '#5a5244'),
    concrete: old('concrete', 0.28, 0.2, '#4c4a40'),
    tiles: old('tiles', 0, 0.45, '#3f3a22', '#bba79c'),
  }

  return {
    surfaces, houses, parts, /** Simpler shapes for further off */ lite: { baluster: plainBaluster } as Partial<Record<Part, BufferGeometry>>, glow: { lit, signs: signMaterial, lamps: [parts.lampglass[1], parts.lens[1]] as MeshStandardMaterial[], rooms: surfaces.room as MeshStandardMaterial, panes: surfaces.glazing as MeshStandardMaterial, plates: surfaces.plate as MeshStandardMaterial },
    dispose() {
      for (const m of new Set([...Object.values(surfaces), ...Object.values(houses)])) m.dispose()
      for (const [g, m] of Object.values(parts)) { g.dispose(); m.dispose() }
      plainBaluster.dispose()
      signs.dispose()
      for (const t of [...Object.values(art), paneMap, paneFinish, paneLight]) t.dispose()
    },
  }
}
export type Kit = ReturnType<typeof makeKit>

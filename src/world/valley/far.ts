// The valley farther off: every building as a plain block with painted windows, and the roads.
// Cheap enough to draw thousands of.
import { pack } from './pack'
import { VALLEY_SUNK } from '../../shared/nepal'
import { BufferGeometry, CanvasTexture, Color, Group, Mesh, MeshStandardMaterial, RepeatWrapping, ShapeUtils, SRGBColorSpace, Vector2, BufferAttribute, Vector3 } from 'three'
import type { Network } from '../../shared/network'
import type { Valley } from '../../shared/valley'
import { along as alongLine, GRADES } from '../../shared/works'
import { tex } from '../materials'
import { stained, weathered } from '../shading'
import type { House } from './build'
import { dwelling, type Finish, type Site } from './dwelling'
import { cornersOf, cutsOf } from './corners'
import { besideRoad, DEEP } from './zebras'
import { standing } from './footing'
import { gangaDesign, heightOfDesign } from './ganga'
import { guessFloors, heightOf, roofTone, wallTone } from './tones'

/** Sixteen bays of a floor, four by four, each its own window or none, painted by the game. */
function facade(night: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 1024
  const g = canvas.getContext('2d')!
  g.fillStyle = night ? '#000' : '#e6e2da'
  g.fillRect(0, 0, 1024, 1024)
  // Grain, the same every time.
  if (!night) for (let i = 0; i < 9000; i++) {
    const v = (i * 7919) % 251
    g.fillStyle = `rgba(${60 + v % 80},${50 + v % 60},${40 + v % 50},0.08)`
    g.fillRect((i * 101) % 1024, (i * 577) % 1024, 1 + (i % 4), 1 + ((i * 3) % 5))
  }
  const FRAME = ['#3b3530', '#e9e8e4', '#4a3526', '#8d9092']
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) {
    const x = i * 256, y = j * 256, k = (i * 5 + j * 7) % 16
    // The floor slab, its shadow, and rain runs under it.
    if (!night) {
      g.fillStyle = '#b9b2a6'; g.fillRect(x, y, 256, 13)
      g.fillStyle = 'rgba(30,24,18,0.3)'; g.fillRect(x, y + 13, 256, 9)
      g.fillStyle = 'rgba(40,30,20,0.16)'
      for (let s = 10; s < 256; s += 41) g.fillRect(x + ((s + k * 13) % 250), y + 16, 3, 30 + ((s * k) % 70))
    }
    const wide = k % 5 === 0 ? 74 : k % 3 === 0 ? 176 : 138, door = k % 4 === 1, small = k === 7 || k === 12
    if (k === 10) continue
    const w = small ? 60 : wide, h = small ? 58 : door ? 186 : 122, l = x + (256 - w) / 2, t = small ? y + 78 : y + 62
    if (night) { if (k % 3 !== 1) { g.fillStyle = '#ffbf66'; g.fillRect(l + 5, t + 5, w - 10, h - 10) } continue }
    g.fillStyle = 'rgba(25,18,12,0.35)'; g.fillRect(l - 14, t - 6, w + 28, 14)
    g.fillStyle = '#cbc5b8'; g.fillRect(l - 16, t - 16, w + 32, 9)
    if (k % 2) { g.fillStyle = '#efece4'; g.fillRect(l - 9, t - 7, w + 18, h + 16) }
    g.fillStyle = FRAME[k % 4]; g.fillRect(l, t, w, h)
    g.fillStyle = '#2b3a45'; g.fillRect(l + 5, t + 5, w - 10, h - 10)
    if (k % 3 === 2) { g.fillStyle = '#8c8272'; g.fillRect(l + 5, t + 5, (w - 10) * 0.3, h - 10) }
    g.fillStyle = FRAME[k % 4]; g.fillRect(l + w / 2 - 3, t, 6, h); g.fillRect(l, t + 30, w, 5)
    if (!door) { g.fillStyle = '#c5bfb2'; g.fillRect(l - 8, t + h, w + 16, 8) }
  }
  const map = new CanvasTexture(canvas)
  map.wrapS = map.wrapT = RepeatWrapping
  // One step of the coordinates is one bay.
  map.repeat.set(0.25, 0.25)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  return map
}

export function makeFar(maps: boolean) {
  const day = facade(false), night = facade(true)
  const houses = new MeshStandardMaterial({ map: day, emissiveMap: night, emissive: new Color('#ffffff'), emissiveIntensity: 0, vertexColors: true, roughness: 0.85 })
  const road = new MeshStandardMaterial({ map: tex('th_road_diff', true), normalMap: maps ? tex('th_road_nor', false) : null, vertexColors: true, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1 })
  weathered(houses, 0.3)
  stained(houses, 0.22)
  weathered(road, 0.45)
  const paint = new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })
  return { houses, road, paint, dispose() { houses.dispose(); road.dispose(); paint.dispose(); day.dispose(); night.dispose() } }
}
export type Far = ReturnType<typeof makeFar>

const hash = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) }
const GOLD = new Color('#c9a03a'), TANK = new Color('#24262a'), UNDER = new Color('#4a4640'), PALE = new Color('#d8d3c6'), IRON = new Color('#6a665f'), POST = new Color('#a5a096'), STONE = new Color('#8f8a80')
const known = new Map<string, Color>()
/** A close-up colour as it looks from afar. */
const shown = (hex: string, k: number) => { const key = hex + k; return known.get(key) ?? known.set(key, new Color(hex).multiplyScalar(k)).get(key)! }
const GLASSY = new Color('#5f7480')
const wall = (f: Finish) => f.surface === 'plaster' ? shown(f.paint, 0.8) : f.surface === 'concrete' ? shown('#a59f93', 1) : BRICKS[f.paint.charCodeAt(3) % BRICKS.length]
const BRICKS = ['#86604f', '#93705d', '#7b5849', '#806256'].map((c) => new Color(c))
export const floorsOf = (h: House, newar: boolean) => h.levels || guessFloors(h.p[0][0], h.p[0][1], newar)

/** The buildings of one square, as two meshes' worth of data in one. */
export function farHouses(far: Far, houses: House[], groundAt: (x: number, z: number) => number, newarAt: (x: number, z: number) => boolean, site?: Site) {
  const pos: number[] = [], uv: number[] = [], col: number[] = []
  let ground = 0
  const tri = (a: number[], b: number[], c: number[], ua: number[], ub: number[], uc: number[], color: Color, low = 1) => {
    pos.push(...a, ...b, ...c)
    uv.push(...ua, ...ub, ...uc)
    for (const p of [a, b, c]) { const k = p[1] - ground < 0.5 ? low : 1; col.push(color.r * k, color.g * k, color.b * k) }
  }
  // A spot of bare wall in the painted texture, for roofs.
  const plain = [0.012, 0.125]
  const quad = (a: number[], b: number[], c: number[], d: number[], color: Color) => { tri(a, b, c, plain, plain, plain, color); tri(a, c, d, plain, plain, plain, color) }
  /** An ordinary house: the same floors, terraces and roof as it has close up, less the details. */
  function plan(h: House) {
    const d = dwelling(h, site!), at = (x: number, y: number, z: number) => [x, ground + y, z]
    const start = (d.seed * 7) % 16
    const roof = roofTone(h.p[0][0], h.p[0][1], false), trim = shown(d.trim, 1)
    d.levels.forEach((l, f) => {
      // Floors of one outline are drawn as one wall.
      if (f && l.role === 'floor' && d.levels[f - 1].p === l.p) return
      let top = f
      while (d.levels[top + 1]?.p === l.p) top++
      const y1 = d.levels[top].y1, rows = l.role === 'stair' ? 0 : top - f + 1
      if (l.role !== 'frame') l.p.forEach((a, i) => {
        const b = l.p[(i + 1) % l.p.length], w = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (w < 0.3) return
        const front = ((b[1] - a[1]) * d.nx - (b[0] - a[0]) * d.nz) / w > 0.9
        const paint = front && d.dress === 'glass' ? GLASSY : wall(front ? d.front : d.side)
        // Seen from outside, b is on the left; windows two and a half metres apart, none on short returns.
        const n = rows && w > 1.9 ? Math.max(1, Math.round(w / 2.7)) : 0, u0 = start + i * 5, v0 = (start + f) % 4
        const uv = n ? [[u0, v0], [u0 + n, v0], [u0 + n, v0 + rows], [u0, v0 + rows]] : [plain, plain, plain, plain]
        const q = [at(b[0], l.y0, b[1]), at(a[0], l.y0, a[1]), at(a[0], y1 + (l.role === 'stair' ? 0.1 : 0.85), a[1]), at(b[0], y1 + (l.role === 'stair' ? 0.1 : 0.85), b[1])]
        // The wall goes up past its floor to be the parapet; the paint of that strip is plain.
        const mid = [at(a[0], y1, a[1]), at(b[0], y1, b[1])]
        tri(q[0], q[1], mid[0], uv[0], uv[1], uv[2], paint, 0.62)
        tri(q[0], mid[0], mid[1], uv[0], uv[2], uv[3], paint, 0.62)
        quad(mid[1], mid[0], q[2], q[3], front ? trim : paint)
      })
      for (const [y, tone, down] of [[y1 + 0.04, roof, false], ...(l.y0 > 0.1 && l.role !== 'stair' ? [[l.y0, UNDER, true]] : [])] as [number, Color, boolean][]) {
        for (const [i, j, k] of ShapeUtils.triangulateShape(l.p.map(([x, z]) => new Vector2(x, z)), [])) {
          const up = (l.p[j][1] - l.p[i][1]) * (l.p[k][0] - l.p[i][0]) - (l.p[j][0] - l.p[i][0]) * (l.p[k][1] - l.p[i][1]) > 0
          const [p, q, r] = (up !== down ? [i, j, k] : [i, k, j]).map((v) => at(l.p[v][0], y, l.p[v][1]))
          tri(p, q, r, plain, plain, plain, tone)
        }
      }
    })
    // Balconies: a fascia with its railing, and the shade under it.
    const g = d.levels[0].p, left = Math.min(...h.p.map((q) => q[0] * d.nz - q[1] * d.nx)), line = Math.max(...h.p.map((q) => q[0] * d.nx + q[1] * d.nz))
    if (g) for (const b of d.balconies) {
      if (!b.depth) continue
      const y = d.levels[b.floor].y0, spot = (u: number, out: number, up: number) => at(d.nx * (line + out) + d.nz * (left + u), up, d.nz * (line + out) - d.nx * (left + u))
      quad(spot(b.u0, b.depth, y - 0.15), spot(b.u1, b.depth, y - 0.15), spot(b.u1, b.depth, y + 0.9), spot(b.u0, b.depth, y + 0.9), d.rail === 'baluster' ? PALE : d.rail === 'iron' ? IRON : trim)
      quad(spot(b.u0, 0, y - 0.15), spot(b.u1, 0, y - 0.15), spot(b.u1, b.depth, y - 0.15), spot(b.u0, b.depth, y - 0.15), UNDER)
      for (const [u, s] of [[b.u0, 1], [b.u1, -1]]) { const p = [spot(u, 0, y - 0.15), spot(u, b.depth, y - 0.15), spot(u, b.depth, y + 0.9), spot(u, 0, y + 0.9)]; if (s > 0) quad(p[0], p[1], p[2], p[3], trim); else quad(p[1], p[0], p[3], p[2], trim) }
    }
    for (const s of d.sheets) { const q = s.q.map(([x, y, z]) => at(x, y, z)), c = shown(s.paint, 1); quad(q[0], q[1], q[2], q[3], c); if (s.surface === 'tin') quad(q[1], q[0], q[3], q[2], c) }
    for (const c of d.columns) for (let k = 0; k < 4; k++) {
      const s = k * Math.PI / 2 + 0.78, t = s + Math.PI / 2, r = 0.24
      quad(at(c.x + Math.cos(t) * r, c.y0, c.z + Math.sin(t) * r), at(c.x + Math.cos(s) * r, c.y0, c.z + Math.sin(s) * r), at(c.x + Math.cos(s) * r, c.y1, c.z + Math.sin(s) * r), at(c.x + Math.cos(t) * r, c.y1, c.z + Math.sin(t) * r), POST)
    }
    for (const t of d.tanks) tank(t.x, ground + t.y, t.z, shown(t.colour, 1))
  }
  function tank(x: number, y: number, z: number, color: Color) {
    const r = 0.58
    for (let k = 0; k < 6; k++) {
      const s = (k / 6) * Math.PI * 2, t = ((k + 1) / 6) * Math.PI * 2
      const p = [x + Math.cos(s) * r, z + Math.sin(s) * r], q = [x + Math.cos(t) * r, z + Math.sin(t) * r]
      tri([p[0], y, p[1]], [q[0], y + 1.5, q[1]], [q[0], y, q[1]], plain, plain, plain, color)
      tri([p[0], y, p[1]], [p[0], y + 1.5, p[1]], [q[0], y + 1.5, q[1]], plain, plain, plain, color)
      tri([x, y + 1.5, z], [q[0], y + 1.5, q[1]], [p[0], y + 1.5, p[1]], plain, plain, plain, color)
    }
  }
  for (const h of houses) {
    const [x0, z0] = h.p[0]
    ground = standing(h.p, groundAt)
    // The stone it stands on, down to the lowest ground.
    const wound = h.p.reduce((s, a, i) => { const b = h.p[(i + 1) % h.p.length]; return s + a[0] * b[1] - b[0] * a[1] }, 0) > 0
    h.p.forEach((a, i) => {
      const b = h.p[(i + 1) % h.p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1])
      if (l < 0.3) return
      const [s, t] = wound ? [a, b] : [b, a], ox = ((t[1] - s[1]) / l) * 0.12, oz = (-(t[0] - s[0]) / l) * 0.12
      const top = ground + 0.02, y0 = groundAt(s[0], s[1]) - 0.3, y1 = groundAt(t[0], t[1]) - 0.3
      const S = [s[0] + ox, y0, s[1] + oz], T = [t[0] + ox, y1, t[1] + oz], U = [T[0], top, T[2]], R = [S[0], top, S[2]]
      quad(T, S, R, U, STONE)
      quad(U, R, [s[0], top, s[1]], [t[0], top, t[1]], STONE)
    })
    const newar = newarAt(x0, z0)
    const temple = h.kind === 1
    if (site && !newar && !temple) { plan(h); continue }
    let cx = 0, cz = 0
    for (const [x, z] of h.p) { cx += x / h.p.length; cz += z / h.p.length }
    // The same colours and height as the block that stands for it far off.
    const own = gangaDesign(h.p)
    const paint = own ? shown(own.far, 1) : wallTone(cx, cz, temple || newar), top = roofTone(cx, cz, temple || newar)
    const floors = own?.floors ?? floorsOf(h, newar)
    const height = own ? heightOfDesign(own) : heightOf(floors, h.kind, x0, z0, newar)
    let along = 0
    h.p.forEach((a, i) => {
      const b = h.p[(i + 1) % h.p.length]
      const w = Math.hypot(b[0] - a[0], b[1] - a[1])
      // Face away from the middle, whichever way the outline was drawn.
      const out = (b[1] - a[1]) * ((a[0] + b[0]) / 2 - cx) - (b[0] - a[0]) * ((a[1] + b[1]) / 2 - cz) > 0
      const [p, q] = out ? [a, b] : [b, a]
      const u0 = Math.round(along / 3), u1 = u0 + Math.max(1, Math.round(w / 3)), high = floors
      along += w
      const A = [p[0], ground, p[1]], B = [q[0], ground, q[1]], C = [q[0], ground + height, q[1]], D = [p[0], ground + height, p[1]]
      tri(A, C, B, [u0, 0], [u1, high], [u1, 0], paint, 0.62)
      tri(A, D, C, [u0, 0], [u0, high], [u1, high], paint, 0.62)
    })
    const contour = h.p.map(([x, z]) => new Vector2(x, z))
    if (temple || (newar && (!own || own.top === 'eaves'))) {
      // A pitched roof rising to the middle.
      const eave = ground + height, apex = [cx, eave + (temple ? Math.min(6, height * 0.6) : 1.4), cz]
      h.p.forEach((a, i) => {
        const b = h.p[(i + 1) % h.p.length]
        const out = (b[1] - a[1]) * ((a[0] + b[0]) / 2 - cx) - (b[0] - a[0]) * ((a[1] + b[1]) / 2 - cz) > 0
        const [p, q] = out ? [a, b] : [b, a]
        tri([p[0], eave, p[1]], apex, [q[0], eave, q[1]], plain, plain, plain, top)
      })
      if (temple) for (let k = 0; k < 3; k++) {
        const s = k * 2.1, n = (k + 1) * 2.1
        tri([cx + Math.cos(s) * 0.5, apex[1] - 0.2, cz + Math.sin(s) * 0.5], [cx, apex[1] + 1.6, cz], [cx + Math.cos(n) * 0.5, apex[1] - 0.2, cz + Math.sin(n) * 0.5], plain, plain, plain, GOLD)
      }
    } else for (const [i, j, k] of ShapeUtils.triangulateShape(contour, [])) {
      const P = (v: number) => [h.p[v][0], ground + height, h.p[v][1]]
      const up = (h.p[j][1] - h.p[i][1]) * (h.p[k][0] - h.p[i][0]) - (h.p[j][0] - h.p[i][0]) * (h.p[k][1] - h.p[i][1]) > 0
      tri(P(i), P(up ? j : k), P(up ? k : j), plain, plain, plain, top)
    }
    // A black water tank on many of the flat roofs.
    if (!temple && !newar && hash(cx, cz) < 0.55) {
      tank(cx, ground + height, cz, TANK)
    }
  }
  return mesh(pos, uv, col, far.houses)
}

/** Paint along a ribbon: two metres of line, two of gap, or unbroken. */
const DASH = 4

/** The verge: how far it runs out from the road's edge, how far down it goes, and its dusty colour. */
const VERGE = 0.5, DOWN = -VALLEY_SUNK - 0.02, DUST = [1.15, 1.06, 0.9]
/** Tarmac lies a little over brick and dirt, so where they cross one is plainly on top. */
const lift = (surface?: number, major = false) => (surface === 2 || surface === 3 ? 0.012 : major ? 0.021 : 0.017)
const TARMAC = [0.33, 0.34, 0.365]
/** Gives the tarmac of a Blender model the look of every other road, spot by spot, so that nothing changes where or when it appears. */
export function asRoad(mesh: Mesh) {
  mesh.updateWorldMatrix(true, false)
  const p = mesh.geometry.getAttribute('position'), col = new Float32Array(p.count * 3), uv = new Float32Array(p.count * 2), v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld)
    col.set(roadLook(1, v.x, v.z), i * 3)
    uv.set([v.x / 4, v.z / 4], i * 2)
  }
  mesh.geometry.setAttribute('color', new BufferAttribute(col, 3))
  mesh.geometry.setAttribute('uv', new BufferAttribute(uv, 2))
}
/**
 * Colour and texture follow from the spot, not the road, so where two pieces of road lie over each
 * other they look the same and cannot flicker.
 */
function roadLook(surface: number | undefined, x: number, z: number, worn = 0) {
  // Every tarmac road is the same dark grey, lanes and main roads alike (the user's wish, 2026-12-31).
  const tone = surface === 3 ? [1.05, 0.66, 0.52] : surface === 2 ? [1.2, 0.98, 0.72] : TARMAC
  const shade = 0.965 + 0.035 * Math.sin(x * 0.11) * Math.sin(z * 0.13)
  if (!worn || surface === 2) return tone.map((v) => v * shade)
  // Broken tarmac: dust and bare earth show through in patches.
  const k = Math.min(0.85, worn * 0.22 * (1 + Math.sin(x * 0.83 + z * 0.31) * Math.sin(z * 0.71 - x * 0.27)))
  return tone.map((v, i) => (v + ([0.95, 0.8, 0.6][i] - v) * k) * shade)
}

/**
 * Half the width of the road through a junction: the second widest meeting there, so that a wide
 * road ending on narrow lanes does not spill past its end. 0 where a road just stops.
 */
export function joinRadius(net: Network, node: number) {
  const halves = net.nodes[node].links.map((l) => net.chains[l]).filter((c) => c.valley).map((c) => c.half).sort((a, b) => b - a)
  return halves[1] ?? 0
}

/**
 * The roads of one square, draped on the ground: each chain's stretches whose middles fall inside
 * it. Brick and dirt roads are coloured as such, and the major ones have their lines painted.
 * Junctions, turns and sharp bends are rounded off, so no ground shows between the pieces.
 */
/** A road drawn as a main one: dark tarmac and lines. */
const isMain = (c: { cls?: number; half: number }) => (c.cls ?? 0) >= 1 && (c.half >= 3 || (c.cls ?? 0) >= 3)
export function farRoads(far: Far, net: Network, chains: number[], area: [number, number, number, number], ground: (x: number, z: number) => number, valley?: Valley, /** Where along a road people cross */ zebras?: (chain: number) => number[], /** Bumpy roads, 1 to 3 (rough.ts) */ rough?: Map<number, number>) {
  const tar = { pos: [] as number[], uv: [] as number[], col: [] as number[] }, paint = { pos: [] as number[], uv: [] as number[], col: [] as number[] }
  const [x0, z0, x1, z1] = area
  const inArea = (x: number, z: number) => x >= x0 && x < x1 && z >= z0 && z < z1
  /** A round patch of road, filling whatever notch the ribbons leave. */
  const patch = (x: number, z: number, radius: number, surface?: number, major = false) => {
    const P = (px: number, pz: number) => ({ at: [px, ground(px, pz) + lift(surface, major), pz], uv: [px / 4, pz / 4], col: roadLook(surface, px, pz) })
    const SIDES = 24
    const at = (s: number, r: number, up: number) => {
      const px = x + Math.cos(s) * r, pz = z + Math.sin(s) * r
      return { at: [px, ground(px, pz) + up, pz], uv: [px / 4, pz / 4], col: DUST }
    }
    for (let k = 0; k < SIDES; k++) {
      const s = (k / SIDES) * Math.PI * 2, t = ((k + 1) / SIDES) * Math.PI * 2
      // Wound so that it faces up.
      // The verge lies just under the tarmac, so where another road crosses it, it is hidden.
      const top = lift(surface, major) - 0.006
      const a = at(s, radius, top), b = at(t, radius, top), c = at(t, radius + VERGE, DOWN), d = at(s, radius + VERGE, DOWN)
      for (const v of [P(x, z), P(x + Math.cos(t) * radius, z + Math.sin(t) * radius), P(x + Math.cos(s) * radius, z + Math.sin(s) * radius), a, b, c, a, c, d]) {
        tar.pos.push(...v.at); tar.uv.push(...v.uv); tar.col.push(...v.col)
      }
    }
  }
  /** The tarmac of a rounded corner, and its dusty verge. */
  const corner = (node: number) => {
    for (const q of cornersOf(net, node)) {
      const major = q.ends.some((e) => isMain(net.chains[e.chain])), up = lift(q.surface, major)
      const flat = (x: number, z: number, y: number, dust = false) => ({ at: [x, ground(x, z) + y, z], uv: [x / 4, z / 4], col: dust ? DUST : roadLook(q.surface, x, z) })
      const put = (...v: ReturnType<typeof flat>[]) => { for (const w of v) { tar.pos.push(...w.at); tar.uv.push(...w.uv); tar.col.push(...w.col) } }
      const n = net.nodes[node]
      for (let i = 1; i < q.arc.length; i++) {
        const a = q.arc[i - 1], b = q.arc[i], inward = (p: [number, number], by: number): [number, number] => [p[0] + ((q.centre[0] - p[0]) / q.r) * by, p[1] + ((q.centre[1] - p[1]) / q.r) * by]
        // From the middle of the junction, so nothing is left between this and the ribbons.
        put(flat(n.x, n.z, up), flat(...b, up), flat(...a, up))
        const v = Math.min(VERGE, q.r * 0.9), c = inward(a, v), d = inward(b, v)
        put(flat(...a, up - 0.006, true), flat(...b, up - 0.006, true), flat(...d, DOWN, true), flat(...a, up - 0.006, true), flat(...d, DOWN, true), flat(...c, DOWN, true))
      }
    }
  }
  const joined = new Set<number>()
  for (const c of chains) {
    const chain = net.chains[c]
    const { points, half } = chain, major = isMain(chain)
    for (const node of [chain.a, chain.b]) {
      const n = net.nodes[node], radius = joinRadius(net, node)
      if (radius && !joined.has(node) && inArea(n.x, n.z) && !(valley && onGrade(valley, n.x, n.z, n.links.length === 2 || valley.lifts?.all.some((l) => l.name === chain.grade) ? chain.grade : undefined))) patch(n.x, n.z, radius, chain.surface, n.links.some((l) => isMain(net.chains[l])))
      if (!joined.has(node) && inArea(n.x, n.z)) corner(node)
      joined.add(node)
    }
    const side = points.map((q, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
      const before = Math.atan2(q[2] - a[2], q[0] - a[0]), after = Math.atan2(b[2] - q[2], b[0] - q[0])
      const bend = i > 0 && i < points.length - 1 ? Math.abs(Math.atan2(Math.sin(after - before), Math.cos(after - before))) : 0
      if (bend > 0.35 && inArea(q[0], q[2]) && !chain.grade) patch(q[0], q[2], half, chain.surface, major)
      const d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
      // Widened at a bend by as much as the slant would narrow it.
      const wide = Math.min(1.3, 1 / Math.cos(bend / 2))
      return [(-(b[2] - a[2]) / d) * wide, ((b[0] - a[0]) / d) * wide]
    })
    // No lines through a junction, but straight on where the road only changes its name or kind.
    const clear = (node: number) => (net.nodes[node].links.length > 2 ? joinRadius(net, node) + 1.5 : 0)
    const from = clear(chain.a), to = clear(chain.b)
    const total = points.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - points[i - 1][0], q[2] - points[i - 1][2]) : 0), 0)
    // Paint keeps clear of crossings and of every other road's tarmac, and a short link between two junctions has none.
    const bars = zebras?.(c) ?? [], beside = besideRoad(net, c), worn = rough?.get(c) ?? 0
    const linked = [chain.a, chain.b].every((n) => net.nodes[n].links.length > 2), lined = worn < 2 && total - from - to > (linked ? 16 : 4)
    const plain = (x: number, z: number, s: number) => lined && !bars.some((q) => Math.abs(q - s) < DEEP + 1.1) && !net.covered(x, z, beside, 0.25)
    const rounds = { 1: cutsOf(net, c, 1), [-1]: cutsOf(net, c, -1) } as Record<number, [number, number]>
    let along = 0
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], sa = side[i - 1], sb = side[i]
      const length = Math.hypot(b[0] - a[0], b[2] - a[2])
      const next = along + length
      const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2
      const lifted = valley && chain.grade && onGrade(valley, a[0], a[2], chain.grade) && onGrade(valley, b[0], b[2], chain.grade)
      if (mx >= x0 && mx < x1 && mz >= z0 && mz < z1 && !lifted) {
        // Cut shorter where the land curves: a long flat piece sinks into a crest and hangs over a dip.
        const at = (t: number) => ground(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t)
        const curved = [0.25, 0.5, 0.75].some((t) => Math.abs(at(0) + (at(1) - at(0)) * t - at(t)) > 0.025)
        const cuts = curved ? Math.max(2, Math.ceil(length / 2.5)) : worn && length > 4 ? Math.ceil(length / 4) : 1
        /** A strip from `l` to `r` metres right of the middle, between fractions f and g of this piece. */
        const strip = (out: typeof tar, l: number, r: number, f: number, g: number, up: number, color?: number[], upRight = up) => {
          if (out === paint) {
            f = Math.max(f, (from - along) / length)
            g = Math.min(g, (total - to - along) / length)
            if (g <= f) return
          }
          const P = (t: number, o: number, up: number) => {
            const x = a[0] + (b[0] - a[0]) * t + (sa[0] + (sb[0] - sa[0]) * t) * o, z = a[2] + (b[2] - a[2]) * t + (sa[1] + (sb[1] - sa[1]) * t) * o
            return { at: [x, ground(x, z) + up, z], uv: [x / 4, z / 4], col: color ?? roadLook(chain.surface, x, z, worn) }
          }
          for (let j = 0; j < cuts; j++) {
            const from = Math.max(f, j / cuts), to = Math.min(g, (j + 1) / cuts)
            if (to <= from) continue
            const q = [P(from, l, up), P(from, r, upRight), P(to, r, upRight), P(to, l, up)]
            for (const k of [0, 1, 2, 0, 2, 3]) { out.pos.push(...q[k].at); out.uv.push(...q[k].uv); out.col.push(...q[k].col) }
          }
        }
        // Wide roads are cut across as well, so they lie on a cross slope.
        const parts = Math.max(1, Math.ceil(half / 3))
        for (let k = 0; k < parts; k++) strip(tar, -half + (k * 2 * half) / parts, -half + ((k + 1) * 2 * half) / parts, 0, 1, lift(chain.surface, major))
        const top = lift(chain.surface, major) - 0.006
        strip(tar, -half - VERGE, -half, 0, 1, DOWN, DUST, top)
        strip(tar, half, half + VERGE, 0, 1, top, DUST, DOWN)
        if (major && chain.surface !== 2 && chain.surface !== 3) {
          const up = lift(chain.surface, major) + 0.006, white = [0.72, 0.72, 0.69], big = (chain.cls ?? 0) >= 2
          /** The spot `o` metres right of the middle, `s` along the road */
          const spot = (s: number, o: number): [number, number] => { const t = Math.max(0, Math.min(1, (s - along) / length)); return [a[0] + (b[0] - a[0]) * t + sa[0] * o, a[2] + (b[2] - a[2]) * t + sa[1] * o] }
          // The main roads alone have edge lines: yellow, and worn away here and there.
          if ((chain.cls ?? 0) >= 3 && half >= 3.5) for (const s of [-1, 1]) for (let k = Math.floor(along / 1.5); k * 1.5 < next; k++) {
            const wear = hash(k, c * 3 + s)
            if (wear < 0.03 || k * 1.5 < rounds[s][0] - 0.8 || k * 1.5 > total - rounds[s][1] - 0.8 || !plain(...spot(k * 1.5 + 0.75, s * (half - 0.3)), k * 1.5 + 0.75)) continue
            const f = Math.max(0, (k * 1.5 - along) / length), g = Math.min(1, (k * 1.5 + 1.5 - along) / length), fade = 0.5 + wear * 0.5, o = s * (half - 0.3)
            if (g > f) strip(paint, o - 0.05, o + 0.05, f, g, up, [0.2 + 0.52 * fade, 0.18 + 0.3 * fade, 0.12])
          }
          // Two way roads have a white middle line, doubled on the wide ones; lanes one way are parted by dashes.
          const lanes = chain.oneway ? Math.max(1, chain.lanes || Math.round((half * 2) / 3.2)) : 2
          for (let lane = 1; lane < lanes; lane++) {
            const o = -half + (lane * 2 * half) / lanes
            if (!chain.oneway && big && half >= 4) for (let k = Math.floor(along / 2); k * 2 < next; k++) {
              const f = Math.max(0, (k * 2 - along) / length), g = Math.min(1, (k * 2 + 2 - along) / length)
              if (g > f && plain(...spot(k * 2 + 1, o), k * 2 + 1)) for (const s of [-0.11, 0.11]) strip(paint, o + s - 0.05, o + s + 0.05, f, g, up, white)
            }
            else for (let s = Math.ceil(along / DASH) * DASH - DASH; s < next; s += DASH) {
              const f = Math.max(0, (s - along) / length), g = Math.min(1, (s + DASH / 2 - along) / length)
              if (g > f && plain(...spot(s + DASH / 4, o), s + DASH / 4)) strip(paint, o - 0.06, o + 0.06, f, g, up, white)
            }
          }
          for (const z of bars) {
            // Bars as long as the crossing is deep, worn paler where wheels run.
            const f = Math.max(0, (z - 1.5 - along) / length), g = Math.min(1, (z + 1.5 - along) / length)
            if (g > f) for (let o = -half + 0.35; o < half - 0.5; o += 0.95) { const v = 0.58 + 0.2 * hash(o, z); strip(paint, o, o + 0.5, f, g, up + 0.002, [v, v, v * 0.97]) }
          }
        }
      }
      along = next
    }
  }
  const group = new Group()
  group.add(mesh(tar.pos, tar.uv, tar.col, far.road), mesh(paint.pos, paint.uv, paint.col, far.paint))
  return group
}

/** Is this spot on the slope of the underpass or the flyover, which is drawn by crossings.ts? */
export const onGrade = (valley: Valley, x: number, z: number, grade?: string) => {
  const g = GRADES.find((q) => q.name === grade) ?? valley.lifts?.all.find((q) => q.name === grade)
  if (!g) return false
  const a = alongLine(g.line, x - valley.x, z - valley.z)
  return !a.end && a.s > g.from && a.s < g.to
}

function mesh(pos: number[], uv: number[], col: number[], material: MeshStandardMaterial): Mesh | Group {
  if (!pos.length) return new Group()
  const m = new Mesh(pack(pos, uv, col, 3), material)
  m.receiveShadow = true
  return m
}

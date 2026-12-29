// The valley farther off: every building as a plain block with painted windows, and the roads.
// Cheap enough to draw thousands of.
import { VALLEY_SUNK } from '../../shared/nepal'
import {
  BufferGeometry, CanvasTexture, Color, Float32BufferAttribute, Group, Mesh, MeshStandardMaterial, RepeatWrapping, ShapeUtils, SRGBColorSpace, Vector2,
} from 'three'
import type { Network } from '../../shared/network'
import { tex } from '../materials'
import { stained, weathered } from '../shading'
import type { House } from './build'
import { guessFloors, heightOf, roofTone, wallTone } from './tones'

/** One window bay of one floor, painted by the game: plaster with stains, a frame and dark glass. */
function facade(night: boolean) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')!
  g.fillStyle = night ? '#000' : '#e6e2da'
  g.fillRect(0, 0, 256, 256)
  if (!night) {
    // Grain and rain streaks, the same every time.
    for (let i = 0; i < 1400; i++) {
      const v = (i * 7919) % 251
      g.fillStyle = `rgba(${60 + v % 80},${50 + v % 60},${40 + v % 50},0.08)`
      g.fillRect((i * 101) % 256, (i * 53) % 256, 1 + (i % 4), 1 + ((i * 3) % 5))
    }
    g.fillStyle = '#a49c90'
    g.fillRect(0, 236, 256, 20)
    g.fillStyle = 'rgba(40,30,20,0.22)'
    for (let x = 6; x < 256; x += 37) g.fillRect(x, 0, 3, 30 + (x % 60))
    g.fillStyle = '#4a3524'
    g.fillRect(56, 56, 144, 152)
  }
  g.fillStyle = night ? '#ffbf66' : '#2b3a45'
  g.fillRect(68, 68, 120, 128)
  g.fillStyle = night ? '#000' : '#4a3524'
  g.fillRect(124, 68, 8, 128)
  g.fillRect(68, 112, 120, 7)
  if (!night) {
    g.fillStyle = '#cfc8bb'
    g.fillRect(48, 206, 160, 10)
  }
  const t = new CanvasTexture(canvas)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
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
const GOLD = new Color('#c9a03a'), TANK = new Color('#24262a')
export const floorsOf = (h: House, newar: boolean) => h.levels || guessFloors(h.p[0][0], h.p[0][1], newar)

/** The buildings of one square, as two meshes' worth of data in one. */
export function farHouses(far: Far, houses: House[], groundAt: (x: number, z: number) => number, newarAt: (x: number, z: number) => boolean) {
  const pos: number[] = [], uv: number[] = [], col: number[] = []
  let ground = 0
  const tri = (a: number[], b: number[], c: number[], ua: number[], ub: number[], uc: number[], color: Color, low = 1) => {
    pos.push(...a, ...b, ...c)
    uv.push(...ua, ...ub, ...uc)
    for (const p of [a, b, c]) { const k = p[1] - ground < 0.5 ? low : 1; col.push(color.r * k, color.g * k, color.b * k) }
  }
  // A spot of bare wall in the painted texture, for roofs.
  const plain = [0.05, 0.5]
  for (const h of houses) {
    const [x0, z0] = h.p[0]
    ground = Math.min(...h.p.map(([x, z]) => groundAt(x, z)))
    const newar = newarAt(x0, z0)
    const temple = h.kind === 1
    let cx = 0, cz = 0
    for (const [x, z] of h.p) { cx += x / h.p.length; cz += z / h.p.length }
    // The same colours and height as the block that stands for it far off.
    const paint = wallTone(cx, cz, temple || newar), top = roofTone(cx, cz, temple || newar)
    const floors = floorsOf(h, newar)
    const height = heightOf(floors, h.kind, x0, z0, newar)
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
    if (temple || newar) {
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
      const y = ground + height, r = 0.55
      for (let k = 0; k < 6; k++) {
        const s = (k / 6) * Math.PI * 2, t = ((k + 1) / 6) * Math.PI * 2
        const p = [cx + Math.cos(s) * r, cz + Math.sin(s) * r], q = [cx + Math.cos(t) * r, cz + Math.sin(t) * r]
        tri([p[0], y, p[1]], [q[0], y + 1.3, q[1]], [q[0], y, q[1]], plain, plain, plain, TANK)
        tri([p[0], y, p[1]], [p[0], y + 1.3, p[1]], [q[0], y + 1.3, q[1]], plain, plain, plain, TANK)
        tri([cx, y + 1.3, cz], [q[0], y + 1.3, q[1]], [p[0], y + 1.3, p[1]], plain, plain, plain, TANK)
      }
    }
  }
  return mesh(pos, uv, col, far.houses)
}

/** Paint along a ribbon: two metres of line, two of gap, or unbroken. */
const DASH = 4

/** The verge: how far it runs out from the road's edge, how far down it goes, and its dusty colour. */
const VERGE = 0.5, DOWN = -VALLEY_SUNK - 0.02, DUST = [0.62, 0.55, 0.45]
/** Tarmac lies a little over brick and dirt, so where they cross one is plainly on top. */
const lift = (surface?: number) => (surface === 2 || surface === 3 ? 0.012 : 0.017)
/**
 * Colour and texture follow from the spot, not the road, so where two pieces of road lie over each
 * other they look the same and cannot flicker.
 */
function roadLook(surface: number | undefined, x: number, z: number) {
  const tone = surface === 3 ? [1.05, 0.66, 0.52] : surface === 2 ? [1.2, 0.98, 0.72] : [1, 0.98, 0.95]
  const shade = 0.965 + 0.035 * Math.sin(x * 0.11) * Math.sin(z * 0.13)
  return tone.map((v) => v * shade)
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
export function farRoads(far: Far, net: Network, chains: number[], area: [number, number, number, number], ground: (x: number, z: number) => number) {
  const tar = { pos: [] as number[], uv: [] as number[], col: [] as number[] }, paint = { pos: [] as number[], uv: [] as number[], col: [] as number[] }
  const [x0, z0, x1, z1] = area
  const inArea = (x: number, z: number) => x >= x0 && x < x1 && z >= z0 && z < z1
  /** A round patch of road, filling whatever notch the ribbons leave. */
  const patch = (x: number, z: number, radius: number, surface?: number) => {
    const P = (px: number, pz: number) => ({ at: [px, ground(px, pz) + lift(surface), pz], uv: [px / 4, pz / 4], col: roadLook(surface, px, pz) })
    const SIDES = 16
    const at = (s: number, r: number, up: number) => {
      const px = x + Math.cos(s) * r, pz = z + Math.sin(s) * r
      return { at: [px, ground(px, pz) + up, pz], uv: [px / 4, pz / 4], col: DUST }
    }
    for (let k = 0; k < SIDES; k++) {
      const s = (k / SIDES) * Math.PI * 2, t = ((k + 1) / SIDES) * Math.PI * 2
      // Wound so that it faces up.
      // The verge lies just under the tarmac, so where another road crosses it, it is hidden.
      const top = lift(surface) - 0.006
      const a = at(s, radius, top), b = at(t, radius, top), c = at(t, radius + VERGE, DOWN), d = at(s, radius + VERGE, DOWN)
      for (const v of [P(x, z), P(x + Math.cos(t) * radius, z + Math.sin(t) * radius), P(x + Math.cos(s) * radius, z + Math.sin(s) * radius), a, b, c, a, c, d]) {
        tar.pos.push(...v.at); tar.uv.push(...v.uv); tar.col.push(...v.col)
      }
    }
  }
  const joined = new Set<number>()
  for (const c of chains) {
    const chain = net.chains[c]
    const { points, half } = chain
    for (const node of [chain.a, chain.b]) {
      const n = net.nodes[node], radius = joinRadius(net, node)
      if (radius && !joined.has(node) && inArea(n.x, n.z)) patch(n.x, n.z, radius, chain.surface)
      joined.add(node)
    }
    const side = points.map((q, i) => {
      const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)]
      const before = Math.atan2(q[2] - a[2], q[0] - a[0]), after = Math.atan2(b[2] - q[2], b[0] - q[0])
      const bend = i > 0 && i < points.length - 1 ? Math.abs(Math.atan2(Math.sin(after - before), Math.cos(after - before))) : 0
      if (bend > 0.35 && inArea(q[0], q[2])) patch(q[0], q[2], half, chain.surface)
      const d = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
      // Widened at a bend by as much as the slant would narrow it.
      const wide = Math.min(1.3, 1 / Math.cos(bend / 2))
      return [(-(b[2] - a[2]) / d) * wide, ((b[0] - a[0]) / d) * wide]
    })
    // No lines through a junction, but straight on where the road only changes its name or kind.
    const clear = (node: number) => (net.nodes[node].links.length > 2 ? joinRadius(net, node) + 1.5 : 0)
    const from = clear(chain.a), to = clear(chain.b)
    const total = points.reduce((s, q, i) => (i ? s + Math.hypot(q[0] - points[i - 1][0], q[2] - points[i - 1][2]) : 0), 0)
    let along = 0
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1], b = points[i], sa = side[i - 1], sb = side[i]
      const length = Math.hypot(b[0] - a[0], b[2] - a[2])
      const next = along + length
      const mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2
      if (mx >= x0 && mx < x1 && mz >= z0 && mz < z1) {
        // Cut shorter where the land curves: a long flat piece sinks into a crest and hangs over a dip.
        const at = (t: number) => ground(a[0] + (b[0] - a[0]) * t, a[2] + (b[2] - a[2]) * t)
        const curved = [0.25, 0.5, 0.75].some((t) => Math.abs(at(0) + (at(1) - at(0)) * t - at(t)) > 0.025)
        const cuts = curved ? Math.max(2, Math.ceil(length / 2.5)) : 1
        /** A strip from `l` to `r` metres right of the middle, between fractions f and g of this piece. */
        const strip = (out: typeof tar, l: number, r: number, f: number, g: number, up: number, color?: number[], upRight = up) => {
          if (out === paint) {
            f = Math.max(f, (from - along) / length)
            g = Math.min(g, (total - to - along) / length)
            if (g <= f) return
          }
          const P = (t: number, o: number, up: number) => {
            const x = a[0] + (b[0] - a[0]) * t + (sa[0] + (sb[0] - sa[0]) * t) * o, z = a[2] + (b[2] - a[2]) * t + (sa[1] + (sb[1] - sa[1]) * t) * o
            return { at: [x, ground(x, z) + up, z], uv: [x / 4, z / 4], col: color ?? roadLook(chain.surface, x, z) }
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
        for (let k = 0; k < parts; k++) strip(tar, -half + (k * 2 * half) / parts, -half + ((k + 1) * 2 * half) / parts, 0, 1, lift(chain.surface))
        const top = lift(chain.surface) - 0.006
        strip(tar, -half - VERGE, -half, 0, 1, DOWN, DUST, top)
        strip(tar, half, half + VERGE, 0, 1, top, DUST, DOWN)
        if ((chain.cls ?? 0) >= 2 && chain.surface !== 2 && chain.surface !== 3 && half >= 3) {
          const up = lift(chain.surface) + 0.006, white = [0.8, 0.8, 0.76], yellow = [0.85, 0.6, 0.08]
          strip(paint, -half + 0.18, -half + 0.3, 0, 1, up, white)
          strip(paint, half - 0.3, half - 0.18, 0, 1, up, white)
          // Two way roads have a yellow middle line; one way roads are split into lanes by dashes.
          const lanes = chain.oneway ? Math.max(1, chain.lanes || Math.round((half * 2) / 3.2)) : 2
          for (let lane = 1; lane < lanes; lane++) {
            const o = -half + (lane * 2 * half) / lanes
            if (!chain.oneway) strip(paint, o - 0.07, o + 0.07, 0, 1, up, yellow)
            else for (let s = Math.ceil(along / DASH) * DASH - DASH; s < next; s += DASH) {
              const f = Math.max(0, (s - along) / length), g = Math.min(1, (s + DASH / 2 - along) / length)
              if (g > f) strip(paint, o - 0.06, o + 0.06, f, g, up, white)
            }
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

/** The valley's own rivers, as flat strips of water just above its floor, under the roads. */
export function riverMesh(lines: number[][], x: number, z: number, ground: (x: number, z: number) => number) {
  const pos: number[] = []
  // Cut into short lengths and narrow strips, so the water lies along the land.
  for (const line of lines) for (let i = 2; i < line.length; i += 2) {
    const ax = x + line[i - 2], az = z + line[i - 1], bx = x + line[i], bz = z + line[i + 1]
    const l = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / l, uz = (bz - az) / l
    // Overlapped a little so bends have no gaps.
    const length = l + 6, parts = Math.ceil(length / 10)
    const P = (along: number, across: number) => [ax + ux * (along - 3) - uz * across, az + uz * (along - 3) + ux * across]
    for (let k = 0; k < parts; k++) for (let s = -7; s < 7; s += 3.5) {
      const a = (k * length) / parts, b = ((k + 1) * length) / parts
      const c = [P(a, s + 3.5), P(b, s + 3.5), P(b, s), P(a, s)]
      for (const n of [0, 1, 2, 0, 2, 3]) pos.push(c[n][0], ground(c[n][0], c[n][1]) + 0.006, c[n][1])
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.computeVertexNormals()
  const water = new Mesh(g, new MeshStandardMaterial({ color: '#4a5b4c', roughness: 0.08, metalness: 0.2 }))
  water.receiveShadow = true
  return water
}

function mesh(pos: number[], uv: number[], col: number[], material: MeshStandardMaterial): Mesh | Group {
  if (!pos.length) return new Group()
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.computeVertexNormals()
  const m = new Mesh(g, material)
  m.receiveShadow = true
  return m
}

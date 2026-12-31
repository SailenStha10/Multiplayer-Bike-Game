// Drawing the map, small or full screen. The roads are turned into shapes once, in squares, so even
// the whole of Kathmandu can be redrawn many times a second.
import { RIDER_COLORS } from '../game/Remotes'
import { useNet } from '../net/client'
import type { Nepal } from '../shared/nepal'
import { BORDER } from '../shared/geography'
import { VALLEY_ONLY } from '../shared/destinations'
import { inValley } from '../shared/valley'
import { remotePoses } from '../state/live'
import { useHud } from '../state/store'
import { useJourney } from '../state/journey'
import { currentTarget } from '../state/target'
import { MAP, type Route } from '../world/map'
import STORES from '../world/valley/stores.json'

export const MARK = { meet: '#ffc53d', checkpoint: '#7fe0b0', destination: '#ffc53d', place: '#ffc53d' }

export type Kind = 'town' | 'sight' | 'other'
export interface Spot { name: string; kind: Kind; x: number; z: number; /** Lower shows from farther out */ rank: number; about?: string; /** What to look at on arriving */ toward?: [number, number]; /** Closed for now: only the valley can be ridden */ locked?: boolean }
export const KINDS: Record<Kind, { label: string; color: string; icon: string }> = {
  town: { label: 'Major towns', color: '#ffffff', icon: '' },
  sight: { label: 'Landmarks', color: '#ffffff', icon: '' },
  other: { label: 'Marked', color: '#ffffff', icon: '' },
}

/** What the maps name: the major towns and the valley's landmarks. Nothing smaller. */
export function mapSpots(): Spot[] {
  const v = MAP.kind === 'open' ? (MAP as Nepal).valley : undefined
  const towns: Spot[] = MAP.places.map((p) => ({ name: p.name, kind: 'town', x: p.x, z: p.z, rank: 0, about: p.info, locked: closed(p.x, p.z) }))
  // Each landmark at the roadside where a rider arrives.
  const sights: Spot[] = v ? (MAP.sights ?? []).map((p) => ({ name: p.name, kind: 'sight', x: p.x, z: p.z, rank: 1, about: p.info, toward: p.toward })) : []
  return [...towns, ...sights, ...(v ? venues(v) : [])]
}
/** The stores, the malls and the parliament by Min Bhawan, at the spot on the road where one turns in: named only close up. */
function venues(v: { x: number; z: number }): Spot[] {
  const hall = MAP.net.snap(v.x - 2745, v.z + 222)
  return [
    { name: 'Federal Parliament, New Baneshwor', kind: 'sight', x: hall.x, z: hall.z, rank: 1, about: 'The convention centre beside Min Bhawan', toward: [v.x - 2724.8, v.z + 71.3] },
    ...STORES.map((s): Spot => { const [x, z] = s.into[s.into.length - 1]; return { name: s.name, kind: 'sight', x: v.x + x, z: v.z + z, rank: 2, about: s.id.startsWith('bb-') ? `Supermarket and parking · भाटभटेनी ${s.np}` : `Shopping mall · ${s.np}`, toward: [v.x + s.at[0], v.z + s.at[1]] } }),
  ]
}
/** Is this spot outside the part of the map that can be ridden for now? */
export function closed(x: number, z: number) {
  const v = MAP.kind === 'open' ? (MAP as Nepal).valley : undefined
  return VALLEY_ONLY && !!v && !inValley(v, x, z)
}

// ---------------------------------------------------------------- the roads, ready to draw
const CELL = 1500
const CLASSES = ['lane', 'main', 'highway'] as const
type Class = (typeof CLASSES)[number]
interface Cell { paths: Partial<Record<Class, Path2D>>; /** What its roads really cover: a long one reaches far out of its square */ box: [number, number, number, number] }
let built: { map: unknown; cells: Map<string, Cell> } | null = null

function cells() {
  if (built?.map === MAP) return built.cells
  const out = new Map<string, Cell>()
  for (const chain of MAP.net.chains) {
    const p = chain.points, mid = p[p.length >> 1]
    const x = Math.floor(mid[0] / CELL), z = Math.floor(mid[2] / CELL), key = `${x},${z}`
    const cell = out.get(key) ?? out.set(key, { paths: {}, box: [Infinity, Infinity, -Infinity, -Infinity] }).get(key)!
    // In the valley OpenStreetMap says which roads are major. The rest are lanes, shown only close up.
    const lane = chain.valley ? (chain.cls ?? 0) < 2 : chain.kind !== 'highway' && chain.half < 4
    const kind: Class = lane ? 'lane' : chain.kind === 'highway' || (chain.cls ?? 0) >= 4 ? 'highway' : 'main'
    const path = (cell.paths[kind] ??= new Path2D())
    for (const [x, , z] of p) cell.box = [Math.min(cell.box[0], x), Math.min(cell.box[1], z), Math.max(cell.box[2], x), Math.max(cell.box[3], z)]
    path.moveTo(p[0][0], p[0][2])
    for (let i = 1; i < p.length; i++) path.lineTo(p[i][0], p[i][2])
  }
  built = { map: MAP, cells: out }
  return out
}

/** Pixels per metre from which lanes are drawn */
const LANES_FROM = 0.3
const STYLE: Record<Class, { color: string; casing: string; px: number; wide: number }> = {
  lane: { color: '#46505a', casing: '#12171c', px: 1.1, wide: 5 },
  main: { color: '#7c8892', casing: '#12171c', px: 1.3, wide: 8 },
  highway: { color: '#b4bec7', casing: '#12171c', px: 2, wide: 10 },
}

export interface View { x: number; z: number; /** Pixels per metre */ scale: number; /** Turn of the map, radians */ turn: number; /** Where the view's middle sits on the canvas */ at: [number, number] }

export function toScreen(v: View, x: number, z: number): [number, number] {
  const dx = (x - v.x) * v.scale, dz = (z - v.z) * v.scale, c = Math.cos(v.turn), s = Math.sin(v.turn)
  return [v.at[0] + dx * c - dz * s, v.at[1] + dx * s + dz * c]
}
export function toWorld(v: View, px: number, py: number): [number, number] {
  const dx = px - v.at[0], dy = py - v.at[1], c = Math.cos(v.turn), s = Math.sin(v.turn)
  return [v.x + (dx * c + dy * s) / v.scale, v.z + (-dx * s + dy * c) / v.scale]
}

export interface Extras {
  spots: Spot[]
  /** Which kinds to show on the full map */
  show?: Set<Kind>
  picked?: Spot | null
  /** Text and marks are this much bigger, for sharp screens */
  ratio: number
  big: boolean
  /** Only the ground, the roads and the way: no marks, names or riders */
  plain?: boolean
}

export function drawMap(canvas: HTMLCanvasElement, view: View, route: Route, extras: Extras) {
  const g = canvas.getContext('2d')!
  const { width, height } = canvas
  const { ratio, big } = extras
  const reach = Math.hypot(width, height) / view.scale
  const near = (x: number, z: number) => Math.abs(x - view.x) < reach && Math.abs(z - view.z) < reach
  const world = () => {
    const c = Math.cos(view.turn) * view.scale, s = Math.sin(view.turn) * view.scale
    g.setTransform(c, s, -s, c, view.at[0] - (c * view.x - s * view.z), view.at[1] - (s * view.x + c * view.z))
  }
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.fillStyle = '#0d1115'
  g.fillRect(0, 0, width, height)
  world()
  g.lineJoin = g.lineCap = 'round'
  const px = (n: number) => (n * ratio) / view.scale

  // The country, the built-up valley, water.
  const nepal = MAP.kind === 'open' ? (MAP as Nepal) : null
  if (nepal) {
    g.beginPath()
    BORDER.forEach(([lat, lon], i) => {
      // The outline is pushed out like everything else.
      const [x, z] = nepal.place(lat, lon)
      if (i) g.lineTo(x, z)
      else g.moveTo(x, z)
    })
    g.fillStyle = '#161c21'
    g.fill()
    const v = nepal.valley
    if (v) {
      g.fillStyle = '#1b2228'
      g.fillRect(v.x - v.halfX, v.z - v.halfZ, v.halfX * 2, v.halfZ * 2)
    }
  }
  g.strokeStyle = '#2a4a5e'
  for (const river of MAP.rivers) {
    g.lineWidth = Math.max(river.halfWidth * 2, px(1.5))
    g.beginPath()
    river.points.forEach((p, i) => (i ? g.lineTo(p[0], p[2]) : g.moveTo(p[0], p[2])))
    g.stroke()
  }
  g.fillStyle = '#2a4a5e'
  for (const lake of nepal?.lakes ?? []) {
    g.beginPath()
    g.arc(lake.x, lake.z, lake.radius, 0, Math.PI * 2)
    g.fill()
  }

  // Roads: casings first, then fills, small under large.
  const seen = [...cells().values()].filter(({ box }) => box[0] < view.x + reach && box[2] > view.x - reach && box[1] < view.z + reach && box[3] > view.z - reach)
  // Lanes, as soon as they can be told apart.
  const shown = CLASSES.filter((c) => c !== 'lane' || view.scale / ratio > LANES_FROM)
  for (const casing of [true, false]) for (const kind of shown) {
    const style = STYLE[kind]
    const wide = Math.max(px(style.px), style.wide)
    g.strokeStyle = casing ? style.casing : style.color
    g.lineWidth = casing ? wide + px(1.6) : wide
    for (const cell of seen) if (cell.paths[kind]) g.stroke(cell.paths[kind]!)
  }

  // Everything outside the valley is closed for now: faded, with a line round what is open.
  const v = nepal?.valley
  if (VALLEY_ONLY && v) {
    const [x0, z0, x1, z1] = [v.x - v.halfX, v.z - v.halfZ, v.x + v.halfX, v.z + v.halfZ], far = 1e6
    g.beginPath()
    g.rect(-far, -far, far * 2, far * 2)
    g.rect(x0, z0, x1 - x0, z1 - z0)
    g.fillStyle = '#0b0e11d9'
    g.fill('evenodd')
    g.strokeStyle = '#ffffff40'
    g.lineWidth = px(1)
    g.strokeRect(x0, z0, x1 - x0, z1 - z0)
  }

  if (route.points.length > 1) {
    g.beginPath()
    route.points.forEach((p, i) => (i ? g.lineTo(p[0], p[2]) : g.moveTo(p[0], p[2])))
    for (const [color, w] of [['#12171c', 8], ['#ffc53d', 4]] as const) {
      g.strokeStyle = color
      g.lineWidth = px(w)
      g.stroke()
    }
  }

  if (extras.plain) return
  // Marks and names, upright, in screen pixels.
  g.setTransform(1, 0, 0, 1, 0, 0)
  const taken: [number, number, number][] = []
  g.textAlign = 'center'
  const label = (text: string, sx: number, sy: number, size: number, color: string, force = false) => {
    g.font = `600 ${size * ratio}px Anek, system-ui, sans-serif`
    const half = g.measureText(text).width / 2
    if (!force && taken.some(([ax, ay, w]) => Math.abs(ax - sx) < w + half + 4 * ratio && Math.abs(ay - sy) < (size + 3) * ratio)) return
    taken.push([sx, sy, half])
    g.lineWidth = 3.5 * ratio
    g.strokeStyle = '#0d1115e6'
    g.strokeText(text, sx, sy)
    g.fillStyle = color
    g.fillText(text, sx, sy)
  }
  const dot = (x: number, z: number, color: string, r: number) => {
    const [sx, sy] = toScreen(view, x, z)
    g.beginPath()
    g.arc(sx, sy, r * ratio, 0, Math.PI * 2)
    g.fillStyle = color
    g.fill()
    g.lineWidth = 2 * ratio
    g.strokeStyle = '#0d1115'
    g.stroke()
    return [sx, sy] as const
  }
  const pin = (x: number, z: number, color: string, name: string, r = 7) => {
    const [sx, sy] = dot(x, z, color, r)
    label(name, sx, sy - (r + 6) * ratio, 12, '#fff', true)
  }

  const goal = currentTarget()
  if (goal) pin(goal.x, goal.z, MARK[goal.kind], goal.name, 8)
  const j = useJourney.getState()
  j.stops.forEach((s, i) => i > j.next && pin(s.x, s.z, MARK[s.kind], s.name, 6))
  if (extras.picked) pin(extras.picked.x, extras.picked.z, '#ffffff', extras.picked.name, 8)

  // Towns and landmarks, landmarks once you are close enough to tell them apart.
  const zoom = view.scale / ratio
  for (const s of extras.spots) {
    if ((s.rank > 0 && zoom < (s.rank > 1 ? 0.14 : 0.05)) || !near(s.x, s.z) || (extras.show && !extras.show.has(s.kind))) continue
    const [sx, sy] = toScreen(view, s.x, s.z)
    if (sx < -20 || sy < -20 || sx > width + 20 || sy > height + 20) continue
    // On the small map a name must not cover your own arrow.
    if (!big && Math.hypot(s.x - useHud.getState().x, s.z - useHud.getState().z) < 90) continue
    const busy = taken.some(([ax, ay, w]) => Math.abs(ax - sx) < w + 8 * ratio && Math.abs(ay - sy) < 14 * ratio)
    if (busy) continue
    const color = s.locked ? '#66707a' : '#ffffff'
    dot(s.x, s.z, color, s.kind === 'town' ? 4 : 3)
    label(s.name, sx, sy - 8 * ratio, big ? 14 : s.kind === 'town' ? 13 : 12, color)
  }

  for (const [i, p] of (useNet.getState().lobby?.players ?? []).entries()) {
    const r = remotePoses.get(p.id)
    if (!r) continue
    if (!big && Math.hypot(r.pose[0] - useHud.getState().x, r.pose[2] - useHud.getState().z) < 60) dot(r.pose[0], r.pose[2], RIDER_COLORS[i % 10], 5)
    else pin(r.pose[0], r.pose[2], RIDER_COLORS[i % 10], p.name, 6)
  }

  // You.
  const { x, z, heading } = useHud.getState()
  const [sx, sy] = toScreen(view, x, z)
  g.translate(sx, sy)
  g.rotate(heading + view.turn)
  g.scale(ratio, ratio)
  g.beginPath()
  g.arc(0, 0, 15, 0, Math.PI * 2)
  g.fillStyle = '#ffffff26'
  g.fill()
  g.beginPath()
  g.moveTo(0, -11)
  g.lineTo(8, 9)
  g.lineTo(0, 4)
  g.lineTo(-8, 9)
  g.closePath()
  g.fillStyle = '#fff'
  g.strokeStyle = '#0d1115'
  g.lineWidth = 2
  g.fill()
  g.stroke()
  g.setTransform(1, 0, 0, 1, 0, 0)
}

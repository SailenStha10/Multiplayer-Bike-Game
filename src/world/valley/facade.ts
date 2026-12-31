// Draws an ordinary house close up from its plan (dwelling.ts): walls with real openings, slab edges,
// concrete frame on the bare sides, balconies, railings, roof edges, stair room, tanks and yard wall.
import { hash, inside, pick, type Dwelling, type Finish, type Level, type Outline, type Rail, type Site } from './dwelling'
import { shopBays, type Bay, type Row } from './shops'
import { hang, MURALS, WALLADS } from './art'
import { markWall, type Decal } from './decals'
import { paintedShare } from './known'
import { drawFoot } from './footing'
import { tint, type Hole, type Pen, type RGBA, type V, type Wall } from './pen'

interface Around {
  site: Site
  shopfront(wall: Wall, o: Row): void
  /** Ground no monument needs */
  clear(x: number, z: number): boolean
  /** The height of the land */
  land(x: number, z: number): number
}
const CEMENT = '#c8c4ba', DARK = '#26221f'
/** As dark as cloth is behind glass by day. */
const CURTAINS = ['#6e6353', '#566066', '#64494a', '#7a766a', '#4f5847']
const WASHING = ['#d8d4cc', '#8e4a42', '#3f627a', '#c9a24a', '#6a4a70', '#4a7052', '#d08a8a', '#e8e6e0']
/** The plaster picture is grey, so paint is turned up, or a white house looks like mud. */
const glow = (f: Finish) => (f.surface === 'plaster' ? 1.38 : f.surface === 'brick' ? 1.25 : 1.1)

export function drawDwelling(pen: Pen, plan: Dwelling, { site, shopfront, clear, land }: Around) {
  const { seed, kind, levels, nx, nz } = plan
  const r = (k: number) => hash(seed, k, 9)
  const { net, houses } = site
  const ground = levels[0].p
  const [cx, cz] = ground.reduce((s, q) => [s[0] + q[0] / ground.length, s[1] + q[1] / ground.length], [0, 0])
  const near = houses.filter((o) => o.plan !== plan && Math.hypot(o.p[0][0] - cx, o.p[0][1] - cz) < 60)
  const taken = (x: number, z: number) => near.some((o) => inside(x, z, o.p))
  const old = kind === 'old', modern = kind === 'modern'
  const trim = tint(plan.trim, 1.1)
  const level = pen.level ?? 0
  /** Free of roads and of other houses, for a ledge or steps. */
  const room = (x: number, z: number) => clear(x, z) && !net.covered(x, z, -1, 0.05) && !taken(x, z)
  /** The land at a spot before a wall, from the floor. */
  const down = (w: Wall, u: number, out: number) => { const [x, , z] = w.at(u, 0, out); return land(x, z) - level }

  const edges = (p: Outline) => p.map((a, i) => {
    const b = p[(i + 1) % p.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    return { a, b, l, nx: (b[1] - a[1]) / l, nz: -(b[0] - a[0]) / l }
  })
  /** A railing between two spots, facing outward. */
  const railing = (type: Rail, w: Wall, u0: number, u1: number, y: number, out: number, paint = plan.trim) => {
    const l = u1 - u0
    if (l < 0.25) return
    if (type === 'solid') return w.slab('plaster', u0, u1, y, y + 0.92, out, tint(paint, 1.25), out - 0.1)
    const runs = Math.max(1, Math.round(l)), step = l / runs
    const part = type === 'baluster' ? 'baluster' : type === 'steel' || type === 'glass' ? 'steel' : 'rail'
    for (let i = 0; i < runs; i++) {
      const u = u0 + (i + 0.5) * step
      if (type === 'glass') {
        w.put('pane', u, y, out - 0.04, step, 1, 1)
        w.put('box', u, y + 0.95, out - 0.04, step, 0.05, 0.06, '#8d9092')
      } else w.put(part, u, y, out - 0.05, step, type === 'baluster' ? 1 : 0.95, 1, type === 'baluster' ? '#e4dfd2' : type === 'steel' ? '#ffffff' : plan.metal)
    }
    // Posts between lengths of balusters.
    if (type === 'baluster') for (let i = 0; i <= runs; i += 3) w.put('post', u0 + Math.min(l - 0.1, Math.max(0.1, i * step)), y, out - 0.06, 0.22, 1, 0.22, '#eae5d8')
  }

  /** A window or a door let into the wall, with what is round it. */
  const fill = (w: Wall, h: Hole, k: number, door: boolean, back = -0.14) => {
    const u = (h.u0 + h.u1) / 2, y = (h.y0 + h.y1) / 2, wide = h.u1 - h.u0, tall = h.y1 - h.y0, g = hash(seed, k, 71)
    w.put(g < 0.3 ? 'lit' : 'glass', u, y, back, wide, tall, 1)
    if (g > 0.35 && wide > 0.9) for (const s of g < 0.55 ? [-1] : g < 0.7 ? [1] : [-1, 1]) w.put('curtain', u + s * wide * 0.39, y - tall * 0.02, back, wide * 0.2, tall * 0.9, 1, pick(CURTAINS, r(60)))
    w.put('slide', u, y, back, wide, tall, 1, plan.window)
    if (!door) w.put('box', u, h.y0 - 0.03, 0.05, wide + 0.16, 0.07, 0.2, modern ? '#8f8c86' : '#b5b0a4')
  }
  const grilled = !modern && r(61) < 0.55, surround = !modern && kind !== 'building' && r(62) < 0.45, shades = modern ? r(63) < 0.3 : r(63) < 0.75
  const shadeOver = (w: Wall, h: Hole) => w.slab('concrete', h.u0 - 0.18, h.u1 + 0.18, h.y1 + 0.1, h.y1 + 0.17, 0.42, tint(CEMENT))

  // The same layout goes up the whole front: bays of one kind above each other.
  const classic = plan.dress === 'classic', glazed = plan.dress === 'glass'
  const bayKind = (i: number): 'wide' | 'small' | 'stairs' | 'none' => { const g = hash(seed, i, 33); return g < 0.7 ? 'wide' : g < 0.8 ? 'small' : g < 0.9 ? 'stairs' : 'none' }

  /** Dirt washed down a wall: darkest at the top. */
  const streak = (w: Wall, u: number, y: number, wide: number, long: number, k: number) => { const a = Math.max(0.02, u - wide / 2), b = Math.min(w.length - 0.02, u + wide / 2); if (b > a) pen.shade([w.at(a, y - long, 0.014), w.at(b, y - long, 0.014), w.at(b, y, 0.014), w.at(a, y, 0.014)], [0, 0, k, k]) }
  /** A floor of curtain wall: panes of two blues between metal bars, over a dark band. */
  const curtain = (w: Wall, L: number, y0: number, y1: number, f: number) => {
    const n = Math.max(2, Math.round((L - 0.5) / 1.25)), s = (L - 0.5) / n
    w.slab('concrete', 0.22, L - 0.22, y0, y1, 0.06, tint('#23292d', 1))
    for (let i = 0; i < n; i++) {
      const u = 0.25 + (i + 0.5) * s, g = hash(seed + f, i, 58)
      w.put(g > 0.93 ? 'lit' : 'glass', u, (y0 + y1) / 2 + 0.3, 0.075, s, y1 - y0 - 0.75, 1)
      if (g < 0.2) w.put('box', u, y1 - 0.55 - g * 3, 0.085, s * 0.94, 0.5 + g * 5, 0.012, '#c9c4b8')
      w.put('box', u, y0 + 0.32, 0.075, s, 0.55, 0.02, pick(['#4f6b7a', '#4f6b7a', '#5c7886'], g))
    }
    for (let i = 0; i <= n; i++) w.put('box', 0.25 + i * s, (y0 + y1) / 2, 0.11, 0.07, y1 - y0, 0.12, plan.window)
    for (const y of [y0 + 0.62, y0 + 1.5, y1 - 0.06]) w.put('box', L / 2, y, 0.1, L - 0.5, 0.06, 0.08, plan.window)
  }

  // ---- a painting or a painted advertisement on one bare side wall ----
  const same = levels.findIndex((l) => l.p !== ground || l.role !== 'floor'), storeys = same < 0 ? levels.length : same
  const share = paintedShare(cx - site.x, cz - site.z), wantsArt = storeys > 1 && !modern && kind !== 'premium' && r(140) < share, wantsAd = !wantsArt && storeys > 1 && plan.cls >= 2 && kind !== 'premium' && kind !== 'modern' && r(141) < 0.07
  let painted = -1
  if (wantsArt || wantsAd) {
    let best = 4.2
    edges(ground).forEach((q, e) => {
      const front = q.nx * nx + q.nz * nz
      // Open to view: nothing within five metres of it.
      if (front > 0.5 || front < -0.5 || q.l <= best || [0.2, 0.5, 0.8].some((s) => [1, 3, 5].some((d) => taken(q.a[0] + (q.b[0] - q.a[0]) * s + q.nx * d, q.a[1] + (q.b[1] - q.a[1]) * s + q.nz * d)))) return
      best = q.l; painted = e
    })
  }

  // ---------------------------------------------------------------- floors
  levels.forEach((level, f) => {
    const { p, y0, y1, role } = level
    const stair = role === 'stair'
    const below = f ? levels[f - 1].p : null
    if (role !== 'frame') edges(p).forEach((edge, e) => {
      if (edge.l < 0.3) return
      const facing = edge.nx * nx + edge.nz * nz > 0.9
      const w = pen.wall(edge.a, edge.b, edge.nx, edge.nz, (seed * 0.37 + f * 0.13) % 1)
      const L = edge.l
      // A wall hard against the next house is never seen but from above.
      const blind = !stair && [0.25, 0.75].every((s) => taken(edge.a[0] + (edge.b[0] - edge.a[0]) * s + edge.nx * 0.8, edge.a[1] + (edge.b[1] - edge.a[1]) * s + edge.nz * 0.8))
      const street = facing || (net.nearest(w.mx + edge.nx * 1.2, w.mz + edge.nz * 1.2, 1)?.dist ?? 99) < 7
      const look = facing || (street && plan.gap < 6) || (stair && r(64) < 0.6) ? plan.front : plan.side
      const lit = glow(look), low: RGBA = f ? tint(look.paint, 0.95 * lit) : tint(look.paint, 0.6 * lit), high = tint(look.paint, (f ? 1.03 : 0.92) * lit)
      if (!f) for (const q of [w.at(0, 0), w.at(L, 0), w.at(L, plan.height), w.at(0, 0), w.at(L, plan.height), w.at(0, plan.height)]) pen.built.solid.push(q[0], q[1] + pen.lift(q[0], q[2]), q[2])

      let ledge = 0
      const doors: [number, number][] = []
      const holes: Hole[] = [], after: (() => void)[] = []
      const open = (u: number, wide: number, a: number, b: number, k: number, door = false) => {
        const h = { u0: u - wide / 2, u1: u + wide / 2, y0: y0 + a, y1: y0 + b }
        if (h.u0 < 0.16 || h.u1 > L - 0.16 || (holes.length && holes.at(-1)!.u1 > h.u0 - 0.12)) return false
        holes.push(h)
        after.push(() => fill(w, h, k, door))
        if (!door && f && shades) after.push(() => shadeOver(w, h))
        if (!door && surround) after.push(() => w.put('trim', u, (h.y0 + h.y1) / 2, 0, wide, b - a, 1, '#eeeae0'))
        if (!door && grilled && (street || !f)) after.push(() => w.put('grill', u, (h.y0 + h.y1) / 2, -0.12, wide, b - a, 1, plan.metal))
        return true
      }

      const bays = Math.max(1, Math.round(L / (facing ? 2.7 : 3.4))), bay = L / bays
      const balconies = facing && f ? plan.balconies.filter((q) => q.floor === f) : []
      if (stair) {
        if (e === 0) { open(L / 2, 0.85, 0.05, 2.0, 700, true) } else if (e === 2 && L > 1.4) open(L / 2, 0.6, 1.1, 1.8, 701)
      } else if (!blind && L > 1.9 && !(e === painted && f < storeys)) {
        if (!f && kind === 'mixed' && street) {
          const count = Math.max(1, Math.floor(L / (glazed ? 3.4 : 2.7))), deep = shopBays(L, seed, e, count, classic ? 0.3 : 0.16)
          for (const q of deep) { holes.push(q); doors.push([(q.u0 + q.u1) / 2, q.what === 'door' ? 1.1 : q.u1 - q.u0]) }
          after.push(() => shopfront(w, { n: seed, e, bays: count, frame: plan.window, fresh: false, market: r(56) < 0.5, tourist: plan.busy && r(65) < 0.6, first: 1.2 + r(66) * 2, deep, ledge }))
          if (classic) for (let k = 0; k <= count; k++) after.push(() => w.put('pilaster', Math.max(0.2, Math.min(L - 0.2, (k * L) / count)), 0, 0, 1.15, y1 - 0.1, 1.1, plan.trim))
        } else if (!f && facing) {
          // The way in: a garage door if there is one, the house door, and barred windows.
          let from = 0.35
          if (plan.garage && L > 6) {
            const u = from + 1.45
            holes.push({ u0: u - 1.4, u1: u + 1.4, y0: 0.02, y1: 2.35 })
            after.push(() => { w.put('roll', u, 1.18, -0.15, 2.8, 2.33, 1); w.slab('concrete', u - 1.6, u + 1.6, 2.42, 2.52, 0.5, tint(CEMENT)) })
            from = u + 1.6
          }
          const door = from + 0.75
          if (door + 0.6 < L) {
            doors.push([door, 1.3])
            holes.push({ u0: door - 0.5, u1: door + 0.5, y0: 0.18, y1: 2.28 })
            after.push(() => {
              w.face('wood', door - 0.5, door + 0.5, 0.18, 2.28, -0.12, tint('#8a6a52', 0.9), tint('#a88468', 1.1))
              w.put('box', door + 0.36, 1.2, -0.09, 0.05, 0.16, 0.06, '#c8b070')
              for (const [k, d] of [0.62, 0.34].entries()) w.slab('concrete', door - 0.75, door + 0.75, k * 0.09, 0.09 + k * 0.09, d, tint(CEMENT, 0.9))
              w.slab('concrete', door - 0.85, door + 0.85, 2.42, 2.53, 0.85, tint(modern ? plan.trim : CEMENT))
              // Meter, bell, number plate and a lamp by the door.
              w.put('box', door + 0.85, 1.65, 0.07, 0.3, 0.42, 0.14, '#8d938f')
              w.put('box', door + 0.62, 1.35, 0.015, 0.07, 0.11, 0.03, '#ece9e0')
              w.put('box', door - 0.72, 1.75, 0.015, 0.26, 0.17, 0.02, '#1c4f8a')
              w.put('box', door, 2.36, 0.1, 0.12, 0.08, 0.2, '#3a3a3c')
              w.put('lit', door, 2.32, 0.2, 0.12, 0.05, 1)
              if (r(67) < 0.25) w.put('box', 0.3, 2.7, 0.12, 0.09, 0.09, 0.22, '#e6e6e2')
            })
          }
          for (let u = door + 1.9; u + 0.8 < L; u += 2.5) open(u, 1.45, 0.95, 2.25, 20 + u)
        } else if (glazed && facing && f) {
          curtain(w, L, y0, y1, f)
        } else if (classic && (facing || street) && f) {
          // A louvred window in every bay between columns, under a gable or a ledge.
          const count = Math.max(1, Math.round(L / 2.15)), step = L / count, wide = Math.min(1.12, step - 0.75), tall = Math.min(1.85, y1 - y0 - 0.85)
          for (let i = 0; i < count; i++) {
            const u = (i + 0.5) * step, g = hash(seed + f * 7, i, e + 60), a = 0.42, h = { u0: u - wide / 2, u1: u + wide / 2, y0: y0 + a, y1: y0 + a + tall }
            if (h.u0 < 0.25 || h.u1 > L - 0.25) continue
            holes.push(h)
            after.push(() => {
              const my = (h.y0 + h.y1) / 2
              if (g < 0.82) w.put('louvre', u, my, -0.13, wide, tall, 1, g > 0.72 ? '#6a3626' : plan.window)
              else { w.put(g > 0.95 ? 'lit' : 'glass', u, my, -0.15, wide, tall, 1); w.put('slide', u, my, -0.13, wide, tall, 1, plan.window); for (const s of [-1, 1]) w.put('louvre', u + s * wide * 0.77, my, 0.03, wide * 0.5, tall, 1, plan.window) }
              for (const s of [-1, 1]) w.slab('plaster', u + s * (wide / 2 + 0.07) - 0.07, u + s * (wide / 2 + 0.07) + 0.07, h.y0, h.y1, 0.06, trim)
              w.slab('plaster', h.u0 - 0.2, h.u1 + 0.2, h.y0 - 0.1, h.y0, 0.15, trim)
              if (r(57) < 0.75) w.put('pediment', u, h.y1 + 0.1, 0, wide + 0.1, 0.95, 1, plan.trim)
              else w.slab('plaster', h.u0 - 0.18, h.u1 + 0.18, h.y1 + 0.06, h.y1 + 0.17, 0.2, trim)
              if (g > 0.3 && g < 0.5) { w.put('ac', u + step * 0.36, h.y0 - 0.1, 0.02, 0.9, 0.9, 1); streak(w, u + step * 0.36, h.y0 - 0.15, 0.3, 1.5, 0.4) }
            })
          }
          if (L > 3) for (let i = 0; i <= count; i++) after.push(() => w.put('pilaster', Math.max(0.2, Math.min(L - 0.2, i * step)), y0 + 0.02, 0, 0.95, y1 - y0 - 0.12, 1, plan.trim))
        } else if (facing || street) {
          for (let i = 0; i < bays; i++) {
            const u = (i + 0.5) * bay, b = balconies.find((q) => u > q.u0 - 0.2 && u < q.u1 + 0.2), t = bayKind(i), k = f * 17 + i + e * 5
            if (b && (t !== 'small' || bays < 3)) open(u, Math.min(bay - 0.5, 1.9), 0.06, 2.2, k, true)
            else if (t === 'wide' || bays === 1) open(u, Math.min(bay - (modern ? 0.4 : 0.75), modern ? 2.5 : 1.85), modern ? 0.45 : 0.9, modern ? 2.45 : 2.25, k)
            else if (t === 'small') open(u, 0.65, 1.45, 2.1, k)
            else if (t === 'stairs') open(u, 0.75, 0.5, 2.35, k)
          }
        } else for (let i = 0; i < bays; i++) {
          // Fewer and smaller windows down the sides.
          const g = hash(seed, e * 7 + i, 44), u = (i + 0.5) * bay
          if (g < 0.5) open(u, 1.15, 0.95, 2.15, f * 13 + i + e * 31)
          else if (g < 0.68) open(u, 0.55, 1.5, 2.05, f * 13 + i + e * 31)
        }
      }
      w.pierced(look.surface, y0, y1, holes, low, high)
      if (!f) ledge = blind ? drawFoot(pen, w, land, seed + e) : drawFoot(pen, w, land, seed + e, { doors, room, ledge: kind === 'mixed' && street ? 0.7 : facing ? 0.45 : 0.22, colour: modern ? '#a3a29e' : '#aaa498' })
      after.forEach((draw) => draw())
      // Age: damp and moss creeping up from the ground, runs under the top, cracks and lost plaster,
      // and paper on whatever blank wall the street can reach. New glass fronts stay clean.
      if (e === painted && f === 0) {
        const top = levels[storeys - 1].y1 - 0.45, foot = 0.85
        if (wantsArt) {
          const tall = Math.min(top - foot, 7.5), wide = Math.min(L - 0.5, tall * 1.5), n = wide > tall * 1.25 && wide > 6 ? 2 : 1, each = wide / n
          for (let k = 0; k < n; k++) { const u = (L - wide) / 2 + k * each; hang(pen, `m:${pick(MURALS, hash(seed, k * 0.37, 142))}`, [w.at(u, foot, 0.075), w.at(u + each, foot, 0.075), w.at(u + each, foot + tall, 0.075), w.at(u, foot + tall, 0.075)], 0.92) }
        } else {
          const wide = Math.min(L - 0.5, 8), tall = Math.min(wide / 2, levels[0].y1 * 1.2, top - foot), y = Math.min(top - tall, foot + 0.4)
          hang(pen, `w:${pick(WALLADS, r(143))}`, [w.at((L - wide) / 2, y, 0.075), w.at((L + wide) / 2, y, 0.075), w.at((L + wide) / 2, y + tall, 0.075), w.at((L - wide) / 2, y + tall, 0.075)], 0.9)
        }
      }
      if (!stair && !(modern && facing) && !(e === painted && f < storeys)) {
        const clear = (u: number, y: number, wide: number, tall: number) => u > 0.05 && u + wide < L - 0.05 && !holes.some((h) => h.u0 < u + wide + 0.12 && h.u1 > u - 0.12 && h.y0 < y + tall && h.y1 > y)
        const mark = (what: Decal, u: number, y: number, wide: number, tall: number, k = 1) => { if (clear(u, y, wide, tall)) markWall(pen, w, what, u, y, wide, tall, k) }
        const g = (k: number) => hash(seed + k * 13, f, e + 120), worn = classic ? 0.7 : modern ? 0.4 : 1
        if (!f) {
          for (let u = 0.06, k = 0; u + 1 < L; k++) { const wide = Math.min(3.2, L - u - 0.06), what = g(k) < (facing ? 0.3 : 0.5) ? 'moss' : 'damp'; mark(what, u, 0.01, wide, 0.7 + g(k + 5) * 0.9, 0.85 * worn); u += wide * (1 + g(k + 9) * 0.8) }
          if ((street || facing) && kind !== 'premium') {
            const u = 0.25 + g(20) * Math.max(0, L - 2.2)
            if (g(21) < 0.55) mark('posters', u, 0.75, 1.5, 1.5, 0.95)
            else if (g(21) < 0.72) mark('notice', u, 0.9, 1.7, 1.7, 0.9)
          }
        }
        if (g(30) < 0.6 * worn + 0.15) for (let u = 0.1 + g(31) * 1.5, k = 0; u + 1.5 < L; u += 3.4 + g(k + 32) * 3, k++) mark('runs', u, y1 - 1.75, 1.5 + g(k + 33), 1.6, 0.8 * worn)
        const u = 0.2 + g(40) * Math.max(0, L - 2.1)
        if (look.surface === 'plaster' && g(41) < 0.34 * worn) mark('peel', u, y0 + 0.4 + g(42), 0.9 + g(43) * 0.8, 0.8 + g(44) * 0.7)
        else if (g(41) < 0.62 && (look.surface === 'plaster' || look.surface === 'concrete')) mark('crack', u, y0 + 0.6, 1.4, 1.9, 0.8)
        if (f && blind === false && g(45) < 0.1) mark('soot', L * g(46), y0 + 0.3, 1.2, 2.2, 0.8)
      }
      // What a house gathers over the years: power lines clipped along the floor slab with their joint
      // box, spouts through the slab, vents, flower boxes, and a painted band along the foot.
      if (!stair && !blind && (facing || street) && !(e === painted && f < storeys)) {
        const g = (k: number) => hash(seed + k * 17, f, e + 150)
        if (f === 1 && !glazed && L > 3 && plan.cls >= 1 && g(1) < 0.6) {
          for (const d of [0, 0.05, 0.11]) w.put('box', L / 2, y0 + 0.17 + d, 0.03 + d * 0.3, L - 0.1, 0.022, 0.022, '#17181a')
          w.put('box', L * (0.2 + g(2) * 0.6), y0 + 0.24, 0.1, 0.34, 0.26, 0.16, '#6f7678')
        }
        if (f && !classic && !glazed) for (let u = 0.9 + g(3); u < L - 0.4; u += 3.1) { w.put('box', u, y0 - 0.02, 0.26, 0.05, 0.05, 0.3, '#c9ccc8'); if (g(4) < 0.5) streak(w, u, y0 - 0.1, 0.12, 0.8, 0.3) }
        if (f && !glazed) for (const [i, h] of holes.entries()) {
          const q = hash(seed + i, f, e + 151), tall = h.y1 - h.y0, wide = h.u1 - h.u0
          if (q < 0.13 && tall < 1.7) { w.put('box', (h.u0 + h.u1) / 2, h.y0 - 0.02, 0.2, wide * 0.9, 0.18, 0.2, pick(['#8a4a36', '#4c5a4a', '#d8d2c4'], q * 7)); for (let u = h.u0 + 0.2; u < h.u1 - 0.1; u += 0.3) w.put('bush', u, h.y0 - 0.22, 0.22, 0.95, 0.95, 0.95, q < 0.05 ? '#d86a86' : '#7fae5a') }
          else if (q > 0.9 && h.u1 + 0.6 < L && !holes.some((o) => o.u0 < h.u1 + 0.5 && o.u1 > h.u1 + 0.05)) { w.put('box', h.u1 + 0.34, h.y1 - 0.16, 0.03, 0.32, 0.32, 0.06, '#2a2c2e'); for (const k of [-0.09, 0, 0.09]) w.put('box', h.u1 + 0.34, h.y1 - 0.16 + k, 0.07, 0.3, 0.03, 0.03, '#a9adae') }
        }
        // Older houses keep a darker, washable band of paint at the foot of the wall.
        if (!f && kind !== 'mixed' && look.surface === 'plaster' && g(5) < 0.5) {
          let from = 0.02
          const band = tint(pick(['#8d4a36', '#5f6f7a', '#7a5a42', '#6d8a7a', '#a06a3a'], g(6)), 0.9)
          for (const h of [...holes.filter((h) => h.y0 < 0.75), { u0: L - 0.02, u1: L }]) { if (h.u0 - from > 0.1) w.face('plaster', from, h.u0, 0.02, 0.72, 0.012, band); from = h.u1 }
        }
        // Marigolds over the door and a painted pot of plenty beside it, where people paint their houses.
        if (!f && facing && kind !== 'mixed' && doors.length && r(144) < 0.18 + share) {
          const u = doors.at(-1)![0]
          if (u > 1.2 && u < L - 0.4) hang(pen, 's:garland', [w.at(u - 0.62, 1.5, 0.05), w.at(u + 0.62, 1.5, 0.05), w.at(u + 0.62, 2.45, 0.05), w.at(u - 0.62, 2.45, 0.05)])
          if (share && u > 1.5) hang(pen, 's:kalash', [w.at(u - 1.28, 0.7, 0.03), w.at(u - 0.8, 0.7, 0.03), w.at(u - 0.8, 1.25, 0.03), w.at(u - 1.28, 1.25, 0.03)])
        }
      }
      // Rain runs down from sills and ledges, and lifts old paint off the brick.
      if (f && !stair && !blind && (facing || street)) {
        for (const [i, h] of holes.entries()) { const g = hash(seed + i, f, e + 70); if (g < 0.5) streak(w, h.u0 + g * 0.3, h.y0 - 0.1, 0.16 + g * 0.3, 0.7 + g * 1.6, 0.34); if (g > 0.3 && g < 0.75) streak(w, h.u1 - g * 0.2, h.y0 - 0.1, 0.2, 0.5 + g, 0.3) }
        const g = hash(seed, f + 3, e + 71)
        if (look.surface === 'plaster' && !modern && g < (classic ? 0.5 : 0.28)) {
          const u = 0.3 + hash(seed, e, f + 72) * Math.max(0, L - 1.7), wide = 0.45 + g * 1.7, y = y0 + 0.2 + g * 1.4
          if (u + wide < L && !holes.some((h) => h.u0 < u + wide + 0.1 && h.u1 > u - 0.1 && h.y0 < y + 0.8 && h.y1 > y - 0.4)) for (let k = 0; k < 4; k++) w.face('brick', u + k * wide * 0.1, u + wide * (0.62 + hash(k, seed) * 0.38), y - 0.3 + k * 0.2, y - 0.1 + k * 0.2, 0.012, tint('#e8c8b4', 1.05))
        }
      }
      if (!f) {
        if (facing && kind !== 'mixed') w.slab(modern || kind === 'premium' ? 'oldbrick' : 'concrete', 0, Math.max(0.1, holes[0] ? holes[0].u0 - 0.05 : L), 0, 0.5, 0.05, tint(modern ? '#c9c6bf' : '#a9a498'))
      }
      // Behind and beside: a small service balcony up the wall, and a strip standing out where the stairs run.
      if (f && !stair && !blind && !facing && !street && !(e === painted && f < storeys) && L > 4.5 && kind !== 'building' && role === 'floor') {
        const g = hash(seed, e, 95), u = L * (0.3 + g * 0.4)
        if (g < 0.45 && ![0, 0.9].some((d) => taken(...([w.at(u, 0, 1.3 + d)[0], w.at(u, 0, 1.3 + d)[2]] as [number, number])))) {
          w.slab('concrete', u - 1.1, u + 1.1, y0 - 0.1, y0 + 0.05, 0.85, tint(CEMENT))
          railing(plan.rail === 'glass' ? 'steel' : plan.rail, w, u - 1.1, u + 1.1, y0 + 0.05, 0.85)
          for (const k of [-0.6, 0.1, 0.7]) if (hash(seed + f, k, 96) < 0.45) w.put('flag', u + k, y0 + 1.1, 0.88, 2.2, 2.6, 1, pick(WASHING, hash(f, k, seed)))
        } else if (g > 0.75) w.slab(look.surface, u - 1.2, u + 1.2, y0, y1, 0.32, tint(look.paint, 0.98 * lit))
      }
      if (stair) return w.slab('concrete', -0.22, L + 0.22, y1, y1 + 0.14, 0.22, tint(CEMENT, 0.95))
      // A moulded course between storeys, and small blocks under the cornice at the top.
      if (classic && facing) {
        const last = !levels.slice(f + 1).some((l) => l.role === 'floor')
        w.slab('plaster', -0.03, L + 0.03, y1 - 0.12, y1 + 0.02, 0.26, trim)
        w.slab('plaster', -0.06, L + 0.06, y1 + 0.02, y1 + 0.12, last ? 0.5 : 0.34, trim)
        if (last) for (let u = 0.2; u < L; u += 0.5) w.put('box', u, y1 - 0.02, 0.36, 0.15, 0.11, 0.2, plan.trim)
        streak(w, L * 0.5, y1 - 0.12, L, 0.6, 0.3)
      }
      // The edge of the floor slab, standing out all round.
      if (!blind || facing) w.slab(look.surface === 'plaster' && !old ? 'plaster' : 'concrete', 0, L, y1 - 0.13, y1 + 0.05, facing ? 0.13 : 0.06, facing && look.surface === 'plaster' ? trim : tint(CEMENT, 0.95))
      // Unplastered brick shows the concrete posts and beams that hold the house up.
      if ((look.surface === 'brick' || look.surface === 'oldbrick') && !modern && (!blind || f) && !(e === painted && f < storeys)) {
        const n = Math.max(1, Math.round(L / 3.8))
        for (let k = 0; k <= n; k++) { const u = Math.max(0, Math.min(L - 0.3, (L * k) / n - 0.15)); if (!holes.some((h) => h.u0 < u + 0.3 && h.u1 > u)) w.slab('concrete', u, u + 0.3, y0, y1 - 0.13, 0.035, tint(CEMENT, 0.86)) }
        w.slab('concrete', 0, L, y1 - 0.38, y1 - 0.13, 0.035, tint(CEMENT, 0.82))
      } else if (old && !blind && L > 3) {
        // Plaster fallen away from the brick.
        const g = hash(seed, e, f + 80)
        if (g < 0.5) { const u = 0.3 + g * (L - 2), wide = 0.7 + g * 1.4; if (!holes.some((h) => h.u0 < u + wide && h.u1 > u)) w.face('brick', u, u + wide, y0 + 0.1 + g, y0 + 0.9 + g * 1.7, 0.012, tint('#ffffff', 0.95)) }
      }
      if (street && !blind && e !== painted && f && !classic && !glazed && hash(seed, e, f + 90) < (plan.cls >= 2 ? 0.34 : 0.16)) { w.put('ac', L - 0.75, y0 + 0.55, 0.02, 1, 1, 1); w.put('pipe', L - 0.3, y0 + 0.1, 0, 0.5, 0.6, 0.5) }
      if (!f && !blind && e !== painted && hash(seed, e, 91) < 0.6) {
        // Only as high as the wall goes on above it.
        const [px, , pz] = w.at(0.25, 0, -0.25), up = levels.findIndex((l, i) => i > 0 && (l.role !== 'floor' || !inside(px, pz, l.p)))
        w.put('pipe', 0.2, 0, 0.02, 1.1, up < 0 ? plan.height : levels[up].y0, 1.1, pick(['#77736b', '#c9c4b6', '#5a4a40'], r(68)))
      }

      // ---- balconies ----
      for (const b of balconies) {
        const deep = b.depth || 0.12, u0 = Math.max(0.02, b.u0), u1 = Math.min(L - 0.02, b.u1)
        if (b.depth && u1 - u0 > 1) {
          w.slab('concrete', u0, u1, y0 - 0.1, y0 + 0.05, deep, tint(CEMENT))
          w.slab('plaster', u0 - 0.02, u1 + 0.02, y0 - 0.16, y0 + 0.07, deep + 0.03, trim, deep)
          pen.shade([w.at(u0, y0 - 1, 0.016), w.at(u1, y0 - 1, 0.016), w.at(u1, y0 - 0.1, 0.016), w.at(u0, y0 - 0.1, 0.016)], [0, 0, 0.45, 0.45])
          railing(plan.rail, w, u0, u1, y0 + 0.05, deep)
          for (const [u, s] of [[u0, -1], [u1, 1]] as const) {
            const c = w.at(u, 0, 0), d = w.at(u, 0, deep)
            railing(plan.rail, pen.wall([c[0], c[2]], [d[0], d[2]], nz * s, -nx * s), 0, deep - 0.06, y0 + 0.05, 0.05)
          }
          // Posts at the corners carry one balcony on the next, on some family houses.
          if ((kind === 'family' || kind === 'premium') && r(69) < 0.5) for (const u of [u0 + 0.14, u1 - 0.14]) { w.put('post', u, y0, deep - 0.14, 0.22, y1 - y0 - 0.1, 0.22, '#efeadf') }
        }
        // Pots on the rail, and washing.
        for (let u = u0 + 0.5; u < u1 - 0.4; u += 0.9) {
          const g = hash(seed + f, u, 92)
          if (g < 0.2) { w.put('pot', u, y0 + 0.05, deep - 0.3); w.put('bush', u, y0 + 0.05, deep - 0.3) }
          else if (g < 0.32 && !modern) w.put('flag', u, y0 + 1.02, deep + 0.03, 2.4, 2.4, 1, pick(WASHING, g * 40))
        }
      }
    })
    // A balcony let into the corner is closed by a rail on the line of the front.
    if (f && below) for (const b of plan.balconies) if (b.floor === f && !b.depth && levels[f].p.length > 4) {
      const q = levels[f].p, reach = Math.max(...q.map(([x, z]) => x * nx + z * nz))
      const [a, c] = [b.u0, b.u1]
      const fl = ground.map((g) => [g, g[0] * nz - g[1] * nx] as const).sort((s, t) => s[1] - t[1])[0][0]
      const out = reach - (fl[0] * nx + fl[1] * nz)
      const P = [fl[0] + nz * a + nx * out, fl[1] - nx * a + nz * out], Q = [fl[0] + nz * c + nx * out, fl[1] - nx * c + nz * out]
      const w = pen.wall(P, Q, nx, nz)
      const inner = pen.wall([P[0] - nx * 1.5, P[1] - nz * 1.5], [Q[0] - nx * 1.5, Q[1] - nz * 1.5], nx, nz)
      inner.slab('concrete', 0, inner.length, y0 - 0.12, y0 + 0.05, 1.5, tint(CEMENT))
      w.slab('plaster', 0, w.length, y0 - 0.16, y0 + 0.07, 0.05, trim)
      railing(plan.rail, w, 0.05, w.length - 0.05, y0 + 0.05, 0.02)
    }

    // ---------------------------------------------------------------- slabs seen from below and above
    if (f && below && below !== p && !stair) pen.lid('concrete', p, y0 - 0.13, tint('#a7a296', 0.5), true)
    if (role === 'frame') { pen.lid('concrete', p, y1, tint('#b5afa2', 0.9)); pen.lid('concrete', p, y1 - 0.16, tint('#a7a296', 0.5), true) }
    const next = levels[f + 1]
    if (!next || next.p !== p) pen.lid('concrete', p, y1 + (role === 'stair' ? 0.14 : 0.04), tint('#b9b2a4', 0.85))
    if (role !== 'stair' && (!next || next.p !== p)) edge(level, f)
  })

  // ---------------------------------------------------------------- roof edges
  /** A parapet along every stretch of a floor's edge with open roof behind it. */
  function edge(level: Level, f: number) {
    const above = levels.slice(f + 1).filter((l) => l.role !== 'stair')[0]
    if (!above && plan.sheets.some((s) => s.surface === 'tiles' || (levels.length === 1 && s.surface === 'tin'))) return
    const y = level.y1 + 0.04
    if (kind === 'building' && !above) return
    const type = r(72) < (kind === 'family' || kind === 'premium' || kind === 'mixed' ? 0.4 : 0.1) ? 'baluster' : r(72) < 0.62 ? 'solid' : plan.rail
    for (const q of edges(level.p)) {
      if (q.l < 0.4) continue
      const w = pen.wall(q.a, q.b, q.nx, q.nz), front = q.nx * nx + q.nz * nz > 0.7
      const n = Math.max(1, Math.round(q.l / 1.2))
      const bare = (i: number) => { const [x, , z] = w.at(((i + 0.5) * q.l) / n, 0, -0.45); return !above || !inside(x, z, above.p) }
      for (let i = 0; i < n; i++) {
        if (!bare(i)) continue
        let j = i
        while (j + 1 < n && bare(j + 1)) j++
        const u0 = (i * q.l) / n, u1 = ((j + 1) * q.l) / n
        // Eaves over the front, then the wall round the terrace.
        if (front) w.slab('concrete', u0, u1, y - 0.12, y + 0.02, 0.45, tint(CEMENT))
        if (type === 'solid' || !front) {
          const look = front ? plan.front : plan.side, lit = glow(look)
          w.slab(look.surface, u0, u1, y, y + 0.85, 0, tint(look.paint, 0.98 * lit), -0.12)
          const back = pen.wall(q.a, q.b, -q.nx, -q.nz)
          back.face(look.surface, q.l - u1, q.l - u0, y, y + 0.85, 0.12, tint(look.paint, 0.85 * lit))
          w.slab('concrete', u0, u1, y + 0.85, y + 0.93, 0.05, tint(CEMENT), -0.17)
        } else railing(type, w, u0, u1, y, 0)
        i = j
      }
    }
  }

  // ---------------------------------------------------------------- modern fronts
  const facade = edges(ground).find((q) => q.nx * nx + q.nz * nz > 0.95 && q.l > 5)
  const upper = levels.find((l, f) => f > 0 && l.role === 'floor')
  if ((modern || kind === 'premium') && facade && upper) {
    const span = upper.p.reduce((m, q) => Math.max(m, q[0] * nx + q[1] * nz), -Infinity)
    const w = pen.wall([facade.a[0], facade.a[1]], [facade.b[0], facade.b[1]], nx, nz), out = Math.max(0, span - (facade.a[0] * nx + facade.a[1] * nz))
    const style = r(73), storeys = levels.filter((l) => l.role === 'floor' && l.p.some((q) => q[0] * nx + q[1] * nz > span - 0.3))
    const y0 = upper.y0, y1 = Math.max(...storeys.map((l) => l.y1)), L = w.length
    if (style < 0.45) {
      // A deep white frame round the upper floors.
      const c = tint('#f4f2ec', 1.35), d = out + 0.6
      w.slab('plaster', -0.05, L + 0.05, y0 - 0.2, y0 + 0.02, d, c, out - 0.05)
      w.slab('plaster', -0.05, L + 0.05, y1 - 0.06, y1 + 0.18, d, c, out - 0.05)
      w.slab('plaster', -0.05, 0.17, y0, y1, d, c, out - 0.05)
      w.slab('plaster', L - 0.17, L + 0.05, y0, y1, d, c, out - 0.05)
    } else {
      // A fin of wood, stone or brick from the ground past the roof.
      const [surface, paint, k] = pick([['wood', '#c49a72', 1.4], ['oldbrick', '#cfcac0', 1.3], ['brick', '#ffffff', 1.2], ['plaster', '#55585c', 1.2]] as const, r(74))
      const u = r(75) < 0.5 ? 0.02 : L - 1.0
      w.slab(surface, u, u + 0.98, down(w, u, 0) - 0.3, y1 + 0.95, out + 0.2, tint(paint, k))
    }
  }
  // ---------------------------------------------------------------- tin and tiles
  for (const s of plan.sheets) {
    const c = tint(s.paint, s.surface === 'tiles' ? 0.9 : 1.15), [a, b, d, e] = s.q
    const wide = Math.hypot(b[0] - a[0], b[2] - a[2]) / 1.4, deep = Math.hypot(d[0] - b[0], d[1] - b[1], d[2] - b[2]) / 1.4
    pen.quad(s.surface, [a, b, d, e] as [V, V, V, V], [[0, 0], [wide, 0], [d === e ? wide / 2 : wide, deep], [d === e ? wide / 2 : 0, deep]], [c, c, c, c])
    if (s.surface === 'tin' && levels.length > 1) for (const [x, y, z] of [a, b, d, e]) pen.place('pipe', x, plan.height, z, 0, 0.9, y - plan.height, 0.9)
  }
  if (plan.sheets.some((s) => s.surface === 'tiles')) {
    const top = levels.filter((l) => l.role !== 'stair').at(-1)!
    pen.lid('dark', plan.sheets.map((s) => [s.q[0][0], s.q[0][2]] as [number, number]), plan.height + 0.02, [0.09, 0.07, 0.055, 1], true)
    for (const q of edges(top.p)) if (q.l > 2) { const w = pen.wall(q.a, q.b, q.nx, q.nz); w.slab('wood', 0, q.l, plan.height - 0.12, plan.height, 0.1, tint('#7a5640')) }
  }

  // ---------------------------------------------------------------- on the roof
  for (const t of plan.tanks) pen.place('tank', t.x, t.y, t.z, r(76) * 6, 1, 1, 1, t.colour)
  if (kind !== 'building' && !(plan.sheets.some((s) => s.surface === 'tiles')) && levels.length > 1) {
    const top = levels.filter((l) => l.role === 'floor').at(-1)!, head = levels.find((l) => l.role === 'stair')
    const roofs: [Outline, number, Outline | null][] = [[top.p, top.y1, null]]
    const lower = levels.filter((l, i) => l.role === 'floor' && levels[i + 1]?.role === 'floor' && levels[i + 1].p !== l.p && i > 0).at(-1)
    if (lower) roofs.push([lower.p, lower.y1, top.p])
    const used: [number, number, number][] = plan.tanks.map((t) => [t.x, t.z, 0.8])
    /** An open spot on the roof with room round it. */
    const spot = (roof: number, need: number, k: number): [number, number, number] | null => {
      const [p, y, above] = roofs[roof] ?? roofs[0]
      const xs = p.map((q) => q[0]), zs = p.map((q) => q[1])
      for (let i = 0; i < 9; i++) {
        const x = Math.min(...xs) + hash(seed + i, k, 51) * (Math.max(...xs) - Math.min(...xs)), z = Math.min(...zs) + hash(seed + i, k, 52) * (Math.max(...zs) - Math.min(...zs))
        const fits = [0, 1, 2, 3, 4, 5].every((s) => { const qx = x + Math.cos(s * 1.05) * need, qz = z + Math.sin(s * 1.05) * need; return inside(qx, qz, p) && !(head && !above && inside(qx, qz, head.p)) && !(above && inside(qx, qz, above)) })
        if (fits && used.every(([ux, uz, ur]) => Math.hypot(ux - x, uz - z) > ur + need)) { used.push([x, z, need]); return [x, y + 0.04, z] }
      }
      return null
    }
    const put = (at: [number, number, number] | null, draw: (x: number, y: number, z: number) => void) => { if (at) draw(...at) }
    // Panels look south.
    if (r(77) < 0.42) put(spot(0, 1.1, 1), (x, y, z) => { pen.place('solar', x, y, z, 0); pen.place('coil', x, y + 1.12, z - 0.62, Math.PI / 2, 0.75, 0.75, 38, '#ffffff') })
    if (r(78) < (modern || kind === 'premium' ? 0.45 : 0.14)) put(spot(0, 1.35, 2), (x, y, z) => pen.place('pv', x, y, z, 0))
    if (r(79) < 0.3) put(spot(0, 0.5, 3), (x, y, z) => pen.place('dish', x, y, z, Math.PI * 0.85))
    if (r(80) < 0.25) put(spot(0, 0.3, 4), (x, y, z) => { pen.place('pipe', x, y, z, 0, 0.5, 3.2, 0.5); for (const [k, l] of [0.9, 0.7, 0.5].entries()) pen.place('box', x, y + 3.1 - k * 0.28, z, 0.7, l, 0.03, 0.03, '#a9acad') })
    if (r(81) < 0.55 && !modern) put(spot(lower ? 1 : 0, 1.25, 5), (x, y, z) => {
      const t = r(82) * 3, c = Math.cos(t), s = Math.sin(t)
      for (const k of [-1.2, 1.2]) pen.place('pipe', x + c * k, y, z - s * k, 0, 0.6, 1.75, 0.6)
      pen.place('box', x, y + 1.72, z, t, 2.4, 0.015, 0.015, '#d8d8d0')
      for (let k = -1; k < 1.1; k += 0.42) if (hash(seed, k, 83) < 0.8) pen.place('flag', x + c * k, y + 1.72, z - s * k, t, 1.45, 2 + hash(k, seed) * 1.4, 1, pick(WASHING, hash(seed, k, 84)))
    })
    for (let i = 0; i < Math.floor(r(85) * 6); i++) put(spot(i % roofs.length, 0.25, 10 + i), (x, y, z) => { pen.place('pot', x, y, z, 0, 1.2, 1.2, 1.2); pen.place('bush', x, y, z, i, 1.4, 1.5, 1.4) })
    // A bench and a table under the sky.
    if (r(86) < 0.14) put(spot(roofs.length - 1, 0.8, 20), (x, y, z) => { pen.place('box', x, y + 0.42, z, 0.3, 0.9, 0.05, 0.6, '#8a6a4a'); pen.place('box', x, y + 0.2, z, 0.3, 0.1, 0.4, 0.1, DARK); for (const s of [-0.62, 0.62]) pen.place('box', x + s, y + 0.24, z, 0.3, 0.36, 0.48, 0.36, '#c9c4b8') })
    // Rods left standing for a floor that may come one day.
    if ((kind === 'old' || kind === 'family') && r(87) < 0.3) for (const q of top.p) for (const [dx, dz] of [[0.05, 0.05], [-0.05, 0.05], [0, -0.05]]) pen.place('pipe', q[0] + (cx - q[0]) * 0.04 + dx, top.y1 + 0.8, q[1] + (cz - q[1]) * 0.04 + dz, 0, 0.18, 1 + r(88) * 0.4, 0.18)
  }

  // ---------------------------------------------------------------- posts, and building work
  for (const c of plan.columns) {
    const foot = c.y0 ? c.y0 : land(c.x, c.z) - level - 0.2
    pen.place('post', c.x, foot, c.z, Math.atan2(nx, nz), 0.34, c.y1 - foot, 0.34, '#bdb8ad')
    if (!c.y0) pen.built.poles.push([c.x, c.z])
    else if (c.y1 > plan.height) for (const [dx, dz] of [[0.1, 0.1], [-0.1, 0.1], [0.1, -0.1], [-0.1, -0.1]]) pen.place('pipe', c.x + dx, c.y1, c.z + dz, 0, 0.2, 0.9, 0.2)
  }
  const w = facade && pen.wall(facade.a, facade.b, nx, nz)
  const open = (u: number, out: number) => { if (!w) return false; const [x, , z] = w.at(u, 0, out); return clear(x, z) && !taken(x, z) && (net.nearest(x, z, 1)?.dist ?? 99) > (net.nearest(x, z, 1)?.half ?? 0) + 0.5 }
  if (kind === 'building' && w) {
    const L = w.length, jut = Math.max(...(upper ?? levels[0]).p.map((q) => q[0] * nx + q[1] * nz)) - (facade.a[0] * nx + facade.a[1] * nz), out = jut + 0.75
    // Bamboo tied across the front, where there is room to stand it.
    if (open(0.3, out) && open(L - 0.3, out)) {
      for (let u = 0.3; u <= L; u += Math.max(1.6, (L - 0.6) / 4)) { const g = down(w, u, out) - 0.2, top = plan.height + 0.4; w.put('box', u, (g + top) / 2, out, 0.08, top - g, 0.08, '#a88a52') }
      for (let y = 1.8; y < plan.height; y += 1.9) { w.put('box', L / 2, y, out - 0.06, L, 0.07, 0.07, '#b09258'); w.put('box', L / 2, y + 0.05, out - 0.35, L * 0.8, 0.04, 0.3, '#8f7448') }
    }
    if (plan.gap > 3.2 && open(1.4, 1.9)) {
      w.put('heap', 1.4, down(w, 1.4, 1.6), 1.6, 1.1, 1.2, 0.95, '#d6c49a')
      if (open(L - 1.4, 1.9)) for (let k = 0; k < 3; k++) w.put('box', L - 1.4, down(w, L - 1.4, 1.35) + 0.17 + k * 0.34, 1.35, 1.7 - k * 0.12, 0.32, 0.75, k % 2 ? '#8e4b38' : '#9a5541')
      if (open(L / 2, 1.9)) for (let k = 0; k < 3; k++) w.put('sack', L / 2 + k * 0.42 - 0.4, down(w, L / 2, 1.2), 1.2, 1, 1, 1, '#b5b2a8')
    }
  } else if (w && plan.gap > 2.6 && kind !== 'mixed' && r(89) < (kind === 'old' ? 0.45 : 0.8)) {
    // ---------------------------------------------------------------- yard wall and gate
    const deep = Math.min(plan.gap - 1.1 - (plan.cls >= 2 ? 1.2 : 0), 2.2 + r(90) * 2), L = w.length
    if (deep > 1.3 && [0, 0.25, 0.5, 0.75, 1].every((s) => open(L * s, deep + 0.2) && open(L * s, deep * 0.5))) {
      const high = 1.25 + r(91) * 0.5, [x0, , z0] = w.at(0, 0, deep), [x1, , z1] = w.at(L, 0, deep)
      const yard = pen.wall([x0, z0], [x1, z1], nx, nz)
      const look: Finish = modern || kind === 'premium' ? plan.front : r(92) < 0.5 ? { surface: 'brick', paint: '#e6d2c6' } : plan.front, c = tint(look.paint, 0.9 * glow(look))
      const g0 = plan.garage ? 0.35 : Math.min(L - 1.7, 0.4), g1 = g0 + (plan.garage ? 2.9 : 1.3)
      const length = (q: Wall, from: number, to: number) => { const n = Math.max(1, Math.round((to - from) / 2.6)); for (let k = 0; k < n; k++) piece(q, from + ((to - from) * k) / n, from + ((to - from) * (k + 1)) / n) }
      /** A few metres of yard wall, following the land in steps. */
      const piece = (q: Wall, u0: number, u1: number) => {
        if (u1 - u0 < 0.15) return
        const g = [down(q, u0, 0), down(q, u1, 0)], low = Math.min(...g) - 0.3, tall = Math.max(...g) + high
        q.slab(look.surface, u0, u1, low, tall, 0.07, c, -0.07)
        const rear = pen.wall([q.at(u0, 0)[0], q.at(u0, 0)[2]], [q.at(u1, 0)[0], q.at(u1, 0)[2]], -q.nx, -q.nz)
        rear.face(look.surface, 0, rear.length, low, tall, 0.07, c)
        q.slab('concrete', u0, u1, tall, tall + 0.08, 0.12, tint(CEMENT), -0.12)
        for (const v of [q.at(u0, low), q.at(u1, low), q.at(u1, tall), q.at(u0, low), q.at(u1, tall), q.at(u0, tall)]) pen.built.solid.push(v[0], v[1] + pen.lift(v[0], v[2]), v[2])
      }
      length(yard, 0, g0)
      length(yard, g1, L)
      for (const u of [g0, g1]) { const g = down(yard, u, 0), tall = g + high; yard.slab(look.surface, u - 0.17, u + 0.17, g - 0.3, tall + 0.45, 0.17, c, -0.17); yard.slab('concrete', u - 0.22, u + 0.22, tall + 0.45, tall + 0.55, 0.22, tint(CEMENT), -0.22) }
      // The gate: sheet steel, standing ajar so there is a way in.
      const wide = (g1 - g0 - 0.36) / 2
      for (const [u, s] of [[g0 + 0.18, 1], [g1 - 0.18, -1]] as const) {
        const [x, , z] = yard.at(u, 0), turn = yard.turn - s * 1.15
        pen.place('box', x + Math.cos(turn) * s * wide * 0.5, down(yard, u, 0) + high * 0.55, z - Math.sin(turn) * s * wide * 0.5, turn, wide, high * 0.98, 0.05, plan.metal === '#dcdcd8' ? '#8a8d8f' : plan.metal)
      }
      for (const [u, s] of [[0, -1], [L, 1]] as const) { const p = w.at(u, 0, 0.1), q = w.at(u, 0, deep), side = pen.wall([p[0], p[2]], [q[0], q[2]], nz * s, -nx * s); length(side, 0, side.length) }
      for (let u = g1 + 0.7; u < L - 0.4; u += 0.9) if (hash(seed, u, 93) < 0.55) { const s = 1.6 + hash(u, seed) * 1.6; w.put('bush', u, down(w, u, deep - 0.7) - 0.25 * s, deep - 0.7, s, s, s) }
    }
  }
}

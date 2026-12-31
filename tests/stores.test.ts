// Bhat-Bhateni's stores, the malls and the parliament at New Baneshwor: on their real spots, clear of
// every road, and with customers who come, park, shop and leave without driving through anything.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildNepal, type Nepal } from '../src/shared/nepal'
import { outside } from '../src/shared/pads'
import { SIZE } from '../src/world/vehicles'
import { GROUNDS, ICC, parliament } from '../src/world/valley/icc'
import { builtOn, type Made } from '../src/world/valley/places'
import { allShops, along, onFoot, phaseOf, since, strolling, type Shop, type Visit } from '../src/world/valley/shopping'
import { drawStore, fromFront, gateOf, SITES } from '../src/world/valley/stores'

let world: Nepal
const made: Made[] = []
beforeAll(() => {
  world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8')))
  const v = world.valley!, road = (x: number, z: number, m: number) => world.net.covered(x, z, -1, m)
  for (const s of SITES) made.push(drawStore(s, v.ground, v, road))
  made.push(parliament(v.ground, v, road))
}, 60_000)

/** Where a visitor's vehicle is at a time: middle, nose, and whether it is on the move; null when away. */
function vehicle(v: Visit, minutes: number) {
  const now = since(v, v.into.gate, minutes)
  if (!now) return null
  const phase = phaseOf(v, now.tau)
  if (phase === 'gone') return null
  const s = { ...(phase === 'in' ? along(v.into, now.tau) : phase === 'out' ? along(v.out, now.tau - v.leaves) : along(v.into, v.into.time)) }
  return { ...s, phase, kind: v.kind }
}
type Box = { x: number; z: number; dx: number; dz: number; kind: 'car' | 'motorbike' }
/** How deep two vehicles are in one another, seen from above; negative when apart. */
function overlap(a: Box, b: Box) {
  let least = Infinity
  for (const [nx, nz] of [[a.dx, a.dz], [-a.dz, a.dx], [b.dx, b.dz], [-b.dz, b.dx]]) {
    const reach = (o: Box) => Math.abs(o.dx * nx + o.dz * nz) * SIZE[o.kind][2] + Math.abs(-o.dz * nx + o.dx * nz) * SIZE[o.kind][0]
    least = Math.min(least, reach(a) + reach(b) - Math.abs((a.x - b.x) * nx + (a.z - b.z) * nz))
  }
  return least
}

describe('stores, malls and the parliament', () => {
  it('has all thirteen stores and five malls, each with its name', () => {
    expect(SITES.filter((s) => s.id.startsWith('bb-')).length).toBe(13)
    expect(SITES.length).toBe(18)
  })

  it('leaves every carriageway open', () => {
    const v = world.valley!
    for (const s of SITES) {
      for (let i = 0; i < s.ring.length; i++) { const a = s.ring[i], b = s.ring[(i + 1) % s.ring.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (let k = 0; k < n; k++) expect(world.net.covered(v.x + a[0] + ((b[0] - a[0]) * k) / n, v.z + a[1] + ((b[1] - a[1]) * k) / n, -1, -0.25), `${s.id} wall`).toBe(false) }
      for (const [u, w] of s.bays) { const [x, z] = fromFront(s, u, w); expect(world.net.covered(v.x + x, v.z + z, -1, 0), `${s.id} bay`).toBe(false) }
    }
    made.forEach((m, i) => { for (const [x, z] of m.frame.pen.built.poles) expect(world.net.covered(x, z, -1, -0.3), `${SITES[i]?.id ?? 'parliament'} post ${x - v.x} ${z - v.z}`).toBe(false) })
    // The parliament's walls: across no road the map has.
    for (let u = -ICC.half; u <= ICC.half; u += 2) for (const w of [0, -ICC.deep]) { const c = Math.cos(ICC.angle), q = Math.sin(ICC.angle); expect(world.net.covered(v.x + ICC.at[0] + u * c - w * q, v.z + ICC.at[1] + u * q + w * c, -1, 0), `hall ${u} ${w}`).toBe(false) }
  })

  it('draws finite shapes of a sensible size', () => {
    made.forEach((m, i) => {
      const { tile, solid } = m.frame.pen.built
      let corners = 0
      for (const s of Object.values(tile.surfaces)) { corners += s!.pos.length / 3; expect(s!.pos.every(Number.isFinite) && s!.uv.every(Number.isFinite)).toBe(true) }
      expect(solid.every(Number.isFinite)).toBe(true)
      expect(corners / 3, SITES[i]?.id ?? 'parliament').toBeLessThan(26_000)
    })
  })

  it('keeps ordinary houses off the compounds and in the rest of the street', () => {
    for (const s of SITES) {
      const [x, z] = fromFront(s, 0, s.lot[2] / 2), [a, b] = fromFront(s, 0, 60)
      expect(builtOn(x, z, 0, true)).toBe(true)
      expect(builtOn(a, b, 0, true) && s.id !== 'bb-bhaktapur', s.id).toBe(false)
    }
    expect(GROUNDS.every(([x, z]) => outside(GROUNDS, x, z) < 1)).toBe(true)
  })
})

describe('shoppers', () => {
  const every = (shop: Shop, step: number, see: (t: number, cars: (ReturnType<typeof vehicle> & object)[]) => void) => { for (let t = 700; t < 700 + shop.visits[0].every; t += step) see(t, shop.visits.flatMap((v) => vehicle(v, t) ?? [])) }

  it('come round a whole number of times a day, so midnight changes nothing', () => {
    for (const shop of allShops()) for (const v of [...shop.visits, ...shop.strollers]) expect(1440 % v.every).toBe(0)
  })

  it('come in the day and stay away at night', () => {
    for (const shop of allShops()) {
      expect(Array.from({ length: 90 }, (_, i) => 760 + i * 2).some((t) => shop.visits.some((v) => vehicle(v, t))), shop.site.id).toBe(true)
      expect(shop.visits.some((v) => vehicle(v, 180)), shop.site.id).toBe(false)
      expect(shop.strollers.some((w) => strolling(w, 180))).toBe(false)
    }
  })

  it('leave time to walk in, shop and walk back', () => {
    for (const shop of allShops()) for (const v of shop.visits) {
      expect(v.leaves + v.out.time, shop.site.id).toBeLessThan(v.every)
      if (!v.walk) continue
      expect(v.leaves - v.into.time - v.walk.time * 2, shop.site.id).toBeGreaterThan(15)
      expect(onFoot(v, v.into.time + 3)).toMatchObject({ back: false })
      expect(onFoot(v, v.leaves - 5)).toMatchObject({ back: true })
    }
  })

  it('drive smoothly: no jumps, no walls, no parked vehicle in the way', () => {
    const bad: string[] = []
    for (const shop of allShops()) {
      const last = new Map<number, [number, number]>(), s = shop.site
      const fixed: Box[] = shop.standing.map(([u, w, nose, bike]) => { const [x, z] = fromFront(s, u, w), [a, b] = fromFront(s, u, w + nose); return { x, z, dx: a - x, dz: b - z, kind: bike ? 'motorbike' : 'car' } })
      let worst = 0, note = ''
      every(shop, 0.5, (t, cars) => {
        cars.forEach((a, i) => { for (const b of [...cars.slice(i + 1), ...fixed]) { const o = overlap(a, b); if (o > worst && !(a.phase === 'parked' && 'phase' in b && b.phase === 'parked')) { worst = o; note = `${a.phase} ${a.kind} / ${'phase' in b ? b.phase : 'standing'} ${b.kind} at ${t}` } } })
        shop.visits.forEach((v, i) => {
          const at = vehicle(v, t)
          if (!at) return void last.delete(i)
          const was = last.get(i)
          if (was && Math.hypot(at.x - was[0], at.z - was[1]) > 4.2) bad.push(`${s.id} jump`)
          last.set(i, [at.x, at.z])
          if (v.bay && outside(s.ring, at.x, at.z) < 0.4) bad.push(`${s.id} in the wall, ${at.phase}`)
        })
      })
      if (worst > 0.12) bad.push(`${s.id} ${worst.toFixed(2)} m: ${note}`)
    }
    expect([...new Set(bad)]).toEqual([])
  }, 40_000)

  it('never drive through a post', () => {
    const v = world.valley!, bad = new Set<string>()
    let seen = 0
    allShops().forEach((shop) => {
      const posts = made[SITES.indexOf(shop.site)].frame.pen.built.poles.map((p) => [p[0] - v.x, p[1] - v.z])
      seen += posts.length
      every(shop, 0.5, (_, cars) => { for (const c of cars) for (const [x, z] of posts) if (Math.abs((x - c.x) * c.dx + (z - c.z) * c.dz) < SIZE[c.kind][2] && Math.abs((x - c.x) * c.dz - (z - c.z) * c.dx) < SIZE[c.kind][0] + 0.15) bad.add(`${shop.site.id} ${c.phase} ${c.kind}`) })
    })
    expect(seen).toBeGreaterThan(50)
    expect([...bad]).toEqual([])
  }, 40_000)

  it('keep to the road until the gate', () => {
    const v = world.valley!, off: string[] = []
    for (const shop of allShops()) for (const visit of shop.visits.slice(0, 2)) {
      const gate = fromFront(shop.site, ...gateOf(shop.site)), foot = shop.site.into[shop.site.into.length - 1], reach = Math.hypot(gate[0] - foot[0], gate[1] - foot[1]) + 3
      for (const p of [...visit.into.points, ...visit.out.points]) if (Math.hypot(p[0] - gate[0], p[1] - gate[1]) > reach + 4 && Math.hypot(p[0] - foot[0], p[1] - foot[1]) > reach && outside(shop.site.ring, p[0], p[1]) > 25 && !world.net.covered(v.x + p[0], v.z + p[1], -1, 0.3)) off.push(shop.site.id)
    }
    expect([...new Set(off)]).toEqual([])
  })
})

// Ordinary valley houses: real shapes and not boxes, the same every time, clear of the roads.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { buildNepal, type Nepal } from '../src/shared/nepal'
import { buildBlock, TILE, type Built, type House } from '../src/world/valley/build'
import { dwelling, inside, signedArea, type Dwelling } from '../src/world/valley/dwelling'
import { setBack } from '../src/world/valley/setback'
import { standing, STEP_UP } from '../src/world/valley/footing'

interface Block { houses: House[]; plans: Dwelling[]; built: Built; area: [number, number, number, number] }
let world: Nepal
const blocks: Block[] = []

/** The whole square of the map round a spot, from the files the game loads. */
function block(x: number, z: number): Block {
  const v = world.valley!, x0 = v.x - v.halfX, z0 = v.z - v.halfZ
  const i = Math.floor((x + v.halfX) / v.file), j = Math.floor((z + v.halfZ) / v.file)
  const a = Math.floor((x + v.halfX) / TILE), b = Math.floor((z + v.halfZ) / TILE)
  const area: Block['area'] = [x0 + a * TILE, z0 + b * TILE, x0 + (a + 1) * TILE, z0 + (b + 1) * TILE]
  const rows = JSON.parse(readFileSync(`public/world/valley/t/${i}_${j}.json`, 'utf8')) as number[][]
  const floors = JSON.parse(readFileSync(`public/world/valley/h/${i}_${j}.json`, 'utf8')) as number[]
  const houses = rows.flatMap(([mapped, kind, ...q], n): House[] => {
    const drawn = Array.from({ length: q.length / 2 }, (_, s) => [x0 + i * v.file + q[s * 2] / 10, z0 + j * v.file + q[s * 2 + 1] / 10] as [number, number])
    if (kind === 1 || drawn[0][0] < area[0] || drawn[0][0] >= area[2] || drawn[0][1] < area[1] || drawn[0][1] >= area[3]) return []
    const p = setBack(world.net, drawn)
    return p ? [{ p, kind, levels: floors[n] || mapped }] : []
  })
  const site = { net: world.net, houses, x: v.x, z: v.z }
  const chains = world.net.chains.flatMap((c, k) => (c.points.some((p) => p[0] >= area[0] && p[0] < area[2] && p[2] >= area[1] && p[2] < area[3]) ? [k] : []))
  const built = buildBlock(world.net, houses, chains, area, v.ground, () => false, undefined, site)
  return { houses, plans: houses.map((h) => dwelling(h, site)), built, area }
}

beforeAll(() => {
  world = buildNepal(JSON.parse(readFileSync('public/world/nepal.json', 'utf8')))
  for (const [x, z] of [[-1700, -3700], [-1500, 1300], [-4400, -5700], [-5700, 3700], [-2300, -200], [-100, -5100]]) blocks.push(block(x, z))
}, 60_000)
const all = () => blocks.flatMap((b) => b.houses.map((h, i) => ({ h, d: b.plans[i], b })))

describe('ordinary houses', () => {
  it('are mostly not plain boxes', () => {
    const list = all().filter(({ h }) => h.levels >= 2)
    // A box: every floor on one outline, with nothing standing out or on top.
    const boxes = list.filter(({ d }) => d.levels.every((l) => l.role === 'floor' && l.p === d.levels[0].p) && !d.balconies.length && !d.sheets.length && !d.tanks.length)
    expect(list.length).toBeGreaterThan(150)
    expect(boxes.length / list.length).toBeLessThan(0.05)
    expect(new Set(list.map(({ d }) => d.kind)).size).toBeGreaterThanOrEqual(6)
  })

  it('stand on the ground: no floor buried, no foot in the air', () => {
    const v = world.valley!
    for (const { h } of all()) {
      const floor = standing(h.p, v.ground), at = h.p.map(([x, z]) => v.ground(x, z)), high = Math.max(...at), low = Math.min(...at)
      // Dug in only where the hill is steeper than a house can stand up from.
      if (high - low < 3) expect(floor).toBeGreaterThanOrEqual(high + STEP_UP - 1e-6)
      expect(floor - low).toBeGreaterThan(0)
    }
    for (const b of blocks) {
      // Round every corner some wall reaches down into the ground.
      const low = new Map<string, number>()
      for (const s of Object.values(b.built.tile.surfaces)) for (let i = 0; i < s!.pos.length; i += 3) { const k = `${Math.round(s!.pos[i])},${Math.round(s!.pos[i + 2])}`; low.set(k, Math.min(low.get(k) ?? Infinity, s!.pos[i + 1])) }
      // (Upper floors may stand out over a ground floor set back.)
      const hanging = b.plans.flatMap((d) => d.levels[0].p).filter(([x, z]) => { let y = Infinity; for (const d of [-1, 0, 1]) for (const e of [-1, 0, 1]) y = Math.min(y, low.get(`${Math.round(x) + d},${Math.round(z) + e}`) ?? Infinity); return y > v.ground(x, z) + 0.05 })
      expect(hanging).toEqual([])
    }
  })

  it('come out the same whoever builds them', () => {
    const again = block(-1700, -3700)
    expect(again.plans).toEqual(blocks[0].plans)
    expect(again.built.tile.surfaces.plaster!.pos).toEqual(blocks[0].built.tile.surfaces.plaster!.pos)
  })

  it('have sound outlines, floors one on another and sensible proportions', () => {
    for (const { d } of all()) {
      d.levels.forEach((l, f) => {
        // The map has sheds of two or three square metres.
        expect(signedArea(l.p)).toBeGreaterThan(1.5)
        const storey = l.y1 - l.y0
        expect(storey).toBeGreaterThan(2.3)
        expect(storey).toBeLessThan(3.4)
        if (f) expect(l.y0).toBeCloseTo(d.levels[f - 1].y1, 5)
      })
      for (const b of d.balconies) { expect(b.depth).toBeLessThanOrEqual(1.5); expect(b.u1).toBeGreaterThan(b.u0) }
    }
  })

  it('keep tanks on the roof and not in the air', () => {
    for (const { d } of all()) for (const t of d.tanks) expect(d.levels.some((l) => inside(t.x, t.z, l.p) && Math.abs(t.y - l.y1) < 0.3)).toBe(true)
  })

  it('leave every road open: no solid wall or post on a carriageway', () => {
    for (const { built } of blocks) {
      const s = built.solid
      for (let i = 0; i < s.length; i += 3) {
        const near = world.net.nearest(s[i], s[i + 2], 1)
        if (near && world.net.chains[near.chain].valley) expect(near.half - near.dist).toBeLessThan(0.3)
      }
      for (const [x, z] of built.poles) { const near = world.net.nearest(x, z, 1); if (near) expect(near.half - near.dist).toBeLessThan(0.3) }
    }
  })

  it('stay light enough to draw, with nothing broken in the shapes', () => {
    for (const { houses, built } of blocks) {
      let triangles = 0
      for (const soup of Object.values(built.tile.surfaces)) {
        triangles += soup.pos.length / 9
        expect(soup.pos.every(Number.isFinite) && soup.uv.every(Number.isFinite) && soup.col.every(Number.isFinite)).toBe(true)
      }
      for (const list of Object.values(built.tile.parts)) for (const p of list) expect(Number.isFinite(p.x + p.y + p.z + p.turn + p.sx + p.sy + p.sz)).toBe(true)
      expect(triangles / Math.max(houses.length, 10)).toBeLessThan(1900)
    }
  })
})

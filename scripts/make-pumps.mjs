// The valley's real petrol pumps, from scripts/blender/data/fuel.json (scripts/extract-fuel.py), into the
// `valley.pumps` of public/world/nepal.json as [x, z, name]. Run alone or by scripts/build-valley.mjs.
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

/** Cooking gas depots, shops and slips of the mapper's hand, which carry the same tag */
const NOT = /\bgas\b|gaas|lpg|gipo|dipo|depot|\bev\b|khadya|international|blueberry|home|police station|ruscutter|salambu|praful|jasolin|amenity|biswakarma|traders|suppliers|enterprise|land$/i
const FUEL = /petrol|pump|fuel|oil|diesel/i

export function pumps(halfX, halfZ) {
  const all = JSON.parse(readFileSync(new URL('./blender/data/fuel.json', import.meta.url), 'utf8')).map((f) => {
    const ring = f.p.length > 3 ? f.p.slice(0, -1) : f.p, mean = (k) => ring.reduce((s, p) => s + p[k], 0) / ring.length
    return { x: mean(0), z: mean(1), way: f.p.length > 1, name: (f.tags['name:en'] ?? f.tags.name ?? f.tags.brand ?? '').trim() }
  })
  const named = (n) => n.replace(/\s+/g, ' ').replace(/\b[a-z]/g, (c) => c.toUpperCase()).replace(/Conter/, 'Center')
  const good = all.filter((f) => Math.abs(f.x) < halfX - 60 && Math.abs(f.z) < halfZ - 60 && (f.name ? (FUEL.test(f.name) || f.name === 'Petrolimex') && !(NOT.test(f.name) && !/petrol|pump/i.test(f.name)) : f.way))
  // Mapped twice, as a point and as an outline: once is enough. Outlines and names first.
  good.sort((a, b) => Number(b.way) - Number(a.way) || Number(!!b.name) - Number(!!a.name) || a.x - b.x)
  const out = []
  for (const f of good) {
    const twin = out.find((o) => Math.hypot(o.x - f.x, o.z - f.z) < 24)
    if (twin) twin.name ||= f.name
    else out.push({ ...f })
  }
  return out.sort((a, b) => a.x - b.x || a.z - b.z).map((f) => [Math.round(f.x * 10) / 10, Math.round(f.z * 10) / 10, f.name ? named(f.name) : 'Petrol Pump'])
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const file = new URL('../public/world/nepal.json', import.meta.url), world = JSON.parse(readFileSync(file, 'utf8'))
  world.valley.pumps = pumps(world.valley.halfX, world.valley.halfZ)
  writeFileSync(file, JSON.stringify(world))
  console.log(world.valley.pumps.length, 'pumps\n' + world.valley.pumps.map((p) => p.join(' ')).join('\n'))
}

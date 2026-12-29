// Cuts the outlines of the airport and the government buildings out of OpenStreetMap (ODbL) into a
// small committed file, so that scripts/blender/civic.py and airport.py rebuild without the network.
//   node scripts/extract-civic.mjs
import { writeFileSync } from 'node:fs'

const WAYS = {
  // Singha Durbar: ring wall, gate and its curved wings, the garden's beds. The Parliament complex in its
  // north-east corner (Putali Bagaicha), and the Supreme Court on Ramshah Path.
  wall: 120432787, gate: 111965840, parliament: 1174957948, parliamentNorth: 1174957949, parliamentNorthWest: 1373690656, parliamentLink: 1373690655,
  parliamentSouth: 1373690649, parliamentEast: 1373690650, parliamentWest: 1373690657, court: 111965827, courtGround: 84035024,
  presidentWall: 181427327,
  // Tribhuvan airport: terminals, canopies, offices, hangars, aprons, taxiways, runway.
  terminal: 327224048, canopy: 1034702531, arrivals: 327212841, southHall: 1396548398, tower: 211751537, offices: 211751543, officesEast: 211751500,
  domestic: 185408474, hangar1: 909296374, hangar2: 909296381, apron: 736369689, apronMaintenance: 340948578, apronNorth: 736369694, apronEast: 912639950,
  taxiF: 340948566, taxiD: 340948567, taxiB: 340948570, taxiE: 1550068581, taxiEast: 27595406,
  runway: 340948564, runwayNorth: 1453500826, runwaySouth: 1453500827,
}
const RELATIONS = { palace: 1574200, parliamentCourt: 15885366 }
// The same middle as scripts/build-valley.mjs.
const LAT = (27.62 + 27.76) / 2, LON = (85.27 + 85.46) / 2, EAST = 111320 * Math.cos((LAT * Math.PI) / 180), SOUTH = 110540
const local = (g) => g.map((p) => [+((p.lon - LON) * EAST).toFixed(2), +(-(p.lat - LAT) * SOUTH).toFixed(2)])

const query = `[out:json][timeout:60];(way(id:${Object.values(WAYS).join()});relation(id:${Object.values(RELATIONS).join()}););out geom;`
const response = await fetch('https://overpass-api.de/api/interpreter', { method: 'POST', headers: { 'User-Agent': 'chunari-game-build/1.0' }, body: new URLSearchParams({ data: query }) })
if (!response.ok) throw new Error(`Overpass answered ${response.status}`)
const found = new Map((await response.json()).elements.map((e) => [e.id, e]))
const out = { source: '© OpenStreetMap contributors (ODbL)' }
for (const [name, id] of [...Object.entries(WAYS), ...Object.entries(RELATIONS)]) {
  const e = found.get(id)
  if (!e) throw new Error(`${name} (${id}) is no longer in the map`)
  out[name] = local(e.geometry ?? e.members.find((m) => m.role === 'outer').geometry)
}
writeFileSync('scripts/blender/data/civic.json', JSON.stringify(out))
console.log(Object.keys(out).length - 1, 'outlines')

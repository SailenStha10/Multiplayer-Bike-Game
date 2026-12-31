// Takes the buildings that stand where a modelled monument is out of public/world/valley/city.bin.
// scripts/build-city.mjs does the same when the whole city is built; this needs no height data.
import { readFileSync, writeFileSync } from 'node:fs'
import { storeClears } from './store-clears.mjs'

const within = (p, x, z) => p.reduce((odd, a, i) => {
  const b = p[(i + 1) % p.length]
  return (a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0] ? !odd : odd
}, false)
const rings = JSON.parse(readFileSync('public/models/valley/manifest.json', 'utf8')).landmarks.flatMap((l) => l.clears).concat(storeClears)
const FILE = 'public/world/valley/city.bin', BYTES = 10
const old = readFileSync(FILE), cells = old.readUInt32LE(0) * old.readUInt32LE(4), head = 16 + (cells + 1) * 4
const top = Buffer.from(old.subarray(0, head)), kept = []
for (let c = 0; c < cells; c++) {
  const from = old.readUInt32LE(16 + c * 4), to = old.readUInt32LE(20 + c * 4)
  top.writeUInt32LE(kept.length, 16 + c * 4)
  for (let n = from; n < to; n++) {
    const at = head + n * BYTES
    if (!rings.some((r) => within(r, old.readInt16LE(at) / 2, old.readInt16LE(at + 2) / 2))) kept.push(old.subarray(at, at + BYTES))
  }
}
top.writeUInt32LE(kept.length, 16 + cells * 4)
const before = old.readUInt32LE(12)
top.writeUInt32LE(kept.length, 12)
writeFileSync(FILE, Buffer.concat([top, ...kept]))
console.log(before - kept.length, 'buildings taken out of the far city,', kept.length, 'left')

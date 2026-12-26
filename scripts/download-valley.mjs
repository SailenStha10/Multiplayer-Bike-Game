// Downloads the Kathmandu valley from OpenStreetMap (ODbL), a small box at a time, into a folder.
//   node scripts/download-valley.mjs <folder>
// Boxes already there are kept, so it can be stopped and run again.
import { mkdir, writeFile, access } from 'node:fs/promises'

export const BOX = { south: 27.62, west: 85.27, north: 27.76, east: 85.46 }
const STEP = 0.02
const SERVERS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter']
async function download(dir) {
  await mkdir(dir, { recursive: true })
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

  const boxes = []
  for (let i = 0; BOX.south + i * STEP < BOX.north - 1e-9; i++) for (let j = 0; BOX.west + j * STEP < BOX.east - 1e-9; j++) {
    const s = BOX.south + i * STEP, w = BOX.west + j * STEP
    boxes.push({ name: `${i}_${j}`, box: `(${s.toFixed(4)},${w.toFixed(4)},${Math.min(BOX.north, s + STEP).toFixed(4)},${Math.min(BOX.east, w + STEP).toFixed(4)})` })
  }

  let done = 0
  for (const { name, box } of boxes) {
    const file = `${dir}/${name}.json`
    done++
    if (await access(file).then(() => true, () => false)) continue
    const query = `[out:json][timeout:180];
(way["highway"]${box};way["building"]${box};way["waterway"="river"]${box};);out tags geom qt;
  way["highway"]${box};out ids;
  way["highway"]${box};out body qt;
(nwr["name"]["place"]${box};nwr["name"]["amenity"]${box};nwr["name"]["tourism"]${box};nwr["name"]["historic"]${box};nwr["name"]["leisure"]${box};nwr["name"]["shop"="mall"]${box};);out center tags qt;`
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(SERVERS[attempt % SERVERS.length], { method: 'POST', headers: { 'User-Agent': 'chunari-game-build/1.0' }, body: new URLSearchParams({ data: query }), signal: AbortSignal.timeout(240000) })
        if (!res.ok) throw new Error(String(res.status))
        const text = await res.text()
        JSON.parse(text)
        await writeFile(file, text)
        console.log(`${done}/${boxes.length}`, name, (text.length / 1e6).toFixed(1), 'MB')
        break
      } catch (error) {
        if (attempt >= 8) throw new Error(`${name}: ${error.message}`)
        console.log(name, 'retrying after', error.message)
        await sleep(15000 * (attempt + 1))
      }
    }
    await sleep(3000)
  }
  console.log('complete')
}
if (import.meta.url === `file://${encodeURI(process.argv[1])}`) {
  if (!process.argv[2]) throw new Error('give a folder for the downloads')
  await download(process.argv[2])
}

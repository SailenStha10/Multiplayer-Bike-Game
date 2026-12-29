// Downloads the openly licensed models in scripts/asset-list.json into data/raw/models/ (not shipped).
// Needs your own Sketchfab token in SKETCHFAB_TOKEN or ~/.sketchfab-token. Run: npm run fetch:models
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { homedir } from 'node:os'

const file = `${homedir()}/.sketchfab-token`
const token = process.env.SKETCHFAB_TOKEN ?? (existsSync(file) ? readFileSync(file, 'utf8').trim() : '')
if (!token) {
  console.error('Set SKETCHFAB_TOKEN, or put the token in ~/.sketchfab-token.')
  process.exit(1)
}
const { models } = JSON.parse(readFileSync('scripts/asset-list.json', 'utf8'))
let got = 0, size = 0
const failed = []
for (const m of models.filter((x) => x.downloadable && /^CC Attribution/.test(x.licence ?? ''))) {
  const uid = m.url.slice(-32)
  const dir = `data/raw/models/${uid}`
  if (existsSync(`${dir}/scene.gltf`)) { got++; continue }
  try {
    const answer = await fetch(`https://api.sketchfab.com/v3/models/${uid}/download`, { headers: { Authorization: `Token ${token}` } })
    if (!answer.ok) throw new Error(`Sketchfab answered ${answer.status}`)
    const zip = Buffer.from(await (await fetch((await answer.json()).gltf.url)).arrayBuffer())
    mkdirSync(dir, { recursive: true })
    writeFileSync(`${dir}.zip`, zip)
    execFileSync('unzip', ['-oq', `${dir}.zip`, '-d', dir])
    got++
    size += zip.length
    console.log('ok', m.author, '-', m.found, Math.round(zip.length / 1e6), 'MB')
  } catch (e) {
    failed.push(`${m.author} - ${m.found}: ${e.message}`)
  }
  await new Promise((done) => setTimeout(done, 1500))
}
console.log(`${got} models in data/raw/models, ${Math.round(size / 1e6)} MB downloaded now`)
if (failed.length) console.log('failed:\n' + failed.join('\n'))

// Downloads the chosen Microsoft Rocketbox avatars (MIT) and packs them for the game.
// Needs Blender installed; set BLENDER if it is not in /Applications.
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, textureCompress } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'

const PEOPLE = {
  aasha: 'Female_Adult_03', bikash: 'Male_Adult_07', dawa: 'Male_Adult_10', sabina: 'Female_Adult_12',
  suman: 'Male_Adult_06', tenzing: 'Male_Adult_09',
  // Passers-by
  didi: 'Female_Adult_07', bahini: 'Female_Adult_09', dai: 'Male_Adult_05',
  kiran: 'Male_Adult_02', hari: 'Male_Adult_13', rohan: 'Male_Adult_17', clara: 'Female_Adult_01',
}
/** The two people players ride as: kept at full sharpness, with shine. `-- aasha dawa` rebuilds those named. */
const RIDERS = ['aasha', 'dawa']
const again = process.argv.slice(2)
const RAW = 'https://raw.githubusercontent.com/microsoft/Microsoft-Rocketbox/master/Assets/Avatars/Adults'
const API = 'https://api.github.com/repos/microsoft/Microsoft-Rocketbox/contents/Assets/Avatars/Adults'
const BLENDER = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender'

async function download(url, path) {
  if (existsSync(path)) return
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${r.status} ${url}`)
  writeFileSync(path, Buffer.from(await r.arrayBuffer()))
}

await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
mkdirSync('public/people', { recursive: true })
for (const [id, avatar] of Object.entries(PEOPLE)) {
  const out = `public/people/${id}.glb`
  if (again.length ? !again.includes(id) : existsSync(out)) continue
  const hero = RIDERS.includes(id)
  const dir = join(tmpdir(), 'chunari-people', avatar)
  mkdirSync(dir, { recursive: true })
  await download(`${RAW}/${avatar}/Export/${avatar}.fbx`, join(dir, 'a.fbx'))
  const list = await (await fetch(`${API}/${avatar}/Textures`)).json()
  for (const f of list) if (/_(color|normal|specular)\.tga$/.test(f.name) && !f.name.includes('wrinkle')) await download(f.download_url, join(dir, f.name))
  const raw = join(dir, 'raw.glb')
  execFileSync(BLENDER, ['-b', '--factory-startup', '--python-exit-code', '1', '-P', 'scripts/people.py', '--', dir, raw, hero ? '2048' : '1024'], { stdio: 'pipe' })
  const doc = await io.read(raw)
  await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', quality: hero ? 86 : 82 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
  await io.write(out, doc)
  console.log(id, avatar, 'done')
}

// Packs the player's own character, made in Blender, for the game: public/people/aayush.glb.
// `node scripts/build-hero.mjs [file.blend]`; set BLENDER if it is not in /Applications.
import { execFileSync } from 'node:child_process'
import { mkdtempSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, textureCompress } from '@gltf-transform/functions'
import { MeshoptEncoder } from 'meshoptimizer'
import sharp from 'sharp'

const source = process.argv[2] ?? join(homedir(), 'Documents/GameCharacter/GameCharacter.blend')
const BLENDER = process.env.BLENDER ?? '/Applications/Blender.app/Contents/MacOS/Blender'
const raw = join(mkdtempSync(join(tmpdir(), 'chunari-hero-')), 'raw.glb')
execFileSync(BLENDER, ['-b', source, '--python-exit-code', '1', '-P', 'scripts/hero.py', '--', raw], { stdio: ['ignore', 'ignore', 'inherit'] })

await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
const doc = await io.read(raw)
await doc.transform(textureCompress({ encoder: sharp, targetFormat: 'webp', quality: 86 }), meshopt({ encoder: MeshoptEncoder, level: 'medium' }))
await io.write('public/people/aayush.glb', doc)

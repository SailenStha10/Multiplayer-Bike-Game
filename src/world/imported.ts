// Models the player has downloaded and run through `npm run models`. Without them the built-in
// houses and trees are used.
import type { Group, Mesh } from 'three'
import { gltfLoader } from './geometry'

export type Imported = 'modern' | 'mini' | 'cabin' | 'ruin' | 'tree'
export const imported = new Map<Imported, Group[]>()

export async function loadImported() {
  const response = await fetch('/models/manifest.json')
  if (!response.ok || !response.headers.get('content-type')?.includes('json')) return
  const manifest = (await response.json()) as Partial<Record<Imported, string[]>>
  for (const [kind, files] of Object.entries(manifest) as [Imported, string[]][]) {
    const models = await Promise.all(files.map(async (file) => {
      const { scene } = await gltfLoader.loadAsync(`/models/${file}`)
      scene.traverse((o) => { if ((o as Mesh).isMesh) o.castShadow = o.receiveShadow = true })
      return scene
    }))
    imported.set(kind, models)
  }
}

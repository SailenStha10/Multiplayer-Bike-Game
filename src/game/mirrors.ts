// Panes of mirror glass: plain, or showing the road behind.
import { CircleGeometry, Mesh, MeshBasicMaterial, Vector3, type BufferGeometry, type Material, type Texture } from 'three'
import { std } from './builder'

export const MIRROR = std('#6f8494', 1, 0.08)

/** A round pane, each side showing its own half of the picture. */
export function roundPane(right: boolean, radius: number): BufferGeometry {
  const pane = new CircleGeometry(radius, 40), p = pane.getAttribute('position'), uv = pane.getAttribute('uv')
  for (let k = 0; k < p.count; k++) uv.setXY(k, (right ? 0.69 : 0.31) + (p.getX(k) / radius) * 0.27, 0.5 + (p.getY(k) / radius) * 0.48)
  return pane
}

/** Turn something made facing +z to face along `to`, staying upright. */
export function face(mesh: Mesh, to: Vector3) {
  mesh.rotation.set(-Math.asin(to.y), Math.atan2(to.x, to.z), 0, 'YXZ')
}

export function showing(panes: Mesh[], plain: Material) {
  let live: MeshBasicMaterial | null = null
  return (texture: Texture | null) => {
    if (texture && !live) live = new MeshBasicMaterial({ map: texture, toneMapped: false, color: '#d6dee4' })
    for (const m of panes) m.material = texture ? live! : plain
  }
}

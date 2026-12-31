// Turns the plain data a pen draws into meshes, for places that are built whole and not by the square.
import { Color, Euler, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import type { Tile } from './build'
import { PARTS, type Kit, type Part, type Surface } from './kit'
import { pack } from './pack'

export function assemble(tile: Tile, kit: Kit, materials: Partial<Record<Surface, Mesh['material']>> = {}) {
  const group = new Group()
  for (const [surface, data] of Object.entries(tile.surfaces)) {
    const mesh = new Mesh(pack(data.pos, data.uv, data.col, 4), materials[surface as Surface] ?? kit.surfaces[surface as Surface])
    mesh.receiveShadow = surface !== 'shade'
    mesh.castShadow = surface !== 'shade' && surface !== 'decal' && surface !== 'paving' && surface !== 'dark'
    group.add(mesh)
  }
  const matrix = new Matrix4(), turn = new Quaternion(), euler = new Euler(0, 0, 0, 'YXZ'), at = new Vector3(), size = new Vector3(), color = new Color()
  for (const [part, list] of Object.entries(tile.parts)) {
    const [geometry, material] = kit.parts[part as Part], mesh = new InstancedMesh(geometry, material, list.length)
    list.forEach((p, i) => {
      mesh.setMatrixAt(i, matrix.compose(at.set(p.x, p.y, p.z), turn.setFromEuler(euler.set(p.tilt, p.turn, 0)), size.set(p.sx, p.sy, p.sz)))
      mesh.setColorAt(i, color.set(p.color))
    })
    mesh.castShadow = !!PARTS[part as Part].shadow
    mesh.receiveShadow = true
    mesh.computeBoundingSphere()
    group.add(mesh)
  }
  return group
}

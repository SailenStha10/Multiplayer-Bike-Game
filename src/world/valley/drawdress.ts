// Turns the plans of dress.ts into meshes, a little at a time, thinned out with distance.
import { Color, Euler, Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3, type BufferGeometry, type Material } from 'three'
import type { Materials } from '../materials'
import { FAR_PLANTS, PLANTS } from '../plants'
import { still } from '../still'
import { parkedVehicle } from '../vehicles'
import type { Dressed, Plant } from './dress'
import { farCopy } from './coarse'
import { PARTS, SMALL, SMALL_TO, type Kit, type Part, type Surface } from './kit'
import { pack } from './pack'
import { thin, type Thin } from './thin'

/** Metres to which each plant is drawn, and within which it is drawn in full. */
const SEEN: Record<Plant, [number, number]> = { tree: [1, 34], poplar: [1, 34], bamboo: [1, 26], shrub: [0.42, Infinity], grass: [0.17, Infinity], meadow: [0.17, Infinity], blossom: [1, 34], jacaranda: [1, 34], bougain: [0.6, Infinity] }

export function* drawDress(made: Dressed, kit: Kit, plants: Materials, ground: (x: number, z: number) => number, reach: number): Generator<void, { group: Group; thins: Thin[] }> {
  const group = new Group(), thins: Thin[] = []
  const matrix = new Matrix4(), turn = new Quaternion(), euler = new Euler(0, 0, 0, 'YXZ'), at = new Vector3(), size = new Vector3(), color = new Color()
  for (const [surface, data] of Object.entries(made.built.tile.surfaces)) {
    const mesh = new Mesh(pack(data.pos, data.uv, data.col, 4), kit.houses[surface as Surface])
    mesh.receiveShadow = true
    mesh.castShadow = !['paving', 'lawn', 'soil', 'decal'].includes(surface)
    group.add(mesh)
    yield
  }
  const many = (geometry: BufferGeometry, material: Material, n: number, place: (i: number) => void, shadow: boolean, shared = false) => {
    const mesh = new InstancedMesh(geometry, material, n)
    for (let i = 0; i < n; i++) { place(i); mesh.setMatrixAt(i, matrix) }
    mesh.castShadow = shadow
    mesh.receiveShadow = true
    if (shared) mesh.userData.shared = true
    mesh.computeBoundingSphere()
    group.add(mesh)
    return mesh
  }
  for (const [part, list] of Object.entries(made.built.tile.parts)) {
    const [geometry, material] = kit.parts[part as Part], look = PARTS[part as Part]
    const mesh = many(geometry, material, list.length, (i) => { const p = list[i]; matrix.compose(at.set(p.x, p.y, p.z), turn.setFromEuler(euler.set(p.tilt, p.turn, 0)), size.set(p.sx, p.sy, p.sz)) }, !!look.shadow)
    list.forEach((p, i) => mesh.setColorAt(i, color.set(p.color)))
    thins.push(thin(mesh, SMALL.includes(part as Part) ? SMALL_TO : look.tier === 'near' ? 95 : reach))
    yield
  }
  const looks: Record<Plant, Material> = { tree: plants.leaf, poplar: plants.leaf, bamboo: plants.bamboo, shrub: plants.shrub, grass: plants.grass, meadow: plants.grass, blossom: plants.blossom, jacaranda: plants.jacaranda, bougain: plants.bougain }
  for (const kind of Object.keys(looks) as Plant[]) {
    const list = made.plants[kind]
    if (!list.length) continue
    const [far, fine] = SEEN[kind], low = ['grass', 'meadow', 'shrub', 'bougain'].includes(kind)
    const place = (i: number) => { const [x, y, z, s] = list[i]; matrix.compose(at.set(x, ground(x, z) + y, z), turn.setFromEuler(euler.set(0, x * 7 + z, 0)), size.set(s, s * (0.9 + ((i * 7) % 5) * 0.06), s)) }
    for (const wood of low ? [false] : [false, true]) {
      const near = wood ? PLANTS[kind].wood : PLANTS[kind].leaves, plain = wood ? FAR_PLANTS[kind].wood : FAR_PLANTS[kind].leaves
      if (!near) continue
      // The trunks were made for old village trees: slimmer beside a street.
      const slim = wood && kind !== 'bamboo' ? (i: number) => { place(i); matrix.scale(size.set(0.58, 1, 0.58)) } : place
      const mesh = many(near, wood ? (kind === 'bamboo' ? plants.cane : plants.bark) : looks[kind], list.length, slim, !low)
      const lite = low || !plain ? null : many(plain, wood ? (kind === 'bamboo' ? plants.cane : plants.bark) : looks[kind], list.length, slim, !low)
      thins.push(thin(mesh, reach * far, lite, fine))
      yield
    }
  }
  for (const [kind, list] of [['motorbike', made.bikes], ['car', made.cars]] as const) {
    const sorts = new Map<number, typeof list>()
    for (const v of list) (sorts.get(v[3]) ?? sorts.set(v[3], []).get(v[3])!).push(v)
    for (const [sort, places] of sorts) for (const part of parkedVehicle(kind, sort).children as Mesh[]) {
      const place = (i: number) => { const [x, z, t, , y] = places[i]; matrix.makeRotationY(t).setPosition(x, ground(x, z) + y, z) }
      const draw = (shape: BufferGeometry) => many(shape, part.material as Material, places.length, place, true, true)
      thins.push(thin(draw(part.geometry), Math.min(reach, kind === 'car' ? 150 : 110), draw(farCopy(part.geometry, kind === 'car' ? 0.16 : 0.09)), 16))
      yield
    }
  }
  return { group: still(group), thins }
}

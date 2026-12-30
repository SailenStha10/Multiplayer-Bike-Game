// The bronze figure on the pedestal at the end of New Road: a standing man in uniform, with a plumed
// headdress, a cloak and a sword. The island and pedestal are built in Blender
// (scripts/blender/tile.py, `statue_island`). Its likeness and size are estimates.
import { BoxGeometry, BufferAttribute, Color, CylinderGeometry, Group, IcosahedronGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, SphereGeometry } from 'three'
import { characterById } from '../../config/characters'
import { buildRider, walkingPose } from '../../game/rider'
import type { Valley } from '../../shared/valley'

/** The middle of the island, from the valley's middle; the same as STATUE in scripts/blender/tile.py */
export const STATUE = { x: 72 - 5578.65, z: 2037.2 - 3546.45, island: 6.6, /** Top of the pedestal over the ground */ up: 4.98 }

export function makeStatue(valley: Valley) {
  const root = new Group(), figure = new Group()
  const bronze = new MeshStandardMaterial({ color: new Color('#5a4632'), roughness: 0.42, metalness: 0.75, envMapIntensity: 1.1 })
  const x = valley.x + STATUE.x, z = valley.z + STATUE.z
  let top = -Infinity
  for (let k = 0; k < 8; k++) top = Math.max(top, valley.ground(x + Math.cos((k * Math.PI) / 4) * STATUE.island, z + Math.sin((k * Math.PI) / 4) * STATUE.island))
  figure.position.set(x, top + STATUE.up, z)
  figure.scale.setScalar(1.75)
  // Looking east, down New Road.
  figure.rotation.y = -Math.PI / 2
  root.add(figure)
  const rider = buildRider({ ...characterById('dai'), outfit: 'suit', backpack: false, helmet: 'open', wears: [] })
  rider.setHelmet(false)
  rider.pose(walkingPose(0, 0))
  figure.add(rider.group)
  const own: (BoxGeometry | CylinderGeometry | PlaneGeometry | SphereGeometry | IcosahedronGeometry)[] = []
  const add = (g: (typeof own)[number], px: number, py: number, pz: number, rx = 0, rz = 0) => { own.push(g); const m = new Mesh(g, bronze); m.position.set(px, py, pz); m.rotation.set(rx, 0, rz); figure.add(m) }
  // The cloak, hanging from the shoulders in folds.
  const cloak = new PlaneGeometry(1, 1.28, 28, 10), at = cloak.getAttribute('position') as BufferAttribute
  for (let i = 0; i < at.count; i++) {
    const u = at.getX(i) * 2, v = 0.5 - at.getY(i) / 1.28, a = u * (1.25 + v * 0.15), r = 0.2 + v * 0.2 + Math.sin(u * 13) * 0.028 * v
    at.setXYZ(i, Math.sin(a) * r * 1.25, 1.44 - v * 1.28, Math.cos(a) * r - 0.03)
  }
  cloak.computeVertexNormals()
  bronze.side = 2
  add(cloak, 0, 0, 0)
  // Headdress: a jewelled cap and the plume rising from it.
  add(new SphereGeometry(0.135, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), 0, 1.68, 0.02)
  add(new CylinderGeometry(0.15, 0.142, 0.05, 16), 0, 1.68, 0.02)
  for (let k = 0; k < 7; k++) add(new IcosahedronGeometry(0.055 - k * 0.004, 1), 0, 1.83 + k * 0.05, 0.02 + k * k * 0.005)
  // Sword, point down at the left side, and epaulettes.
  add(new CylinderGeometry(0.012, 0.018, 0.85, 6), -0.33, 0.55, 0.05, 0.25)
  add(new BoxGeometry(0.14, 0.03, 0.03), -0.33, 0.97, -0.06, 0.25)
  for (const s of [-1, 1]) add(new BoxGeometry(0.15, 0.03, 0.13), s * 0.2, 1.45, 0, 0, s * -0.25)
  figure.traverse((o) => { if (o instanceof Mesh) { o.material = bronze; o.castShadow = true; o.receiveShadow = true } })
  return {
    root,
    update(px: number, pz: number) { root.visible = Math.hypot(px - x, pz - z) < 260 },
    dispose() { for (const g of own) g.dispose(); bronze.dispose() },
  }
}

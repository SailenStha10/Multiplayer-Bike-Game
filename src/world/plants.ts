// The trees of Nepal, built in code: branching trunks under clusters of leaf sprays. Each kind is
// one mesh of wood and one of leaves, drawn many times over.
import { BufferAttribute, BufferGeometry, CylinderGeometry, Float32BufferAttribute, PlaneGeometry, Quaternion, Vector3 } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}
const UP = new Vector3(0, 1, 0)

/** A tapering limb from one point to another. */
function limb(a: Vector3, b: Vector3, r0: number, r1: number, sides = 6): BufferGeometry {
  const g = new CylinderGeometry(r1, r0, a.distanceTo(b), sides, 1, true)
  g.applyQuaternion(new Quaternion().setFromUnitVectors(UP, b.clone().sub(a).normalize()))
  return g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)
}

/** A spray of leaves, lit as part of the soft volume around `centre`. */
function card(at: Vector3, size: number, tilt: number, turn: number, centre: Vector3): BufferGeometry {
  const g = new PlaneGeometry(size, size)
  g.rotateX(tilt).rotateY(turn).translate(at.x, at.y, at.z)
  const p = g.getAttribute('position'), n = g.getAttribute('normal')
  const v = new Vector3()
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p as BufferAttribute, i).sub(centre).normalize().lerp(UP, 0.35).normalize()
    n.setXYZ(i, v.x, v.y, v.z)
  }
  return g
}

interface Plant { wood: BufferGeometry | null; leaves: BufferGeometry }

/** A spreading broadleaf: trunk, forking limbs, and a clump of leaves at the end of each. */
function broadleaf(seed: number, o: { trunk: number; radius: number; limbs: number; spread: number; rise: number; clump: number; cards: number; card: number }): Plant {
  const rand = seeded(seed)
  const wood = [limb(new Vector3(0, -0.2, 0), new Vector3(0.05, o.trunk, -0.04), o.radius, o.radius * 0.65, 8)]
  const leaves: BufferGeometry[] = []
  const crown = new Vector3(0, o.trunk + o.rise * 0.55, 0)
  const ends: Vector3[] = [new Vector3(0, o.trunk + o.rise, 0)]
  for (let i = 0; i < o.limbs; i++) {
    const a = (i / o.limbs) * Math.PI * 2 + rand(), r = o.spread * (0.55 + rand() * 0.45)
    const from = new Vector3(0, o.trunk * (0.65 + rand() * 0.35), 0)
    const end = new Vector3(Math.cos(a) * r, o.trunk + o.rise * (0.15 + rand() * 0.7), Math.sin(a) * r)
    const bend = from.clone().lerp(end, 0.5).add(new Vector3(0, o.rise * 0.18, 0))
    wood.push(limb(from, bend, o.radius * 0.45, o.radius * 0.28), limb(bend, end, o.radius * 0.28, o.radius * 0.08, 5))
    ends.push(end)
  }
  wood.push(limb(new Vector3(0, o.trunk, 0), ends[0], o.radius * 0.6, o.radius * 0.1))
  for (const end of ends) for (let k = 0; k < o.cards; k++) {
    const u = rand() * 2 - 1, a = rand() * 6.3, r = Math.cbrt(rand()) * o.clump, s = Math.sqrt(1 - u * u)
    const at = end.clone().add(new Vector3(Math.cos(a) * s * r, u * r * 0.7, Math.sin(a) * s * r))
    leaves.push(card(at, o.card * (0.75 + rand() * 0.5), (rand() - 0.5) * 2.2, rand() * 6.3, crown))
  }
  return { wood: mergeGeometries(wood), leaves: mergeGeometries(leaves) }
}

/** A pine: a straight stem with whorls of drooping boughs. */
function pine(seed: number): Plant {
  const rand = seeded(seed)
  const wood = [limb(new Vector3(0, -0.2, 0), new Vector3(0, 6.6, 0), 0.2, 0.04, 8)]
  const leaves: BufferGeometry[] = []
  for (let tier = 0; tier < 8; tier++) {
    const y = 1.6 + tier * 0.66, reach = 1.75 * (1 - tier / 10)
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + tier * 0.7 + rand() * 0.4
      const tip = new Vector3(Math.cos(a) * reach, y - 0.35, Math.sin(a) * reach)
      const root = new Vector3(0, y + 0.15, 0)
      wood.push(limb(root, tip, 0.04, 0.012, 4))
      // Two crossed sprays along each bough.
      for (const roll of [-0.5, 0.5]) {
        const g = new PlaneGeometry(reach * 1.05, reach * 0.62)
        g.rotateX(-Math.PI / 2 + roll).rotateZ(-0.3).rotateY(-a).translate(tip.x * 0.55, y - 0.1, tip.z * 0.55)
        const n = g.getAttribute('normal')
        for (let k = 0; k < n.count; k++) n.setXYZ(k, Math.cos(a) * 0.4, 0.9, Math.sin(a) * 0.4)
        leaves.push(g)
      }
    }
  }
  const top = new Vector3(0, 6.4, 0)
  for (let k = 0; k < 4; k++) leaves.push(card(top, 0.8, 0, (k * Math.PI) / 4, new Vector3(0, 5.5, 0)))
  return { wood: mergeGeometries(wood), leaves: mergeGeometries(leaves) }
}

/** A clump of bamboo, leaning outward. */
function bamboo(seed: number): Plant {
  const rand = seeded(seed)
  const wood: BufferGeometry[] = [], leaves: BufferGeometry[] = []
  for (let i = 0; i < 13; i++) {
    const a = rand() * 6.3, r = rand() * 0.45, lean = 0.5 + rand() * 1.2, h = 3.6 + rand() * 2.6
    const foot = new Vector3(Math.cos(a) * r, -0.1, Math.sin(a) * r)
    const mid = foot.clone().add(new Vector3(Math.cos(a) * lean * 0.3, h * 0.6, Math.sin(a) * lean * 0.3))
    const tip = foot.clone().add(new Vector3(Math.cos(a) * lean, h, Math.sin(a) * lean))
    wood.push(limb(foot, mid, 0.05, 0.04, 5), limb(mid, tip, 0.04, 0.015, 5))
    for (let k = 0; k < 7; k++) leaves.push(card(mid.clone().lerp(tip, k / 6).add(new Vector3(rand() - 0.5, rand() * 0.4 - 0.2, rand() - 0.5)), 0.65, (rand() - 0.5) * 2, rand() * 6.3, mid))
  }
  return { wood: mergeGeometries(wood), leaves: mergeGeometries(leaves) }
}

/** A tuft of long grass. */
function grass(seed: number): Plant {
  const rand = seeded(seed)
  const leaves = Array.from({ length: 7 }, (_, i) => {
    const g = new PlaneGeometry(0.42, 0.42).translate(0, 0.2, 0)
    g.rotateX((rand() - 0.5) * 0.7).rotateY((i / 7) * Math.PI).translate((rand() - 0.5) * 0.5, 0, (rand() - 0.5) * 0.5)
    const n = g.getAttribute('normal')
    for (let k = 0; k < n.count; k++) n.setXYZ(k, 0, 1, 0)
    return g
  })
  return { wood: null, leaves: mergeGeometries(leaves) }
}

/** A distant copy: a third of the leaf sprays, each bigger, and only the trunk. */
function distant(plant: Plant): Plant {
  const all = plant.leaves.getAttribute('position'), normals = plant.leaves.getAttribute('normal'), uvs = plant.leaves.getAttribute('uv')
  const position: number[] = [], normal: number[] = [], uv: number[] = [], index: number[] = []
  // Each spray is one square: four corners.
  for (let first = 0; first < all.count; first += 12) {
    const base = position.length / 3
    let cx = 0, cy = 0, cz = 0
    for (let i = first; i < first + 4; i++) { cx += all.getX(i) / 4; cy += all.getY(i) / 4; cz += all.getZ(i) / 4 }
    for (let i = first; i < first + 4; i++) {
      position.push(cx + (all.getX(i) - cx) * 1.65, cy + (all.getY(i) - cy) * 1.65, cz + (all.getZ(i) - cz) * 1.65)
      normal.push(normals.getX(i), normals.getY(i), normals.getZ(i))
      uv.push(uvs.getX(i), uvs.getY(i))
    }
    index.push(base, base + 2, base + 1, base + 2, base + 3, base + 1)
  }
  const leaves = new BufferGeometry()
  leaves.setAttribute('position', new Float32BufferAttribute(position, 3))
  leaves.setAttribute('normal', new Float32BufferAttribute(normal, 3))
  leaves.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  leaves.setIndex(index)
  return { wood: plant.wood && new CylinderGeometry(0.12, 0.22, 2.6, 4, 1, true).translate(0, 1.2, 0), leaves }
}

export const PLANTS = {
  pine: pine(3),
  tree: broadleaf(5, { trunk: 2.1, radius: 0.24, limbs: 7, spread: 2.1, rise: 2.2, clump: 0.95, cards: 34, card: 0.8 }),
  poplar: broadleaf(9, { trunk: 3.4, radius: 0.2, limbs: 7, spread: 0.8, rise: 3.6, clump: 0.75, cards: 28, card: 0.68 }),
  /** Lali gurans, the national flower, on the high slopes. */
  rhododendron: broadleaf(21, { trunk: 1.0, radius: 0.18, limbs: 5, spread: 1.3, rise: 1.5, clump: 0.75, cards: 30, card: 0.6 }),
  bamboo: bamboo(17),
  shrub: broadleaf(13, { trunk: 0.12, radius: 0.05, limbs: 4, spread: 0.45, rise: 0.35, clump: 0.36, cards: 12, card: 0.42 }),
  grass: grass(29),
}

export const FAR_PLANTS = Object.fromEntries(Object.entries(PLANTS).map(([kind, plant]) => [kind, distant(plant)])) as typeof PLANTS

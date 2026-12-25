import { BufferGeometry, ConeGeometry, CylinderGeometry, PlaneGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

function seeded(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647
}

/** Leaf-cluster cards scattered through an ellipsoid. */
function foliage(seed: number, count: number, radius: number, height: number, centre: number, card: number): BufferGeometry {
  const rand = seeded(seed)
  const cards = Array.from({ length: count }, () => {
    const a = rand() * Math.PI * 2, u = rand() * 2 - 1, r = Math.cbrt(rand())
    const s = Math.sqrt(1 - u * u) * r
    const g = new PlaneGeometry(card, card)
    g.rotateX((rand() - 0.5) * 2).rotateY(rand() * 6.3).translate(Math.cos(a) * s * radius, centre + u * r * height, Math.sin(a) * s * radius)
    // Light the clump as one soft volume rather than as flat cards.
    const p = g.getAttribute('position'), n = g.getAttribute('normal')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i) - centre + radius * 0.5, z = p.getZ(i), l = Math.hypot(x, y, z) || 1
      n.setXYZ(i, x / l, y / l, z / l)
    }
    return g
  })
  return mergeGeometries(cards)
}

function trunk(height: number, radius: number, branches: number): BufferGeometry {
  const parts = [new CylinderGeometry(radius * 0.55, radius, height, 7).translate(0, height / 2, 0)]
  for (let i = 0; i < branches; i++) {
    const b = new CylinderGeometry(radius * 0.18, radius * 0.4, height * 0.7, 5).translate(0, height * 0.35, 0)
    b.rotateZ(0.7).rotateY((i / branches) * Math.PI * 2).translate(0, height * 0.6, 0)
    parts.push(b)
  }
  return mergeGeometries(parts)
}

/** Stacked skirts of needles for the high forests. */
function conifer(): BufferGeometry {
  return mergeGeometries([0, 1, 2, 3].map((i) => new ConeGeometry(1.5 - i * 0.3, 1.9 - i * 0.2, 9, 1, true).translate(0, 1.9 + i * 1.05, 0)))
}

export const PLANTS = {
  pine: { wood: trunk(2.2, 0.18, 0), leaves: conifer() },
  tree: { wood: trunk(1.6, 0.17, 4), leaves: foliage(5, 90, 1.7, 1.25, 2.5, 0.75) },
  poplar: { wood: trunk(3.4, 0.2, 3), leaves: foliage(9, 110, 0.85, 2.9, 4.6, 0.75) },
  shrub: { wood: null, leaves: foliage(13, 26, 0.6, 0.3, 0.28, 0.45) },
}

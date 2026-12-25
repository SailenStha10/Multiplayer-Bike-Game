// Smooth mesh helpers: lofted shells, tubes and material-merged groups.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CapsuleGeometry, CatmullRomCurve3, Color, CylinderGeometry, Group, Material, Mesh,
  MeshPhysicalMaterial, MeshStandardMaterial, Quaternion, SphereGeometry, TubeGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export type V3 = [number, number, number]
export const UP = new Vector3(0, 1, 0)

const cache = new Map<string, MeshStandardMaterial>()
export function std(color: string, metalness = 0, roughness = 0.7, extra: object = {}): MeshStandardMaterial {
  const key = `${color}|${metalness}|${roughness}|${JSON.stringify(extra)}`
  if (!cache.has(key)) cache.set(key, new MeshStandardMaterial({ color, metalness, roughness, ...extra }))
  return cache.get(key)!
}
/** Glossy lacquered paint. */
export function lacquer(color: string): MeshStandardMaterial {
  const key = `lacquer|${color}`
  if (!cache.has(key)) cache.set(key, new MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.08 }))
  return cache.get(key)!
}
export const MAT = {
  rubber: std('#0e0e10', 0, 0.88),
  black: std('#16171a', 0.35, 0.5),
  plastic: std('#1d1f23', 0.05, 0.6),
  chrome: std('#e3e6ea', 1, 0.14),
  alloy: std('#9298a0', 0.95, 0.34),
  cast: std('#54585f', 0.85, 0.48),
  leather: std('#141214', 0, 0.55),
  gold: std('#b8922f', 1, 0.28),
  red: std('#c5251f', 0.4, 0.35),
  lamp: std('#fff6da', 0, 0.15, { emissive: new Color('#fff0b8'), emissiveIntensity: 0.9 }),
  tail: std('#d8231c', 0, 0.25, { emissive: new Color('#c00f08'), emissiveIntensity: 0.7 }),
  amber: std('#f59e0b', 0, 0.3, { emissive: new Color('#b56f00'), emissiveIntensity: 0.4 }),
  glass: std('#a8c8dc', 0.3, 0.04, { transparent: true, opacity: 0.28, depthWrite: false }),
}

/** A cross-section: centre, half-width, half-height, and squareness (2 = oval, 6 = nearly boxy). */
export interface Ring { p: V3; w: number; h: number; n?: number }

/** Skin a smooth shell through cross-sections ordered from the bike's nose (-Z) to its tail. */
export function loft(rings: Ring[], around = 24, between = 4): BufferGeometry {
  const spline = (values: number[]) => {
    const curve = new CatmullRomCurve3(values.map((v, i) => new Vector3(i, v, 0)), false, 'centripetal')
    return (t: number) => curve.getPoint(t).y
  }
  const at = [0, 1, 2].map((k) => spline(rings.map((r) => r.p[k])))
  const w = spline(rings.map((r) => r.w)), h = spline(rings.map((r) => r.h)), n = spline(rings.map((r) => r.n ?? 2.6))
  const rows = (rings.length - 1) * between + 1
  const position: number[] = []
  const index: number[] = []
  for (let j = 0; j < rows; j++) {
    const t = j / (rows - 1)
    const e = 2 / n(t)
    for (let i = 0; i <= around; i++) {
      const a = (i / around) * Math.PI * 2
      const c = Math.cos(a), s = Math.sin(a)
      position.push(at[0](t) + Math.sign(c) * Math.abs(c) ** e * Math.max(0.001, w(t)), at[1](t) + Math.sign(s) * Math.abs(s) ** e * Math.max(0.001, h(t)), at[2](t))
    }
  }
  const row = around + 1
  for (let j = 0; j < rows - 1; j++) for (let i = 0; i < around; i++) {
    const a = j * row + i
    index.push(a, a + 1, a + row, a + 1, a + row + 1, a + row)
  }
  for (const [j, flip] of [[0, true], [rows - 1, false]] as const) {
    const centre = position.length / 3
    const t = j / (rows - 1)
    position.push(at[0](t), at[1](t), at[2](t))
    for (let i = 0; i < around; i++) {
      const a = j * row + i
      if (flip) index.push(centre, a + 1, a)
      else index.push(centre, a, a + 1)
    }
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(position), 3))
  g.setAttribute('uv', new BufferAttribute(new Float32Array((position.length / 3) * 2), 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

/** Collects parts and merges them by material to keep draw calls low. */
export class Builder {
  private parts = new Map<Material, BufferGeometry[]>()

  add(geometry: BufferGeometry, mat: Material, position: V3 = [0, 0, 0], rotation: V3 = [0, 0, 0], scale: V3 = [1, 1, 1]) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry
    g.scale(...scale).rotateX(rotation[0]).rotateY(rotation[1]).rotateZ(rotation[2]).translate(...position)
    if (!this.parts.has(mat)) this.parts.set(mat, [])
    this.parts.get(mat)!.push(g)
  }

  private along(g: BufferGeometry, a: V3, b: V3, mat: Material) {
    const from = new Vector3(...a), to = new Vector3(...b)
    const out = g.index ? g.toNonIndexed() : g
    out.applyQuaternion(new Quaternion().setFromUnitVectors(UP, to.clone().sub(from).normalize()))
    this.add(out, mat, from.add(to).multiplyScalar(0.5).toArray() as V3)
  }

  rod(a: V3, b: V3, radius: number, mat: Material, endRadius = radius) {
    this.along(new CylinderGeometry(endRadius, radius, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 14), a, b, mat)
  }

  capsule(a: V3, b: V3, radius: number, mat: Material) {
    this.along(new CapsuleGeometry(radius, Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), 6, 14), a, b, mat)
  }

  blob(position: V3, size: V3, mat: Material, rotation: V3 = [0, 0, 0]) {
    this.add(new SphereGeometry(0.5, 20, 14), mat, position, rotation, size)
  }

  box(position: V3, size: V3, mat: Material, rotation: V3 = [0, 0, 0]) {
    this.add(new BoxGeometry(...size), mat, position, rotation)
  }

  cyl(position: V3, radius: number, length: number, mat: Material, rotation: V3 = [0, 0, Math.PI / 2], segments = 24) {
    this.add(new CylinderGeometry(radius, radius, length, segments), mat, position, rotation)
  }

  tube(points: V3[], radius: number, mat: Material) {
    this.add(new TubeGeometry(new CatmullRomCurve3(points.map((p) => new Vector3(...p))), 32, radius, 12), mat)
  }

  shell(rings: Ring[], mat: Material) {
    this.add(loft(rings), mat)
  }

  /** Returns the merged meshes, shifted so that `origin` becomes (0,0,0). */
  build(origin: V3 = [0, 0, 0]): Group {
    const group = new Group()
    for (const [mat, list] of this.parts) {
      const merged = mergeGeometries(list)
      merged.translate(-origin[0], -origin[1], -origin[2])
      const mesh = new Mesh(merged, mat)
      mesh.castShadow = mat !== MAT.glass
      group.add(mesh)
    }
    return group
  }
}

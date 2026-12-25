import { snowy } from './snow'
// Buildings and landmarks, each region with its own look. Fronts face local -Z.
import { tex } from './materials'
import { buildHome, formOf, trimmings, type Form } from './homes'
import { BoxGeometry, BufferAttribute, BufferGeometry, ConeGeometry, CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry } from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { Builder, MAT, std, type V3 } from '../game/builder'
import type { Building, BuildingKind, Style } from '../shared/nepal'

/** Windows, which light up after dark. */
export const PANE = std('#2a3a4a', 0.6, 0.2, { name: 'pane' })
/** Lamps, which glow after dark. */
export const GLOW = std('#fff1c4', 0, 0.4, { name: 'glow' })

/**
 * Gives the flat colours a surface, mapped in world space: brickwork on red walls, clay tiles on
 * red roofs and weathered plaster everywhere else.
 */
function textured(material: MeshStandardMaterial): MeshStandardMaterial {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { tBrick: { value: tex('brick_diff', true) }, tRoof: { value: tex('roof_diff', true) }, tPlaster: { value: tex('wall_diff', true) } })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt; varying vec3 vFace;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz; vFace = normalize(mat3(modelMatrix) * normal);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D tBrick, tRoof, tPlaster; varying vec3 vAt; varying vec3 vFace;')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec3 f = abs(vFace);
  vec2 wall = vec2(f.x > f.z ? vAt.z : vAt.x, vAt.y);
  float red = step(0.18, vColor.r) * step(vColor.g, vColor.r * 0.37) * step(vColor.r * 0.1, vColor.g) * step(vColor.b * 1.6, vColor.r);
  if (f.y < 0.55) {
    vec3 plaster = texture2D(tPlaster, wall / 2.6).rgb;
    float weather = texture2D(tPlaster, wall / vec2(11.0, 23.0)).r;
    vec3 rendered = diffuseColor.rgb * clamp(plaster * 1.75, 0.55, 1.25) * clamp(weather * 1.8, 0.72, 1.12);
    vec3 bricks = texture2D(tBrick, wall / 2.2).rgb * (0.55 + diffuseColor.r * 1.5);
    diffuseColor.rgb = mix(rendered, bricks, red);
  } else {
    vec3 tiles = texture2D(tRoof, vAt.xz / 2.4).rgb * (1.1 + diffuseColor.r);
    diffuseColor.rgb = mix(diffuseColor.rgb * clamp(texture2D(tPlaster, vAt.xz / 3.0).rgb * 1.7, 0.6, 1.2), tiles, red);
  }
}`)
  }
  material.customProgramCacheKey = () => 'textured-solid'
  return material
}

/** Baked materials shared by the whole world: colour comes from the vertices. */
export const BAKED = {
  solid: snowy(textured(new MeshStandardMaterial({ vertexColors: true, roughness: 0.88, metalness: 0.02 })), 0.9),
  pane: new MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0.5, emissive: '#ffb45a', emissiveIntensity: 0 }),
  glow: new MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: '#ffd590', emissiveIntensity: 0 }),
}
export type Baked = Partial<Record<keyof typeof BAKED, BufferGeometry>>

/** Collapse a model into at most three meshes. Textured parts (signs) are left in `keep`. */
export function bake(group: Group): { baked: Baked; keep: Mesh[] } {
  const parts: Record<keyof typeof BAKED, BufferGeometry[]> = { solid: [], pane: [], glow: [] }
  const keep: Mesh[] = []
  group.updateMatrixWorld(true)
  group.traverse((o) => {
    if (!(o instanceof Mesh)) return
    const material = o.material as MeshStandardMaterial
    if (material.map) { keep.push(o); return }
    const source = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry
    const g = new BufferGeometry()
    for (const name of ['position', 'normal']) g.setAttribute(name, source.getAttribute(name).clone())
    g.applyMatrix4(o.matrixWorld)
    const n = g.getAttribute('position').count
    const color = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) color.set([material.color.r, material.color.g, material.color.b], i * 3)
    g.setAttribute('color', new BufferAttribute(color, 3))
    parts[material.name === 'pane' ? 'pane' : material.name === 'glow' ? 'glow' : 'solid'].push(g)
  })
  const baked: Baked = {}
  for (const k of ['solid', 'pane', 'glow'] as const) if (parts[k].length) baked[k] = mergeGeometries(parts[k])
  return { baked, keep }
}

const c = (hex: string) => std(hex, 0, 0.9)
const WOOD = c('#4a2c1a'), DARKWOOD = c('#32190d'), BRICK = c('#9c4a32'), BRICK2 = c('#8a3d2b'), TILE = c('#7a3524'), GOLD = c('#d5a531')
const WHITE = c('#ece7da'), STONE = c('#8b8378'), SLATE = c('#4d5158'), TIN = c('#5b8a94'), RUST = c('#9a4c34'), THATCH = c('#9d8148')
const FLAGS = ['#2a62b8', '#e8e8e4', '#c4302b', '#2f8f4e', '#e8c22c'].map(c)

/** A window with a frame and sill on the face at depth z. */
function window(b: Builder, x: number, y: number, z: number, w: number, h: number, frame = WOOD, dir = -1) {
  b.box([x, y, z + dir * 0.02], [w + 0.16, h + 0.16, 0.06], frame)
  b.box([x, y, z + dir * 0.055], [w, h, 0.02], PANE)
  b.box([x, y, z + dir * 0.07], [0.05, h, 0.02], frame)
  b.box([x, y - h / 2 - 0.12, z + dir * 0.08], [w + 0.34, 0.07, 0.14], frame)
}
/** Windows on all four faces of a w×d block. */
function windows(b: Builder, w: number, d: number, y: number, cols: number, size: [number, number], frame = WOOD) {
  for (let i = 0; i < cols; i++) {
    const x = -w / 2 + ((i + 0.5) * w) / cols
    window(b, x, y, -d / 2, size[0], size[1], frame)
    window(b, x, y, d / 2, size[0], size[1], frame, 1)
  }
  for (const side of [-1, 1]) for (const z of [-d / 4, d / 4]) {
    b.box([side * (w / 2 + 0.02), y, z], [0.06, size[1] + 0.16, size[0] + 0.16], frame)
    b.box([side * (w / 2 + 0.055), y, z], [0.02, size[1], size[0]], PANE)
  }
}
function gable(b: Builder, y: number, w: number, d: number, rise: number, mat: ReturnType<typeof std>) {
  const slope = Math.hypot(d / 2 + 0.35, rise), a = Math.atan2(rise, d / 2 + 0.35)
  for (const s of [-1, 1]) b.box([0, y + rise / 2, (s * (d / 2 + 0.35)) / 2], [w + 0.6, 0.1, slope + 0.05], mat, [s * a, 0, 0])
  b.box([0, y + rise + 0.04, 0], [w + 0.64, 0.1, 0.2], mat)
  for (const s of [-1, 1]) for (let k = 1; k <= 3; k++) b.box([s * (w / 2 - 0.04), y + (rise * (k - 0.5)) / 3.4, 0], [0.08, rise / 3, d * (1 - k / 3.6)], WHITE)
}
/** A four-sided sloping roof. */
function hipRoof(b: Builder, y: number, w: number, rise: number, mat: ReturnType<typeof std>) {
  b.add(new ConeGeometry(w * 0.72, rise, 4, 1), mat, [0, y + rise / 2, 0], [0, Math.PI / 4, 0])
  b.box([0, y - 0.03, 0], [w * 1.04, 0.08, w * 1.04], DARKWOOD)
}
const drum = (b: Builder, at: V3, top: number, bottom: number, h: number, mat: ReturnType<typeof std>, sides = 14) =>
  b.add(new CylinderGeometry(top, bottom, h, sides), mat, at)

function flagString(b: Builder, a: V3, z: V3, count = 12) {
  b.rod(a, z, 0.012, DARKWOOD)
  for (let i = 1; i < count; i++) {
    const t = i / count
    const sag = Math.sin(t * Math.PI) * 0.5
    b.box([a[0] + (z[0] - a[0]) * t, a[1] + (z[1] - a[1]) * t - sag - 0.18, a[2] + (z[2] - a[2]) * t], [0.24, 0.3, 0.015], FLAGS[i % 5])
  }
}

function cityHouse(b: Builder, v: number) {
  const wall = c(['#d98b7a', '#e3c06a', '#5f9ea0', '#e9dcc3'][v])
  const trim = c(['#f2ece0', '#7a3b2e', '#e8e2d0', '#3f6f8f'][v])
  const floors = [4, 3, 5, 4][v], w = 5.6, d = 4.8
  b.box([0, -1.2, 0], [w + 0.2, 2.4, d + 0.2], STONE)
  b.box([0, floors * 1.5, 0], [w, floors * 3, d], wall)
  // Ground floor shop: shutter and signboard.
  b.box([-1.1, 1.05, -d / 2 - 0.03], [2.4, 2.1, 0.05], c('#6d7781'))
  for (let y = 0.2; y < 2.1; y += 0.22) b.box([-1.1, y, -d / 2 - 0.07], [2.4, 0.03, 0.02], c('#565f69'))
  window(b, 1.5, 1.2, -d / 2, 1.3, 1.5, trim)
  b.box([0, 2.55, -d / 2 - 0.2], [w - 0.2, 0.55, 0.1], c(['#1f4f9a', '#b3262a', '#d18a12', '#20744a'][v]))
  for (let i = 0; i < 9; i++) b.box([-1.9 + i * 0.45, 2.55 + (i % 3) * 0.03, -d / 2 - 0.27], [0.28, 0.24, 0.02], WHITE)
  b.box([0, 2.95, -d / 2 - 0.45], [w, 0.08, 0.9], trim, [0.14, 0, 0])
  for (let f = 1; f < floors; f++) {
    windows(b, w, d, f * 3 + 1.55, 3, [1.05, 1.35], trim)
    b.box([0, f * 3 + 0.02, 0], [w + 0.14, 0.14, d + 0.14], trim)
    if (f % 2 === v % 2) {
      b.box([0, f * 3 + 0.12, -d / 2 - 0.45], [w - 0.4, 0.1, 0.9], trim)
      b.box([0, f * 3 + 1.0, -d / 2 - 0.86], [w - 0.4, 0.07, 0.07], MAT.cast)
      for (let x = -2.4; x <= 2.4; x += 0.4) b.box([x, f * 3 + 0.56, -d / 2 - 0.86], [0.035, 0.85, 0.035], MAT.cast)
    }
  }
  const top = floors * 3
  for (const s of [-1, 1]) {
    b.box([0, top + 0.45, (s * d) / 2], [w, 0.9, 0.12], trim)
    b.box([(s * w) / 2, top + 0.45, 0], [0.12, 0.9, d], trim)
  }
  // Water tanks and a solar heater: every Kathmandu roof has them.
  drum(b, [1.5, top + 1.25, 1], 0.6, 0.6, 1.1, c('#1b1d21'))
  for (const x of [1.1, 1.9]) b.box([x, top + 0.35, 1], [0.1, 0.7, 0.9], MAT.cast)
  b.box([-1.3, top + 0.55, 0.6], [1.8, 0.08, 1.3], PANE, [-0.5, 0, 0])
  b.box([-1.5, top + 1.2, -1.2], [2.1, 2.4, 1.6], wall)
  b.box([-1.5, top + 2.45, -1.2], [2.4, 0.12, 1.9], trim)
}

function newarHouse(b: Builder, v: number) {
  const wall = v % 2 ? BRICK : BRICK2
  const floors = v === 2 ? 2 : 3, w = 5.8, d = 4.4
  b.box([0, -1.2, 0], [w + 0.3, 2.4, d + 0.3], STONE)
  b.box([0, floors * 1.4, 0], [w, floors * 2.8, d], wall)
  // Brick courses
  for (let y = 0.35; y < floors * 2.8; y += 0.5) b.box([0, y, -d / 2 - 0.005], [w, 0.025, 0.01], c('#b4715a'))
  // Low carved doorway and shop posts
  b.box([0, 1.0, -d / 2 - 0.05], [1.5, 2.1, 0.12], DARKWOOD)
  b.box([0, 0.9, -d / 2 - 0.12], [0.95, 1.75, 0.04], c('#140b06'))
  b.box([0, 2.15, -d / 2 - 0.14], [2.2, 0.18, 0.2], WOOD)
  for (const x of [-2.2, 2.2]) window(b, x, 1.2, -d / 2, 0.8, 1.1, DARKWOOD)
  for (let f = 1; f < floors; f++) {
    const y = f * 2.8 + 1.35
    b.box([0, f * 2.8, -d / 2 - 0.08], [w + 0.2, 0.2, 0.22], DARKWOOD)
    // Central carved window: a wide lattice bay that leans out.
    b.box([0, y, -d / 2 - 0.16], [2.5, 1.55, 0.26], DARKWOOD)
    for (const x of [-0.8, 0, 0.8]) {
      b.box([x, y, -d / 2 - 0.3], [0.6, 1.0, 0.03], PANE)
      for (const dx of [-0.15, 0.15]) b.box([x + dx, y, -d / 2 - 0.33], [0.035, 1.0, 0.03], WOOD)
      for (const dy of [-0.25, 0, 0.25]) b.box([x, y + dy, -d / 2 - 0.33], [0.6, 0.035, 0.03], WOOD)
      b.box([x, y + 0.62, -d / 2 - 0.33], [0.72, 0.14, 0.1], WOOD)
    }
    b.box([0, y - 0.86, -d / 2 - 0.28], [2.8, 0.14, 0.5], WOOD)
    for (const x of [-2.15, 2.15]) window(b, x, y, -d / 2, 0.75, 1.05, DARKWOOD)
    for (const x of [-1.7, 1.7]) window(b, x, y, d / 2, 0.8, 1.0, DARKWOOD, 1)
  }
  const top = floors * 2.8
  for (let x = -w / 2 + 0.3; x < w / 2; x += 1.0) b.rod([x, top - 0.7, -d / 2 - 0.05], [x, top + 0.02, -d / 2 - 0.55], 0.05, WOOD)
  gable(b, top, w + 0.3, d + 0.5, 1.3, v === 3 ? SLATE : TILE)
  if (v === 1) for (let i = 0; i < 5; i++) drum(b, [-2.6 + i * 0.3, 0.2, -d / 2 - 0.5], 0.12, 0.09, 0.3, c('#a4593a'), 10)
}

function lakeHouse(b: Builder, v: number) {
  const wall = c(['#f0ece2', '#bfe0e6', '#f2d9b0', '#d7e8c8'][v])
  const floors = [3, 2, 3, 2][v], w = 6, d = 4.8
  b.box([0, -1.2, 0], [w + 0.2, 2.4, d + 0.2], STONE)
  b.box([0, floors * 1.5, 0], [w, floors * 3, d], wall)
  window(b, -1.5, 1.2, -d / 2, 2, 1.8, WHITE)
  window(b, 1.6, 1.2, -d / 2, 1.6, 1.8, WHITE)
  for (let f = 1; f < floors; f++) {
    windows(b, w, d, f * 3 + 1.4, 3, [1.3, 1.6], WHITE)
    b.box([0, f * 3, -d / 2 - 0.55], [w + 0.2, 0.14, 1.2], WHITE)
    b.box([0, f * 3 + 0.95, -d / 2 - 1.1], [w + 0.2, 0.07, 0.07], WOOD)
    for (let x = -3; x <= 3; x += 0.6) b.box([x, f * 3 + 0.5, -d / 2 - 1.1], [0.05, 0.9, 0.05], WOOD)
  }
  const top = floors * 3
  b.box([0, top + 0.1, 0], [w + 0.3, 0.2, d + 0.3], c(['#2f7f9a', '#b5452f', '#38765a', '#6b4a8a'][v]))
  for (const x of [-1.5, 1.5]) {
    b.rod([x, top + 0.2, 0], [x, top + 2.1, 0], 0.09, WOOD)
    b.add(new ConeGeometry(1.1, 0.5, 10), c(x < 0 ? '#e0533a' : '#f0b429'), [x, top + 2.1, 0])
    drum(b, [x, top + 0.85, 0], 0.5, 0.5, 0.06, WHITE, 10)
  }
}

function teraiHouse(b: Builder, v: number) {
  const wall = c(['#e8d9a8', '#cfe3ea', '#f0c9b0', '#dcd2bd'][v])
  const w = 7, d = 4.6, lift = v === 3 ? 1.4 : 0.35
  if (v === 3) for (const x of [-3.2, 0, 3.2]) for (const z of [-2, 2]) b.box([x, lift / 2 - 0.6, z], [0.24, lift + 1.2, 0.24], WOOD)
  else b.box([0, -1, 0], [w + 0.6, 2.7, d + 0.6], STONE)
  b.box([0, lift + 1.45, 0.3], [w, 2.9, d - 0.6], wall)
  for (const x of [-2.4, 2.4]) window(b, x, lift + 1.6, -d / 2 + 0.6, 1.1, 1.3, c('#2f6f6a'))
  b.box([0, lift + 1.1, -d / 2 + 0.56], [1.1, 2.2, 0.08], c('#2f6f6a'))
  for (const x of [-3.3, -1.1, 1.1, 3.3]) drum(b, [x, lift + 1.35, -d / 2 - 0.5], 0.11, 0.13, 2.7, WHITE, 8)
  b.box([0, lift + 2.75, -d / 2 - 0.1], [w + 0.5, 0.12, 1.5], v % 2 ? TIN : RUST, [0.16, 0, 0])
  if (v === 1) {
    b.box([0, lift + 3.05, 0.3], [w + 0.2, 0.25, d - 0.4], c('#b5452f'))
    b.box([1.8, lift + 3.9, 0.8], [1.6, 1.5, 1.6], wall)
  } else gable(b, lift + 2.9, w, d - 0.4, 1.4, v === 2 ? THATCH : TIN)
  // A banana plant by the wall
  for (let i = 0; i < 7; i++) b.box([w / 2 + 0.9 + Math.cos(i) * 0.5, 2 + (i % 3) * 0.2, Math.sin(i) * 0.5], [1.3, 0.04, 0.45], c('#4f8a2e'), [Math.sin(i) * 0.5, i, 0.45])
  drum(b, [w / 2 + 0.9, 1, 0], 0.08, 0.14, 2, c('#7a8a3a'), 7)
}

function hillHouse(b: Builder, v: number) {
  const low = c(['#b5693c', '#a8522f', '#c08a54', '#9c6440'][v]), high = c(['#eee6d4', '#f0e2c0', '#e9dfcb', '#d9c9a4'][v])
  const w = 5.8, d = 4.2
  b.box([0, -1.2, 0], [w + 0.4, 2.5, d + 0.4], STONE)
  b.box([0, 1.3, 0], [w, 2.6, d], low)
  b.box([0, 3.7, 0], [w, 2.2, d], high)
  b.box([0, 1.0, -d / 2 - 0.04], [1.0, 2, 0.08], DARKWOOD)
  for (const x of [-2, 2]) window(b, x, 1.35, -d / 2, 0.8, 0.9, DARKWOOD)
  for (const x of [-1.8, 0, 1.8]) window(b, x, 3.75, -d / 2, 0.75, 0.85, DARKWOOD)
  b.box([0, 2.62, -d / 2 - 0.45], [w + 0.2, 0.12, 1], WOOD)
  for (let x = -2.9; x <= 2.9; x += 0.9) b.box([x, 1.3, -d / 2 - 0.85], [0.12, 2.6, 0.12], WOOD)
  gable(b, 4.8, w, d + 0.3, 1.7, [SLATE, THATCH, TIN, RUST][v])
  for (let i = 0; i < 8; i++) b.box([-w / 2 - 0.35, 0.15 + (i % 4) * 0.2, -1 + Math.floor(i / 4) * 0.9], [0.45, 0.17, 0.8], WOOD)
  for (let i = 0; i < 4; i++) b.box([1.2 + i * 0.22, 2.35, -d / 2 - 0.12], [0.1, 0.45, 0.1], c('#d9a21b'))
}

function mountainHouse(b: Builder, v: number) {
  const wall = c(['#8d857a', '#9a8f80', '#7f7b74', '#a0927c'][v])
  const w = 6, d = 4.6
  b.box([0, -1.2, 0], [w + 0.3, 2.5, d + 0.3], STONE)
  b.box([0, 2.3, 0], [w, 4.6, d], wall)
  // Stonework
  for (let i = 0; i < 46; i++) b.box([((i * 1.37) % w) - w / 2 + 0.1, ((i * 0.93) % 4.4) + 0.2, -d / 2 - 0.012], [0.42, 0.2, 0.02], c(i % 2 ? '#736d64' : '#b0a795'))
  b.box([0, 1.0, -d / 2 - 0.05], [1, 1.9, 0.08], c('#7a2a1e'))
  const frame = c(['#2b5f8a', '#7a2a1e', '#2f6b4a', '#7a2a1e'][v])
  for (const x of [-2, 2]) window(b, x, 1.4, -d / 2, 0.6, 0.7, frame)
  for (const x of [-1.9, 0, 1.9]) window(b, x, 3.4, -d / 2, 0.8, 0.85, frame)
  b.box([0, 4.72, 0], [w + 0.5, 0.22, d + 0.5], v > 1 ? SLATE : c('#5d4730'))
  for (let x = -2.8; x <= 2.8; x += 0.28) for (const z of [-d / 2 - 0.1, d / 2 + 0.1]) b.box([x, 5.0, z], [0.2, 0.32, 0.2], WOOD)
  for (const x of [-2.7, 2.7]) {
    b.rod([x, 4.8, -1.8], [x, 7, -1.8], 0.03, DARKWOOD)
    for (let i = 0; i < 4; i++) b.box([x + 0.16, 6.85 - i * 0.3, -1.8], [0.3, 0.26, 0.01], FLAGS[i])
  }
}

function mustangHouse(b: Builder, v: number) {
  const w = 6.2, d = 5, h = v % 2 ? 3.2 : 5.4
  b.box([0, -1.2, 0], [w + 0.3, 2.5, d + 0.3], STONE)
  b.box([0, h / 2, 0], [w, h, d], v === 3 ? c('#d8c2a0') : WHITE)
  b.box([0, h + 0.12, 0], [w + 0.18, 0.28, d + 0.18], c('#8a2f22'))
  b.box([0, h + 0.33, 0], [w + 0.28, 0.14, d + 0.28], c('#2b2320'))
  // Firewood stacked round the roof edge
  for (let x = -w / 2; x <= w / 2; x += 0.22) for (const z of [-d / 2, d / 2]) b.box([x, h + 0.58, z], [0.16, 0.36, 0.3], c('#6a5238'))
  const black = c('#241c18')
  b.box([0, 0.95, -d / 2 - 0.05], [1.3, 1.95, 0.08], black)
  b.box([0, 0.9, -d / 2 - 0.1], [0.9, 1.7, 0.04], c('#8a2f22'))
  for (let f = 0; f < (h > 4 ? 2 : 1); f++) for (const x of [-2.1, 2.1]) {
    b.box([x, 1.5 + f * 2.5, -d / 2 - 0.02], [1.2, 1.3, 0.05], black)
    window(b, x, 1.45 + f * 2.5, -d / 2 - 0.02, 0.6, 0.7, c('#b0452c'))
    b.box([x, 2.25 + f * 2.5, -d / 2 - 0.2], [1.3, 0.12, 0.4], c('#8a2f22'))
  }
}

const HOUSES: Record<Style, (b: Builder, v: number) => void> = {
  city: cityHouse, newar: newarHouse, lake: lakeHouse, terai: teraiHouse, hill: hillHouse, mountain: mountainHouse, mustang: mustangHouse,
}

/** A tiered pagoda temple on a stepped plinth. */
function temple(b: Builder, v: number, style: Style) {
  if (style === 'terai') {
    // A white Mithila-style temple with domed towers.
    b.box([0, 0.3, 0], [13, 1.4, 11], WHITE)
    b.box([0, 2.8, 0.5], [10, 3.8, 7], WHITE)
    for (const x of [-4.6, -2.3, 0, 2.3, 4.6]) {
      b.box([x, 2.2, -3.05], [1.3, 2.4, 0.1], c('#c9566a'))
      b.box([x, 2.0, -3.12], [0.9, 2.0, 0.04], c('#2a1d24'))
    }
    b.box([0, 4.85, 0.5], [10.5, 0.3, 7.5], c('#c9566a'))
    for (const [x, z, s] of [[0, 0.5, 1.8], [-4.2, -2, 0.9], [4.2, -2, 0.9], [-4.2, 3, 0.9], [4.2, 3, 0.9]]) {
      drum(b, [x, 5 + s * 0.6, z], s * 0.8, s * 0.9, s * 1.2, WHITE)
      b.add(new SphereGeometry(s, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), c('#d8d0c4'), [x, 5 + s * 1.2, z])
      b.rod([x, 5 + s * 2.2, z], [x, 5 + s * 3.2, z], 0.08, GOLD)
    }
    return
  }
  const tiers = v === 0 ? 2 : 3
  for (let s = 0; s < 3; s++) b.box([0, 0.2 + s * 0.45 - (s ? 0 : 0.5), 0], [9 - s * 1.5, s ? 0.45 : 1.4, 9 - s * 1.5], s % 2 ? BRICK2 : STONE)
  let y = 1.35, w = 4.4
  for (let t = 0; t < tiers; t++) {
    const h = t ? 1.5 : 3
    b.box([0, y + h / 2, 0], [w * 0.62, h, w * 0.62], BRICK)
    for (const side of [0, 1, 2, 3]) {
      const a = (side * Math.PI) / 2, sx = Math.sin(a), sz = Math.cos(a)
      b.box([sx * w * 0.32, y + h / 2, sz * w * 0.32], [side % 2 ? 0.1 : w * 0.3, h * 0.6, side % 2 ? w * 0.3 : 0.1], t ? PANE : DARKWOOD)
    }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.rod([sx * w * 0.3, y + h * 0.35, sz * w * 0.3], [sx * w * 0.6, y + h, sz * w * 0.6], 0.06, WOOD)
    y += h
    hipRoof(b, y, w * 1.45, t === tiers - 1 ? 1.7 : 1.0, t === tiers - 1 && v === 1 ? GOLD : TILE)
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box([sx * w * 0.72, y - 0.2, sz * w * 0.72], [0.14, 0.28, 0.14], GOLD)
    y += 0.55
    w *= 0.74
  }
  drum(b, [0, y + 1.35, 0], 0.28, 0.45, 0.3, GOLD)
  b.add(new SphereGeometry(0.28, 12, 8), GOLD, [0, y + 1.75, 0])
  b.add(new ConeGeometry(0.14, 0.8, 8), GOLD, [0, y + 2.35, 0])
  for (const x of [-1.2, 1.2]) {
    // Stone guardian lions by the steps
    b.box([x, 1.25, -3.4], [0.55, 0.5, 0.7], STONE)
    b.box([x, 1.75, -3.6], [0.4, 0.55, 0.38], STONE)
  }
}

function stupa(b: Builder) {
  for (let s = 0; s < 3; s++) b.box([0, 0.3 + s * 0.8 - (s ? 0 : 0.4), 0], [15 - s * 2.4, s ? 0.8 : 1.6, 15 - s * 2.4], WHITE)
  drum(b, [0, 2.6, 0], 5.3, 5.5, 0.8, WHITE, 28)
  b.add(new SphereGeometry(5.1, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2), WHITE, [0, 3, 0], [0, 0, 0], [1, 0.72, 1])
  b.box([0, 7.4, 0], [2.6, 1.8, 2.6], GOLD)
  // The painted eyes, on all four sides
  for (let side = 0; side < 4; side++) {
    const a = (side * Math.PI) / 2
    for (const off of [-0.55, 0.55]) {
      const x = Math.sin(a) * 1.32 + Math.cos(a) * off, z = Math.cos(a) * 1.32 - Math.sin(a) * off
      b.box([x, 7.55, z], [side % 2 ? 0.04 : 0.7, 0.3, side % 2 ? 0.7 : 0.04], WHITE)
      b.box([x + Math.sin(a) * 0.03, 7.55, z + Math.cos(a) * 0.03], [side % 2 ? 0.04 : 0.24, 0.24, side % 2 ? 0.24 : 0.04], c('#14367a'))
    }
  }
  for (let i = 0; i < 13; i++) b.box([0, 8.45 + i * 0.3, 0], [2.3 - i * 0.14, 0.2, 2.3 - i * 0.14], GOLD)
  b.add(new ConeGeometry(0.7, 0.8, 12), GOLD, [0, 12.9, 0])
  b.add(new SphereGeometry(0.28, 10, 8), GOLD, [0, 13.5, 0])
  for (const [x, z] of [[-9, -9], [9, -9], [-9, 9], [9, 9]]) {
    b.rod([x, -0.5, z], [x, 3, z], 0.07, DARKWOOD)
    flagString(b, [0, 12.4, 0], [x, 3, z], 26)
  }
}

function tower(b: Builder) {
  b.box([0, 0.2, 0], [7, 1.4, 7], STONE)
  drum(b, [0, 11, 0], 1.7, 2.1, 20, WHITE, 18)
  for (let y = 4; y < 20; y += 4) window(b, 0, y, -2.0 + y * 0.018, 0.6, 1.1, DARKWOOD)
  drum(b, [0, 21.1, 0], 2.8, 2.2, 0.5, WHITE, 18)
  for (let i = 0; i < 18; i++) b.box([Math.cos(i * 0.349) * 2.65, 21.8, Math.sin(i * 0.349) * 2.65], [0.09, 1, 0.09], DARKWOOD)
  drum(b, [0, 22.6, 0], 1.3, 1.4, 2.6, WHITE, 14)
  b.add(new SphereGeometry(1.45, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), c('#3c7f86'), [0, 23.9, 0])
  b.rod([0, 25.2, 0], [0, 28, 0], 0.09, GOLD)
}

/** A long brick palace with rows of carved windows and a golden gate. */
function palace(b: Builder) {
  const w = 17, d = 6
  b.box([0, -0.5, 0], [w + 1, 2, d + 1], STONE)
  b.box([0, 4.3, 0], [w, 7.6, d], BRICK)
  for (let f = 0; f < 3; f++) for (let x = -7.2; x <= 7.3; x += 2.4) {
    if (f === 0 && Math.abs(x) < 2) continue
    window(b, x, 1.9 + f * 2.4, -d / 2, f === 2 ? 1.5 : 0.95, 1.1, DARKWOOD)
  }
  for (const y of [3.2, 5.6]) b.box([0, y, -d / 2 - 0.08], [w + 0.2, 0.2, 0.24], DARKWOOD)
  b.box([0, 1.9, -d / 2 - 0.12], [2.8, 3, 0.2], GOLD)
  b.box([0, 1.6, -d / 2 - 0.24], [1.5, 2.4, 0.05], c('#1a0f08'))
  b.add(new CylinderGeometry(1.4, 1.4, 0.2, 14, 1, false, -Math.PI / 2, Math.PI), GOLD, [0, 3.4, -d / 2 - 0.15], [Math.PI / 2, 0, 0])
  gable(b, 8.1, w, d + 0.8, 1.9, TILE)
  for (const x of [-5, 0, 5]) b.add(new ConeGeometry(0.2, 0.9, 8), GOLD, [x, 10.5, 0])
}

function monastery(b: Builder) {
  const red = c('#8f2f24'), ochre = c('#c9902e')
  b.box([0, -0.4, 0], [15, 1.8, 11], WHITE)
  b.box([0, 3.3, 0.5], [12, 5.6, 8], red)
  b.box([0, 6.35, 0.5], [12.4, 0.5, 8.4], c('#2b1d18'))
  b.box([0, 6.75, 0.5], [12.8, 0.3, 8.8], ochre)
  for (const x of [-4.4, -1.6, 1.6, 4.4]) {
    drum(b, [x, 2.4, -4.3], 0.2, 0.24, 3.8, ochre, 10)
    window(b, x, 4.9, -3.5, 1.1, 0.9, ochre)
  }
  b.box([0, 4.35, -4.2], [10.5, 0.25, 1.6], ochre)
  b.box([0, 2.1, -3.56], [2.2, 3, 0.1], c('#3a1a12'))
  b.box([0, 8.2, 0.5], [5.5, 2.6, 4], red)
  hipRoof(b, 9.5, 7.4, 1.8, GOLD)
  b.add(new ConeGeometry(0.3, 1.2, 8), GOLD, [0, 11.8, 0.5])
  // The dharma wheel between two deer
  b.add(new CylinderGeometry(0.6, 0.6, 0.12, 18), GOLD, [0, 7.4, -3.7], [Math.PI / 2, 0, 0])
  for (const x of [-1.1, 1.1]) b.box([x, 7.15, -3.7], [0.5, 0.5, 0.18], GOLD)
}

function chorten(b: Builder) {
  b.box([0, -0.2, 0], [3.6, 1.6, 3.6], STONE)
  b.box([0, 1.1, 0], [2.8, 1, 2.8], WHITE)
  b.box([0, 1.75, 0], [3.1, 0.3, 3.1], c('#a8382a'))
  b.box([0, 2.15, 0], [2.3, 0.5, 2.3], WHITE)
  b.add(new SphereGeometry(1.05, 14, 10), WHITE, [0, 2.95, 0], [0, 0, 0], [1, 0.9, 1])
  b.box([0, 4.05, 0], [0.9, 0.5, 0.9], c('#c9902e'))
  for (let i = 0; i < 7; i++) b.box([0, 4.4 + i * 0.2, 0], [0.8 - i * 0.09, 0.13, 0.8 - i * 0.09], GOLD)
}

/** Janaki Mandir: a white arcaded palace with painted bands, domed towers and a great central dome. */
function janaki(b: Builder) {
  const pink = c('#d98a9a'), trim = c('#2f7f8a'), dome = (x: number, y: number, z: number, s: number) => {
    drum(b, [x, y + s * 0.5, z], s * 0.85, s * 0.85, s, WHITE, 10)
    b.add(new SphereGeometry(s, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), c('#e9e2d6'), [x, y + s, z], [0, 0, 0], [1, 1.15, 1])
    b.rod([x, y + s * 2.1, z], [x, y + s * 3, z], 0.07, GOLD)
  }
  b.box([0, -0.4, 0], [20, 1.6, 12], WHITE)
  for (const [y, w] of [[2.3, 18], [5.6, 15]]) {
    b.box([0, y, 0.6], [w, 3.2, 8], WHITE)
    b.box([0, y + 1.75, 0.6], [w + 0.4, 0.3, 8.4], pink)
    for (let x = -w / 2 + 1; x < w / 2; x += 1.7) {
      b.box([x, y - 0.35, -3.42], [0.95, 1.8, 0.08], trim)
      b.add(new SphereGeometry(0.48, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), pink, [x, y + 0.55, -3.42], [0, 0, 0], [1, 1, 0.15])
    }
  }
  for (const x of [-8.2, 8.2]) { b.box([x, 6.6, 0.6], [2.6, 4.6, 2.6], WHITE); dome(x, 8.9, 0.6, 1.3) }
  for (const x of [-4, 4]) dome(x, 7.4, -1.6, 0.9)
  b.box([0, 8.6, 0.6], [6, 2.8, 6], WHITE)
  dome(0, 10, 0.6, 2.9)
}

/** Maya Devi temple at Lumbini: the white shrine with its gilded cap, the Ashoka pillar and sacred pool. */
function mayadevi(b: Builder) {
  b.box([0, -0.35, 0], [18, 1.2, 16], c('#b8a58c'))
  b.box([0, 2.3, 2], [9, 4, 8], WHITE)
  b.box([0, 4.5, 2], [9.4, 0.4, 8.4], c('#cfc6b4'))
  b.box([0, 6, 2], [3.2, 2.6, 3.2], WHITE)
  hipRoof(b, 7.3, 4, 1.6, GOLD)
  b.add(new ConeGeometry(0.35, 1.6, 10), GOLD, [0, 9.6, 2])
  b.box([0, 1.6, -2.05], [1.8, 2.6, 0.1], c('#2a1d14'))
  drum(b, [-6, 3.2, -3], 0.32, 0.4, 6, c('#c9a77c'), 14)
  b.box([0, 0.3, -5.6], [9, 0.1, 3.4], c('#2f6f78'))
  for (const [x, z, w, d] of [[0, -3.8, 9.6, 0.4], [0, -7.4, 9.6, 0.4], [-4.7, -5.6, 0.4, 4], [4.7, -5.6, 0.4, 4]]) b.box([x, 0.45, z], [w, 0.5, d], BRICK)
  for (const x of [-7.5, 7.5]) flagString(b, [0, 8.8, 2], [x, 0.5, -6], 22)
}

function elephant(b: Builder) {
  const skin = c('#7b746e'), dark = c('#5f5853')
  b.add(new SphereGeometry(1, 16, 12), skin, [0, 2.05, 0.2], [0, 0, 0], [1.05, 1.05, 1.55])
  for (const x of [-0.6, 0.6]) for (const z of [-0.7, 1.15]) drum(b, [x, 0.75, z], 0.3, 0.34, 1.6, skin, 10)
  b.add(new SphereGeometry(0.72, 14, 10), skin, [0, 2.45, -1.45], [0, 0, 0], [1, 1.05, 0.9])
  for (const s of [-1, 1]) {
    b.add(new SphereGeometry(0.7, 12, 8), dark, [s * 0.85, 2.4, -1.15], [0, s * 0.5, 0], [0.9, 1.15, 0.12])
    b.rod([s * 0.28, 1.95, -1.95], [s * 0.34, 1.55, -2.55], 0.07, c('#e9e2cc'))
    b.add(new SphereGeometry(0.07, 8, 6), c('#14100c'), [s * 0.36, 2.6, -2.06])
  }
  const trunk: [number, number, number][] = [[0, 2.3, -2.0], [0, 1.7, -2.35], [0, 1.0, -2.4], [0, 0.55, -2.15]]
  for (let i = 0; i < 3; i++) b.rod(trunk[i], trunk[i + 1], 0.24 - i * 0.05, skin)
  b.rod([0, 2.4, 1.7], [0, 1.5, 2.05], 0.07, dark)
  b.box([0, 3.12, 0.2], [1.5, 0.12, 1.7], c('#b3282d'))
}

/** A bed of clipped tea bushes. */
function tea(b: Builder) {
  for (let row = -1.5; row <= 1.5; row++) for (let x = -4.5; x <= 4.5; x += 0.9) {
    b.add(new SphereGeometry(0.62, 8, 6), c((x * 10 + row * 7) % 2 > 0 ? '#3f7a34' : '#4c8a3c'), [x, 0.28, row * 2], [0, 0, 0], [1, 0.75, 1.1])
  }
}

function flags(b: Builder) {
  for (const x of [-4, 4]) b.rod([x, -1, 0], [x, 4.4, 0], 0.06, DARKWOOD)
  flagString(b, [-4, 4.3, 0], [4, 4.3, 0], 22)
  flagString(b, [-4, 3.6, 0], [4, 3.2, 0], 20)
}

export function buildBuilding(style: Style, kind: BuildingKind, variant: number, form: Form | null = null): Group {
  const b = new Builder()
  if (kind === 'house' && form) buildHome(b, form, variant)
  else if (kind === 'house') { HOUSES[style](b, variant); trimmings(b, variant) }
  else if (kind === 'temple') temple(b, variant % 3, style)
  else ({ stupa, tower, palace, monastery, chorten, flags, janaki, mayadevi, elephant, tea })[kind](b)
  return b.build()
}

/** Collision boxes as [centre height, half width, half height, half depth]. */
export function footprint(b: Building): [number, number, number, number] | null {
  // As tall as the house looks, so the camera does not peer through the upper floors.
  const tall = b.style === 'city' ? 6 : b.style === 'newar' || b.style === 'lake' ? 4.5 : 3
  const form = formOf(b)
  if (form) return [form === 'ruin' || form === 'cabin' ? 2 : 3, 2.8, form === 'ruin' || form === 'cabin' ? 2 : 3, 2.3]
  if (b.kind === 'house') return [tall, b.style === 'terai' ? 3.5 : 2.9, tall, b.style === 'newar' ? 2.2 : 2.4]
  return { temple: [2, 3.6, 2, 3.6], stupa: [2, 7, 2, 7], tower: [6, 2.1, 6, 2.1], palace: [4, 8.5, 4, 3], monastery: [3, 6, 3, 4.5], chorten: [1.5, 1.6, 1.5, 1.6], flags: null, janaki: [5, 9, 5, 5], mayadevi: [3, 6, 3, 5], elephant: [1.6, 1.1, 1.6, 2], tea: null }[b.kind] as [number, number, number, number] | null
}

/** A street lamp for town streets. */
export function lamp(): Group {
  const b = new Builder()
  b.add(new CylinderGeometry(0.05, 0.08, 4.2, 8), MAT.cast, [0, 2.1, 0])
  b.add(new BoxGeometry(0.06, 0.06, 0.8), MAT.cast, [0, 4.2, -0.35])
  b.box([0, 4.14, -0.72], [0.2, 0.1, 0.3], GLOW)
  return b.build()
}

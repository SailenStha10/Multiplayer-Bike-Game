import { snowy } from './snow'
import { matt, raised, translucent, weathered, windy } from './shading'
import {
  Color, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2, CanvasTexture, type Texture,
} from 'three'

export const textures = new TextureLoader()
export function tex(name: string, color: boolean, repeat = 1): Texture {
  const t = textures.load(`/assets/tex/${name}.webp`)
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(repeat, repeat)
  t.anisotropy = 16
  if (color) t.colorSpace = SRGBColorSpace
  return t
}

/**
 * A spray of leaves on twigs; `shape` is leaf half-length and half-width. Each leaf comes to a point,
 * folds along its midrib so that one half is darker, and lies over the shade of those behind it.
 */
function leafTexture(hues: string[], shape: [number, number] = [11, 5], count = 120, flower = '') {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const g = canvas.getContext('2d')!
  g.scale(2, 2)
  const rand = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
  // Twigs fork outward from the middle; leaves grow along them.
  const twigs: [number, number, number][] = []
  g.lineCap = 'round'
  for (let i = 0; i < 9; i++) {
    let x = 128, y = 128, way = i * 0.7 + rand(i, 40) * 0.4
    for (let k = 0; k < 9; k++) {
      const u = x + Math.cos(way) * 12.5, v = y + Math.sin(way) * 12.5
      g.strokeStyle = '#4d402c'; g.lineWidth = 2.8 * (1 - k / 11)
      g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke()
      x = u; y = v; way += (rand(i, k + 41) - 0.5) * 0.5
      twigs.push([x, y, way])
    }
  }
  const [long, wide] = shape
  const outline = (l: number, w: number) => { g.beginPath(); g.moveTo(-l, 0); g.bezierCurveTo(-l * 0.5, -w * 1.25, l * 0.35, -w * 1.1, l, 0); g.bezierCurveTo(l * 0.35, w * 1.1, -l * 0.5, w * 1.25, -l, 0) }
  for (let i = 0; i < count; i++) {
    const [tx, ty, way] = twigs[Math.floor(rand(i, 2) * twigs.length)], side = i % 2 ? 1 : -1, l = long * (0.7 + rand(i, 4) * 0.55), w = wide * (0.8 + rand(i, 5) * 0.4)
    const a = way + side * (0.5 + rand(i, 3) * 0.75), off = l + rand(i, 1) * 9
    g.save()
    g.translate(tx + Math.cos(a) * off, ty + Math.sin(a) * off)
    g.rotate(a)
    // Back leaves first and darker, front leaves last and lighter.
    const depth = 0.76 + 0.24 * (i / count)
    g.fillStyle = 'rgba(20,28,12,0.35)'; g.save(); g.translate(0.8, 1.4); outline(l, w); g.fill(); g.restore()
    g.fillStyle = hues[i % hues.length]; outline(l, w); g.fill()
    g.save(); g.clip()
    g.fillStyle = `rgba(14,22,8,${(1 - depth) * 0.95})`; g.fillRect(-l, -w * 1.3, l * 2, w * 2.6)
    g.fillStyle = 'rgba(12,20,8,0.17)'; g.fillRect(-l, 0, l * 2, w * 1.3)
    g.strokeStyle = 'rgba(236,240,200,0.2)'; g.lineWidth = 0.7
    g.beginPath(); g.moveTo(-l, 0); g.lineTo(l * 0.9, 0); g.stroke()
    if (w > 4) { g.lineWidth = 0.4; for (let k = -2; k < 3; k++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(k * l * 0.28, 0); g.lineTo(k * l * 0.28 + l * 0.25, s * w); g.stroke() } }
    g.restore()
    g.restore()
  }
  if (flower) for (let i = 0; i < 90; i++) {
    const a = rand(i, 7) * 6.283, r = Math.sqrt(rand(i, 8)) * 85, c = Math.floor(i / 9)
    g.fillStyle = i % 3 ? flower : '#e8546a'
    g.beginPath()
    g.arc(128 + Math.cos(c * 2.4) * 58 + Math.cos(a) * r * 0.2, 128 + Math.sin(c * 2.4) * 58 + Math.sin(a) * r * 0.2, 6, 0, Math.PI * 2)
    g.fill()
  }
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 4
  return t
}

/** A pine bough of needles. */
function bladeTexture(hues: string[]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')!
  const rand = (i: number, k: number) => { const s = Math.sin(i * 91.3 + k * 47.9) * 43758.5453; return s - Math.floor(s) }
  for (let i = 0; i < 420; i++) {
    g.strokeStyle = hues[i % hues.length]
    g.beginPath()
    // Needles fan out from a stem running across the card.
    const x = 16 + rand(i, 1) * 224, side = i % 2 ? 1 : -1, long = (30 + rand(i, 2) * 55) * (1 - x / 330)
    g.lineWidth = 3
    g.moveTo(x, 128)
    g.lineTo(x + long * 0.7, 128 + side * long)
    g.stroke()
  }
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  return t
}

/** Blends dry ground, cliff rock and farm soil using the splat map stored in the vertex colours. */
function terrainMaterial(normalMaps: boolean, tinted = false) {
  const material = new MeshStandardMaterial({ roughness: 0.95, metalness: 0 })
  const uniforms = {
    tGround: { value: tex('ground_diff', true) }, tCliff: { value: tex('cliff_diff', true) }, tField: { value: tex('field_diff', true) },
    tGrass: { value: tex('grass_diff', true) },
    tPaving: { value: tex('paving_diff', true) }, nPaving: { value: tex('paving_nor', false) },
    tGravel: { value: tex('gravel_diff', true) }, nGround: { value: tex('ground_nor', false) }, nCliff: { value: tex('cliff_nor', false) },
  }
  material.defines = { ...(normalMaps ? { DETAIL_NORMALS: '' } : {}), ...(tinted ? { USE_TINT: '' } : {}) }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 color;\n#ifdef USE_TINT\nattribute vec3 tint;\nvarying vec3 vTint;\n#endif\nvarying vec3 vSplat;\nvarying vec3 vWorld;\nvarying vec3 vWorldN;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_TINT\nvTint = tint;\n#endif\nvSplat = color;\nvWorld = (modelMatrix * vec4(position, 1.0)).xyz;\nvWorldN = normalize(mat3(modelMatrix) * normal);')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform sampler2D tGround, tCliff, tField, tGravel, tPaving, tGrass, nGround, nCliff, nPaving;
varying vec3 vSplat; varying vec3 vWorld; varying vec3 vWorldN;
#ifdef USE_TINT
varying vec3 vTint;
#endif
vec3 cliffSample(sampler2D t) {
  vec3 w = abs(vWorldN);
  return mix(texture2D(t, vWorld.zy / 9.0).rgb, texture2D(t, vWorld.xy / 9.0).rgb, w.z / (w.x + w.z + 0.001));
}`)
      .replace('#include <map_fragment>', `
// Two scales of the same texture hide the repetition.
vec3 ground = texture2D(tGround, vWorld.xz / 6.0).rgb * (0.55 + 1.6 * texture2D(tGround, vWorld.xz / 67.0).r);
#ifdef USE_TINT
ground *= vTint;
#else
ground *= vec3(1.12, 1.02, 0.86);
#endif
// Fine grain underfoot, and broad lighter and darker patches across the hillsides.
ground *= mix(1.0, 0.45 + 2.2 * texture2D(tGround, vWorld.xz / 1.3).g, 1.0 - smoothstep(8.0, 45.0, length(vWorld - cameraPosition)));
float patches = texture2D(tCliff, vWorld.xz / 140.0).r + texture2D(tGround, vWorld.xz / 29.0).g;
ground *= 0.7 + patches * 0.85;
#ifdef USE_TINT
{
  // Where the land is meant to be green it is grass, thinner at its edges and worn through in places.
  float lush = clamp((vTint.g - vTint.r - 0.1) * 4.2, 0.0, 1.0);
  float worn = texture2D(tGround, vWorld.xz / 13.0).g * 1.5 + texture2D(tCliff, vWorld.xz / 47.0).r * 0.7;
  lush = smoothstep(0.32, 0.62, lush * 1.25 - worn * 0.42);
  // Close by its blades; further off broad strokes, so it never shows a grid.
  vec3 near = texture2D(tGrass, vWorld.xz / 2.6).rgb, wide = texture2D(tGrass, vWorld.xz / 17.0).rgb;
  vec3 grass = mix(near, wide, smoothstep(12.0, 70.0, length(vWorld - cameraPosition)) * 0.65) * (0.62 + patches * 0.75);
  // Drier here, fresher there.
  grass *= mix(vec3(0.6, 0.66, 0.6), vec3(0.88, 0.76, 0.6), smoothstep(0.25, 0.7, texture2D(tCliff, vWorld.xz / 83.0).g));
  ground = mix(ground, grass * (0.6 + 0.5 * vTint.g), lush);
}
#endif
vec3 ground2 = mix(ground, texture2D(tField, vWorld.xz / 5.0).rgb * vec3(1.05, 0.98, 0.7), vSplat.r);
float paved = 0.0;
#ifdef USE_TINT
// Open-world splat: blue 1 is a paved town square, 0.5 river shingle.
ground2 = mix(ground2, texture2D(tGravel, vWorld.xz / 4.0).rgb * vec3(1.05, 1.05, 1.02), min(1.0, vSplat.b * 2.0));
paved = smoothstep(0.7, 0.95, vSplat.b);
ground2 = mix(ground2, texture2D(tPaving, vWorld.xz / 3.2).rgb * (0.85 + 0.6 * texture2D(tGround, vWorld.xz / 41.0).r), paved);
#else
ground2 = mix(ground2, texture2D(tGravel, vWorld.xz / 4.0).rgb * vec3(1.05, 1.05, 1.02), vSplat.b);
#endif
diffuseColor.rgb = mix(ground2, cliffSample(tCliff) * vec3(1.1, 0.98, 0.86), vSplat.g);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef DETAIL_NORMALS
{
  vec2 bump = mix(texture2D(nGround, vWorld.xz / 6.0).xy, texture2D(nCliff, vWorld.xz / 9.0).xy, vSplat.g) * 2.0 - 1.0;
  #ifdef USE_TINT
  bump = mix(bump, texture2D(nPaving, vWorld.xz / 3.2).xy * 2.0 - 1.0, smoothstep(0.7, 0.95, vSplat.b));
  #endif
  normal = normalize(normal + mat3(viewMatrix) * vec3(bump.x, 0.0, -bump.y) * 0.8);
}
#endif`)
  }
  material.customProgramCacheKey = () => `terrain${normalMaps}${tinted}`
  return material
}

function makeMaterials(normalMaps: boolean) {
  const surface = (name: string, params = {}) =>
    new MeshStandardMaterial({ map: tex(`${name}_diff`, true), normalMap: normalMaps ? tex(`${name}_nor`, false) : null, roughness: 0.92, ...params })
  const made = {
    terrain: terrainMaterial(normalMaps),
    hills: snowy(terrainMaterial(normalMaps, true), 1),
    asphalt: surface('asphalt', { color: new Color('#b8bcc2'), roughness: 0.85, side: DoubleSide }),
    gravel: surface('gravel', { color: new Color('#e2d3bd'), side: DoubleSide }),
    shoulder: surface('gravel', { color: new Color('#b7a58a'), side: DoubleSide }),
    paint: new MeshStandardMaterial({ color: '#e8e2cc', roughness: 0.7, side: DoubleSide }),
    yellow: new MeshStandardMaterial({ color: '#d9a21b', roughness: 0.7, side: DoubleSide }),
    brickroad: surface('brick', { color: new Color('#d8b4a0'), side: DoubleSide }),
    cobble: surface('paving', { color: new Color('#c4bfb6'), side: DoubleSide }),
    concrete: surface('wall', { color: new Color('#b9b5ab'), side: DoubleSide }),
    footpath: surface('paving', { color: new Color('#d9cfc2'), side: DoubleSide }),
    rock: surface('cliff', { color: new Color('#d3d2ac'), side: DoubleSide, flatShading: true }),
    lining: surface('wall', { color: new Color('#8f8c86'), side: DoubleSide, emissive: new Color('#3a3226') }),
    rails: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: DoubleSide }),
    water: new MeshStandardMaterial({ color: '#566f6c', roughness: 0.16, metalness: 0.3, normalMap: tex('gravel_nor', false), normalScale: new Vector2(0.25, 0.25), side: DoubleSide }),
    walls: new MeshStandardMaterial({ map: tex('wall_diff', true), normalMap: normalMaps ? tex('wall_nor', false) : null, vertexColors: true, roughness: 0.95, side: DoubleSide }),
    trim: new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide }),
    far: new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: false }),
    leaf: new MeshStandardMaterial({ map: leafTexture(['#5f8040', '#6d9048', '#547539', '#7f9c54', '#678644'], [11, 5], 210), alphaTest: 0.4, side: DoubleSide, roughness: 1 }),
    needle: new MeshStandardMaterial({ map: bladeTexture(['#27482c', '#33573a', '#3d6440']), alphaTest: 0.35, side: DoubleSide, roughness: 0.92 }),
    bark: new MeshStandardMaterial({ map: tex('cliff_diff', true), normalMap: normalMaps ? tex('cliff_nor', false) : null, color: '#8a7c6a', roughness: 1 }),
    cane: new MeshStandardMaterial({ map: tex('cliff_diff', true), color: '#a9c25a', roughness: 0.6 }),
    apple: new MeshStandardMaterial({ map: leafTexture(['#7d7a34', '#8f8a3a', '#a07c2c', '#666a30']), alphaTest: 0.4, side: DoubleSide, roughness: 0.92 }),
    poplar: new MeshStandardMaterial({ map: leafTexture(['#c99a2e', '#d8ae3c', '#a87a22', '#8a8a34'], [9, 7]), alphaTest: 0.4, side: DoubleSide, roughness: 0.92 }),
    shrub: new MeshStandardMaterial({ map: leafTexture(['#66733f', '#7b8150', '#526436', '#8f8a5c'], [10, 5], 190), alphaTest: 0.4, side: DoubleSide, roughness: 0.92 }),
    gurans: new MeshStandardMaterial({ map: leafTexture(['#2f5230', '#3d6438', '#28482a'], [14, 5], 110, '#c4162f'), alphaTest: 0.4, side: DoubleSide, roughness: 0.92 }),
    bamboo: new MeshStandardMaterial({ map: leafTexture(['#6c8a40', '#7d9a4c', '#5a7836'], [19, 3], 130), alphaTest: 0.35, side: DoubleSide, roughness: 0.92 }),
    // Every blade is a shape of its own (plants.ts), dark at the root and paler at the tip.
    grass: new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.85 }),
    // Spring: cherry in pink, jacaranda in violet, bougainvillea over walls and yards.
    blossom: new MeshStandardMaterial({ map: leafTexture(['#f0c8d4', '#f7dfe5', '#e8b2c3', '#fbf0f1', '#f4d3dc'], [6, 4.6], 300), alphaTest: 0.4, side: DoubleSide, roughness: 0.9 }),
    jacaranda: new MeshStandardMaterial({ map: leafTexture(['#a096c6', '#b5abd6', '#8c81b4', '#c4bcdf', '#a89ed0', '#7a8f64'], [7, 4.4], 280), alphaTest: 0.4, side: DoubleSide, roughness: 0.9 }),
    bougain: new MeshStandardMaterial({ map: leafTexture(['#b53a74', '#c75690', '#9c2f62', '#48693a', '#567843'], [8, 5.6], 210), alphaTest: 0.4, side: DoubleSide, roughness: 0.9 }),
  }
  // Sunlight comes through leaves and grass; roads and walls are worn in patches; joints sit low.
  for (const m of [made.leaf, made.apple, made.poplar, made.shrub, made.bamboo, made.gurans, made.grass]) translucent(m, '#c4d088', 0.2)
  translucent(made.needle, '#b4c080', 0.15)
  translucent(made.blossom, '#f0ccd4', 0.2)
  translucent(made.jacaranda, '#b4a8d8', 0.2)
  translucent(made.bougain, '#e08ab0', 0.2)
  // Calm and matt, shaded into the crown (plants.ts darkens the inner leaves), and moved by the wind.
  for (const m of [made.leaf, made.apple, made.poplar, made.bamboo, made.gurans, made.needle, made.blossom, made.jacaranda, made.shrub, made.bougain]) {
    m.vertexColors = true
    m.envMapIntensity = 0.9
    matt(m)
    windy(m, 0.0052, 0.016)
  }
  matt(made.grass)
  windy(made.grass, 0.9, 0.004)
  // The wood bends with them.
  for (const m of [made.bark, made.cane]) windy(m, 0.0052)
  for (const m of [made.asphalt, made.concrete, made.walls, made.footpath]) weathered(m, m === made.asphalt ? 0.4 : 0.25)
  if (normalMaps) for (const m of [made.brickroad, made.cobble, made.footpath]) raised(m, 0.018)
  return made
}

export type Materials = ReturnType<typeof makeMaterials>
const cache = new Map<boolean, Materials>()
export function materials(normalMaps: boolean): Materials {
  if (!cache.has(normalMaps)) {
    const made = makeMaterials(normalMaps)
    // Traffic keeps a road half clear; verges, roofs and trees hold more.
    for (const [list, amount, flat] of [
      [[made.asphalt, made.gravel, made.brickroad, made.cobble, made.concrete], 0.45, 1],
      [[made.shoulder, made.footpath, made.rock], 0.85, 1],
      [[made.leaf, made.needle, made.apple, made.poplar, made.shrub, made.bamboo, made.gurans, made.grass, made.blossom, made.jacaranda, made.bougain, made.bark, made.cane], 0.7, 0],
    ] as const) for (const m of list) snowy(m, amount, flat)
    cache.set(normalMaps, made)
  }
  return cache.get(normalMaps)!
}

/** Flat world-space texture coordinates for geometry that ships without any. */
export function planarUv(geometry: import('three').BufferGeometry, scale: number, wall = false) {
  const p = geometry.getAttribute('position')
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    uv[i * 2] = (wall ? p.getX(i) + p.getZ(i) : p.getX(i)) / scale
    uv[i * 2 + 1] = (wall ? p.getY(i) : p.getZ(i)) / scale
  }
  geometry.setAttribute('uv', new (p.constructor as typeof import('three').BufferAttribute)(uv, 2))
}

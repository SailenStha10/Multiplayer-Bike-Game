import {
  Color, DoubleSide, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2, CanvasTexture, type Texture,
} from 'three'

export const textures = new TextureLoader()
export function tex(name: string, color: boolean, repeat = 1): Texture {
  const t = textures.load(`/assets/tex/${name}.webp`)
  t.wrapS = t.wrapT = RepeatWrapping
  t.repeat.set(repeat, repeat)
  t.anisotropy = 8
  if (color) t.colorSpace = SRGBColorSpace
  return t
}

function leafTexture(hues: string[]) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')!
  for (let i = 0; i < 150; i++) {
    // Scattered, not spiralled: two unrelated sines stand in for random numbers.
    const a = i * 2.39996 + Math.sin(i * 91.7) * 3, r = Math.sqrt(Math.abs(Math.sin(i * 47.3))) * 54
    g.save()
    g.translate(64 + Math.cos(a) * r, 64 + Math.sin(a) * r)
    g.rotate(a * 3)
    g.fillStyle = hues[i % hues.length]
    g.beginPath()
    g.ellipse(0, 0, 9, 4, 0, 0, Math.PI * 2)
    g.fill()
    g.restore()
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
uniform sampler2D tGround, tCliff, tField, tGravel, tPaving, nGround, nCliff, nPaving;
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
  return {
    terrain: terrainMaterial(normalMaps),
    hills: terrainMaterial(normalMaps, true),
    asphalt: surface('asphalt', { color: new Color('#b8bcc2'), roughness: 0.85, side: DoubleSide }),
    gravel: surface('gravel', { color: new Color('#e2d3bd'), side: DoubleSide }),
    shoulder: surface('gravel', { color: new Color('#b7a58a'), side: DoubleSide }),
    paint: new MeshStandardMaterial({ color: '#e8e2cc', roughness: 0.7, side: DoubleSide }),
    rails: new MeshStandardMaterial({ vertexColors: true, roughness: 0.6, side: DoubleSide }),
    water: new MeshStandardMaterial({ color: '#566f6c', roughness: 0.16, metalness: 0.3, normalMap: tex('gravel_nor', false), normalScale: new Vector2(0.25, 0.25), side: DoubleSide }),
    walls: new MeshStandardMaterial({ map: tex('wall_diff', true), normalMap: normalMaps ? tex('wall_nor', false) : null, vertexColors: true, roughness: 0.95, side: DoubleSide }),
    trim: new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: DoubleSide }),
    far: new MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: false }),
    leaf: new MeshStandardMaterial({ map: leafTexture(['#3f6b2c', '#507d34', '#345a28', '#648a3a']), alphaTest: 0.5, side: DoubleSide, roughness: 0.9 }),
    needle: new MeshStandardMaterial({ color: '#2f5236', side: DoubleSide, roughness: 1, flatShading: true }),
    bark: new MeshStandardMaterial({ color: '#6b5640', roughness: 1 }),
    apple: new MeshStandardMaterial({ map: leafTexture(['#7d7a34', '#8f8a3a', '#a07c2c', '#666a30']), alphaTest: 0.5, side: DoubleSide, roughness: 0.9 }),
    poplar: new MeshStandardMaterial({ map: leafTexture(['#c99a2e', '#d8ae3c', '#a87a22', '#8a8a34']), alphaTest: 0.5, side: DoubleSide, roughness: 0.9 }),
    shrub: new MeshStandardMaterial({ map: leafTexture(['#8a8153', '#9a8a58', '#6f7048', '#a99a66']), alphaTest: 0.5, side: DoubleSide, roughness: 1 }),
  }
}

export type Materials = ReturnType<typeof makeMaterials>
const cache = new Map<boolean, Materials>()
export function materials(normalMaps: boolean): Materials {
  if (!cache.has(normalMaps)) cache.set(normalMaps, makeMaterials(normalMaps))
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

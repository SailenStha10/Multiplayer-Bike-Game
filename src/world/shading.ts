// Extra touches added to standard materials: light passing through leaves and skin, roughness that
// varies from patch to patch, and bricks and stones that stand out from their mortar.
import { Color, DataTexture, LinearFilter, RedFormat, RepeatWrapping, Vector3, type MeshStandardMaterial } from 'three'

/** Set every frame by the sky, for everything that glows against the sun. */
export const SUN = { view: { value: new Vector3(0, 1, 0) }, color: { value: new Color() }, direction: new Vector3(0, 1, 0), haze: new Color(), /** Seconds, and how hard the wind blows, for whatever sways */ wind: { value: new Vector3() }, /** 1 inside the Kathmandu valley */ valley: 0 }

type Compile = MeshStandardMaterial['onBeforeCompile']
/** Add a change on top of whatever the material already does. */
function also(material: MeshStandardMaterial, key: string, change: Compile) {
  const before = material.onBeforeCompile.bind(material), was = material.customProgramCacheKey.bind(material)
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer)
    change(shader, renderer)
  }
  const old = was()
  material.customProgramCacheKey = () => `${old}|${key}`
  material.needsUpdate = true
  return material
}

/** Light that gets through a thin thing, seen with the sun behind it. */
export function translucent(material: MeshStandardMaterial, tint: string, strength: number) {
  const colour = new Color(tint).multiplyScalar(strength)
  return also(material, `through${tint}${strength}`, (shader) => {
    Object.assign(shader.uniforms, { uSunView: SUN.view, uSunColour: SUN.color, uThrough: { value: colour } })
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uSunView, uSunColour, uThrough;')
      .replace('#include <opaque_fragment>', `{
  vec3 toEye = normalize(vViewPosition);
  float against = pow(max(dot(-toEye, uSunView), 0.0), 3.0);
  float wrapped = max(0.0, 0.6 - dot(normal, uSunView)) * 0.35;
  outgoingLight += diffuseColor.rgb * uThrough * uSunColour * (against + wrapped);
}
#include <opaque_fragment>`)
  })
}

/**
 * Moved by the wind: `sway` bends the whole plant with its height, in gusts that cross the land, and
 * `flutter` shakes each leaf by itself. `hung` is for cloth, which swings from its top edge instead.
 */
export function windy(material: MeshStandardMaterial, sway: number, flutter = 0, hung = false) {
  return also(material, `wind${sway}-${flutter}-${hung}`, (shader) => {
    shader.uniforms.uWind = SUN.wind
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform vec3 uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
{
  mat4 stands = modelMatrix;
  #ifdef USE_INSTANCING
  stands = modelMatrix * instanceMatrix;
  #endif
  vec3 foot = stands[3].xyz;
  // Gusts travel over the city; every plant has its own beat besides.
  float gust = 0.55 + 0.45 * sin(uWind.x * 0.55 - foot.x * 0.035 - foot.z * 0.02);
  float beat = sin(uWind.x * 1.35 + foot.x * 0.9 + foot.z * 0.7);
  float tall = ${hung ? 'max(0.0, -position.y) * 3.0' : 'max(0.0, position.y)'};
  float bend = ${sway.toFixed(4)} * ${hung ? 'tall' : 'tall * tall / (1.0 + tall * 0.25)'} * gust * (0.6 + 0.4 * beat) * uWind.y;
  vec3 push = vec3(bend, 0.0, bend * 0.45 * beat);
  ${flutter ? `float leaf = uWind.x * 4.2 + dot(position, vec3(5.1, 3.7, 4.3)) + foot.x;
  push += vec3(sin(leaf), 0.6 * cos(leaf * 1.3), sin(leaf * 0.8 + 2.0)) * ${flutter.toFixed(4)} * (0.35 + 0.65 * gust) * uWind.y;` : ''}
  // Into the plant's own directions, however it is turned and stretched.
  mat3 m = mat3(stands);
  transformed += vec3(dot(m[0], push) / dot(m[0], m[0]), dot(m[1], push) / dot(m[1], m[1]), dot(m[2], push) / dot(m[2], m[2]));
}`)
  })
}

/** Leaves are matt: next to no glint, whatever the sun does. */
export function matt(material: MeshStandardMaterial) {
  return also(material, 'matt', (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `outgoingLight -= (reflectedLight.directSpecular + reflectedLight.indirectSpecular) * 0.92;
#include <opaque_fragment>`)
  })
}

/** Random greys, worked out once: the graphics card looks them up instead of working them out for every pixel. */
const GRID = 289
const speckles = (() => {
  const data = new Uint8Array(GRID * GRID), fract = (v: number) => v - Math.floor(v)
  for (let y = 0; y < GRID; y++) for (let x = 0; x < GRID; x++) {
    const a = fract(x * 0.1031), b = fract(y * 0.1031), d = a * (b + 33.33) + b * (a + 33.33) + a * (a + 33.33)
    data[y * GRID + x] = Math.round(fract((a + d + b + d) * (a + d)) * 255)
  }
  const t = new DataTexture(data, GRID, GRID, RedFormat)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = t.minFilter = LinearFilter
  t.unpackAlignment = 1
  t.needsUpdate = true
  return t
})()
const NOISE = `
uniform sampler2D uSpeckles;
float patchy(vec2 p) { vec2 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f); return texture2D(uSpeckles, (mod(i, ${GRID}.0) + f + 0.5) / ${GRID}.0).r; }
`

/** Worn and smooth in places: roughness wanders with where on the ground or wall it is. */
export function weathered(material: MeshStandardMaterial, amount = 0.35) {
  return also(material, `worn${amount}`, (shader) => {
    shader.uniforms.uWorn = { value: amount }
    shader.uniforms.uSpeckles = { value: speckles }
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorn;')
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  vec4 at = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  at = instanceMatrix * at;
  #endif
  vWorn = (modelMatrix * at).xyz;
}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWorn; uniform float uWorn;${NOISE}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
{
  vec2 q = vWorn.xz + vec2(vWorn.y * 0.7);
  float wear = patchy(q * 0.45) * 0.65 + patchy(q * 2.3) * 0.35;
  roughnessFactor = clamp(roughnessFactor - uWorn * smoothstep(0.45, 0.8, wear), 0.08, 1.0);
  diffuseColor.rgb *= 0.9 + 0.2 * patchy(q * 0.13);
}`)
  })
}

/**
 * Old limewash: dark runs down the wall where rain has carried dirt, and broad patches gone dull.
 * Goes on top of `weathered`, whose position and noise it uses.
 */
export function stained(material: MeshStandardMaterial, amount = 0.25) {
  return also(material, `stain${amount}`, (shader) => {
    shader.uniforms.uStain = { value: amount }
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uStain;\nvoid main() {')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  float along = vWorn.x + vWorn.z;
  float run = smoothstep(0.45, 0.85, patchy(vec2(along * 2.3, vWorn.y * 0.25))) * patchy(vec2(along * 0.4, vWorn.y * 0.6 + 7.0));
  float patches = smoothstep(0.4, 0.8, patchy(vec2(along * 0.45, vWorn.y * 0.55)) * 0.7 + patchy(vec2(along * 1.9, vWorn.y * 2.1)) * 0.3);
  // Runs belong to walls: on flat roofs the same pattern comes out as stripes.
  float upright = 1.0 - smoothstep(0.5, 0.8, abs(normalize(cross(dFdx(vWorn), dFdy(vWorn))).y));
  // Dirt is brown, so blue goes first.
  diffuseColor.rgb *= 1.0 - uStain * upright * clamp(run * 1.3 + patches * 0.55, 0.0, 1.0) * vec3(0.8, 0.95, 1.15);
}`)
  })
}

/**
 * Uneven age across a big wall or roof: patches fired darker or paler, newer repairs, and moss or
 * soot gathering in places. Goes on top of `weathered`, whose position and noise it uses.
 */
export function mottled(material: MeshStandardMaterial, amount: number, moss: string) {
  const colour = new Color(moss)
  return also(material, `mottle${amount}${moss}`, (shader) => {
    Object.assign(shader.uniforms, { uMottle: { value: amount }, uMoss: { value: colour } })
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform float uMottle; uniform vec3 uMoss;\nvoid main() {')
      .replace('#include <color_fragment>', `#include <color_fragment>
{
  vec2 q = vec2(vWorn.x + vWorn.z * 0.8, vWorn.y * 1.6 + vWorn.z * 0.3);
  // Broad differences from one stretch to the next, and smaller patches within them.
  float broad = patchy(q * 0.23) - 0.5, small = patchy(q * 1.1 + 31.0) - 0.5;
  diffuseColor.rgb *= 1.0 + uMottle * (broad * 1.3 + small * 0.8);
  float gathered = smoothstep(0.56, 0.82, patchy(q * 0.6 + 13.0) * 0.7 + patchy(q * 3.1) * 0.3);
  diffuseColor.rgb = mix(diffuseColor.rgb, uMoss * (0.6 + 0.8 * patchy(q * 5.0)), gathered * uMottle);
}`)
  })
}

/**
 * Relief without more triangles: the picture is shifted by how deep each spot sits, taking the dark
 * mortar as low, so bricks and paving stones hide their joints when seen at a slant.
 */
export function raised(material: MeshStandardMaterial, depth = 0.02) {
  if (!material.map) return material
  return also(material, `raised${depth}`, (shader) => {
    shader.uniforms.uDepth = { value: depth }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
#ifdef USE_MAP
uniform float uDepth;
vec2 relief(vec2 uv) {
  // How the texture runs across the screen gives the directions along the surface.
  vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
  vec2 ux = dFdx(uv), uy = dFdy(uv);
  float det = ux.x * uy.y - uy.x * ux.y;
  if (abs(det) < 1e-9) return uv;
  vec3 t = (dx * uy.y - dy * ux.y) / det, b = (dy * ux.x - dx * uy.x) / det;
  vec3 eye = normalize(vViewPosition), n = normalize(cross(dx, dy));
  float far = length(vViewPosition);
  if (far > 18.0) return uv;
  vec2 slide = vec2(dot(eye, normalize(t)) / length(t), dot(eye, normalize(b)) / length(b)) / max(dot(eye, n), 0.35);
  vec2 stride = slide * uDepth * (1.0 - smoothstep(10.0, 18.0, far)) / 6.0;
  vec2 at = uv;
  for (int i = 0; i < 6; i++) {
    float low = 1.0 - smoothstep(0.08, 0.45, dot(textureGrad(map, at, ux, uy).rgb, vec3(0.333)));
    if (float(i) / 6.0 >= low) break;
    at -= stride;
  }
  return at;
}
#endif`)
      .replace('#include <map_fragment>', `
#ifdef USE_MAP
vec2 sunk = relief(vMapUv);
diffuseColor *= textureGrad(map, sunk, dFdx(vMapUv), dFdy(vMapUv));
#endif`)
  })
}

/** Small repeated things shrink away to nothing between these distances, instead of vanishing. */
export function shrinking(material: MeshStandardMaterial, from: number, to: number) {
  return also(material, `shrink${from}-${to}`, (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef USE_INSTANCING
transformed *= 1.0 - smoothstep(${from.toFixed(1)}, ${to.toFixed(1)}, distance((modelMatrix * vec4(instanceMatrix[3].xyz, 1.0)).xyz, cameraPosition));
#endif`)
  })
}

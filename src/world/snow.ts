// Snow above the snow line: whitens whatever a material draws there, mostly on upward faces.
import { Vector4, type Material } from 'three'

/** World height where the snow begins; the Kagbeni valley sets it out of reach. */
export const snowLine = { value: 1e9 }
/** Where no snow lies however high the ground is drawn: the valley, shown at life size. x0, z0, x1, z1 */
export const snowFree = { value: new Vector4(1, 1, -1, -1) }

/** `amount` 0..1 is how much can settle; `flat` 1 keeps it to upward faces, 0 dusts every side. */
export function snowy<T extends Material>(material: T, amount: number, flat = 1): T {
  const before = material.onBeforeCompile.bind(material), key = material.customProgramCacheKey.bind(material)
  material.onBeforeCompile = (shader, renderer) => {
    before(shader, renderer)
    shader.uniforms.snowLine = snowLine
    shader.uniforms.snowFree = snowFree
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vSnowAt;')
      .replace('#include <project_vertex>', `#include <project_vertex>
{
  vec4 at = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
  at = instanceMatrix * at;
  #endif
  vSnowAt = (modelMatrix * at).xyz;
}`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
uniform float snowLine; uniform vec4 snowFree; varying vec3 vSnowAt;
float snowNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  vec4 h = fract(sin(vec4(dot(i, vec2(127.1, 311.7)), dot(i + vec2(1, 0), vec2(127.1, 311.7)), dot(i + vec2(0, 1), vec2(127.1, 311.7)), dot(i + vec2(1, 1), vec2(127.1, 311.7)))) * 43758.5453);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }`)
      .replace('#include <alphamap_fragment>', `#include <alphamap_fragment>
bool bare = vSnowAt.x > snowFree.x && vSnowAt.z > snowFree.y && vSnowAt.x < snowFree.z && vSnowAt.z < snowFree.w;
if (!bare && vSnowAt.y > snowLine - 40.0) {
  float drift = snowNoise(vSnowAt.xz * 0.11) * 0.65 + snowNoise(vSnowAt.xz * 0.9) * 0.35;
  float depth = smoothstep(-18.0, 45.0, vSnowAt.y - snowLine + (drift - 0.5) * 34.0);
  float up = abs(normalize(cross(dFdx(vSnowAt), dFdy(vSnowAt))).y);
  float settle = mix(1.0, smoothstep(0.35, 0.75, up), ${flat.toFixed(1)});
  float cover = depth * settle * ${amount.toFixed(2)} * smoothstep(0.0, 0.45, drift + depth * 0.55);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.56, 0.61, 0.7) * (0.9 + drift * 0.18), clamp(cover, 0.0, 1.0));
}`)
  }
  material.customProgramCacheKey = () => `${key()}snow${amount}:${flat}`
  return material
}

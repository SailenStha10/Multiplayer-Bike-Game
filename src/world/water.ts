// Flowing water: two layers of ripples sliding over each other, with foam along the banks.
import { CanvasTexture, Color, DoubleSide, MeshStandardMaterial, RepeatWrapping } from 'three'

/** A seamless ripple normal map made from a few crossing waves. */
function ripples(): CanvasTexture {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  const image = g.createImageData(size, size)
  const waves = [[3, 1, 1], [-2, 4, 0.7], [7, -3, 0.45], [5, 9, 0.3], [-11, 6, 0.2], [13, 12, 0.12]]
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    let dx = 0, dy = 0
    for (const [fx, fy, a] of waves) {
      const c = Math.cos(((x * fx + y * fy) / size) * Math.PI * 2) * a
      dx += c * fx * 0.11
      dy += c * fy * 0.11
    }
    const l = Math.hypot(dx, dy, 3)
    image.data.set([128 - (dx / l) * 127, 128 - (dy / l) * 127, 128 + (3 / l) * 127, 255], (y * size + x) * 4)
  }
  g.putImageData(image, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.anisotropy = 8
  return texture
}

export const waterTime = { value: 0 }

let cached: MeshStandardMaterial | null = null
/** UVs: u runs 0..1 from bank to bank, v is metres downstream. */
export function water(): MeshStandardMaterial {
  if (cached) return cached
  const material = new MeshStandardMaterial({
    color: new Color('#1f8f9c'), roughness: 0.06, metalness: 0.25, transparent: true, opacity: 0.9,
    normalMap: ripples(), side: DoubleSide,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 vFlow; varying vec3 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = uv; vAt = (modelMatrix * vec4(position, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec2 vFlow; varying vec3 vAt;')
      .replace('#include <color_fragment>', `#include <color_fragment>
float edge = abs(vFlow.x - 0.5) * 2.0;
// Deep green-blue mid-stream, paler over the shallows.
diffuseColor.rgb = mix(diffuseColor.rgb * 0.62, diffuseColor.rgb * 1.5 + vec3(0.05, 0.08, 0.05), edge * edge);
float churn = texture2D(normalMap, vec2(vFlow.x * 3.0, vFlow.y / 6.0 - uTime * 0.35)).x + texture2D(normalMap, vec2(vFlow.x * 7.0, vFlow.y / 4.0 - uTime * 0.6)).y;
float foam = smoothstep(0.78, 0.98, edge + (churn - 1.0) * 0.7) + smoothstep(1.2, 1.34, churn) * 0.5;
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.95, 0.96), clamp(foam, 0.0, 0.85));
diffuseColor.a = mix(diffuseColor.a, 1.0, foam);`)
      .replace('#include <normal_fragment_maps>', `vec2 flow = vec2(vAt.x, vAt.z) / 9.0;
vec3 n1 = texture2D(normalMap, flow + vec2(uTime * 0.05, uTime * 0.09)).xyz * 2.0 - 1.0;
vec3 n2 = texture2D(normalMap, flow * 2.3 - vec2(uTime * 0.11, uTime * 0.04)).xyz * 2.0 - 1.0;
vec2 bump = (n1.xy + n2.xy) * 0.32;
normal = normalize(normal + mat3(viewMatrix) * vec3(bump.x, 0.0, bump.y));`)
  }
  return (cached = material)
}

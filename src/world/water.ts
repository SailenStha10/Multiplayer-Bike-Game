// Flowing water: two layers of ripples carried downstream, white where the river falls steeply, with
// a little foam along the banks. Lakes lie still, but for the wind.
import { BufferAttribute, type BufferGeometry, CanvasTexture, Color, DoubleSide, MeshStandardMaterial, RepeatWrapping } from 'three'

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

/** Tells water which way it runs: metres across, metres downstream and how steeply it falls (-1 for a lake). */
export const flowing = (g: BufferGeometry, run: number[]) => g.setAttribute('run', new BufferAttribute(new Float32Array(run), 3))

let cached: MeshStandardMaterial | null = null
/** UVs: u runs 0..1 from bank to bank (and on beneath them), v is metres downstream. */
export function water(): MeshStandardMaterial {
  if (cached) return cached
  const material = new MeshStandardMaterial({
    color: new Color('#1c6f78'), roughness: 0.09, metalness: 0.2, transparent: true, opacity: 0.9,
    normalMap: ripples(), side: DoubleSide,
  })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = waterTime
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 run; varying vec3 vRun; varying vec2 vFlow; varying vec3 vAt;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFlow = uv; vRun = run; vAt = (modelMatrix * vec4(position, 1.0)).xyz;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uTime; varying vec3 vRun; varying vec2 vFlow; varying vec3 vAt;')
      .replace('#include <color_fragment>', `#include <color_fragment>
float edge = min(1.0, abs(vFlow.x - 0.5) * 2.0);
float still = step(vRun.z, -0.5);
// Rapids: broken white water where the bed drops away.
float rapid = smoothstep(0.025, 0.085, vRun.z);
// Deep green-blue mid-stream, paler over the shallows.
diffuseColor.rgb = mix(diffuseColor.rgb * 0.62, diffuseColor.rgb * 1.5 + vec3(0.05, 0.08, 0.05), edge * edge);
vec2 bed = vRun.xy;
float churn = texture2D(normalMap, bed / vec2(5.0, 11.0) - vec2(0.0, uTime * 0.16)).x + texture2D(normalMap, bed / vec2(3.0, 6.0) - vec2(0.0, uTime * 0.3)).y;
float torn = texture2D(normalMap, bed / vec2(4.0, 9.0) - vec2(0.0, uTime * 0.55)).x + texture2D(normalMap, bed / vec2(2.2, 5.0) - vec2(0.0, uTime * 0.9)).y;
float foam = (1.0 - still) * (smoothstep(0.84, 1.02, edge + (churn - 1.0) * 0.6) * 0.8 + smoothstep(1.24, 1.36, churn) * 0.25)
  + still * smoothstep(0.975, 0.995, edge + (churn - 1.0) * 0.03) * 0.5
  + rapid * smoothstep(0.98, 1.22, torn);
diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9, 0.95, 0.96), clamp(foam, 0.0, 0.85));
// The bed shows through the shallows.
diffuseColor.a = mix(mix(diffuseColor.a, 0.6, smoothstep(0.7, 0.96, edge) * (1.0 - still)), 1.0, clamp(foam, 0.0, 1.0));`)
      .replace('#include <normal_fragment_maps>', `// Turned and scaled apart, so the pattern never lines up with itself.
vec2 flow = vRun.xy / 9.0, askew = mat2(0.82, 0.57, -0.57, 0.82) * vRun.xy / 5.3, broad = mat2(0.94, -0.34, 0.34, 0.94) * vRun.xy / 31.0;
float drift = mix(0.17, 0.02, still);
vec3 n1 = texture2D(normalMap, flow - vec2(uTime * 0.01, uTime * drift)).xyz * 2.0 - 1.0;
vec3 n2 = texture2D(normalMap, askew - vec2(uTime * drift, uTime * drift * 1.4)).xyz * 2.0 - 1.0;
vec3 n3 = texture2D(normalMap, broad - vec2(0.0, uTime * drift * 0.3)).xyz * 2.0 - 1.0;
// Ripples too fine to see fade out with distance instead of making a grid.
float afar = smoothstep(20.0, 130.0, length(vAt - cameraPosition));
vec2 bump = ((n1.xy + n2.xy) * (1.0 - afar * 0.85) + n3.xy * 0.8) * (0.24 + rapid * 0.5 - still * 0.14);
normal = normalize(normal + mat3(viewMatrix) * vec3(bump.x, 0.0, bump.y));`)
  }
  return (cached = material)
}
let silty: MeshStandardMaterial | null = null
/** The valley's rivers and ponds: the same water, grey-green with silt. */
export function muddy(): MeshStandardMaterial {
  if (silty) return silty
  const from = water()
  silty = from.clone()
  silty.onBeforeCompile = from.onBeforeCompile
  silty.customProgramCacheKey = from.customProgramCacheKey
  silty.color.set('#3d4a3a')
  silty.metalness = 0.1
  silty.opacity = 0.94
  return silty
}

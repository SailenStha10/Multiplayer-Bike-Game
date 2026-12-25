// The finishing pass: a soft glow round bright light and a warm film-like grade.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { HalfFloatType, Vector2, WebGLRenderTarget } from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

const GRADE = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tDiffuse, vUv).rgb;
  float light = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(light), c, 1.06);                                   // a little richer
  c *= mix(vec3(0.96, 0.98, 1.04), vec3(1.05, 1.01, 0.95), light); // cool shadows, warm light
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);                       // gentle contrast
  c *= 1.0 - 0.28 * smoothstep(0.35, 0.85, distance(vUv, vec2(0.5)));
  gl_FragColor = vec4(c, 1.0);
}`,
}

/** 3D drawing sizes to choose from, as a share of full resolution. The HUD is always sharp. */
const SCALES = [1, 0.85, 0.72, 0.6]
/** Draw smaller when slower than this, frames a second, and larger again when at least this fast */
const TOO_SLOW = 45
const ROOM_TO_SPARE = 57

export function Effects() {
  const { gl, scene, camera, size } = useThree()
  const composer = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 2 })
    const composer = new EffectComposer(gl, target)
    composer.addPass(new RenderPass(scene, camera))
    const bloom = new UnrealBloomPass(new Vector2(256, 256), 0.12, 0.35, 1.7)
    // Glow is soft anyway: work it out at half size.
    const resize = bloom.setSize.bind(bloom)
    bloom.setSize = (w, h) => resize(Math.ceil(w / 2), Math.ceil(h / 2))
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    composer.addPass(new ShaderPass(GRADE))
    return composer
  }, [gl, scene, camera])

  const pace = useRef({ scale: 0, time: 0, frames: 0, good: 0, patience: 5 })
  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio() * SCALES[pace.current.scale])
    composer.setSize(size.width, size.height)
  }, [composer, gl, size])
  useEffect(() => () => composer.dispose(), [composer])

  // A priority above zero takes over drawing from React Three Fiber.
  useFrame((_, dt) => {
    composer.render(dt)
    // Keep the ride smooth on slower machines by drawing fewer pixels, judged a second at a time.
    const p = pace.current
    if (dt > 0.25) return // a pause or a hidden tab, not a slow frame
    p.time += dt
    p.frames++
    if (p.time < 1) return
    const fps = p.frames / p.time
    p.time = p.frames = 0
    let next = p.scale
    if (fps < TOO_SLOW) {
      // Went back up too soon: wait longer before trying again, so it never flips to and fro.
      if (p.good < 0) p.patience = Math.min(60, p.patience * 3)
      p.good = 0
      next = Math.min(SCALES.length - 1, p.scale + 1)
    } else if (fps >= ROOM_TO_SPARE && p.scale > 0 && ++p.good >= p.patience) {
      p.good = -5
      next = p.scale - 1
    }
    if (next === p.scale) return
    p.scale = next
    composer.setPixelRatio(gl.getPixelRatio() * SCALES[next])
  }, 1)
  return null
}

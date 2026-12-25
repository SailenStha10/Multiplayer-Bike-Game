// The finishing pass: a soft glow round bright light and a warm film-like grade.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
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

export function Effects() {
  const { gl, scene, camera, size, viewport } = useThree()
  const composer = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: 2 })
    const composer = new EffectComposer(gl, target)
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(new UnrealBloomPass(new Vector2(256, 256), 0.12, 0.35, 1.7))
    composer.addPass(new OutputPass())
    composer.addPass(new ShaderPass(GRADE))
    return composer
  }, [gl, scene, camera])

  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio())
    composer.setSize(size.width, size.height)
  }, [composer, gl, size, viewport.dpr])
  useEffect(() => () => composer.dispose(), [composer])

  // A priority above zero takes over drawing from React Three Fiber.
  useFrame((_, dt) => composer.render(dt), 1)
  return null
}

// The finishing pass: a soft glow round bright light and a warm film-like grade.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import type { Quality } from '../config/quality'
import { lens } from '../state/live'
import { DepthTexture, HalfFloatType, PerspectiveCamera, ShaderMaterial, UnsignedIntType, Vector2, WebGLRenderer, WebGLRenderTarget } from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

const GRADE = {
  uniforms: { tDiffuse: { value: null }, sharpen: { value: 0 }, texel: { value: new Vector2() }, rich: { value: 1.06 }, bend: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform float sharpen, rich, bend; uniform vec2 texel; varying vec2 vUv;
void main() {
  // An action camera's wide lens: the middle swells and straight lines bow, with the corners kept.
  vec2 off = vUv - 0.5;
  vec2 at = 0.5 + off * (1.0 + bend * dot(off, off)) / (1.0 + bend * 0.5);
  vec3 c = texture2D(tDiffuse, at).rgb;
  if (sharpen > 0.0) {
    vec3 around = texture2D(tDiffuse, at + vec2(texel.x, 0.0)).rgb + texture2D(tDiffuse, at - vec2(texel.x, 0.0)).rgb
      + texture2D(tDiffuse, at + vec2(0.0, texel.y)).rgb + texture2D(tDiffuse, at - vec2(0.0, texel.y)).rgb;
    c = clamp(c + (c - around * 0.25) * sharpen, 0.0, 1.0);
  }
  float light = dot(c, vec3(0.299, 0.587, 0.114));
  c = mix(vec3(light), c, rich);                                   // a little richer
  c *= mix(vec3(0.96, 0.98, 1.04), vec3(1.05, 1.01, 0.95), light); // cool shadows, warm light
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.18);                       // gentle contrast
  c *= 1.0 - 0.28 * smoothstep(0.35, 0.85, distance(vUv, vec2(0.5)));
  gl_FragColor = vec4(c, 1.0);
}`,
}

/** Darkens creases, corners and the ground under things, worked out from the depth of the picture. */
class Occlusion extends Pass {
  private material = new ShaderMaterial({
    uniforms: { tDiffuse: { value: null }, tDepth: { value: null }, texel: { value: new Vector2() }, near: { value: 0.4 }, far: { value: 1000 }, lens: { value: new Vector2(1, 1) } },
    vertexShader: GRADE.vertexShader,
    fragmentShader: `
uniform sampler2D tDiffuse, tDepth; uniform vec2 texel, lens; uniform float near, far; varying vec2 vUv;
float depthAt(vec2 uv) { float z = texture2D(tDepth, uv).r; return near * far / (far - z * (far - near)); }
vec3 viewAt(vec2 uv) { float d = depthAt(uv); return vec3((uv * 2.0 - 1.0) * lens * d, -d); }
void main() {
  vec4 colour = texture2D(tDiffuse, vUv);
  vec3 p = viewAt(vUv);
  float d = -p.z;
  if (d < 90.0) {
    // The surface's slope, from whichever neighbours lie on the same surface.
    vec3 r = viewAt(vUv + vec2(texel.x, 0.0)) - p, l = p - viewAt(vUv - vec2(texel.x, 0.0));
    vec3 u = viewAt(vUv + vec2(0.0, texel.y)) - p, b = p - viewAt(vUv - vec2(0.0, texel.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
    float spin = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2832;
    float radius = 1.1, shade = 0.0;
    vec2 reach = min(vec2(radius) / (lens * d * 2.0), vec2(0.12));
    for (int i = 0; i < 16; i++) {
      float k = (float(i) + 0.5) / 16.0, a = spin + float(i) * 2.39996;
      vec3 q = viewAt(vUv + vec2(cos(a), sin(a)) * k * reach) - p;
      float len = length(q);
      shade += max(0.0, dot(n, q) / (len + 0.001) - 0.06) * smoothstep(radius * 1.8, radius * 0.6, len);
    }
    colour.rgb *= 1.0 - clamp(shade / 16.0 * 4.2, 0.0, 0.78) * (1.0 - smoothstep(40.0, 90.0, d));
  }
  gl_FragColor = colour;
}`,
  })
  private quad = new FullScreenQuad(this.material)
  private lens: PerspectiveCamera
  constructor(lens: PerspectiveCamera) {
    super()
    this.lens = lens
  }
  render(gl: WebGLRenderer, write: WebGLRenderTarget, read: WebGLRenderTarget) {
    const u = this.material.uniforms
    u.tDiffuse.value = read.texture
    u.tDepth.value = read.depthTexture
    u.texel.value.set(1 / read.width, 1 / read.height)
    u.near.value = this.lens.near
    u.far.value = this.lens.far
    const tan = Math.tan((this.lens.fov * Math.PI) / 360)
    u.lens.value.set(tan * this.lens.aspect, tan)
    gl.setRenderTarget(this.renderToScreen ? null : write)
    this.quad.render(gl)
  }
  dispose() {
    this.material.dispose()
    this.quad.dispose()
  }
}

export function Effects({ quality }: { quality: Quality }) {
  const { gl, scene, camera, size, viewport } = useThree()
  const composer = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: quality.samples })
    if (quality.occlusion) target.depthTexture = new DepthTexture(1, 1, UnsignedIntType)
    const composer = new EffectComposer(gl, target)
    composer.addPass(new RenderPass(scene, camera))
    if (quality.occlusion) composer.addPass(new Occlusion(camera as PerspectiveCamera))
    const bloom = new UnrealBloomPass(new Vector2(256, 256), quality.occlusion ? 0.2 : 0.1, 0.4, 1.6)
    // Glow is soft anyway: work it out at half size.
    const resize = bloom.setSize.bind(bloom)
    bloom.setSize = (w, h) => resize(Math.ceil(w / 2), Math.ceil(h / 2))
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    const grade = new ShaderPass(GRADE)
    if (quality.occlusion) {
      grade.uniforms.sharpen.value = 0.55
      grade.uniforms.rich.value = 1.18
    }
    composer.addPass(grade)
    return composer
  }, [gl, scene, camera, quality.samples, quality.occlusion])

  useEffect(() => {
    composer.setPixelRatio(gl.getPixelRatio())
    composer.setSize(size.width, size.height)
    const grade = composer.passes[composer.passes.length - 1] as ShaderPass
    grade.uniforms.texel.value.set(1 / (size.width * gl.getPixelRatio()), 1 / (size.height * gl.getPixelRatio()))
  }, [composer, gl, size, viewport.dpr])
  useEffect(() => () => composer.dispose(), [composer])

  // A priority above zero takes over drawing from React Three Fiber.
  useFrame((_, dt) => {
    ;(composer.passes[composer.passes.length - 1] as ShaderPass).uniforms.bend.value = lens.bend * 0.55
    composer.render(dt)
  }, 1)
  return null
}

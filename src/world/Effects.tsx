// The finishing pass: a soft glow round bright light and a warm film-like grade.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo } from 'react'
import type { Quality } from '../config/quality'
import { gameMinutes } from '../state/clock'
import { focus, lens } from '../state/live'
import { SUN } from './shading'
import { Color, DepthTexture, HalfFloatType, Matrix4, PerspectiveCamera, ShaderMaterial, UnsignedIntType, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget } from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { FullScreenQuad, Pass } from 'three/examples/jsm/postprocessing/Pass.js'
import { FXAAPass } from 'three/examples/jsm/postprocessing/FXAAPass.js'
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

/**
 * Everything worked out from how far away each pixel is: shade in creases and corners, haze that
 * pools low down and lights up towards the sun, shafts of sunlight, and the blur of speed.
 */
class Depth extends Pass {
  private material: ShaderMaterial
  private soft: ShaderMaterial
  private half = new WebGLRenderTarget(1, 1)
  private quad: FullScreenQuad
  private lens: PerspectiveCamera
  private before = new Matrix4()
  private fresh = true
  constructor(lens: PerspectiveCamera, samples: number) {
    super()
    this.lens = lens
    this.soft = new ShaderMaterial({
      defines: { AO_SAMPLES: samples },
      uniforms: { tDepth: { value: null }, texel: { value: new Vector2() }, near: { value: 0.4 }, far: { value: 1000 }, lens: { value: new Vector2(1, 1) }, sunAt: { value: new Vector2() }, shafts: { value: 0 } },
      vertexShader: GRADE.vertexShader,
      fragmentShader: `
uniform sampler2D tDepth; uniform vec2 texel, lens, sunAt; uniform float near, far, shafts; varying vec2 vUv;
float depthAt(vec2 uv) { float z = texture2D(tDepth, uv).r; return near * far / (far - z * (far - near)); }
// Always from the middle of a full-size pixel, or flat ground shades itself in stripes.
vec3 viewAt(vec2 uv) { uv = (floor(uv / texel + 0.25) + 0.5) * texel; float d = depthAt(uv); return vec3((uv * 2.0 - 1.0) * lens * d, -d); }
void main() {
  // Counted in whole pixels: with an odd number of them, halves drift and leave a dark line across the picture.
  vec2 here = (floor(gl_FragCoord.xy) * 2.0 + 1.0) * texel;
  vec3 p = viewAt(here);
  float d = -p.z;
  // A four by four pattern of turns, which the blur afterwards averages out exactly.
  vec2 q4 = mod(floor(gl_FragCoord.xy), 4.0);
  float jitter = (q4.x * 4.0 + q4.y + 0.5) / 16.0;
  // Ambient occlusion.
  float shaded = 0.0;
  if (d < 90.0) {
    // The surface's slope, from whichever neighbours lie on the same surface.
    vec3 r = viewAt(here + vec2(texel.x, 0.0)) - p, l = p - viewAt(here - vec2(texel.x, 0.0));
    vec3 u = viewAt(here + vec2(0.0, texel.y)) - p, b = p - viewAt(here - vec2(0.0, texel.y));
    vec3 n = normalize(cross(abs(r.z) < abs(l.z) ? r : l, abs(u.z) < abs(b.z) ? u : b));
    float radius = 1.1, shade = 0.0;
    vec2 reach = min(vec2(radius) / (lens * d * 2.0), vec2(0.12));
    for (int i = 0; i < AO_SAMPLES; i++) {
      float k = (float(i) + 0.5) / float(AO_SAMPLES), a = jitter * 6.2832 + float(i) * 2.39996;
      vec3 q = viewAt(here + vec2(cos(a), sin(a)) * k * reach) - p;
      float len = length(q);
      shade += max(0.0, dot(n, q) / (len + 0.001) - 0.06) * smoothstep(radius * 1.8, radius * 0.6, len);
    }
    shaded = clamp(shade / float(AO_SAMPLES) * 4.2, 0.0, 0.72);
  }

  // Shafts: light reaching the eye from open sky in the sun's direction, broken by what stands there.
  float open = 0.0;
  if (shafts > 0.0) {
    vec2 step = (sunAt - here) / 16.0;
    step *= min(1.0, 0.04 / (length(step) + 1e-5));
    vec2 uv = here + step * jitter;
    float weight = 1.0;
    for (int i = 0; i < 16; i++) {
      uv += step;
      open += texture2D(tDepth, uv).r >= 0.99999 ? weight * smoothstep(0.35, 0.0, distance(uv, sunAt)) : 0.0;
      weight *= 0.93;
    }
  }
  gl_FragColor = vec4(shaded, open, 0.0, 1.0);
}`,
    })
    this.material = new ShaderMaterial({
      uniforms: {
        tSoft: { value: null },
        tDiffuse: { value: null }, tDepth: { value: null }, texel: { value: new Vector2() }, near: { value: 0.4 }, far: { value: 1000 }, lens: { value: new Vector2(1, 1) },
        world: { value: new Matrix4() }, before: { value: new Matrix4() }, sun: { value: new Vector3() }, sunColour: { value: new Color() }, haze: { value: new Color() },
        mist: { value: 0 }, clear: { value: 0 }, dust: { value: 0 }, height: { value: 14 }, most: { value: 0.85 }, floorY: { value: 0 }, deep: { value: 8 }, sunAt: { value: new Vector2() }, shafts: { value: 0 }, shutter: { value: 0 }, keep: { value: 4 },
      },
      vertexShader: GRADE.vertexShader,
      fragmentShader: `
uniform sampler2D tDiffuse, tDepth, tSoft; uniform vec2 texel, lens, sunAt; uniform float near, far, mist, clear, height, most, floorY, shafts, shutter, keep, deep;
uniform mat4 world, before; uniform vec3 sun, sunColour, haze; uniform float dust; varying vec2 vUv;
float depthAt(vec2 uv) { float z = texture2D(tDepth, uv).r; return near * far / (far - z * (far - near)); }
vec3 viewAt(vec2 uv) { float d = depthAt(uv); return vec3((uv * 2.0 - 1.0) * lens * d, -d); }
void main() {
  vec3 p = viewAt(vUv);
  float d = -p.z;
  bool sky = d > far * 0.9;
  vec3 at = (world * vec4(p, 1.0)).xyz;
  vec3 eye = world[3].xyz;
  float jitter = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
  vec4 colour = texture2D(tDiffuse, vUv);

  // Motion blur: where this spot was on screen a moment ago. The rider and bike stay sharp.
  if (shutter > 0.0 && d > keep) {
    vec4 was = before * vec4(at, 1.0);
    if (was.w > 0.0) {
      vec2 move = (vUv - (was.xy / was.w * 0.5 + 0.5)) * shutter * smoothstep(keep, keep + 5.0, d);
      move *= min(1.0, 0.035 / (length(move) + 1e-5));
      if (length(move) > texel.x) {
        vec3 sum = colour.rgb;
        for (int i = 0; i < 7; i++) sum += texture2D(tDiffuse, vUv - move * ((float(i) + jitter) / 7.0 - 0.5)).rgb;
        colour.rgb = sum / 8.0;
      }
    }
  }

  // Shade and sun shafts, worked out at half size: four smooth taps hide their grain.
  // Exactly one of each turn in every four by four block, so their grain cancels out.
  ivec2 size = textureSize(tSoft, 0);
  ivec2 corner = ivec2(floor(vUv * vec2(size) - 1.5));
  vec2 soft = vec2(0.0);
  for (int i = 0; i < 16; i++) soft += texelFetch(tSoft, clamp(corner + ivec2(i % 4, i / 4), ivec2(0), size - 1), 0).rg;
  soft /= 16.0;
  colour.rgb *= 1.0 - soft.r * (1.0 - smoothstep(40.0, 90.0, d));

  // Volumetric haze: thickest along the ground, summed along the line of sight.
  vec3 ray = sky ? normalize(mat3(world) * vec3((vUv * 2.0 - 1.0) * lens, -1.0)) : at - eye;
  // The first stretch stays clear, so that what is close keeps its colour.
  float along = sky ? 900.0 : max(min(length(ray), 900.0) - clear, 0.0);
  ray = normalize(ray);
  float slope = ray.y / height;
  float low = exp(-clamp(eye.y - floorY, -5.0, 60.0) / height);
  float amount = mist * low * (abs(slope) < 1e-4 ? along : (1.0 - exp(-clamp(slope * along, -deep, 30.0))) / slope);
  float towards = max(dot(ray, sun), 0.0);
  // Over the city the air is warm with dust; with distance it cools to the colour of the sky.
  vec3 air = haze * mix(vec3(1.0), mix(vec3(1.2, 1.03, 0.8), vec3(1.05, 1.01, 0.96), smoothstep(520.0, 900.0, along)), dust * (1.0 - smoothstep(0.02, 0.3, ray.y)));
  vec3 glow = air + sunColour * (pow(towards, 6.0) * 0.45 + dust * pow(towards, 2.0) * 0.17);
  colour.rgb = mix(colour.rgb, glow, clamp(1.0 - exp(-amount), 0.0, sky ? 0.12 : most));

  colour.rgb += sunColour * soft.g * shafts * 0.022;
  gl_FragColor = colour;
}`,
    })
    this.quad = new FullScreenQuad(this.material)
  }
  render(gl: WebGLRenderer, write: WebGLRenderTarget, read: WebGLRenderTarget, delta = 1 / 60) {
    const u = this.material.uniforms, camera = this.lens
    u.tDiffuse.value = read.texture
    u.tDepth.value = read.depthTexture
    u.tSoft.value = this.half.texture
    u.texel.value.set(1 / read.width, 1 / read.height)
    u.near.value = camera.near
    u.far.value = camera.far
    const tan = Math.tan((camera.fov * Math.PI) / 360)
    u.lens.value.set(tan * camera.aspect, tan)
    u.world.value.copy(camera.matrixWorld)
    u.before.value.copy(this.before)
    // A camera's shutter is open half of a sixtieth, however fast the screen is drawing.
    u.shutter.value = this.fresh ? 0 : Math.min(1, 1 / 120 / Math.max(delta, 1 / 240)) * lens.blur
    // The bike moves along with the camera, so nothing as near as it is may be smeared.
    u.keep.value = Math.max(4, lens.bike + 1.5)
    this.fresh = false
    this.before.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)

    u.sun.value.copy(SUN.direction)
    u.sunColour.value.copy(SUN.color.value).multiplyScalar(0.42)
    u.haze.value.copy(SUN.haze)
    // Morning mist and evening dust; thinner at noon.
    const hour = gameMinutes() / 60
    const dawn = Math.max(0, 1 - Math.abs(hour - 6.3) / 2.2), dusk = Math.max(0, 1 - Math.abs(hour - 17.4) / 2)
    const country = 0.0007 + 0.0022 * dawn + 0.0009 * dusk
    // The city's own dusty air: enough to set one street's distance apart from the next.
    const city = 0.0025 + 0.0012 * dawn + 0.0009 * dusk
    u.mist.value = country + (city - country) * SUN.valley
    u.clear.value = 30 * SUN.valley
    u.dust.value = SUN.valley
    // It stands higher than country mist, so the city is hazed from a roof or a hill too.
    u.height.value = 14 + 46 * SUN.valley
    // Never so thick that the far city is paler than the hills behind it.
    u.most.value = 0.85 - 0.29 * SUN.valley
    u.floorY.value = focus.y
    // In the valley the ground is never far below: without this, looking down on the city whites it out.
    u.deep.value = 8 - 6.8 * SUN.valley
    ahead.copy(SUN.direction).multiplyScalar(1000).add(camera.position).applyMatrix4(camera.matrixWorldInverse)
    const facing = ahead.z < 0
    ahead.applyMatrix4(camera.projectionMatrix)
    u.sunAt.value.set(ahead.x * 0.5 + 0.5, ahead.y * 0.5 + 0.5)
    u.shafts.value = facing && SUN.color.value.r > 0.05 ? Math.max(0, 1 - Math.max(0, Math.hypot(ahead.x, ahead.y) - 0.8)) : 0
    const s = this.soft.uniforms
    for (const key of ['tDepth', 'texel', 'near', 'far', 'lens', 'sunAt', 'shafts']) s[key].value = u[key].value
    this.quad.material = this.soft
    gl.setRenderTarget(this.half)
    this.quad.render(gl)
    this.quad.material = this.material
    gl.setRenderTarget(this.renderToScreen ? null : write)
    this.quad.render(gl)
  }
  setSize(width: number, height: number) {
    this.half.setSize(Math.ceil(width / 2), Math.ceil(height / 2))
  }
  dispose() {
    this.half.dispose()
    this.soft.dispose()
    this.material.dispose()
    this.quad.dispose()
  }
}

const ahead = new Vector3()

export function Effects({ quality }: { quality: Quality }) {
  const { gl, scene, camera, size, viewport } = useThree()
  const composer = useMemo(() => {
    const target = new WebGLRenderTarget(1, 1, { type: HalfFloatType, samples: quality.samples })
    target.depthTexture = new DepthTexture(1, 1, UnsignedIntType)
    const composer = new EffectComposer(gl, target)
    composer.addPass(new RenderPass(scene, camera))
    composer.addPass(new Depth(camera as PerspectiveCamera, quality.shade))
    const bloom = new UnrealBloomPass(new Vector2(256, 256), quality.occlusion ? 0.2 : 0.1, 0.4, 1.6)
    // Glow is soft anyway: work it out at half size.
    const resize = bloom.setSize.bind(bloom)
    bloom.setSize = (w, h) => resize(Math.ceil(w / 2), Math.ceil(h / 2))
    composer.addPass(bloom)
    composer.addPass(new OutputPass())
    // Where the picture is not multisampled, edges are smoothed afterwards: far cheaper.
    if (!quality.samples) composer.addPass(new FXAAPass())
    const grade = new ShaderPass(GRADE)
    if (quality.occlusion) {
      grade.uniforms.sharpen.value = 0.55
      grade.uniforms.rich.value = 1.18
    }
    composer.addPass(grade)
    return composer
  }, [gl, scene, camera, quality.samples, quality.occlusion, quality.shade])

  useEffect(() => {
    // Whole pixels, as the canvas itself has.
    composer.setPixelRatio(1)
    composer.setSize(Math.floor(size.width * gl.getPixelRatio()), Math.floor(size.height * gl.getPixelRatio()))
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

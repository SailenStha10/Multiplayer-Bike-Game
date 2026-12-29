// The sky dome: blue, heaped clouds, sun, moon, stars, and in the Kathmandu valley the real skyline
// of hills and snow (scripts/build-horizon.mjs).
import { BackSide, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, ShaderMaterial, TextureLoader, Vector3, type Texture } from 'three'

/** Soft noise that joins up with itself, one broad pattern in red and a finer one in green. */
function cloudNoise(size = 512) {
  const data = new Uint8Array(size * size * 4)
  const hash = (x: number, y: number, seed: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453; return s - Math.floor(s) }
  const smooth = (t: number) => t * t * (3 - 2 * t)
  const fbm = (x: number, y: number, cells: number, seed: number) => {
    let sum = 0, weight = 0.5
    for (let octave = 0; octave < 5; octave++, weight *= 0.55) {
      const n = cells << octave, u = (x / size) * n, v = (y / size) * n
      const i = Math.floor(u), j = Math.floor(v), a = smooth(u - i), b = smooth(v - j)
      const at = (p: number, q: number) => hash(p % n, q % n, seed + octave)
      sum += weight * ((at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b)
    }
    return sum
  }
  const broad = new Float32Array(size * size), fine = new Float32Array(size * size)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    broad[y * size + x] = fbm(x, y, 6, 1)
    // Billows: the noise folded about its middle, for rounded heaps.
    fine[y * size + x] = 1 - Math.abs(fbm(x, y, 16, 9) * 2 - 1)
  }
  const stretch = (from: Float32Array, channel: number) => {
    let low = 1e9, high = -1e9
    for (const v of from) { low = Math.min(low, v); high = Math.max(high, v) }
    for (let i = 0; i < from.length; i++) data[i * 4 + channel] = Math.round(((from[i] - low) / (high - low)) * 255)
  }
  stretch(broad, 0)
  stretch(fine, 1)
  const t = new DataTexture(data, size, size)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter
  t.minFilter = LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

let skyline: Texture | null = null
function horizon() {
  if (skyline) return skyline
  skyline = new TextureLoader().load('/world/valley/horizon.png')
  skyline.wrapS = RepeatWrapping
  // Numbers, not colours: no smoothing between far-off steps but the plain one.
  skyline.generateMipmaps = false
  skyline.minFilter = LinearFilter
  return skyline
}

export function makeSky() {
  return new ShaderMaterial({
    side: BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new Color() }, horizon: { value: new Color() }, sun: { value: new Vector3() }, glow: { value: new Color() },
      night: { value: 0 }, time: { value: 0 }, valley: { value: 0 },
      clouds: { value: cloudNoise() }, land: { value: horizon() },
    },
    vertexShader: 'varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
uniform vec3 top, horizon, sun, glow; uniform float night, time, valley; uniform sampler2D clouds, land; varying vec3 vDir;
float hash(vec3 p) { return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453); }
/** How much cloud stands at a spot of the cloud layer. */
float heap(vec2 c) {
  float broad = texture2D(clouds, c * 0.085).r;
  float billow = texture2D(clouds, c * 0.21 + broad * 0.07).g;
  float small = texture2D(clouds, c * 0.71 - billow * 0.05).g;
  // Broad patches decide where a cloud stands; the billows only bite into its edges.
  return smoothstep(0.56, 0.7, broad + (billow - 0.6) * 0.3 + (small - 0.6) * 0.12);
}
void main() {
  vec3 d = normalize(vDir);
  float up = clamp(d.y, 0.0, 1.0);
  vec3 sky = mix(horizon, top, pow(up, 0.5));
  float towards = max(dot(d, sun), 0.0);
  sky += glow * pow(towards, 8.0) * 0.3 * (1.0 - night);
  // Sun by day, moon by night
  sky += mix(glow * 6.0, vec3(1.6, 1.7, 1.9), night) * smoothstep(0.9993, 0.9996, towards);

  // Heaped clouds, lit on the side the sun is on and grey underneath.
  float cloud = 0.0;
  if (d.y > 0.02) {
    vec2 c = d.xz / (d.y + 0.16) * 1.5 + vec2(time * 0.0035, time * 0.001);
    cloud = heap(c) * smoothstep(0.02, 0.17, d.y);
    if (cloud > 0.002) {
      // Less cloud on the way to the sun means this edge catches its light.
      float shade = heap(c + normalize(sun.xz - d.xz + vec2(1e-4)) * 0.32);
      float lit = clamp(1.0 - shade * 0.7 - cloud * 0.12 + pow(towards, 3.0) * 0.3, 0.0, 1.0);
      vec3 white = mix(mix(horizon, top, 0.35) * 0.92, mix(vec3(1.06), glow * 1.12, 0.35), lit);
      sky = mix(sky, mix(white, vec3(0.05, 0.07, 0.12), night), cloud * 0.93);
    }
  }
  float star = step(0.9975, hash(floor(d * 260.0))) * smoothstep(0.05, 0.3, d.y);
  sky += vec3(star) * night * (1.0 - cloud);

  // The skyline: which way, and how far above level.
  float above = degrees(asin(clamp(d.y, -1.0, 1.0)));
  if (valley > 0.0 && above < 12.0) {
    vec2 at = vec2(atan(d.x, -d.z) / 6.2831853, clamp((above + 3.0) / 15.0, 0.001, 0.999));
    vec4 far = texture2D(land, vec2(at.x, at.y * 0.5));
    float cover = far.g;
    if (cover > 0.0) {
      vec4 spot = texture2D(land, vec2(at.x, 0.5 + at.y * 0.5));
      // Distance blends towards sky at an edge; take it back out.
      float away = far.r / max(cover, 0.01);
      away = away * away * 160.0;
      vec2 slope = spot.rg * 2.0 - 1.0;
      vec3 n = normalize(vec3(slope.x, sqrt(max(0.05, 1.0 - dot(slope, slope))), slope.y));
      float alt = spot.b * 9000.0;
      vec2 ground = vec2(at.x * 260.0, alt / 420.0 + away * 0.21);
      float rough = texture2D(clouds, ground * 0.11).g - 0.5;
      // Forest, then bare rock, then snow, which lies lower on the shaded north and less on cliffs.
      vec3 base = mix(vec3(0.045, 0.085, 0.045), vec3(0.11, 0.12, 0.06), smoothstep(0.3, 0.7, texture2D(clouds, ground * 0.31).r));
      // The floor of the valley is town: a speckle of brick and pale walls.
      float town = smoothstep(1430.0, 1340.0, alt);
      float roofs = texture2D(clouds, vec2(at.x * 90.0, above * 1.1)).g;
      base = mix(base, mix(mix(vec3(0.035, 0.035, 0.028), vec3(0.11, 0.055, 0.04), smoothstep(0.35, 0.55, roofs)), vec3(0.2, 0.18, 0.16), smoothstep(0.7, 0.9, roofs)), town);
      base = mix(base, vec3(0.19, 0.17, 0.16), smoothstep(3300.0, 4300.0, alt + rough * 900.0));
      float snow = smoothstep(4500.0, 5200.0, alt + rough * 1600.0 - n.z * 500.0) * smoothstep(0.25, 0.6, n.y + rough);
      base = mix(base, vec3(0.78, 0.8, 0.84), snow);
      // The relief is stronger than life, or the haze would leave no shape at all.
      vec3 bumped = normalize(vec3(n.x * 1.8 + rough * 0.5, n.y, n.z * 1.8));
      float direct = max(dot(bumped, sun), 0.0);
      vec3 colour = base * (mix(horizon, top, 0.6) * 0.95 + glow * direct * 1.9);
      // Air between: nearer hills stay green-blue, farther ones fade towards the sky.
      vec3 air = mix(horizon, top, 0.42);
      float haze = 1.0 - exp(-away / 34.0);
      haze = mix(haze, haze * 0.45, snow);
      colour = mix(colour, air, clamp(0.12 + haze * 0.88, 0.0, 0.93));
      // Dust lying in the valley whitens the foot of the hills.
      colour = mix(colour, horizon, 0.3 * smoothstep(1.3, -1.0, above));
      colour *= 1.0 - night * 0.88;
      sky = mix(sky, colour, cover * valley);
    }
  }
  gl_FragColor = vec4(sky, 1.0);
  #include <colorspace_fragment>
}`,
  })
}

// Dresses a lifelike person: the same face and body, with the chosen clothes worn over their own.
// Each vertex knows which part of the body it is, so a shader can cut, colour and pad the cloth.
import { BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Float32BufferAttribute, RepeatWrapping, SRGBColorSpace, TorusGeometry, TubeGeometry, Color, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, CylinderGeometry, SkinnedMesh, Vector3, type Object3D } from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Character } from '../config/characters'

/** Body parts a garment may cover. */
const PART: [RegExp, number][] = [
  [/(Spine|Clavicle)/, 1], [/UpperArm/, 1], [/Forearm/, 2], [/(Hand|Finger)/, 3], [/Pelvis|Thigh/, 4], [/Calf/, 5], [/(Foot|Toe)/, 6],
]

/** Once per model: record each vertex's body part and rest height, and the mesh's units. */
export function tailor(scene: Object3D) {
  scene.updateWorldMatrix(true, true)
  scene.traverse((o) => {
    if (!(o instanceof SkinnedMesh)) return
    const g = o.geometry
    const index = g.getAttribute('skinIndex'), weight = g.getAttribute('skinWeight'), position = g.getAttribute('position')
    const bones = o.skeleton.bones.map((b) => PART.find(([re]) => re.test(b.name))?.[1] ?? 0)
    const data = new Float32Array(position.count * 4)
    const a = new Vector3(), b = new Vector3()
    for (let i = 0; i < position.count; i++) {
      let best = 0, w = -1
      for (let k = 0; k < 4; k++) if (weight.getComponent(i, k) > w) { w = weight.getComponent(i, k); best = index.getComponent(i, k) }
      o.getVertexPosition(i, a).applyMatrix4(o.matrixWorld)
      data.set([bones[best], a.y, a.x, a.z], i * 4)
    }
    g.setAttribute('cloth', new BufferAttribute(data, 4))
    // How many geometry units make a metre.
    const far = Math.floor(position.count / 2)
    const world = o.getVertexPosition(0, a).applyMatrix4(o.matrixWorld).distanceTo(o.getVertexPosition(far, b).applyMatrix4(o.matrixWorld))
    const raw = a.fromBufferAttribute(position, 0).distanceTo(b.fromBufferAttribute(position, far))
    o.userData.units = raw / (world || 1)
  })
}

interface Cut { pad: number; ridges: number; rough: number; sleeves: boolean; gloves: boolean; boots: boolean; tunic: number; stripe: boolean }
const CUTS: Record<string, Cut> = {
  suit: { pad: 0.011, ridges: 0, rough: 0.7, sleeves: true, gloves: true, boots: true, tunic: 0, stripe: true },
  leather: { pad: 0.007, ridges: 0, rough: 0.38, sleeves: true, gloves: true, boots: true, tunic: 0, stripe: false },
  puffer: { pad: 0.016, ridges: 0.014, rough: 0.55, sleeves: true, gloves: false, boots: false, tunic: 0, stripe: false },
  hoodie: { pad: 0.012, ridges: 0, rough: 0.95, sleeves: true, gloves: false, boots: false, tunic: 0, stripe: false },
  tshirt: { pad: 0.002, ridges: 0, rough: 0.9, sleeves: false, gloves: false, boots: false, tunic: 0, stripe: false },
  daura: { pad: 0.009, ridges: 0, rough: 0.85, sleeves: true, gloves: false, boots: false, tunic: 0.8, stripe: false },
}

export function dress(body: Object3D, who: Character) {
  const cut = CUTS[who.outfit ?? 'real']
  if (!cut) return
  const colors = [who.jacket, who.trousers, who.accent, who.gloves, who.boots, who.skin].map((c) => new Color(c))
  body.traverse((o) => {
    if (!(o instanceof SkinnedMesh)) return
    const source = o.material as MeshStandardMaterial
    if (!source.name.includes('body')) return
    const material = source.clone()
    material.roughness = cut.rough
    if (cut.rough < 0.5 && material instanceof MeshPhysicalMaterial) material.specularIntensity = 1 // leather shines, whatever is under it
    material.onBeforeCompile = (shader) => {
      const u = o.userData.units as number
      Object.assign(shader.uniforms, Object.fromEntries(['cTop', 'cLeg', 'cTrim', 'cGlove', 'cBoot', 'cSkin'].map((n, i) => [n, { value: colors[i] }])), { uPrint: { value: who.print ?? 0 } })
      const flags = `
#define HEM ${(who.hem ?? 0.955).toFixed(3)}
#define PAD ${(cut.pad * u).toFixed(5)}
#define RIDGE ${(cut.ridges * u).toFixed(5)}
#define TUNIC ${cut.tunic.toFixed(3)}
#define SLEEVES ${cut.sleeves ? 1 : 0}
#define GLOVES ${cut.gloves ? 1 : 0}
#define BOOTS ${cut.boots ? 1 : 0}
#define STRIPE ${cut.stripe ? 1 : 0}
`
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${flags}attribute vec4 cloth; varying vec4 vCloth;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vCloth = cloth;
if (cloth.x > 0.5 && (cloth.x < 2.5 || cloth.x > 3.5) && cloth.x < 5.5) {
  float quilt = abs(sin(cloth.y * 42.0));
  float top = step(cloth.x, 2.5);
  transformed += normalize(objectNormal) * (PAD * (0.55 + 0.45 * top) + RIDGE * top * quilt);
}`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${flags}uniform vec3 cTop, cLeg, cTrim, cGlove, cBoot, cSkin; uniform float uPrint; varying vec4 vCloth;
float inside(float a, float b, float x) { return step(a, x) * step(x, b); }
float thread(float at, float x, float w) { return 1.0 - smoothstep(w * 0.5, w, abs(x - at)); }`)
        .replace('#include <map_fragment>', `#include <map_fragment>
{
  float part = floor(vCloth.x + 0.5), h = vCloth.y;
  // Straight hems: at the waist, the boot's top and the trouser cuff, whatever the bones say.
  if (part > 0.5 && part < 4.5 && abs(vCloth.z) < 0.24 && h > 0.82 && h < 1.12) part = h > HEM ? 1.0 : 4.0;
  if (part > 4.5) part = h > (BOOTS == 1 ? 0.21 : 0.095) ? 5.0 : 6.0;
  // Keep the folds and seams of the scanned cloth as light and shade.
  float shade = clamp(0.62 + 1.5 * sqrt(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))) * 0.6, 0.55, 1.3);
  vec3 dyed = diffuseColor.rgb;
  if (part == 1.0 || (part == 2.0 && SLEEVES == 1)) dyed = cTop * shade;
  else if (part == 2.0) dyed = cSkin * shade;
  else if (part == 3.0 && GLOVES == 1) dyed = cGlove * shade;
  else if (part == 4.0 || part == 5.0) dyed = (h > TUNIC && TUNIC > 0.0 ? cTop : cLeg) * shade;
  else if (part == 6.0 && BOOTS == 1) dyed = cBoot * shade;
  if (STRIPE == 1 && (part == 1.0 || part == 2.0) && h > 1.27 && h < 1.325) dyed = cTrim * shade;
  if (part == 1.0 && h < HEM + 0.03 && h > HEM) dyed *= 0.5; // hem or belt
#if BOOTS == 1
  // A boot: its cuff, laces up the front, and a dark sole.
  if (part == 6.0) { if (h > 0.19) dyed *= 1.5; if (h < 0.028) dyed = vec3(0.012); if (vCloth.w > 0.0 && h > 0.09 && fract(h * 42.0) > 0.7) dyed *= 0.4; }
#endif
  // How the garment is made: collar, zip or buttons, pockets, cuffs, side seams, knees and hems.
  float side = vCloth.z, front = step(0.0, vCloth.w), wide = abs(side);
  float body = step(0.5, part) * step(part, 1.5), arm = step(1.5, part) * step(part, 2.5), legs = step(3.5, part) * step(part, 5.5);
  float sharp = 1.0 - smoothstep(0.004, 0.02, fwidth(h));
  if (part < 5.5 && part > 0.5 && part != 3.0) {
    // A print: checks, stripes or small flowers, only on what is worn above.
    float upper = max(body, SLEEVES == 1 ? arm : 0.0);
    if (uPrint > 0.5 && upper > 0.5) {
      vec2 q = vec2(side + vCloth.w * 0.6, h);
      if (uPrint < 1.5) dyed *= mix(1.0, 0.72, inside(0.62, 1.0, fract(q.x * 16.0))) * mix(1.0, 0.76, inside(0.62, 1.0, fract(q.y * 16.0)));
      else if (uPrint < 2.5) dyed = mix(dyed, cTrim * shade, inside(0.7, 1.0, fract(q.y * 13.0)) * 0.85);
      else { vec2 c = fract(q * 19.0 + vec2(0.0, 0.5 * step(0.5, fract(q.x * 9.5)))) - 0.5; dyed = mix(dyed, cTrim * shade, (1.0 - smoothstep(0.15, 0.24, length(c))) * 0.8); }
    }
    // Weave, and the slight unevenness of washed cloth.
    dyed *= 0.95 + 0.05 * sharp * sin(h * 1400.0) * sin((side + vCloth.w) * 1400.0) + 0.05 * sin(h * 23.0 + side * 31.0);
    float dark = 0.0;
#if SLEEVES == 1
    dark = max(dark, body * front * thread(0.0, side, 0.007) * step(1.0, h) * (TUNIC > 0.0 ? 0.35 : 0.75));
    dark = max(dark, body * front * inside(0.05, 0.13, wide) * thread(1.06 + (wide - 0.09) * 0.5, h, 0.006) * (TUNIC > 0.0 ? 0.0 : 0.7));
#endif
    dark = max(dark, body * thread(1.43, h, 0.012) * 0.35);
    dark = max(dark, legs * thread(0.0, vCloth.w + 0.02, 0.006) * step(0.12, wide) * 0.4);
    dark = max(dark, legs * front * inside(0.07, 0.17, wide) * thread(0.93 - (wide - 0.07) * 0.6, h, 0.006) * 0.5);
    dark = max(dark, step(4.5, part) * thread(0.13, h, 0.008) * 0.4);
    dyed *= 1.0 - dark * sharp;
#if STRIPE == 1
    // Riding gear: armour at the knees and shoulders, and piping that catches the light.
    float knee = legs * front * inside(0.42, 0.6, h);
    dyed = mix(dyed, dyed * 0.6 + 0.012, max(knee, body * step(1.4, h) * step(0.1, wide)));
    dyed = mix(dyed, cTrim * shade, knee * (thread(0.42, h, 0.012) + thread(0.6, h, 0.012)));
#endif
    // Street dust round the ankles.
    dyed = mix(dyed, vec3(0.34, 0.29, 0.23) * shade, legs * (1.0 - smoothstep(0.08, 0.34, h)) * 0.22);
  }
  diffuseColor.rgb = dyed;
}`)
    }
    material.customProgramCacheKey = () => `dressed-${who.outfit}-${who.hem ?? ''}`
    o.material = material
  })
}

const sheets = new Map<string, CanvasTexture>()
/** A cloth's pattern on a small repeating sheet, so what is sewn on matches what the shader dyes. */
function sheet(kind: 'dhaka' | 'print' | 'border', ground: string, second: string, print = 0): CanvasTexture | null {
  if (typeof document === 'undefined') return null
  const key = `${kind}|${ground}|${second}|${print}`, got = sheets.get(key)
  if (got) return got
  const canvas = document.createElement('canvas'), S = (canvas.width = canvas.height = 256), g = canvas.getContext('2d')!
  g.fillStyle = ground
  g.fillRect(0, 0, S, S)
  if (kind === 'dhaka') {
    // Dhaka cloth: rows of stepped diamonds in red, orange, black and white.
    const tones = [second, '#e9e2d0', '#1d1b1c', '#d98a2b']
    for (let row = 0; row < 8; row++) for (let i = 0; i < 8; i++) for (let k = 3; k >= 0; k--) {
      const x = i * 32 + (row % 2) * 16, y = row * 32 + 16, r = 4 + k * 4
      g.fillStyle = tones[(k + row) % 4]
      for (let s = -k; s <= k; s++) g.fillRect(x + s * 4 - 2, y - (r - Math.abs(s) * 4) / 1.4, 4, ((r - Math.abs(s) * 4) / 1.4) * 2)
    }
  } else if (kind === 'print') {
    g.fillStyle = second
    if (print === 1) { g.globalAlpha = 0.35; g.fillStyle = '#000'; for (let i = 0; i < 4; i++) { g.fillRect(i * 64, 0, 24, S); g.fillRect(0, i * 64, S, 24) } }
    else if (print === 2) for (let i = 0; i < 4; i++) g.fillRect(0, i * 64, S, 20)
    else if (print === 3) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) {
      const x = i * 64 + 32 * (k % 2) + 16, y = k * 64 + 32
      for (let a = 0; a < 5; a++) { g.beginPath(); g.arc(x + Math.cos(a * 1.257) * 8, y + Math.sin(a * 1.257) * 8, 6, 0, 7); g.fill() }
    }
  } else {
    g.fillStyle = second
    g.fillRect(0, 206, S, 34)
    g.fillStyle = '#e6d9b4'
    for (let i = 0; i < 16; i++) { g.beginPath(); g.moveTo(i * 16, 206); g.lineTo(i * 16 + 8, 194); g.lineTo(i * 16 + 16, 206); g.fill() }
    g.fillRect(0, 244, S, 6)
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.wrapS = map.wrapT = RepeatWrapping
  map.anisotropy = 4
  sheets.set(key, map)
  return map
}

/** A piece of cloth from a rule: where the point `u` round and `v` down lies. */
function drapery(across: number, down: number, at: (u: number, v: number) => [number, number, number], tile: [number, number] = [1, 1]) {
  const position: number[] = [], uv: number[] = [], index: number[] = []
  for (let k = 0; k <= down; k++) for (let i = 0; i <= across; i++) {
    position.push(...at(i / across, k / down))
    uv.push((i / across) * tile[0], 1 - (k / down) * tile[1])
  }
  for (let k = 0; k < down; k++) for (let i = 0; i < across; i++) { const a = k * (across + 1) + i, d = a + across + 1; index.push(a, d, a + 1, a + 1, d, d + 1) }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(position, 3))
  g.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
const ease = (t: number) => { const x = Math.min(1, Math.max(0, t)); return x * x * (3 - 2 * x) }

/** The bits a shader cannot make: hood, cap. Returned pieces follow the named bones. */
export function accessories(who: Character): { object: Group; bone: 'Neck' | 'Head' | 'R_Hand' | 'Eyes' | 'Pelvis'; lift: number; back: number; /** A hat: sits on this head's own crown, `lift` below its top */ hat?: boolean }[] {
  const out: ReturnType<typeof accessories> = []
  if (who.outfit === 'hoodie') {
    const hood = new Mesh(new SphereGeometry(0.115, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), new MeshStandardMaterial({ color: who.jacket, roughness: 0.95, side: 2 }))
    hood.rotation.x = -2.0
    hood.scale.set(1.15, 0.85, 1)
    const object = new Group()
    object.add(hood)
    out.push({ object, bone: 'Neck', lift: -0.02, back: 0.085 })
  }
  if (who.wears?.includes('topi') || (who.outfit === 'daura' && !who.female)) {
    // A Dhaka topi: taller in front than behind, its crown pressed in along the middle.
    const map = sheet('dhaka', '#8e2f33', ['#c4453c', '#3f6b8c', '#5d7a45'][who.height * 100 % 3 | 0])
    const stuff = new MeshStandardMaterial({ color: '#ffffff', map, roughness: 0.92, side: 2 })
    const wall = drapery(28, 5, (u, v) => { const a = u * Math.PI * 2, tall = 0.078 - 0.018 * Math.cos(a + Math.PI) * -1, r = 0.0925 - 0.008 * (1 - v) - 0.005 * Math.max(0, 0.15 - v) / 0.15; return [Math.sin(a) * r, tall * (1 - v), Math.cos(a) * r * 1.17] }, [5, 0.7])
    const lid = drapery(28, 4, (u, v) => { const a = u * Math.PI * 2, r = 0.0795 * v, x = Math.sin(a) * r; return [x, 0.078 + 0.018 * Math.cos(a) * v - 0.014 * (1 - Math.min(1, Math.abs(x) / 0.05)) * (1 - v * v), Math.cos(a) * r * 1.17] }, [3, 0.4])
    const object = new Group()
    const band = new Mesh(drapery(28, 1, (u, v) => { const a = u * Math.PI * 2; return [Math.sin(a) * 0.0932, 0.009 * (1 - v), Math.cos(a) * 0.109] }), new MeshStandardMaterial({ color: '#2a1d1c', roughness: 1, side: 2 }))
    object.add(new Mesh(wall, stuff), new Mesh(lid, stuff), band)
    object.traverse((o) => (o.castShadow = true))
    out.push({ object, bone: 'Head', lift: -0.112, back: 0, hat: true })
  }
  else if (who.wears?.includes('cap')) {
    const shade = ['#23272f', '#5a2a28', '#33475e', '#4b4f3c', '#6e6455'][Math.round(who.height * 997) % 5]
    const cloth = new MeshStandardMaterial({ color: shade, roughness: 0.9, side: 2 }), seam = new MeshStandardMaterial({ color: new Color(shade).multiplyScalar(0.55), roughness: 1 })
    const crown = new Mesh(new SphereGeometry(0.106, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), cloth)
    crown.scale.set(1, 0.9, 1.1)
    const object = new Group()
    object.add(crown)
    // Six panels, a button, and a peak curved over the brow.
    for (let k = 0; k < 3; k++) { const line = new Mesh(new TorusGeometry(0.1065, 0.0012, 4, 28, Math.PI), seam); line.rotation.y = (k * Math.PI) / 3; line.scale.set(1, 0.9, 1.1); object.add(line) }
    const button = new Mesh(new SphereGeometry(0.007, 8, 6), seam)
    button.position.y = 0.096
    const peak = new Mesh(drapery(16, 6, (u, v) => { const a = (u - 0.5) * 2.1, r = 0.108 + 0.072 * v * Math.cos(a * 0.72); return [Math.sin(a) * r * 0.98, 0.012 - 0.03 * Math.sin(a) ** 2 - 0.02 * v * v, -Math.cos(a) * r * 1.08] }), cloth)
    object.add(button, peak)
    object.scale.set(0.89, 0.95, 0.96)
    out.push({ object, bone: 'Head', lift: -0.1, back: 0, hat: true })
  }
  const has = (what: NonNullable<Character['wears']>[number]) => who.wears?.includes(what)
  const cloth = (colour: string, roughness = 0.9) => new MeshStandardMaterial({ color: colour, roughness, side: 2 })
  if (has('jhola')) {
    // A cloth bag at the hip, its strap over the far shoulder and flat against chest and back.
    const object = new Group(), stuff = cloth(who.accent, 0.95), thin = who.female ? 0.88 : 1
    const run = [[-0.095, 0.0, 0.0], [-0.075, -0.05, -0.095], [0.0, -0.19, -0.142], [0.1, -0.35, -0.13], [0.175, -0.47, -0.05], [0.18, -0.49, 0.03], [0.12, -0.36, 0.12], [0.0, -0.17, 0.142], [-0.08, -0.03, 0.085]]
    const strap = new Mesh(new TubeGeometry(new CatmullRomCurve3(run.map(([x, y, z]) => new Vector3(x * thin, y, z * thin)), true), 48, 0.012, 5, true), stuff)
    const bag = new Mesh(new RoundedBoxGeometry(0.075, 0.27, 0.26, 3, 0.032), stuff)
    bag.position.set(0.215 * thin, -0.62, 0.0)
    const flap = new Mesh(new RoundedBoxGeometry(0.086, 0.09, 0.265, 3, 0.03), cloth(who.trousers, 0.95))
    flap.position.set(0.217 * thin, -0.525, 0.0)
    object.add(strap, bag, flap)
    out.push({ object, bone: 'Neck', lift: 0.0, back: 0.02 })
  }
  if (has('pack')) {
    // A school or office bag on the back, with its straps.
    const object = new Group(), stuff = cloth(who.accent, 0.8)
    const bag = new Mesh(new RoundedBoxGeometry(0.27, 0.4, 0.22, 4, 0.075), stuff)
    bag.scale.z = 0.72
    bag.position.set(0, -0.24, 0.175)
    const pocket = new Mesh(new RoundedBoxGeometry(0.2, 0.17, 0.09, 3, 0.035), stuff)
    pocket.scale.z = 0.7
    pocket.position.set(0, -0.31, 0.25)
    object.add(bag, pocket)
    for (const s of [-1, 1]) object.add(new Mesh(drapery(3, 26, (u, v) => { const a = -0.35 + v * Math.PI * 1.12, w = (u - 0.5) * 0.045; return [s * (0.112 - 0.012 * Math.sin(a)) + w, -0.168 + Math.sin(a) * 0.15, 0.03 - Math.cos(a - Math.PI) * -0.138 * (Math.cos(a) > 0 ? 1 : (who.female ? 1.12 : 1))] }), stuff))
    out.push({ object, bone: 'Neck', lift: -0.02, back: 0 })
  }
  if (has('shopping')) {
    const object = new Group()
    // A shop's bag, full and creased, flat at the bottom.
    const bag = new Mesh(drapery(24, 8, (u, v) => { const a = u * Math.PI * 2, sq = (n: number) => Math.sign(n) * Math.abs(n) ** 0.55, w = 0.082 + 0.024 * ease(v * 1.3), crease = 1 + 0.05 * Math.sin(a * 5 + v * 7) * v, shut = v > 0.94 ? 1 - (v - 0.94) * 12 : 1; return [sq(Math.sin(a)) * w * crease * shut, -0.125 - Math.min(v, 0.94) * 0.25, sq(Math.cos(a)) * (0.012 + 0.04 * ease(v * 1.6)) * crease * shut] }), cloth(who.accent, 0.5))
    object.add(bag)
    for (const s of [-1, 1]) { const loop = new Mesh(new TorusGeometry(0.05, 0.004, 4, 14, Math.PI), cloth('#e8e6e0')); loop.position.set(0, -0.125, s * 0.02); loop.scale.y = 1.9; object.add(loop) }
    out.push({ object, bone: 'R_Hand', lift: -0.06, back: 0 })
  }
  if (has('glasses')) {
    // Framed glasses: dark ones, or clear ones for reading.
    const object = new Group(), frame = new MeshStandardMaterial({ color: '#17181b', roughness: 0.3, metalness: 0.3 })
    const clear = Math.round(who.height * 1000) % 2 === 0
    const lens = new MeshStandardMaterial({ color: clear ? '#dfe8ee' : '#101318', roughness: 0.06, metalness: 0.3, transparent: true, opacity: clear ? 0.16 : 0.9 })
    const shape = (k: number, s: number): [number, number] => { const a = k * Math.PI * 2, r = 1 / (Math.abs(Math.cos(a)) ** 3.2 + Math.abs(Math.sin(a)) ** 3.2) ** (1 / 3.2); return [s * 0.0325 + Math.cos(a) * r * 0.0265, Math.sin(a) * r * (Math.sin(a) < 0 ? 0.0205 : 0.0185)] }
    for (const s of [-1, 1]) {
      const curve = (x: number) => 0.0045 * (Math.abs(x) / 0.06) ** 2 * 2
      const rim = new CatmullRomCurve3(Array.from({ length: 20 }, (_, k) => { const [x, y] = shape(k / 20, s); return new Vector3(x, y, curve(x)) }), true)
      object.add(new Mesh(new TubeGeometry(rim, 40, clear ? 0.0014 : 0.0022, 5, true), frame))
      object.add(new Mesh(drapery(20, 2, (u, v) => { const [x, y] = shape(u, s), mx = s * 0.0325; const q = mx + (x - mx) * v; return [q, y * v, curve(q)] }), lens))
      const leg = new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(s * 0.059, 0.008, 0.009), new Vector3(s * 0.071, 0.007, 0.04), new Vector3(s * 0.074, 0.004, 0.1), new Vector3(s * 0.073, -0.014, 0.118)]), 12, 0.0018, 5), frame)
      object.add(leg)
    }
    object.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(-0.007, 0.004, 0), new Vector3(0, 0.007, -0.002), new Vector3(0.007, 0.004, 0)]), 6, 0.0018, 5), frame))
    object.traverse((o) => (o.castShadow = false))
    out.push({ object, bone: 'Eyes', lift: -0.002, back: -0.027 })
  }
  if (has('mask')) {
    // Against the dust: a pleated mask over nose and mouth, looped behind the ears.
    const object = new Group(), stuff = cloth(who.accent === '#c9bfae' ? '#23262b' : ['#a9c8dc', '#22252a', '#e9ebec'][Math.round(who.height * 1000) % 3], 0.95)
    object.add(new Mesh(drapery(18, 9, (u, v) => {
      const a = (u - 0.5) * 2, nose = Math.exp(-((a / 0.28) ** 2)) * Math.max(0, 1 - v * 1.25), pleat = 0.0016 * Math.sin(v * Math.PI * 7) * (1 - a * a)
      return [a * 0.062 * (1 - 0.12 * v), 0.006 + 0.01 * nose - v * 0.085 + 0.012 * a * a * (v - 0.4), -0.03 * nose * 0.75 - 0.024 * (1 - a * a) * (0.55 + 0.45 * Math.sin(v * Math.PI)) + 0.044 * a * a + pleat]
    }), stuff))
    for (const s of [-1, 1]) object.add(new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(s * 0.061, 0.002, 0.044), new Vector3(s * 0.075, 0.018, 0.09), new Vector3(s * 0.076, -0.01, 0.108), new Vector3(s * 0.056, -0.066, 0.05)]), 14, 0.0014, 4), stuff))
    out.push({ object, bone: 'Eyes', lift: -0.026, back: -0.03 })
  }
  if (who.outfit === 'daura') {
    // The skirt of a kurta or daura, open at the sides: it hangs from the waist and swings with the stride.
    const long = who.female ? 0.5 : 0.36, wide = who.female ? 0.158 : 0.17
    const object = new Group(), stuff = cloth(who.jacket)
    // As dark as the scanned cloth above it, and with the same print.
    stuff.color.multiplyScalar(0.68)
    if (who.print) { stuff.map = sheet('print', who.jacket, who.accent, who.print); stuff.color.set('#adadad') }
    for (const s of [0, 1]) {
      // Soft folds from the waist, deeper toward the hem, which hangs a little lower in the middle.
      const g = drapery(34, 10, (u, v) => {
        const a = s * Math.PI + Math.PI / 2 + 0.05 + u * (Math.PI - 0.1), fold = Math.sin(a * 11 + s * 2) * 0.6 + Math.sin(a * 17 + 1.3 + v) * 0.4
        const r = wide + 0.045 * v ** 1.3 + fold * 0.0115 * v
        return [Math.sin(a) * r, -v * long * (1 + 0.03 * Math.sin(u * Math.PI)), Math.cos(a) * r * 0.8]
      }, [3, 3])
      object.add(new Mesh(g, stuff))
      const hem = drapery(34, 1, (u, v) => { const a = s * Math.PI + Math.PI / 2 + 0.05 + u * (Math.PI - 0.1), fold = Math.sin(a * 11 + s * 2) * 0.6 + Math.sin(a * 18.3 + 1.3) * 0.4, r = wide + 0.047 + fold * 0.0115; return [Math.sin(a) * r, -(0.965 + 0.035 * v) * long * (1 + 0.03 * Math.sin(u * Math.PI)), Math.cos(a) * r * 0.8] })
      if (who.female) object.add(new Mesh(hem, cloth(who.accent)))
    }
    out.push({ object, bone: 'Pelvis', lift: 0.045, back: 0.0 })
  }
  if (has('shawl')) {
    // A pashmina wound twice round the neck, lying in soft uneven folds, its fringed end down the back.
    const map = sheet('border', '#ffffff', '#8b8b8b'), stuff = cloth(who.accent, 0.96), object = new Group()
    for (const [r, tall, y, tilt, turn] of [[0.082, 0.05, -0.012, 0.2, 0], [0.07, 0.046, 0.026, -0.1, 2.1]]) {
      object.add(new Mesh(drapery(56, 16, (u, v) => {
        const a = u * Math.PI * 2, w = v * Math.PI * 2, soft = 1 + 0.16 * Math.sin(a * 2 + turn) + 0.07 * Math.sin(a * 5 + turn * 3)
        const fold = 0.0045 * Math.sin(w * 4 + a * 3 + turn) + 0.003 * Math.sin(a * 9 + w * 2), thick = 0.02 * soft + fold, out = r + Math.cos(w) * thick
        const low = Math.cos(a) < 0 ? 0.02 * Math.cos(a) : 0
        return [Math.sin(a) * out * 1.04, y + Math.sin(w) * (tall * 0.5 * soft + fold) + tilt * 0.1 * Math.cos(a) * 0.6 + low, Math.cos(a) * out * 1.02]
      }, [6, 1]), stuff))
    }
    const end = stuff.clone()
    end.map = map
    object.add(new Mesh(drapery(14, 12, (u, v) => {
      const x = (u - 0.5) * (0.1 + 0.05 * v), fold = Math.sin(u * Math.PI * 5) * 0.007 * (0.4 + v)
      return [x + 0.035, 0.0 - v * 0.34, 0.098 + 0.05 * ease(v * 3) - 0.035 * v + fold]
    }, [1, 1]), end))
    out.push({ object, bone: 'Neck', lift: -0.065, back: 0.01 })
  }
  return out
}

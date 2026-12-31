// Dresses a lifelike person: the same face and body, with the chosen clothes worn over their own.
// Each vertex knows which part of the body it is, so a shader can cut, colour and pad the cloth.
import { BufferAttribute, CatmullRomCurve3, TorusGeometry, TubeGeometry, Color, Group, Mesh, MeshPhysicalMaterial, MeshStandardMaterial, SphereGeometry, CylinderGeometry, SkinnedMesh, Vector3, type Object3D } from 'three'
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
    const topi = new Mesh(new CylinderGeometry(0.074, 0.1, 0.09, 24), new MeshStandardMaterial({ color: who.jacket, roughness: 0.9 }))
    topi.scale.z = 1.12
    topi.rotation.x = -0.12
    const object = new Group()
    object.add(topi)
    out.push({ object, bone: 'Head', lift: -0.036, back: 0, hat: true })
  }
  else if (who.wears?.includes('cap')) {
    const cloth = new MeshStandardMaterial({ color: who.accent, roughness: 0.9 })
    const crown = new Mesh(new SphereGeometry(0.104, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), cloth)
    crown.scale.set(1, 0.85, 1.12)
    const peak = new Mesh(new CylinderGeometry(0.075, 0.075, 0.008, 16, 1, false, Math.PI / 2, Math.PI), cloth)
    peak.position.set(0, 0.005, -0.085)
    const object = new Group()
    object.add(crown, peak)
    out.push({ object, bone: 'Head', lift: -0.078, back: 0, hat: true })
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
    for (const s of [-1, 1]) { const strap = new Mesh(new TorusGeometry(0.135, 0.014, 5, 24, Math.PI * 1.1), stuff); strap.rotation.y = Math.PI / 2; strap.rotation.x = -0.4; strap.position.set(s * 0.105, -0.17, 0.02); object.add(strap) }
    out.push({ object, bone: 'Neck', lift: -0.02, back: 0 })
  }
  if (has('shopping')) {
    const object = new Group()
    const bag = new Mesh(new CylinderGeometry(0.075, 0.105, 0.24, 10, 1), cloth(who.accent, 0.55))
    bag.scale.z = 0.5
    bag.position.y = -0.24
    object.add(bag)
    for (const s of [-1, 1]) { const loop = new Mesh(new TorusGeometry(0.05, 0.004, 4, 14, Math.PI), cloth('#e8e6e0')); loop.position.set(0, -0.125, s * 0.02); loop.scale.y = 1.9; object.add(loop) }
    out.push({ object, bone: 'R_Hand', lift: -0.06, back: 0 })
  }
  if (has('glasses')) {
    const object = new Group(), dark = new MeshStandardMaterial({ color: '#15171b', roughness: 0.15, metalness: 0.4 })
    for (const s of [-1, 1]) { const lens = new Mesh(new SphereGeometry(0.023, 12, 8), dark); lens.scale.set(1, 0.78, 0.22); lens.position.set(s * 0.032, 0, 0); object.add(lens); const leg = new Mesh(new CylinderGeometry(0.0025, 0.0025, 0.09, 5), dark); leg.rotation.x = Math.PI / 2; leg.position.set(s * 0.066, 0.004, 0.045); object.add(leg) }
    out.push({ object, bone: 'Eyes', lift: 0, back: -0.024 })
  }
  if (who.outfit === 'daura') {
    // The skirt of a kurta or daura, open at the sides: it hangs from the waist and swings with the stride.
    const long = who.female ? 0.44 : 0.36, wide = who.female ? 0.168 : 0.175
    const object = new Group(), stuff = cloth(who.jacket)
    // As dark as the scanned cloth above it.
    stuff.color.multiplyScalar(0.68)
    for (const s of [0, 1]) {
      const g = new CylinderGeometry(wide, wide + 0.05, long, 22, 5, true, s * Math.PI + Math.PI / 2 + 0.06, Math.PI - 0.12), at = g.getAttribute('position')
      // Soft folds, deeper toward the hem.
      for (let i = 0; i < at.count; i++) { const y = 0.5 - at.getY(i) / long, a = Math.atan2(at.getX(i), at.getZ(i)), k = 1 + Math.sin(a * 9 + s) * 0.045 * y; at.setXYZ(i, at.getX(i) * k, at.getY(i) - long / 2, at.getZ(i) * k * 0.8) }
      g.computeVertexNormals()
      object.add(new Mesh(g, stuff))
    }
    out.push({ object, bone: 'Pelvis', lift: 0.045, back: 0.0 })
  }
  if (has('shawl')) {
    // A cloth round the shoulders, falling lower in front and behind than at the sides.
    const drape = new Mesh(new CylinderGeometry(0.07, 0.215, 0.15, 28, 1, true), new MeshStandardMaterial({ color: who.accent, roughness: 0.95, side: 2 }))
    drape.scale.z = 0.72
    const object = new Group()
    object.add(drape)
    out.push({ object, bone: 'Neck', lift: -0.065, back: 0.01 })
  }
  return out
}

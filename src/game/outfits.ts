// Dresses a lifelike person: the same face and body, with the chosen clothes worn over their own.
// Each vertex knows which part of the body it is, so a shader can cut, colour and pad the cloth.
import { BufferAttribute, Color, Group, Mesh, MeshStandardMaterial, SphereGeometry, CylinderGeometry, SkinnedMesh, Vector3, type Object3D } from 'three'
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
    const data = new Float32Array(position.count * 2)
    const a = new Vector3(), b = new Vector3()
    for (let i = 0; i < position.count; i++) {
      let best = 0, w = -1
      for (let k = 0; k < 4; k++) if (weight.getComponent(i, k) > w) { w = weight.getComponent(i, k); best = index.getComponent(i, k) }
      o.getVertexPosition(i, a).applyMatrix4(o.matrixWorld)
      data[i * 2] = bones[best]
      data[i * 2 + 1] = a.y
    }
    g.setAttribute('cloth', new BufferAttribute(data, 2))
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
  daura: { pad: 0.009, ridges: 0, rough: 0.85, sleeves: true, gloves: false, boots: false, tunic: 0.66, stripe: false },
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
    material.onBeforeCompile = (shader) => {
      const u = o.userData.units as number
      Object.assign(shader.uniforms, Object.fromEntries(['cTop', 'cLeg', 'cTrim', 'cGlove', 'cBoot', 'cSkin'].map((n, i) => [n, { value: colors[i] }])))
      const flags = `
#define PAD ${(cut.pad * u).toFixed(5)}
#define RIDGE ${(cut.ridges * u).toFixed(5)}
#define TUNIC ${cut.tunic.toFixed(3)}
#define SLEEVES ${cut.sleeves ? 1 : 0}
#define GLOVES ${cut.gloves ? 1 : 0}
#define BOOTS ${cut.boots ? 1 : 0}
#define STRIPE ${cut.stripe ? 1 : 0}
`
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>\n${flags}attribute vec2 cloth; varying vec2 vCloth;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
vCloth = cloth;
if (cloth.x > 0.5 && (cloth.x < 2.5 || cloth.x > 3.5) && cloth.x < 5.5) {
  float quilt = abs(sin(cloth.y * 42.0));
  float top = step(cloth.x, 2.5);
  transformed += normalize(objectNormal) * (PAD * (0.55 + 0.45 * top) + RIDGE * top * quilt);
}`)
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', `#include <common>\n${flags}uniform vec3 cTop, cLeg, cTrim, cGlove, cBoot, cSkin; varying vec2 vCloth;`)
        .replace('#include <map_fragment>', `#include <map_fragment>
{
  float part = floor(vCloth.x + 0.5), h = vCloth.y;
  // Keep the folds and seams of the scanned cloth as light and shade.
  float shade = clamp(0.62 + 1.5 * sqrt(dot(diffuseColor.rgb, vec3(0.299, 0.587, 0.114))) * 0.6, 0.55, 1.3);
  vec3 dyed = diffuseColor.rgb;
  if (part == 1.0 || (part == 2.0 && SLEEVES == 1)) dyed = cTop * shade;
  else if (part == 2.0) dyed = cSkin * shade;
  else if (part == 3.0 && GLOVES == 1) dyed = cGlove * shade;
  else if (part == 4.0 || part == 5.0) dyed = (h > TUNIC && TUNIC > 0.0 ? cTop : cLeg) * shade;
  else if (part == 6.0 && BOOTS == 1) dyed = cBoot * shade;
  if (STRIPE == 1 && (part == 1.0 || part == 2.0) && h > 1.27 && h < 1.325) dyed = cTrim * shade;
  if (part == 1.0 && h < 1.0 && h > 0.955) dyed *= 0.45; // hem or belt
  diffuseColor.rgb = dyed;
}`)
    }
    material.customProgramCacheKey = () => `dressed-${who.outfit}`
    o.material = material
  })
}

/** The bits a shader cannot make: hood, cap. Returned pieces follow the named bones. */
export function accessories(who: Character): { object: Group; bone: 'Neck' | 'Head'; lift: number; back: number }[] {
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
    const topi = new Mesh(new CylinderGeometry(0.068, 0.092, 0.085, 24), new MeshStandardMaterial({ color: who.jacket, roughness: 0.9 }))
    topi.scale.z = 1.12
    topi.rotation.x = -0.12
    const object = new Group()
    object.add(topi)
    out.push({ object, bone: 'Head', lift: 0.178, back: -0.012 })
  }
  if (who.wears?.includes('cap')) {
    const cloth = new MeshStandardMaterial({ color: who.accent, roughness: 0.9 })
    const crown = new Mesh(new SphereGeometry(0.104, 20, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), cloth)
    crown.scale.set(1, 0.85, 1.12)
    const peak = new Mesh(new CylinderGeometry(0.075, 0.075, 0.008, 16, 1, false, Math.PI / 2, Math.PI), cloth)
    peak.position.set(0, 0.005, -0.085)
    const object = new Group()
    object.add(crown, peak)
    out.push({ object, bone: 'Head', lift: 0.14, back: -0.008 })
  }
  if (who.wears?.includes('shawl')) {
    // A cloth round the shoulders, falling lower in front and behind than at the sides.
    const drape = new Mesh(new CylinderGeometry(0.07, 0.215, 0.15, 28, 1, true), new MeshStandardMaterial({ color: who.accent, roughness: 0.95, side: 2 }))
    drape.scale.z = 0.72
    const object = new Group()
    object.add(drape)
    out.push({ object, bone: 'Neck', lift: -0.065, back: 0.01 })
  }
  return out
}

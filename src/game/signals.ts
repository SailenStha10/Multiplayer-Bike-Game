// Indicator, brake and headlamp glows. They belong to the lamps themselves, so they turn with the
// handlebar, lean and bob exactly as the lamps do.
import { AdditiveBlending, Mesh, MeshBasicMaterial, SphereGeometry, type Material } from 'three'
import type { BikeModel, Spot } from './bikeMesh'

const ball = new SphereGeometry(1, 14, 10)
const glow = (color: string) => new MeshBasicMaterial({ color, toneMapped: false })
/** The headlamp's front glass, full of light */
const BEAM = new MeshBasicMaterial({ color: '#fff3d2', toneMapped: false, transparent: true, opacity: 0.85, depthWrite: false, blending: AdditiveBlending })
const AMBER = glow('#ffab17'), RED = glow('#ff2a1f'), WHITE = glow('#fff6dc')

/** Something that can be lit. */
type Lamp = (on: boolean, size?: number) => void

export function signals(model: BikeModel) {
  const { lenses, lamps, extra = [] } = model
  /** A lens changes to a glowing one. */
  const lens = (meshes: Mesh[], lit: Material): Lamp => {
    const plain = meshes.map((m) => m.material)
    let now = false
    return (on) => { if (on !== now) { now = on; meshes.forEach((m, i) => (m.material = on ? lit : plain[i])) } }
  }
  const bulb = ([x, y, z, r]: Spot, side: number, lit: Material, turns: boolean): Lamp => {
    const m = new Mesh(ball, lit)
    m.visible = false
    m.position.set(x * side, y, z)
    m.scale.setScalar(r)
    if (turns) model.steer.add(m)
    else model.group.add(m)
    if (turns) m.position.sub(model.steer.position)
    return (on, size = 1) => { m.visible = on; m.scale.setScalar(r * size) }
  }
  const pair = (side: number): Lamp[] => (lamps ? [bulb(lamps.front, side, AMBER, lamps.turns), bulb(lamps.rear, side, AMBER, false)] : [])
  const left = lenses ? [lens(lenses.left, AMBER)] : pair(-1), right = lenses ? [lens(lenses.right, AMBER)] : pair(1)
  const tail = lenses ? lens(lenses.tail, RED) : bulb(lamps!.tail, 1, RED, false)
  const head = lenses ? lens(lenses.head, WHITE) : bulb(lamps!.head, 1, WHITE, lamps!.turns)
  const more = lens(extra, WHITE), glass = lens(lenses?.glass ?? [], BEAM)
  return {
    set(s: { lamp: number; left: boolean; right: boolean; brake: boolean }) {
      const on = Math.floor(performance.now() / 380) % 2 === 0
      for (const l of left) l(s.left && on)
      for (const l of right) l(s.right && on)
      tail(s.brake)
      head(s.lamp > 0, s.lamp > 1 ? 1.3 : 1)
      more(s.lamp > 0)
      glass(s.lamp > 0)
    },
  }
}

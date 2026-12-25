// Indicator, brake and headlamp glows fitted to any bike.
import { Group, Mesh, MeshBasicMaterial, SphereGeometry } from 'three'
import type { BikeConfig } from '../config/bikes'

const ball = new SphereGeometry(1, 10, 8)
const glow = (color: string) => new MeshBasicMaterial({ color, toneMapped: false })

export function signals(bike: BikeConfig) {
  const group = new Group()
  const half = bike.wheelbase / 2
  const add = (material: MeshBasicMaterial, x: number, y: number, z: number, r: number) => {
    const m = new Mesh(ball, material)
    m.position.set(x, y, z)
    m.scale.setScalar(r)
    m.visible = false
    group.add(m)
    return m
  }
  const amber = glow('#ffab17'), red = glow('#ff2a1f'), white = glow('#fff6dc')
  const left = [add(amber, -0.22, 0.8, -half - 0.02, 0.035), add(amber, -0.18, 0.66, half + 0.14, 0.035)]
  const right = [add(amber, 0.22, 0.8, -half - 0.02, 0.035), add(amber, 0.18, 0.66, half + 0.14, 0.035)]
  const tail = add(red, 0, 0.77, half + 0.16, 0.045)
  const head = add(white, 0, 0.85, -half - 0.08, 0.05)
  return {
    group,
    set(s: { lamp: number; left: boolean; right: boolean; brake: boolean }) {
      const on = Math.floor(performance.now() / 380) % 2 === 0
      left.forEach((m) => (m.visible = s.left && on))
      right.forEach((m) => (m.visible = s.right && on))
      tail.visible = s.brake
      head.visible = s.lamp > 0
      head.scale.setScalar(s.lamp > 1 ? 0.07 : 0.05)
    },
  }
}

// Marks that can be seen from a long way off: the next stop, the destination and home. Also the
// roofs of the riders' houses, which lift away while you are inside yours.
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { AdditiveBlending, CanvasTexture, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PointLight, SRGBColorSpace, Sprite, SpriteMaterial, TorusGeometry } from 'three'
import { useJourney } from '../state/journey'
import { focus, indoors } from '../state/live'
import { useActivity } from '../state/progress'
import { currentTarget, type Target } from '../state/target'
import { MAP } from '../world/map'
import { Builder, std } from './builder'

const LOOK: Record<Target['kind'], [string, string]> = {
  meet: ['#ffb03a', '☕ Meeting point'], checkpoint: ['#4fe08a', '⛺ Checkpoint'], destination: ['#ff5252', '🏁 Destination'], home: ['#6cc6ff', '🏠 Home'], place: ['#ff5252', '🏁 Destination'],
}

function buildMark() {
  const group = new Group()
  const glow = new MeshBasicMaterial({ transparent: true, opacity: 0.22, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, fog: false })
  const solid = new MeshBasicMaterial({ fog: false })
  const beam = new Mesh(new CylinderGeometry(0.9, 0.9, 60, 20, 1, true), glow)
  beam.position.y = 30
  const ring = new Mesh(new TorusGeometry(2.4, 0.14, 8, 40), solid)
  ring.rotation.x = Math.PI / 2
  ring.position.y = 0.2
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const sprite = new Sprite(new SpriteMaterial({ map, depthTest: false, sizeAttenuation: false, fog: false, toneMapped: false }))
  sprite.scale.set(0.34, 0.064, 1)
  sprite.position.y = 4.4
  sprite.renderOrder = 9
  group.add(beam, ring, sprite)
  let text = ''
  const update = (target: Target | null, time: number) => {
    group.visible = !!target
    if (!target) return
    group.position.set(target.x, target.y, target.z)
    // Close up, the label would sit across the middle of the screen.
    sprite.visible = Math.hypot(target.x - focus.x, target.z - focus.z) > 70
    const [color, label] = LOOK[target.kind]
    glow.color.set(color)
    solid.color.set(color)
    ring.scale.setScalar(1 + Math.sin(time * 3) * 0.12)
    const next = `${label} · ${target.name === 'Home' ? 'yours' : target.name}`
    if (next !== text) {
      text = next
      const g = canvas.getContext('2d')!
      g.clearRect(0, 0, 512, 96)
      g.fillStyle = '#08121bd0'
      g.beginPath()
      g.roundRect(4, 14, 504, 68, 34)
      g.fill()
      g.strokeStyle = color
      g.lineWidth = 5
      g.stroke()
      g.fillStyle = '#fff'
      g.font = '600 34px system-ui'
      g.textAlign = 'center'
      g.fillText(text, 256, 60, 470)
      map.needsUpdate = true
    }
  }
  return { group, update }
}

function buildRoof() {
  const b = new Builder()
  const tin = std('#8b4b3a', 0.4, 0.6)
  for (const s of [-1, 1]) b.box([0, 3.25, s * 1.5], [6.8, 0.1, 3.3], tin, [s * 0.34, 0, 0])
  b.box([0, 3.8, 0], [6.8, 0.14, 0.3], tin)
  for (const x of [-3, 3]) b.box([x, 3.05, 0], [0.14, 0.7, 3.4], std('#d9d0bc', 0, 0.9))
  return b.build()
}

export function Marks() {
  const roofs = useRef<Group>(null)
  const lamp = useRef<PointLight>(null)
  const [next, final] = useMemo(() => [buildMark(), buildMark()], [])
  const built = useRef('')

  useFrame(({ clock }) => {
    const j = useJourney.getState()
    const target = currentTarget()
    // Nothing to point at while the plan is being made, or once you are standing at home.
    const job = !!useActivity.getState().now
    const shown = !job && (j.stage === 'plan' || j.stage === 'decide') && target?.kind !== 'destination' ? null : target
    next.update(shown, clock.elapsedTime)
    // The destination shows too, while there are still checkpoints before it.
    const end = j.stage === 'ride' || j.stage === 'meet' ? j.stops[j.stops.length - 1] : undefined
    final.update(!job && end && end !== j.stops[j.next] ? { ...end, title: end.name } : null, clock.elapsedTime)

    // Roofs for the houses near enough to see.
    const near = MAP.stops.filter((s) => s.kind === 'home' && Math.abs(s.x - focus.x) < 200 && Math.abs(s.z - focus.z) < 200)
    const key = near.map((s) => s.id).join()
    if (key !== built.current) {
      built.current = key
      const template = buildRoof()
      roofs.current!.clear()
      for (const s of near) {
        const roof = template.clone()
        roof.position.set(s.x, s.y, s.z)
        roof.rotation.y = -s.facing
        roof.name = s.id
        roofs.current!.add(roof)
      }
    }
    for (const roof of roofs.current!.children) roof.visible = roof.name !== indoors.id
    // A lamp for the hotel lobby, which the sky cannot reach. Always in the scene, so nothing recompiles.
    const l = lamp.current!
    l.intensity = indoors.kind === 'hotel' ? 14 : 0
    if (indoors.kind === 'hotel') l.position.set(indoors.x - Math.sin(indoors.facing) * 4.4, indoors.y + 2.9, indoors.z + Math.cos(indoors.facing) * 4.4)
  })

  return (
    <>
      <primitive object={next.group} />
      <primitive object={final.group} />
      <group ref={roofs} />
      <pointLight ref={lamp} color="#ffe2b0" intensity={0} distance={16} decay={1.2} />
    </>
  )
}

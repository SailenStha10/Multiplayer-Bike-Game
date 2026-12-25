// Spray thrown up by wheels and feet in water, falling back under gravity, and the rings it leaves.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial, Points, PointsMaterial, RingGeometry } from 'three'
import { splash } from '../audio/sound'
import type { Pose } from '../shared/protocol'
import { myPose, remotePoses } from '../state/live'
import { waterAt } from './map'

const DROPS = 900, RINGS = 14, GRAVITY = 9.81
const GONE = -1e5

function soft() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 32
  const g = canvas.getContext('2d')!
  const fade = g.createRadialGradient(16, 16, 0, 16, 16, 16)
  fade.addColorStop(0, '#ffffffff'); fade.addColorStop(0.5, '#ffffffaa'); fade.addColorStop(1, '#ffffff00')
  g.fillStyle = fade
  g.fillRect(0, 0, 32, 32)
  return new CanvasTexture(canvas)
}

export function Splash() {
  const { drops, rings } = useMemo(() => {
    const at = new BufferAttribute(new Float32Array(DROPS * 3).fill(GONE), 3).setUsage(DynamicDrawUsage)
    const drops = new Points(new BufferGeometry().setAttribute('position', at), new PointsMaterial({ map: soft(), color: '#eaf6f8', size: 0.17, transparent: true, opacity: 0.85, depthWrite: false }))
    drops.frustumCulled = false
    drops.renderOrder = 2 // after the water, which is see-through too
    const flat = new RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2)
    const rings = Array.from({ length: RINGS }, () => {
      const m = new Mesh(flat, new MeshBasicMaterial({ color: '#dff1f3', transparent: true, opacity: 0, depthWrite: false, side: DoubleSide }))
      m.visible = false
      m.renderOrder = 1
      return m
    })
    return { drops, rings }
  }, [])
  useEffect(() => () => { drops.geometry.dispose(); (drops.material as PointsMaterial).map?.dispose(); (drops.material as PointsMaterial).dispose(); rings[0].geometry.dispose(); rings.forEach((r) => (r.material as MeshBasicMaterial).dispose()) }, [drops, rings])
  const s = useRef({ speed: new Float32Array(DROPS * 3), floor: new Float32Array(DROPS), next: 0, ring: 0, age: new Float32Array(RINGS).fill(9), was: new Map<string, { depth: number; owed: number; ripple: number }>() })

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05), { speed, floor, age, was } = s.current
    const at = drops.geometry.getAttribute('position') as BufferAttribute, xyz = at.array as Float32Array
    const drop = (x: number, y: number, z: number, vx: number, vy: number, vz: number) => {
      const k = (s.current.next = (s.current.next + 1) % DROPS)
      xyz.set([x, y, z], k * 3)
      speed.set([vx, vy, vz], k * 3)
      floor[k] = y - 0.05
    }
    /** One thing in the water: where, which way, how fast. */
    const stir = (id: string, x: number, y: number, z: number, heading: number, pace: number, wide: number, mine: boolean) => {
      const water = waterAt(x, z), depth = water ? Math.max(0, water.y - y) : 0
      const w = was.get(id) ?? { depth, owed: 0, ripple: 0 }
      was.set(id, w)
      const fx = Math.sin(heading), fz = -Math.cos(heading), v = Math.abs(pace)
      const throwUp = (n: number, k: number) => {
        for (let i = 0; i < n; i++) {
          const side = i % 2 ? 1 : -1, out = (0.4 + Math.random()) * k, along = (Math.random() - 0.3) * wide * 2
          drop(x + fx * along - fz * side * 0.12, water!.y + 0.03, z + fz * along + fx * side * 0.12,
            -fz * side * out + fx * pace * 0.35, (0.5 + Math.random()) * k, fx * side * out + fz * pace * 0.35)
        }
      }
      if (depth > 0.04) {
        if (w.depth <= 0.04 && v > 1.5) {
          throwUp(Math.min(120, Math.round(v * 9)), Math.min(4.2, 1 + v * 0.22))
          if (mine) splash(Math.min(1, v / 14))
        }
        // Shallow water sprays; deep water churns.
        w.owed += dt * v * 44 * Math.min(1, depth * 4) * (depth > 0.7 ? 0.7 : 1)
        const n = Math.min(40, Math.floor(w.owed))
        w.owed -= n
        if (v > 0.6) throwUp(n, Math.min(3.8, 0.7 + v * 0.3))
        if ((w.ripple -= dt * (0.5 + v)) < 0) {
          w.ripple = 0.9
          const k = (s.current.ring = (s.current.ring + 1) % RINGS)
          rings[k].position.set(x, water!.y + 0.025, z)
          age[k] = 0
        }
      }
      w.depth = depth
    }
    const each = (id: string, p: Pose, mine: boolean) => {
      if (Math.abs(p[0] - myPose[0]) > 90 || Math.abs(p[2] - myPose[2]) > 90) return
      if (p[8] !== 4) stir(id, p[0], p[1], p[2], p[3], p[8] ? 0 : p[6], 0.7, mine)
      if (p[8] === 1) {
        // On foot: the pace is not sent, so it is taken from the ground covered.
        const last = steps.current.get(id) ?? [p[9], p[11]]
        steps.current.set(id, [p[9], p[11]])
        stir(id + 'f', p[9], p[10], p[11], p[12], Math.min(5, Math.hypot(p[9] - last[0], p[11] - last[1]) / Math.max(dt, 0.004)), 0.15, false)
      }
    }
    each('me', myPose, true)
    remotePoses.forEach(({ pose }, id) => each(id, pose, false))

    for (let k = 0; k < DROPS; k++) {
      const i = k * 3
      if (xyz[i + 1] === GONE) continue
      speed[i + 1] -= GRAVITY * dt
      const drag = Math.exp(-0.9 * dt)
      for (let j = 0; j < 3; j++) { speed[i + j] *= drag; xyz[i + j] += speed[i + j] * dt }
      if (xyz[i + 1] < floor[k]) xyz[i + 1] = GONE
    }
    at.needsUpdate = true
    rings.forEach((r, k) => {
      if ((age[k] += dt) > 1.8) { r.visible = false; return }
      r.visible = true
      r.scale.setScalar(0.25 + age[k] * 1.3)
      ;(r.material as MeshBasicMaterial).opacity = 0.35 * (1 - age[k] / 1.8)
    })
  })
  const steps = useRef(new Map<string, [number, number]>())

  return <><primitive object={drops} />{rings.map((r, k) => <primitive key={k} object={r} />)}</>
}

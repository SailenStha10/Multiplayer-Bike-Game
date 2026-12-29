// Smoke, or dust off the tarmac, from a back wheel spinning on the spot: yours and your friends'.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Sprite, SpriteMaterial } from 'three'
import type { Pose } from '../shared/protocol'
import { unpackFlags } from '../state/controls'
import { myPose, remotePoses } from '../state/live'
import { surfaceAt } from './map'

const PUFFS = 80, LIFE = 1.7, PER_SECOND = 26
/** The back wheel's distance behind the middle of the bike, metres */
const BEHIND = 0.72

function cloud() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const g = canvas.getContext('2d')!
  const fade = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  fade.addColorStop(0, '#ffffffcc'); fade.addColorStop(0.45, '#ffffff66'); fade.addColorStop(1, '#ffffff00')
  g.fillStyle = fade
  g.fillRect(0, 0, 64, 64)
  return new CanvasTexture(canvas)
}

export function TyreSmoke() {
  const puffs = useMemo(() => {
    const map = cloud()
    return Array.from({ length: PUFFS }, () => {
      const p = new Sprite(new SpriteMaterial({ map, transparent: true, opacity: 0, depthWrite: false }))
      p.visible = false
      p.renderOrder = 2
      return p
    })
  }, [])
  useEffect(() => () => { puffs[0].material.map?.dispose(); puffs.forEach((p) => p.material.dispose()) }, [puffs])
  const s = useRef({ age: new Float32Array(PUFFS).fill(LIFE), speed: new Float32Array(PUFFS * 3), next: 0, owed: new Map<string, number>() })

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05), { age, speed, owed } = s.current
    const each = (id: string, p: Pose) => {
      if (p[8] !== 0 || !unpackFlags(p[14]).spin || Math.abs(p[0] - myPose[0]) > 90 || Math.abs(p[2] - myPose[2]) > 90) { owed.delete(id); return }
      let due = (owed.get(id) ?? 0) + dt * PER_SECOND
      const fx = Math.sin(p[3]), fz = -Math.cos(p[3])
      const x = p[0] - fx * BEHIND, z = p[2] - fz * BEHIND
      for (; due >= 1; due--) {
        const k = (s.current.next = (s.current.next + 1) % PUFFS), puff = puffs[k]
        const back = 0.8 + Math.random() * 1.1
        puff.position.set(x, p[1] + 0.1, z)
        speed.set([-fx * back + (Math.random() - 0.5) * 0.7, 0.35 + Math.random() * 0.4, -fz * back + (Math.random() - 0.5) * 0.7], k * 3)
        age[k] = 0
        puff.material.rotation = Math.random() * Math.PI * 2
        const ground = surfaceAt(x, z)
        puff.material.color.set(ground === 'asphalt' ? '#c9cbce' : ground === 'snow' ? '#f4f8fb' : '#a68a66')
      }
      owed.set(id, due)
    }
    each('me', myPose)
    remotePoses.forEach(({ pose }, id) => each(id, pose))

    puffs.forEach((puff, k) => {
      if (age[k] >= LIFE) return
      const t = (age[k] += dt) / LIFE, i = k * 3
      puff.visible = t < 1
      // Hot air rises while the puff slows and spreads.
      const drag = Math.exp(-1.6 * dt)
      speed[i] *= drag
      speed[i + 2] *= drag
      puff.position.x += speed[i] * dt
      puff.position.y += speed[i + 1] * dt
      puff.position.z += speed[i + 2] * dt
      puff.scale.setScalar(0.3 + 1.5 * Math.sqrt(t))
      puff.material.opacity = 0.42 * Math.min(1, t * 10) * (1 - t)
    })
  })

  return <>{puffs.map((p, k) => <primitive key={k} object={p} />)}</>
}

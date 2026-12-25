// People out walking along the town streets near the rider.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Group } from 'three'
import { characterById } from '../config/characters'
import { PASSERS } from '../game/people'
import { buildRider, walkingPose, type Rider } from '../game/rider'
import { strideLength } from '../physics/walkSim'
import type { Nepal } from '../shared/nepal'
import { focus } from '../state/live'
import { MAP } from './map'

const COUNT = 14
interface Walker { rider: Rider; chain: number; i: number; t: number; way: 1 | -1; side: 1 | -1; pace: number; phase: number }

export function Crowd() {
  const root = useRef<Group>(null)
  const walkers = useMemo<Walker[]>(() => Array.from({ length: COUNT }, (_, n) => {
    const rider = buildRider(characterById(`${PASSERS[n % PASSERS.length]}|real`))
    rider.setHelmet(false)
    rider.group.visible = false
    return { rider, chain: -1, i: 0, t: 0, way: 1, side: n % 2 ? 1 : -1, pace: 0.9 + (n % 4) * 0.18, phase: n * 1.7 }
  }), [])
  useEffect(() => {
    const holder = root.current!
    walkers.forEach((w) => holder.add(w.rider.group))
    return () => { holder.clear() }
  }, [walkers])

  const search = useRef({ wait: 0, frame: 0 })
  const lanes = useMemo(() => {
    const world = MAP as Nepal
    return world.kind === 'open' ? world.net.chains.flatMap((c, i) => (c.kind !== 'highway' ? [i] : [])) : []
  }, [])

  useFrame((_, dt) => {
    const world = MAP as Nepal
    if (world.kind !== 'open') return
    let streets: number[] | null = null
    // Looking for a new street is slow work, so only a few times a second.
    const looking = (search.current.wait -= dt) <= 0
    if (looking) search.current.wait = 0.3
    const frame = ++search.current.frame
    for (const [n, w] of walkers.entries()) {
      const g = w.rider.group
      if (!g.visible || Math.hypot(g.position.x - focus.x, g.position.z - focus.z) > 90) {
        // Start again somewhere along a street near the rider, but not right on top of them.
        g.visible = false
        if (!looking || !world.paved(focus.x, focus.z)) continue
        streets ??= lanes.filter((i) => {
          const c = world.net.chains[i], end = c.points[0]
          return Math.hypot(end[0] - focus.x, end[2] - focus.z) < 45 + c.length && c.points.some((p) => Math.hypot(p[0] - focus.x, p[2] - focus.z) < 45)
        })
        if (!streets.length) continue
        w.chain = streets[Math.floor(Math.random() * streets.length)]
        const points = world.net.chains[w.chain].points
        w.i = Math.floor(Math.random() * (points.length - 1))
        w.t = Math.random()
        w.way = Math.random() < 0.5 ? 1 : -1
        const p = points[w.i]
        const away = Math.hypot(p[0] - focus.x, p[2] - focus.z)
        if (away < 8 || away > 60) continue
        g.visible = true
      }
      const chain = world.net.chains[w.chain]
      const a = chain.points[w.i], b = chain.points[w.i + 1]
      const length = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
      const off = (chain.half + 1.1) * w.side
      const x = a[0] + (b[0] - a[0]) * w.t - ((b[2] - a[2]) / length) * off
      const z = a[2] + (b[2] - a[2]) * w.t + ((b[0] - a[0]) / length) * off
      // Wait politely if the bike is in the way.
      const waiting = Math.hypot(x - focus.x, z - focus.z) < 2.2
      if (!waiting) {
        w.t += (w.way * w.pace * dt) / length
        w.phase += ((w.pace * dt) / strideLength(w.pace)) * Math.PI * 2
        if (w.t > 1 || w.t < 0) {
          w.i += w.way
          w.t = w.way > 0 ? 0 : 1
          if (w.i < 0 || w.i > chain.points.length - 2) { w.way = w.way > 0 ? -1 : 1; w.i += w.way; w.t = w.way > 0 ? 0 : 1 }
        }
      }
      // Not on another road either, as pavements meet at junctions.
      const road = world.net.nearest(x, z, 1)
      if (road && road.chain !== w.chain && road.dist < road.half + 0.3) { g.visible = false; continue }
      const ground = world.height(x, z)
      // Over water or down a bank is no place to walk: start again elsewhere.
      if (a[1] - ground > 1.1) { g.visible = false; continue }
      g.position.set(x, ground + 0.02, z)
      g.rotation.y = -Math.atan2((b[0] - a[0]) * w.way, -(b[2] - a[2]) * w.way)
      // Distant walkers need not move their limbs, and most need not every frame.
      const away = Math.hypot(x - focus.x, z - focus.z)
      if (away < 12 || (away < 45 && (frame + n) % 3 === 0)) w.rider.pose(walkingPose(w.phase, waiting ? 0 : w.pace))
    }
  })

  return <group ref={root} />
}

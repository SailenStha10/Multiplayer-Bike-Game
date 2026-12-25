// People out walking along the town streets near the rider.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Group, Raycaster, Vector3, type Object3D } from 'three'
import { characterById } from '../config/characters'
import { PASSERS } from '../game/people'
import { buildRider, walkingPose, type Rider } from '../game/rider'
import type { Nepal } from '../shared/nepal'
import { call, chatter, greet } from '../audio/dialogue'
import { focus } from '../state/live'
import { useHud } from '../state/store'
import { MAP } from './map'

const COUNT = 8
const WOMEN = new Set(['didi', 'bahini', 'aasha'])
interface Walker { female: boolean; /** How far the drawn ground is from the estimate, and when to look again */ lift: number; check: number; rider: Rider; chain: number; i: number; t: number; way: 1 | -1; side: 1 | -1; pace: number; phase: number }

const from = new Vector3(), down = new Vector3(0, -1, 0)

export function Crowd() {
  const root = useRef<Group>(null)
  const walkers = useMemo<Walker[]>(() => Array.from({ length: COUNT }, (_, n) => {
    const rider = buildRider(characterById(`${PASSERS[n % PASSERS.length]}|real`))
    rider.setHelmet(false)
    rider.group.visible = false
    return { rider, lift: 0, check: n * 0.05, female: WOMEN.has(PASSERS[n % PASSERS.length]), chain: -1, i: 0, t: 0, way: 1, side: n % 2 ? 1 : -1, pace: 0.9 + (n % 4) * 0.18, phase: n * 1.7 }
  }), [])
  useEffect(() => {
    const holder = root.current!
    walkers.forEach((w) => holder.add(Object.assign(w.rider.group, { userData: { walker: true } })))
    return () => { holder.clear() }
  }, [walkers])

  const callIn = useRef(1)
  const scene = useThree((s) => s.scene)
  const ray = useMemo(() => new Raycaster(), [])
  const floor = useRef({ meshes: [] as Object3D[], age: 0, wait: 0 })
  useFrame((_, dt) => {
    const world = MAP as Nepal
    if (world.kind !== 'open') return
    const under = floor.current
    under.wait -= dt
    if ((under.age -= dt) < 0) {
      under.age = 2
      under.meshes = []
      scene.traverse((o) => { if (o.userData.ground) under.meshes.push(o) })
    }
    // Shopkeepers call out as you go by.
    if ((callIn.current -= dt) < 0) {
      callIn.current = 1.5
      for (const stop of world.stops) {
        const d = Math.hypot(stop.x - focus.x, stop.z - focus.z)
        if (d > 9 && d < 26) { call(stop.kind, d); break }
      }
    }
    let streets: number[] | null = null
    for (const w of walkers) {
      const g = w.rider.group
      if (!g.visible || Math.hypot(g.position.x - focus.x, g.position.z - focus.z) > 90) {
        // Start again somewhere along a street near the rider, but not right on top of them.
        g.visible = false
        if (!world.paved(focus.x, focus.z)) continue
        streets ??= world.net.chains.flatMap((c, i) => (c.kind !== 'highway' && c.points.some((p) => Math.hypot(p[0] - focus.x, p[2] - focus.z) < 45) ? [i] : []))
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
      const off = (chain.half + 0.95) * w.side
      const x = a[0] + (b[0] - a[0]) * w.t - ((b[2] - a[2]) / length) * off
      const z = a[2] + (b[2] - a[2]) * w.t + ((b[0] - a[0]) / length) * off
      // Stop to talk, or wait politely if the bike is in the way.
      const away = Math.hypot(x - focus.x, z - focus.z)
      const slow = useHud.getState().kmh < 14
      const waiting = away < 2.2 || (slow && away < 4.5)
      if (slow && away < 7) greet(w.female, away)
      else if (away > 7 && away < 16) chatter(away)
      if (!waiting) {
        w.t += (w.way * w.pace * dt) / length
        w.phase += w.pace * dt * 3.6
        if (w.t > 1 || w.t < 0) {
          w.i += w.way
          w.t = w.way > 0 ? 0 : 1
          if (w.i < 0 || w.i > chain.points.length - 2) { w.way = w.way > 0 ? -1 : 1; w.i += w.way; w.t = w.way > 0 ? 0 : 1 }
        }
      }
      // Not on another road either, as pavements meet at junctions.
      const road = world.net.nearest(x, z, 1)
      if (road && road.chain !== w.chain && road.dist < road.half + 0.3) { g.visible = false; continue }
      // Stand on what is drawn: the footpath in towns, otherwise the sloping verge.
      const road_y = a[1] + (b[1] - a[1]) * w.t
      // Over water or down a bank is no place to walk: start again elsewhere.
      if (road_y - world.height(x, z) > 1.1) { g.visible = false; continue }
      const kerbed = chain.kind !== 'lane' && ['city', 'lake', 'newar', 'terai'].includes(world.styleAt(a[0], a[2]) ?? '') && world.paved(a[0], a[2])
      // Where another road or its footpath runs under their feet, stand on that instead.
      const over = world.net.nearest(x, z, 1)
      const crossing = over && over.chain !== w.chain && over.dist < over.half + 2 && Math.abs(over.y - road_y) < 0.8
      const foot = crossing ? Math.max(road_y + (kerbed ? 0.1 : -0.25), over.y + (kerbed && over.dist > over.half ? 0.1 : 0)) : road_y + (kerbed ? 0.1 : -0.25)
      // The drawn ground has the last word, so nobody sinks into a footpath or forecourt.
      // One walker at a time, and only those near enough to see it.
      if ((w.check -= dt) < 0 && away < 35 && under.wait < 0) {
        w.check = 0.8
        under.wait = 0.1
        ray.set(from.set(x, foot + 1.2, z), down)
        const hit = ray.intersectObjects(under.meshes, false)[0]
        w.lift = hit && Math.abs(hit.point.y - foot) < 0.7 ? hit.point.y - foot : 0
      }
      g.position.set(x, foot + w.lift, z)
      g.rotation.y = waiting && away > 2.2 ? Math.atan2(x - focus.x, z - focus.z) : -Math.atan2((b[0] - a[0]) * w.way, -(b[2] - a[2]) * w.way)
      // Distant walkers need not move their limbs.
      if (away < 32) w.rider.pose(walkingPose(w.phase, waiting ? 0 : 1))
    }
  })

  return <group ref={root} />
}

// A little traffic. Where each vehicle is follows from the game clock alone, so friends see the
// same bus on the same bend; it only waits when your bike is in its way.
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import { Group, Quaternion, Vector3 } from 'three'
import { engine, horn, type Engine } from '../audio/sound'
import type { Nepal } from '../shared/nepal'
import type { Chain } from '../shared/network'
import { gameMinutes } from '../state/clock'
import { debug, focus, remotePoses } from '../state/live'
import { MAP } from './map'
import { giveBack, SIZE, takeVehicle, warmVehicles, type Vehicle, type VehicleKind } from './vehicles'

/** One vehicle for roughly this many metres of highway. */
const SPACING = 420
const SPEED: Record<VehicleKind, number> = { car: 9.5, bus: 7.5, truck: 6.5, motorbike: 10.5 } // about 25-35 km/h
const VIEW = 210

/** A highway run: chains joined end to end, so vehicles drive through junctions. */
interface Road { points: number[][]; at: number[]; length: number; box: number[] }
interface Plan { road: number; kind: VehicleKind; variant: number; offset: number; lag: number; honked: number }

function highways(world: Nepal): Road[] {
  const used = new Set<Chain>()
  const roads: Road[] = []
  for (const first of world.net.chains) {
    if (first.kind !== 'highway' || used.has(first)) continue
    used.add(first)
    const points: number[][] = [...first.points]
    let end = first.b
    for (;;) {
      const next = world.net.nodes[end].links.map((l) => world.net.chains[l]).find((c) => c.kind === 'highway' && !used.has(c))
      if (!next) break
      used.add(next)
      const forward = next.a === end
      points.push(...(forward ? next.points : [...next.points].reverse()).slice(1))
      end = forward ? next.b : next.a
    }
    const at = [0]
    for (let i = 1; i < points.length; i++) at.push(at[i - 1] + Math.hypot(points[i][0] - points[i - 1][0], points[i][2] - points[i - 1][2]))
    const xs = points.map((p) => p[0]), zs = points.map((p) => p[2])
    roads.push({ points, at, length: at[at.length - 1], box: [Math.min(...xs) - VIEW, Math.min(...zs) - VIEW, Math.max(...xs) + VIEW, Math.max(...zs) + VIEW] })
  }
  return roads
}

export function Traffic() {
  const root = useRef<Group>(null)
  const { world, rapier } = useRapier()
  const { roads, plans } = useMemo(() => {
    const roads = highways(MAP as Nepal)
    const plans: Plan[] = []
    roads.forEach((r, n) => {
      if (r.length < 150) return
      for (let k = 0; k < Math.max(1, Math.round(r.length / SPACING)); k++) {
        const i = plans.length
        plans.push({ road: n, kind: (['car', 'motorbike', 'bus', 'truck', 'motorbike', 'car', 'truck', 'bus', 'motorbike'] as const)[i % 9], variant: i, offset: ((i * 0.618) % 1) * r.length * 2, lag: 0, honked: 0 })
      }
    })
    return { roads, plans }
  }, [])
  const live = useRef(new Map<number, { vehicle: Vehicle; body: ReturnType<typeof world.createRigidBody>; motor: Engine | null }>())

  const remove = (i: number) => {
    const v = live.current.get(i)!
    v.motor?.stop()
    giveBack(v.vehicle, plans[i].kind, plans[i].variant)
    world.removeRigidBody(v.body)
    live.current.delete(i)
  }
  useEffect(() => () => { for (const i of [...live.current.keys()]) remove(i) }, [])

  const warm = useRef(false), heard = useRef(-1)
  const q = useMemo(() => new Quaternion(), []), up = useMemo(() => new Vector3(0, 1, 0), [])

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    // Shapes are made while the world loads, one a frame.
    if (!warm.current) warm.current = !warmVehicles()
    const seconds = gameMinutes() // one game minute passes each second
    let nearest = Infinity, loud = -1
    plans.forEach((plan, index) => {
      const road = roads[plan.road]
      if (focus.x < road.box[0] || focus.z < road.box[1] || focus.x > road.box[2] || focus.z > road.box[3]) {
        if (live.current.has(index)) remove(index)
        return
      }
      const speed = SPEED[plan.kind]
      // Up the road and back again, so nothing ever jumps.
      const round = (((plan.offset + (seconds - plan.lag) * speed) % (road.length * 2)) + road.length * 2) % (road.length * 2)
      const forward = round < road.length
      const s = forward ? round : road.length * 2 - round
      let lo = 0, hi = road.at.length - 1
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (road.at[m] > s) hi = m; else lo = m }
      const a = road.points[lo], b = road.points[hi]
      const t = (s - road.at[lo]) / (road.at[hi] - road.at[lo] || 1)
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
      const way = forward ? 1 : -1
      const dx = ((b[0] - a[0]) / l) * way, dz = ((b[2] - a[2]) / l) * way
      // Nepal drives on the left.
      const off = 1.75
      const x = a[0] + (b[0] - a[0]) * t + dz * off, z = a[2] + (b[2] - a[2]) * t - dx * off
      const y = a[1] + (b[1] - a[1]) * t
      const away = Math.hypot(x - focus.x, z - focus.z)
      if (away > VIEW) { if (live.current.has(index)) remove(index); return }

      let entry = live.current.get(index)
      if (!entry) {
        const vehicle = takeVehicle(plan.kind, plan.variant)
        root.current!.add(vehicle.group)
        const body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + 1, z))
        const [hw, hh, hl] = SIZE[plan.kind]
        world.createCollider(rapier.ColliderDesc.cuboid(hw, hh, hl), body)
        live.current.set(index, (entry = { vehicle, body, motor: null }))
      }

      // Anyone in the lane just ahead, you or a friend? Wait, and say so.
      const inWay = (px: number, py: number, pz: number) => {
        const ahead = (px - x) * dx + (pz - z) * dz, aside = Math.abs((px - x) * dz - (pz - z) * dx)
        return ahead > 0 && ahead < SIZE[plan.kind][2] + 12 && aside < 1.9 && Math.abs(py - y) < 3
      }
      let blocked = inWay(focus.x, focus.y, focus.z)
      for (const { pose } of remotePoses.values()) {
        if (blocked) break
        blocked = pose[8] ? inWay(pose[9], pose[10], pose[11]) : inWay(pose[0], pose[1], pose[2])
      }
      if (blocked) {
        plan.lag += dt
        if (seconds - plan.honked > 7 || seconds < plan.honked) { plan.honked = seconds; horn(plan.kind === 'motorbike' ? 'bike' : plan.kind, 0.8) }
      }

      const yaw = Math.atan2(-dx, -dz)
      const pitch = Math.atan2((b[1] - a[1]) * way, l)
      const g = entry.vehicle.group
      g.position.set(x, y + 0.04, z)
      // Never draw a vehicle round the camera.
      const eyeAlong = (camera.position.x - x) * dx + (camera.position.z - z) * dz, eyeAside = (camera.position.x - x) * dz - (camera.position.z - z) * dx
      const [hw, hh, hl] = SIZE[plan.kind]
      g.visible = Math.abs(eyeAlong) > hl + 0.8 || Math.abs(eyeAside) > hw + 0.6 || camera.position.y - y > hh * 2 + 0.8
      g.rotation.set(pitch, yaw, 0, 'YXZ')
      entry.vehicle.detail(away < 38)
      if (!blocked) for (const w of entry.vehicle.wheels) w.rotation.x -= (speed * dt) / entry.vehicle.radius
      q.setFromAxisAngle(up, yaw)
      entry.body.setNextKinematicTranslation({ x, y: y + SIZE[plan.kind][1] + 0.25, z })
      entry.body.setNextKinematicRotation(q)
      if (away < nearest) {
        nearest = away
        loud = index
        if (import.meta.env.DEV) debug.vehicle = { x, y, z, heading: Math.atan2(dx, -dz), kind: plan.kind }
      }
      // Only the nearest is heard, so only it has an engine running.
      if (entry.motor && index !== heard.current) { entry.motor.stop(); entry.motor = null }
    })
    // Only the nearest is worth hearing.
    heard.current = loud
    const entry = live.current.get(loud)
    if (entry) {
      const kind = plans[loud].kind
      entry.motor ??= engine(kind === 'truck' ? 'classic350' : kind === 'bus' ? 'meteor350' : kind === 'motorbike' ? 'pulsar220f' : 'speed400', 'world')
      entry.motor.set(kind === 'car' ? 2400 : 1500, 0.5, Math.max(0, 1 - nearest / 70) ** 2 * 1.4)
    }
  })

  return <group ref={root} />
}

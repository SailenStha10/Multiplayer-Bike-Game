// A little traffic. Where each vehicle is follows from the game clock alone, so friends see the
// same bus on the same bend; it waits when your bike is in its way, at a red light and behind another.
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import { Group, Quaternion, Vector3 } from 'three'
import { engine, horn, type Engine } from '../audio/sound'
import type { Nepal } from '../shared/nepal'
import type { Chain } from '../shared/network'
import { lightColour } from '../shared/street'
import { gameMinutes } from '../state/clock'
import { debug, focus, remotePoses } from '../state/live'
import { useSettings } from '../state/store'
import { MAP } from './map'
import { stopsOf } from './valley/signals'
import { HEADWAY, toursOf, type Tour } from './valley/tours'
import { giveBack, SIZE, takeVehicle, warmVehicles, type Vehicle, type VehicleKind } from './vehicles'

/** One vehicle for roughly this many metres of highway. */
const SPACING = 420
const SPEED: Record<VehicleKind, number> = { car: 9.5, bus: 7.5, truck: 6.5, motorbike: 10.5, microbus: 8.5 } // about 25-35 km/h
const VIEW = 210
/** In the city everything keeps one pace, about 27 km/h, and only so many are drawn. */
const CITY = 7.5
const MOST = { low: 8, medium: 13, high: 18, ultra: 18 }

/** A highway run: chains joined end to end, so vehicles drive through junctions. */
interface Road { points: number[][]; at: number[]; length: number; box: number[]; /** A closed round of the valley's streets */ tour?: Tour }
interface Plan { road: number; kind: VehicleKind; variant: number; offset: number; lag: number; honked: number; /** 1 at full speed, 0 standing */ pace: number }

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
        plans.push({ road: n, kind: (['car', 'motorbike', 'bus', 'truck', 'motorbike', 'car', 'truck', 'bus', 'motorbike'] as const)[i % 9], variant: i, offset: ((i * 0.618) % 1) * r.length * 2, lag: 0, honked: 0, pace: 1 })
      }
    })
    const open = MAP as Nepal
    if (open.kind === 'open' && open.valley) for (const tour of toursOf(open.net, stopsOf(open))) {
      const xs = tour.points.map((p) => p[0]), zs = tour.points.map((p) => p[2]), n = roads.length, count = Math.max(1, Math.round(tour.length / HEADWAY))
      roads.push({ ...tour, tour, box: [Math.min(...xs) - VIEW, Math.min(...zs) - VIEW, Math.max(...xs) + VIEW, Math.max(...zs) + VIEW] })
      for (let k = 0; k < count; k++) {
        const i = plans.length, kind = (['motorbike', 'car', 'motorbike', 'car', 'bus', 'motorbike', 'car', 'motorbike'] as const)[i % 8]
        plans.push({ road: n, kind: kind === 'bus' && !tour.wide && k % 3 ? 'car' : kind, variant: i * 5 + (i >> 3), offset: ((k + ((i * 0.618) % 1) * 0.45) / count) * tour.length, lag: 0, honked: 0, pace: 1 })
      }
    }
    return { roads, plans }
  }, [])
  const live = useRef(new Map<number, { vehicle: Vehicle; body: ReturnType<typeof world.createRigidBody>; motor: Engine | null; x: number; z: number; dx: number; dz: number; long: number }>())
  const quality = useSettings((s) => s.quality), frame = useRef({ n: 0, x: 0, z: 0, fresh: 0 })

  const remove = (i: number) => {
    const v = live.current.get(i)!
    v.motor?.stop()
    giveBack(v.vehicle, plans[i].kind, plans[i].variant)
    world.removeRigidBody(v.body)
    live.current.delete(i)
    // Out of sight it falls in with the clock again, where friends see it.
    if (roads[plans[i].road].tour) { plans[i].lag = 0; plans[i].pace = 1 }
  }
  useEffect(() => () => { for (const i of [...live.current.keys()]) remove(i) }, [])

  const warm = useRef(false), heard = useRef(-1)
  const q = useMemo(() => new Quaternion(), []), up = useMemo(() => new Vector3(0, 1, 0), [])

  useFrame(({ camera }, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    // Shapes are made while the world loads, one a frame.
    if (!warm.current) warm.current = !warmVehicles()
    const seconds = gameMinutes() // one game minute passes each second
    let nearest = Infinity, loud = -1, city = 0
    const f = frame.current
    f.n++
    // Just arrived somewhere: vehicles may appear close by. Otherwise they only come in from a distance.
    if (Math.hypot(focus.x - f.x, focus.z - f.z) > 60) f.fresh = 3
    f.x = focus.x; f.z = focus.z; f.fresh -= dt
    for (const i of live.current.keys()) if (roads[plans[i].road].tour) city++
    plans.forEach((plan, index) => {
      const road = roads[plan.road], tour = road.tour
      // The many that are out of sight take turns to be looked at.
      if (tour && !live.current.has(index) && (index + f.n) % 12 && f.fresh < 2) return
      if (focus.x < road.box[0] || focus.z < road.box[1] || focus.x > road.box[2] || focus.z > road.box[3]) {
        if (live.current.has(index)) remove(index)
        return
      }
      const speed = tour ? CITY : SPEED[plan.kind]
      // Up the road and back again, so nothing ever jumps.
      const whole = tour ? road.length : road.length * 2
      const round = (((plan.offset + (seconds - plan.lag) * speed) % whole) + whole) % whole
      const forward = tour ? true : round < road.length
      const s = forward ? round : road.length * 2 - round
      let lo = 0, hi = road.at.length - 1
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (road.at[m] > s) hi = m; else lo = m }
      const a = road.points[lo], b = road.points[hi]
      const t = (s - road.at[lo]) / (road.at[hi] - road.at[lo] || 1)
      const l = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1
      const way = forward ? 1 : -1
      const dx = ((b[0] - a[0]) / l) * way, dz = ((b[2] - a[2]) / l) * way
      // Nepal drives on the left.
      const off = tour ? 0 : 1.75
      const x = a[0] + (b[0] - a[0]) * t + dz * off, z = a[2] + (b[2] - a[2]) * t - dx * off
      const y = a[1] + (b[1] - a[1]) * t
      const away = Math.hypot(x - focus.x, z - focus.z)
      if (away > VIEW) { if (live.current.has(index)) remove(index); return }

      let entry = live.current.get(index)
      if (!entry) {
        // Fewer at night, and never more than the picture can carry.
        const hour = seconds / 60
        if (tour && (city >= MOST[quality] || (away < 95 && f.fresh < 0) || ((hour > 21.5 || hour < 5) && index % 3))) return
        if (tour) city++
        const vehicle = takeVehicle(plan.kind, plan.variant)
        root.current!.add(vehicle.group)
        const body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + 1, z))
        const [hw, hh, hl] = SIZE[plan.kind]
        world.createCollider(rapier.ColliderDesc.cuboid(hw, hh, hl), body)
        live.current.set(index, (entry = { vehicle, body, motor: null, x, z, dx, dz, long: hl }))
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
      let free = blocked ? 0 : 1
      if (tour) {
        const hl = SIZE[plan.kind][2]
        // Behind another going the same way, or at a red light: slow down in good time.
        for (const [other, o] of live.current) {
          if (other === index || o.dx * dx + o.dz * dz < 0.5) continue
          const ahead = (o.x - x) * dx + (o.z - z) * dz, aside = Math.abs((o.x - x) * dz - (o.z - z) * dx), gap = ahead - hl - o.long
          if (ahead > 0 && gap < 11 && aside < 1.5) free = Math.min(free, Math.max(0, (gap - 2) / 9))
        }
        for (const stop of tour.stops) {
          const d = stop.at - s - hl
          if (d < -1.5 || d > 15) continue
          if (lightColour(stop.junction, stop.axis, seconds) !== 'green' && (d > 0 || plan.pace < 0.3)) free = Math.min(free, Math.max(0, (d - 0.4) / 13))
        }
        // Then a little quicker than usual, until it is where the clock says.
        const target = free < 0.98 ? free : plan.lag > 0.2 ? 1.15 : 1
        plan.pace += (target - plan.pace) * Math.min(1, dt * (target < plan.pace ? 5 : 1.6))
        if (free < 0.02 && plan.pace < 0.04) plan.pace = 0
        plan.lag = Math.max(0, plan.lag + (1 - plan.pace) * dt)
      }
      Object.assign(entry, { x, z, dx, dz })
      if (blocked) {
        if (!tour) plan.lag += dt
        if (seconds - plan.honked > 7 || seconds < plan.honked) { plan.honked = seconds; horn(plan.kind === 'motorbike' ? 'bike' : plan.kind === 'microbus' ? 'car' : plan.kind, 0.8) }
      }

      let yaw = Math.atan2(-dx, -dz)
      if (tour) {
        // Turned toward a spot a little ahead, so it comes round a bend smoothly.
        const on = (s + 2.4) % road.length
        let k = lo
        while (k < road.at.length - 2 && road.at[k + 1] < on) k++
        if (on < s) k = 0
        const p = road.points[k], n = road.points[k + 1], u = (on - road.at[k]) / (road.at[k + 1] - road.at[k] || 1), hx = p[0] + (n[0] - p[0]) * u - x, hz = p[2] + (n[2] - p[2]) * u - z
        if (Math.hypot(hx, hz) > 0.5) yaw = Math.atan2(-hx, -hz)
      }
      const pitch = Math.atan2((b[1] - a[1]) * way, l)
      const g = entry.vehicle.group
      g.position.set(x, y + 0.04, z)
      // Never draw a vehicle round the camera.
      const eyeAlong = (camera.position.x - x) * dx + (camera.position.z - z) * dz, eyeAside = (camera.position.x - x) * dz - (camera.position.z - z) * dx
      const [hw, hh, hl] = SIZE[plan.kind]
      g.visible = Math.abs(eyeAlong) > hl + 0.8 || Math.abs(eyeAside) > hw + 0.6 || camera.position.y - y > hh * 2 + 0.8
      g.rotation.set(pitch, yaw, 0, 'YXZ')
      entry.vehicle.detail(away < 38)
      const rolling = tour ? plan.pace : blocked ? 0 : 1
      if (rolling) for (const w of entry.vehicle.wheels) w.rotation.x -= (speed * rolling * dt) / entry.vehicle.radius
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

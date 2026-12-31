// The people and vehicles of Tribhuvan airport, drawn: steps, buses, tugs and baggage trains round the
// aircraft, passengers with trolleys and cases, families with garlands at the rail, taxis and cars. Where
// and when follows from the clock (airport-life.ts); they only wait when a rider is in the way.
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import { CylinderGeometry, Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, TorusGeometry, Vector3 } from 'three'
import { characterById, type Character } from '../../config/characters'
import { passerBy, turnToMove } from '../../game/people'
import { buildRider, standingPose, strideRate, walkingPose, type Rider } from '../../game/rider'
import type { Nepal } from '../../shared/nepal'
import { gameMinutes } from '../../state/clock'
import { debug, focus, remotePoses } from '../../state/live'
import { useSettings } from '../../state/store'
import { MAP } from '../map'
import { giveBack, takeVehicle, type Vehicle, type VehicleKind } from '../vehicles'
import { allLife, cartOf, CARTS, floorAt, placeOf, ROOM, type Doer, type Gear, type Machine, type Person, type Place } from './airport-life'
import { allVisits, poseOf } from './flights'
import { caseShape, coneShape, CASE_INKS, crowd, gearModel, luggage, trolleyShape } from './ground-gear'
import { townsfolk } from './townsfolk'

/** People in full, simple walkers, and how far off vehicles and walkers are shown */
export const LOOK = { low: { people: 4, walkers: 24, cars: 130, far: 110 }, medium: { people: 8, walkers: 56, cars: 200, far: 170 }, high: { people: 14, walkers: 90, cars: 300, far: 240 }, ultra: { people: 14, walkers: 90, cars: 340, far: 260 } }
/** People this near are drawn in full */
const NEAR = 38
const KIND: Partial<Record<Gear, VehicleKind>> = { car: 'car', taxi: 'car', van: 'microbus' }
const INKS = ['#8c3b33', '#3f5573', '#6b6f4a', '#c9bfae', '#5d4a66', '#a8823f', '#4a4d52', '#d6d0c2', '#2f6660', '#9a6a72', '#7a5238']
/** In a hi-vis vest, and in a guard's blue shirt */
const VEST = '#ee7a1a'
const crew = (n: number): Character => ({ ...townsfolk(n), ...characterById('suman|tshirt'), jacket: VEST, accent: '#e8e23a', trousers: '#27324a', boots: '#17181a', backpack: false, helmet: 'open', wears: n % 2 ? ['cap'] : [] })
const guard: Character = { ...crew(1), jacket: '#8fa9c4', accent: '#8fa9c4', trousers: '#1f2733', wears: ['cap'] }

interface Shown { group: Group; vehicle: Vehicle | null; carts: Group[]; body: ReturnType<ReturnType<typeof useRapier>['world']['createRigidBody']> | null; place: Partial<Place> }
interface Figure { rider: Rider; sort: 'traveller' | 'crew' | 'guard'; who: string | null; phase: number; garland: Mesh; wands: Mesh[]; yaw: number }

export function AirportLife() {
  const quality = useSettings((s) => s.quality)
  const root = useRef<Group>(null)
  const { world, rapier } = useRapier()
  const valley = (MAP as Nepal).valley
  const life = useMemo(() => (valley ? allLife() : null), [])
  const shown = useRef(new Map<string, Shown>()), lags = useRef(new Map<string, number>()), walked = useRef(new Map<string, { s: number; leg: unknown; phase: number }>()), figures = useRef<Figure[]>([]), frame = useRef(0)
  const places = useMemo(() => new Map<string, Partial<Place>>(), [])
  const m = useMemo(() => ({ q: new Quaternion(), up: new Vector3(0, 1, 0), at: new Vector3(), one: new Vector3(1, 1, 1), matrix: new Matrix4(), size: new Vector3() }), [])
  const many = useMemo(() => ({ walkers: crowd(LOOK.high.walkers), cases: luggage(caseShape(), 60), trolleys: luggage(trolleyShape(), 60), cones: luggage(coneShape(), 48), flower: new MeshStandardMaterial({ color: '#f08a12', roughness: 0.9 }), wand: new MeshStandardMaterial({ color: '#ff5a1c', emissive: '#ff3c00', emissiveIntensity: 1.6 }), ring: new TorusGeometry(0.15, 0.032, 6, 18), stick: new CylinderGeometry(0.022, 0.018, 0.42, 7).translate(0, 0.24, 0) }), [])

  const drop = (g: Machine) => {
    const s = shown.current.get(g.id)
    if (!s) return
    if (s.vehicle) giveBack(s.vehicle, KIND[g.gear]!, lookOf(g)); else s.group.removeFromParent()
    for (const c of s.carts) c.removeFromParent()
    if (s.body) world.removeRigidBody(s.body)
    shown.current.delete(g.id)
  }
  const clear = () => { life?.machines.forEach(drop); for (const f of figures.current) f.rider.group.removeFromParent(); figures.current = [] }
  useEffect(() => () => clear(), [])
  useEffect(clear, [quality])

  useFrame((_, raw) => {
    if (!valley || !life || !root.current) return
    const look = LOOK[quality], holder = root.current
    if (Math.hypot(valley.x - 700 - focus.x, valley.z - 1200 - focus.z) > 1100) { if (holder.visible) { holder.visible = false; clear() } return }
    holder.visible = true
    const dt = Math.min(raw, 0.1), now = gameMinutes(), n = ++frame.current, lag = lags.current
    /** Riders, whom everyone lets pass */
    const riders: [number, number][] = [[focus.x, focus.z]]
    for (const { pose } of remotePoses.values()) riders.push(pose[8] ? [pose[9], pose[11]] : [pose[0], pose[2]])
    const blocked = (x: number, z: number, dx: number, dz: number, long: number, wide: number) => riders.some(([a, b]) => { const u = (a - x) * dx + (b - z) * dz, v = Math.abs((a - x) * dz - (b - z) * dx); return u > 0 && u < long && v < wide })
    /** Where someone is, a little behind the clock if they had to wait; what was lost is made up slowly. */
    const placed = (d: Doer, half: number, room: number, wide: number): Place | null => {
      const late = lag.get(d.id) ?? 0, to = places.get(d.id) ?? places.set(d.id, {}).get(d.id)!, p = placeOf(d, now - late, half, to)
      if (!p) { if (late) lag.delete(d.id); return null }
      const way = Math.sign(p.speed) || 1, stop = p.speed && p.leg.tow === undefined && blocked(valley.x + p.x, valley.z + p.z, p.dx * way, p.dz * way, half + room, wide)
      if (stop) lag.set(d.id, late + dt); else if (late) { if (late < 0.02) lag.delete(d.id); else lag.set(d.id, Math.max(0, late - dt * 0.25)) }
      return p
    }

    // ---- vehicles
    let fresh = 0, vehicles = 0
    for (const g of life.machines) {
      const [hw, hl] = ROOM[g.gear], p = placed(g, hl * 0.62, Math.abs(places.get(g.id)?.speed ?? 0) > 4 ? 7 : 3, hw + 0.7)
      if (!p) { drop(g); continue }
      const x = valley.x + p.x, z = valley.z + p.z, away = Math.hypot(x - focus.x, z - focus.z)
      if (away > look.cars + 20 || (away > look.cars && !shown.current.has(g.id))) { drop(g); continue }
      let s = shown.current.get(g.id)
      if (!s) {
        if (fresh++) continue
        const kind = KIND[g.gear], vehicle = kind ? takeVehicle(kind, lookOf(g)) : null, group = vehicle ? vehicle.group : gearModel(g.gear as 'bus', g.gear === 'bus' || g.gear === 'stairs' ? g.look && (g.gear === 'stairs' ? 1 : 3) * +(g.gear === 'stairs' || g.id === 'busD') : 0)
        s = { group, vehicle, body: null, place: p, carts: g.gear === 'baggage' ? CARTS.map((_, k) => gearModel('cart', k)) : [] }
        shown.current.set(g.id, s)
        holder.add(group, ...s.carts)
      }
      vehicles++
      s.vehicle?.detail(away < 55)
      const floor = floorAt(p.x, p.z), slope = Math.atan2(valley.ground(x + p.dx * hl * 0.7, z + p.dz * hl * 0.7) - valley.ground(x - p.dx * hl * 0.7, z - p.dz * hl * 0.7), hl * 1.4), yaw = Math.atan2(-p.dx, -p.dz), y = valley.ground(x, z) + Math.min(floor, 0.06)
      s.group.position.set(x, y, z); s.group.rotation.set(slope, yaw, 0, 'YXZ')
      if (s.vehicle && p.speed) for (const w of s.vehicle.wheels) w.rotation.x -= (p.speed * dt) / s.vehicle.radius
      s.carts.forEach((c, k) => { const q = cartOf(p, CARTS[k]), cx = valley.x + q.x, cz = valley.z + q.z; c.position.set(cx, valley.ground(cx, cz) + 0.06, cz); c.rotation.y = Math.atan2(-q.dx, -q.dz) })
      // Solid while a rider is near enough to touch it.
      const tall = g.gear === 'bus' ? 1.5 : g.gear === 'tug' || g.gear === 'baggage' ? 0.8 : 1
      if (away < 40 && !s.body) { s.body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + tall + 0.2, z)); world.createCollider(rapier.ColliderDesc.cuboid(hw, tall, hl), s.body) }
      else if (away > 55 && s.body) { world.removeRigidBody(s.body); s.body = null }
      if (s.body) { s.body.setNextKinematicTranslation({ x, y: y + tall + 0.2, z }); s.body.setNextKinematicRotation(m.q.setFromAxisAngle(m.up, yaw)) }
    }

    // ---- people
    const about: { d: Person; p: Place; x: number; z: number; far: number; phase: number }[] = []
    for (const d of life.people) {
      const p = placed(d, 0.25, 0.9, 0.55)
      if (!p) { walked.current.delete(d.id); continue }
      const x = valley.x + p.x, z = valley.z + p.z, far = Math.hypot(x - focus.x, z - focus.z)
      if (far > look.far) { walked.current.delete(d.id); continue }
      // Steps follow the ground covered, so that feet never slide.
      let w = walked.current.get(d.id)
      if (!w) walked.current.set(d.id, (w = { s: p.s, leg: p.leg, phase: d.who }))
      if (w.leg === p.leg) w.phase += Math.max(0, p.s - w.s) * strideRate(Math.max(0.6, p.speed)); w.leg = p.leg; w.s = p.s
      about.push({ d, p, x, z, far, phase: w.phase })
    }
    about.sort((a, b) => a.far - b.far)
    const sortOf = (d: Person): Figure['sort'] => (d.role === 'guard' ? 'guard' : d.role === 'marshaller' || d.role === 'ramp' ? 'crew' : 'traveller')
    // At most so many in full, among them no more than three of the staff.
    const caps = { traveller: look.people - 3, crew: 2, guard: 1 }, chosen = new Map<string, (typeof about)[number]>(), count = { traveller: 0, crew: 0, guard: 0 }
    for (const a of about) { const k = sortOf(a.d); if (a.far < NEAR && count[k] < caps[k]) { count[k]++; chosen.set(a.d.id, a) } }
    for (const k of ['traveller', 'crew', 'guard'] as const) {
      const have = figures.current.filter((f) => f.sort === k).length
      if (have >= count[k]) continue
      const rider = buildRider(k === 'traveller' ? townsfolk(have * 3 + 5) : k === 'crew' ? crew(have) : guard)
      rider.setHelmet(false); passerBy(rider)
      const garland = new Mesh(many.ring, many.flower), wands = [0, 1].map(() => new Mesh(many.stick, many.wand))
      rider.group.add(garland, ...wands); holder.add(rider.group)
      figures.current.push({ rider, sort: k, who: null, phase: have, garland, wands, yaw: 0 })
      break
    }
    for (const f of figures.current) if (f.who && !chosen.has(f.who)) f.who = null
    const taken = new Set(figures.current.map((f) => f.who))
    figures.current.forEach((f, i) => {
      if (!f.who) { for (const [id, a] of chosen) if (!taken.has(id) && sortOf(a.d) === f.sort) { f.who = id; taken.add(id); f.yaw = Math.atan2(-a.p.dx, -a.p.dz); break } }
      const a = f.who ? chosen.get(f.who)! : null, g = f.rider.group
      g.visible = !!a
      if (!a) return
      const { p, d } = a, turn = Math.atan2(-p.dx, -p.dz) - f.yaw
      f.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 7)
      g.position.set(a.x, valley.ground(a.x, a.z) + floorAt(p.x, p.z) + p.up, a.z); g.rotation.y = f.yaw
      if (!turnToMove(a.far, n, i)) return
      const seconds = now + d.who * 7.3, moving = p.speed > 0.05, pose = moving || d.role === 'guard' || d.role === 'marshaller' || p.carry === 'trolley' ? walkingPose(a.phase, p.speed) : standingPose(d.who, d.role === 'family' ? 'look' : (['phone', 'look', 'talk'] as const)[d.who % 3], seconds)
      f.garland.visible = p.carry === 'garland'; f.wands[0].visible = f.wands[1].visible = d.role === 'marshaller'
      if (p.carry === 'trolley') { pose.hands[0].set(-0.24, 1.04, -0.4); pose.hands[1].set(0.24, 1.04, -0.4); pose.loose = false }
      else if (p.carry === 'case') pose.hands[1].set(0.27, 0.86, 0.2)
      else if (p.carry === 'garland') { pose.hands[0].set(-0.15, 1.12, -0.3); pose.hands[1].set(0.15, 1.12, -0.3); pose.loose = false; f.garland.position.set(0, 1.02, -0.33) }
      if (d.role === 'marshaller') {
        // Beckoning it on; then both wands crossed overhead: stop.
        const v = d.visit === undefined ? null : allVisits()[d.visit], q = v && poseOf(v, now, () => 0), on = !!q && q.phase !== 'gone' && q.phase !== 'parked' && q.speed > 0.25, halt = !!q && ((q.speed <= 0.25 && q.phase !== 'parked') || (q.phase === 'parked' && q.tau - v!.stands < 5)), wave = 0.5 + 0.5 * Math.sin(now * 4.2)
        if (!moving && (on || halt)) for (const s of [0, 1]) { const k = s ? 1 : -1; pose.hands[s].set(k * (halt ? 0.09 : 0.42), halt ? 1.95 : 1.28 + wave * 0.42, halt ? -0.12 : -0.22 - wave * 0.1); f.wands[s].position.copy(pose.hands[s]); f.wands[s].rotation.set(-0.15, 0, halt ? k * 0.55 : -k * 0.12) }
        else for (const s of [0, 1]) { f.wands[s].position.copy(pose.hands[s]); f.wands[s].rotation.set(Math.PI - 0.3, 0, 0) }
        pose.loose = false
      }
      f.rider.pose(pose)
    })
    // Everyone further off, and all the luggage.
    let k = 0, cases = 0, trolleys = 0
    for (const a of about) {
      const { p, d } = a, near = taken.has(d.id)
      if (!near && k >= look.walkers) continue
      const fig = near ? figures.current.find((f) => f.who === d.id) : undefined
      m.at.set(a.x, valley.ground(a.x, a.z) + floorAt(p.x, p.z) + p.up, a.z); m.q.setFromAxisAngle(m.up, fig ? fig.yaw : Math.atan2(-p.dx, -p.dz))
      m.matrix.compose(m.at, m.q, m.size.setScalar(near ? 1 : 0.94 + ((d.who * 13) % 11) / 100))
      if (!near) many.walkers.put(k++, m.matrix, a.phase, p.speed > 0.05 ? 0.42 : 0, p.carry === 'trolley' || p.carry === 'garland' ? 1 : 0, ((d.who * 7) % 10) / 10, sortOf(d) === 'crew' ? VEST : sortOf(d) === 'guard' ? '#8fa9c4' : INKS[(d.who * 5) % INKS.length])
      if (p.carry === 'case' && cases < 60) { many.cases.setMatrixAt(cases, m.matrix); many.cases.setColorAt(cases++, tint(CASE_INKS[d.who % 8])) } else if (p.carry === 'trolley' && trolleys < 60) { many.trolleys.setMatrixAt(trolleys, m.matrix); many.trolleys.setColorAt(trolleys++, tint(CASE_INKS[(d.who * 3) % 8])) }
    }
    many.walkers.done(k)
    // Cones at the nose, wing tips and tail of whatever stands with its engines off.
    let cones = 0
    allVisits().forEach((v) => {
      const p = v.kind === 'heli' ? null : poseOf(v, now, () => 0), tau = p?.tau ?? 0
      if (!p || p.phase !== 'parked' || tau < v.stands + 13 || tau > v.stay - 24 || Math.hypot(valley.x + p.x - focus.x, valley.z + p.z - focus.z) > look.cars) return
      const { nose, length, span } = v.spec, jet = v.back !== null
      for (const [f, l] of [[nose + 1.2, jet ? -1.6 : 0.4], [jet ? -span * 0.16 : -1, span / 2 + 0.7], [jet ? -span * 0.16 : -1, -span / 2 - 0.7], [nose - length - 1, 0]]) { const x = valley.x + p.x + p.dx * f + p.dz * l, z = valley.z + p.z + p.dz * f - p.dx * l; if (cones < 48) many.cones.setMatrixAt(cones++, m.matrix.makeTranslation(x, valley.ground(x, z) + 0.06, z)) }
    })
    many.cones.count = cones; many.cones.visible = cones > 0; if (cones) many.cones.instanceMatrix.needsUpdate = true
    for (const [mesh, c] of [[many.cases, cases], [many.trolleys, trolleys]] as const) { mesh.count = c; mesh.visible = c > 0; if (c) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true } }
    if (many.walkers.mesh.parent !== holder) holder.add(many.walkers.mesh, many.cases, many.trolleys, many.cones)
    if (import.meta.env.DEV) (debug as Record<string, unknown>).airport = { vehicles, people: about.length, full: chosen.size, walkers: k }
  })
  return <group ref={root} name="airport-life" />
}
const lookOf = (g: Machine) => (g.gear === 'taxi' ? 1 : g.look)
const inks = new Map<string, import('three').Color>()
const tint = (ink: string) => inks.get(ink) ?? inks.set(ink, new MeshStandardMaterial({ color: ink }).color).get(ink)!

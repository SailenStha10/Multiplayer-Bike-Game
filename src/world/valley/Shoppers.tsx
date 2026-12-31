// Shopping at Bhat-Bhateni and the malls: cars and motorbikes turn in from the road, park in the
// compound, their drivers walk in and come out with bags; others come on foot, and a guard is at the
// door. When and where follows from the clock (shopping.ts); they only wait when a rider is in the way.
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, Quaternion, Vector3 } from 'three'
import { characterById } from '../../config/characters'
import { passerBy, turnToMove } from '../../game/people'
import { buildRider, strideRate, walkingPose, type Rider } from '../../game/rider'
import type { Nepal } from '../../shared/nepal'
import { gameMinutes } from '../../state/clock'
import { debug, focus, remotePoses } from '../../state/live'
import { useSettings } from '../../state/store'
import { MAP } from '../map'
import { giveBack, parkedVehicle, SIZE, takeVehicle, type Vehicle } from '../vehicles'
import { allShops, along, onFoot, OPEN, phaseOf, SHUT, since, strolling, type Shop, type Spot, type Track, type Visit } from './shopping'
import { fromFront } from './stores'
import { townsfolk } from './townsfolk'

/** People about at most, and how far off vehicles and people are shown */
const LOOK = { low: { people: 4, cars: 95 }, medium: { people: 8, cars: 140 }, high: { people: 14, cars: 180 }, ultra: { people: 14, cars: 180 } }
const PEOPLE = 65
/** The first figure is always the guard's: pale blue shirt, dark trousers, a cap. */
const GUARD = { ...townsfolk(1), ...characterById('suman|tshirt'), jacket: '#8fa9c4', accent: '#8fa9c4', trousers: '#1f2733', boots: '#17181a', backpack: false, helmet: 'open' as const, wears: ['cap' as const] }
interface Shown { moving: Vehicle | null; still: Group | null; body: ReturnType<ReturnType<typeof useRapier>['world']['createRigidBody']> | null; lag: number; cycle: number; spot: Spot }
interface Body { rider: Rider; bags: Group; who: string | null; phase: number }

const bagShape = new BoxGeometry(0.26, 0.32, 0.12), bagLooks = ['#f4f3ee', '#b5171f'].map((color) => new MeshStandardMaterial({ color, roughness: 0.7 }))

export function Shoppers() {
  const quality = useSettings((s) => s.quality)
  const root = useRef<Group>(null)
  const { world, rapier } = useRapier()
  const valley = (MAP as Nepal).valley
  const shops = useMemo(() => (valley ? allShops() : []), [])
  const shown = useRef(new Map<string, Shown>()), people = useRef<Body[]>([]), frame = useRef(0)
  const q = useMemo(() => new Quaternion(), []), up = useMemo(() => new Vector3(0, 1, 0), [])

  const drop = (key: string, v: Visit) => {
    const s = shown.current.get(key)
    if (!s) return
    if (s.moving) giveBack(s.moving, v.kind, v.look)
    s.still?.removeFromParent()
    if (s.body) world.removeRigidBody(s.body)
    shown.current.delete(key)
  }
  const clear = (shop: Shop) => shop.visits.forEach((v, i) => drop(`${shop.site.id}:${i}`, v))
  useEffect(() => () => { shops.forEach(clear); people.current = [] }, [])
  useEffect(() => { for (const p of people.current) p.rider.group.removeFromParent(); people.current = [] }, [quality])

  useFrame((_, raw) => {
    if (!valley || !root.current) return
    const dt = Math.min(raw, 0.1), now = gameMinutes(), look = LOOK[quality], n = ++frame.current
    /** Everyone on foot near the rider: who, on which way, how far along, with bags or not. */
    const about: { key: string; who: number; x: number; z: number; dx: number; dz: number; pace: number; bags: boolean; far: number }[] = []
    const walk = (key: string, who: number, way: Track, time: number, back: boolean) => {
      const s = along(way, time), x = valley.x + s.x, z = valley.z + s.z, far = Math.hypot(x - focus.x, z - focus.z), k = back ? -1 : 1
      if (far < PEOPLE) about.push({ key, who, x, z, dx: s.dx * k, dz: s.dz * k, pace: Math.abs(s.speed) || 1.2, bags: back, far })
    }
    for (const shop of shops) {
      const { site } = shop, away = Math.hypot(valley.x + site.at[0] - focus.x, valley.z + site.at[1] - focus.z)
      if (away > look.cars + 90) { if (shown.current.size) clear(shop); continue }
      shop.visits.forEach((v, i) => {
        const key = `${site.id}:${i}`, round = since(v, v.into.gate, now)
        let entry = shown.current.get(key)
        if (!round) { drop(key, v); return }
        if (entry && entry.cycle !== round.cycle) { drop(key, v); entry = undefined }
        const tau = round.tau - (entry?.lag ?? 0), phase = phaseOf(v, tau)
        if (phase === 'gone') { drop(key, v); return }
        const spot = phase === 'in' ? along(v.into, tau, entry?.spot) : phase === 'out' ? along(v.out, tau - v.leaves, entry?.spot) : along(v.into, v.into.time, entry?.spot)
        const x = valley.x + spot.x, z = valley.z + spot.z, d = Math.hypot(x - focus.x, z - focus.z)
        if (d > look.cars) { drop(key, v); return }
        if (!entry) shown.current.set(key, (entry = { moving: null, still: null, body: null, lag: 0, cycle: round.cycle, spot: { ...spot } }))
        // Standing, a motorbike has no rider, and either kind is drawn in far fewer pieces.
        const riding = phase !== 'parked'
        if (riding && !entry.moving) { entry.still?.removeFromParent(); entry.still = null; root.current!.add((entry.moving = takeVehicle(v.kind, v.look)).group) }
        if (!riding && !entry.still) { if (entry.moving) giveBack(entry.moving, v.kind, v.look); entry.moving = null; root.current!.add((entry.still = parkedVehicle(v.kind, v.look))) }
        const y = valley.ground(x, z), yaw = Math.atan2(-spot.dx, -spot.dz), g = entry.moving?.group ?? entry.still!, [hw, hh, hl] = SIZE[v.kind]
        const slope = Math.atan2(valley.ground(x + spot.dx * hl, z + spot.dz * hl) - valley.ground(x - spot.dx * hl, z - spot.dz * hl), hl * 2)
        g.position.set(x, y + 0.02, z)
        g.rotation.set(slope, yaw, 0, 'YXZ')
        if (phase === 'parked') {
          const foot = onFoot(v, tau)
          if (foot) walk(key, v.who, v.walk!, foot.time, foot.back)
          else if (tau > v.into.time + v.walk!.time + 2 && tau < v.leaves - v.walk!.time - 3 && entry.lag) entry.lag = 0
        } else {
          // Somebody just ahead, or behind when backing out? Wait for them.
          const way = Math.sign(spot.speed) || 1, inWay = (px: number, pz: number, room: number, wide: number) => { const a = ((px - x) * spot.dx + (pz - z) * spot.dz) * way, b = Math.abs((px - x) * spot.dz - (pz - z) * spot.dx); return a > 0 && a < hl + room && b < wide }
          let wait = inWay(focus.x, focus.z, Math.abs(spot.speed) > 4 ? 7 : 3.2, hw + 0.7)
          for (const { pose } of remotePoses.values()) wait ||= pose[8] ? inWay(pose[9], pose[11], 3.2, hw + 0.7) : inWay(pose[0], pose[2], 3.2, hw + 0.7)
          for (const [other, o] of shown.current) if (!wait && other !== key && o.moving && o.lag > 0 && o.spot.dx * spot.dx + o.spot.dz * spot.dz > 0.3) wait = inWay(valley.x + o.spot.x, valley.z + o.spot.z, 3.4, 1.4)
          if (wait) entry.lag += dt
          else if (entry.moving) for (const w of entry.moving.wheels) w.rotation.x -= (spot.speed * dt) / entry.moving.radius
        }
        // Solid while a rider is near enough to touch it.
        if (d < 45 && !entry.body) { entry.body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y + hh + 0.2, z)); world.createCollider(rapier.ColliderDesc.cuboid(hw, hh, hl), entry.body) }
        else if (d > 60 && entry.body) { world.removeRigidBody(entry.body); entry.body = null }
        if (entry.body) { entry.body.setNextKinematicTranslation({ x, y: y + hh + 0.2, z }); entry.body.setNextKinematicRotation(q.setFromAxisAngle(up, yaw)) }
      })
      if (away > PEOPLE + 70) continue
      shop.strollers.forEach((w, i) => { const s = strolling(w, now); if (s) walk(`${site.id}/${i}`, w.who, w.way, s.time, s.back) })
      if (now > OPEN - 15 && now < SHUT + 40) { const [a, b] = fromFront(site, ...shop.guard), [c, d] = fromFront(site, shop.guard[0], shop.guard[1] + 1), x = valley.x + a, z = valley.z + b, far = Math.hypot(x - focus.x, z - focus.z); if (far < PEOPLE) about.push({ key: `${site.id}!`, who: 7, x, z, dx: c - a, dz: d - b, pace: 0, bags: false, far }) }
    }
    // The nearest of them get the figures there are; one new figure a frame.
    const guard = about.filter((a) => a.key.endsWith('!')).sort((a, b) => a.far - b.far).slice(0, 1), rest = about.filter((a) => !a.key.endsWith('!')).sort((a, b) => a.far - b.far).slice(0, look.people - 1)
    if (people.current.length < (guard.length || rest.length ? rest.length + 1 : 0)) {
      const k = people.current.length, rider = buildRider(k ? townsfolk(k * 3 + 2) : GUARD), bags = new Group()
      rider.setHelmet(false)
      passerBy(rider)
      for (const side of [-1, 1]) { const bag = new Mesh(bagShape, bagLooks[(k + (side > 0 ? 1 : 0)) % 2]); bag.position.set(side * 0.31, 0.56, -0.02); bag.castShadow = true; bags.add(bag) }
      rider.group.add(bags)
      root.current.add(rider.group)
      people.current.push({ rider, bags, who: null, phase: k })
    }
    const wanted = new Map([...guard, ...rest].map((a) => [a.key, a]))
    for (const p of people.current) if (p.who && !wanted.has(p.who)) p.who = null
    const taken = new Set(people.current.map((p) => p.who)), waiting = rest.filter((a) => !taken.has(a.key))
    people.current.forEach((p, i) => {
      if (!p.who) p.who = (i ? waiting.shift() : guard[0])?.key ?? null
      const a = p.who ? wanted.get(p.who)! : null
      p.rider.group.visible = !!a
      if (!a) return
      p.rider.group.position.set(a.x, valley.ground(a.x, a.z) + 0.01, a.z)
      p.rider.group.rotation.y = -Math.atan2(a.dx, -a.dz)
      p.bags.visible = a.bags
      if (a.pace) p.phase += dt * a.pace * strideRate(a.pace)
      if (turnToMove(a.far, n, i)) p.rider.pose(walkingPose(p.phase, a.pace))
    })
    if (import.meta.env.DEV) (debug as Record<string, unknown>).shoppers = { vehicles: shown.current.size, people: about.length, driving: [...shown.current.values()].filter((s) => s.moving && s.spot.speed).length }
  })
  return <group ref={root} />
}

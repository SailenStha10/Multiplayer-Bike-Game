// The people who sell: shopkeepers in the doorways of open shops and sellers behind the street stalls.
// A handful of figures is shared between all of them and always stands at the places nearest the rider,
// so the streets are kept while the frame rate is not spent on people nobody can see.
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { Group } from 'three'
import { passerBy, turnToMove } from '../../game/people'
import { buildRider, standingPose, type Rider } from '../../game/rider'
import type { Nepal } from '../../shared/nepal'
import { focus, nearby } from '../../state/live'
import { useSettings } from '../../state/store'
import { MAP } from '../map'
import { hash } from './dwelling'
import { townsfolk } from './townsfolk'
import { selling } from './Valley'

const MANY = { low: 4, medium: 8, high: 14, ultra: 14 }
const NEAR = 42
type Place = [number, number, number, number]
interface Seller { rider: Rider; at: Place | null; female: boolean; held: number }

/** The nearest places to a point, no two closer than a shop's width; `out` keeps them in order. */
export function nearestPlaces(lists: Place[][], x: number, z: number, n: number): Place[] {
  const all: [number, Place][] = []
  for (const list of lists) for (const p of list) { const d = Math.hypot(p[0] - x, p[2] - z); if (d < NEAR) all.push([d, p]) }
  all.sort((a, b) => a[0] - b[0])
  const out: Place[] = []
  for (const [, p] of all) {
    if (out.length >= n) break
    // Not every shop has somebody at the door just now.
    if (hash(Math.round(p[0]), Math.round(p[2]), 31) < 0.2 || out.some((o) => Math.hypot(o[0] - p[0], o[2] - p[2]) < 1.6)) continue
    out.push(p)
  }
  return out
}

export function Vendors() {
  const quality = useSettings((s) => s.quality)
  const root = useRef<Group>(null), staff = useRef<Seller[]>([]), clock = useRef({ wait: 0, frame: 0 })
  useEffect(() => {
    if (!(MAP as Nepal).valley) return
    const holder = root.current!
    staff.current = Array.from({ length: MANY[quality] }, (_, i) => {
      const who = townsfolk(i * 5 + 2)
      // Nobody keeps a shop with a rucksack on or the shopping in hand.
      const rider = buildRider({ ...who, wears: who.wears?.filter((w) => !['pack', 'shopping', 'jhola', 'mask'].includes(w)) })
      rider.setHelmet(false)
      passerBy(rider)
      rider.group.visible = false
      holder.add(rider.group)
      return { rider, at: null, female: !!who.female, held: 0 }
    })
    return () => { holder.clear(); staff.current = [] }
  }, [quality])

  useFrame((_, dt) => {
    const c = clock.current, all = staff.current, frame = ++c.frame, now = performance.now() / 1000
    if (!all.length) return
    if ((c.wait -= dt) < 0) {
      c.wait = 0.6
      const want = nearestPlaces(selling.spots(), focus.x, focus.z, all.length), same = (a: Place, b: Place) => Math.abs(a[0] - b[0]) + Math.abs(a[2] - b[2]) < 0.1
      // Whoever already stands at a wanted place stays there; the others go where somebody is missing.
      for (const s of all) if (s.at && !want.some((p) => same(p, s.at!))) s.at = null
      const missing = want.filter((p) => !all.some((s) => s.at && same(s.at, p)))
      for (const s of all) {
        if (!s.at && missing.length) {
          s.at = missing.shift()!
          s.rider.group.position.set(s.at[0], s.at[1], s.at[2])
          s.rider.group.rotation.y = s.at[3]
        }
        s.rider.group.visible = !!s.at
      }
    }
    for (const [n, s] of all.entries()) {
      if (!s.at) continue
      const away = Math.hypot(s.at[0] - focus.x, s.at[2] - focus.z)
      if (away < 3 && !nearby.walker) nearby.walker = { female: s.female, engage: () => { s.held = now + 8 } }
      // Turned to whoever comes up to the counter; otherwise watching the street.
      const to = away < 4.5 ? Math.atan2(s.at[0] - focus.x, s.at[2] - focus.z) : s.at[3], g = s.rider.group
      const turn = Math.atan2(Math.sin(to - s.at[3]), Math.cos(to - s.at[3]))
      const goal = s.at[3] + Math.max(-0.9, Math.min(0.9, turn))
      g.rotation.y += Math.atan2(Math.sin(goal - g.rotation.y), Math.cos(goal - g.rotation.y)) * Math.min(1, dt * 4)
      if (turnToMove(away, frame, n)) s.rider.pose(standingPose(n * 1.7, s.held > now || away < 4.5 ? 'talk' : n % 4 === 3 ? 'phone' : 'look', now))
    }
  })
  return <group ref={root} />
}

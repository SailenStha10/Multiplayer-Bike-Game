// The real streets of Thamel, Patan and Bhaktapur on the open map: each is built when the rider
// comes near, with its colliders, shopkeepers and passers-by, and taken down again further off.
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useMemo, useRef, useState } from 'react'
import {
  BufferGeometry, Color, Euler, Float32BufferAttribute, Group, HemisphereLight, InstancedMesh, LineBasicMaterial, LineSegments, Matrix4, Mesh, Quaternion, Vector3,
} from 'three'
import { CHARACTERS } from '../../config/characters'
import { QUALITY } from '../../config/quality'
import { buildRider, strideRate, walkingPose, type Rider } from '../../game/rider'
import { Network, type Route } from '../../shared/network'
import type { Nepal } from '../../shared/nepal'
import { addStreets, inQuarter, type Quarter } from '../../shared/quarters'
import { gameMinutes } from '../../state/clock'
import { distant, focus } from '../../state/live'
import { useSettings } from '../../state/store'
import { MAP } from '../map'
import { buildVehicle } from '../vehicles'
import { buildQuarter, TILE, type Built } from './build'
import { makeKit, PARTS, type Kit, type Part, type Surface } from './kit'

/** How far the small and larger parts are drawn, and how many people are about */
const RANGE = { low: { near: 35, far: 80, people: 4 }, medium: { near: 55, far: 140, people: 8 }, high: { near: 140, far: 420, people: 18 } }
/** Built when the rider comes this close to its edge, taken down beyond the second */
const COME = 320, GO = 480

interface Shown { x: number; z: number; near: Group; far: Group }
interface Walker { rider: Rider; side: number; along: number; way: 1 | -1; phase: number }

const away = (q: Quarter) => Math.hypot(Math.max(0, Math.abs(focus.x - q.x) - q.hx), Math.max(0, Math.abs(focus.z - q.z) - q.hz))

/** The longest way through the quarter, for people to walk. */
function walk(net: Network): Route {
  const pairs: ((n: { x: number; z: number }) => number)[] = [(n) => n.z, (n) => n.x]
  const routes = pairs.map((key) => {
    const sorted = [...net.nodes].sort((a, b) => key(a) - key(b))
    const from = sorted[0], to = sorted[sorted.length - 1]
    return net.route(from.x, from.z, net.nodeAt(to.x, to.z))
  })
  return routes.sort((a, b) => b.length - a.length)[0]
}

function Stretch({ quarter, kit }: { quarter: Quarter; kit: Kit }) {
  const name = useSettings((s) => s.quality)
  const root = useRef<Group>(null)
  const tiles = useRef<Shown[]>([])
  const people = useRef<{ standing: Rider[]; walking: Walker[]; parked: Group[]; route?: Route }>({ standing: [], walking: [], parked: [] })
  const timer = useRef(1)
  const { world, rapier } = useRapier()
  // Laid out about its own middle, then moved into place.
  const { net, built } = useMemo(() => {
    const net = new Network()
    addStreets(net, quarter.data)
    net.index()
    const built: Built = buildQuarter(net, quarter.data, [-quarter.hx - 8, -quarter.hz - 8, quarter.hx + 8, quarter.hz + 8], quarter.style)
    return { net, built }
  }, [quarter])

  // What can be bumped into does not change with the picture quality.
  useEffect(() => {
    const { x, y, z } = quarter
    const solid = Float32Array.from(built.solid, (v, i) => v + [x, y, z][i % 3])
    const colliders = [
      world.createCollider(rapier.ColliderDesc.trimesh(solid, Uint32Array.from({ length: solid.length / 3 }, (_, i) => i))),
      world.createCollider(rapier.ColliderDesc.cuboid(quarter.hx + 10, 0.5, quarter.hz + 10).setTranslation(x, y - 0.5, z)),
      ...built.poles.map(([px, pz]) => world.createCollider(rapier.ColliderDesc.cylinder(2, 0.13).setTranslation(x + px, y + 2, z + pz))),
    ]
    return () => colliders.forEach((c) => world.removeCollider(c, false))
  }, [world, rapier, quarter, built])

  useEffect(() => {
    const holder = root.current!
    const matrix = new Matrix4(), turn = new Quaternion(), euler = new Euler(0, 0, 0, 'YXZ'), at = new Vector3(), size = new Vector3(), color = new Color()
    const own: BufferGeometry[] = []

    tiles.current = built.tiles.map((tile) => {
      const near = new Group(), far = new Group()
      for (const [surface, data] of Object.entries(tile.surfaces)) {
        const g = new BufferGeometry()
        own.push(g)
        g.setAttribute('position', new Float32BufferAttribute(data.pos, 3))
        g.setAttribute('uv', new Float32BufferAttribute(data.uv, 2))
        // Shading carries its strength in the fourth number; solid surfaces do without it.
        g.setAttribute('color', new Float32BufferAttribute(surface === 'shade' ? data.col : data.col.filter((_, i) => i % 4 !== 3), surface === 'shade' ? 4 : 3))
        g.computeVertexNormals()
        const mesh = new Mesh(g, kit.surfaces[surface as Surface])
        mesh.receiveShadow = surface !== 'shade'
        mesh.castShadow = surface !== 'shade' && surface !== 'paving' && surface !== 'road' && surface !== 'dark'
        holder.add(mesh)
      }
      for (const [part, list] of Object.entries(tile.parts)) {
        const [geometry, material] = kit.parts[part as Part]
        const mesh = new InstancedMesh(geometry, material, list.length)
        list.forEach((p, i) => {
          turn.setFromEuler(euler.set(p.tilt, p.turn, 0))
          mesh.setMatrixAt(i, matrix.compose(at.set(p.x, p.y, p.z), turn, size.set(p.sx, p.sy, p.sz)))
          mesh.setColorAt(i, color.set(p.color))
        })
        mesh.castShadow = !!PARTS[part as Part].shadow
        mesh.receiveShadow = true
        mesh.computeBoundingSphere()
        ;(PARTS[part as Part].tier === 'near' ? near : far).add(mesh)
      }
      holder.add(near, far)
      return { x: tile.x, z: tile.z, near, far }
    })

    const lines = new BufferGeometry()
    own.push(lines)
    lines.setAttribute('position', new Float32BufferAttribute(built.wires, 3))
    const wireMaterial = new LineBasicMaterial({ color: '#151515' })
    holder.add(new LineSegments(lines, wireMaterial))

    // Shopkeepers in their doorways, and people out walking.
    const count = RANGE[name].people
    const person = (i: number) => {
      const c = CHARACTERS[i % CHARACTERS.length]
      const rider = buildRider({ ...c, outfit: 'real', backpack: false, gloves: c.skin, boots: '#3a2b20', jacket: ['#7a3b69', '#2f6b5a', '#8c5a2b', '#31507a'][i % 4], helmet: 'open' })
      rider.setHelmet(false)
      holder.add(rider.group)
      return rider
    }
    const main = built.shops.filter((s) => (net.nearest(s.x, s.z, 1)?.half ?? 0) > 2.4)
    const standing = Array.from({ length: main.length ? count : 0 }, (_, i) => {
      const spot = main[Math.floor(((i + 0.5) * main.length) / count)]
      const rider = person(i)
      rider.group.position.set(spot.x, 0, spot.z)
      // Figures face -z when unturned; the shop faces outwards.
      rider.group.rotation.y = spot.turn + Math.PI
      rider.pose(walkingPose(0, 0))
      return rider
    })
    const route = walk(net)
    const walking: Walker[] = Array.from({ length: route.length > 20 ? count : 0 }, (_, i) => ({
      rider: person(i + 3), side: (i % 2 ? 1 : -1) * (1.4 + (i % 3) * 0.2), along: ((i + 0.3) / count) * route.length, way: i % 3 ? 1 : -1, phase: i,
    }))
    // Scooters and motorbikes left along the walls.
    const parked = main.filter((_, i) => i % 5 === 2).slice(0, 60).map((spot, i) => {
      const bike = buildVehicle('motorbike', i)
      // The shop's wall is behind the spot; stand the bike along it.
      bike.group.position.set(spot.x + Math.sin(spot.turn) * 0.12, 0, spot.z + Math.cos(spot.turn) * 0.12)
      bike.group.rotation.y = spot.turn + Math.PI / 2
      holder.add(bike.group)
      return bike.group
    })
    people.current = { standing, walking, parked, route }
    // Too small to make out in a mirror.
    const small = tiles.current.map((t) => t.near)
    small.forEach((g) => distant.add(g))

    return () => {
      small.forEach((g) => distant.delete(g))
      holder.traverse((o) => { if (o instanceof InstancedMesh) o.dispose() })
      holder.clear()
      own.forEach((g) => g.dispose())
      wireMaterial.dispose()
      tiles.current = []
      people.current = { standing: [], walking: [], parked: [] }
    }
  }, [name, kit, net, built])

  useFrame((_, dt) => {
    const range = RANGE[name]
    // Where the rider is, measured from the middle of the quarter.
    const fx = focus.x - quarter.x, fz = focus.z - quarter.z
    const close = (g: Group, within: number) => Math.hypot(g.position.x - fx, g.position.z - fz) < within
    const { route } = people.current
    if (route) for (const w of people.current.walking) {
      w.along = (w.along + w.way * 1.1 * dt + route.length) % route.length
      let i = 1
      while (i < route.at.length - 1 && route.at[i] < w.along) i++
      const a = route.points[i - 1], b = route.points[i]
      const d = route.at[i] - route.at[i - 1] || 1, f = (w.along - route.at[i - 1]) / d
      const g = w.rider.group
      g.position.set(a[0] + (b[0] - a[0]) * f - ((b[2] - a[2]) / d) * w.side, 0, a[2] + (b[2] - a[2]) * f + ((b[0] - a[0]) / d) * w.side)
      g.visible = close(g, range.near * 0.8)
      if (!g.visible) continue
      g.rotation.y = -Math.atan2((b[0] - a[0]) * w.way, -(b[2] - a[2]) * w.way)
      w.phase += dt * 1.1 * strideRate(1.1)
      w.rider.pose(walkingPose(w.phase, 1.1))
    }
    if ((timer.current += dt) < 0.3) return
    timer.current = 0
    for (const t of tiles.current) {
      const d = Math.max(0, Math.hypot(t.x - fx, t.z - fz) - TILE * 0.7)
      t.near.visible = d < range.near
      t.far.visible = d < range.far
    }
    for (const g of people.current.parked) g.visible = close(g, range.near)
    for (const s of people.current.standing) s.group.visible = close(s.group, range.near * 0.55)
  })

  return <group ref={root} position={[quarter.x, quarter.y, quarter.z]} />
}

export function Quarters() {
  const quarters = (MAP as Nepal).quarters
  const maps = QUALITY[useSettings((s) => s.quality)].normalMaps
  const [near, setNear] = useState<string>('')
  const bounce = useRef<HemisphereLight>(null)
  const kit = useMemo(() => makeKit(maps), [maps])
  useEffect(() => () => kit.dispose(), [kit])
  const timer = useRef(1)

  useFrame((_, dt) => {
    if ((timer.current += dt) < 0.4) return
    timer.current = 0
    const shown = near.split(',')
    const next = quarters.filter((q) => away(q) < (shown.includes(q.key) ? GO : COME)).map((q) => q.key).join()
    if (next !== near) setNear(next)
    const hour = gameMinutes() / 60
    const night = Math.max(0, Math.min(1, hour < 12 ? (6.2 - hour) / 1.4 : (hour - 17.8) / 1.2))
    kit.glow.lit.emissiveIntensity = night * 1.2
    kit.glow.signs.emissiveIntensity = night * 0.55
    // Light thrown back and forth between close walls, which the sky alone does not give.
    if (bounce.current) bounce.current.intensity = quarters.some((q) => inQuarter(q, focus.x, focus.z, 20)) ? 0.75 * (1 - night * 0.8) : 0
  })

  return (
    <>
      <hemisphereLight ref={bounce} args={['#dfe8f5', '#c9a887', 0]} />
      {quarters.filter((q) => near.split(',').includes(q.key)).map((q) => <Stretch key={q.key} quarter={q} kit={kit} />)}
    </>
  )
}

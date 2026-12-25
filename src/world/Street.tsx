// Draws the road furniture near the rider and applies the rules of the road.
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import { CircleGeometry, CanvasTexture, Group, Mesh, MeshBasicMaterial, PlaneGeometry, SphereGeometry, SRGBColorSpace } from 'three'
import { horn } from '../audio/sound'
import { characterById } from '../config/characters'
import { Builder, MAT, std } from '../game/builder'
import { PASSERS } from '../game/people'
import { buildRider, walkingPose, type Rider } from '../game/rider'
import type { Nepal } from '../shared/nepal'
import { buildStreet, lightColour, limitAt, type Colour, type Item } from '../shared/street'
import { gameMinutes } from '../state/clock'
import { bump, focus } from '../state/live'
import { fine, useRoad, warn } from '../state/road'
import { useHud, useTrip, useUi } from '../state/store'
import { MAP } from './map'
import { buildVehicle, SIZE, type Vehicle } from './vehicles'

const VIEW = 170
const LAMPS: Record<Colour, [number, string]> = { red: [3.55, '#ff2b1f'], yellow: [3.25, '#ffc21a'], green: [2.95, '#2cff6a'] }
const ball = new SphereGeometry(0.11, 12, 8)
const lit = Object.fromEntries(Object.entries(LAMPS).map(([k, [, c]]) => [k, new MeshBasicMaterial({ color: c, toneMapped: false })])) as Record<Colour, MeshBasicMaterial>
const post = std('#2a2d31', 0.5, 0.5), white = std('#f2efe6', 0, 0.7), red = std('#c4231b', 0, 0.6), yellow = std('#e5b412', 0, 0.7)

const signs = new Map<string, MeshBasicMaterial>()
function sign(text: string, ring: string) {
  let m = signs.get(text + ring)
  if (m) return m
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 128
  const g = canvas.getContext('2d')!
  g.fillStyle = '#fff'
  g.beginPath(); g.arc(64, 64, 62, 0, 7); g.fill()
  g.strokeStyle = ring; g.lineWidth = 14
  g.beginPath(); g.arc(64, 64, 54, 0, 7); g.stroke()
  g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = `bold ${text.length > 3 ? 30 : 54}px system-ui`
  g.fillText(text, 64, 68)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  signs.set(text + ring, (m = new MeshBasicMaterial({ map, toneMapped: false, transparent: true })))
  return m
}
const disc = new CircleGeometry(0.5, 32)
function plate(title: string, detail: string) {
  let m = signs.get(title + detail)
  if (m) return m
  const canvas = document.createElement('canvas')
  canvas.width = 384
  canvas.height = 144
  const g = canvas.getContext('2d')!
  g.fillStyle = '#0f6b3c'; g.fillRect(0, 0, 384, 144)
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.strokeRect(6, 6, 372, 132)
  g.fillStyle = '#fff'; g.textAlign = 'center'
  g.font = 'bold 54px system-ui'; g.fillText(title, 192, 68, 350)
  g.font = '34px system-ui'; g.fillText(detail, 192, 116)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  signs.set(title + detail, (m = new MeshBasicMaterial({ map, toneMapped: false })))
  return m
}
function board(group: Group, text: string, ring: string, x: number, y: number) {
  const face = new Mesh(disc, sign(text, ring))
  face.position.set(x, y, 0.05)
  group.add(face)
}

interface Shown { item: Item; group: Group; rider?: Rider; lamp?: Mesh; body?: unknown }

/** Built facing the traffic: local -z is the way the traffic is going, +x its right. */
function make(item: Item): Shown {
  const b = new Builder()
  const h = item.half
  const extra = new Group()
  if (item.kind === 'light') {
    b.rod([-h - 0.7, 0, 0], [-h - 0.7, 4, 0], 0.08, post)
    b.box([-h - 0.7, 3.25, 0], [0.34, 0.96, 0.24], MAT.black)
    b.box([-h / 2, 0.05, 0.3], [h, 0.02, 0.3], white) // stop line
  } else if (item.kind === 'limit') {
    b.rod([0, 0, 0], [0, 2.1, 0], 0.05, post)
    board(extra, String(item.value), '#d0261c', 0, 2.3)
  } else if (item.kind === 'direction') {
    for (const x of [-0.9, 0.9]) b.rod([x, 0, 0], [x, 2, 0], 0.05, post)
    const face = new Mesh(new PlaneGeometry(2.4, 0.9), plate(item.text, `${item.value} m ahead ↑`))
    face.position.set(0, 2.45, 0.05)
    extra.add(face)
  } else if (item.kind === 'warning') {
    b.rod([0, 0, 0], [0, 1.9, 0], 0.05, post)
    board(extra, 'WORKS', '#e5a012', 0, 2.1)
  } else if (item.kind === 'breaker') {
    for (let i = 0; i < 12; i++) b.box([-h + (i + 0.5) * (h / 6), 0.075, 0], [h / 6, 0.07, 0.7], i % 2 ? yellow : MAT.black)
    b.rod([-h - 0.9, 0, 9], [-h - 0.9, 1.9, 9], 0.05, post)
    const s = new Mesh(disc, sign('BUMP', '#e5a012'))
    s.position.set(-h - 0.9, 2.1, 9.05)
    extra.add(s)
  } else if (item.kind === 'pothole') {
    const hole = new Mesh(new CircleGeometry(0.55, 11), new MeshBasicMaterial({ color: '#17130f' }))
    hole.rotation.x = -Math.PI / 2
    hole.scale.y = 0.75
    hole.position.y = 0.07
    extra.add(hole)
  } else if (item.kind === 'works') {
    for (let i = -3; i <= 3; i++) {
      b.cyl([0.55, 0.3, i * 1.8], 0.13, 0.6, i % 2 ? white : red, [0, 0, 0])
      b.box([0.55, 0.03, i * 1.8], [0.4, 0.06, 0.4], MAT.black)
    }
    b.box([-0.2, 0.5, 0], [1.1, 1, 5], std('#7a6248', 0, 1)) // a heap of earth and gravel
    b.box([-0.2, 1.15, 0], [0.7, 0.35, 3.2], std('#8a7357', 0, 1))
  } else if (item.kind === 'police') {
    // A kiosk, a half-raised barrier and an officer at the left kerb.
    b.box([-h - 1.9, 1.15, 0], [1.6, 2.3, 1.6], std('#1f3c78', 0, 0.8))
    b.box([-h - 1.9, 2.45, 0], [2, 0.25, 2], white)
    b.rod([-h - 0.6, 0, 1.6], [-h - 0.6, 1.1, 1.6], 0.09, post)
    for (let i = 0; i < 6; i++) b.box([-h - 0.6 + 0.2 + i * 0.3, 1.2 + i * 0.22, 1.6], [0.36, 0.14, 0.1], i % 2 ? white : red, [0, 0, 0.63])
    const s = new Mesh(new PlaneGeometry(1.5, 0.5), sign('POLICE', '#1f3c78'))
    s.position.set(-h - 1.9, 1.9, 0.82)
    extra.add(s)
  } else if (item.kind === 'cow') {
    // A zebu: deep body, hump, neck and a long face.
    const hide = std(['#a8682f', '#e8e0d0', '#8d8478'][item.id % 3], 0, 0.95), dark = std('#3a2c22', 0, 0.9)
    b.capsule([0, 0.98, -0.38], [0, 0.95, 0.5], 0.33, hide)
    b.blob([0, 1.33, -0.34], [0.34, 0.3, 0.42], hide)
    b.rod([0, 1.05, -0.6], [0, 1.35, -1], 0.17, hide, 0.12)
    b.box([0, 1.32, -1.12], [0.24, 0.26, 0.34], hide, [-0.45, 0, 0])
    b.box([0, 1.2, -1.3], [0.19, 0.15, 0.14], dark, [-0.45, 0, 0])
    for (const s of [-1, 1]) {
      b.tube([[s * 0.1, 1.46, -1.02], [s * 0.22, 1.56, -1.02], [s * 0.2, 1.7, -1.06]], 0.028, white)
      b.blob([s * 0.19, 1.38, -0.99], [0.2, 0.07, 0.1], hide)
      for (const z of [-0.42, 0.52]) { b.rod([s * 0.21, 0.04, z], [s * 0.2, 0.75, z], 0.055, hide, 0.1); b.box([s * 0.21, 0.04, z], [0.13, 0.08, 0.15], dark) }
    }
    b.tube([[0, 1.15, 0.82], [0, 0.85, 0.98], [0, 0.42, 0.96]], 0.022, hide)
    b.blob([0, 0.36, 0.96], [0.09, 0.2, 0.09], dark)
  } else if (item.kind === 'dog') {
    const fur = std(['#b98048', '#6b543c', '#d8c7a4'][item.id % 3], 0, 1), dark = std('#2b211a', 0, 1)
    b.capsule([0, 0.45, -0.18], [0, 0.43, 0.24], 0.13, fur)
    b.rod([0, 0.5, -0.24], [0, 0.66, -0.4], 0.075, fur)
    b.blob([0, 0.69, -0.43], [0.2, 0.18, 0.2], fur)
    b.box([0, 0.65, -0.56], [0.09, 0.08, 0.14], fur)
    b.blob([0, 0.66, -0.64], [0.05, 0.045, 0.045], dark)
    for (const s of [-1, 1]) {
      b.blob([s * 0.08, 0.8, -0.4], [0.06, 0.12, 0.04], dark)
      for (const z of [-0.18, 0.24]) b.rod([s * 0.09, 0, z], [s * 0.085, 0.38, z], 0.03, fur, 0.045)
    }
    b.tube([[0, 0.5, 0.34], [0, 0.66, 0.46], [0, 0.78, 0.4]], 0.025, fur)
  }
  const group = b.build()
  if (extra.children.length) group.add(...extra.children)
  group.position.set(item.x, item.y, item.z)
  group.rotation.y = -item.heading
  const shown: Shown = { item, group }
  if (item.kind === 'light') {
    shown.lamp = new Mesh(ball, lit.red)
    shown.lamp.position.set(-h - 0.7, 3.55, 0.13)
    group.add(shown.lamp)
  }
  if (item.kind === 'police') {
    shown.rider = buildRider(characterById(`${PASSERS[2]}|real`))
    shown.rider.setHelmet(false)
    shown.rider.group.position.set(-h - 0.5, 0, -0.5)
    shown.rider.group.rotation.y = Math.PI - 0.5
    shown.rider.pose(walkingPose(0, 0))
    group.add(shown.rider.group)
  }
  return shown
}

/** Rush hour: a queue creeping along a busy city street. */
const rush = () => { const h = gameMinutes() / 60; return (h > 7.5 && h < 10.5) || (h > 16 && h < 19) }

export function Street() {
  const { world, rapier } = useRapier()
  const root = useRef<Group>(null)
  const items = useMemo(() => buildStreet(MAP as Nepal), [])
  const shown = useRef(new Map<number, Shown>())
  const jam = useRef<{ chain: number; vehicles: (Vehicle & { body: ReturnType<typeof world.createRigidBody> })[] }>({ chain: -1, vehicles: [] })
  const crossers = useMemo(() => [0, 1, 2].map((n) => {
    const r = buildRider(characterById(`${PASSERS[(n * 3) % PASSERS.length]}|real`))
    r.setHelmet(false)
    r.group.visible = false
    return r
  }), [])
  const state = useRef({ scan: 0, ahead: new Map<number, number>(), moo: 0 })

  const addBody = (x: number, y: number, z: number, heading: number, hx: number, hy: number, hz: number) => {
    const body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(x, y, z).setRotation({ x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) }))
    world.createCollider(rapier.ColliderDesc.cuboid(hx, hy, hz), body)
    return body
  }
  const remove = (id: number) => {
    const s = shown.current.get(id)!
    s.group.removeFromParent()
    if (s.body) world.removeRigidBody(s.body as ReturnType<typeof addBody>)
    shown.current.delete(id)
    state.current.ahead.delete(id)
  }
  const clearJam = () => {
    for (const v of jam.current.vehicles) { v.group.removeFromParent(); world.removeRigidBody(v.body) }
    jam.current = { chain: -1, vehicles: [] }
  }
  useEffect(() => () => { for (const id of [...shown.current.keys()]) remove(id); clearJam() }, [])
  useEffect(() => { const holder = root.current!; crossers.forEach((c) => holder.add(c.group)) }, [crossers])

  useFrame((_, dt) => {
    const open = MAP as Nepal
    if (open.kind !== 'open') return
    const s = state.current
    if ((s.scan -= dt) < 0) {
      s.scan = 0.5
      const wanted = new Set<number>()
      for (const item of items) if (Math.abs(item.x - focus.x) < VIEW && Math.abs(item.z - focus.z) < VIEW) wanted.add(item.id)
      for (const id of shown.current.keys()) if (!wanted.has(id)) remove(id)
      // A few each time, so arriving in a town does not stutter.
      let made = 0
      for (const id of wanted) {
        if (shown.current.has(id) || made >= 6) continue
        made++
        const entry = make(items[id])
        const it = entry.item
        if (it.kind === 'cow') entry.body = addBody(it.x, it.y + 0.8, it.z, it.heading, 0.4, 0.7, 0.9)
        if (it.kind === 'works') entry.body = addBody(it.x, it.y + 0.6, it.z, it.heading, 0.6, 0.6, 3.2)
        root.current!.add(entry.group)
        shown.current.set(id, entry)
      }
      useRoad.setState({ limit: limitAt(open, focus.x, focus.z) })

      // ---- rush hour ----
      const near = open.paved(focus.x, focus.z) && ['city', 'lake'].includes(open.styleAt(focus.x, focus.z) ?? '') && rush()
      const held = jam.current.chain >= 0 ? open.net.chains[jam.current.chain].points : null
      if (held && (!near || Math.hypot(held[0][0] - focus.x, held[0][2] - focus.z) > 220)) clearJam()
      else if (near && !held) {
        const n = open.net.chains.findIndex((c) => c.kind === 'street' && c.length > 60 && Math.hypot(c.points[0][0] - focus.x, c.points[0][2] - focus.z) > 50 && Math.hypot(c.points[0][0] - focus.x, c.points[0][2] - focus.z) < 130)
        if (n >= 0) {
          const chain = open.net.chains[n]
          const count = Math.min(6, Math.floor(chain.length / 9))
          jam.current = {
            chain: n,
            vehicles: Array.from({ length: count }, (_, k) => {
              const kind = (['car', 'motorbike', 'bus', 'car', 'motorbike', 'truck'] as const)[k % 6]
              const i = Math.max(1, Math.min(chain.points.length - 2, Math.floor((k * 9 + 5) / 4)))
              const a = chain.points[i - 1], c = chain.points[i + 1], p = chain.points[i]
              const heading = Math.atan2(c[0] - a[0], -(c[2] - a[2]))
              // The left lane, so there is room to filter past.
              const x = p[0] - Math.cos(heading) * (chain.half / 2), z = p[2] - Math.sin(heading) * (chain.half / 2)
              const v = buildVehicle(kind, k + n)
              v.group.position.set(x, p[1] + 0.04, z)
              v.group.rotation.y = -heading
              root.current!.add(v.group)
              return { ...v, body: addBody(x, p[1] + SIZE[kind][1] + 0.25, z, heading, ...SIZE[kind]) }
            }),
          }
        }
      }
    }

    const ui = useUi.getState()
    const riding = ui.screen === 'ride' && ui.mode === 'riding' && !ui.crashed
    const speed = useHud.getState().kmh
    const heading = useHud.getState().heading
    const seconds = gameMinutes()
    let walking = 0
    for (const entry of shown.current.values()) {
      const it = entry.item
      if (entry.lamp) {
        const colour = lightColour(it.junction, it.axis, seconds)
        entry.lamp.material = lit[colour]
        entry.lamp.position.y = LAMPS[colour][0]
        // Somebody crosses while this arm is held at red.
        const t = (((seconds + it.junction * 5 + it.axis * 12) % 24) + 24) % 24
        if (colour === 'red' && walking < crossers.length && Math.hypot(it.x - focus.x, it.z - focus.z) < 60) {
          const r = crossers[walking++]
          const along = -it.half - 1 + ((t - 12) / 12) * (it.half * 2 + 2)
          r.group.visible = true
          r.group.position.set(it.x + Math.cos(it.heading) * along - Math.sin(it.heading) * 1.6, it.y, it.z + Math.sin(it.heading) * along + Math.cos(it.heading) * 1.6)
          r.group.rotation.y = -it.heading - Math.PI / 2
          r.pose(walkingPose(along * 2.4, 1))
          if (riding && speed > 6 && Math.hypot(r.group.position.x - focus.x, r.group.position.z - focus.z) < 1.3) { bump.keep = 0.2; warn('Watch out! Someone is crossing.') }
        }
      }
      if (!riding) continue
      // Where the rider is from this thing: along the road, and to its right.
      const dx = focus.x - it.x, dz = focus.z - it.z
      const ahead = dx * Math.sin(it.heading) - dz * Math.cos(it.heading)
      const right = dx * Math.cos(it.heading) + dz * Math.sin(it.heading)
      if (Math.abs(dx) > 40 || Math.abs(dz) > 40) continue
      const before = s.ahead.get(it.id)
      s.ahead.set(it.id, ahead)
      const sameWay = Math.cos(heading - it.heading) > 0.5
      const crossed = before !== undefined && before < 0 && ahead >= 0 && Math.abs(before) < 15
      if (it.kind === 'light' && crossed && sameWay && right < 0.5 && right > -it.half - 1 && speed > 5 && lightColour(it.junction, it.axis, seconds) === 'red') fine(500, 'Jumped a red light')
      if (it.kind === 'police' && before !== undefined && (before < 0) !== (ahead < 0) && Math.abs(right) < it.half + 1) {
        const limit = limitAt(open, it.x, it.z)
        if (speed > limit + 8) fine(1000, `Speeding at ${Math.round(speed)} in a ${limit} zone`)
        else warn('Police check: carry on, ride safe.')
      }
      if (it.kind === 'breaker' && before !== undefined && (before < 0) !== (ahead < 0) && Math.abs(right) < it.half) {
        bump.jolt = Math.min(0.14, 0.02 + speed / 600)
        if (speed > 35) { bump.keep = 0.55; useTrip.setState((t) => ({ damage: Math.min(1, t.damage + 0.03) })); warn('Speed breaker! Slow down for those.') }
      }
      if (it.kind === 'pothole' && before !== undefined && (before < 0) !== (ahead < 0) && Math.abs(right) < 0.7 && speed > 8) {
        bump.jolt = 0.08
        bump.keep = speed > 40 ? 0.8 : 0.92
        if (speed > 40) useTrip.setState((t) => ({ damage: Math.min(1, t.damage + 0.02) }))
      }
      if (it.kind === 'dog' && Math.hypot(dx, dz) < 7 && speed > 8) {
        // It trots out of the way.
        entry.group.position.x += (dx > 0 ? -1 : 1) * dt * 2.5
        entry.group.position.z += (dz > 0 ? -1 : 1) * dt * 2.5
        if (seconds - s.moo > 5) { s.moo = seconds; warn('A dog in the road!') }
      }
      if (it.kind === 'cow' && Math.hypot(dx, dz) < 9 && speed > 20 && seconds - s.moo > 5) { s.moo = seconds; warn('Cow on the road, ease off.'); horn('car', 0.15) }
    }
    for (let k = walking; k < crossers.length; k++) crossers[k].group.visible = false
  })

  return <group ref={root} />
}

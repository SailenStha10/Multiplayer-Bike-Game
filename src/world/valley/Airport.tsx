// Tribhuvan airport at work: aircraft coming down the approach, landing, taxiing, standing, being pushed
// back and taking off, with their lights, tyre smoke and shadows, and the flight boards. Where each is
// follows from the clock (flights.ts); what goes on round them on the ground is drawn by AirportLife.tsx.
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import {
  AdditiveBlending, BufferAttribute, BufferGeometry, CanvasTexture, Color, Euler, Group, Matrix4, Mesh, MeshBasicMaterial, NormalBlending, PlaneGeometry, Points, Quaternion, ShaderMaterial, SRGBColorSpace, Vector3, type Texture,
} from 'three'
import { aircraftSound } from '../../audio/sound'
import type { Nepal } from '../../shared/nepal'
import { gameMinutes } from '../../state/clock'
import { debug, distant, focus } from '../../state/live'
import { useSettings } from '../../state/store'
import { MAP } from '../map'
import { FORMS, LAMPS, makeAircraft, type Aircraft } from './aircraft'
import { AirportLife } from './AirportLife'
import { allLife } from './airport-life'
import { allVisits, blank, board, poseOf, RESTING, SPECS, type Kind, type Pose, type Visit } from './flights'
import PLACES from './airport-places.json'

/** How far off aircraft are drawn in full and plainly, how many so, and the sharpness of their paint */
const LOOK = { low: { full: 70, plain: 380, fulls: 1, sharp: 0.5 }, medium: { full: 150, plain: 750, fulls: 2, sharp: 1 }, high: { full: 260, plain: 1300, fulls: 4, sharp: 1 }, ultra: { full: 320, plain: 1500, fulls: 5, sharp: 1 } }
/** Nothing of the airport is worked out from further than this */
const SEEN = 11000
const LIGHTS = 260, PUFFS = 220

/** Round glows and puffs: every lamp of every aircraft in one draw, every puff of smoke in another. */
function dots(count: number, add: boolean) {
  const g = new BufferGeometry()
  g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3))
  g.setAttribute('tint', new BufferAttribute(new Float32Array(count * 4), 4))
  g.setAttribute('wide', new BufferAttribute(new Float32Array(count * 2), 2))
  const m = new ShaderMaterial({
    transparent: true, depthWrite: false, blending: add ? AdditiveBlending : NormalBlending,
    uniforms: { tall: { value: 720 } },
    // `wide` is the size in metres, and the least it may shrink to in pixels, so that a far light still shows.
    vertexShader: 'attribute vec4 tint; attribute vec2 wide; uniform float tall; varying vec4 vTint;\n#include <common>\n#include <logdepthbuf_pars_vertex>\nvoid main() { vTint = tint; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; float s = wide.x * projectionMatrix[1][1] * tall * 0.5 / max(0.1, -p.z); gl_PointSize = min(220.0, max(s, wide.y));\n#include <logdepthbuf_vertex>\n}',
    fragmentShader: `varying vec4 vTint;\n#include <common>\n#include <logdepthbuf_pars_fragment>\nvoid main() {\n#include <logdepthbuf_fragment>\nfloat d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float a = ${add ? 'pow(1.0 - d, 2.4) + 0.9 * smoothstep(0.34, 0.1, d)' : 'smoothstep(1.0, 0.1, d)'};\ngl_FragColor = vec4(vTint.rgb, vTint.a * a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
  })
  const p = new Points(g, m)
  p.frustumCulled = false
  p.renderOrder = add ? 4 : 3
  return p
}
/** The dark an aircraft throws on the ground beneath it, soft at the edge. */
function shade(kind: Kind): Texture {
  const c = document.createElement('canvas'), n = 128, spec = SPECS[kind], wide = Math.max(spec.length, spec.span) * 1.12, k = n / wide
  c.width = c.height = n
  const g = c.getContext('2d')!
  g.filter = 'blur(2.6px)'
  g.fillStyle = '#000'
  g.translate(n / 2, n / 2 + (spec.nose - spec.length / 2) * k)
  if (kind === 'heli') { g.globalAlpha = 0.35; g.beginPath(); g.arc(0, 0, 5.3 * k, 0, 7); g.fill(); g.globalAlpha = 1; g.fillRect(-1 * k, -3 * k, 2 * k, 5 * k); g.fillRect(-0.3 * k, 0, 0.6 * k, 7 * k) } else {
    const f = FORMS[kind], w = Math.max(...f.body.map((r) => r[2])), low = kind === 'narrow' || kind === 'wide', root = spec.span * (low ? 0.17 : 0.08), back = low ? spec.span * 0.12 : 0
    g.beginPath(); g.ellipse(0, -(spec.nose - spec.length / 2) * k, w * k, (spec.length / 2) * k, 0, 0, 7); g.fill()
    const half = spec.span / 2, front = low ? -spec.span * 0.15 : -1.8
    g.beginPath(); g.moveTo(0, front * k); g.lineTo(half * k, (front + spec.span * (low ? 0.27 : 0.02)) * k); g.lineTo(half * k, (front + spec.span * (low ? 0.27 : 0.02) + 1.8) * k); g.lineTo(0, (front + root + back * 0) * k); g.lineTo(-half * k, (front + spec.span * (low ? 0.27 : 0.02) + 1.8) * k); g.lineTo(-half * k, (front + spec.span * (low ? 0.27 : 0.02)) * k); g.fill()
    const tail = spec.length - spec.nose, t = spec.span * 0.17
    g.beginPath(); g.moveTo(0, (tail - t * 0.95) * k); g.lineTo(t * k, (tail - t * 0.25) * k); g.lineTo(t * k, tail * k); g.lineTo(-t * k, tail * k); g.lineTo(-t * k, (tail - t * 0.25) * k); g.fill()
  }
  return new CanvasTexture(c)
}

interface Shown { craft: Aircraft; shadow: Mesh; body: ReturnType<ReturnType<typeof useRapier>['world']['createRigidBody']> | null; key: string }
/** One aircraft of the moment, worked out this frame */
interface Now { key: string; kind: Kind; livery: string; pose: Pose; away: number; visit: Visit | null }

export function Airport() {
  const quality = useSettings((s) => s.quality)
  const root = useRef<Group>(null)
  const { world, rapier } = useRapier()
  const valley = (MAP as Nepal).valley
  const visits = useMemo(() => (valley ? allVisits() : []), [])
  const doors = useMemo(() => (valley ? allLife().doors : []), [])
  const poses = useMemo(() => [...visits, ...RESTING].map(() => blank()), [])
  const shown = useRef(new Map<string, Shown>())
  const made = useMemo(() => {
    const glow = dots(LIGHTS, true), smoke = dots(PUFFS, false), shades = new Map<Kind, MeshBasicMaterial>(), flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
    distant.add(glow); distant.add(smoke)
    return { glow, smoke, shades, flat, sound: aircraftSound(), pool: pools() }
  }, [])
  const boards = useMemo(() => (valley ? PLACES.boards.map((b) => flightBoard(b.show as 'arrivals' | 'departures', b.size[0], b.size[1])) : []), [])
  const beat = useRef({ n: 0, board: -1 })
  const m = useMemo(() => ({ turn: new Euler(0, 0, 0, 'YXZ'), q: new Quaternion(), at: new Vector3(), matrix: new Matrix4(), size: new Vector3(1, 1, 1), tint: new Color() }), [])

  const drop = (key: string) => {
    const s = shown.current.get(key)
    if (!s) return
    s.craft.group.removeFromParent(); s.shadow.removeFromParent()
    if (s.body) world.removeRigidBody(s.body)
    shown.current.delete(key)
  }
  useEffect(() => () => { for (const k of [...shown.current.keys()]) drop(k); made.sound.stop() }, [])
  useEffect(() => { for (const k of [...shown.current.keys()]) drop(k) }, [quality])
  useEffect(() => {
    if (!valley || !root.current) return
    PLACES.boards.forEach((b, i) => {
      const [fx, fz] = b.facing, g = boards[i].group
      g.position.set(valley.x + b.x, valley.ground(valley.x + b.x, valley.z + b.z) + b.up, valley.z + b.z)
      g.rotation.y = Math.atan2(fx, fz)
      root.current!.add(g)
    })
    return () => boards.forEach((b) => b.group.removeFromParent())
  }, [])

  useFrame(({ camera, size }, raw) => {
    if (!valley || !root.current) return
    const dt = Math.min(raw, 0.1), minutes = gameMinutes(), look = LOOK[quality], n = ++beat.current.n, holder = root.current
    // The far side of the valley hears and sees nothing of it.
    if (Math.hypot(valley.x - 620 - focus.x, valley.z - 700 - focus.z) > SEEN) { holder.visible = false; made.sound.set([]); return }
    holder.visible = true
    const clock = minutes / 60, dark = Math.max(0, Math.min(1, clock < 12 ? (6.4 - clock) / 1.2 : (clock - 17.6) / 1.1)), ground = (x: number, z: number) => valley.ground(valley.x + x, valley.z + z)
    const now: Now[] = []
    visits.forEach((v, i) => { const pose = poseOf(v, minutes, ground, poses[i]); if (pose.phase !== 'gone') now.push({ key: `v${i}`, kind: v.kind, livery: v.livery, pose, away: 0, visit: v }) })
    RESTING.forEach((r, i) => now.push({ key: `r${i}`, kind: r.kind, livery: r.livery, pose: r.pose(ground, poses[visits.length + i]), away: 0, visit: null }))
    for (const a of now) a.away = Math.hypot(valley.x + a.pose.x - camera.position.x, a.pose.y - camera.position.y, valley.z + a.pose.z - camera.position.z)
    now.sort((a, b) => a.away - b.away)

    const wanted = new Set(now.map((a) => a.key))
    for (const key of [...shown.current.keys()]) if (!wanted.has(key)) drop(key)
    let fresh = 0, fulls = 0
    now.forEach((a) => {
      const { pose, kind } = a, size = SPECS[kind].span / 36
      let s = shown.current.get(a.key)
      if (!s) {
        if (fresh++) return
        let look2 = made.shades.get(kind)
        if (!look2) made.shades.set(kind, (look2 = new MeshBasicMaterial({ map: shade(kind), transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })))
        const shadow = new Mesh(made.flat, look2), wide = Math.max(SPECS[kind].length, SPECS[kind].span) * 1.12
        shadow.scale.set(wide, 1, wide); shadow.renderOrder = 1
        s = { craft: makeAircraft(kind, a.livery, look.sharp), shadow, body: null, key: a.key }
        shown.current.set(a.key, s)
        holder.add(s.craft.group, shadow)
      }
      const g = s.craft.group, near = a.away < look.full * size && fulls < look.fulls
      if (near) fulls++
      s.craft.detail(near ? 0 : a.away < look.plain * size ? 1 : 2)
      m.turn.set(pose.pitch, Math.atan2(-pose.dx, -pose.dz), -pose.roll)
      g.position.set(valley.x + pose.x, pose.y, valley.z + pose.z)
      g.quaternion.setFromEuler(m.turn)
      const v = a.visit, open = v ? pose.phase === 'parked' && pose.tau > doors[v.i][0] && pose.tau < doors[v.i][1] : a.key === 'r0'
      s.craft.set(pose, dt, dark, open)
      // Its shade upon the ground, fading as it climbs and with the daylight.
      const low = pose.high < 60 && a.away < look.plain * size && dark < 0.95
      s.shadow.visible = low
      if (low) { s.shadow.position.set(g.position.x, pose.y - pose.high + 0.035, g.position.z); s.shadow.rotation.set(pose.high > 1 ? 0 : pose.pitch, m.turn.y, 0, 'YXZ'); (s.shadow.material as MeshBasicMaterial).opacity = 0.5 * (1 - dark) }
      // Solid while a rider is near enough to touch it.
      const touch = Math.hypot(g.position.x - focus.x, g.position.z - focus.z)
      if (kind !== 'heli' && touch < 60 && !s.body) {
        const f = FORMS[kind], spec = SPECS[kind], [, y, w, h] = f.body[Math.floor(f.body.length / 2)]
        s.body = world.createRigidBody(rapier.RigidBodyDesc.kinematicPositionBased().setTranslation(g.position.x, g.position.y, g.position.z))
        world.createCollider(rapier.ColliderDesc.cuboid(w * 0.85, h * 0.85, spec.length * 0.42).setTranslation(0, y, spec.length / 2 - spec.nose), s.body)
        for (const [x, z] of [[0, -spec.base], [-spec.track / 2, 0], [spec.track / 2, 0]]) world.createCollider(rapier.ColliderDesc.cuboid(0.5, 0.9, 0.6).setTranslation(x, 0.9, z), s.body)
      } else if (touch > 80 && s.body) { world.removeRigidBody(s.body); s.body = null }
      if (s.body) { s.body.setNextKinematicTranslation(g.position); s.body.setNextKinematicRotation(g.quaternion) }
    })

    // ---- lamps
    const lamps = made.glow.geometry, at = lamps.getAttribute('position') as BufferAttribute, tint = lamps.getAttribute('tint') as BufferAttribute, wide = lamps.getAttribute('wide') as BufferAttribute
    let k = 0
    const beams: Now[] = []
    for (const a of now) {
      const { pose, kind, visit } = a, s = shown.current.get(a.key)
      if (!s || !visit) continue
      const p = pose.phase, running = pose.spin > 0.05, live = p !== 'parked' || pose.tau > visit.stay - 40 || pose.tau < visit.stands + 20, fly = pose.high > 1, strip = fly || p === 'landing' || p === 'takeoff' || p === 'runway', flash = (minutes * 1.02 + visit.i * 0.37) % 1.15
      if (!live) continue
      s.craft.group.updateMatrixWorld()
      if (dark > 0.25 && pose.high < 70 && p !== 'parked' && p !== 'push' && a.away < 900) beams.push(a)
      for (const l of LAMPS[kind]) {
        if (k >= LIGHTS) break
        let force = 0
        if (l.what === 'nav') force = 0.25 + dark * 0.75
        else if (l.what === 'beacon') force = running && (minutes * 1.02 + visit.i * 0.29) % 1.3 < 0.16 ? 1 : 0
        else if (l.what === 'strobe') force = strip && (flash < 0.06 || (flash > 0.17 && flash < 0.23)) ? 1.3 : 0
        else if (l.what === 'landing') force = strip && (!fly || pose.high < 1100) ? 1 : 0
        else force = p === 'taxi-in' || p === 'taxi-out' || p === 'hold' || strip && pose.gear > 0.5 ? 0.8 : 0
        if (!force) continue
        m.at.set(...l.at).applyMatrix4(s.craft.group.matrixWorld)
        let size = l.size, least = 0
        if (l.way) {
          // A beam is bright only to those it shines on.
          const vx = camera.position.x - m.at.x, vy = camera.position.y - m.at.y, vz = camera.position.z - m.at.z, d = Math.hypot(vx, vy, vz) || 1, ahead = ((vx * pose.dx + vz * pose.dz) / d) * (l.way === 2 ? -1 : 1), beam = l.what === 'nav' ? Math.max(0, ahead) ** 0.5 : Math.max(0.05, Math.max(0, ahead) ** 14)
          force *= beam
          size *= 0.5 + beam; if (l.what === 'landing' && ahead > 0.8) least = 3.2
        } else least = l.what === 'nav' ? 1.6 * dark : 2.4
        if (a.away > 2600 && l.what === 'nav') least *= 0.7
        m.tint.set(l.colour)
        at.setXYZ(k, m.at.x, m.at.y, m.at.z); tint.setXYZW(k, m.tint.r * 2.2, m.tint.g * 2.2, m.tint.b * 2.2, Math.min(1, force * (0.45 + 0.55 * dark))); wide.setXY(k, size, least * (size0(size)))
        k++
      }
    }
    lamps.setDrawRange(0, k); made.glow.visible = k > 0
    at.needsUpdate = tint.needsUpdate = wide.needsUpdate = true
    ;(made.glow.material as ShaderMaterial).uniforms.tall.value = (made.smoke.material as ShaderMaterial).uniforms.tall.value = size.height * (debug.gl?.getPixelRatio() ?? 1)
    // The pool of light a taxiing or landing aircraft throws ahead of it.
    made.pool.set(holder, beams.slice(0, 4).map(({ pose, kind }) => { const far = 16 + SPECS[kind].nose + pose.high * 2.5, x = valley.x + pose.x + pose.dx * far, z = valley.z + pose.z + pose.dz * far; return { x, y: valley.ground(x, z) + 0.12, z, yaw: Math.atan2(-pose.dx, -pose.dz), wide: SPECS[kind].span * 0.42 + 9 + pose.high * 0.5, force: dark * Math.max(0, 1 - pose.high / 70) * 0.5 } }))

    // ---- tyre smoke: thrown up where each wheel first meets the runway, then drifting off
    const cloud = made.smoke.geometry, cat = cloud.getAttribute('position') as BufferAttribute, ctint = cloud.getAttribute('tint') as BufferAttribute, cwide = cloud.getAttribute('wide') as BufferAttribute
    let c = 0
    for (const a of now) {
      const t = a.pose.smoke, v = a.visit
      if (!v || t < 0 || t > 6 || a.away > 1600 || a.pose.phase !== 'landing') continue
      const { spec } = v, heavy = spec.span / 36, run = Math.min(t, 0.75) * spec.land
      const [tx, tz] = touchOf(v)
      for (let i = 0; i < 44 && c < PUFFS; i++) {
        const born = (i >> 1) * 0.034, age = t - born, side = i % 2 ? 1 : -1, r = ((i * 7919) % 97) / 97, q = ((i * 104729) % 89) / 89
        if (age < 0 || born * spec.land > run + 1) continue
        const along = born * spec.land + age * 2.2 * (1 + r) * Math.exp(-age * 0.5), life = 2.6 + r * 2.6, f = age / life
        if (f > 1) continue
        const x = valley.x + tx + a.pose.dx * along - a.pose.dz * side * (spec.track / 2 + (q - 0.5) * 0.8 + age * 0.35 * side) + age * 0.5, z = valley.z + tz + a.pose.dz * along + a.pose.dx * side * (spec.track / 2 + (q - 0.5) * 0.8 + age * 0.35 * side)
        cat.setXYZ(c, x, valley.ground(x, z) + 0.35 + age * (0.5 + q * 0.6) * heavy, z)
        const grey = 0.62 + r * 0.16 - dark * 0.45
        ctint.setXYZW(c, grey, grey, grey * 1.02, 0.42 * (1 - f) ** 1.5 * Math.min(1, age * 14)); cwide.setXY(c, (0.9 + age * 2.6 + r) * heavy, 0)
        c++
      }

    }
    cloud.setDrawRange(0, c); made.smoke.visible = c > 0
    if (c) cat.needsUpdate = ctint.needsUpdate = cwide.needsUpdate = true
    if (made.glow.parent !== holder) holder.add(made.glow, made.smoke)

    // ---- what is heard: the nearest three with their engines at work
    if (n % 3 === 0) made.sound.set(now.filter((a) => a.pose.spin > 0.05 && a.visit).slice(0, 3).map((a) => ({ key: a.key, kind: a.kind, away: a.away, power: a.pose.power, spin: a.pose.spin, high: a.pose.high })))

    // ---- the boards, every two seconds while somebody can read them
    const tick = Math.floor(minutes / 2)
    if (tick !== beat.current.board) {
      beat.current.board = tick
      let lines: ReturnType<typeof board> | null = null
      boards.forEach((b) => { const d = b.group.position.distanceTo(camera.position); b.group.visible = d < 160; if (d < 90) b.write((lines ??= board(minutes)), minutes) })
    }
    if (import.meta.env.DEV) (debug as Record<string, unknown>).flights = { aircraft: now.length, shown: shown.current.size, near: now.slice(0, 4).map((a) => [a.kind, a.livery, a.pose.phase, Math.round(a.away), +a.pose.high.toFixed(1)]) }
  })
  return <><group ref={root} name="airport" /><AirportLife /></>
}
const size0 = (s: number) => Math.min(1.6, 0.6 + s * 0.5)
const touched = new Map<number, [number, number]>()
/** Where its main wheels first touch the runway */
function touchOf(v: Visit): [number, number] {
  let p = touched.get(v.i)
  if (!p) { const q = poseOf(v, v.comes + v.touches, () => 0); touched.set(v.i, (p = [q.x, q.z])) }
  return p
}

/** Patches of light on the ground. */
function pools() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!, f = g.createRadialGradient(32, 40, 0, 32, 34, 32)
  f.addColorStop(0, '#ffffff'); f.addColorStop(0.35, '#8a8a8a'); f.addColorStop(1, '#000000')
  g.fillStyle = f; g.fillRect(0, 0, 64, 64)
  const map = new CanvasTexture(c), flat = new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), list: Mesh[] = []
  return {
    set(holder: Group, at: { x: number; y: number; z: number; yaw: number; wide: number; force: number }[]) {
      while (list.length < at.length) { const mesh = new Mesh(flat, new MeshBasicMaterial({ map, color: '#ffe9c0', transparent: true, blending: AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 })); mesh.renderOrder = 2; list.push(mesh); holder.add(mesh) }
      list.forEach((mesh, i) => { const a = at[i]; mesh.visible = !!a; if (!a) return; mesh.position.set(a.x, a.y, a.z); mesh.rotation.y = a.yaw; mesh.scale.set(a.wide, 1, a.wide * 1.9); (mesh.material as MeshBasicMaterial).opacity = a.force })
    },
  }
}

/** A lit board with the next flights, in English with a Nepali heading. */
export function flightBoard(show: 'arrivals' | 'departures', w: number, h: number) {
  const canvas = document.createElement('canvas'), W = 1024, H = Math.round((W * h) / w)
  canvas.width = W; canvas.height = H
  const g = canvas.getContext('2d')!, map = new CanvasTexture(canvas), group = new Group()
  map.colorSpace = SRGBColorSpace; map.anisotropy = 8
  const face = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, toneMapped: false })), back = new Mesh(new PlaneGeometry(w + 0.14, h + 0.14).rotateY(Math.PI), new MeshBasicMaterial({ color: '#15171a' })), rim = new Mesh(new PlaneGeometry(w + 0.14, h + 0.14), new MeshBasicMaterial({ color: '#23262b' }))
  face.position.z = 0.05; rim.position.z = 0.03
  group.add(face, back, rim)
  let last = ''
  return {
    group,
    write(lines: ReturnType<typeof board>, minutes: number) {
      const list = lines[show], text = JSON.stringify(list) + Math.floor(minutes / 10)
      if (text === last) return
      last = text
      g.fillStyle = '#0b1016'; g.fillRect(0, 0, W, H)
      g.fillStyle = show === 'arrivals' ? '#0e5a4a' : '#123f7a'; g.fillRect(0, 0, W, 74)
      g.textBaseline = 'middle'; g.fillStyle = '#ffffff'; g.font = '700 40px "Segoe UI", "Noto Sans Devanagari", "Nirmala UI", sans-serif'; g.textAlign = 'left'
      g.fillText(show === 'arrivals' ? 'Arrivals  आगमन' : 'Departures  प्रस्थान', 24, 39)
      g.textAlign = 'right'; g.fillStyle = '#ffd257'; g.fillText(`${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.floor(minutes % 60)).padStart(2, '0')}`, W - 24, 39)
      g.textAlign = 'left'; g.font = '600 21px "Segoe UI", sans-serif'; g.fillStyle = '#8fa3b5'
      const cols = [24, 150, 360, 690, 800]
      ;['Time', 'Flight', show === 'arrivals' ? 'From' : 'To', 'Bay', 'Status'].forEach((t, i) => g.fillText(t, cols[i], 96))
      const step = (H - 116) / 8
      list.forEach((l, i) => {
        const y = 116 + step * (i + 0.5)
        if (i % 2 === 0) { g.fillStyle = 'rgba(120,150,180,0.1)'; g.fillRect(0, y - step / 2, W, step) }
        g.font = '600 30px "Segoe UI", sans-serif'
        ;[[l.time, '#ffd257'], [l.no, '#ffffff'], [l.place, '#ffffff'], [l.gate, '#cfe0ef'], [l.status, /Final|closed/.test(l.status) ? '#ff7a5c' : /Boarding|Landed|Arrived/.test(l.status) ? '#6fe3a0' : /Departed/.test(l.status) ? '#8fa3b5' : '#cfe0ef']].forEach(([t, ink], c) => { g.fillStyle = ink; g.fillText(t, cols[c], y, (cols[c + 1] ?? W) - cols[c] - 10) })
      })
      map.needsUpdate = true
    },
  }
}

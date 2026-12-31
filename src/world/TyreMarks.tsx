// Rubber left on the road by a sliding or spinning tyre: drifts, elephant turns, burnouts and
// stoppies, yours and your friends'. One mesh of quads used round and round; old marks wear away.
import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, CanvasTexture, DynamicDrawUsage, Mesh, MeshBasicMaterial, RepeatWrapping, Vector3 } from 'three'
import type { Pose } from '../shared/protocol'
import { unpackFlags } from '../state/controls'
import { myPose, remotePoses } from '../state/live'
import { surfaceAt } from './map'

const QUADS = 2400
/** Metres between two cuts of a mark; a longer jump than BREAK starts a new one */
const STEP = 0.1, BREAK = 3.5
/** Seconds a mark stays as it was made, and until it is gone */
const FRESH = 75, GONE = 120
/** The wheels' distance from the middle of the bike, and the patch of tyre on the road, metres */
const AXLE = 0.72, WIDE = 0.12, LONG = 0.24

/** Streaks of rubber running along the mark, thin at its edges. */
function streaks() {
  const canvas = document.createElement('canvas')
  canvas.width = 64; canvas.height = 128
  const g = canvas.getContext('2d')!
  for (let x = 0; x < 64; x++) {
    const edge = Math.min(1, Math.min(x + 1, 64 - x) / 9), groove = Math.abs(x - 22) < 2 || Math.abs(x - 42) < 2 ? 0.55 : 1
    g.fillStyle = `rgba(255,255,255,${edge * groove * (0.72 + 0.28 * Math.sin(x * 12.9898) ** 2)})`
    g.fillRect(x, 0, 1, 128)
  }
  g.globalCompositeOperation = 'destination-out'
  for (let k = 0; k < 260; k++) { g.fillStyle = `rgba(0,0,0,${0.15 + 0.4 * ((k * 0.618) % 1)})`; g.fillRect((k * 37.7) % 64, (k * 53.3) % 128, 1.5, 3 + (k % 7)) }
  const map = new CanvasTexture(canvas)
  map.wrapT = RepeatWrapping
  map.anisotropy = 8
  return map
}

interface Trail { x: number; y: number; z: number; edge: Vector3 | null; along: number; strength: number; still: number; stamps: number }

export function TyreMarks() {
  const { world, rapier } = useRapier()
  const mesh = useMemo(() => {
    const g = new BufferGeometry(), index = new Uint16Array(QUADS * 6)
    for (let i = 0; i < QUADS; i++) index.set([0, 1, 2, 2, 1, 3].map((k) => i * 4 + k), i * 6)
    for (const [name, size] of [['position', 3], ['color', 4], ['uv', 2]] as const) g.setAttribute(name, new BufferAttribute(new Float32Array(QUADS * 4 * size), size).setUsage(DynamicDrawUsage))
    g.setIndex(new BufferAttribute(index, 1))
    const m = new Mesh(g, new MeshBasicMaterial({ map: streaks(), vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -24 }))
    m.frustumCulled = false
    m.renderOrder = 1
    m.visible = false
    return m
  }, [])
  useEffect(() => () => { mesh.geometry.dispose(); mesh.material.map?.dispose(); mesh.material.dispose() }, [mesh])
  const s = useRef({ next: 0, born: new Float32Array(QUADS).fill(-Infinity), dark: new Float32Array(QUADS * 2), trails: new Map<string, Trail>(), wear: 0, now: 0 })

  useFrame((_, rawDt) => {
    const { born, dark, trails } = s.current, dt = Math.min(rawDt, 0.05), now = (s.current.now += dt)
    const { position, color, uv } = mesh.geometry.attributes as Record<string, BufferAttribute>
    /** The whole sheet's darkness has to be sent again */
    let worn = false
    // Kept near the marks, so that numbers stay small and exact.
    if (Math.hypot(mesh.position.x - myPose[0], mesh.position.z - myPose[2]) > 900) {
      mesh.position.set(myPose[0], 0, myPose[2])
      born.fill(-Infinity); color.array.fill(0); worn = true; trails.clear(); mesh.visible = false
    }
    let first = Infinity, last = -1
    const quad = (corners: Vector3[], from: number, to: number, tint: [number, number, number], darkFrom: number, darkTo: number) => {
      const i = s.current.next
      s.current.next = (i + 1) % QUADS
      corners.forEach((c, k) => {
        position.setXYZ(i * 4 + k, c.x - mesh.position.x, c.y, c.z - mesh.position.z)
        uv.setXY(i * 4 + k, k % 2, k < 2 ? from : to)
        color.setXYZW(i * 4 + k, ...tint, k < 2 ? darkFrom : darkTo)
      })
      born[i] = now; dark[i * 2] = darkFrom; dark[i * 2 + 1] = darkTo
      first = Math.min(first, i); last = Math.max(last, i)
      mesh.visible = true
    }
    const wheel = (id: string, on: boolean, p: Pose, at: number, spin: boolean) => {
      if (!on) return void trails.delete(id)
      const fx = Math.sin(p[3]), fz = -Math.cos(p[3]), x = p[0] + fx * at, z = p[2] + fz * at
      const t = trails.get(id), dx = x - (t?.x ?? x), dz = z - (t?.z ?? z), far = Math.hypot(dx, dz)
      if (t) t.still += dt
      const stamp = !!t && spin && far < STEP && t.still > 0.18 && t.stamps < 7
      if (t && far < STEP && !stamp) return
      const kind = surfaceAt(x, z)
      const hit = kind === 'water' ? null : world.castRayAndGetNormal(new rapier.Ray({ x, y: p[1] + 0.7, z }, { x: 0, y: -1, z: 0 }), 1.9, true, rapier.QueryFilterFlags.EXCLUDE_DYNAMIC)
      if (!hit || hit.normal.y < 0.6) return void trails.delete(id)
      const y = p[1] + 0.7 - hit.timeOfImpact + 0.012, up = new Vector3(hit.normal.x, hit.normal.y, hit.normal.z)
      // Rubber on tarmac; on earth and snow only a scrape.
      const tint: [number, number, number] = kind === 'asphalt' ? [0.012, 0.012, 0.014] : kind === 'snow' ? [0.3, 0.33, 0.38] : [0.07, 0.045, 0.025], full = kind === 'asphalt' ? 0.8 : 0.5
      const across = (gx: number, gz: number, half: number) => new Vector3(gx, 0, gz).cross(up).normalize().multiplyScalar(half)
      if (stamp) {
        // Spinning on one spot, it darkens the patch under the tyre.
        const e = across(fx, fz, WIDE / 2), ends = [-1, 1].map((k) => new Vector3(x + fx * k * 0.17, y - ((fx * up.x + fz * up.z) / up.y) * k * 0.17, z + fz * k * 0.17))
        quad([ends[0].clone().sub(e), ends[0].clone().add(e), ends[1].clone().sub(e), ends[1].clone().add(e)], 0, 0.5, tint, full * 0.28, full * 0.28)
        t.still = 0; t.stamps++
        return
      }
      if (!t || far > BREAK) return void trails.set(id, { x, y, z, edge: null, along: 0, strength: 0, still: 0, stamps: 0 })
      // A tyre going sideways wipes a broader stripe than one going straight.
      const ux = dx / far, uz = dz / far, straight = Math.abs(ux * fx + uz * fz), e = across(ux, uz, (WIDE * straight + LONG * Math.sqrt(Math.max(0, 1 - straight * straight))) / 2)
      const a = new Vector3(t.x, t.y, t.z), b = new Vector3(x, y, z), was = t.edge && t.edge.dot(e) > 0 ? t.edge : e
      const strength = Math.min(full, t.strength + (full * far) / 0.5), along = t.along + far / 0.7
      quad([a.clone().sub(was), a.clone().add(was), b.clone().sub(e), b.clone().add(e)], t.along, along, tint, t.strength, strength)
      Object.assign(t, { x, y, z, edge: e, along, strength, still: 0, stamps: 0 })
    }
    const each = (id: string, p: Pose) => {
      const near = p[8] === 0 && Math.abs(p[0] - myPose[0]) < 150 && Math.abs(p[2] - myPose[2]) < 150, { spin, nose } = unpackFlags(p[14])
      wheel(`${id} back`, near && spin, p, -AXLE, Math.abs(p[6]) < 1)
      wheel(`${id} front`, near && nose, p, AXLE, false)
    }
    each('me', myPose)
    remotePoses.forEach(({ pose }, id) => each(id, pose))
    for (const id of trails.keys()) { const who = id.slice(0, id.lastIndexOf(' ')); if (who !== 'me' && !remotePoses.has(who)) trails.delete(id) }

    // Rain, dust and wheels wear them away; once a second is often enough to see it.
    if ((s.current.wear += dt) > 1 && mesh.visible) {
      s.current.wear = 0
      let left = false
      for (let i = 0; i < QUADS; i++) {
        const age = now - born[i]
        if (age < GONE) left = true
        if (age < FRESH || age === Infinity) continue
        const k = Math.max(0, 1 - (age - FRESH) / (GONE - FRESH))
        for (let c = 0; c < 4; c++) color.setW(i * 4 + c, dark[i * 2 + (c >> 1)] * k)
        if (!k) born[i] = -Infinity
        worn = true
      }
      if (!left) mesh.visible = false
    }
    if (last < 0 && !worn) return
    if (last >= 0) for (const a of [position, uv]) { a.clearUpdateRanges(); a.addUpdateRange(first * 4 * a.itemSize, (last - first + 1) * 4 * a.itemSize); a.needsUpdate = true }
    color.clearUpdateRanges()
    if (!worn) color.addUpdateRange(first * 16, (last - first + 1) * 16)
    color.needsUpdate = true
  })
  return <primitive object={mesh} />
}

import { createPortal } from 'react-dom'
// The minimap with turn-by-turn directions, and the full map.
import { useEffect, useRef } from 'react'
import { RIDER_COLORS } from '../game/Remotes'
import { useNet } from '../net/client'
import type { Turn } from '../shared/network'
import { nav, remotePoses } from '../state/live'
import { useHud, useSettings, useUi } from '../state/store'
import { useJourney } from '../state/journey'
import { useActivity } from '../state/progress'
import { currentTarget } from '../state/target'
import type { Nepal } from '../shared/nepal'
import { MAP, routeTo, type Route } from '../world/map'

const MARK = { meet: '#ffb03a', checkpoint: '#4fe08a', destination: '#ff5252', home: '#6cc6ff', place: '#ff4d4d' }
const metres = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m / 5) * 5)} m`)
const SAY: Record<Turn['type'], string> = { left: 'Turn left', right: 'Turn right', straight: 'Go straight on', arrive: 'Arrive', back: 'Turn around' }
const ARROW: Record<Turn['type'], string> = {
  left: 'M17 21V11a2 2 0 0 0-2-2H8l3.5-3.500L10 4 4 10l6 6 1.500-1.500L8 11h7v10z',
  right: 'M7 21V11a2 2 0 0 1 2-2h7l-3.500-3.500L14 4l6 6-6 6-1.500-1.500L16 11H9v10z',
  straight: 'M11 21V7l-4 4-1.500-1.500L12 3l6.500 6.500L17 11l-4-4v14z',
  back: 'M16 21V9a2 2 0 0 0-4 0v7l3-3 1.500 1.500L11 20l-5.500-5.500L7 13l3 3V9a4 4 0 0 1 8 0v12z',
  arrive: 'M6 21V3h2l11 5-11 5v8z',
}

function draw(canvas: HTMLCanvasElement, route: Route, big: boolean) {
  const g = canvas.getContext('2d')!
  const { x, z, heading } = useHud.getState()
  const size = canvas.width
  // The big map frames you and the whole route ahead.
  let [x0, z0, x1, z1] = [x, z, x, z]
  if (big) for (const p of route.points) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); z0 = Math.min(z0, p[2]); z1 = Math.max(z1, p[2]) }
  const scale = big ? size / Math.max(x1 - x0 + 300, z1 - z0 + 300, 900) : size / 340
  const cx = big ? (x0 + x1) / 2 : x
  const cz = big ? (z0 + z1) / 2 : z
  const half = size / 2 / scale
  const near = (wx: number, wz: number) => Math.abs(wx - cx) < half * 1.5 && Math.abs(wz - cz) < half * 1.5

  g.save()
  g.fillStyle = '#26302a'
  g.fillRect(0, 0, size, size)
  // The small map turns with you, so left on the map is left on the road.
  if (!big) {
    g.translate(size / 2, size * 0.64)
    g.rotate(-heading)
    g.translate(-size / 2, -size / 2)
  }
  const P = (wx: number, wz: number): [number, number] => [(wx - cx) * scale + size / 2, (wz - cz) * scale + size / 2]
  const path = (points: ArrayLike<number>[], color: string, width: number, step = 1) => {
    g.strokeStyle = color
    g.lineWidth = width
    g.lineJoin = g.lineCap = 'round'
    g.beginPath()
    for (let i = 0; i < points.length; i += step) i ? g.lineTo(...P(points[i][0], points[i][2])) : g.moveTo(...P(points[i][0], points[i][2]))
    g.lineTo(...P(points[points.length - 1][0], points[points.length - 1][2]))
    g.stroke()
  }

  for (const river of MAP.rivers) if (river.points.some((p) => near(p[0], p[2]))) path(river.points, '#4f8fa8', Math.max(2, river.halfWidth * 2 * scale))
  for (const lake of (MAP as { lakes?: { x: number; z: number; radius: number }[] }).lakes ?? []) {
    g.fillStyle = '#4f8fa8'
    g.beginPath()
    g.arc(...P(lake.x, lake.z), lake.radius * scale, 0, Math.PI * 2)
    g.fill()
  }
  const step = big && scale < 0.15 ? 6 : 1
  for (const chain of MAP.net.chains) {
    const a = MAP.net.nodes[chain.a], b = MAP.net.nodes[chain.b]
    if (!near(a.x, a.z) && !near(b.x, b.z) && !near(chain.points[chain.points.length >> 1][0], chain.points[chain.points.length >> 1][2])) continue
    if (big && scale < 0.2 && chain.kind !== 'highway') continue
    path(chain.points, chain.kind === 'highway' ? '#e8e2d4' : chain.kind === 'street' ? '#b9b3a6' : '#a98f6c', Math.max(1.2, chain.half * 1.7 * scale), step)
  }
  path(route.points, '#1d1700', Math.max(6, 9 * scale), step)
  path(route.points, '#f2c230', Math.max(3.500, 6 * scale), step)
  // Arrowheads along the route show which way to go.
  g.fillStyle = '#1d1700'
  let next = 40 / scale
  for (let i = 1; i < route.points.length - 1; i++) {
    if (route.at[i] < next) continue
    next += 40 / scale
    const a = route.points[i - 1], b = route.points[i + 1]
    const [px, py] = P(route.points[i][0], route.points[i][2])
    g.save()
    g.translate(px, py)
    g.rotate(Math.atan2(b[0] - a[0], -(b[2] - a[2])))
    g.beginPath()
    g.moveTo(0, -4)
    g.lineTo(3.500, 3)
    g.lineTo(-3.500, 3)
    g.fill()
    g.restore()
  }
  const COLORS = { restaurant: '#ff8a3d', stall: '#4fe08a', petrol: '#4fc3f7', house: '#a88f72', hotel: '#b36be0', home: '#e8d27a' }
  if (scale > 0.15) for (const s of MAP.stops) {
    if (!near(s.x, s.z)) continue
    const [px, py] = P(s.x, s.z)
    g.fillStyle = COLORS[s.kind]
    g.fillRect(px - 4, py - 4, 8, 8)
  }

  const taken: [number, number][] = []
  const upright = (wx: number, wz: number, run: (px: number, py: number) => void) => {
    const [px, py] = P(wx, wz)
    g.save()
    g.translate(px, py)
    if (!big) g.rotate(heading)
    run(px, py)
    g.restore()
  }
  const dot = (wx: number, wz: number, color: string, r: number, label?: string) => upright(wx, wz, (px, py) => {
    g.fillStyle = color
    g.beginPath()
    g.arc(0, 0, r, 0, Math.PI * 2)
    g.fill()
    if (!label || taken.some(([ax, ay]) => Math.abs(ax - px) < 80 && Math.abs(ay - py) < 15)) return
    taken.push([px, py])
    g.font = `600 ${big ? 13 : 11}px system-ui`
    g.textAlign = 'center'
    g.lineWidth = 3
    g.strokeStyle = '#000c'
    g.strokeText(label, 0, -r - 4)
    g.fillStyle = '#fff'
    g.fillText(label, 0, -r - 4)
  })
  const goal = currentTarget()
  if (goal) dot(goal.x, goal.z, MARK[goal.kind], 8, goal.name)
  // Later stops of the journey.
  const j = useJourney.getState()
  j.stops.forEach((s, i) => i > j.next && dot(s.x, s.z, MARK[s.kind], 6, s.name))
  // The real quarters of the valley, by name.
  if ('quarters' in MAP) for (const q of (MAP as Nepal).quarters) if (scale > 0.1 && near(q.x, q.z)) dot(q.x, q.z, '#ff8a3d', 3.5, q.name)
  for (const p of MAP.places) if (p.name !== goal?.name && near(p.x, p.z) && (scale > 0.1 || route.checkpoints.some((c) => c.name === p.name))) dot(p.x, p.z, '#ffffff', 3.500, p.name)
  const players = useNet.getState().lobby?.players ?? []
  players.forEach((p, i) => {
    const r = remotePoses.get(p.id)
    if (r) dot(r.pose[0], r.pose[2], RIDER_COLORS[i % 10], 6, p.name)
  })
  upright(x, z, () => {
    if (big) g.rotate(heading)
    g.fillStyle = '#4fc3ff'
    g.strokeStyle = '#fff'
    g.lineWidth = 2
    g.beginPath()
    g.moveTo(0, -11)
    g.lineTo(8, 9)
    g.lineTo(0, 5)
    g.lineTo(-8, 9)
    g.closePath()
    g.fill()
    g.stroke()
  })
  g.restore()
}

export function MiniMap() {
  useSettings((s) => s.to)
  const stage = useJourney((s) => s.stage)
  const big = useUi((s) => s.bigMap)
  const small = useRef<HTMLCanvasElement>(null)
  const full = useRef<HTMLCanvasElement>(null)
  const hud = useHud()
  // Recalculated from wherever you are, so a wrong turn simply gives a new way.
  const target = currentTarget()
  const route = routeTo(hud.x, hud.z, target ?? { x: hud.x, z: hud.z })
  // No turns to give while the plan is being made.
  const job = useActivity((s) => s.now)
  const idle = MAP.kind === 'open' && !job && (!target || stage === 'plan' || stage === 'decide')

  useEffect(() => {
    draw(small.current!, route, false)
    if (full.current) draw(full.current, route, true)
  }, [hud, stage, big])

  // The next place to turn; "straight on" only matters when a junction is close.
  const turn = route.turns.find((t) => t.type !== 'straight' && t.at > 6) ?? route.turns[route.turns.length - 1]
  const junction = route.turns.find((t) => t.type === 'straight' && t.at > 6 && t.at < 60 && t.at < turn.at)
  const shown = junction ?? turn
  const behind = route.points.length > 3 && route.length > 30 && Math.cos(Math.atan2(route.points[3][0] - route.points[0][0], -(route.points[3][2] - route.points[0][2])) - hud.heading) < -0.5
  const type: Turn['type'] = behind ? 'back' : route.length < 25 ? 'arrive' : shown.type
  nav.turn = type === 'arrive' ? undefined : { type, metres: shown.at }
  const rail = document.getElementById('turn')
  const town = route.checkpoints.find((c) => c.at > 30 && c.at < route.length - 30)

  return (
    <>
      <div className="minimap">
        <canvas ref={small} width={230} height={230} onClick={() => useUi.setState({ bigMap: true })} />
        <div className="nav">
          <b>{idle ? 'No plan yet' : target?.name}</b>
          <span>{idle ? 'Press P for the group chat' : route.length < 25 ? 'You have arrived' : `${metres(route.length)} to go`}</span>
          {town && <span>Through {town.name} · {metres(town.at)}</span>}
          <span>Altitude {Math.round(MAP.altitude(hud.x, hud.z)).toLocaleString('en-US')} m</span>
        </div>
      </div>
      {!big && !idle && rail && createPortal(
        <div className={`direction ${type}`}>
          <svg viewBox="0 0 24 24"><path d={ARROW[type]} /></svg>
          <div>
            <b>{type === 'back' ? 'Turn around' : type !== 'arrive' ? SAY[type] : route.length < 25 ? 'You are here' : route.length < 250 ? 'Arriving' : 'Follow the road'}</b>
            <span>{type === 'back' ? 'The way is behind you' : type === 'arrive' ? (route.length < 250 ? `${metres(route.length)} straight ahead` : `${metres(route.length)} to go`) : `in ${metres(shown.at)}`}</span>
          </div>
        </div>, rail
      )}
      {big && (
        <div className="overlay" onClick={() => useUi.setState({ bigMap: false })}>
          <div className="bigmap">
            <canvas ref={full} width={900} height={900} />
            <p>M or click to close · <span style={{ color: '#ff8a3d' }}>■</span> food <span style={{ color: '#4fe08a' }}>■</span> chiya <span style={{ color: '#4fc3f7' }}>■</span> petrol · Map data © OpenStreetMap contributors</p>
          </div>
        </div>
      )}
    </>
  )
}

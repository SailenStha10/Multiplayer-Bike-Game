import { useEffect, useMemo, useRef } from 'react'
import { RIDER_COLORS } from '../game/Remotes'
import { useNet } from '../net/client'
import { remotePoses } from '../state/live'
import { useHud, useSettings, useUi } from '../state/store'
import { altitudeAt, findRoute, MAP, placeById, progressOn, type Route } from '../world/map'

function draw(canvas: HTMLCanvasElement, route: Route, big: boolean) {
  const g = canvas.getContext('2d')!
  const { x, z, heading } = useHud.getState()
  const size = canvas.width
  const [x0, z0, x1, z1] = MAP.area
  const scale = big ? (size / Math.max(x1 - x0, z1 - z0)) * (MAP.kind === 'kagbeni' ? 1.35 : 0.92) : size / 360
  const cx = big ? (x0 + x1) / 2 : x
  const cz = big ? (z0 + z1) / 2 : z
  const P = (wx: number, wz: number): [number, number] => [(wx - cx) * scale + size / 2, (wz - cz) * scale + size / 2]
  const path = (points: ArrayLike<number>[], zi: number, color: string, width: number) => {
    g.strokeStyle = color
    g.lineWidth = width
    g.lineJoin = g.lineCap = 'round'
    g.beginPath()
    points.forEach((p, i) => (i ? g.lineTo(...P(p[0], p[zi])) : g.moveTo(...P(p[0], p[zi]))))
    g.stroke()
  }

  g.fillStyle = '#2b3227'
  g.fillRect(0, 0, size, size)
  for (const river of MAP.rivers) path(river.points, 2, '#4f8fa8', Math.max(3, river.halfWidth * 2 * scale))
  g.fillStyle = '#a88f72'
  for (const b of MAP.buildings) {
    g.beginPath()
    b.forEach(([bx, bz], i) => (i ? g.lineTo(...P(bx, bz)) : g.moveTo(...P(bx, bz))))
    g.fill()
  }
  for (const road of MAP.roads) path(road.points, 2, '#d8d2c4', Math.max(2, road.halfWidth * 2 * scale))
  path(route.points, 2, '#f2c230', Math.max(3, 4 * scale))
  const COLORS = { restaurant: '#ff8a3d', stall: '#4fe08a', petrol: '#4fc3f7', house: '#a88f72' }
  for (const s of MAP.stops) {
    if (big && s.kind === 'house') continue
    const [px, py] = P(s.x, s.z)
    g.fillStyle = COLORS[s.kind]
    const r = s.kind === 'house' ? 2.5 : big ? 3.5 : 4.5
    g.fillRect(px - r, py - r, r * 2, r * 2)
  }

  const taken: [number, number][] = []
  const dot = (wx: number, wz: number, color: string, r: number, label?: string) => {
    let [px, py] = P(wx, wz)
    // Keep off-map things pinned to the edge so you know which way they are.
    if (!big) {
      const dx = px - size / 2, dy = py - size / 2, d = Math.hypot(dx, dy), max = size / 2 - 10
      if (d > max) { px = size / 2 + (dx / d) * max; py = size / 2 + (dy / d) * max }
    }
    g.fillStyle = color
    g.beginPath()
    g.arc(px, py, r, 0, Math.PI * 2)
    g.fill()
    if (label) {
      g.font = `600 ${big ? 14 : 11}px system-ui`
      g.textAlign = 'center'
      g.lineWidth = 3
      g.strokeStyle = '#000c'
      // Drop the label below the dot when another one is already above it.
      const below = taken.some(([x2, y2]) => Math.abs(x2 - px) < 110 && Math.abs(y2 - py) < 16)
      const ty = below ? py + r + 14 : py - r - 4
      taken.push([px, py])
      g.strokeText(label, px, ty)
      g.fillStyle = '#fff'
      g.fillText(label, px, ty)
    }
  }
  if (big) MAP.places.filter((p) => p.id !== 'view' || MAP.kind === 'kagbeni').forEach((p) => dot(p.x, p.z, '#ffffff', 4, p.name))
  const goal = placeById(useSettings.getState().to)
  dot(goal.x, goal.z, '#ff4d4d', 7, big ? undefined : '⚑')
  const players = useNet.getState().lobby?.players ?? []
  players.forEach((p, i) => {
    const r = remotePoses.get(p.id)
    if (r) dot(r.pose[0], r.pose[2], RIDER_COLORS[i % 10], 6, p.name)
  })

  const [px, py] = P(x, z)
  g.save()
  g.translate(px, py)
  g.rotate(heading)
  g.fillStyle = '#fff'
  g.strokeStyle = '#000'
  g.lineWidth = 2
  g.beginPath()
  g.moveTo(0, -10)
  g.lineTo(7, 8)
  g.lineTo(0, 4)
  g.lineTo(-7, 8)
  g.closePath()
  g.stroke()
  g.fill()
  g.restore()
}

export function MiniMap() {
  const from = useSettings((s) => s.from)
  const to = useSettings((s) => s.to)
  const big = useUi((s) => s.bigMap)
  const route = useMemo(() => findRoute(from, to), [from, to, MAP])
  const region = MAP
  const small = useRef<HTMLCanvasElement>(null)
  const full = useRef<HTMLCanvasElement>(null)
  const hud = useHud()

  useEffect(() => {
    draw(small.current!, route, false)
    if (full.current) draw(full.current, route, true)
  }, [hud, route, big, region])

  const done = progressOn(route, hud.x, hud.z)
  const next = route.checkpoints.find((c) => c.at > done + 12)
  const metres = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(2)} km` : `${Math.round(m)} m`)

  return (
    <>
      <div className="minimap">
        <canvas ref={small} width={210} height={210} onClick={() => useUi.setState({ bigMap: true })} />
        <div className="nav">
          <b>{placeById(to).name}</b>
          <span>{route.length - done < 20 ? 'You have arrived' : `${metres(route.length - done)} to go`}</span>
          {next && next.at < route.length - 15 && <span>Next: {next.name} · {metres(next.at - done)}</span>}
          <span>Altitude {Math.round(altitudeAt(hud.x, hud.z)).toLocaleString('en-US')} m</span>
        </div>
      </div>
      {big && (
        <div className="overlay" onClick={() => useUi.setState({ bigMap: false })}>
          <div className="bigmap">
            <canvas ref={full} width={760} height={760} />
            <p>M or click to close · <span style={{ color: '#ff8a3d' }}>■</span> food <span style={{ color: '#4fe08a' }}>■</span> chiya <span style={{ color: '#4fc3f7' }}>■</span> petrol · Map data © OpenStreetMap contributors</p>
          </div>
        </div>
      )}
    </>
  )
}

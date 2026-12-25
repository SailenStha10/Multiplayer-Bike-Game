import { withPass } from '../shared/pass'
import { DESTINATIONS, isDestination } from '../shared/destinations'
// The map of Nepal where a journey is chosen: click a town to set the start or the destination.
import { useMemo, useRef, useState } from 'react'
import { BORDER, LAKES, RIVERS } from '../shared/geography'
import { NATIONAL } from '../world/map'

const X = (lon: number) => (lon - 80) * 98
const Y = (lat: number) => (30.55 - lat) * 111
const WIDTH = X(88.35), HEIGHT = Y(26.25)
const line = (points: [number, number][]) => points.map(([lat, lon], i) => `${i ? 'L' : 'M'}${X(lon).toFixed(1)} ${Y(lat).toFixed(1)}`).join('')

interface Props { from: string; to: string; disabled: boolean; onPick: (end: 'from' | 'to', id: string) => void; labels?: [string, string]; /** The start is settled: only the destination is chosen */ onward?: boolean }

export function NepalMap({ from, to, disabled, onPick, labels = ['Start', 'Destination'], onward }: Props) {
  const [picking, setPicking] = useState<'from' | 'to'>('to')
  const [hover, setHover] = useState('')
  const [view, setView] = useState({ x: 0, y: 0, w: WIDTH })
  const svg = useRef<SVGSVGElement>(null)
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const roads = useMemo(() => withPass(NATIONAL).edges.map((e) => line(e.points.map(([lat, lon]) => [lat, lon]))).join(''), [])
  const k = view.w / WIDTH
  const h = view.w * (HEIGHT / WIDTH)

  const clamp = (x: number, y: number, w: number) => ({ w, x: Math.max(0, Math.min(WIDTH - w, x)), y: Math.max(0, Math.min(HEIGHT - w * (HEIGHT / WIDTH), y)) })
  const zoom = (factor: number, fx = 0.5, fy = 0.5) => {
    const w = Math.max(WIDTH / 12, Math.min(WIDTH, view.w * factor))
    setView(clamp(view.x + (view.w - w) * fx, view.y + (view.w - w) * (HEIGHT / WIDTH) * fy, w))
  }
  const town = (id: string) => NATIONAL.towns.find((t) => t.id === id)
  const a = town(from), b = town(to)
  const choose = (id: string) => {
    if (disabled || drag.current?.moved) return
    onPick(picking, id)
    if (!onward) setPicking(picking === 'from' ? 'to' : 'from')
  }

  return (
    <div className="nepalmap">
      <div className="maphead">
        <button className={picking === 'from' ? 'picked' : ''} disabled={disabled || onward} onClick={() => setPicking('from')}><i className="start" />{labels[0]}: <b>{DESTINATIONS.find((d) => d.id === from)?.name}</b></button>
        <button className={picking === 'to' ? 'picked' : ''} disabled={disabled} onClick={() => setPicking('to')}><i className="end" />{labels[1]}: <b>{DESTINATIONS.find((d) => d.id === to)?.name ?? 'pick a town'}</b></button>
        <span>{hover || `Click a place for “${labels[picking === 'from' ? 0 : 1]}” · scroll to zoom`}</span>
        <button onClick={() => zoom(0.6)}>＋</button>
        <button onClick={() => zoom(1.6)}>－</button>
      </div>
      <svg
        ref={svg} viewBox={`${view.x} ${view.y} ${view.w} ${h}`}
        onWheel={(e) => { const r = svg.current!.getBoundingClientRect(); zoom(e.deltaY > 0 ? 1.18 : 0.85, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height) }}
        onPointerDown={(e) => (drag.current = { x: e.clientX, y: e.clientY, moved: false })}
        onPointerUp={() => setTimeout(() => (drag.current = null))}
        onPointerLeave={() => (drag.current = null)}
        onPointerMove={(e) => {
          const d = drag.current
          if (!d || !e.buttons) return
          if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 5) return
          const scale = view.w / svg.current!.getBoundingClientRect().width
          setView(clamp(view.x - (e.clientX - d.x) * scale, view.y - (e.clientY - d.y) * scale, view.w))
          drag.current = { x: e.clientX, y: e.clientY, moved: true }
        }}
      >
        <path d={`${line(BORDER)}Z`} className="land" style={{ strokeWidth: 2 * k }} />
        {RIVERS.map((r) => <path key={r.name} d={line(r.line)} className="river" style={{ strokeWidth: (r.half / 5) * k }}><title>{r.name}</title></path>)}
        {LAKES.map((l) => <circle key={l.name} cx={X(l.lon)} cy={Y(l.lat)} r={l.radius / 40} className="lake"><title>{l.name}</title></circle>)}
        <path d={roads} className="roads" style={{ strokeWidth: 1.4 * k }} />
        {a && b && <line x1={X(a.lon)} y1={Y(a.lat)} x2={X(b.lon)} y2={Y(b.lat)} className="trip" style={{ strokeWidth: 2 * k, strokeDasharray: `${7 * k} ${5 * k}` }} />}
        {NATIONAL.towns.filter((t) => isDestination(t.id)).map((t) => {
          const end = t.id === from ? 'start' : t.id === to ? 'end' : ''
          const name = DESTINATIONS.find((d) => d.id === t.id)!.name
          return (
            <g key={t.id} className={`town ${end}`} data-town={t.id} onClick={() => choose(t.id)} onPointerEnter={() => setHover(`${name} · ${DESTINATIONS.find((d) => d.id === t.id)!.about}`)} onPointerLeave={() => setHover('')}>
              <circle cx={X(t.lon)} cy={Y(t.lat)} r={(end ? 7 : 4) * k} style={{ strokeWidth: 1.5 * k }} />
              <circle cx={X(t.lon)} cy={Y(t.lat)} r={9 * k} className="hit" />
              {<text x={X(t.lon)} y={Y(t.lat) - 8 * k} style={{ fontSize: (end ? 15 : 11.5) * k, strokeWidth: 3 * k }}>{name}</text>}
            </g>
          )
        })}
      </svg>
    </div>
  )
}

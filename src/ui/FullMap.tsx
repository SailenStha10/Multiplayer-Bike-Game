// The full map: drag and zoom anywhere, search any place, and be shown the way there.
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { useHud, useUi } from '../state/store'
import { MAP, type Route } from '../world/map'
import { drawMap, KINDS, toScreen, toWorld, type Kind, type Spot, type View } from './mapDraw'

const MIN = 0.004, MAX = 3
const far = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 10) * 10} m`)

export function FullMap({ route, spots }: { route: Route; spots: Spot[] }) {
  const hud = useHud()
  const pin = useUi((s) => s.pin)
  const sheet = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  // It opens round you, at street scale.
  const view = useRef<View>({ x: useHud.getState().x, z: useHud.getState().z, scale: 0.6, turn: 0, at: [0, 0] })
  const [moved, setMoved] = useState(0)
  const [size, setSize] = useState([0, 0])
  const [picked, setPicked] = useState<Spot | null>(null)
  const [find, setFind] = useState('')
  const [show, setShow] = useState(() => new Set<Kind>(['town', 'sight']))
  const drag = useRef<{ x: number; y: number; far: number; pinch?: number } | null>(null)
  const pointers = useRef(new Map<number, [number, number]>())
  const ratio = Math.min(2, window.devicePixelRatio)
  const redraw = () => setMoved((n) => n + 1)

  useEffect(() => {
    const el = sheet.current!
    const watch = new ResizeObserver(() => setSize([el.clientWidth, el.clientHeight]))
    watch.observe(el)
    // Not a React handler: the page must not scroll or zoom with it.
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const r = el.getBoundingClientRect()
      zoom(Math.exp(-e.deltaY * 0.0016), e.clientX - r.left, e.clientY - r.top)
    }
    el.addEventListener('wheel', wheel, { passive: false })
    return () => {
      watch.disconnect()
      el.removeEventListener('wheel', wheel)
    }
  }, [])

  /** Zoom about a point of the sheet, which stays under the finger. */
  function zoom(by: number, px?: number, py?: number) {
    const v = view.current, c = canvas.current!
    const sx = px === undefined ? c.width / 2 : px * ratio, sy = py === undefined ? c.height / 2 : py * ratio
    const [wx, wz] = toWorld(v, sx, sy)
    v.scale = Math.max(MIN * ratio, Math.min(MAX * ratio, v.scale * by))
    const [ax, az] = toWorld(v, sx, sy)
    v.x += wx - ax
    v.z += wz - az
    redraw()
  }

  const first = useRef(true)
  useEffect(() => {
    const c = canvas.current!
    if (!size[0]) return
    c.width = size[0] * ratio
    c.height = size[1] * ratio
    const v = view.current
    if (first.current) { first.current = false; v.scale = 0.45 * ratio }
    v.at = [c.width / 2, c.height / 2]
    drawMap(c, v, route, { spots, show, picked, ratio, big: true })
  }, [size, moved, spots, show, picked, pin, hud])

  const goTo = (s: { x: number; z: number }, scale = 0.6) => {
    Object.assign(view.current, { x: s.x, z: s.z, scale: scale * ratio })
    redraw()
  }
  const choose = (s: Spot) => {
    setPicked(s)
    setShow((now) => new Set(now).add(s.kind))
    goTo(s, s.kind === 'town' ? 0.2 : 0.8)
  }
  const overview = () => {
    const xs = MAP.places.map((p) => p.x), zs = MAP.places.map((p) => p.z)
    const c = canvas.current!
    goTo({ x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 }, Math.min(c.width / (Math.max(...xs) - Math.min(...xs) + 1500), c.height / (Math.max(...zs) - Math.min(...zs) + 1500)) / ratio)
  }

  const results = useMemo(() => {
    const q = find.trim().toLowerCase()
    const list = q ? spots.filter((s) => s.name.toLowerCase().includes(q)) : spots.filter((s) => show.has(s.kind))
    // What begins with the words comes first, then the better known, then the nearest.
    return list
      .map((s) => ({ s, d: Math.hypot(s.x - hud.x, s.z - hud.z) }))
      .sort((a, b) => (q ? Number(!a.s.name.toLowerCase().startsWith(q)) - Number(!b.s.name.toLowerCase().startsWith(q)) || a.s.rank - b.s.rank : 0) || a.d - b.d)
      .slice(0, 60)
  }, [find, spots, show, Math.round(hud.x / 50), Math.round(hud.z / 50)])

  const local = (e: PointerEvent): [number, number] => {
    const r = sheet.current!.getBoundingClientRect()
    return [e.clientX - r.left, e.clientY - r.top]
  }
  const down = (e: PointerEvent) => {
    canvas.current!.setPointerCapture(e.pointerId)
    pointers.current.set(e.pointerId, local(e))
    const [x, y] = local(e)
    drag.current = { x, y, far: pointers.current.size > 1 ? 99 : 0 }
  }
  const move = (e: PointerEvent) => {
    const d = drag.current
    if (!d || !pointers.current.has(e.pointerId)) return
    const [x, y] = local(e)
    pointers.current.set(e.pointerId, [x, y])
    if (pointers.current.size > 1) {
      const [a, b] = [...pointers.current.values()]
      const gap = Math.hypot(a[0] - b[0], a[1] - b[1])
      if (d.pinch) zoom(gap / d.pinch, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
      d.pinch = gap
      return
    }
    view.current.x -= ((x - d.x) * ratio) / view.current.scale
    view.current.z -= ((y - d.y) * ratio) / view.current.scale
    d.far += Math.hypot(x - d.x, y - d.y)
    d.x = x
    d.y = y
    redraw()
  }
  const up = (e: PointerEvent) => {
    pointers.current.delete(e.pointerId)
    const d = drag.current
    if (pointers.current.size) return void (d && (d.pinch = undefined))
    drag.current = null
    // A tap: the nearest named thing under it, or just that spot.
    if (!d || d.far > 6) return
    const [x, y] = local(e)
    let best: Spot | null = null, gap = 18 * ratio
    for (const s of spots) {
      if (!show.has(s.kind)) continue
      const [sx, sy] = toScreen(view.current, s.x, s.z)
      const away = Math.hypot(sx - x * ratio, sy - y * ratio)
      if (away < gap) { gap = away; best = s }
    }
    const [wx, wz] = toWorld(view.current, x * ratio, y * ratio)
    setPicked(best ?? { name: 'Marked spot', kind: 'other', x: wx, z: wz, rank: 0 })
  }

  const close = () => useUi.setState({ bigMap: false })
  return (
    <div className="atlas">
      <aside>
        <div className="row between"><h2>Map</h2><button onClick={close}>Close (M)</button></div>
        <input type="search" placeholder="Search a town or landmark: Pokhara, Boudhanath…" value={find} onChange={(e) => setFind(e.target.value)} />
        <div className="kinds">
          {(['town', 'sight'] as Kind[]).map((k) => (
            <button key={k} className={show.has(k) ? 'picked' : ''} onClick={() => setShow((now) => { const next = new Set(now); if (!next.delete(k)) next.add(k); return next })}>
              <span style={{ color: KINDS[k].color }}>{KINDS[k].icon}</span>{KINDS[k].label}
            </button>
          ))}
        </div>
        <ul>
          {results.map(({ s, d }, i) => (
            <li key={`${s.name}-${i}`}>
              <button onClick={() => choose(s)}><span><span style={{ color: KINDS[s.kind].color }}>{KINDS[s.kind].icon}</span> {s.name}</span><small>{far(d)}</small></button>
            </li>
          ))}
          {!results.length && <li><small>Nothing by that name.</small></li>}
        </ul>
        <span className="credit">Drag to move, scroll to zoom, click a place. Map data © OpenStreetMap contributors</span>
      </aside>
      <div className="sheet" ref={sheet}>
        <canvas ref={canvas} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
        <div className="tools">
          <button onClick={() => zoom(1.6)} title="Zoom in">+</button>
          <button onClick={() => zoom(1 / 1.6)} title="Zoom out">−</button>
          <button onClick={() => goTo({ x: hud.x, z: hud.z })} title="Where am I">◎</button>
          <button onClick={overview} title="All of Nepal">⛶</button>
        </div>
        {(picked || pin) && (
          <div className="card pick">
            <div><b>{(picked ?? pin)!.name}</b><br /><small>{far(Math.hypot((picked ?? pin)!.x - hud.x, (picked ?? pin)!.z - hud.z))} away in a straight line</small></div>
            {picked && <button className="primary" onClick={() => { useUi.setState({ pin: { x: picked.x, z: picked.z, name: picked.name } }); close() }}>Show me the way</button>}
            {pin && <button onClick={() => { useUi.setState({ pin: null }); setPicked(null) }}>Clear my marker</button>}
          </div>
        )}
      </div>
    </div>
  )
}

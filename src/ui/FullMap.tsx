// The full map: drag and zoom, search any place, then ride there or start from there.
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { useHud, useUi } from '../state/store'
import { rideFrom } from '../state/live'
import { MAP, roadside, type Route } from '../world/map'
import type { Nepal } from '../shared/nepal'
import { VALLEY_ONLY } from '../shared/destinations'
import { Icon } from './Icon'
import { closed, drawMap, toScreen, toWorld, type Spot, type View } from './mapDraw'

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
  const [listing, setListing] = useState(false)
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
    drawMap(c, v, route, { spots, picked, ratio, big: true })
  }, [size, moved, spots, picked, pin, hud])

  const goTo = (s: { x: number; z: number }, scale = 0.6) => {
    Object.assign(view.current, { x: s.x, z: s.z, scale: scale * ratio })
    redraw()
  }
  const choose = (s: Spot) => {
    setPicked(s)
    setFind('')
    goTo(s, s.kind === 'town' ? 0.2 : 0.8)
  }
  const overview = () => {
    const v = (MAP as Nepal).valley
    if (VALLEY_ONLY && v) return goTo({ x: v.x, z: v.z }, Math.min(canvas.current!.width / (v.halfX * 2.1), canvas.current!.height / (v.halfZ * 2.1)) / ratio)
    const xs = MAP.places.map((p) => p.x), zs = MAP.places.map((p) => p.z)
    const c = canvas.current!
    goTo({ x: (Math.min(...xs) + Math.max(...xs)) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2 }, Math.min(c.width / (Math.max(...xs) - Math.min(...xs) + 1500), c.height / (Math.max(...zs) - Math.min(...zs) + 1500)) / ratio)
  }

  const results = useMemo(() => {
    const q = find.trim().toLowerCase()
    const list = q ? spots.filter((s) => s.name.toLowerCase().includes(q)) : spots.filter((s) => !s.locked)
    // What begins with the words comes first, then the better known, then the nearest.
    return list
      .map((s) => ({ s, d: Math.hypot(s.x - hud.x, s.z - hud.z) }))
      .sort((a, b) => Number(!!a.s.locked) - Number(!!b.s.locked) || (q ? Number(!a.s.name.toLowerCase().startsWith(q)) - Number(!b.s.name.toLowerCase().startsWith(q)) || a.s.rank - b.s.rank : 0) || a.d - b.d)
      .slice(0, 40)
  }, [find, spots, Math.round(hud.x / 50), Math.round(hud.z / 50)])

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
      const [sx, sy] = toScreen(view.current, s.x, s.z)
      const away = Math.hypot(sx - x * ratio, sy - y * ratio)
      if (away < gap) { gap = away; best = s }
    }
    const [wx, wz] = toWorld(view.current, x * ratio, y * ratio)
    setPicked(best ?? { name: 'Marked spot', kind: 'other', x: wx, z: wz, rank: 0, about: 'The nearest road to where you tapped', locked: closed(wx, wz) })
    setListing(false)
  }

  const close = () => useUi.setState({ bigMap: false })
  const chosen = picked ?? (pin && { ...pin, about: 'You are riding there now', locked: false })
  const riding = !!pin && !!chosen && pin.x === chosen.x && pin.z === chosen.z
  const passenger = useUi((s) => s.mode === 'pillion')
  const ride = () => {
    useUi.setState({ pin: { x: chosen!.x, z: chosen!.z, name: chosen!.name } })
    close()
  }
  /** Straight there, seated on the bike at the roadside. */
  const spawn = () => {
    // Facing what they came to see, as far as the road allows.
    const look = picked?.toward, x = chosen!.x, z = chosen!.z
    const at = roadside(x, z, look && Math.hypot(look[0] - x, look[1] - z) > 3 ? Math.atan2(look[0] - x, z - look[1]) : hud.heading)
    useUi.setState({ arriving: chosen!.name === 'Marked spot' ? 'On your way' : chosen!.name, pin: null })
    rideFrom.at = at
    close()
  }
  return (
    <div className="atlas">
      <div className="sheet" ref={sheet}>
        <canvas ref={canvas} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} />
      </div>

      <div className="finder" onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setListing(false)}>
        <label><Icon name="search" /><input type="search" placeholder="Where to?" aria-label="Search for a place" value={find} onFocus={() => setListing(true)} onChange={(e) => { setFind(e.target.value); setListing(true) }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') { e.currentTarget.blur(); if (!find) close(); setFind('') }
            if (e.key === 'Enter' && results[0] && !results[0].s.locked) { choose(results[0].s); setListing(false); e.currentTarget.blur() }
          }} /></label>
        {listing && (
          <ul>
            {results.map(({ s, d }, i) => (
              <li key={`${s.name}-${i}`}>
                <button disabled={s.locked} onClick={() => { choose(s); setListing(false) }}>
                  <Icon name={s.locked ? 'lock' : 'pin'} size={17} /><span><b>{s.name}</b>{s.about && <small>{s.locked ? 'Locked for now' : s.about}</small>}</span><em>{far(d)}</em>
                </button>
              </li>
            ))}
            {!results.length && <li className="none">Nothing by that name.</li>}
          </ul>
        )}
      </div>

      <button className="close" aria-label="Close the map" title="Close (M)" onClick={close}><Icon name="close" /></button>
      <div className="tools">
        <button onClick={() => zoom(1.6)} aria-label="Zoom in" title="Zoom in"><Icon name="plus" /></button>
        <button onClick={() => zoom(1 / 1.6)} aria-label="Zoom out" title="Zoom out"><Icon name="minus" /></button>
        <button onClick={() => goTo({ x: hud.x, z: hud.z })} aria-label="Where am I" title="Where am I"><Icon name="aim" /></button>
        <button onClick={overview} aria-label="The whole valley" title="The whole valley"><Icon name="fit" /></button>
      </div>

      {chosen ? (
        <div className="pick" key={chosen.name + chosen.x}>
          <h2>{chosen.name}</h2>
          <p>{chosen.locked ? 'Outside the Kathmandu valley. Locked for now.' : `${far(Math.hypot(chosen.x - hud.x, chosen.z - hud.z))} away · ${chosen.about ?? ''}`}</p>
          {!chosen.locked && (
            <div className="actions">
              {riding ? <button className="go" onClick={close}>Keep riding</button> : <button className="go" onClick={ride}>Ride there</button>}
              <button disabled={passenger} title={passenger ? 'Not while you sit behind someone' : undefined} onClick={spawn}>Spawn there</button>
              {riding && <button className="plain" onClick={() => { useUi.setState({ pin: null }); setPicked(null) }}>Stop guiding me</button>}
            </div>
          )}
        </div>
      ) : <p className="tip">Tap anywhere on the map to ride or spawn there</p>}
      <small className="credit">Map data © OpenStreetMap contributors</small>
    </div>
  )
}

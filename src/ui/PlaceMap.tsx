// Choosing where to meet and where to ride: two lists over a small map of the valley, whose dots can
// be pressed too.
import { useEffect, useRef, useState } from 'react'
import { CHOICES } from '../shared/destinations'
import type { Nepal } from '../shared/nepal'
import { findRoute, MAP, placeById } from '../world/map'
import { drawMap, toScreen, type View } from './mapDraw'

const W = 460, H = 380

export function PlaceMap({ from, to, onPick, labels = ['Meet at', 'Ride to'], onward }: { from: string; to: string; onPick: (end: 'from' | 'to', id: string) => void; labels?: [string, string]; /** The start is settled */ onward?: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [end, setEnd] = useState<'from' | 'to'>('to')
  const v = (MAP as Nepal).valley!
  const view: View = { x: v.x, z: v.z, scale: Math.min(W / (v.halfX * 2), H / (v.halfZ * 2)), turn: 0, at: [W / 2, H / 2] }
  useEffect(() => {
    const c = canvas.current!, k = c.width / W
    drawMap(c, { ...view, scale: view.scale * k, at: [c.width / 2, c.height / 2] }, to ? findRoute(from, to) : findRoute(from, from), { spots: [], ratio: k, big: false, plain: true })
  }, [from, to])
  const list = (which: 'from' | 'to', label: string, value: string) => (
    <label>{label}
      <select value={value} disabled={onward && which === 'from'} onFocus={() => setEnd(which)} onChange={(e) => onPick(which, e.target.value)}>
        {!value && <option value="">Choose a place</option>}
        {CHOICES.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
      </select>
    </label>
  )
  return (
    <div className="placemap">
      <div className="ends">{list('from', labels[0], from)}{list('to', labels[1], to)}</div>
      <div className="sheet" style={{ aspectRatio: `${W} / ${H}` }}>
        <canvas ref={canvas} width={W * 2} height={H * 2} />
        {CHOICES.map((d) => {
          const p = placeById(d.id), [x, y] = toScreen(view, p.x, p.z), on = d.id === from || d.id === to
          return <button key={d.id} aria-label={d.name} title={d.name} className={on ? 'on' : ''} style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }} onClick={() => onPick(onward ? 'to' : end, d.id)}>{on && <span>{d.name}</span>}</button>
        })}
      </div>
    </div>
  )
}

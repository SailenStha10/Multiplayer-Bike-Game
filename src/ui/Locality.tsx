// The name of the neighbourhood you have just ridden or walked into, shown small for a moment.
// The maps leave these names out.
import { useEffect, useRef, useState } from 'react'
import type { Nepal } from '../shared/nepal'
import { useHud } from '../state/store'
import { MAP } from '../world/map'

/** Within this many metres of a locality's middle you are in it */
const NEAR = 350

export function Locality() {
  const places = useRef<[string, number, number][]>([])
  const here = useRef('')
  const [name, setName] = useState('')
  const x = useHud((s) => Math.round(s.x / 20) * 20), z = useHud((s) => Math.round(s.z / 20) * 20)

  useEffect(() => {
    if (MAP.kind === 'open' && (MAP as Nepal).valley) fetch('/world/valley/places.json').then((r) => r.json()).then((rows) => (places.current = rows)).catch(() => {})
  }, [])

  useEffect(() => {
    const v = MAP.kind === 'open' ? (MAP as Nepal).valley : undefined
    if (!v) return
    let best = '', gap = NEAR, held = Infinity
    for (const [n, px, pz] of places.current) {
      const d = Math.hypot(v.x + px - x, v.z + pz - z)
      if (d < gap) { gap = d; best = n }
      if (n === here.current) held = Math.min(held, d)
    }
    // Stay with the one you are in until another is clearly nearer, so the name does not flicker.
    if (held < NEAR + 100 && held < gap + 80) return
    here.current = best
    setName(best)
  }, [x, z])

  useEffect(() => {
    if (!name) return
    const t = setTimeout(() => setName(''), 3500)
    return () => clearTimeout(t)
  }, [name])

  return name ? <div className="locality" key={name}>{name}</div> : null
}

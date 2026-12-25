// The speed limit, warnings from the road and the handlebar switches.
import { useEffect, useState } from 'react'
import { useControls } from '../state/controls'
import { useRoad } from '../state/road'
import { useHud, useSettings } from '../state/store'

export function Dashboard() {
  const { engine, lamp, indicator } = useControls()
  const manual = useSettings((s) => s.manual)
  const open = useSettings((s) => s.from.startsWith('d:'))
  const { limit, warning, warnedAt } = useRoad()
  const over = useHud((s) => s.kmh > limit + 8)
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t) }, [])
  return (
    <>
      {Date.now() - warnedAt < 4000 && <div className="roadwarning">{warning}</div>}
      <div className="switches">
        {open && <span className={`limit ${over ? 'over' : ''}`} title="Speed limit">{limit}</span>}
        <span className={indicator < 0 ? 'blink' : ''}>◀</span>
        <span className={engine ? '' : 'off'}>{engine ? 'Engine on' : 'Engine off (I)'}</span>
        <span className={lamp ? 'lit' : ''}>{['Light auto', 'Low beam', 'High beam'][lamp]}</span>
        <span>{manual ? 'Manual Q/Z' : 'Auto'}</span>
        <span className={indicator > 0 ? 'blink' : ''}>▶</span>
      </div>
    </>
  )
}

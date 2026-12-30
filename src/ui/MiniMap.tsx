// The minimap with turn-by-turn directions, and the full map behind it.
import { useEffect, useMemo, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { Turn } from '../shared/network'
import { nav } from '../state/live'
import { useHud, useSettings, useUi } from '../state/store'
import { useJourney } from '../state/journey'
import { useActivity } from '../state/progress'
import { currentTarget } from '../state/target'
import { MAP, routeTo } from '../world/map'
import { FullMap } from './FullMap'
import { Icon } from './Icon'
import { drawMap, mapSpots } from './mapDraw'

const metres = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.max(0, Math.round(m / 5) * 5)} m`)
const SAY: Record<Turn['type'], string> = { left: 'Turn left', right: 'Turn right', straight: 'Go straight on', arrive: 'Arrive', back: 'Turn around' }
const ARROW: Record<Turn['type'], string> = {
  left: 'M17 21V11a2 2 0 0 0-2-2H8l3.5-3.500L10 4 4 10l6 6 1.500-1.500L8 11h7v10z',
  right: 'M7 21V11a2 2 0 0 1 2-2h7l-3.500-3.500L14 4l6 6-6 6-1.500-1.500L16 11H9v10z',
  straight: 'M11 21V7l-4 4-1.500-1.500L12 3l6.500 6.500L17 11l-4-4v14z',
  back: 'M16 21V9a2 2 0 0 0-4 0v7l3-3 1.500 1.500L11 20l-5.500-5.500L7 13l3 3V9a4 4 0 0 1 8 0v12z',
  arrive: 'M6 21V3h2l11 5-11 5v8z',
}

export function MiniMap() {
  useSettings((s) => s.to)
  const stage = useJourney((s) => s.stage)
  const big = useUi((s) => s.bigMap)
  const small = useRef<HTMLCanvasElement>(null)
  const spots = useMemo(mapSpots, [MAP])
  const hud = useHud()
  // Recalculated from wherever you are, so a wrong turn simply gives a new way.
  const target = currentTarget()
  const route = routeTo(hud.x, hud.z, target ?? { x: hud.x, z: hud.z })
  // No turns to give while the plan is being made.
  const job = useActivity((s) => s.now)
  const idle = MAP.kind === 'open' && !job && (!target || (target.kind !== 'place' && target.kind !== 'destination' && (stage === 'plan' || stage === 'decide')))

  useEffect(() => {
    const c = small.current!
    // It turns with you, so left on the map is left on the road.
    drawMap(c, { x: hud.x, z: hud.z, scale: c.width / 420, turn: -hud.heading, at: [c.width / 2, c.height * 0.62] }, route, { spots, ratio: c.width / 190, big: false })
  }, [hud, stage, spots])

  // Arrived at the place picked on the map: stop pointing at it.
  const pin = useUi((s) => s.pin)
  useEffect(() => {
    if (pin && Math.hypot(pin.x - hud.x, pin.z - hud.z) < 30) useUi.setState({ pin: null })
  }, [pin, hud])

  // The next place to turn; "straight on" only matters when a junction is close.
  const turn = route.turns.find((t) => t.type !== 'straight' && t.at > 6) ?? route.turns[route.turns.length - 1]
  const junction = route.turns.find((t) => t.type === 'straight' && t.at > 6 && t.at < 60 && t.at < turn.at)
  const shown = junction ?? turn
  const behind = route.points.length > 3 && route.length > 30 && Math.cos(Math.atan2(route.points[3][0] - route.points[0][0], -(route.points[3][2] - route.points[0][2])) - hud.heading) < -0.5
  const type: Turn['type'] = behind ? 'back' : route.length < 25 ? 'arrive' : shown.type
  nav.turn = type === 'arrive' ? undefined : { type, metres: shown.at }
  const rail = document.getElementById('turn')
  const map = () => useUi.setState({ bigMap: true })

  return (
    <>
      <div className="minimap">
        <button className="dial" onClick={(e) => { e.currentTarget.blur(); map() }} aria-label="Open the map" title="Map (M)">
          <canvas ref={small} width={428} height={428} />
          <i style={{ transform: `rotate(${-hud.heading}rad)` }}><b>N</b></i>
        </button>
        <button className="whereto" onClick={(e) => { e.currentTarget.blur(); map() }}>
          {idle ? <><Icon name="search" size={17} /><span>Where to?</span></> : <><b>{target?.name}</b><span>{route.length < 25 ? 'You are here' : metres(route.length)}</span></>}
        </button>
      </div>
      {!big && !idle && rail && createPortal(
        <div className="direction">
          <svg viewBox="0 0 24 24" aria-hidden><path d={ARROW[type]} /></svg>
          <div>
            <b>{type === 'arrive' ? (route.length < 25 ? 'You are here' : metres(route.length)) : type === 'back' ? 'Turn around' : metres(shown.at)}</b>
            <span>{type === 'back' ? 'The way is behind you' : type !== 'arrive' ? SAY[type] : route.length < 250 ? 'Arriving' : 'Follow the road'}</span>
          </div>
        </div>, rail
      )}
      {big && <FullMap route={route} spots={spots} />}
    </>
  )
}

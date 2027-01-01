// Speed, gear, revs and boost, as plain figures and two thin lines.
import { isModelled } from '../game/modelled'
import { useHud, useSettings, useUi } from '../state/store'
import { BOOST_RECHARGE, BOOST_SECONDS } from '../physics/bikeSim'

export function Speedo() {
  const { kmh, gear, rpm, boostLeft, boostWait } = useHud()
  // The modelled bikes' real-sized meters are small to read at a glance, so there the figures stay.
  const pov = useSettings((s) => s.camera === 'pov' && !isModelled(s.bikeId))
  const riding = useUi((s) => s.mode === 'riding')
  if (!riding) return null
  const revs = Math.min(1, rpm / 10000)
  const boost = boostLeft > 0 ? boostLeft / BOOST_SECONDS : 1 - boostWait / BOOST_RECHARGE
  return (
    <div className="speedo">
      {/* From the saddle the bike's own instruments show speed and revs. */}
      {!pov && (
        <>
          <div className="reading"><em>{gear}</em><b>{Math.round(kmh)}</b><span>km/h</span></div>
          <div className={revs > 0.85 ? 'revs high' : 'revs'}><i style={{ transform: `scaleX(${revs})` }} /></div>
        </>
      )}
      <div className={boostLeft > 0 ? 'boost on' : boostWait > 0 ? 'boost' : 'boost ready'}>
        <span>{boostLeft > 0 ? 'Boosting' : boostWait > 0 ? `Boost in ${Math.ceil(boostWait)} s` : 'Shift to boost'}</span>
        <div><i style={{ transform: `scaleX(${Math.max(0, boost)})` }} /></div>
      </div>
    </div>
  )
}

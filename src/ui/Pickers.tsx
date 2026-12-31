// The choices made before a ride and changed from the menu: rider, bike, and how the ride begins.
import { useEffect } from 'react'
import { BIKES } from '../config/bikes'
import { appearanceKey, characterById, OUTFIT_COLORS, OUTFITS, RIDERS, type OutfitId } from '../config/characters'
import { BUDGETS } from '../config/economy'
import { send } from '../net/client'
import { MISSIONS } from '../shared/missions'
import type { MissionId } from '../shared/protocol'
import { setClock, START_TIMES } from '../state/clock'
import { useSettings, useUi } from '../state/store'
import { stage } from '../world/Showroom'
import { thumbnail } from './previewRender'

export function chooseBike(id: string) {
  useSettings.setState({ bikeId: id })
  send('profile', { bike: id })
}
function dress(change: { characterId?: string; outfit?: OutfitId; outfitColor?: string }) {
  useSettings.setState(change)
  send('profile', { character: appearanceKey(useSettings.getState()) })
}

/** One of a few, side by side. */
export function Choice<T extends string | number | boolean>({ label, options, value, onPick, disabled }: { label: string; options: readonly (readonly [T, string])[]; value: T; onPick: (v: T) => void; disabled?: boolean }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      <span>{label}</span>
      <div>{options.map(([id, name]) => <button key={String(id)} disabled={disabled} aria-pressed={id === value} onClick={() => onPick(id)}>{name}</button>)}</div>
    </div>
  )
}

/** The riders, by their faces. */
export function RiderFaces() {
  const { characterId, outfit, outfitColor } = useSettings()
  return (
    <div className="faces" role="group" aria-label="Rider">
      {RIDERS.map((r) => (
        <button key={r.id} aria-label={r.name} aria-pressed={r.id === characterId} title={r.name} onClick={() => dress(r.fits && r.id !== characterId ? { characterId: r.id, outfit: 'real' } : { characterId: r.id })}>
          <img src={thumbnail('face', appearanceKey({ characterId: r.id, outfit: r.fits && r.id !== characterId ? 'real' : outfit, outfitColor }))} alt="" />
        </button>
      ))}
    </div>
  )
}

export function Wardrobe() {
  // The home scene's camera moves in on the rider.
  useEffect(() => { stage.closeup = 'rider'; return () => { stage.closeup = '' } }, [])
  const { outfit } = useSettings()
  const c = characterById(useSettings(appearanceKey))
  return (
    <>
      <Choice label="Clothes" options={OUTFITS.filter((o) => c.fits?.includes(o.id) ?? true).map((o) => [o.id, o.name] as const)} value={outfit} onPick={(id) => dress({ outfit: id })} />
      {outfit !== 'real' && (
        <div className="choice" role="group" aria-label="Colour">
          <span>Colour</span>
          <div>{OUTFIT_COLORS.map((hex) => <button key={hex} aria-label={hex} aria-pressed={c.jacket === hex} className="swatch" style={{ background: hex }} onClick={() => dress({ outfitColor: hex })} />)}</div>
        </div>
      )}
    </>
  )
}

/** Every bike at once, for changing in the middle of a ride. */
export function BikeGrid() {
  const id = useSettings((s) => s.bikeId)
  return (
    <div className="bikes">
      {BIKES.map((b) => (
        <button key={b.id} aria-pressed={b.id === id} onClick={() => chooseBike(b.id)}><img src={thumbnail('bike', b.id)} alt="" /><span>{b.name}</span></button>
      ))}
    </div>
  )
}

/** Time of day, money and mission. In a room the host sets the first and last. */
export function RideOptions({ locked = false }: { locked?: boolean }) {
  const { mission, budget, startTime } = useSettings()
  const solo = useUi((s) => s.solo)
  return (
    <>
      <Choice label="Start at" disabled={locked} options={START_TIMES.map((s) => [s.minutes, s.name] as const)} value={startTime} onPick={(minutes) => {
        useSettings.setState({ startTime: minutes })
        if (solo) setClock(minutes)
        else send('clock', { minutes })
      }} />
      <Choice label="Money" options={BUDGETS.map((b) => [b, `Rs ${b.toLocaleString('en-US')}`] as const)} value={budget} onPick={(b) => useSettings.setState({ budget: b })} />
      <Choice label="Mission" disabled={locked} options={MISSIONS.map((m) => [m.id, m.name] as const)} value={mission} onPick={(id: MissionId) => { useSettings.setState({ mission: id }); send('mission', { id }) }} />
      <p className="hint">{MISSIONS.find((m) => m.id === mission)!.goal}</p>
    </>
  )
}

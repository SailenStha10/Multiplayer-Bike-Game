import { DESTINATIONS } from '../shared/destinations'
import { useMemo } from 'react'
import { BIKES, bikeById, type BikeConfig } from '../config/bikes'
import { appearanceKey, CHARACTERS, characterById, OUTFIT_COLORS, OUTFITS, type OutfitId } from '../config/characters'
import { BUDGETS } from '../config/economy'
import { send } from '../net/client'
import { MISSIONS } from '../shared/missions'
import type { MissionId } from '../shared/protocol'
import { clockText, setClock, START_TIMES } from '../state/clock'
import { useSettings, useUi } from '../state/store'
import { isOpen, KAGBENI, NATIONAL } from '../world/map'
import { Preview } from './Preview'
import { thumbnail } from './previewRender'

const STATS: { label: string; of: (b: BikeConfig) => number; unit: string; max: number }[] = [
  { label: 'Top speed', of: (b) => b.speed, unit: 'km/h', max: 299 },
  { label: 'Torque', of: (b) => b.torque, unit: 'Nm', max: 150 },
  { label: 'Weight', of: (b) => b.weight, unit: 'kg', max: 266 },
  { label: 'Off-road', of: (b) => Math.round(b.offroadGrip * 100), unit: '%', max: 100 },
  { label: 'Fuel tank', of: (b) => b.fuel, unit: 'L', max: 20 },
  { label: 'Mileage', of: (b) => b.mileage, unit: 'km/L', max: 45 },
  { label: 'Durability', of: (b) => Math.round(b.durability * 100), unit: '%', max: 100 },
]

export function chooseBike(id: string) {
  useSettings.setState({ bikeId: id })
  send('profile', { bike: id })
}
export function chooseCharacter(id: string) {
  useSettings.setState({ characterId: id })
  send('profile', { character: id })
}

export function RiderPicker() {
  const id = useSettings((s) => s.characterId)
  const look = useSettings(appearanceKey)
  const { outfit, outfitColor } = useSettings()
  const c = characterById(look)
  const wear = (change: { outfit?: OutfitId; outfitColor?: string }) => {
    useSettings.setState(change)
    send('profile', { character: appearanceKey(useSettings.getState()) })
  }
  return (
    <div className="chooser">
      <div className="showcase">
        <Preview kind="rider" id={look} />
        <h2>{c.name}</h2>
        <p>{outfit === 'real' ? 'In their own everyday clothes' : 'Same rider, dressed for the road'}</p>
      </div>
      <div className="wardrobe">
        <h3>Rider</h3>
        <div className="tiles riders">
          {CHARACTERS.map((x) => (
            <button key={x.id} className={x.id === id ? 'tile picked' : 'tile'} onClick={() => chooseCharacter(x.id)}>
              <img src={thumbnail('rider', appearanceKey({ characterId: x.id, outfit, outfitColor }))} alt="" />
              <span>{x.name}</span>
            </button>
          ))}
        </div>
        <h3>Clothes</h3>
        <div className="row">{OUTFITS.map((o) => <button key={o.id} className={outfit === o.id ? 'picked' : ''} onClick={() => wear({ outfit: o.id })}>{o.name}</button>)}</div>
        <h3>{outfit === 'real' ? 'Choose other clothes to pick a colour' : 'Colour'}</h3>
        {outfit !== 'real' && <div className="row">{OUTFIT_COLORS.map((hex) => <button key={hex} title={hex} className={c.jacket === hex ? 'swatch picked' : 'swatch'} style={{ background: hex }} onClick={() => wear({ outfitColor: hex })} />)}</div>}
      </div>
    </div>
  )
}

export function BikePicker({ compact = false }: { compact?: boolean }) {
  const id = useSettings((s) => s.bikeId)
  const bike = bikeById(id)
  return (
    <div className={compact ? 'chooser compact' : 'chooser'}>
      {!compact && (
        <div className="showcase">
          <Preview kind="bike" id={id} />
          <h2>{bike.name}</h2>
          <p>{bike.blurb}</p>
          {STATS.map((s) => (
            <div className="stat" key={s.label}>
              <span>{s.label}</span>
              <div><div style={{ width: `${(s.of(bike) / s.max) * 100}%` }} /></div>
              <em>{s.of(bike)} {s.unit}</em>
            </div>
          ))}
        </div>
      )}
      <div className="tiles">
        {BIKES.map((b) => (
          <button key={b.id} className={b.id === id ? 'tile picked' : 'tile'} onClick={() => chooseBike(b.id)}>
            <img src={thumbnail('bike', b.id)} alt="" />
            <span>{b.name}</span>
          </button>
        ))}
      </div>
    </div>
  )
}

/** Any district to any district, or a short ride around the real-map Kagbeni valley. */
export function RoutePicker({ locked }: { locked: boolean }) {
  const { from, to, mission, budget, startTime, home } = useSettings()
  const solo = useUi((s) => s.solo)
  const open = isOpen(from)

  const set = (nextFrom: string, nextTo: string) => {
    useSettings.setState({ from: nextFrom, to: nextTo })
    send('route', { from: nextFrom, to: nextTo })
  }
  const options = open
    ? DESTINATIONS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)
    : KAGBENI.places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)
  const chosen = MISSIONS.find((m) => m.id === mission)!
  // Picking the other end's value swaps the two.
  const pick = (end: 'from' | 'to', v: string) => (end === 'from' ? set(v, v === to ? from : to) : set(v === from ? to : from, v))

  return (
    <div className="journey">
      <div className="segmented">
        <button disabled={locked} className={open ? 'picked' : ''} onClick={() => set(home, home === 'd:kaski' ? 'd:kathmandu' : 'd:kaski')}>Open Nepal · 10 places</button>
        <button disabled={locked} className={open ? '' : 'picked'} onClick={() => set('south', 'village')}>Kagbeni valley · real terrain</button>
      </div>
      {open && (
        <div className="group">Where is your home?
          <div className="row">
            {DESTINATIONS.map((d) => <button key={d.id} className={home === d.id ? 'picked' : ''} title={d.about} onClick={() => { useSettings.setState({ home: d.id, from: d.id }); send('profile', { home: d.id }) }}>{d.name}</button>)}
          </div>
          <small>You start indoors at home. The meeting point and destination are chosen together in the group chat.</small>
        </div>
      )}
      {!open && <div className="fields">
        <label>Travel from
          <select name="from" disabled={locked} value={from} onChange={(e) => pick('from', e.target.value)}>{options}</select>
        </label>
        <button className="swap" title="Swap" disabled={locked} onClick={() => set(to, from)}>⇄</button>
        <label>Travel to
          <select name="to" disabled={locked} value={to} onChange={(e) => pick('to', e.target.value)}>{options}</select>
        </label>
      </div>}
      <div className="fields two">
        <div className="group">Start the ride at
          <div className="row">
            {START_TIMES.map((s) => <button key={s.name} disabled={locked} className={startTime === s.minutes ? 'picked' : ''} onClick={() => { useSettings.setState({ startTime: s.minutes }); if (solo) setClock(s.minutes); else send('clock', { minutes: s.minutes }) }}>{s.name} {clockText(s.minutes)}</button>)}
          </div>
          <small>A full day passes in 24 minutes of riding.</small>
        </div>
        <label>{solo ? 'Mission' : 'Group mission'}
          <select name="mission" disabled={locked} value={mission} onChange={(e) => { useSettings.setState({ mission: e.target.value as MissionId }); send('mission', { id: e.target.value }) }}>
            {MISSIONS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <small>{chosen.goal}</small>
        </label>
      </div>
      <div className="group">Your money for food and petrol (Rs)
        <div className="row">
          {BUDGETS.map((b) => <button key={b} className={budget === b ? 'picked' : ''} onClick={() => useSettings.setState({ budget: b })}>{b.toLocaleString('en-US')}</button>)}
          <input type="number" min={0} max={100000} step={500} value={budget} onChange={(e) => useSettings.setState({ budget: Math.max(0, Math.min(100000, Number(e.target.value) || 0)) })} />
        </div>
      </div>
    </div>
  )
}

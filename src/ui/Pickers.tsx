import { useMemo } from 'react'
import { BIKES, bikeById, type BikeConfig } from '../config/bikes'
import { CHARACTERS, characterById } from '../config/characters'
import { BUDGETS } from '../config/economy'
import { send } from '../net/client'
import { nationalPath } from '../shared/journey'
import { MISSIONS } from '../shared/missions'
import type { MissionId } from '../shared/protocol'
import { useSettings, useUi } from '../state/store'
import { isJourney, KAGBENI, NATIONAL } from '../world/map'
import { Preview } from './Preview'
import { thumbnail } from './previewRender'

const STATS: { label: string; of: (b: BikeConfig) => number; unit: string; max: number }[] = [
  { label: 'Top speed', of: (b) => b.speed, unit: 'km/h', max: 299 },
  { label: 'Torque', of: (b) => b.torque, unit: 'Nm', max: 150 },
  { label: 'Weight', of: (b) => b.weight, unit: 'kg', max: 266 },
  { label: 'Off-road', of: (b) => Math.round(b.offroadGrip * 100), unit: '%', max: 100 },
  { label: 'Fuel tank', of: (b) => b.fuel, unit: 'L', max: 20 },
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
  const c = characterById(id)
  return (
    <div className="chooser">
      <div className="showcase">
        <Preview kind="rider" id={id} />
        <h2>{c.name}</h2>
        <p>{c.blurb}</p>
      </div>
      <div className="tiles riders">
        {CHARACTERS.map((x) => (
          <button key={x.id} className={x.id === id ? 'tile picked' : 'tile'} onClick={() => chooseCharacter(x.id)}>
            <img src={thumbnail('rider', x.id)} alt="" />
            <span>{x.name}</span>
          </button>
        ))}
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
  const { from, to, mission, budget } = useSettings()
  const solo = useUi((s) => s.solo)
  const journey = isJourney(from, to)

  const set = (nextFrom: string, nextTo: string) => {
    useSettings.setState({ from: nextFrom, to: nextTo })
    send('route', { from: nextFrom, to: nextTo })
  }
  const towns = useMemo(() => [...NATIONAL.towns].sort((a, b) => a.district.localeCompare(b.district)), [])
  const summary = useMemo(() => (journey ? nationalPath(NATIONAL, from, to) : null), [from, to, journey])
  const options = journey
    ? towns.map((t) => <option key={t.id} value={t.id}>{t.district} — {t.name}</option>)
    : KAGBENI.places.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)
  const chosen = MISSIONS.find((m) => m.id === mission)!
  // Picking the other end's value swaps the two.
  const pickFrom = (v: string) => set(v, v === to ? from : to)
  const pickTo = (v: string) => set(v === from ? to : from, v)

  return (
    <div className="journey">
      <div className="segmented">
        <button disabled={locked} className={journey ? 'picked' : ''} onClick={() => set('d:kathmandu', 'd:kaski')}>Across Nepal · all 77 districts</button>
        <button disabled={locked} className={journey ? '' : 'picked'} onClick={() => set('south', 'village')}>Kagbeni valley · real terrain</button>
      </div>
      <div className="fields">
        <label>Travel from
          <select disabled={locked} value={from} onChange={(e) => pickFrom(e.target.value)}>{options}</select>
        </label>
        <button className="swap" title="Swap" disabled={locked} onClick={() => set(to, from)}>⇄</button>
        <label>Travel to
          <select disabled={locked} value={to} onChange={(e) => pickTo(e.target.value)}>{options}</select>
        </label>
      </div>
      {summary && (
        <p className="summary">
          <b>{Math.round(summary.km)} km</b> in real life · through {summary.passing.slice(1, -1).map((p) => p.town.name).join(', ') || 'no other headquarters'}
        </p>
      )}
      <div className="fields two">
        <label>{solo ? 'Mission' : 'Group mission'}
          <select disabled={locked} value={mission} onChange={(e) => { useSettings.setState({ mission: e.target.value as MissionId }); send('mission', { id: e.target.value }) }}>
            {MISSIONS.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
          </select>
          <small>{chosen.goal}</small>
        </label>
        <label>Your money for food and petrol (Rs)
          <div className="row">
            {BUDGETS.map((b) => <button key={b} className={budget === b ? 'picked' : ''} onClick={() => useSettings.setState({ budget: b })}>{b.toLocaleString('en-US')}</button>)}
            <input type="number" min={0} max={100000} step={500} value={budget} onChange={(e) => useSettings.setState({ budget: Math.max(0, Math.min(100000, Number(e.target.value) || 0)) })} />
          </div>
        </label>
      </div>
    </div>
  )
}

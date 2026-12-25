import { useState } from 'react'
import { bikeById } from '../config/bikes'
import { MENU, PETROL_PER_LITRE } from '../config/economy'
import { clockText, period, useClock } from '../state/clock'
import { useSettings, useTrip, useUi } from '../state/store'
import { MAP } from '../world/map'
import { Arrived, Hotel } from './Arrival'

/** Money, petrol and energy at a glance. */
export function Wallet() {
  const { money, fuel, energy, km } = useTrip()
  const minutes = useClock((s) => s.minutes)
  const meter = (label: string, value: number, text: string) => (
    <div className="meter">
      <span>{label}</span>
      <div><div className={value < 0.2 ? 'low' : ''} style={{ width: `${value * 100}%` }} /></div>
      <em>{text}</em>
    </div>
  )
  const bike = bikeById(useSettings((s) => s.bikeId))
  const tank = bike.fuel
  return (
    <div className="wallet">
      <div className="clock"><b>{clockText(minutes)}</b><span>{period(minutes)} {minutes > 330 && minutes < 1125 ? '☀' : '☾'}</span></div>
      <b>Rs {money.toLocaleString('en-US')}</b>
      {meter('⛽', fuel, `${(fuel * tank).toFixed(1)} L`)}
      <small>{bike.mileage} km/L · about {Math.round(fuel * tank * bike.mileage)} km left · ridden {km.toFixed(1)} km</small>
      {meter('🍛', energy / 100, energy < 25 ? 'Take a break' : `${Math.round(energy)}%`)}
    </div>
  )
}

function Food() {
  const stop = MAP.stops.find((s) => s.id === useUi.getState().panelStop)
  const money = useTrip((s) => s.money)
  const dishes = stop?.kind === 'stall' ? MENU.filter((d) => d.price <= 120) : MENU
  return (
    <>
      <h2>{stop?.name ?? 'Kitchen'}</h2>
      <p>What would you like? You have <b>Rs {money.toLocaleString('en-US')}</b>.</p>
      <ul className="menu-list">
        {dishes.map((d) => (
          <li key={d.id}>
            <span>{d.name}<small>+{d.energy} energy</small></span>
            <b>Rs {d.price}</b>
            <button disabled={money < d.price} onClick={() => {
              useTrip.setState((s) => ({ money: s.money - d.price, spent: s.spent + d.price, meal: d.id }))
              useUi.setState({ panel: null })
            }}>Order</button>
          </li>
        ))}
      </ul>
    </>
  )
}

function Fuel() {
  const { money, fuel } = useTrip()
  const tank = bikeById(useSettings((s) => s.bikeId)).fuel
  const room = Math.round((1 - fuel) * tank * 10) / 10
  const affordable = Math.floor((money / PETROL_PER_LITRE) * 10) / 10
  const max = Math.min(room, affordable)
  const [litres, setLitres] = useState<number | null>(null)
  const amount = Math.min(max, litres ?? max)
  const cost = Math.round(amount * PETROL_PER_LITRE)
  return (
    <>
      <h2>{useUi.getState().panelStop}</h2>
      <p>Petrol Rs {PETROL_PER_LITRE} per litre · tank {(fuel * tank).toFixed(1)} of {tank} L · you have <b>Rs {money.toLocaleString('en-US')}</b></p>
      <input type="range" min={0} max={max} step={0.1} value={amount} onChange={(e) => setLitres(Number(e.target.value))} />
      <p className="total">{amount.toFixed(1)} L = <b>Rs {cost.toLocaleString('en-US')}</b></p>
      <button className="primary" disabled={amount <= 0} onClick={() => {
        useTrip.setState((s) => ({ money: s.money - cost, spent: s.spent + cost, fuel: Math.min(1, s.fuel + amount / tank) }))
        useUi.setState({ panel: null })
      }}>{room <= 0 ? 'Tank is full' : affordable <= 0 ? 'Not enough money' : 'Fill up'}</button>
    </>
  )
}

export function Panels() {
  const panel = useUi((s) => s.panel)
  const prompt = useUi((s) => s.prompt)
  return (
    <>
      {prompt && !panel && <div className="prompt">{prompt}</div>}
      {panel === 'arrived' && <Arrived />}
      {panel === 'hotel' && <Hotel />}
      {(panel === 'food' || panel === 'fuel') && (
        <div className="overlay clear">
          <div className="card shop">
            {panel === 'food' ? <Food /> : <Fuel />}
            <button onClick={() => useUi.setState({ panel: null })}>Close (Esc)</button>
          </div>
        </div>
      )}
    </>
  )
}

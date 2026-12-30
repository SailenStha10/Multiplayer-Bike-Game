// Reaching the destination of a group ride: where to next, or a night in the hotel.
import { useEffect, useState } from 'react'
import { send, useNet } from '../net/client'
import { CHOICES, VALLEY_ONLY } from '../shared/destinations'
import { arrivalNow, seen } from '../state/arrival'
import { act, useJourney } from '../state/journey'
import { checkIn, checkOut, ROOM_PRICE } from '../state/night'
import { useTrip, useUi } from '../state/store'
import { KAGBENI, placeById } from '../world/map'
import { NepalMap } from './NepalMap'
import { PlaceMap } from './PlaceMap'

const close = () => useUi.setState({ panel: null })
const nameOf = (id: string) => CHOICES.find((d) => d.id === id)?.name ?? placeById(id).name

function useArrivalNow() {
  useNet((s) => s.lobby)
  useJourney()
  return arrivalNow()
}

/** Opens the card once on each arrival, and puts it away when the group is sent somewhere new. */
export function useArrival() {
  const { key } = useArrivalNow()
  const panel = useUi((s) => s.panel)
  const free = useUi((s) => s.worldReady && !s.panel && !s.menu && !s.chatting && !s.night && !s.crashed && !['eating', 'mounting', 'dismounting'].includes(s.mode))
  useEffect(() => {
    if (!key) {
      seen.key = ''
      if (panel === 'arrived') close()
    } else if (panel === 'arrived') seen.key = key
    else if (free && seen.key !== key) {
      seen.key = key
      useUi.setState({ panel: 'arrived', bigMap: false })
    }
  }, [key, free, panel])
}

function Onward({ back }: { back: () => void }) {
  const { place, journey, ready } = useArrivalNow()
  const { lobby, myId } = useNet()
  const [to, setTo] = useState('')
  if (!lobby) return null
  const host = lobby.hostId === myId
  const here = placeById(place)
  const options = journey
    ? CHOICES.filter((d) => d.id !== place).map((d) => ({ id: d.id, label: `${d.name}: ${d.about}` }))
    // Somewhere to ride to, not just across the street.
    : KAGBENI.places.filter((p) => Math.hypot(p.x - here.x, p.z - here.z) > 60).map((p) => ({ id: p.id, label: p.name }))
  const pick = (id: string) => options.some((o) => o.id === id) && setTo(id)
  const decides = journey || host
  const missing = lobby.players.filter((p) => p.connected && !lobby.arrived.includes(p.id)).length
  const note = lobby.sleeping.length ? 'Someone has checked in to the hotel. You can ride on once the night is over.'
    : !ready ? 'You can ride on as soon as everyone has arrived.'
    : !journey && host && missing ? `${missing === 1 ? '1 rider is' : `${missing} riders are`} still on the way here and will be sent to the new destination too.` : ''

  return (
    <div className="card arrival wide">
      <h2>Choose a new destination</h2>
      <p>{decides ? 'The whole group rides on from here. Money, petrol and energy carry over.' : 'The host decides where the group goes. Pick a place and suggest it to everyone.'}</p>
      {journey && VALLEY_ONLY && <PlaceMap from={place} to={to} onward onPick={(_, id) => pick(id)} labels={['You are at', 'Ride on to']} />}
      {journey && !VALLEY_ONLY && <NepalMap from={place} to={to} disabled={false} onward onPick={(_, id) => pick(id)} labels={['You are in', 'Ride on to']} />}
      {!(journey && VALLEY_ONLY) && <select value={to} aria-label="New destination" onChange={(e) => pick(e.target.value)}>
        <option value="" disabled>Pick from the list…</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>}
      {note && <small>{note}</small>}
      <div className="row between">
        <button onClick={back}>Back</button>
        <button className="primary" disabled={!to || (decides && (!ready || lobby.sleeping.length > 0))} onClick={() => {
          if (journey) act({ type: 'extend', dest: to })
          else if (host) send('route', { from: place, to })
          else send('chat', `How about riding on to ${nameOf(to)}?`)
          close()
        }}>{!to ? 'Continue the journey' : decides ? `Continue to ${nameOf(to)}` : `Suggest ${nameOf(to)}`}</button>
      </div>
    </div>
  )
}

export function Arrived() {
  const { place, journey, rested, here } = useArrivalNow()
  const { lobby } = useNet()
  const meet = useJourney((s) => s.meet)
  const money = useTrip((s) => s.money)
  const [choosing, setChoosing] = useState(false)
  if (!lobby || !place) return null
  const riders = lobby.players.filter((p) => p.connected)
  const asleep = riders.filter((p) => lobby.sleeping.includes(p.id)).map((p) => p.name)
  const price = `Rs ${Math.min(money, ROOM_PRICE).toLocaleString('en-US')}`
  return (
    <div className="overlay" role="dialog" aria-label="You have arrived">
      {choosing ? <Onward back={() => setChoosing(false)} /> : (
        <div className="card arrival">
          <span className="kicker">{nameOf(place)}</span>
          <h1>You have arrived</h1>
          <p>{rested ? 'You are rested.' : `${here.length} of ${riders.length} riders are here.`} What next?</p>
          {asleep.length > 0 && <p>Checked in to the hotel: {asleep.join(', ')}.</p>}
          <button className="primary big" onClick={() => setChoosing(true)}>Ride on to somewhere new</button>
          <button className="big" onClick={() => { checkIn(); useUi.setState({ panel: 'asleep' }) }}>
            Stay in the hotel for a night
            <small>{money < ROOM_PRICE ? `${price}, all you have` : price} · wake rested at 6:30, once everyone has checked in</small>
          </button>
          {journey && rested && <button className="big" disabled={asleep.length > 0} onClick={() => { act({ type: 'return' }); close() }}>Ride back to {nameOf(meet)}</button>}
          <button className="link" onClick={close}>Look around first</button>
        </div>
      )}
    </div>
  )
}

const WINDOWS = Array.from({ length: 15 }, (_, i) => i)

/** The night at the hotel; the server says when it is morning. */
export function Night() {
  const { lobby, myId } = useNet()
  const waking = useUi((s) => s.panel === 'dawn')
  const [sign] = useState(() => {
    const { place } = arrivalNow()
    return CHOICES.find((d) => d.id === place)?.hotel ?? (place ? `Hotel ${nameOf(place)}` : 'Hotel')
  })
  const booked = !!lobby?.sleeping.includes(myId)
  const riders = lobby?.players.filter((p) => p.connected) ?? []
  const guests = riders.filter((p) => lobby!.sleeping.includes(p.id)).map((p) => p.name)

  // The room fell through: the group moved on, or the connection dropped.
  useEffect(() => {
    if (booked || waking) return
    const t = setTimeout(() => { checkOut(); close() }, 2500)
    return () => clearTimeout(t)
  }, [booked, waking])

  return (
    <div className={`hotel ${waking ? 'dawn' : ''}`} role="dialog" aria-label="Hotel">
      <div className="stars" />
      <div className="sun" />
      <div className="hills" />
      <div className="building">
        <b>{sign}</b>
        <div>{WINDOWS.map((i) => <i key={i} className={i % 4 === 1 ? 'lit' : ''} />)}</div>
        <span />
      </div>
      <div className="note">
        <h1>{waking ? 'Good morning!' : 'Good night'}</h1>
        <p>{waking ? 'It is 6:30 and you are fully rested.' : booked ? `Checked in: ${guests.join(', ')} (${guests.length} of ${riders.length}). Morning comes when everyone has.` : 'Checking in…'}</p>
        {!waking && booked && <button onClick={() => { checkOut(); useUi.setState({ panel: arrivalNow().key ? 'arrived' : null }) }}>Check out and get the money back</button>}
      </div>
    </div>
  )
}

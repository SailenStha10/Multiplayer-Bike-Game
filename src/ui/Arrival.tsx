// Reaching the destination of a group ride: where to next, or a night in the hotel.
import { useEffect, useMemo, useRef, useState } from 'react'
import { HOTEL_ROOM } from '../config/economy'
import { hasArrived, send, useNet } from '../net/client'
import { useSettings, useTrip, useUi } from '../state/store'
import { KAGBENI, MAP, NATIONAL, isOpen, placeById } from '../world/map'
import { NepalMap } from './NepalMap'

const close = () => useUi.setState({ panel: null })

/** Opens the card once on each arrival, and puts it away when the group is sent somewhere new. */
export function useArrival() {
  const here = useNet((s) => !!s.lobby?.started && s.lobby.arrived.includes(s.myId))
  const free = useUi((s) => s.worldReady && !s.panel && !s.menu && !s.chatting && s.mode !== 'eating')
  const shown = useRef(false)
  useEffect(() => {
    if (!here) {
      shown.current = false
      if (useUi.getState().panel === 'arrived') close()
    } else if (free && !shown.current) {
      shown.current = true
      useUi.setState({ panel: 'arrived', bigMap: false })
    }
  }, [here, free])
}

function Onward({ back }: { back: () => void }) {
  const from = useSettings((s) => s.to)
  const { lobby, myId } = useNet()
  const host = lobby?.hostId === myId
  const [to, setTo] = useState('')
  const options = useMemo(() => {
    const here = placeById(from)
    // Somewhere to ride to, not just across the street.
    const far = new Set(MAP.places.filter((p) => Math.hypot(p.x - here.x, p.z - here.z) > 60).map((p) => p.id))
    return isOpen(from)
      ? NATIONAL.towns.filter((t) => far.has(t.id)).sort((a, b) => a.district.localeCompare(b.district)).map((t) => ({ id: t.id, label: `${t.district} — ${t.name}` }))
      : KAGBENI.places.filter((p) => far.has(p.id)).map((p) => ({ id: p.id, label: p.name }))
  }, [from])
  const pick = (id: string) => options.some((o) => o.id === id) && setTo(id)
  const still = lobby ? lobby.players.filter((p) => p.connected && !lobby.arrived.includes(p.id)).length : 0

  return (
    <div className="card arrival wide">
      <h2>Choose a new destination</h2>
      <p>{host ? 'The whole group rides on from here. Money, petrol and energy carry over.' : 'The host decides where the group goes. Pick a place and suggest it to everyone.'}</p>
      {isOpen(from) && <NepalMap from={from} to={to} disabled={false} onward onPick={(_, id) => pick(id)} />}
      <select value={to} aria-label="New destination" onChange={(e) => pick(e.target.value)}>
        <option value="" disabled>Pick from the list…</option>
        {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
      </select>
      {host && still > 0 && <small>{still === 1 ? '1 rider is' : `${still} riders are`} still on the way here and will be sent to the new destination too.</small>}
      <div className="row between">
        <button onClick={back}>Back</button>
        <button className="primary" disabled={!to} onClick={() => {
          if (host) send('route', { from, to })
          else send('chat', `How about riding on to ${placeById(to).name}?`)
          close()
        }}>{!to ? 'Continue the journey' : host ? `Continue to ${placeById(to).name}` : `Suggest ${placeById(to).name}`}</button>
      </div>
    </div>
  )
}

export function Arrived() {
  const to = useSettings((s) => s.to)
  const { lobby } = useNet()
  const money = useTrip((s) => s.money)
  const [choosing, setChoosing] = useState(false)
  if (!lobby) return null
  const riders = lobby.players.filter((p) => p.connected)
  return (
    <div className="overlay" role="dialog" aria-label="Destination Reached">
      {choosing ? <Onward back={() => setChoosing(false)} /> : (
        <div className="card arrival">
          <span className="kicker">{placeById(to).name}</span>
          <h1>Destination Reached</h1>
          <p>{lobby.arrived.length} of {riders.length} riders are here. What next?</p>
          <button className="primary big" onClick={() => setChoosing(true)}>Choose new destination and continue the journey</button>
          <button className="big" onClick={() => { send('stay'); useUi.setState({ panel: 'hotel' }) }}>
            Stay in the hotel for a night
            <small>{money >= HOTEL_ROOM ? `Rs ${HOTEL_ROOM} · wake rested at 6:30` : 'Free tonight, as you are short of money · wake rested at 6:30'}</small>
          </button>
          <button className="link" onClick={close}>Look around first</button>
        </div>
      )}
    </div>
  )
}

const WINDOWS = Array.from({ length: 15 }, (_, i) => i)

/** The night passes for the whole group; the server says when it is morning. */
export function Hotel() {
  const to = useSettings((s) => s.to)
  const { lobby, myId, wokeAt } = useNet()
  const [since] = useState(() => performance.now())
  const [place] = useState(() => placeById(to).name)
  const waking = wokeAt > since
  const booked = !!lobby?.asleep.includes(myId)
  const guests = lobby?.players.filter((p) => lobby.asleep.includes(p.id)).map((p) => p.name) ?? []

  useEffect(() => {
    if (!waking) return
    useTrip.setState((s) => {
      const price = s.money >= HOTEL_ROOM ? HOTEL_ROOM : 0
      return { energy: 100, money: s.money - price, spent: s.spent + price }
    })
    // Up again: the card returns, unless the group has already been sent on.
    const t = setTimeout(() => useUi.setState({ panel: hasArrived() ? 'arrived' : null }), 3800)
    return () => clearTimeout(t)
  }, [waking])

  // The hotel had no room: the group moved on, or the connection dropped.
  useEffect(() => {
    if (booked || waking) return
    const t = setTimeout(close, 2500)
    return () => clearTimeout(t)
  }, [booked, waking])

  return (
    <div className={`hotel ${waking ? 'dawn' : ''}`} role="dialog" aria-label="Hotel">
      <div className="stars" />
      <div className="sun" />
      <div className="hills" />
      <div className="building">
        <b>Hotel {place}</b>
        <div>{WINDOWS.map((i) => <i key={i} className={i % 4 === 1 ? 'lit' : ''} />)}</div>
        <span />
      </div>
      <div className="note">
        <h1>{waking ? 'Good morning!' : 'Good night'}</h1>
        <p>{waking ? 'It is 6:30 and you are fully rested.' : booked ? `Asleep: ${guests.join(', ')}. Morning comes in a few seconds.` : 'Checking in…'}</p>
      </div>
    </div>
  )
}

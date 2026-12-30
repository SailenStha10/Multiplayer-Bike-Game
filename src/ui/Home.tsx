// The home screen: a short menu laid over the live scene in `world/Showroom.tsx`, where the
// player's own rider and bike are waiting.
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { BIKES, bikeById } from '../config/bikes'
import { characterById } from '../config/characters'
import { QUALITY, type QualityName } from '../config/quality'
import { cancelJoin, canRejoin, createRoom, joinPublic, joinRoom, leaveRoom, rejoin, useNet } from '../net/client'
import { newJourney } from '../shared/journey'
import { levelOf, xpFor } from '../shared/progress'
import { CODE_LENGTH, DEFAULT_LIMIT } from '../shared/protocol'
import { useProgress } from '../state/progress'
import { notify, useJourney, WELCOME } from '../state/journey'
import { startRiding, useSettings, useUi } from '../state/store'
import { SCENE, stage } from '../world/Showroom'
import { Controls } from './Controls'
import { Icon } from './Icon'
import { Garage } from './Garage'
import { limits, Lobby } from './Lobby'
import { Choice, chooseBike, RideOptions, RiderFaces, Wardrobe } from './Pickers'
import { Wordmark } from './Title'

const invite = (new URLSearchParams(location.search).get('room') ?? '').replace(/\D/g, '')
type View = 'menu' | 'solo' | 'create' | 'join' | 'settings' | 'garage' | 'rider'

export function Home() {
  const { name, bikeId, characterId, quality, sound } = useSettings()
  const { error, busy, waking } = useNet()
  const inRoom = !useUi((s) => s.solo)
  const [view, setView] = useState<View>(invite && !inRoom ? 'join' : 'menu')
  const [code, setCode] = useState(invite)
  const [limit, setLimit] = useState(DEFAULT_LIMIT)
  const [help, setHelp] = useState(false)
  /** What to do once the player has said what to call them */
  const [waiting, setWaiting] = useState<null | { go: () => void }>(null)

  const named = name.trim().length > 0
  const start = (go: () => void) => (named ? go() : setWaiting({ go }))
  const solo = () => {
    useUi.setState({ solo: true })
    useJourney.setState(newJourney(), true)
    startRiding()
    notify(WELCOME)
  }
  const back = () => setView('menu')
  // Once in a room, its page takes the place of the one that led there; leaving it shows the menu.
  const was = useRef(inRoom)
  useEffect(() => { if (was.current !== inRoom) back(); was.current = inRoom }, [inRoom])
  const join = () => { if (code.length === CODE_LENGTH && !busy) start(() => joinRoom(code)) }

  const at = BIKES.findIndex((b) => b.id === bikeById(bikeId).id)
  const turn = (by: number) => chooseBike(BIKES[(at + by + BIKES.length) % BIKES.length].id)

  const drag = useRef<null | { x: number; y: number }>(null)
  const grab = (e: PointerEvent) => {
    if (e.target !== e.currentTarget) return
    drag.current = { x: e.clientX, y: e.clientY }
    stage.held = true
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const move = (e: PointerEvent) => {
    if (!drag.current) return
    stage.turn = Math.max(-1.1, Math.min(1.1, stage.turn - (e.clientX - drag.current.x) * 0.005))
    stage.rise = Math.max(-0.7, Math.min(2.2, stage.rise + (e.clientY - drag.current.y) * 0.008))
    drag.current = { x: e.clientX, y: e.clientY }
  }
  const release = () => { drag.current = null; stage.held = false }

  const keys = (e: KeyboardEvent<HTMLElement>) => {
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement
    if (e.key === 'Escape') { if (help) setHelp(false); else if (waiting) setWaiting(null); else back() }
    if (typing || help || waiting) return
    if (e.key === 'ArrowLeft') turn(-1)
    if (e.key === 'ArrowRight') turn(1)
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
      const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('.homemenu button:not(:disabled), .homemenu summary')]
      const now = all.indexOf(document.activeElement as HTMLButtonElement)
      all[(now + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length]?.focus()
      e.preventDefault()
    }
  }

  return (
    <div className="home" onKeyDown={keys} onPointerDown={grab} onPointerMove={move} onPointerUp={release} onPointerCancel={release}>
      <Wordmark />

      <div className="homemenu">
        {view === 'menu' && inRoom && <Page title="Your ride" leave="Leave the room" back={leaveRoom}><Lobby /></Page>}
        {view === 'menu' && !inRoom && (
          <nav aria-label="Main menu">
            <Item name="Ride solo" about="Your own trip, your own pace" first busy={busy} go={() => setView('solo')} />
            {canRejoin() && <Item name="Rejoin your last ride" about="Your friends may still be out there" busy={busy} go={rejoin} />}
            <Item name="Create a room" about="Get a code and invite your friends" busy={busy} go={() => setView('create')} />
            <Item name="Join friends" about="Enter the code they sent you" busy={busy} go={() => setView('join')} />
            <Item name="Public world" about="Ride the valley with whoever is there" busy={busy} go={() => start(joinPublic)} />
            <Item name="Garage" about="Paint, parts and settings of your bike" busy={false} go={() => setView('garage')} />
            <Item name="Settings" about="Graphics and sound" busy={false} go={() => setView('settings')} />
          </nav>
        )}
        {view === 'solo' && (
          <Page title="Ride solo" back={back}>
            <RideOptions />
            <button className="go" autoFocus onClick={solo}>Start at New Road Gate</button>
          </Page>
        )}
        {view === 'garage' && <Page title="Garage" back={back}><Garage /></Page>}
        {view === 'rider' && <Page title={characterById(characterId).name} back={back}><Wardrobe /></Page>}
        {view === 'create' && (
          <Page title="Create a room" back={back}>
            <label>How many riders?
              <select autoFocus value={limit} onChange={(e) => setLimit(Number(e.target.value))}>{limits.map((n) => <option key={n} value={n}>{n} riders</option>)}</select>
            </label>
            <button className="go" disabled={busy} onClick={() => start(() => createRoom(limit))}>{busy ? 'Creating…' : 'Create the room'}</button>
          </Page>
        )}
        {view === 'join' && (
          <Page title={invite ? "You're invited" : 'Join friends'} back={back}>
            <label>Room code
              <input className="digits" autoFocus value={code} maxLength={CODE_LENGTH} inputMode="numeric" autoComplete="off" placeholder={'0'.repeat(CODE_LENGTH)} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))} onKeyDown={(e) => e.key === 'Enter' && join()} />
            </label>
            <button className="go" disabled={busy || code.length !== CODE_LENGTH} onClick={join}>{busy ? 'Joining…' : 'Join the ride'}</button>
          </Page>
        )}
        {view === 'settings' && (
          <Page title="Settings" back={back}>
            <Choice label="Graphics" options={(Object.keys(QUALITY) as QualityName[]).map((q) => [q, q[0].toUpperCase() + q.slice(1)] as const)} value={quality} onPick={(q) => useSettings.setState({ quality: q })} />
            <Choice label="Sound" options={[[true, 'On'], [false, 'Off']] as const} value={sound} onPick={(on) => useSettings.setState({ sound: on })} />
          </Page>
        )}
        {busy && <p className="joining" role="status">{waking ? 'The ride server is waking up. This can take about a minute; you will join by yourself.' : 'Joining…'} <button onClick={cancelJoin}>Cancel</button></p>}
        {error && <p className="error" role="alert">{error}</p>}
      </div>

      <Record name={name} rename={() => setWaiting({ go: () => {} })} />
      <Plate at={at} turn={turn} quiet={view === 'garage'} garage={() => setView('garage')} clothes={() => setView('rider')} />

      <footer>
        <button onClick={() => setHelp(true)}>How to play</button>
        <span>{SCENE.place}</span>
        <small>Terrain © DLR/Airbus, Copernicus DEM. Map data © OpenStreetMap contributors. Elevation by Open-Meteo. Textures and sky by Poly Haven (CC0).</small>
      </footer>

      {waiting && (
        <div className="overlay" onClick={(e) => e.target === e.currentTarget && setWaiting(null)}>
          <form className="card naming" onSubmit={(e) => { e.preventDefault(); if (!named) return; const { go } = waiting; setWaiting(null); go() }}>
            <label htmlFor="ridername">What should friends call you?</label>
            <input id="ridername" autoFocus value={name} maxLength={16} placeholder="Your name" autoComplete="off" onChange={(e) => useSettings.setState({ name: e.target.value })} />
            <button className="go" disabled={!named}>Continue</button>
          </form>
        </div>
      )}
      {help && (
        <div className="overlay" onClick={() => setHelp(false)}>
          <div className="card help"><h2>How to play</h2><p>While riding, every control is also a button on the screen.</p><Controls /><p>Get off at a restaurant to eat, stop at a pump to fill petrol, and watch your money.</p></div>
        </div>
      )}
    </div>
  )
}

const Item = ({ name, about, go, busy, first }: { name: string; about: string; go: () => void; busy: boolean; first?: boolean }) => (
  <button autoFocus={first} disabled={busy} onClick={go} onPointerEnter={(e) => e.currentTarget.focus({ preventScroll: true })}><b>{name}</b><small>{about}</small></button>
)

const Page = ({ title, back, leave = 'Back', children }: { title: string; back: () => void; leave?: string; children: ReactNode }) => (
  <section><button className="back" onClick={back}><Icon name="left" size={16} />{leave}</button><h2>{title}</h2>{children}</section>
)

/** Who is playing, and how far they have come. */
function Record({ name, rename }: { name: string; rename: () => void }) {
  const xp = useProgress((s) => s.xp), coins = useProgress((s) => s.coins)
  const level = levelOf(xp), from = xpFor(level), to = xpFor(level + 1)
  return (
    <button className="record" title="Change your name" onClick={rename}>
      <span><b>{name.trim() || 'New rider'}</b><small>{coins.toLocaleString('en-US')} coins</small></span>
      <span className="level"><small>Level</small><b>{level}</b></span>
      <i style={{ transform: `scaleX(${(xp - from) / (to - from)})` }} />
    </button>
  )
}

/** The rider and the bike in the scene: who, which, its numbers, and the next one along. */
function Plate({ at, turn, quiet, garage, clothes }: { at: number; /** Out of the way of a closer look */ quiet: boolean; turn: (by: number) => void; garage: () => void; clothes: () => void }) {
  const bike = BIKES[at]
  const facts: [number, string, string][] = [[bike.speed, 'km/h', 'Top speed'], [bike.torque, 'Nm', 'Torque'], [bike.weight, 'kg', 'Weight'], [bike.mileage, 'km/L', 'Mileage']]
  return (
    <aside className={quiet ? 'plate quiet' : 'plate'}>
      <div className="who"><button className="plain" onClick={clothes}>Change clothes</button><RiderFaces /></div>
      <div className="swap">
        <button aria-label="Previous bike" onClick={() => turn(-1)}><Icon name="up" size={22} /></button>
        <span>{at + 1} of {BIKES.length}</span>
        <button aria-label="Next bike" onClick={() => turn(1)}><Icon name="up" size={22} /></button>
      </div>
      <h2 key={bike.id}>{bike.name}</h2>
      <dl>{facts.map(([n, unit, what]) => <div key={what}><dt>{what}</dt><dd>{n}<small>{unit}</small></dd></div>)}</dl>
      <button className="plain" onClick={garage}><Icon name="tool" size={16} />Open the garage</button>
    </aside>
  )
}

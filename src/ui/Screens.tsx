import { newJourney } from '../shared/journey'
import { notify, useJourney } from '../state/journey'
import { useState } from 'react'
import { bikeById } from '../config/bikes'
import { characterById } from '../config/characters'
import { canRejoin, createRoom, joinPublic, joinRoom, leaveRoom, rejoin, send, useNet } from '../net/client'
import { CODE_LENGTH, DEFAULT_LIMIT, MAX_LIMIT, MIN_LIMIT } from '../shared/protocol'
import { startRiding, useSettings, useUi } from '../state/store'
import { Controls } from './Controls'
import { Garage } from './Garage'
import { Icon } from './Icon'
import { BikePicker, RiderPicker, RoutePicker } from './Pickers'
import { thumbnail } from './previewRender'

export const limits = Array.from({ length: MAX_LIMIT - MIN_LIMIT + 1 }, (_, i) => i + MIN_LIMIT)
const invite = new URLSearchParams(location.search).get('room') ?? ''

export function Home() {
  const name = useSettings((s) => s.name)
  const { error, busy } = useNet()
  const [code, setCode] = useState(invite.replace(/\D/g, ''))
  const [limit, setLimit] = useState(DEFAULT_LIMIT)
  const [help, setHelp] = useState(false)
  const ready = name.trim().length > 0 && !busy
  return (
    <div className="home">
      <div className="hero">
        <span className="kicker">नेपाल · Motorcycle travel adventure</span>
        <h1>Chunari Chunari<em>Group Ride</em></h1>
        <p>Pick a rider, pick a bike and take the long road with your friends. Stop for chiya, share a Thakali set, fill up and ride on.</p>
        <div className="chips">
          <span><Icon name="map" size={16} />10 places</span><span><Icon name="bike" size={16} />18 bikes</span>
          <span><Icon name="riders" size={16} />6 riders</span><span><Icon name="chat" size={16} />Up to 10 friends</span>
        </div>
      </div>
      <div className="card start">
        <label>Your name
          <input value={name} maxLength={16} placeholder="What should friends call you?" autoFocus onChange={(e) => useSettings.setState({ name: e.target.value })} />
        </label>
        {!name.trim() && <p className="hint">Type your name to begin.</p>}
        {!invite && (
          <div className="modes">
            <button className="mode solo" disabled={!ready} onClick={() => useUi.setState({ solo: true, screen: 'setup' })}>
              <Icon name="bike" size={30} /><b>Ride solo</b><small>Your own trip, your own pace</small>
            </button>
            <button className="mode world" disabled={!ready} title="Ride across Nepal and meet whoever else is there" onClick={() => joinPublic()}>
              <Icon name="globe" size={30} /><b>Public world</b><small>Meet other riders</small>
            </button>
          </div>
        )}
        {!invite && (
          <div className="group">
            <h3>Start a group ride</h3>
            <div className="row">
              <button className="grow accent" disabled={!ready} onClick={() => createRoom(limit)}><Icon name="riders" />Create a room</button>
              <select value={limit} onChange={(e) => setLimit(Number(e.target.value))}>{limits.map((n) => <option key={n} value={n}>{n} riders</option>)}</select>
            </div>
          </div>
        )}
        <div className="group">
          <h3>{invite ? "You're invited" : 'Join friends'}</h3>
          <div className="row">
            <input className="code grow" value={code} maxLength={CODE_LENGTH} inputMode="numeric" placeholder="6-DIGIT CODE" onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
              onKeyDown={(e) => e.key === 'Enter' && ready && code.length === CODE_LENGTH && joinRoom(code)} />
            <button className={invite ? 'primary' : ''} disabled={!ready || code.length !== CODE_LENGTH} onClick={() => joinRoom(code)}>Join</button>
          </div>
        </div>
        {canRejoin() && <button disabled={busy} onClick={rejoin}><Icon name="reset" />Rejoin your last ride</button>}
        {error && <p className="error">{error}</p>}
        <button className="link" onClick={() => setHelp(true)}><Icon name="keys" size={16} />How to play</button>
      </div>
      <p className="credit">Terrain © DLR/Airbus, Copernicus DEM · Map data and valley streets © OpenStreetMap contributors · Elevation by Open-Meteo · Textures and sky by Poly Haven (CC0)</p>
      {help && (
        <div className="overlay" onClick={() => setHelp(false)}>
          <div className="card help"><h2>Controls</h2><p>While riding, every control is also a button on the screen.</p><Controls /><p>Get off at a restaurant to eat, stop at a pump to fill petrol, and watch your money.</p></div>
        </div>
      )}
    </div>
  )
}

function Slots() {
  const { lobby, myId } = useNet()
  const [copied, setCopied] = useState('')
  if (!lobby) return null
  const host = lobby.hostId === myId
  // "localhost" means nothing to anyone else, so invite them by this computer's address.
  const local = ['localhost', '127.0.0.1'].includes(location.hostname)
  const address = local && lobby.lan ? `${location.protocol}//${lobby.lan}${location.port ? `:${location.port}` : ''}` : location.origin
  const link = `${address}/?room=${lobby.code}`
  // Browsers only offer the clipboard on secure pages, so keep an older way for Wi-Fi addresses.
  const copy = (what: string, text: string) => {
    const done = () => setCopied(what)
    if (navigator.clipboard) return void navigator.clipboard.writeText(text).then(done)
    const box = Object.assign(document.createElement('textarea'), { value: text })
    document.body.append(box)
    box.select()
    document.execCommand('copy')
    box.remove()
    done()
  }
  return (
    <aside className="slots">
      <h3>Room code</h3>
      <div className="roomcode">{lobby.code}</div>
      <div className="row">
        <button onClick={() => copy('code', lobby.code)}>{copied === 'code' ? 'Copied ✓' : 'Copy code'}</button>
        <button onClick={() => copy('link', link)}>{copied === 'link' ? 'Copied ✓' : 'Copy invite link'}</button>
      </div>
      <p className="invite">Friends open <b>{address.replace(/^https?:\/\//, '')}</b> and enter the code.
        {local && import.meta.env.DEV && ' For other devices, start the game with “npm run play”.'}</p>
      <div className="row between">
        <h3>Riders {lobby.players.length}/{lobby.limit}</h3>
        {host && (
          <select value={lobby.limit} title="Room limit" onChange={(e) => send('limit', { limit: Number(e.target.value) })}>
            {limits.map((n) => <option key={n} value={n} disabled={n < lobby.players.length}>limit {n}</option>)}
          </select>
        )}
      </div>
      <ul className="players">
        {Array.from({ length: lobby.limit }, (_, i) => {
          const p = lobby.players[i]
          if (!p) return <li key={i} className="empty">Open slot</li>
          return (
            <li key={p.id}>
              <img src={thumbnail('rider', p.character)} alt={characterById(p.character).name} />
              <span><b>{p.name}</b>{p.id === myId && ' (you)'}{p.id === lobby.hostId && ' ★'}<small>{bikeById(p.bike).name}</small></span>
              <em className={p.ready ? 'ok' : ''}>{!p.connected ? 'reconnecting' : p.ready ? 'ready' : 'choosing'}</em>
              {host && p.id !== myId && <button title="Remove rider" onClick={() => send('kick', { id: p.id })}>✕</button>}
            </li>
          )
        })}
      </ul>
    </aside>
  )
}

const STEPS = ['Rider', 'Bike', 'Journey'] as const

export function Setup() {
  const solo = useUi((s) => s.solo)
  const { lobby, myId } = useNet()
  const [step, setStep] = useState(0)
  const host = !!lobby && lobby.hostId === myId
  const me = lobby?.players.find((p) => p.id === myId)
  const last = step === STEPS.length - 1
  return (
    <div className="setup">
      <header>
        <button onClick={() => (solo ? useUi.setState({ screen: 'home' }) : leaveRoom())}>{solo ? '← Home' : '← Exit room'}</button>
        <nav>{STEPS.map((s, i) => <button key={s} className={i === step ? 'picked' : ''} onClick={() => setStep(i)}><i>{i + 1}</i>{s}</button>)}</nav>
        <span />
      </header>
      <main>
        <section className="stage">
          {step === 0 && <RiderPicker />}
          {step === 1 && <><BikePicker /><Garage /></>}
          {step === 2 && <RoutePicker locked={!solo && !host} />}
        </section>
        {!solo && <Slots />}
      </main>
      <footer>
        <button disabled={step === 0} onClick={() => setStep(step - 1)}>Back</button>
        <span className="spacer" />
        {!solo && !lobby?.started && <button onClick={() => send('profile', { ready: !me?.ready })}>{me?.ready ? 'Not ready' : "I'm ready"}</button>}
        {!last && <button className={solo ? 'primary' : ''} onClick={() => setStep(step + 1)}>Next: {STEPS[step + 1]}</button>}
        {solo && last && <button className="primary" onClick={() => { useJourney.setState(newJourney(), true); startRiding(); notify('Where shall we ride? Open the group chat to set the plan.') }}>Start the ride</button>}
        {!solo && lobby?.started && <button className="primary" onClick={startRiding}>Join the ride</button>}
        {!solo && !lobby?.started && host && <button className="primary" onClick={() => send('start')}>Start the ride</button>}
        {!solo && !lobby?.started && !host && <span className="waiting">Waiting for the host to start…</span>}
      </footer>
    </div>
  )
}

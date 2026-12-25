import { useState } from 'react'
import { QUALITY, type QualityName } from '../config/quality'
import { leaveRoom, send, useNet } from '../net/client'
import { CAMERAS, startRiding, useSettings, useUi } from '../state/store'
import { Controls } from './Controls'
import { Icon } from './Icon'
import { BikePicker, RoutePicker } from './Pickers'
import { limits } from './Screens'

const TABS = { main: ['play', 'Ride'], bike: ['bike', 'Change bike'], journey: ['map', 'Journey'], riders: ['riders', 'Riders'], controls: ['keys', 'Controls'] } as const

export function Menu() {
  const settings = useSettings()
  const { camera, quality, sound } = settings
  const solo = useUi((s) => s.solo)
  const { lobby, myId } = useNet()
  const [tab, setTab] = useState<keyof typeof TABS>('main')
  const host = !!lobby && lobby.hostId === myId
  const close = () => useUi.setState({ menu: false })

  return (
    <div className="overlay">
      <div className="card menu">
        <nav>
          <h2>{solo ? 'Paused' : 'Menu'}</h2>
          {!solo && <small>The group keeps riding.</small>}
          {(Object.keys(TABS) as (keyof typeof TABS)[]).filter((t) => t !== 'riders' || !solo).map((t) => (
            <button key={t} className={tab === t ? 'picked' : ''} onClick={() => setTab(t)}><Icon name={TABS[t][0]} />{TABS[t][1]}</button>
          ))}
          <span className="spacer" />
          <button className="danger" onClick={() => (solo ? useUi.setState({ screen: 'home', menu: false }) : leaveRoom())}>{solo ? 'Quit to main menu' : 'Exit room'}</button>
        </nav>
        <div className="page">
          {tab === 'main' && (
            <>
              <button className="primary big" onClick={close}><Icon name="play" />Resume ride</button>
              <section>
              <h3>Camera</h3>
              <div className="row">{CAMERAS.map((c, i) => <button key={c.id} className={camera === c.id ? 'picked' : ''} onClick={() => useSettings.setState({ camera: c.id })}>{i + 1} · {c.name}</button>)}</div>
              </section>
              <section>
              <h3>Graphics</h3>
              <div className="row">{(Object.keys(QUALITY) as QualityName[]).map((q) => <button key={q} className={quality === q ? 'picked' : ''} onClick={() => useSettings.setState({ quality: q })}>{q[0].toUpperCase() + q.slice(1)}</button>)}</div>
              </section>
              <section>
              <h3>Sound and voices</h3>
              <div className="row">{[true, false].map((on) => <button key={String(on)} className={sound === on ? 'picked' : ''} onClick={() => useSettings.setState({ sound: on })}>{on ? 'On' : 'Off'}</button>)}</div>
              {sound && ([['bikeVolume', 'Bike engine and horn'], ['worldVolume', 'River, road and traffic'], ['voiceVolume', 'People talking']] as const).map(([key, label]) => (
                <label key={key} className="volume">{label}
                  <input type="range" min={0} max={1} step={0.05} value={settings[key]} onChange={(e) => useSettings.setState({ [key]: Number(e.target.value) })} />
                  <span>{Math.round(settings[key] * 100)}%</span>
                </label>
              ))}
              </section>
              <section>
              <h3>Journey</h3>
              <button onClick={startRiding}><Icon name="reset" />Restart from the start point</button>
              </section>
            </>
          )}
          {tab === 'bike' && <BikePicker compact />}
          {tab === 'journey' && (
            <>
              <RoutePicker locked={!solo && !host} />
              <button className="primary" onClick={startRiding}>Set off on this journey</button>
            </>
          )}
          {tab === 'riders' && lobby && (
            <>
              <h3>Room {lobby.code} · {lobby.players.length}/{lobby.limit}</h3>
              {host && (
                <label>Room limit
                  <select value={lobby.limit} onChange={(e) => send('limit', { limit: Number(e.target.value) })}>
                    {limits.map((n) => <option key={n} value={n} disabled={n < lobby.players.length}>{n}</option>)}
                  </select>
                </label>
              )}
              <ul className="players">
                {lobby.players.map((p) => (
                  <li key={p.id}>
                    <span><b>{p.name}</b>{p.id === lobby.hostId && ' ★'}</span>
                    <em>{p.connected ? '' : 'reconnecting'}</em>
                    {host && p.id !== myId && <button onClick={() => send('kick', { id: p.id })}>Remove</button>}
                  </li>
                ))}
              </ul>
            </>
          )}
          {tab === 'controls' && <Controls />}
        </div>
      </div>
    </div>
  )
}

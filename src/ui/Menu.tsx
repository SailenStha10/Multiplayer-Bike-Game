// The menu during a ride: the same short list as the home screen, with one page at a time beside it.
import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import { QUALITY, type QualityName } from '../config/quality'
import { leaveRoom, send, useNet } from '../net/client'
import { CAMERAS, startRiding, useSettings, useUi } from '../state/store'
import { Controls } from './Controls'
import { Garage } from './Garage'
import { limits } from './Lobby'
import { BikeGrid, Choice, RideOptions } from './Pickers'

type Page = 'garage' | 'bike' | 'journey' | 'riders' | 'settings' | 'controls'
const TITLES: Record<Page, string> = { garage: 'Garage', bike: 'Change bike', journey: 'Journey', riders: 'Riders', settings: 'Settings', controls: 'Controls' }

export function Menu() {
  const settings = useSettings()
  const solo = useUi((s) => s.solo)
  const { lobby, myId } = useNet()
  const [page, setPage] = useState<Page | null>(null)
  const list = useRef<HTMLElement>(null)
  const host = !!lobby && lobby.hostId === myId
  const go = (change: Partial<ReturnType<typeof useUi.getState>>) => () => useUi.setState({ menu: false, ...change })
  useEffect(() => list.current?.querySelector('button')?.focus(), [])

  const keys = (e: KeyboardEvent) => {
    if ((e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || !list.current?.contains(document.activeElement)) return
    const all = [...list.current.querySelectorAll('button')]
    all[(all.indexOf(document.activeElement as HTMLButtonElement) + (e.key === 'ArrowDown' ? 1 : -1) + all.length) % all.length].focus()
    e.preventDefault()
  }
  const open = (p: Page) => <button aria-pressed={page === p} onClick={() => setPage(p)}>{TITLES[p]}</button>

  return (
    <div className="pause" role="dialog" aria-label="Menu" onKeyDown={keys}>
      <nav ref={list}>
        <p>{solo ? 'Paused' : 'The group keeps riding'}</p>
        <button onClick={go({})}>Resume</button>
        <button onClick={go({ bigMap: true })}>Map</button>
        {open('journey')}{open('garage')}{open('bike')}{!solo && open('riders')}{open('settings')}{open('controls')}
        <button className="leave" onClick={() => (solo ? useUi.setState({ screen: 'home', menu: false, arriving: '' }) : leaveRoom())}>{solo ? 'Quit to home' : 'Leave the room'}</button>
      </nav>
      {page && (
        <section key={page}>
          <h2>{TITLES[page]}</h2>
          {page === 'garage' && <Garage />}
          {page === 'bike' && <BikeGrid />}
          {page === 'controls' && <Controls />}
          {page === 'journey' && (
            <>
              <div className="actions">
                <button className="go" onClick={go({ panel: 'phone' })}>Plan a journey</button>
                <button onClick={go({ panel: 'jobs' })}>Jobs and challenges</button>
              </div>
              <h3>Start again</h3>
              <RideOptions locked={!solo && !host} />
              <button onClick={startRiding}>Start again at New Road Gate</button>
            </>
          )}
          {page === 'settings' && (
            <>
              <Choice label="Camera" options={CAMERAS.map((c) => [c.id, c.name] as const)} value={settings.camera} onPick={(camera) => useSettings.setState({ camera })} />
              <Choice label="Graphics" options={(Object.keys(QUALITY) as QualityName[]).map((q) => [q, q[0].toUpperCase() + q.slice(1)] as const)} value={settings.quality} onPick={(quality) => useSettings.setState({ quality })} />
              <label className="volume"><span>Mouse speed</span>
                <input type="range" min={0.2} max={2.5} step={0.1} value={settings.mouse} onChange={(e) => useSettings.setState({ mouse: Number(e.target.value) })} />
                <em>{Math.round(settings.mouse * 100)}%</em>
              </label>
              <Choice label="Sound" options={[[true, 'On'], [false, 'Off']] as const} value={settings.sound} onPick={(sound) => useSettings.setState({ sound })} />
              {settings.sound && ([['bikeVolume', 'Engine and horn'], ['worldVolume', 'Surroundings'], ['voiceVolume', 'People talking']] as const).map(([key, label]) => (
                <label key={key} className="volume"><span>{label}</span>
                  <input type="range" min={0} max={1} step={0.05} value={settings[key]} onChange={(e) => useSettings.setState({ [key]: Number(e.target.value) })} />
                  <em>{Math.round(settings[key] * 100)}%</em>
                </label>
              ))}
            </>
          )}
          {page === 'riders' && lobby && (
            <>
              <div className="roomcode"><b>{lobby.code}</b><span>{lobby.players.length} of {lobby.limit} riders</span>
                {host && <select value={lobby.limit} aria-label="Room limit" onChange={(e) => send('limit', { limit: Number(e.target.value) })}>{limits.map((n) => <option key={n} value={n} disabled={n < lobby.players.length}>Up to {n}</option>)}</select>}
              </div>
              <ul className="players">
                {lobby.players.map((p) => (
                  <li key={p.id}>
                    <span><b>{p.name}</b>{p.id === lobby.hostId && <small>Host</small>}</span>
                    {!p.connected && <em>Reconnecting</em>}
                    {host && p.id !== myId && <button onClick={() => send('kick', { id: p.id })}>Remove</button>}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
    </div>
  )
}

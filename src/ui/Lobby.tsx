// Waiting in a room: the code to share, who has come, and the start.
import { useState } from 'react'
import { bikeById } from '../config/bikes'
import { characterById } from '../config/characters'
import { send, useNet } from '../net/client'
import { MAX_LIMIT, MIN_LIMIT } from '../shared/protocol'
import { startRiding } from '../state/store'
import { Icon } from './Icon'
import { RideOptions } from './Pickers'
import { thumbnail } from './previewRender'

export const limits = Array.from({ length: MAX_LIMIT - MIN_LIMIT + 1 }, (_, i) => i + MIN_LIMIT)

export function Lobby() {
  const { lobby, myId } = useNet()
  const [copied, setCopied] = useState('')
  if (!lobby || lobby.open) return <p className="hint" role="status">Joining the public world…</p>
  const host = lobby.hostId === myId, me = lobby.players.find((p) => p.id === myId)
  const free = lobby.limit - lobby.players.length
  // "localhost" means nothing to anyone else, so invite them by this computer's address.
  const local = ['localhost', '127.0.0.1'].includes(location.hostname)
  const address = local && lobby.lan ? `${location.protocol}//${lobby.lan}${location.port ? `:${location.port}` : ''}` : location.origin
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
    <div className="lobby">
      <div className="roomcode">
        <b>{lobby.code}</b>
        <button onClick={() => copy('code', lobby.code)}>{copied === 'code' ? 'Copied' : 'Copy code'}</button>
        <button onClick={() => copy('link', `${address}/?room=${lobby.code}`)}>{copied === 'link' ? 'Copied' : 'Copy link'}</button>
      </div>
      <p className="hint">Friends open {address.replace(/^https?:\/\//, '')} and enter the code.{local && import.meta.env.DEV && ' For other devices, start the game with “npm run play”.'}</p>
      <ul className="players">
        {lobby.players.map((p) => (
          <li key={p.id}>
            <img src={thumbnail('face', p.character)} alt={characterById(p.character).name} />
            <span><b>{p.name}{p.id === myId && ' (you)'}</b><small>{p.id === lobby.hostId ? 'Host · ' : ''}{bikeById(p.bike).name}</small></span>
            <em className={p.ready ? 'ok' : ''}>{!p.connected ? 'Reconnecting' : p.ready ? 'Ready' : 'Choosing'}</em>
            {host && p.id !== myId && <button className="plain" aria-label={`Remove ${p.name}`} title="Remove rider" onClick={() => send('kick', { id: p.id })}><Icon name="close" size={16} /></button>}
          </li>
        ))}
        {free > 0 && <li className="empty">Room for {free} more
          {host && <select value={lobby.limit} aria-label="Room limit" onChange={(e) => send('limit', { limit: Number(e.target.value) })}>{limits.map((n) => <option key={n} value={n} disabled={n < lobby.players.length}>{n} riders</option>)}</select>}
        </li>}
      </ul>
      {host && !lobby.started && <details><summary>Ride options</summary><RideOptions /></details>}
      <div className="actions">
        {lobby.started ? <button className="go" onClick={startRiding}>Join the ride</button> : (
          <>
            {host && <button className="go" onClick={() => send('start')}>Start the ride</button>}
            <button className={host || me?.ready ? '' : 'go'} onClick={() => send('profile', { ready: !me?.ready })}>{me?.ready ? 'Not ready yet' : 'I’m ready'}</button>
            {!host && <span className="hint">The host starts the ride.</span>}
          </>
        )}
      </div>
    </div>
  )
}

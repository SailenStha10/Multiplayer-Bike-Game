// The other riders: invite them, pick where the group goes, talk or mute.
import { send, useNet } from '../net/client'
import { startVoice, stopVoice, useVoice } from '../net/voice'
import { DESTINATIONS } from '../shared/destinations'
import { INVITE_REACH } from '../shared/protocol'
import { myPose, remotePoses } from '../state/live'
import { useUi } from '../state/store'

export function RidersPanel() {
  const { lobby, myId, muted } = useNet()
  const voice = useVoice()
  if (!lobby) return null
  const me = lobby.players.find((p) => p.id === myId)
  const far = (id: string) => {
    const r = remotePoses.get(id)
    return r ? Math.hypot(r.pose[r.pose[8] ? 9 : 0] - myPose[myPose[8] ? 9 : 0], r.pose[r.pose[8] ? 11 : 2] - myPose[myPose[8] ? 11 : 2]) : Infinity
  }
  return (
    <div className="shop jobs">
      <h3>{lobby.open ? `Public world ${lobby.code}` : `Room ${lobby.code}`} <small>{lobby.players.filter((p) => p.connected).length} riding</small></h3>
      <label className="tick"><input type="checkbox" checked={voice.on} onChange={(e) => (e.target.checked ? startVoice() : stopVoice())} /> Voice chat {voice.on && <small>{voice.talking} connected</small>}</label>
      {voice.on && (
        <select value={voice.mode} onChange={(e) => useVoice.setState({ mode: e.target.value as 'nearby' | 'group' })}>
          <option value="nearby">Hear riders near me</option>
          <option value="group">Hear my group anywhere</option>
        </select>
      )}
      {voice.error && <p>{voice.error}</p>}
      {me?.group && (
        <>
          <label>Group destination
            <select value={lobby.dests[me.group] ?? ''} onChange={(e) => send('dest', { place: e.target.value })}>
              <option value="">None</option>
              {DESTINATIONS.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
            </select>
          </label>
          <button onClick={() => send('leave-group')}>Leave the group</button>
        </>
      )}
      <ul>
        {lobby.players.filter((p) => p.id !== myId && p.connected).map((p) => (
          <li key={p.id}>
            <b>{p.name}</b> <small>{p.group && p.group === me?.group ? 'in your group · ' : ''}{Number.isFinite(far(p.id)) ? `${Math.round(far(p.id))} m` : ''}</small>{' '}
            {(!p.group || p.group !== me?.group) && <button disabled={far(p.id) > INVITE_REACH} title={far(p.id) > INVITE_REACH ? `Get within ${INVITE_REACH} m` : ''} onClick={() => send('invite', { to: p.id })}>Invite</button>}
            <button onClick={() => useNet.setState({ muted: muted.includes(p.id) ? muted.filter((m) => m !== p.id) : [...muted, p.id] })}>{muted.includes(p.id) ? 'Unmute' : 'Mute'}</button>
          </li>
        ))}
      </ul>
      {lobby.players.filter((p) => p.connected).length < 2 && <p>Nobody else is here yet.{lobby.open && ' Friends in this world see the same world number.'}</p>}
      <button onClick={() => useUi.setState({ panel: null })}>Close</button>
    </div>
  )
}

export function Invite() {
  const invite = useNet((s) => s.invite)
  if (!invite) return null
  const answer = (yes: boolean) => {
    if (yes) send('accept', { from: invite.from })
    useNet.setState({ invite: null })
  }
  return (
    <div className="invitation">
      <b>{invite.name}</b> invites you to ride together.
      <button onClick={(e) => { e.currentTarget.blur(); answer(true) }}>Join</button>
      <button onClick={(e) => { e.currentTarget.blur(); answer(false) }}>No thanks</button>
    </div>
  )
}

// The riders' group chat on the phone: notices about the journey, messages, and the plan.
import { useState } from 'react'
import { send, useNet } from '../net/client'
import { DESTINATIONS } from '../shared/destinations'
import { act, useJourney, useNotices } from '../state/journey'
import { useSettings, useUi } from '../state/store'
import { NepalMap } from './NepalMap'

const nameOf = (id: string) => DESTINATIONS.find((d) => d.id === id)?.name ?? id
const close = () => useUi.setState({ panel: null })

function Plan() {
  const home = useSettings((s) => s.home)
  const [meet, setMeet] = useState(home)
  const [dest, setDest] = useState(home === 'd:kaski' ? 'd:kathmandu' : 'd:kaski')
  const pick = (end: 'from' | 'to', id: string) => {
    if (end === 'from') { setMeet(id); if (id === dest) setDest(meet) } else { setDest(id); if (id === meet) setMeet(dest) }
  }
  return (
    <>
      <p>Where shall we meet, and where shall we go?</p>
      <NepalMap from={meet} to={dest} disabled={false} onPick={pick} labels={['Meet at', 'Ride to']} />
      <button className="primary" onClick={() => { act({ type: 'plan', meet, dest }); close() }}>Send plan: meet at {nameOf(meet)}, ride to {nameOf(dest)}</button>
    </>
  )
}

function Decide() {
  const { meet, dest } = useJourney()
  const choices = DESTINATIONS.filter((d) => d.id !== dest)
  const [next, setNext] = useState(choices.find((d) => d.id !== meet)!.id)
  return (
    <>
      <p>You slept in {nameOf(dest)}. What now?</p>
      <button className="primary" onClick={() => { act({ type: 'return' }); close() }}>Ride home by way of {nameOf(meet)}</button>
      <div className="row">
        <select className="grow" value={next} onChange={(e) => setNext(e.target.value)}>{choices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <button onClick={() => { act({ type: 'extend', dest: next }); close() }}>Extend the journey</button>
      </div>
    </>
  )
}

function Itinerary() {
  const { stage, stops, next } = useJourney()
  if (stage === 'home') return <p>Everyone is nearly home. Follow the mark to your own door.</p>
  return (
    <ol className="itinerary">
      {stops.map((s, i) => (
        <li key={s.place + i} className={i < next || stage === 'stay' ? 'done' : i === next ? 'now' : ''}>
          {s.kind === 'meet' ? '☕ Meet' : s.kind === 'destination' ? '🏁 Destination' : '⛺ Checkpoint'} · {s.name}
        </li>
      ))}
    </ol>
  )
}

export function Phone() {
  const stage = useJourney((s) => s.stage)
  const chat = useNet((s) => s.chat)
  const notices = useNotices((s) => s.list)
  const solo = useUi((s) => s.solo)
  const [text, setText] = useState('')
  const messages = [...notices.map((n) => ({ at: n.at, name: '', text: n.text })), ...(solo ? [] : chat)].sort((a, b) => a.at - b.at).slice(-6)
  return (
    <>
      <h2>📱 Ride gang</h2>
      <div className="thread">
        {messages.map((m) => <p key={m.at + m.text} className={m.name ? '' : 'system'}>{m.name && <b>{m.name} </b>}{m.text}</p>)}
      </div>
      {!solo && (
        <input value={text} maxLength={140} placeholder="Message the group, then Enter" onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && text.trim()) { send('chat', text); setText('') }
            if (e.key === 'Escape') close()
          }} />
      )}
      {stage === 'plan' ? <Plan /> : stage === 'decide' ? <Decide /> : <Itinerary />}
    </>
  )
}

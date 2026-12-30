// The riders' group chat on the phone: notices about the journey, messages, and the plan.
import { useState } from 'react'
import { send, useNet } from '../net/client'
import { CHOICES, START, VALLEY_ONLY } from '../shared/destinations'
import { act, useJourney, useNotices } from '../state/journey'
import { useUi } from '../state/store'
import { NepalMap } from './NepalMap'
import { PlaceMap } from './PlaceMap'

const nameOf = (id: string) => CHOICES.find((d) => d.id === id)?.name ?? id
const close = () => useUi.setState({ panel: null })

function Plan() {
  const [meet, setMeet] = useState(VALLEY_ONLY ? START : 'd:kathmandu')
  const [dest, setDest] = useState(VALLEY_ONLY ? 'v:boudha' : 'd:kaski')
  const pick = (end: 'from' | 'to', id: string) => {
    if (end === 'from') { setMeet(id); if (id === dest) setDest(meet) } else { setDest(id); if (id === meet) setMeet(dest) }
  }
  return (
    <>
      {VALLEY_ONLY ? <PlaceMap from={meet} to={dest} onPick={pick} /> : <NepalMap from={meet} to={dest} disabled={false} onPick={pick} labels={['Meet at', 'Ride to']} />}
      <button className="primary" onClick={() => { act({ type: 'plan', meet, dest }); close() }}>Ride to {nameOf(dest)}</button>
    </>
  )
}

function Decide() {
  const { meet, dest } = useJourney()
  const choices = CHOICES.filter((d) => d.id !== dest)
  const [next, setNext] = useState(choices.find((d) => d.id !== meet)!.id)
  return (
    <>
      <p>You slept at {nameOf(dest)}. What now?</p>
      <button className="primary" onClick={() => { act({ type: 'return' }); close() }}>Ride back to {nameOf(meet)}</button>
      <div className="row">
        <select className="grow" value={next} onChange={(e) => setNext(e.target.value)}>{choices.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        <button onClick={() => { act({ type: 'extend', dest: next }); close() }}>Extend the journey</button>
      </div>
    </>
  )
}

function Itinerary() {
  const { stage, stops, next } = useJourney()
  return (
    <ol className="itinerary">
      {stops.map((s, i) => (
        <li key={s.place + i} className={i < next || stage === 'stay' ? 'done' : i === next ? 'now' : ''}>
          {s.kind === 'meet' ? 'Meet' : s.kind === 'destination' ? 'Destination' : 'Checkpoint'} · {s.name}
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
      <h2>Plan the ride</h2>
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

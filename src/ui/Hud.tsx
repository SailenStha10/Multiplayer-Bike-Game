import { useEffect, useState } from 'react'
import { send, useNet } from '../net/client'
import { MISSIONS } from '../shared/missions'
import { useMission, useSettings, useUi } from '../state/store'
import { Invite, RidersPanel } from './RidersPanel'
import { useControls } from '../state/controls'
import { useActivity } from '../state/progress'
import { Jobs } from './Jobs'
import { ControlBar } from './ControlBar'
import { Icon } from './Icon'
import { JourneyHud, PhoneButton, Toast } from './JourneyHud'
import { Riders } from './Riders'
import { useArrival } from './Arrival'
import { Menu } from './Menu'
import { Locality } from './Locality'
import { MiniMap } from './MiniMap'
import { Speedo } from './Speedo'
import { Subtitles } from './Subtitles'
import { isOpen } from '../world/map'
import { Close, Panels, Wallet } from './Trip'

function Mission() {
  const { id, progress, done, detail } = useMission()
  const mission = MISSIONS.find((m) => m.id === id)
  if (!mission || id === 'none') return null
  return (
    <div className={`mission ${done ? 'done' : ''}`}>
      <b>{mission.name}</b>
      <div className="bar"><div style={{ width: `${progress * 100}%` }} /></div>
      <small>{detail || mission.goal}</small>
    </div>
  )
}

function Chat() {
  const chat = useNet((s) => s.chat)
  const chatting = useUi((s) => s.chatting)
  const [text, setText] = useState('')
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 1000); return () => clearInterval(t) }, [])
  const stop = () => { setText(''); useUi.setState({ chatting: false }) }
  return (
    <div className="chat">
      {chat.filter((c) => chatting || Date.now() - c.at < 9000).map((c) => <p key={c.at + c.name + c.text}><b>{c.name}</b> {c.text}</p>)}
      {chatting && (
        <input autoFocus value={text} maxLength={140} placeholder="Say something, then Enter" onChange={(e) => setText(e.target.value)} onBlur={stop}
          onKeyDown={(e) => {
            if (e.key === 'Enter') { if (text.trim()) send('chat', text); stop() }
            if (e.key === 'Escape') stop()
          }} />
      )}
    </div>
  )
}

export function Hud() {
  const { menu, solo, worldReady, panel, arriving } = useUi()
  const online = useNet((s) => s.online)
  useArrival()
  const open = useSettings((s) => isOpen(s.from))
  // Jobs and switches belong to one ride.
  useEffect(() => () => { useActivity.setState({ now: null }); useControls.setState({ engine: true, lamp: 0, indicator: 0 }) }, [])
  return (
    <>
      <div className="rail">
        <div className="railbuttons">
          <button className="menubutton" onClick={(e) => { e.currentTarget.blur(); useUi.setState({ menu: true }) }} aria-label="Menu" title="Menu (Esc)"><Icon name="menu" /></button>
          {open && <PhoneButton />}
          {open && <button className="menubutton" onClick={(e) => { e.currentTarget.blur(); useUi.setState({ panel: panel === 'jobs' ? null : 'jobs' }) }} aria-label="Jobs" title="Jobs (J)"><Icon name="star" /></button>}
          {!solo && <button className="menubutton" onClick={(e) => { e.currentTarget.blur(); useUi.setState({ panel: panel === 'riders' ? null : 'riders' }) }} aria-label="Riders" title="Riders (O)"><Icon name="riders" /></button>}
        </div>
        <Mission />
        <div id="turn" />
        {open && <JourneyHud />}
        {!solo && <Riders />}
      </div>
      <MiniMap />
      <Locality />
      <Speedo />
      <ControlBar />
      <Wallet />
      <Panels />
      {(panel === 'jobs' || (panel === 'riders' && !solo)) && <div className="overlay clear"><div className="card shop"><Close />{panel === 'jobs' ? <Jobs /> : <RidersPanel />}</div></div>}
      {!solo && <Invite />}
      <Toast />
      <Subtitles />
      {!solo && <Chat />}
      {!online && <div className="banner">Connection lost. Reconnecting…</div>}
      {!worldReady && !arriving && <div className="banner">Building the road ahead…</div>}
      {menu && <Menu />}
    </>
  )
}

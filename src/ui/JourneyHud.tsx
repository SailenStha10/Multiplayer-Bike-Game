// The next stop, who has reached it, and the phone's notifications.
import { useEffect, useState } from 'react'
import { useNet } from '../net/client'
import { useJourney, useNotices } from '../state/journey'
import { useUi } from '../state/store'
import { Icon } from './Icon'

export function PhoneButton() {
  const notices = useNotices((s) => s.list)
  const chat = useNet((s) => s.chat)
  const panel = useUi((s) => s.panel)
  const [seen, setSeen] = useState(0)
  const latest = Math.max(notices[notices.length - 1]?.at ?? 0, chat[chat.length - 1]?.at ?? 0)
  useEffect(() => { if (panel === 'phone') setSeen(latest) }, [panel, latest])
  return (
    <button className="phonebutton" aria-label="Group chat" title="Group chat (P)" onClick={(e) => { e.currentTarget.blur(); useUi.setState({ panel: panel === 'phone' ? null : 'phone' }) }}>
      <Icon name="chat" />{latest > seen && <i />}
    </button>
  )
}

/** The latest news of the ride, for a few seconds. */
export function Toast() {
  const notices = useNotices((s) => s.list)
  const away = useUi((s) => s.panel === 'phone' || !!s.arriving || s.menu || s.bigMap)
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])
  const notice = notices[notices.length - 1]
  return notice && now - notice.at < 9000 && !away ? <div className="toast" key={notice.at}>{notice.text}</div> : null
}

/** In a group: who the next stop is waiting for. */
export function JourneyHud() {
  const j = useJourney()
  const solo = useUi((s) => s.solo)
  const players = useNet((s) => s.lobby?.players)
  const here = players?.filter((p) => p.connected) ?? []
  const waiting = here.filter((p) => !j.arrived.includes(p.id))
  if (solo || !j.arrived.length || (j.stage !== 'meet' && j.stage !== 'ride')) return null
  return <div className="nextstop"><b>{here.length - waiting.length} of {here.length} are there</b><span>Waiting for {waiting.map((p) => p.name).join(', ')}</span></div>
}

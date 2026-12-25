// The next stop, who has reached it, and the phone's notifications.
import { useEffect, useState } from 'react'
import { useNet } from '../net/client'
import { useJourney, useNotices } from '../state/journey'
import { useHud, useUi } from '../state/store'
import { currentTarget } from '../state/target'
import { Icon } from './Icon'

export function PhoneButton() {
  const notices = useNotices((s) => s.list)
  const chat = useNet((s) => s.chat)
  const panel = useUi((s) => s.panel)
  const [seen, setSeen] = useState(0)
  const latest = Math.max(notices[notices.length - 1]?.at ?? 0, chat[chat.length - 1]?.at ?? 0)
  useEffect(() => { if (panel === 'phone') setSeen(latest) }, [panel, latest])
  return (
    <button className="phonebutton" title="Group chat (P)" onClick={(e) => { e.currentTarget.blur(); useUi.setState({ panel: panel === 'phone' ? null : 'phone' }) }}>
      <Icon name="chat" />Chat{latest > seen && <i />}
    </button>
  )
}

export function JourneyHud() {
  const j = useJourney()
  const notices = useNotices((s) => s.list)
  const { solo, panel } = useUi()
  const players = useNet((s) => s.lobby?.players)
  const { x, z } = useHud()
  const [now, setNow] = useState(Date.now())
  useEffect(() => { const t = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(t) }, [])

  const notice = notices[notices.length - 1]
  const target = currentTarget()
  const riding = j.stage === 'meet' || j.stage === 'ride' || j.stage === 'home'
  const metres = target ? Math.hypot(target.x - x, target.z - z) : 0
  const away = metres > 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres / 5) * 5} m`
  const here = players?.filter((p) => p.connected) ?? []
  const waiting = here.filter((p) => !j.arrived.includes(p.id))

  return (
    <>
      {notice && now - notice.at < 8000 && panel !== 'phone' && (
        <div className="toast"><b>📱 Ride gang</b>{notice.text}</div>
      )}
      {riding && target && !panel && (
        <div className="nextstop">
          <b>Next stop · {target.title}</b>
          <span>
            {away}
            {!solo && j.stage !== 'home' && j.arrived.length > 0 && ` · ${here.length - waiting.length} of ${here.length} there, waiting for ${waiting.map((p) => p.name).join(', ')}`}
          </span>
        </div>
      )}
    </>
  )
}

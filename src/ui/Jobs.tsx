// Story, deliveries, time trials, challenges, badges and leaderboards.
import { useEffect, useState } from 'react'
import { send, useNet } from '../net/client'
import { ACHIEVEMENTS, dailyFor, dayNumber, levelOf, STORY, weeklyFor, weekNumber, xpFor, type Challenge } from '../shared/progress'
import { freeRide, startDelivery, startStory, startTrial, trials } from '../state/activities'
import { useActivity, useProgress } from '../state/progress'
import { useHud, useUi } from '../state/store'

const TABS = ['Ride', 'Challenges', 'Badges', 'Leaders'] as const

export function Jobs() {
  const [tab, setTab] = useState<(typeof TABS)[number]>('Ride')
  const p = useProgress()
  const now = useActivity((s) => s.now)
  const boards = useNet((s) => s.boards)
  const solo = useUi((s) => s.solo)
  const level = levelOf(p.xp)
  const close = () => useUi.setState({ panel: null })
  useEffect(() => { if (tab === 'Leaders') send('boards') }, [tab])
  const challenge = (c: Challenge) => {
    const done = p.claimed.includes(c.id)
    const count = done ? c.target : Math.min(c.target, p.counted[c.id] ?? 0)
    return <li key={c.id}>{done ? '✓ ' : ''}{c.name} <small>{Math.floor(count * 10) / 10} / {c.target} · +{c.xp} XP, {c.coins} coins</small></li>
  }
  const list = trials()
  return (
    <div className="shop jobs">
      <h3>Level {level} <small>{p.xp} XP (next at {xpFor(level + 1)}) · {p.coins} coins</small></h3>
      <nav>{TABS.map((t) => <button key={t} className={t === tab ? 'on' : ''} onClick={() => setTab(t)}>{t}</button>)}</nav>
      {tab === 'Ride' && (
        <>
          <button className={now ? '' : 'on'} onClick={() => { freeRide(); close() }}>Free ride · no objectives</button>
          <button onClick={() => { startStory(); close() }}>Story · {STORY[p.chapter % STORY.length].title}</button>
          <button onClick={() => { const { x, z } = useHud.getState(); startDelivery(x, z); close() }}>Delivery · carry a parcel to a nearby town</button>
          <p>Time trials</p>
          {list.map((t) => <button key={t.id} onClick={() => { startTrial(t.id); close() }}>{t.name} <small>par {t.par} s{p.best[t.id] ? ` · your best ${p.best[t.id]} s` : ''}</small></button>)}
        </>
      )}
      {tab === 'Challenges' && (
        <>
          <p>Today</p><ul>{dailyFor(dayNumber(Date.now())).map(challenge)}</ul>
          <p>This week</p><ul>{weeklyFor(weekNumber(Date.now())).map(challenge)}</ul>
        </>
      )}
      {tab === 'Badges' && <ul>{ACHIEVEMENTS.map((a) => <li key={a.id} className={p.earned.includes(a.id) ? 'done' : ''}>{p.earned.includes(a.id) ? '🏅 ' : '○ '}{a.name} <small>{a.goal}</small></li>)}</ul>}
      {tab === 'Leaders' && (
        solo ? <p>Join a room or the public world to compare with other riders. Your own best times are on the Ride tab.</p>
          : Object.keys(boards).length === 0 ? <p>No scores on this server yet.</p>
            : Object.entries(boards).map(([board, rows]) => (
              <div key={board}>
                <p>{board === 'level' ? 'Highest level' : list.find((t) => t.id === board)?.name ?? board}</p>
                <ol>{rows.map((r) => <li key={r.name}>{r.name} <small>{r.value}{board === 'level' ? '' : ' s'}</small></li>)}</ol>
              </div>
            ))
      )}
      <button onClick={close}>Close</button>
    </div>
  )
}

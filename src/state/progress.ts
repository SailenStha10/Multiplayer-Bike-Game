// The player's own record: XP, coins, stats, challenges, unlocks and the job in hand.
// Kept in the browser, like the other solo settings.
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { ACHIEVEMENTS, dailyFor, dayNumber, levelOf, NO_STATS, PEAKS, weeklyFor, weekNumber, type Point, type Stat, type Stats } from '../shared/progress'
import { notify } from './journey'

interface Progress {
  xp: number
  coins: number
  stats: Stats
  earned: string[]
  /** Progress on the current day's and week's challenges */
  day: number
  week: number
  counted: Record<string, number>
  claimed: string[]
  visited: string[]
  bought: string[]
  chapter: number
  /** Fastest seconds for each time trial */
  best: Record<string, number>
}

export const useProgress = create<Progress>()(
  persist((): Progress => ({ xp: 0, coins: 0, stats: { ...NO_STATS }, earned: [], day: 0, week: 0, counted: {}, claimed: [], visited: [], bought: [], chapter: 0, best: {} }), {
    name: 'chunari-progress-v1',
    // A record saved before a stat existed starts that stat from nothing.
    merge: (saved, fresh) => { const s = (saved ?? {}) as Partial<Progress>; return { ...fresh, ...s, stats: { ...NO_STATS, ...s.stats } } },
  }),
)

export function reward(xp: number, coins: number) {
  const before = levelOf(useProgress.getState().xp)
  useProgress.setState((s) => ({ xp: s.xp + xp, coins: s.coins + coins }))
  const after = levelOf(useProgress.getState().xp)
  if (after > before) notify(`Level ${after}! New parts may be unlocked in the garage.`)
}

/** Note that something happened, and pay out whatever that completes. */
export function record(stat: Stat, amount: number) {
  if (!(amount > 0)) return
  const s = useProgress.getState()
  const day = dayNumber(Date.now()), week = weekNumber(Date.now())
  let counted = s.counted, claimed = s.claimed
  // Yesterday's challenges are thrown away with their counts.
  if (s.day !== day || s.week !== week) {
    const keep = (id: string) => (id.startsWith('w-') ? s.week === week : s.day === day)
    counted = Object.fromEntries(Object.entries(counted).filter(([id]) => keep(id)))
    claimed = claimed.filter(keep)
  }
  const stats = { ...s.stats, [stat]: PEAKS.includes(stat) ? Math.max(s.stats[stat], amount) : s.stats[stat] + amount }
  counted = { ...counted }
  claimed = [...claimed]
  let xp = 0, coins = 0
  for (const c of [...dailyFor(day), ...weeklyFor(week)]) {
    if (c.stat !== stat || claimed.includes(c.id)) continue
    counted[c.id] = (counted[c.id] ?? 0) + amount
    if (counted[c.id] >= c.target) { claimed.push(c.id); xp += c.xp; coins += c.coins; notify(`Challenge done: ${c.name} (+${c.xp} XP, +${c.coins} coins)`) }
  }
  const earned = [...s.earned]
  for (const a of ACHIEVEMENTS) {
    if (earned.includes(a.id) || stats[a.stat] < a.target) continue
    earned.push(a.id)
    xp += a.xp
    coins += Math.round(a.xp / 2)
    notify(`Badge unlocked: ${a.name}`)
  }
  useProgress.setState({ stats, counted, claimed, day, week, earned })
  if (xp) reward(xp, coins)
}

export function visit(town: string) {
  const { visited } = useProgress.getState()
  if (visited.includes(town)) return
  useProgress.setState({ visited: [...visited, town] })
  record('towns', visited.length + 1)
  reward(20, 10)
}

export type Activity =
  | { type: 'delivery'; goal: Point; pay: number; damage: number }
  | { type: 'trial'; id: string; name: string; start: Point; goal: Point; par: number; startedAt: number }
  | { type: 'story'; chapter: number; goal: Point }

export const useActivity = create(() => ({ now: null as Activity | null }))
export const activityPoint = () => {
  const a = useActivity.getState().now
  if (!a) return null
  if (a.type === 'trial' && !a.startedAt) return { ...a.start, title: `Start line, ${a.name}` }
  return { ...a.goal, title: a.type === 'delivery' ? `Deliver to ${a.goal.name}` : a.type === 'trial' ? `Finish, ${a.name}` : a.goal.name }
}

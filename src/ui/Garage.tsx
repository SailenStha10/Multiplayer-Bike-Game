// The garage: paint, pipes, stickers, wheels and bolt-on parts, and how the bike changes gear.
// Every choice shows at once on the bike itself.
import { useEffect, useState } from 'react'
import { DECALS, decodeCustom, encodeCustom, EXHAUSTS, PAINTS, RIMS, STOCK, TYRES, type Custom } from '../config/custom'
import { send } from '../net/client'
import { levelOf, UNLOCKS } from '../shared/progress'
import { useProgress } from '../state/progress'
import { useSettings } from '../state/store'
import { stage } from '../world/Showroom'
import { Icon } from './Icon'
import { Choice } from './Pickers'

const CHOICES = { paint: ['Paint', PAINTS], exhaust: ['Exhaust', EXHAUSTS], decal: ['Stickers', DECALS], rim: ['Rims', RIMS], tyre: ['Tyres', TYRES] } as const
const PARTS = [['guard', 'Crash guards'], ['mirrors', 'Bar-end mirrors'], ['lamps', 'Extra lights'], ['box', 'Top box']] as const
const TABS = [['paint', 'Paint'], ['decal', 'Stickers'], ['rim', 'Rims'], ['tyre', 'Tyres'], ['exhaust', 'Exhaust'], ['parts', 'Parts'], ['setup', 'Gears']] as const
type Tab = (typeof TABS)[number][0]

export function Garage() {
  const custom = decodeCustom(useSettings((s) => s.style))
  const manual = useSettings((s) => s.manual)
  const { xp, coins, bought } = useProgress()
  const [tab, setTab] = useState<Tab>('paint')
  const level = levelOf(xp)
  // The home scene's camera moves in on whatever is being changed.
  useEffect(() => { stage.closeup = tab; return () => { stage.closeup = '' } }, [tab])

  const set = (part: Partial<Custom>) => {
    const style = encodeCustom({ ...custom, ...part })
    useSettings.setState({ style })
    send('profile', { style })
  }
  const lockOn = (id: string) => (UNLOCKS[id] && level < UNLOCKS[id].level && !bought.includes(id) ? UNLOCKS[id] : null)
  /** Picking a locked part buys it, if there are coins enough. */
  const pick = (key: string, value: string) => {
    const id = `${key}:${value}`, lock = lockOn(id)
    if (lock) {
      if (coins < lock.coins) return
      useProgress.setState({ coins: coins - lock.coins, bought: [...bought, id] })
    }
    set({ [key]: value })
  }

  return (
    <div className="garage">
      <nav aria-label="Parts of the bike">{TABS.map(([id, name]) => <button key={id} aria-pressed={id === tab} onClick={() => setTab(id)}>{name}</button>)}</nav>
      {tab === 'parts' && (
        <div className="options">{PARTS.map(([key, label]) => <button key={key} role="switch" aria-checked={custom[key]} onClick={() => set({ [key]: !custom[key] })}><i className="toggle" />{label}</button>)}</div>
      )}
      {tab === 'setup' && (
        <>
          <Choice label="Gearbox" options={[[false, 'Automatic'], [true, 'Manual']] as const} value={manual} onPick={(v) => useSettings.setState({ manual: v })} />
          <p className="hint">{manual ? 'Change up with Q and down with Z.' : 'The bike changes gear by itself.'}</p>
        </>
      )}
      {tab !== 'parts' && tab !== 'setup' && (
        <div className="options">
          {CHOICES[tab][1].map(([id, name]) => {
            const lock = lockOn(`${tab}:${id}`), color = tab === 'paint' || tab === 'rim'
            return (
              <button key={id} aria-pressed={custom[tab] === id} disabled={!!lock && coins < lock.coins} onClick={() => pick(tab, id)}>
                {color && <i className="dot" style={id ? { background: id } : undefined} />}
                {name}
                {lock && <small><Icon name="lock" size={13} />Level {lock.level} or {lock.coins} coins</small>}
              </button>
            )
          })}
        </div>
      )}
      <button className="plain" onClick={() => set(STOCK)}>Back to factory look</button>
    </div>
  )
}

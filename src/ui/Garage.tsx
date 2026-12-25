// Doing up the bike: paint, pipes, stickers, wheels and bolt-on parts.
import { DECALS, decodeCustom, encodeCustom, EXHAUSTS, PAINTS, RIMS, TYRES, type Custom } from '../config/custom'
import { send } from '../net/client'
import { levelOf, UNLOCKS } from '../shared/progress'
import { useProgress } from '../state/progress'
import { useSettings } from '../state/store'

const CHOICES = [['paint', 'Paint', PAINTS], ['exhaust', 'Exhaust', EXHAUSTS], ['decal', 'Stickers', DECALS], ['rim', 'Rims', RIMS], ['tyre', 'Tyres', TYRES]] as const
const PARTS = [['guard', 'Crash guards'], ['mirrors', 'Bar-end mirrors'], ['lamps', 'Extra lights'], ['box', 'Top box']] as const

export function Garage() {
  const custom = decodeCustom(useSettings((s) => s.style))
  const { xp, coins, bought } = useProgress()
  const level = levelOf(xp)
  const locked = (key: string) => !!UNLOCKS[key] && level < UNLOCKS[key].level && !bought.includes(key)
  /** Picking a locked part buys it, if there are coins enough. */
  const pick = (key: string, value: string) => {
    const id = `${key}:${value}`
    if (locked(id)) {
      const { coins: price } = UNLOCKS[id]
      if (coins < price) return
      useProgress.setState({ coins: coins - price, bought: [...bought, id] })
    }
    set({ [key]: value })
  }
  const set = (part: Partial<Custom>) => {
    const style = encodeCustom({ ...custom, ...part })
    useSettings.setState({ style })
    send('profile', { style })
  }
  return (
    <fieldset className="garage">
      <legend>Customise your bike · level {level}, {coins} coins</legend>
      {CHOICES.map(([key, label, options]) => (
        <label key={key}>{label}
          <select value={custom[key]} onChange={(e) => pick(key, e.target.value)}>
            {options.map(([id, name]) => {
              const lock = locked(`${key}:${id}`) ? UNLOCKS[`${key}:${id}`] : null
              return <option key={id} value={id} disabled={!!lock && coins < lock.coins}>{name}{lock ? ` · 🔒 level ${lock.level} or ${lock.coins} coins` : ''}</option>
            })}
          </select>
        </label>
      ))}
      {PARTS.map(([key, label]) => (
        <label key={key} className="tick"><input type="checkbox" checked={custom[key]} onChange={(e) => set({ [key]: e.target.checked })} />{label}</label>
      ))}
    </fieldset>
  )
}

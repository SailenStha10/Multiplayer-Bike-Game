// The opening screen: views of the valley taken in the game itself, shown while the map loads.
// Everything that moves here is plain CSS, so it stays smooth while the browser is busy building.
import { useEffect, useRef, useState } from 'react'
import { useUi } from '../state/store'

const SHOTS = [
  { file: 'boudha', place: 'Boudhanath' },
  { file: 'basantapur', place: 'Basantapur' },
  { file: 'swayambhu', place: 'Swayambhunath' },
]

export const Wordmark = () => (
  <div className="wordmark">
    <span lang="ne">चुनरी चुनरी</span>
    <h1>Chunari<br />Chunari</h1>
    <b>Group Ride</b>
  </div>
)

export function Title({ done }: { done: number }) {
  const [leaving, setLeaving] = useState(false)
  const ready = done >= 1
  const go = useRef(() => {})
  go.current = () => ready && setLeaving(true)

  useEffect(() => {
    const press = (e: Event) => {
      if (e instanceof KeyboardEvent && (e.repeat || ['Tab', 'Shift', 'Control', 'Alt', 'Meta'].includes(e.key))) return
      go.current()
    }
    addEventListener('keydown', press)
    addEventListener('pointerup', press)
    const pads = setInterval(() => { if (navigator.getGamepads?.().some((p) => p?.buttons.some((b) => b.pressed))) go.current() }, 100)
    return () => { removeEventListener('keydown', press); removeEventListener('pointerup', press); clearInterval(pads) }
  }, [])

  useEffect(() => {
    if (!leaving) return
    const t = setTimeout(() => useUi.setState({ title: false }), 650)
    return () => clearTimeout(t)
  }, [leaving])

  return (
    <div className={leaving ? 'title leaving' : 'title'}>
      {SHOTS.map((s, i) => (
        <figure key={s.file} style={{ animationDelay: `${i * 7 - 1}s` }}>
          <img src={`/title/${s.file}.webp`} alt="" style={{ animationDelay: `${i * 7 - 1}s` }} />
          <figcaption>{s.place}</figcaption>
        </figure>
      ))}
      <Wordmark />
      <div className="opening" role="status">
        {ready ? <button className="begin" autoFocus>Press any key to start</button> : (
          <>
            <span>{done < 0.75 ? 'Loading Nepal' : 'Building the streets of Kathmandu'}</span>
            <div className="bar"><i style={{ transform: `scaleX(${0.06 + done * 0.94})` }} /></div>
          </>
        )}
      </div>
    </div>
  )
}

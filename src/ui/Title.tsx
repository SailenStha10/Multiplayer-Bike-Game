// The opening screen, and the shorter one shown while the streets round a new place are laid.
// Everything that moves here is a CSS transform, so it stays smooth while the browser is busy building.
import { useEffect, useRef, useState } from 'react'
import { useUi } from '../state/store'

const SHOTS = [
  { file: 'boudha', place: 'Boudhanath' },
  { file: 'basantapur', place: 'Basantapur' },
  { file: 'swayambhu', place: 'Swayambhunath' },
]
/** What is being done, by how much is done */
const STEPS: [number, string][] = [[0.25, 'Unfolding the map'], [0.5, 'Waking the riders'], [0.75, 'Warming up the engines'], [1, 'Laying the streets of Kathmandu']]

export const Wordmark = () => (
  <div className="wordmark">
    <h1><span>Chunari</span><span>Chunari</span></h1>
    <b>Group Ride</b>
  </div>
)

/** The road along the bottom: a rider goes along it as far as the loading has come. */
const Road = ({ at, rolling }: { at: number; rolling: boolean }) => (
  <div className={rolling ? 'road rolling' : 'road'} aria-hidden>
    <i style={{ transform: `scaleX(${at})` }} />
    <div style={{ transform: `translateX(${at * 100}%)` }}><img src="/title/rider.webp" alt="" /></div>
  </div>
)

export function Title({ done }: { done: number }) {
  const [leaving, setLeaving] = useState(false)
  const ready = done >= 1
  const go = useRef(() => {})
  go.current = () => ready && setLeaving(true)
  const says = ready ? '' : STEPS.find(([until]) => done < until)![1]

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
    const t = setTimeout(() => useUi.setState({ title: false }), 700)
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
      {/* The last stretch takes longest, so the rider keeps creeping along it. */}
      <Road at={leaving ? 1.15 : ready ? 1 : done >= 0.75 ? 0.92 : 0.04 + done * 0.9} rolling={!ready || leaving} />
      <div className="opening" role="status">
        {ready ? <button className="begin" autoFocus>Press any key to start</button> : <span key={says}>{says}</span>}
      </div>
    </div>
  )
}

/** Between the home screen and the ride, and after choosing to start from another place. */
export function Arriving() {
  const place = useUi((s) => s.arriving), ready = useUi((s) => s.worldReady)
  const [name, setName] = useState(place)
  useEffect(() => { if (place) setName(place) }, [place])
  useEffect(() => {
    if (!ready || !place) return
    const t = setTimeout(() => useUi.setState({ arriving: '' }), 450)
    return () => clearTimeout(t)
  }, [ready, place])
  return (
    <div className={place ? 'arriving on' : 'arriving'} role="status" aria-hidden={!place}>
      <h2>{name}</h2>
      <div className="line"><i /></div>
    </div>
  )
}

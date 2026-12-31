// Every handlebar control as a button on the screen, so nobody has to remember the keys.
import { useEffect, useState, type ReactNode } from 'react'
import { press } from '../input/input'
import { useControls } from '../state/controls'
import { useRoad } from '../state/road'
import { useSettings, useUi } from '../state/store'
import { Icon, type IconName } from './Icon'

/**
 * A button that acts as its key: down while the pointer is down. It never takes keyboard focus,
 * so Space and Enter keep driving the bike.
 */
export function KeyButton({ code, hint, className, title, children }: { code: string; hint: string; className?: string; title?: string; children: ReactNode }) {
  const up = () => press(code, false)
  return (
    <button className={`key ${className ?? ''}`} aria-label={title} onPointerDown={(e) => { e.preventDefault(); press(code, true) }} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}>
      {children}
      <kbd>{hint}</kbd>
    </button>
  )
}

function Control({ code, hint, icon, label, on }: { code: string; hint: string; icon: IconName; label: string; on?: string }) {
  return (
    <KeyButton code={code} hint={hint} className={on} title={`${label} (${hint})`}>
      <Icon name={icon} />
      <span>{label}</span>
    </KeyButton>
  )
}

const KEYS: Record<string, string> = { E: 'KeyE', F: 'KeyF', G: 'KeyG', I: 'KeyI', R: 'KeyR' }

/** The line of choices at the bottom: each "F  Get off" part is a button, the rest is advice. */
function Prompt({ text }: { text: string }) {
  return (
    <div className="prompt">
      {text.split('·').map((part) => {
        const [, key, label] = /^([EFGIR]) {2}(.+)$/.exec(part.trim()) ?? []
        return key ? <KeyButton key={part} code={KEYS[key]} hint={key}>{label}</KeyButton> : <span key={part}>{part.trim()}</span>
      })}
    </div>
  )
}

/** How to give the game the mouse, and for a moment how to get it back. */
function MouseHint() {
  const locked = useUi((s) => s.mouseLocked), quiet = useUi((s) => !!s.panel || s.menu || s.bigMap || s.chatting || !!s.arriving)
  if (quiet || !matchMedia('(pointer: fine)').matches) return null
  return <div key={String(locked)} className="mousehint">{locked ? 'Esc frees the mouse' : 'Click the screen to look around with the mouse'}</div>
}

export function ControlBar() {
  const { engine, lamp, indicator } = useControls()
  const manual = useSettings((s) => s.manual)
  const prompt = useUi((s) => (s.panel ? '' : s.prompt))
  const riding = useUi((s) => s.mode === 'riding'), walking = useUi((s) => s.mode === 'walking')
  const [more, setMore] = useState(false)
  const { warning, warnedAt } = useRoad()
  const [, tick] = useState(0)
  useEffect(() => { const t = setInterval(() => tick((n) => n + 1), 500); return () => clearInterval(t) }, [])
  // A button that goes away while held must not stay held.
  useEffect(() => () => { for (const code of ['KeyB', 'KeyV', 'KeyK', 'KeyU', 'KeyN', 'Space']) press(code, false) }, [more, riding])
  return (
    <div className="controlbar">
      {Date.now() - warnedAt < 4000 && <div className="roadwarning">{warning}</div>}
      {prompt && <Prompt text={prompt} />}
      <MouseHint />
      {more && (
        <div className="tray">
          {riding && <Control code="KeyB" hint="B" icon="wheel" label="Hold: wheelie" />}
          {riding && <Control code="KeyV" hint="V" icon="wheel" label="Hold: stoppie" />}
          {riding && <Control code="KeyK" hint="K" icon="reset" label="Hold: elephant turn" />}
          {riding && <Control code="KeyU" hint="U" icon="wheel" label="Hold: burnout" />}
          {riding && <Control code="KeyN" hint="N" icon="up" label="Hold, let go: hop" />}
          <Control code="Digit5" hint="5" icon="wave" label="Wave" />
          <Control code="Digit6" hint="6" icon="wave" label="Namaste" />
          <Control code="Digit7" hint="7" icon="wave" label="Thumbs up" />
          <Control code="Digit8" hint="8" icon="wave" label="Follow me" />
          {riding && <Control code="KeyF" hint="F" icon="bike" label="Get off" />}
          <Control code="KeyR" hint="R" icon="reset" label="Reset on the bike" />
          {riding && <Control code="KeyT" hint="T" icon="gears" label={manual ? 'Use auto gears' : 'Use manual gears'} />}
        </div>
      )}
      <div className="deck">
        {riding && (
          <>
            <Control code="Comma" hint="," icon="left" label="Left indicator" on={indicator < 0 ? 'blink' : ''} />
            <Control code="KeyI" hint="I" icon="power" label={engine ? 'Engine on' : 'Engine off'} on={engine ? '' : 'off'} />
            <Control code="KeyL" hint="L" icon="lamp" label={['Light auto', 'Low beam', 'High beam'][lamp]} on={lamp ? 'on' : ''} />
            {manual && <Control code="KeyQ" hint="Q" icon="up" label="Gear up" />}
            {manual && <Control code="KeyZ" hint="Z" icon="down" label="Gear down" />}
            <Control code="KeyH" hint="H" icon="horn" label="Horn" />
          </>
        )}
        {walking && <Control code="Space" hint="Space" icon="up" label="Jump" />}
        <Control code="KeyC" hint="C" icon="camera" label="Camera" />
        <button className={`key ${more ? 'on' : ''}`} aria-label="More controls" aria-expanded={more} onPointerDown={(e) => e.preventDefault()} onClick={() => setMore(!more)}>
          <Icon name="more" /><span>More</span>
        </button>
        {riding && <Control code="Period" hint="." icon="right" label="Right indicator" on={indicator > 0 ? 'blink' : ''} />}
      </div>
    </div>
  )
}

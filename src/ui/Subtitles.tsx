import { useSpeech } from '../audio/voice'

export function Subtitles() {
  const lines = useSpeech((s) => s.lines)
  return (
    <div className="subtitles">
      {lines.map((l) => <p key={l.id}><small>{l.who}</small><b>{l.np}</b><span>{l.roman}</span></p>)}
    </div>
  )
}

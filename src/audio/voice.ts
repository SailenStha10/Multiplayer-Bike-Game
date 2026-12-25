// People speaking Nepali: recorded clips (scripts/voice-lines.py), with a subtitle.
import { create } from 'zustand'
import LINES from './lines.json'
import { playClip } from './sound'

export type LineId = keyof typeof LINES
export interface Line { who: string; np: string; roman: string; female: boolean }
export const useSpeech = create(() => ({ lines: [] as (Line & { id: number })[] }))

let count = 0
let queue = Promise.resolve()
let waiting = 0

export const talking = () => waiting > 0

/** Say lines one after another, so a conversation takes turns. `volume` covers distance. */
export function say(ids: LineId[], volume = 1) {
  for (const key of ids) {
    if (waiting > 4) return // too much talk at once helps nobody
    waiting++
    queue = queue.then(async () => {
      const id = ++count
      useSpeech.setState((s) => ({ lines: [...s.lines.slice(-1), { ...LINES[key], id }] }))
      setTimeout(() => useSpeech.setState((s) => ({ lines: s.lines.filter((l) => l.id !== id) })), 4500)
      await playClip(`/voice/${key}.m4a`, volume)
      await new Promise((done) => setTimeout(done, 250))
      waiting--
    })
  }
}

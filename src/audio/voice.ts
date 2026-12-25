// People speaking Nepali: the browser's Nepali voice if there is one, else its Hindi voice reading
// the same Devanagari, with a subtitle either way.
import { create } from 'zustand'
import { useSettings } from '../state/store'

export interface Line { who: string; np: string; roman: string; female?: boolean }
export const useSpeech = create(() => ({ lines: [] as (Line & { id: number })[] }))

let count = 0
let queue = Promise.resolve()
const voice = () => {
  const all = window.speechSynthesis?.getVoices() ?? []
  return all.find((v) => v.lang.startsWith('ne')) ?? all.find((v) => v.lang.startsWith('hi'))
}
window.speechSynthesis?.getVoices() // ask early: the list fills in later

/** Say lines one after another, so a conversation takes turns. */
export function say(...lines: Line[]) {
  for (const line of lines) {
    queue = queue.then(() => new Promise<void>((done) => {
      const id = ++count
      useSpeech.setState((s) => ({ lines: [...s.lines.slice(-1), { ...line, id }] }))
      setTimeout(() => useSpeech.setState((s) => ({ lines: s.lines.filter((l) => l.id !== id) })), 5000)
      const found = voice()
      // Move on even if the browser never reports that it finished.
      const limit = setTimeout(done, 1500 + line.np.length * 90)
      const finish = () => { clearTimeout(limit); setTimeout(done, 200) }
      if (!found || !useSettings.getState().sound) return
      const u = new SpeechSynthesisUtterance(line.np)
      u.voice = found
      u.lang = found.lang
      u.pitch = line.female ? 1.15 : 0.7
      u.rate = 0.95
      u.onend = u.onerror = finish
      window.speechSynthesis.speak(u)
    }))
  }
}

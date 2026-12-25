// What is said when the player talks to someone: each kind of person has their own talk.
import { say, talking, type LineId } from './voice'

const s = (female: boolean) => (female ? 'f' : 'm')
const TOPICS = 6
const next = new Map<boolean, number>()

/** A shopkeeper or pump attendant, according to where they work. */
export function talkAt(kind: string, female: boolean) {
  if (talking()) return
  const who = female ? 'bahini' : 'bhai'
  if (kind === 'petrol') say([`askpetrol_${s(female)}`, `petrol_${who}`])
  else say([`hello_${who}`, `ask_${s(female)}`, kind === 'stall' ? 'menu_stall' : 'menu'])
}
/** Someone out on the street: a different bit of small talk each time. */
export function chat(them: boolean, you: boolean) {
  if (talking()) return
  const topic = next.get(them) ?? Math.floor(Math.random() * TOPICS)
  next.set(them, (topic + 1) % TOPICS)
  say([`talk${topic}_you_${s(you)}` as LineId, `talk${topic}_them_${s(them)}` as LineId])
}
export const order = (dish: string, female: boolean) => say([`order_${dish}_${s(female)}` as LineId, 'coming'])
export const afterwards = (female: boolean) => say(['liked', `thanks_${s(female)}`])
export const filled = () => say(['filled'])

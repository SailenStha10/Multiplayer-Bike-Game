// Everyday talk at restaurants, chiya stalls and pumps.
import { say, type Line } from './voice'

const keeper = (np: string, roman: string): Line => ({ who: 'साहुजी · Shopkeeper', np, roman })
const you = (np: string, roman: string, female?: boolean): Line => ({ who: 'तपाईं · You', np, roman, female })
const pick = <T,>(list: T[]) => list[Math.floor(Math.random() * list.length)]

const DISH: Record<string, [string, string]> = {
  thakali: ['थकाली खाना', 'Thakali khana'], momo: ['मोमो', 'momo'], chowmein: ['चाउमिन', 'chowmein'],
  selroti: ['सेल रोटी', 'sel roti'], lassi: ['लस्सी', 'lassi'], chiya: ['चिया', 'chiya'],
}
const last = new Map<string, number>()
/** At most once a minute for the same place and occasion. */
function fresh(key: string) {
  const now = performance.now()
  if (now - (last.get(key) ?? -1e9) < 60000) return false
  last.set(key, now)
  return true
}

export function welcome(stop: { id: string; kind: string }, female: boolean) {
  if (!fresh(`welcome ${stop.id}`)) return
  const address: [string, string] = female ? ['बहिनी', 'bahini'] : ['भाइ', 'bhai']
  if (stop.kind === 'petrol') say(keeper(`नमस्ते ${address[0]}, कति लिटर हाल्ने?`, `Namaste ${address[1]}, kati litre halne?`))
  else say(
    keeper(`के छ ${address[0]}?`, `K xa ${address[1]}?`),
    stop.kind === 'stall'
      ? keeper('तातो चिया छ, बस्नुस् न!', 'Tato chiya xa, basnus na!')
      : pick([keeper('आउनुस्, आउनुस्! दाइ, तातो मोमो छ!', 'Aaunus, aaunus! Tato momo xa!'), keeper('खाना तयार छ, थकाली सेट पनि छ!', 'Khana tayar xa, Thakali set pani xa!')]),
  )
}
export const ask = (stop: { id: string }, female: boolean) =>
  fresh(`ask ${stop.id}`) && say(you(female ? 'दिदी, के के पाइन्छ?' : 'दाइ, के के पाइन्छ?', female ? 'Didi, ke ke paaincha?' : 'Dai, ke ke paaincha?', female), keeper('मोमो, चाउमिन, थकाली खाना, सबै छ!', 'Momo, chowmein, Thakali khana, sabai xa!'))
export function order(dish: string, female: boolean) {
  const [np, roman] = DISH[dish] ?? ['खाना', 'khana']
  say(you(`दाइ, ${np} छ? एउटा दिनुस् न।`, `Dai, ${roman} xa? Euta dinus na.`, female), keeper(`छ नि! बस्नुस्, अहिले ल्याइदिन्छु।`, 'Xa ni! Basnus, ahile lyaidinchu.'))
}
export const afterwards = (female: boolean) => say(keeper('कस्तो लाग्यो?', 'Kasto lagyo?'), you('एकदम मीठो थियो, धन्यवाद!', 'Ekdam mitho thiyo, dhanyabad!', female))
export const filled = () => say(keeper('भयो, राम्रोसँग जानुहोस् है!', 'Bhayo, ramrosanga januhos hai!'))
export function greet(female: boolean) {
  if (fresh('greet')) say({ ...pick([{ np: 'नमस्ते!', roman: 'Namaste!' }, { np: 'कता जाने हो?', roman: 'Kata jane ho?' }, { np: 'बाइक त दामी रहेछ!', roman: 'Bike ta dami rahechha!' }, { np: 'बिस्तारै जानू है!', roman: 'Bistarai janu hai!' }]), who: 'बटुवा · Passer-by', female })
}

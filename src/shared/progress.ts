// What there is to do and earn: levels, achievements, challenges, time trials, deliveries and the
// story. Pure data and rules; the browser keeps the player's own record of it.
import { inFront } from './journey'
import { CHOICES, VALLEY_ONLY } from './destinations'
import { placeOf, type Region } from './region'

export interface Stats {
  km: number
  topKmh: number
  wheelie: number
  stoppie: number
  /** Full circles of elephant turns */
  spins: number
  hops: number
  gestures: number
  horns: number
  deliveries: number
  trials: number
  chapters: number
  nights: number
  towns: number
  snow: number
}
export const NO_STATS: Stats = { km: 0, topKmh: 0, wheelie: 0, stoppie: 0, spins: 0, hops: 0, gestures: 0, horns: 0, deliveries: 0, trials: 0, chapters: 0, nights: 0, towns: 0, snow: 0 }
export type Stat = keyof Stats
/** These keep the best ever; everything else adds up. */
export const PEAKS: Stat[] = ['topKmh', 'towns']

const EVERY_BADGE: { id: string; name: string; goal: string; stat: Stat; target: number; xp: number }[] = [
  { id: 'first', name: 'Off we go', goal: 'Ride 1 km', stat: 'km', target: 1, xp: 50 },
  { id: 'fifty', name: 'Long hauler', goal: 'Ride 50 km', stat: 'km', target: 50, xp: 300 },
  { id: 'quick', name: 'Wind in the face', goal: 'Reach 100 km/h', stat: 'topKmh', target: 100, xp: 100 },
  { id: 'wheelie', name: 'One wheel wonder', goal: 'Hold wheelies for 5 seconds in all', stat: 'wheelie', target: 5, xp: 150 },
  { id: 'stoppie', name: 'Nose down', goal: 'Hold stoppies for 2 seconds in all', stat: 'stoppie', target: 2, xp: 150 },
  { id: 'elephant', name: 'Elephant turn', goal: 'Spin 5 full circles round the front wheel', stat: 'spins', target: 5, xp: 200 },
  { id: 'hopper', name: 'Bunny hopper', goal: 'Hop the bike 10 times', stat: 'hops', target: 10, xp: 100 },
  { id: 'hello', name: 'Friendly rider', goal: 'Greet with 10 gestures', stat: 'gestures', target: 10, xp: 80 },
  { id: 'horn', name: 'Horn please', goal: 'Sound the horn 20 times', stat: 'horns', target: 20, xp: 50 },
  { id: 'courier', name: 'Courier', goal: 'Finish 5 deliveries', stat: 'deliveries', target: 5, xp: 250 },
  { id: 'racer', name: 'Against the clock', goal: 'Finish 3 time trials', stat: 'trials', target: 3, xp: 200 },
  { id: 'story', name: 'The whole road', goal: 'Finish every story chapter', stat: 'chapters', target: 6, xp: 600 },
  { id: 'nights', name: 'Sleeps anywhere', goal: 'Spend 3 nights in hotels', stat: 'nights', target: 3, xp: 150 },
  { id: 'towns', name: 'Knows everybody', goal: VALLEY_ONLY ? `See ${CHOICES.length} landmarks of the valley` : 'Pass through 15 towns', stat: 'towns', target: 15, xp: 300 },
  { id: 'snow', name: 'Above the snow line', goal: 'Ride 1 km on snow', stat: 'snow', target: 1, xp: 250 },
]

/** The snows are far outside the valley, so that badge waits until the rest of Nepal is open. */
export const ACHIEVEMENTS = EVERY_BADGE.filter((a) => !VALLEY_ONLY || a.stat !== 'snow')

export const levelOf = (xp: number) => 1 + Math.floor(Math.sqrt(xp / 150))
export const xpFor = (level: number) => (level - 1) ** 2 * 150

export interface Challenge { id: string; name: string; stat: Stat; target: number; xp: number; coins: number }
const DAILY: Challenge[] = [
  { id: 'd-km', name: 'Ride 5 km', stat: 'km', target: 5, xp: 80, coins: 60 },
  { id: 'd-del', name: 'Make 1 delivery', stat: 'deliveries', target: 1, xp: 100, coins: 80 },
  { id: 'd-wheel', name: 'Wheelie for 3 seconds', stat: 'wheelie', target: 3, xp: 60, coins: 50 },
  { id: 'd-hello', name: 'Greet 3 times', stat: 'gestures', target: 3, xp: 40, coins: 30 },
  { id: 'd-trial', name: 'Finish 1 time trial', stat: 'trials', target: 1, xp: 90, coins: 70 },
  { id: 'd-stop', name: 'Stoppie for 1 second', stat: 'stoppie', target: 1, xp: 60, coins: 50 },
  { id: 'd-spin', name: 'Elephant turn: 2 full circles', stat: 'spins', target: 2, xp: 60, coins: 50 },
  { id: 'd-hop', name: 'Hop the bike 5 times', stat: 'hops', target: 5, xp: 50, coins: 40 },
]
const WEEKLY: Challenge[] = [
  { id: 'w-km', name: 'Ride 30 km', stat: 'km', target: 30, xp: 400, coins: 300 },
  { id: 'w-del', name: 'Make 7 deliveries', stat: 'deliveries', target: 7, xp: 500, coins: 400 },
  { id: 'w-trial', name: 'Finish 5 time trials', stat: 'trials', target: 5, xp: 450, coins: 350 },
  { id: 'w-night', name: 'Sleep in a hotel twice', stat: 'nights', target: 2, xp: 300, coins: 250 },
]
/** Days since 1970 in Nepal time, so a new day starts at midnight there. */
export const dayNumber = (ms: number) => Math.floor((ms + 345 * 60_000) / 86_400_000)
export const weekNumber = (ms: number) => Math.floor((dayNumber(ms) + 3) / 7)
export const dailyFor = (day: number) => [0, 1, 2].map((i) => DAILY[(day + i * 2) % DAILY.length])
export const weeklyFor = (week: number) => [0, 1].map((i) => WEEKLY[(week + i * 2) % WEEKLY.length])

export interface Point { x: number; y: number; z: number; name: string }
/** Outside the restaurant of a town, a spot every map has and a road reaches. */
export function placePoint(world: Region, id: string): Point | null {
  const sight = world.sights?.find((p) => p.id === id)
  if (sight) return { x: sight.x, y: world.net.snap(sight.x, sight.z).y, z: sight.z, name: sight.name }
  const place = placeOf(world, id)
  if (!place) return null
  const stop = world.stops.filter((s) => s.kind === 'restaurant').sort((a, b) => Math.hypot(a.x - place.x, a.z - place.z) - Math.hypot(b.x - place.x, b.z - place.z))[0]
  return stop ? { ...inFront(stop, 0, -3.5), name: place.name } : null
}

/** The nearest towns to a place, closest first; landmarks while only the valley is open. */
export function neighbours(world: Region, x: number, z: number, count: number) {
  return (VALLEY_ONLY && world.sights?.length ? world.sights : world.places).filter((p) => Math.hypot(p.x - x, p.z - z) > (VALLEY_ONLY ? 500 : 120)).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, count)
}

export const TRIALS = VALLEY_ONLY ? ['v:new-road', 'v:swayambhu', 'v:boudha', 'v:patan', 'v:airport', 'v:kalanki'] : ['d:kathmandu', 'd:kaski', 'd:chitwan', 'd:rupandehi', 'd:ilam', 'd:mustang']

interface Chapter { title: string; text: string; place: string }
const ALL_NEPAL: Chapter[] = [
  { title: '1 · The first ride', text: 'Hajurama’s parcel must reach the old city. Ride to Bhaktapur.', place: 'd:bhaktapur' },
  { title: '2 · Valley of chiya', text: 'Your friend swears the best chiya is out west. Ride to Dhading.', place: 'd:dhading' },
  { title: '3 · By the lake', text: 'Everyone is meeting beside Phewa. Ride to Pokhara.', place: 'd:kaski' },
  { title: '4 · Where he was born', text: 'A quiet promise to keep. Ride down to Lumbini.', place: 'd:rupandehi' },
  { title: '5 · The dry valley', text: 'Turn north, where the wind never stops. Ride to Jomsom.', place: 'd:mustang' },
  { title: '6 · Home again', text: 'The parcel of stories is full. Ride back to Kathmandu.', place: 'd:kathmandu' },
]

const IN_THE_VALLEY: Chapter[] = [
  { title: '1 · The first ride', text: 'Hajurama’s parcel must reach the old square. Ride to Basantapur.', place: 'v:basantapur' },
  { title: '2 · Round the stupa', text: 'She asked for a butter lamp at the great dome. Ride to Boudhanath.', place: 'v:boudha' },
  { title: '3 · City of stone', text: 'Your friend swears the best chiya is in Patan. Ride to its Durbar Square.', place: 'v:patan' },
  { title: '4 · The hill of monkeys', text: 'Up where the whole valley shows. Ride to Swayambhunath.', place: 'v:swayambhu' },
  { title: '5 · Out east', text: 'Fresh curd, red brick and a long straight road. Ride to Bhaktapur.', place: 'v:bhaktapur' },
  { title: '6 · Back to the gate', text: 'The parcel of stories is full. Ride back to New Road.', place: 'v:new-road' },
]
export const STORY = VALLEY_ONLY ? IN_THE_VALLEY : ALL_NEPAL

/** Parts to earn: free from the level shown, or bought earlier with coins. Keyed `choice:value`. */
export const UNLOCKS: Record<string, { level: number; coins: number }> = {
  'rim:#d4af37': { level: 4, coins: 600 },
  'decal:flames': { level: 2, coins: 200 },
  'decal:name': { level: 3, coins: 300 },
  'exhaust:twin': { level: 3, coins: 500 },
  'tyre:redline': { level: 2, coins: 250 },
  'paint:#6b2f8a': { level: 5, coins: 700 },
}

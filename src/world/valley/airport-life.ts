// What goes on round the aircraft and before the terminals: steps driven up to the door, buses, baggage
// trains, fuel, tugs that push jets back, marshallers, passengers from the aircraft to the taxi rank and
// from the kerb to the aircraft, families at the rail, taxis and cars. All of it follows from the
// timetable (flights.ts) and the clock. Plain working-out; AirportLife.tsx draws it.
//
// Every one is a `Doer`: a list of legs over the day, each a way and the pace along it. Between legs they
// stand where the last one ended. Vehicles are always somewhere; people come and go through doors.
import PLACES from './airport-places.json'
import { allVisits, bends, DAY, lengthOf, mod, motion, pace, poseOf, round, SPECS, spotOn, type Ground, type Motion, type P2, type Path, type Pose, type Spot, type Visit, type Way } from './flights'

export type Gear = 'stairs' | 'tug' | 'bus' | 'van' | 'fuel' | 'baggage' | 'car' | 'taxi'
export type Role = 'traveller' | 'marshaller' | 'ramp' | 'family' | 'guard'
/** What they have with them */
export type With = 'nothing' | 'case' | 'trolley' | 'wands' | 'garland'
export interface Leg {
  /** Clock seconds */ at: number; path: Path; motion: Motion; /** Goes tail first */ back?: boolean
  /** Fast to this visit's nose wheel while it is pushed */ tow?: number
  /** On steps: metres along where the slope begins and ends, and its height at either end */ steps?: [number, number, number, number]
  carry?: With; /** Which way they look once they stand */ face?: P2
}
export interface Doer { id: string; legs: Leg[] }
export interface Machine extends Doer { gear: Gear; look: number; /** Metres of carts behind it */ tail: number }
export interface Person extends Doer { role: Role; who: number; /** On the scene from here, for so long (clock seconds) */ from: number; stays: number; /** At which aircraft, for a marshaller */ visit?: number }

/** Half its width, and half its length */
export const ROOM: Record<Gear, P2> = { stairs: [1.15, 4.4], tug: [1.2, 2.5], bus: [1.4, 5.8], van: [0.95, 2.7], fuel: [1.2, 3.5], baggage: [0.75, 1.6], car: [0.82, 1.95], taxi: [0.82, 1.95] }
/** From the tractor back to each baggage cart */
export const CARTS = [3.5, 6.7, 9.9]
/** How far the top step stands off the skin, its depth, and how steep the steps are */
export const STEPS = { off: 0.12, deep: 1.5, slope: 0.72 }
/** Where passengers go in: metres ahead of the main wheels, height of the sill, half the width of the body there. */
export const DOOR: Record<'atr' | 'twin' | 'narrow' | 'wide', { f: number; sill: number; x: number }> = { atr: { f: -8, sill: 1.5, x: 1.36 }, twin: { f: -2.2, sill: 1.15, x: 0.79 }, narrow: { f: 13.35, sill: 3.42, x: 1.9 }, wide: { f: 22.9, sill: 4.55, x: 2.84 } }

const lift = (p: P2, u: P2, by: number): P2 => [p[0] + u[0] * by, p[1] + u[1] * by]
const flat: Ground = () => 0
/** A leg driven along rounded corners. */
function drive(at: number, points: Way, most: number, back = false, lead = 0): Leg {
  const path = round(points), end = lengthOf(path)
  return { at: mod(at), path, back, motion: motion(lead, end, { cap: bends(path, most, 1.8, 0.75), up: () => 0.9, down: () => 1 }) }
}
/** A leg on foot at an easy walk. */
function walk(at: number, points: P2[], carry: With = 'nothing', speed = 1.25, face?: P2): Leg {
  const path = round(points.map((p, i): Spot => [p[0], p[1], i && i < points.length - 1 ? 0.7 : 0]))
  return { at: mod(at), path, carry, face, motion: motion(0, lengthOf(path), { cap: () => speed, up: () => 1.6, down: () => 1.6 }) }
}
const ends = (l: Leg) => l.at + l.motion.time

// ---------------------------------------------------------------- the ground they use
const at2 = (o: { x: number; z: number }): P2 => [o.x, o.z]
/** Before the arrivals door on the apron side: `a` metres toward the aircraft, `c` metres to the south. Buses keep to lines of equal `a`. */
const OFF = PLACES.busAlighting[0], SOUTH = OFF.nose as P2, EASTWARD: P2 = [SOUTH[1], -SOUTH[0]]
const lane = (a: number, c: number): P2 => lift(lift(at2(OFF), EASTWARD, a), SOUTH, c)
const inLane = (p: P2): P2 => { const x = p[0] - OFF.x, z = p[1] - OFF.z; return [x * EASTWARD[0] + z * EASTWARD[1], x * SOUTH[0] + z * SOUTH[1]] }
/** Where the buses wait, and the two places each to let people off and on: metres south of the arrivals door */
export const HOMES = [-50, -67, -84, -101, -118], STOPS = [0, -17], GATES = [-140, -92]
const SOUTHBOUND = 6.5, NORTHBOUND = 13
/** Before the terminal's front: metres along it from the north, and out from it */
const front = (u: number, v: number): P2 => [-830.1 - 0.3757 * u - 0.9267 * v, -1114.6 + 0.9267 * u - 0.3757 * v]

/** How high what one walks on lies over the valley's ground: apron and road, forecourt, floors indoors */
export function floorAt(x: number, z: number): number {
  const dx = x + 830.1, dz = z + 1114.6, u = -0.3757 * dx + 0.9267 * dz, v = -0.9267 * dx - 0.3757 * dz
  if (u > -8 && u < 172) { if (v > -45 && v <= 0) return PLACES.floor.halls; if (v > 0 && v < 20.6) return PLACES.floor.forecourt }
  return z < -1322 && z > -1400 && x > -612 && x < -505 ? PLACES.floor.domestic : PLACES.floor.apron
}

/** Along a taxiway with room for whoever comes the other way */
const keepLeft = (line: P2[]): Way => line.map(([x, z], i) => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [x + ((b[1] - a[1]) / l) * 1.7, z - ((b[0] - a[0]) / l) * 1.7, i && i < line.length - 1 ? 50 : 9] })
/** The aircraft's own frame on its stand: metres ahead of the main wheels, and to its left. */
export interface Frame { p: P2; u: P2; at(f: number, l: number, r?: number): [number, number, number] }
export function frameOf(pose: { x: number; z: number; dx: number; dz: number }): Frame {
  const { x, z, dx, dz } = pose
  return { p: [x, z], u: [dx, dz], at: (f, l, r = 0) => [x + dx * f + dz * l, z + dz * f - dx * l, r] }
}
const standing = (v: Visit) => frameOf(poseOf(v, v.comes + v.stands + 1, flat))
const flatOf = (s: Spot): P2 => [s[0], s[1]]

export interface Life { machines: Machine[]; people: Person[]; /** For each visit, seconds after it was first seen, when its door opens and shuts */ doors: P2[] }
let life: Life | null = null
export const allLife = () => (life ??= plan(CHOICE))

/** For every bus errand (visit, i for in or o for out): which bus, which gate or stop, and its pace. Found by trying (tests/flights.test.ts), so that no two buses meet. */
export type Choice = [number, number, number]
export const CHOICE: Record<string, Choice> = { '1i': [4, 1, 7.8], '1o': [0, 0, 8.6], '7i': [4, 1, 7.4], '7o': [1, 1, 8.2], '9i': [0, 0, 7.8], '9o': [4, 0, 7.4], '10i': [1, 0, 7.4], '10o': [2, 1, 7.8], '11i': [0, 0, 7], '11o': [1, 0, 7.4] }

/** How many passengers are shown for each aircraft, and seconds between them */
const HEADS = { atr: 10, twin: 6, narrow: 12, wide: 14 }, EVERY = 2.4
const CASES: With[] = ['case', 'nothing', 'case', 'nothing', 'nothing']

export function plan(choice: Record<string, Choice>): Life {
  const visits = allVisits(), machines = new Map<string, Machine>(), people: Person[] = [], doors: P2[] = visits.map((v) => [v.stands + 12, v.stay - 16])
  const add = (id: string, gear: Gear, look: number, ...legs: Leg[]) => { let m = machines.get(id); if (!m) machines.set(id, (m = { id, gear, look, tail: gear === 'baggage' ? CARTS[2] : 0, legs: [] })); m.legs.push(...legs); return m }
  const person = (id: string, role: Role, who: number, legs: Leg[], stays: number, extra: Partial<Person> = {}) => people.push({ id, role, who, legs, from: legs[0].at, stays, ...extra })

  // ---- the buses of the international side
  const homes = HOMES, pick = (key: string): Choice => choice[key] ?? [0, 0, 8.5]
  const home = (k: number) => lane(20, homes[k]), out = (k: number): Way => [[...home(k), 0], [...lane(20, homes[k] - 2), 12], [...lane(NORTHBOUND, homes[k] - 13), 12]]
  const toHome = (k: number, c: number): Way => [[...lane(0, c), 6.4], [...lane(NORTHBOUND, c), 6.4], [...lane(NORTHBOUND, homes[k] + 11), 9], [...lane(20, homes[k] + 3), 9], [...home(k), 0]]

  const taxiAt: number[] = []
  visits.forEach((v, i) => {
    if (v.kind === 'heli') return
    const { kind } = v, spec = SPECS[kind], jet = kind === 'narrow' || kind === 'wide', F = standing(v), door = DOOR[kind], n = HEADS[kind], here = v.comes + v.stands, leaves = v.comes + v.stay, group = `v${i}`
    const who = (k: number, out: boolean) => i * 31 + k * 3 + (out ? 17 : 0)
    if (jet) {
      const wide = kind === 'wide', head = spec.nose + 10, S = head + 8, tight = wide ? 1.4 : 1, hall = [21, 27][+wide], beyond = [33, 40][+wide], stand = v.stand
      // ---- steps
      const top = door.x + STEPS.off, dock = top + ROOM.stairs[1], foot = top + STEPS.deep + door.sill / STEPS.slope, lead = [17, 21][+wide]
      const come = drive(here + 10, [F.at(S, 9), F.at(S - 6, 9, 5), F.at(head - 4, lead, 7), F.at(door.f, lead, 5), F.at(door.f, dock)], 5)
      const docked = ends(come), tight2 = leaves - here < 200, go = leaves - (tight2 ? 27 : 44), away1 = drive(go, [F.at(door.f, dock), F.at(door.f, lead + 6)], 1.6, true)
      const away2 = drive(ends(away1) + 1, [F.at(door.f, lead + 6), F.at(door.f, lead, 5), F.at(S + 9, lead, 3.9), F.at(S + 9, 9, 3.9), F.at(S, 9)], 5)
      add(`stairs${stand}`, 'stairs', wide ? 1 : 0, come, away1, away2)
      doors[i] = [docked + 3 - v.comes, v.stay - (tight2 ? 31 : 50)].map(mod) as P2
      // ---- the tug: nose to nose with the aircraft, pushing it back
      const nose = spec.base + 7.2, reach = drive(leaves - 42, [F.at(S, 0), F.at(nose, 0)], 3.5), pushed = v.back!.motion.time
      const free = frameOf(poseOf(v, v.comes + v.stay + pushed + 4, flat)), off = leaves + pushed + 5
      const clear = drive(off, [free.at(nose, 0), free.at(nose + 13, 0)], 2.6, true)
      // Back to the terminal between the stands, on whichever side it finds itself.
      const side = [F.p[0], F.p[1]] as P2, rel = (p: P2): P2 => { const x = p[0] - side[0], z = p[1] - side[1]; return [x * F.u[0] + z * F.u[1], x * F.u[1] - z * F.u[0]] }
      const [, l0] = rel(flatOf(free.at(nose + 13 - 7, 0))), ret = drive(ends(clear) + 1, [free.at(nose + 13, 0), free.at(nose + 5, 0, 7), F.at(-34, l0, 20), F.at(-22, wide ? 34 : 24, 20), F.at(head + 3, wide ? 34 : 24, 10), F.at(S + 11, wide ? 34 : 24, 5), F.at(S + 11, 0, 4), F.at(S, 0)], 5)
      add(`tug${stand}`, 'tug', 0, reach, { ...reach, at: mod(leaves), tow: i }, clear, ret)
      // ---- baggage: off the aircraft, and on to it again
      const hold = [10.5, 17][+wide], by = [-5, -6.6][+wide], turn = hold - 4.6, swing = [-14, -19][+wide]
      const train = (t: number, stay: number) => { const inn = drive(t, [F.at(S + 12, -9), F.at(head - 1, -9, 9), F.at(hold + 13, by, 9), F.at(hold, by)], 4.5, false, 12), o = drive(ends(inn) + stay, [F.at(hold + 13, by), F.at(turn, by, 4.4), F.at(turn, swing, 3.4), F.at(S + 12, swing, 2.4), F.at(S + 12, -9, 2.4), F.at(S, -9)], 4, false, 13); return [inn, o] }
      add(`bags${stand}`, 'baggage', 0, ...train(here + 16, 50))
      if (v.stay - v.stands > 260) add(`bags${stand}`, 'baggage', 0, ...train(leaves - 128, 42))
      const loader = flatOf(F.at(hold + 3.4, by + 1.9))
      person(`${group}L`, 'ramp', 3 + i, [walk(here + 14, [flatOf(F.at(head + 4, -3)), flatOf(F.at(hold + 7, -3.2 * tight)), loader], 'nothing', 1.3, [-F.u[1], F.u[0]]), walk(here + 88, [loader, flatOf(F.at(hold + 7, -3.2 * tight)), flatOf(F.at(head + 4, -3))])], 120)
      // ---- fuel, from the far side of the wing
      const lane2 = [-22.5, -35][+wide], under = [-12.5, -18][+wide], tailward = [-10.5, -17][+wide], fuelHome = wide ? -26 : -20
      const f1 = drive(here + 40, [F.at(S, fuelHome), F.at(head + 2, fuelHome, 8), F.at(head - 6, lane2, 10), F.at(tailward - 9, lane2, 4.9), F.at(tailward - 9, under, 4.9), F.at(tailward, under)], 5), f2 = drive(ends(f1) + 48, [F.at(tailward, under), F.at(tailward - 7, under)], 1.5, true)
      const f3 = drive(ends(f2) + 1, [F.at(tailward - 7, under), F.at(tailward - 5, under, 6), F.at(tailward + 1, lane2, 6), F.at(head + 1, lane2, 12), F.at(head + 5, fuelHome - 8, 12), F.at(S + 10, fuelHome - 8, 3.9), F.at(S + 10, fuelHome, 3.9), F.at(S, fuelHome)], 5)
      add(`fuel${stand}`, 'fuel', 0, f1, f2, f3)
      person(`${group}F`, 'ramp', 8 + i, [walk(ends(f1) + 3, [flatOf(F.at(tailward + 2, under + 2)), flatOf(F.at(tailward + 4.4, under + 1.2))], 'nothing', 1.2, F.u), walk(ends(f1) + 40, [flatOf(F.at(tailward + 4.4, under + 1.2)), flatOf(F.at(tailward + 2, under + 2))])], 43)

      // ---- bus: to the aircraft, to the arrivals door, home
      const rest: P2 = flatOf(F.at(door.f, hall)), rest2: P2 = flatOf(F.at(door.f + (tight2 ? 13 : 0), hall)), [, cIn] = inLane(flatOf(F.at(head + 20, hall))), [, cOut] = inLane(flatOf(F.at(head + 20, beyond)))
      const toStand: Way = [[...lane(NORTHBOUND, cIn), 6.4], F.at(head, hall, 20), [...rest, 0]]
      const fromStand: Way = [[...rest, 0], F.at(door.f - 6.5, hall, 5.9), F.at(door.f - 6.5, beyond, 5.9), F.at(head, beyond, 20)]
      const [k1, s1, pace1] = pick(`${i}i`), [k2, s2, pace2] = pick(`${i}o`), stop = STOPS[s1]
      // Bay 3 lies south of the door: from there they go round by the north.
      const toDoor: Way = cOut < -22 ? [...fromStand, [...lane(SOUTHBOUND, cOut), 6.4], [...lane(SOUTHBOUND, stop - 19), 14], [...lane(0, stop - 9), 14], [...lane(0, stop), 0]] : [...fromStand, [...lane(NORTHBOUND, cOut), 6.4], [...lane(NORTHBOUND, stop - 20), 6.4], [...lane(0, stop - 20), 6.4], [...lane(0, stop), 0]]
      const alighting = docked + 5, last = alighting + n * EVERY + (foot + 6) / 1 + 7
      const inn = (k: number, t: number) => drive(t, cIn > homes[k] - 26 ? [[...home(k), 0], [...lane(20, homes[k] - 10), 6.4], [...lane(SOUTHBOUND, homes[k] - 10), 6.4], [...lane(SOUTHBOUND, cIn), 6.4], F.at(head, hall, 20), [...rest, 0]] : [...out(k), ...toStand], pace1)
      const a1 = inn(k1, 0), dropped = drive(last, toDoor, pace1), offAt = ends(dropped) + 2, back = offAt + n * 1.3 + 6
      add(`bus${k1}`, 'bus', k1, { ...a1, at: mod(docked + 2 - a1.motion.time) }, dropped, drive(back, [[...lane(0, stop), 0], [...lane(0, stop + 9), 6.4], ...toHome(k1, stop + 9).slice(1)], pace1 - 1))
      const stepsDown: [number, number, number, number] = [STEPS.deep + 0.7, STEPS.deep + 0.7 + door.sill / STEPS.slope, door.sill, 0]
      for (let k = 0; k < n; k++) {
        const t = alighting + k * EVERY, carry = CASES[k % 5]
        const down = walk(t, [flatOf(F.at(door.f, door.x - 0.7)), flatOf(F.at(door.f, foot + 1)), flatOf(F.at(door.f + (k % 2 ? 2.6 : -2.6), hall - 2.2)), flatOf(F.at(door.f + (k % 2 ? 2.6 : -2.6), hall - 1))], carry, 1.15)
        down.steps = stepsDown
        person(`${group}a${k}`, 'traveller', who(k, false), [down], down.motion.time)
        const d = PLACES.airsideDoors.intl[2], inside = lift(at2(d), d.out as P2, -2), from = lane(-1.1, stop + (k % 2 ? 2.6 : -2.6)), hallway = walk(offAt + k * 1.3, [from, lift(from, EASTWARD, -1.2), at2(d), inside], carry)
        person(`${group}b${k}`, 'traveller', who(k, false), [hallway], hallway.motion.time)
        // ---- out of the arrivals hall, some of them a while later with a trolley, to a taxi or the car park
        const north = k % 3 === 2, doorOut = PLACES.intlArrivalDoors[north ? 1 : 0], ways = (north ? PLACES.arrivalWalkNorth : PLACES.arrivalWalk) as P2[], rank = PLACES.taxiRank[PLACES.taxiRank.length - 1]
        const goal: P2[] = north ? [] : [lift(at2(rank), rank.nose as P2, -5.2), lift(at2(rank), EASTWARD, 1.15)]
        const emerge = walk(ends(hallway) + 26 + k * 4.5, [lift(at2(doorOut), doorOut.out as P2, -5), ...ways, ...goal.map((g, j) => (j ? g : lift(g, EASTWARD, 1.7)))], k % 5 === 4 ? 'case' : 'trolley', 1.15)
        person(`${group}c${k}`, 'traveller', who(k, false), [emerge], emerge.motion.time + 1.5)
        if (!north && k % 2 === 0) taxiAt.push(mod(ends(emerge) + 7))
      }

      // ---- and out again: from the gate by bus, up the steps
      const quick = tight2 ? 1.1 : wide ? 2.1 : EVERY, off2 = tight2 ? 13 : 0, on = tight2 ? alighting + n * EVERY + 4 : leaves - 52 - n * EVERY - 16, cGate = GATES[s2], gateDoor = PLACES.airsideDoors.intl[1]
      const direct = cIn > cGate + 28, g2s = drive(0, direct ? [[...lane(0, cGate), 0], [...lane(0, cGate + 7), 14], [...lane(SOUTHBOUND, cGate + 19), 14], [...lane(SOUTHBOUND, cIn), 6.4], F.at(head + 9, hall, 20), [...rest2, 0]] : [[...lane(0, cGate), 0], [...lane(0, cGate + 16), 6.4], [...lane(NORTHBOUND, cGate + 16), 6.4], [...lane(NORTHBOUND, cIn), 6.4], F.at(head + 9, hall, 20), [...rest2, 0]], pace2)
      const starts = on - 3 - g2s.motion.time, boards = starts - n * 1.5 - 12
      const toGate = (k: number) => drive(0, [...out(k), [...lane(NORTHBOUND, cGate - 15), 6.4], [...lane(0, cGate - 15), 6.4], [...lane(0, cGate), 0]], pace2)
      const g1 = toGate(k2), fromHere: Way = [[...rest2, 0], ...(tight2 ? [F.at(door.f, hall, 20)] : []), ...fromStand.slice(1)], homeward = drive(leaves - (tight2 ? 33 : 46), cOut < -30 ? [...fromHere, [...lane(SOUTHBOUND, cOut), 6.4], ...toHome(k2, -8).map((q, j): Spot => (j ? q : [...lane(SOUTHBOUND, -8), 3.2]))] : [...fromHere, [...lane(NORTHBOUND, cOut), 6.4], ...toHome(k2, 0).slice(2)], pace2)
      add(`bus${k2}`, 'bus', k2, { ...g1, at: mod(boards - 4 - g1.motion.time) }, { ...g2s, at: mod(starts) }, homeward)
      for (let k = 0; k < n; k++) {
        const carry = CASES[(k + 2) % 5], edge = lift(lane(-1.1, cGate + (k % 2 ? 2.6 : -2.6)), EASTWARD, 0), board1 = walk(boards + k * 1.5, [lift(at2(gateDoor), gateDoor.out as P2, -2), at2(gateDoor), lift(edge, EASTWARD, -1.2), edge], carry)
        person(`${group}d${k}`, 'traveller', who(k, true), [board1], board1.motion.time)
        const up = walk(on + k * quick, [flatOf(F.at(door.f + off2 + (k % 2 ? 2.6 : -2.6), hall - 1)), flatOf(F.at(door.f + off2 + (k % 2 ? 2.6 : -2.6), hall - 2.2)), flatOf(F.at(door.f, foot + 1)), flatOf(F.at(door.f, door.x - 0.7))], carry, 1.15), end = lengthOf(up.path)
        up.steps = [end - stepsDown[1], end - stepsDown[0], 0, door.sill]
        person(`${group}e${k}`, 'traveller', who(k, true), [up], up.motion.time)
      }
      // ---- marshaller, ahead of the nose, and one at the foot of the steps
      const spot = flatOf(F.at(spec.nose + 8.5, 0)), wait2 = flatOf(F.at(head + 4, 4))
      person(`${group}M`, 'marshaller', i, [walk(here - 62, [wait2, spot], 'wands', 1.2, [-F.u[0], -F.u[1]]), walk(here + 6, [spot, wait2], 'wands')], 80, { visit: i })
      const foot1 = flatOf(F.at(door.f - 1.9, foot + 0.6)), aside = flatOf(F.at(head + 2, 13))
      person(`${group}S`, 'ramp', 5 + i, [walk(docked + 1, [aside, flatOf(F.at(door.f + 3, foot + 2.6)), foot1], 'nothing', 1.3, [F.u[0], F.u[1]]), walk(last - 4, [foot1, flatOf(F.at(door.f + 3, foot + 2.6)), aside])], last - docked + 20)
      return
    }

    // ---- turboprops let down their own steps; a bus or van to the domestic terminal
    const atr = kind === 'atr', second = !atr && v.stand === 'D4', id = atr ? 'busD' : second ? 'van2' : 'van', ds: P2 = atr ? [-552, -1314.5] : second ? [-497, -1294.9] : [-505, -1298], l = atr ? 15.5 : 11.4, f = door.f, foot = door.x + 0.25 + door.sill * 0.85, busSide = l - (atr ? 1.4 : 0.95)
    const headF = -49, road: Way = v.stand === '7' ? [[-606, -1281, 20], [-632, -1216, 40]] : [[-606, -1281, 20]], loop = spec.nose + (atr ? 8 : 6), ret = atr ? -16 : -12, rt = atr ? 6.2 : 5.4
    const inn: Way = atr
      ? [[-552, -1314.5], [-563, -1316, 6.2], [-568, -1291.5, 6.2], [-594, -1298, 12], [-606.5, -1296, 8], ...road, F.at(headF, l + 8, 20), F.at(headF, l, 6.4), F.at(f, l)]
      : [[...ds, 0], [-516, -1302.3, 4.8], [-519.5, -1292, 4.8], [-478, -1273, 9], ...keepLeft([[-463, -1296], [-417, -1408.7], [-443, -1488], [-480, -1598]]), F.at(-46, l + 1, 7), F.at(-28, l, 20), F.at(f, l)]
    const outw: Way = atr
      ? [F.at(f, l), F.at(loop, l, rt), F.at(loop, ret, rt), F.at(headF, ret, 6.4), ...[...road].reverse(), [-601, -1292, 7], [-586, -1294, 16], [-541, -1277, 6.4], [-527, -1301, 7], [-537, -1311, 9], [-552, -1314.5]]
      : [F.at(f, l), F.at(loop, l, rt), F.at(loop, ret, rt), F.at(-26, ret, 12), F.at(-44, ret + 6, 9), ...keepLeft([[-480, -1598], [-443, -1488], [-417, -1408.7], [-464, -1288]]), [-484, -1289.8, 9], [...ds, 0]]
    const most = atr ? 8.5 : 9, first = drive(0, inn, most), trip = first.motion.time, crossing = (busSide - foot) + 6
    // Time to empty it and fill it again apart, or do those leaving come out with the bus that fetches the others?
    const apart = leaves - here > 2 * trip + n * EVERY * 2 + n * 3 + 110, arrive = here + (apart ? 14 : second ? 40 : 9), quick = apart ? EVERY : 1.5, alight = arrive + (apart ? 1.5 : 8), last = alight + n * quick + crossing, dropped = drive(last, outw, most), offAt = ends(dropped) + 2
    const on = apart ? leaves - 22 - n * EVERY - 12 : Math.min(last + 1, leaves - 26 - n * quick), start2 = apart ? on - 2.5 - trip : arrive - trip, boards = start2 - n * 1.6 - 24
    add(id, atr ? 'bus' : 'van', 3, { ...first, at: mod(arrive - trip) }, dropped)
    if (apart) add(id, atr ? 'bus' : 'van', 3, { ...first, at: mod(start2) }, drive(leaves - 21, outw, most))
    const [dep, , arr] = [PLACES.airsideDoors.domestic[1], 0, PLACES.airsideDoors.domestic[2]], du: P2 = atr ? [-0.976, -0.219] : [-0.93, -0.366], right: P2 = [-du[1], du[0]], edge = (k: number): P2 => lift(lift(ds, right, ROOM[atr ? 'bus' : 'van'][0]), du, k % 2 ? 1.6 : -1.6), own: [number, number, number, number] = [0.9, 0.9 + door.sill * 0.85, door.sill, 0]
    for (let k = 0; k < n; k++) {
      const carry = CASES[k % 5], j = atr ? (k % 2 ? 2.4 : -2.4) : 0.3, beside = flatOf(F.at(f + j, busSide)), down = walk(alight + k * quick, [flatOf(F.at(f, door.x - 0.65)), flatOf(F.at(f, foot + 0.7)), flatOf(F.at(f + j, busSide - 1)), beside], carry, 1.15)
      down.steps = own
      person(`${group}a${k}`, 'traveller', who(k, false), [down], down.motion.time)
      const inside = walk(offAt + k * 1.4, [edge(k), lift(edge(k), right, 1.2), at2(arr), [arr.x, arr.z - 2.2]], carry)
      person(`${group}b${k}`, 'traveller', who(k, false), [inside], inside.motion.time)
      const d = PLACES.domesticArrivalDoors[0], street = PLACES.domesticKerb.line as P2[], emerge = walk(ends(inside) + 30 + k * 6, [lift(at2(d), d.out as P2, -3), lift(at2(d), d.out as P2, 7), lift(street[k % 2], [0, -1], 3.4)], k % 3 ? 'case' : 'trolley', 1.2)
      person(`${group}c${k}`, 'traveller', who(k, false), [emerge], emerge.motion.time + 1)
      const o = walk(boards + k * 1.6, [[dep.x, dep.z - 2.2], at2(dep), lift(edge(k), right, 1.2), edge(k)], carry)
      person(`${group}d${k}`, 'traveller', who(k, true), [o], o.motion.time)
      const wait: P2 = flatOf(F.at(f - 3.6 - (k >> 1) * 0.9, busSide - 1.5 - (k % 2) * 0.9)), up = walk(on + k * quick, [...(apart ? [beside, flatOf(F.at(f + j, busSide - 1))] : [wait]), flatOf(F.at(f, foot + 0.7)), flatOf(F.at(f, door.x - 0.65))], carry, 1.15), end = lengthOf(up.path)
      up.steps = [end - own[1], end - own[0], 0, door.sill]
      const legs = apart ? [up] : [walk(arrive + 2 + k * 1.1, [flatOf(F.at(f - 2.2, busSide)), flatOf(F.at(f - 2.2, busSide - 0.7)), wait], carry, 1.15, [F.u[1], -F.u[0]]), up]
      person(`${group}e${k}`, 'traveller', who(k, true), legs, ends(up) - legs[0].at)
    }
    const spot = flatOf(F.at(spec.nose + 9, 4)), aside = flatOf(F.at(spec.nose + 3, l + 6))
    person(`${group}M`, 'marshaller', i, [walk(here - 34, [aside, spot], 'wands', 1.3, [-F.u[0], -F.u[1]]), walk(here + 5, [spot, aside], 'wands')], 60, { visit: i })
  })

  taxis(taxiAt, add)
  kerb(add, person)
  // ---- those flying within the country, in at the domestic terminal's own door by day
  for (let t = 290, k = 0; t < 1180; t += 17, k++) {
    const d = PLACES.domesticDepartureDoors[0], o = d.out as P2, kerbside = PLACES.domesticKerb.line as P2[], from = lift(kerbside[k % 2], [0, -1], 3.4)
    const go = walk(t, [from, lift(lift(at2(d), o, 7), [-o[1], o[0]], (k % 3) - 1), lift(at2(d), o, 1), lift(at2(d), o, -4)], k % 3 ? 'case' : 'trolley', 1.15 + (k % 4) * 0.05)
    person(`n${k}`, 'traveller', k * 5 + 11, [go], go.motion.time)
  }
  // ---- families at the rail, most of them about when a flight is in; and those on duty at the doors
  const landed = visits.filter((v) => v.kind === 'narrow' || v.kind === 'wide').map((v) => v.comes + v.stands)
  PLACES.rail.waitingAt.forEach((w, i) => {
    const s: P2 = [w.x, w.z], face = w.face as P2, stand = (at: number): Leg => ({ ...walk(at, [lift(s, face, -0.8), s], i % 3 ? 'garland' : 'nothing', 0.9, face) })
    if (i % 4 === 1) person(`f${i}`, 'family', i * 5 + 2, [stand(0)], DAY)
    else landed.forEach((t, k) => { if ((i + k) % 5 === 0) return; const far = lift(lift(s, face, -4.5), SOUTH, (i % 5) - 2), from = t - 14 + ((i * 7) % 23), carry: With = i % 3 ? 'garland' : 'nothing'
      person(`f${i}:${k}`, 'family', i * 5 + 2 + k, [walk(from, [far, lift(s, face, -1), s], carry, 1.1, face), walk(from + 165 + ((i * 11) % 30), [s, lift(s, face, -1), far], 'nothing', 1.1)], 206 + ((i * 11) % 30)) })
  })
  // ---- groups saying goodbye under the departures roof, clear of the way from the cars to the doors
  for (const [i, [u, v]] of ([[25.6, 11.2], [17.4, 14.2], [42.5, 5.6], [61, 13.4], [65.6, 8]] as P2[]).entries()) for (let k = 0; k < 3 - (i % 2); k++) {
    const q = i * 1.3 + (k / (3 - (i % 2))) * Math.PI * 2, du = Math.cos(q), dv = Math.sin(q), s = front(u + du * 0.75, v + dv * 0.75), c = front(u, v), face: P2 = [(c[0] - s[0]) / 0.75, (c[1] - s[1]) / 0.75]
    person(`w${i}:${k}`, k ? 'family' : 'traveller', i * 5 + k * 3 + 1, [walk(0, [lift(s, face, -1.1), s], k ? (k + i) % 2 ? 'garland' : 'nothing' : 'case', 0.6, face)], DAY)
  }
  const duty = (id: string, d: { x: number; z: number; out: number[] }, along: number) => { const o = d.out as P2, p = lift(lift(at2(d), o, 1.1), [-o[1], o[0]], along); person(id, 'guard', 7 + along, [walk(0, [lift(p, o, -1.1), p], 'nothing', 0.5, o)], DAY) }
  PLACES.intlDepartureDoors.forEach((d, i) => duty(`g${i}`, d, 1.9)); duty('g2', PLACES.intlArrivalDoors[0], -2.2); duty('g3', PLACES.domesticDepartureDoors[0], 1.9)

  for (const d of [...machines.values(), ...people]) if (d.legs.length > 1) d.legs.sort((a, b) => a.at - b.at)
  return { machines: [...machines.values()], people, doors }
}

type Add = (id: string, gear: Gear, look: number, ...legs: Leg[]) => Machine
const IN_ROAD: Way = [...(PLACES.kerbIn as P2[]), [-1046.7, -1244.3], [-1017.1, -1237.7], [-1007.9, -1234.2], [-903.6, -1191.9], [-893.2, -1187.7], [-877.9, -1182.2], [-868.6, -1181.3], [-862.1, -1183.1], [-855.6, -1188.3], [-847.7, -1191.3], [-839.4, -1191.8], [-830.7, -1189.4], [-823.5, -1184.6], [-818.7, -1178.5], [-815.8, -1171.3], [-815.2, -1163.6], [-816.8, -1156], ...(PLACES.kerbInRoad as P2[]).slice(0, -1)].map((p): Spot => [p[0] as number, p[1] as number, 16])
const OUT_ROAD: Way = [...(PLACES.kerbOutRoad as P2[]).slice(1), [-905.7, -1186.8], [-1016, -1231]].map((p, i, l): Spot => [p[0], p[1], i === l.length - 1 ? 0 : 12])

/** Seconds after a car sets out at which a taxi may leave the rank or set out for it, so that they drive in the gaps between the cars */
export const RANK = { out: 0, in: 4 }
/** The taxi rank: the first in line drives off with its passengers, the rest move up one, another joins at the back. */
function taxis(times: number[], add: Add) {
  const slots = PLACES.taxiRank, count = slots.length, go: number[] = []
  // At least so long between two of them that the line can close up; and one now and then when nothing lands.
  for (let t = 30; t < DAY; t += 90) if (!times.some((q) => Math.min(mod(q - t), mod(t - q)) < 60)) times.push(t)
  // Each leaves in the first free gap after its passengers are in.
  const beats = new Set<number>()
  for (const t of times) { let b = Math.ceil((t - RANK.out) / CARS.every); while (beats.has(mod2(b, DAY / CARS.every))) b++; beats.add(mod2(b, DAY / CARS.every)) }
  go.push(...[...beats].map((b) => mod(b * CARS.every + RANK.out)).sort((a, b) => a - b))
  const n = go.length, slot = (i: number): P2 => at2(slots[i]), nose = slots[0].nose as P2
  go.forEach((_, k) => {
    // The k-th to leave joined when the one five before it had gone.
    const when = (back: number) => { const j = k - back; return go[mod2(j, n)] + Math.floor(j / n) * DAY }
    const join = drive(0, [...IN_ROAD.slice(-14), [...front(6, 25.3), 14], [...front(118, 25.3), 20], [...lift(slot(0), nose, -9), 14], [...slot(0), 0]], 8), begins = Math.ceil((when(count) + 2 - RANK.in) / CARS.every) * CARS.every + RANK.in, legs: Leg[] = [{ ...join, at: mod(begins) }]
    const joined = begins + join.motion.time
    for (let s = 1; s < count; s++) { const t = when(count - s) + 1.5 + (count - s) * 0.9; if (t > joined + 0.5) legs.push(drive(t, [[...slot(s - 1), 0], [...slot(s), 0]], 2.4)) }
    // Whoever joined late has already some of the line to make up: drive straight to where the gap is.
    if (legs.length < count) { const s = count - legs.length; legs[0] = { ...drive(0, [...IN_ROAD.slice(-14), [...front(6, 25.3), 14], [...front(118, 25.3), 20], [...lift(slot(0), nose, -9), 14], [...slot(0), 5], [...slot(s), 0]], 8), at: mod(begins) } }
    const leave = drive(when(0), [[...slot(count - 1), 0], [...lift(slot(count - 1), nose, 4), 8], ...OUT_ROAD.slice(3)], 8)
    legs.push(leave)
    const m = add(`taxi${k}`, 'taxi', k, ...legs) as Machine & { from?: number; stays?: number }
    m.from = mod(begins); m.stays = when(0) + leave.motion.time - begins
  })
}
const mod2 = (a: number, n: number) => ((a % n) + n) % n

/** Cars that set passengers down at the departures door, one after another, and the queue there. */
export const CARS = { every: 20, dwell: 21, slots: [58, 46, 34] }
function kerb(add: Add, person: (id: string, role: Role, who: number, legs: Leg[], stays: number, extra?: Partial<Person>) => void) {
  const count = DAY / CARS.every
  for (let k = 0; k < count; k++) {
    const t = k * CARS.every, u = CARS.slots[k % CARS.slots.length]
    // Few come between one and three in the morning.
    if (t > 60 && t < 170 && k % 3) continue
    const come = drive(t, [...IN_ROAD, [...front(6, 25.3), 14], [...front(u - 13, 25.3), 14], [...front(u - 5, 21.95), 14], [...front(u, 21.95), 0]], 8), stop = ends(come), go = drive(stop + CARS.dwell, [[...front(u, 21.95), 0], [...front(u + 5, 21.95), 14], [...front(u + 13, 25.3), 14], [...front(116, 25.3), 14], ...OUT_ROAD], 8)
    const car = add(`car${k}`, k % 4 === 1 ? 'taxi' : 'car', k, come, go) as Machine & { from?: number; stays?: number }
    car.from = come.at; car.stays = stop + CARS.dwell + go.motion.time - t
    // ---- one or two get out, take their cases and join the queue at the door
    const door = k % 2, d = PLACES.intlDepartureDoors[door], o = d.out as P2, side: P2 = [-o[1], o[0]], places = [0, 1, 2, 3].map((q) => lift(lift(at2(d), o, 2.2 + q * 2.1), side, 0)), gap = CARS.every * 2, enters = stop + 16 + gap * 3.4, carry: With = k % 3 ? 'trolley' : 'case'
    const from = front(u + 0.6, 20.7), inn = front(u + 0.6, 17.7), at = door ? 52 : 30, by0 = door ? 2.2 : Math.sign(u - at) * 3.5, turn = front(at + by0, 17.7)
    // Along the kerb to the door, then straight in: that way misses the porch's brick piers and the posts of the roof.
    const legs: Leg[] = [walk(stop + 7, [from, inn, turn, lift(places[2], o, 3), places[2]], carry, 1.2, [-o[0], -o[1]])]
    for (const q of [1, 0]) legs.push(walk(Math.max(ends(legs[legs.length - 1]) + 0.5, enters - gap * (q + 1) + 5), [places[q + 1], places[q]], carry, 0.9, [-o[0], -o[1]]))
    const inside = PLACES.indoor.departures.entry[door] as P2[], desk = PLACES.indoor.departures.queueSpots[(k * 3) % PLACES.indoor.departures.queueSpots.length][1 + (k % 4)]
    const enter = walk(Math.max(enters, ends(legs[2]) + 1), [places[0], at2(d), ...inside, lift(at2(desk), desk.face as P2, -2), at2(desk)], carry, 1.15, desk.face as P2)
    legs.push(enter)
    person(`k${k}`, 'traveller', k * 7 + 4, legs, mod(ends(enter) - legs[0].at) + 30)
    // Two of three do not fly alone: the other one keeps beside them in the queue, and follows through the door.
    if (k % 3) {
      const by = (p: P2) => lift(p, side, 0.78), late = 1.7, with2: With = k % 2 ? 'case' : 'nothing'
      const pair: Leg[] = [walk(legs[0].at + late, [lift(from, SOUTH, 0.9), lift(inn, SOUTH, 0.9), lift(turn, SOUTH, 0.5), by(lift(places[2], o, 3)), by(places[2])], with2, 1.2, [-o[0], -o[1]])]
      for (const [i, q] of [1, 0].entries()) pair.push(walk(Math.max(ends(pair[i]) + 0.3, legs[i + 1].at + 0.6), [by(places[q + 1]), by(places[q])], with2, 0.9, [-o[0], -o[1]]))
      const near = lift(at2(desk), [-(desk.face as P2)[1], (desk.face as P2)[0]], 0.7), follow = walk(Math.max(enter.at + late, ends(pair[2]) + 0.3), [by(places[0]), at2(d), ...inside, lift(near, desk.face as P2, -2), near], with2, 1.15, desk.face as P2)
      pair.push(follow)
      person(`j${k}`, 'traveller', k * 7 + 6, pair, mod(ends(follow) - pair[0].at) + 28)
    }
    if (k % 3 === 0) { const w = lift(from, SOUTH, 1.1), bye = walk(stop + 6, [from, w], 'nothing', 0.9, [-o[0], -o[1]]), back2 = walk(stop + CARS.dwell - 6, [w, from]); person(`h${k}`, 'traveller', k * 7 + 9, [bye, back2], CARS.dwell - 7) }
  }
}

// ---------------------------------------------------------------- where they are now
export interface Place { x: number; z: number; dx: number; dz: number; /** Metres a second, below zero when backing */ speed: number; /** Up on steps */ up: number; leg: Leg; /** Metres along its way */ s: number; carry: With }
const p1: P2 = [0, 0], p2: P2 = [0, 0], p3: P2 = [0, 0]
export function placeOf(d: Doer & { from?: number; stays?: number }, minutes: number, half: number, to: Partial<Place> = {}): Place | null {
  const { legs } = d, clock = mod(minutes)
  if (d.from !== undefined && mod(clock - d.from) > d.stays!) return null
  // The last leg begun; before the day's first one, still the last of the day before.
  let leg = legs[legs.length - 1], since = Infinity
  for (const l of legs) { const t = mod(clock - l.at); if (t < since) { since = t; leg = l } }
  const q = to as Place
  q.leg = leg; q.up = 0; q.carry = leg.carry ?? 'nothing'
  if (leg.tow !== undefined) {
    const v = allVisits()[leg.tow], pose = towed(v, clock), ahead = v.spec.base + 7.2
    q.x = pose.x + pose.dx * ahead; q.z = pose.z + pose.dz * ahead; q.dx = -pose.dx; q.dz = -pose.dz; q.speed = Math.abs(pose.speed); q.s = 0
    return q
  }
  const [s, v] = pace(leg.motion, since), end = lengthOf(leg.path), on = since < leg.motion.time
  spotOn(leg.path, s, p1); spotOn(leg.path, Math.min(s + half, end + half), p2); spotOn(leg.path, s - half, p3)
  const k = (leg.back ? -1 : 1) / (Math.hypot(p2[0] - p3[0], p2[1] - p3[1]) || 1)
  q.x = p1[0]; q.z = p1[1]; q.dx = (p2[0] - p3[0]) * k; q.dz = (p2[1] - p3[1]) * k; q.speed = on ? v * (leg.back ? -1 : 1) : 0; q.s = s
  if (!on && leg.face) { q.dx = leg.face[0]; q.dz = leg.face[1] }
  if (leg.steps) { const [a, b, y0, y1] = leg.steps; q.up = y0 + (y1 - y0) * Math.max(0, Math.min(1, (s - a) / (b - a))) }
  return q
}
const tow: Pose = { ...({} as Pose) }
const towed = (v: Visit, clock: number) => poseOf(v, clock, flat, tow)
/** A cart `by` metres behind its tractor, on the same track */
export function cartOf(place: Place, by: number): { x: number; z: number; dx: number; dz: number } {
  const { path } = place.leg, s = place.s - by
  spotOn(path, s, p1); spotOn(path, s + 1.2, p2); spotOn(path, s - 1.2, p3)
  const l = Math.hypot(p2[0] - p3[0], p2[1] - p3[1]) || 1
  return { x: p1[0], z: p1[1], dx: (p2[0] - p3[0]) / l, dz: (p2[1] - p3[1]) / l }
}

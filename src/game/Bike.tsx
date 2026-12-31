import { useFrame, useThree } from '@react-three/fiber'
import { CuboidCollider, RigidBody, useBeforePhysicsStep, useRapier, type RapierRigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import { Group, PerspectiveCamera, Quaternion, RepeatWrapping, SpotLight, Vector3, WebGLRenderTarget } from 'three'
import { bikeById } from '../config/bikes'
import { appearanceKey, characterById } from '../config/characters'
import { FALL_DAMAGE, MENU, METRES_PER_KM, TIRING } from '../config/economy'
import { pollGamepad, readRideInput, take } from '../input/input'
import { connected, send, useNet } from '../net/client'
import { BikeSim, RIDE_HEIGHT } from '../physics/bikeSim'
import { WalkSim, type Footing } from '../physics/walkSim'
import { startMission, stepMission, type MissionProgress } from '../shared/missions'
import type { Stop } from '../shared/region'
import { PUBLIC_LIMIT } from '../shared/protocol'
import { climbing, remotePoses, rideFrom, bump, debug, distant, fallen, focus, indoors, myPose, nav, nearby } from '../state/live'
import { atArrival } from '../state/arrival'
import { clockText, gameMinutes } from '../state/clock'
import { useHud, useMission, useSettings, useTrip, useUi } from '../state/store'
import { afterwards, chat, order, talkAt } from '../audio/dialogue'
import { stepJourney } from '../shared/journey'
import { START, VALLEY_ONLY } from '../shared/destinations'
import type { Nepal } from '../shared/nepal'
import { inValley } from '../shared/valley'
import { setJourney, useJourney } from '../state/journey'
import { ambience, engine, footstep, horn, munch, shift, sip, type Engine, crashSound, splash } from '../audio/sound'
import { buildMeal, type Meal } from './food'
import { bumpsAt, findRoute, MAP, placeById, roadside, spotOnRoute, surfaceAt, waterAt } from '../world/map'
import { stopPoint } from '../world/Stops'
import { COUNTER, DOOR, PUMP, SEATS } from '../world/structures'
import { buildAvatar } from './avatar'
import { useCameraRig, type View } from './CameraRig'
import { suspension } from './suspension'
import { CRASH_IMPACT, crashSeconds, fall, fallBehind, UP } from './crash'
import { approach, BEFORE_SEAT, besideHop, BESIDE, blend, HOP_OFF, HOP_ON, hopOff, hopOn, PARKED, shifted, sitDown, sitTime, smooth, Stroll, WAIT, WORN, wayToBike, wayToSeat, type Side } from './moves'
import { signals } from './signals'
import { CLIMB_OFF, CLIMB_ON, climbOff, climbOn, perchOf, pillionPose } from './pillion'
import { seatOptions } from './seatOptions'
import { stepActivity } from '../state/activities'
import { record, useProgress, visit } from '../state/progress'
import { decodeCustom } from '../config/custom'
import { withGesture } from './gestures'
import { gesturing, packFlags, useControls } from '../state/controls'
import { warn } from '../state/road'
import { ridingPose, sittingPose, walkingPose, type Pose as Figure } from './rider'

/** Where this rider lines up: behind the start place, one bike length per slot. */
function spawnPoint() {
  const { from, to } = useSettings.getState()
  const { lobby, myId } = useNet.getState()
  const slot = Math.max(0, lobby?.players.findIndex((p) => p.id === myId) ?? 0)
  if (MAP.kind === 'open') {
    // Rejoining a journey under way puts you back on it.
    const j = useJourney.getState()
    const last = j.stops[j.next - 1]
    if (last) return roadside(last.x, last.z, 0)
    // Everyone sets off from New Road Gate, seated and in a line, so they meet: the first a little
    // short of the gate, facing it, the rest on through and along New Road.
    const gate = spotOnRoute(findRoute(START, 'v:basantapur'), 4), along = (slot % PUBLIC_LIMIT) * 3 - 24
    return roadside(gate.x + Math.sin(gate.heading) * along, gate.z - Math.cos(gate.heading) * along, gate.heading)
  }
  const route = findRoute(from, from === to ? MAP.places.find((p) => p.id !== from)!.id : to)
  return spotOnRoute(route, 4 + (slot % 10) * 3)
}

function nearestStop(at: Vector3, kind: Stop['kind'][], local: [number, number, number], reach: number) {
  const point = new Vector3()
  // Rule out the far ones cheaply first: there are hundreds, and this runs every frame.
  return MAP.stops.find((s) => Math.abs(s.x - at.x) < 25 && Math.abs(s.z - at.z) < 25 && kind.includes(s.kind) && stopPoint(s, local, point).distanceTo(at) < reach)
}

export function Bike() {
  const mine = useSettings((s) => s.bikeId)
  // On a friend's bike, it is their machine you are riding.
  const borrowed = useNet((s) => { const me = s.lobby?.players.find((p) => p.id === s.myId); return me?.borrowed ? s.lobby!.players.find((p) => p.id === me.borrowed) : undefined })
  const bikeId = borrowed?.bike ?? mine
  const parked = useRef<{ x: number; y: number; z: number; heading: number } | null>(null)
  const look = useSettings(appearanceKey)
  const camera = useSettings((s) => s.camera)
  const spawn = useUi((s) => s.spawn)
  const missionId = useSettings((s) => s.mission)
  const bike = bikeById(bikeId)
  const ownStyle = useSettings((s) => s.style)
  const style = borrowed?.style ?? ownStyle
  const avatar = useMemo(() => buildAvatar(bike, characterById(look), style), [bike, look, style])
  const table = useMemo(() => new Group(), [])
  const spring = useMemo(() => suspension(avatar, bike), [avatar, bike])
  const flash = useMemo(() => signals(bike), [bike])
  const braking = useRef(false)
  const signalled = useRef(0)
  const meal = useRef<Meal | null>(null)
  const motor = useRef<Engine | null>(null)
  const throttle = useRef(0)
  const heard = useRef({ loan: '', gear: 'N', step: 0, gulp: false, nearWater: 0, waterIn: 0 })
  const { world, rapier } = useRapier()
  const { gl, scene } = useThree()
  const body = useRef<RapierRigidBody>(null)
  const sim = useRef<BikeSim | null>(null)
  const root = useRef<Group>(null)
  const tilt = useRef<Group>(null)
  const walk = useMemo(() => new WalkSim(), [])
  const foot = useRef(walk)
  const footing = useMemo<Footing>(() => {
    const ray = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })
    return {
      below(x, y, z) {
        ray.origin = { x, y: y + 0.5, z }
        ray.dir = { x: 0, y: -1, z: 0 }
        const hit = world.castRay(ray, 9, true, undefined, undefined, undefined, body.current!)
        return hit && y + 0.5 - hit.timeOfImpact
      },
      water: (x, z) => waterAt(x, z)?.y ?? null,
      ahead(x, y, z, dx, dz, reach) {
        ray.origin = { x, y, z }
        ray.dir = { x: dx, y: 0, z: dz }
        const hit = world.castRayAndGetNormal(ray, reach, true)
        if (!hit) return null
        const flat = Math.hypot(hit.normal.x, hit.normal.z)
        // A slope gentle enough to walk up is not a wall; nor is something one is already inside.
        if (flat < 0.75 || hit.timeOfImpact === 0) return null
        return { distance: hit.timeOfImpact, nx: hit.normal.x / flat, nz: hit.normal.z / flat }
      },
    }
  }, [world, rapier])
  const placed = useRef(-1)
  const lamp = useMemo(() => {
    const light = new SpotLight('#fff1cf', 0, 45, 0.55, 0.5, 1.2)
    light.position.set(0, 0.95, -0.7)
    light.target.position.set(0, 0.1, -9)
    return light
  }, [])
  const stopped = useRef(1)
  // What is drawn: the simulation's 60 steps a second, smoothed to however fast the screen refreshes.
  const view = useRef<View>({ heading: 0, lean: 0, pitch: 0, slope: 0, speed: 0, boosting: false, pivoting: false })
  const turned = useRef(new Quaternion())
  const used = useRef({ km: 0, fuel: 0, energy: 0 })
  const motion = useRef({ speed: 0, brake: 0, drive: 0, rough: 0, lean: 0, pitch: 0, hop: 0, paddle: 0, back: 0, slide: 0 })
  /** For counting stunts: whether a hop is under way, and the heading a frame ago */
  const stunts = useRef({ flying: false, heading: 0 })
  const crash = useRef({ t: 0, side: 1 })
  /** Seconds into getting on or off */
  const moving = useRef(0)
  /** Which side they get on or off, and how they were running when they reached the bike */
  const hop = useRef<{ side: Side; from: { pose: Figure; x: number; z: number; yaw: number } | null }>({ side: -1, from: null })
  const gait = useRef<Figure | null>(null)
  /** The last place well inside the valley, where a rider who reaches its edge is turned back */
  const inside = useRef<{ x: number; z: number } | null>(null)
  /** How the bike stands without its rider: leaning on its side stand */
  const standing = useRef({ lean: 0, stand: 0, load: 1 })
  /** On someone else's bike: walking up to it, climbing on, sitting, thrown off with them, or climbing off */
  const behind = useRef({
    phase: 'seated' as 'walk' | 'on' | 'seated' | 'fallen' | 'off', t: 0, worn: false, stroll: null as Stroll | null,
    perch: perchOf('himalayan450'), at: new Vector3(), heading: 0, lean: 0, pitch: 0, pace: 0, brake: 0, drive: 0,
  })
  /** The bike stays put while a passenger climbs on or off it */
  const hold = useRef({ on: false, name: '', since: 0, until: 0 })
  /** Walking somewhere by themselves: to the bike, or to a stool. `free` once the keys were let go */
  const auto = useRef<{ stroll: Stroll; to: 'bike' | 'seat'; free: boolean } | null>(null)
  /** The stool in use; `up` counts seconds into getting up, -1 while staying */
  const stool = useRef({ x: 0, y: 0, z: 0, heading: 0, swivel: 0, lift: 0, leaving: false, up: -1 })
  const midway = useRef({ key: '', x: 0, z: 0 })
  const solo = useRef<MissionProgress>(startMission('none'))
  const clock = useRef({ frame: 0, send: 0, eating: 0 })
  const position = useRef(new Vector3())
  const start = useMemo(() => { const s = spawnPoint(); return [s.x, s.y, s.z] as [number, number, number] }, [])

  // Rear view for the mirrors.
  const rear = useMemo(() => {
    const target = new WebGLRenderTarget(640, 320, { samples: 2 })
    target.texture.wrapS = RepeatWrapping
    target.texture.repeat.x = -1
    target.texture.offset.x = 1
    const eye = new PerspectiveCamera(34, 2, 0.2, 7000) // far enough to include the sky dome
    return { target, eye, look: new Vector3() }
  }, [])
  useEffect(() => () => rear.target.dispose(), [rear])

  // A rider on foot lives in world space, not on the bike.
  useEffect(() => {
    scene.add(table)
    table.visible = false
    return () => {
      scene.remove(table)
      scene.remove(avatar.rider.group)
    }
  }, [scene, table, avatar])
  useEffect(() => () => { motor.current?.stop(); motor.current = null }, [bike, style])

  useEffect(() => {
    if (!useUi.getState().solo) return
    solo.current = startMission(missionId)
    useMission.setState({ id: missionId, progress: 0, done: false, detail: '' })
  }, [missionId, spawn])

  /** At once in the saddle at a spot, ending whatever was going on. */
  const jumpTo = (s: { x: number; y: number; z: number; heading: number }) => {
    sim.current!.reset(s.x, s.y, s.z, s.heading)
    crash.current.t = moving.current = 0
    auto.current = null
    Object.assign(stool.current, { swivel: 0, leaving: false, up: -1 })
    standing.current = { lean: 0, stand: 0, load: 1 }
    hold.current.until = 0
    table.visible = false
    if (useTrip.getState().meal) useTrip.setState({ meal: '' })
    // Somewhere new: wait there until its streets are laid.
    const far = Math.hypot(focus.x - s.x, focus.z - s.z) > 120
    focus.set(s.x, s.y, s.z)
    useUi.setState({ mode: 'riding', crashed: false, panel: null, prompt: '', ...(far ? { worldReady: false } : {}) })
  }

  useBeforePhysicsStep(() => {
    if (!body.current) return
    sim.current ??= new BikeSim(rapier, world, body.current, bike, surfaceAt, waterAt, bumpsAt)
    sim.current.bike = bike
    const p = body.current.translation()
    if (placed.current !== spawn) {
      placed.current = spawn
      jumpTo(spawnPoint())
    }
    const [x0, z0, x1, z1] = MAP.area
    const v = VALLEY_ONLY && MAP.kind === 'open' ? (MAP as Nepal).valley : undefined
    if (v) {
      const edge = Math.min(v.halfX - Math.abs(p.x - v.x), v.halfZ - Math.abs(p.z - v.z))
      if (edge > 95) inside.current = { x: p.x, z: p.z }
      else if (edge < 60 && inside.current) {
        const s = roadside(inside.current.x, inside.current.z, sim.current.state.heading + Math.PI)
        sim.current.reset(s.x, s.y, s.z, s.heading)
        warn('The road beyond the valley is locked for now')
      }
    }
    // R sits you straight back on the bike, whatever you were doing; only a passenger has to ask to get off.
    if (take('reset') && useUi.getState().mode !== 'pillion') jumpTo(roadside(p.x, p.z, sim.current.state.heading, p.y))
    // Never left under the ground, whatever happened.
    if (p.y < -600 || (v && inValley(v, p.x, p.z) && p.y < v.ground(p.x, p.z) - 8) || p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) {
      const s = roadside(p.x, p.z, sim.current.state.heading)
      sim.current.reset(s.x, s.y, s.z, s.heading)
    }
    if (rideFrom.at) {
      const { at } = rideFrom
      rideFrom.at = null
      jumpTo(at)
    }
    if (import.meta.env.DEV && debug.teleport) {
      const t = debug.teleport
      sim.current.reset(t.x, t.y, t.z, t.heading)
      debug.teleport = undefined
    }
    let input = readRideInput()
    const up = take('up'), down = take('down')
    input = { ...input, engine: useControls.getState().engine, manual: useSettings.getState().manual, shift: up ? 1 : down ? -1 : 0 }
    braking.current = input.brake > 0.05 || !!input.stop || input.rearBrake
    const { mode, panel } = useUi.getState()
    if (mode !== 'riding' || crash.current.t > 0 || (hold.current.on && Math.abs(sim.current.state.speed) < 2) || panel === 'arrived' || panel === 'asleep' || panel === 'dawn') input = { throttle: 0, brake: 0, steer: 0, rearBrake: false, stop: true }
    else if (useTrip.getState().fuel <= 0) {
      // Out of petrol: push it, slowly.
      input = { ...input, boost: false, elephant: false, burnout: false, throttle: sim.current.state.speed > 2 ? 0 : input.throttle * 0.25 }
    }
    // A battered bike pulls less until it has been repaired.
    input = { ...input, throttle: input.throttle * (1 - useTrip.getState().damage * 0.45) }
    // The clutch is fed in by itself for these, so the engine is heard working.
    throttle.current = sim.current.state.pivoting ? Math.max(0.7, input.throttle) : input.throttle
    if (bump.keep < 1) {
      const v = body.current.linvel()
      body.current.setLinvel({ x: v.x * bump.keep, y: v.y, z: v.z * bump.keep }, true)
      bump.keep = 1
    }
    sim.current.step(world.timestep, input)
    const s = sim.current.state
    if (!crash.current.t && (s.impact > CRASH_IMPACT || s.tipped || (import.meta.env.DEV && debug.crash)) && useUi.getState().mode === 'riding') {
      debug.crash = false
      // Thrown to the left, where the bike will lie, unless there is more room on the right.
      const room = (side: number) => world.castRay(new rapier.Ray({ x: p.x, y: p.y, z: p.z }, { x: Math.cos(s.heading) * side, y: 0, z: Math.sin(s.heading) * side }), 4, true, undefined, undefined, undefined, body.current!)?.timeOfImpact ?? 4
      crash.current = { t: 0.001, side: room(-1) > 3.6 || room(-1) >= room(1) ? -1 : 1 }
      useUi.setState({ crashed: true, panel: null })
      useTrip.setState((t) => ({ damage: Math.min(1, t.damage + FALL_DAMAGE) }))
      crashSound()
    }
  })

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    if (import.meta.env.DEV) { debug.gl = gl; debug.scene = scene }
    pollGamepad(dt)
    if (take('horn')) { horn('bike'); send('horn'); record('horns', 1) }
    const s = sim.current?.state
    const pos = position.current
    root.current?.getWorldPosition(pos)
    // The drawn bike follows only while time runs; just after a jump the body itself is ahead of it.
    const real = body.current?.translation()
    if (real && Math.hypot(real.x - pos.x, real.z - pos.z) > 20) pos.set(real.x, real.y, real.z)
    if (!s || !tilt.current) { focus.copy(pos); return }
    const ui = useUi.getState()
    const { model, rider } = avatar
    const me = foot.current
    const riding = ui.mode === 'riding'
    focus.copy(riding ? pos : me.position)
    const speed = Math.abs(s.speed)
    const riding0 = () => useUi.getState().mode === 'riding'

    const drawn = view.current
    const k = 1 - Math.exp(-28 * dt)
    root.current!.getWorldQuaternion(turned.current)
    drawn.heading = -2 * Math.atan2(turned.current.y, turned.current.w)
    drawn.lean += (s.lean - drawn.lean) * k
    drawn.pitch += (s.pitch - drawn.pitch) * k
    drawn.slope += (s.slope - drawn.slope) * k
    drawn.speed = s.speed
    drawn.boosting = s.boostLeft > 0
    drawn.pivoting = s.pivoting
    if (riding) standing.current = { lean: 0, stand: 0, load: standing.current.load }
    else if (ui.mode === 'walking' || ui.mode === 'eating') standing.current = { lean: -PARKED, stand: 1, load: 0 }
    model.setStand(standing.current.stand)
    tilt.current.rotation.set(drawn.pitch + s.stunt, 0, -drawn.lean - standing.current.lean, 'YXZ')
    // A wheelie turns about the back wheel, a stoppie about the front one.
    const pivot = (s.stunt > 0 ? 1 : -1) * (bike.wheelbase / 2)
    tilt.current.position.set(0, Math.sin(s.stunt) * pivot - s.bounce, (1 - Math.cos(s.stunt)) * pivot)
    const switches = useControls.getState()
    if (flash.group.parent !== avatar.group) avatar.group.add(flash.group)
    flash.set({ lamp: switches.lamp, left: switches.indicator < 0, right: switches.indicator > 0, brake: braking.current && riding0() })
    // The indicator cancels itself once the turn is made.
    if (switches.indicator) {
      signalled.current += s.steer * switches.indicator * Math.min(speed, 12) * dt
      if (signalled.current > 3 && Math.abs(s.steer) < 0.15) { useControls.setState({ indicator: 0 }); signalled.current = 0 }
    } else signalled.current = 0
    // The bars turn a lot at walking pace and only slightly at speed.
    model.setSteer(s.steer * (0.07 + 0.45 / (1 + speed * 0.35)))
    model.wheels.forEach((w, i) => (w.rotation.x -= ((s.speed + (i ? s.spin : 0)) * dt) / 0.32))
    spring(dt, s.speed, s.surface, s, standing.current.load)
    const trip = useTrip.getState()
    model.drawDash({ kmh: speed * 3.6, gear: s.gearLabel, rpm: s.rpm, fuel: trip.fuel, km: trip.km, range: trip.fuel * bike.fuel * bike.mileage, clock: clockText(gameMinutes()), turn: nav.turn })

    if (riding && ui.worldReady && !ui.menu) {
      record('km', (speed * dt) / METRES_PER_KM)
      record('topKmh', speed * 3.6 > useProgress.getState().stats.topKmh + 1 ? speed * 3.6 : 0)
      if (s.stunt > 0.15) record('wheelie', dt)
      if (s.stunt < -0.15) record('stoppie', dt)
      const turned = s.heading - stunts.current.heading
      if (s.pivoting && readRideInput().elephant) record('spins', Math.abs(Math.atan2(Math.sin(turned), Math.cos(turned))) / (Math.PI * 2))
      if (s.flying && !stunts.current.flying) record('hops', 1)
      stunts.current = { flying: s.flying, heading: s.heading }
      if (s.surface === 'snow') record('snow', (speed * dt) / METRES_PER_KM)
      // Mileage in km per litre, worse when boosting or revving hard.
      const km = (speed * dt) / METRES_PER_KM
      const thirst = (s.boostLeft > 0 ? 1.8 : 1) * (s.rpm > 7500 ? 1.25 : 1)
      const u = used.current
      u.km += km
      u.fuel += (km * thirst) / bike.mileage / bike.fuel
      u.energy += speed > 1 ? TIRING * dt : 0
      // Handed over a few times a second: every change redraws the trip panel.
      if (clock.current.frame % 10 === 0) {
        useTrip.setState({ km: trip.km + u.km, fuel: Math.max(0, trip.fuel - u.fuel), energy: Math.max(0, trip.energy - u.energy) })
        used.current = { km: 0, fuel: 0, energy: 0 }
      }
    }

    // ---- sound ----
    const h = heard.current
    motor.current ??= engine(bike.id, 'bike', decodeCustom(style).exhaust)
    motor.current.set(s.rpm || 900, throttle.current, riding && !ui.menu && trip.fuel > 0 && useControls.getState().engine ? 1 : 0)
    if (s.gearLabel !== h.gear) { if (riding) shift(); h.gear = s.gearLabel }
    if ((h.waterIn -= dt) < 0) {
      h.waterIn = 0.5
      let d = 80
      for (const r of MAP.rivers) for (const p of r.points) if (Math.abs(p[0] - focus.x) < d && Math.abs(p[2] - focus.z) < d) d = Math.hypot(p[0] - focus.x, p[2] - focus.z)
      h.nearWater = Math.max(0, 1 - d / 80)
    }
    const town = 'paved' in MAP ? (MAP as import('../shared/nepal').Nepal).paved(focus.x, focus.z) : false
    ambience({ speed: riding ? speed : 0, surface: s.surface, braking: riding && throttle.current === 0 && s.speed > 8 && readRideInput().brake > 0.5, spin: riding ? (Math.abs(s.drift) > 0.12 ? 5 : s.spin) : 0, town, water: h.nearWater, quiet: ui.menu })
    const female = !!characterById(look).female

    // ---- getting off, walking, eating, refuelling ----
    const bikeGround = new Vector3(pos.x, pos.y - RIDE_HEIGHT, pos.z)
    const use = take('use'), dismount = take('dismount'), jump = take('jump')
    const arrived = atArrival()
    let prompt = ''
    const seat = seatOptions(riding, speed, me.position)
    const swap = take('seat')
    // Not half-way through climbing on or sitting down.
    const settled = riding || (ui.mode === 'pillion' && behind.current.phase === 'seated') || (ui.mode === 'walking' && !auto.current)
    if (swap && seat.action && settled && !crash.current.t) send('seat', seat.action)
    // Just borrowed: climb on where the owner left it. Handed back: return to your own.
    const loan = borrowed?.id ?? ''
    if (loan !== heard.current.loan) {
      const theirs = loan ? remotePoses.get(loan)?.pose : null
      const at = sim.current!.state, b = body.current!.translation()
      if (theirs) {
        parked.current ??= { x: b.x, y: b.y, z: b.z, heading: at.heading }
        rideFrom.at = { x: theirs[0], y: theirs[1] + 0.9, z: theirs[2], heading: theirs[3] }
      } else if (parked.current && !riding) {
        sim.current!.reset(parked.current.x, parked.current.y, parked.current.z, parked.current.heading)
        parked.current = null
      } else parked.current = null
      heard.current.loan = loan
      auto.current = null
    }
    const myRow = useNet.getState().lobby?.players.find((p) => p.id === useNet.getState().myId)
    const driver = myRow?.pillion ? remotePoses.get(myRow.pillion) : undefined
    const back = behind.current
    /** From the directions of the bike sat behind to the world's */
    const byTheirs = (x: number, z: number) => ({ x: back.at.x + Math.cos(back.heading) * x - Math.sin(back.heading) * z, z: back.at.z + Math.sin(back.heading) * x + Math.cos(back.heading) * z })
    if (driver && ui.mode !== 'pillion') {
      const owner = useNet.getState().lobby?.players.find((p) => p.id === myRow!.pillion)
      const machine = useNet.getState().lobby?.players.find((p) => p.id === owner?.borrowed) ?? owner
      back.perch = perchOf(machine?.bike ?? bikeId, machine?.style)
      const [x, y, z, heading, lean, pitch] = driver.pose
      back.at.set(x, y, z)
      Object.assign(back, { heading, lean, pitch, t: 0, worn: false, pace: 0, brake: 0, drive: 0, stroll: null, phase: 'seated' })
      if (ui.mode === 'walking') {
        // Walk round to its left and climb on. (After swapping seats one simply stays on.)
        const dx = me.position.x - x, dz = me.position.z - z, cos = Math.cos(heading), sin = Math.sin(heading)
        back.stroll = new Stroll(wayToBike(cos * dx + sin * dz, cos * dz - sin * dx, WAIT).map((p) => byTheirs(p.x, p.z)), heading)
        back.phase = 'walk'
      }
      scene.add(rider.group)
      useUi.setState({ mode: 'pillion', panel: null })
    }
    if (!myRow?.pillion && ui.mode === 'pillion' && back.phase !== 'off') {
      if (back.phase === 'seated' && Math.abs(back.pace) < 2) { back.phase = 'off'; back.t = 0 }
      else {
        if (back.phase !== 'walk') { const p = byTheirs(WAIT.x, WAIT.z); me.place(p.x, footing.below(p.x, back.at.y, p.z) ?? back.at.y, p.z, back.heading) }
        useUi.setState({ mode: 'walking' })
      }
    }
    climbing.on = ui.mode === 'pillion' && (back.phase === 'on' || back.phase === 'off')
    // Someone climbing on or off this bike: keep it still for them, though not for ever.
    const held = hold.current, players = useNet.getState().lobby?.players
    const passenger = players?.find((p) => p.connected && p.pillion === myRow?.id)
    const busy = !riding ? undefined : passenger ? (remotePoses.get(passenger.id)?.pose[8] === 4 ? undefined : passenger)
      : players?.find((p) => { const q = p.id !== myRow?.id && remotePoses.get(p.id)?.pose; return q && q[8] === 10 && Math.hypot(q[9] - pos.x, q[11] - pos.z) < 2.5 })
    held.since = busy ? held.since + dt : 0
    held.on = (!!busy && held.since < 16) || performance.now() < held.until
    held.name = busy?.name ?? passenger?.name ?? ''
    if (riding && !crash.current.t) standing.current.load = 1 + (passenger && !busy ? 0.7 : 0)
    /** From the bike's directions to the world's */
    const byBike = (x: number, z: number) => ({ x: bikeGround.x + Math.cos(s.heading) * x - Math.sin(s.heading) * z, z: bikeGround.z + Math.sin(s.heading) * x + Math.cos(s.heading) * z })
    /** Room to stand on this side of the bike */
    const clearSide = (side: Side) => !footing.ahead(bikeGround.x + Math.cos(s.heading) * side * 0.5, bikeGround.y + 0.9, bikeGround.z + Math.sin(s.heading) * side * 0.5, Math.cos(s.heading) * side, Math.sin(s.heading) * side, 0.8)
    /** The rider shifts with what the bike is doing. */
    const saddle = () => {
      // The foot comes up on to its peg for a hop.
      stopped.current += ((speed < 0.6 && !s.flying ? 1 : 0) - stopped.current) * Math.min(1, dt * (s.flying ? 22 : 6))
      const m = motion.current
      const gain = (speed - m.speed) / Math.max(dt, 1e-3)
      const ease = Math.min(1, dt * 5)
      m.brake += (Math.min(1, Math.max(0, -gain / 7)) - m.brake) * ease
      m.drive += (Math.min(1, Math.max(0, gain / 5)) - m.drive) * ease
      m.rough += (Math.max(s.surface === 'asphalt' || s.surface === 'snow' ? 0 : 1, bumpsAt(bikeGround.x, bikeGround.z) / 2.5) - m.rough) * ease
      m.speed = speed
      m.lean = s.lean
      m.pitch = s.slope
      m.hop += ((s.flying ? 1 : 0) - m.hop) * Math.min(1, dt * 12)
      // Backwards the bike is walked, both feet on the ground.
      m.paddle += ((s.speed < -0.12 && !s.flying ? 1 : 0) - m.paddle) * Math.min(1, dt * 7)
      // Each time it starts from the same step, and feet do not jump.
      m.back = m.paddle < 0.02 ? 0 : m.back + Math.max(0, -s.speed) * dt
      m.slide += (Math.max(-1, Math.min(1, s.drift / 0.2)) - m.slide) * Math.min(1, dt * 11)
      return ridingPose(model, s.steer, stopped.current, m)
    }
    if (ui.mode === 'pillion') {
      auto.current = null
      table.visible = false
      rider.setFirstPerson(false)
      // Seconds into the rider's own fall: whoever sits behind falls too.
      let thrown = 0, side = 1
      if (driver && back.phase !== 'off') {
        const [x, y, z, heading, lean, pitch, pace] = driver.pose
        const late = Math.min(0.25, (performance.now() - driver.at) / 1000), ahead = late * pace
        const tx = x + Math.sin(heading) * ahead, tz = z - Math.cos(heading) * ahead
        const k = Math.hypot(tx - back.at.x, tz - back.at.z) > 8 ? 1 : 1 - Math.exp(-14 * dt)
        back.at.set(back.at.x + (tx - back.at.x) * k, back.at.y + (y - back.at.y) * k, back.at.z + (tz - back.at.z) * k)
        const gain = (pace - back.pace) / Math.max(dt, 1e-3), ease = Math.min(1, dt * 5)
        back.pace += (pace - back.pace) * Math.min(1, dt * 8)
        back.brake += (Math.min(1, Math.max(0, -gain / 40)) - back.brake) * ease
        back.drive += (Math.min(1, Math.max(0, gain / 30)) - back.drive) * ease
        Object.assign(back, { heading, lean, pitch })
        if (driver.pose[8] === 0 && driver.pose[13]) { thrown = Math.abs(driver.pose[13]) + late; side = Math.sign(driver.pose[13]) }
      }
      if (thrown) {
        back.t = back.phase === 'fallen' ? back.t + dt + (thrown - back.t - dt) * Math.min(1, dt * 2.5) : thrown
        back.phase = 'fallen'
        // A rider who skipped the rest of the fall is back in the saddle, and so is whoever sat behind.
      } else if (back.phase === 'fallen') Object.assign(back, { phase: back.t < crashSeconds(side) - 1 ? 'seated' : 'on', t: 0, worn: true })
      // Already under way: no time left for climbing on.
      if ((back.phase === 'walk' || back.phase === 'on') && Math.abs(back.pace) > 2) back.phase = 'seated'
      const seated = pillionPose(back.perch, { speed: back.pace, lean: back.lean, brake: back.brake, drive: back.drive })
      const place = (x: number, z: number, yaw: number) => {
        const p = byTheirs(x, z), floor = footing.below(p.x, back.at.y, p.z) ?? back.at.y
        rider.group.position.set(p.x, back.at.y + (Math.abs(floor - back.at.y) < 0.5 && (x || z) ? floor - back.at.y : 0), p.z)
        rider.group.rotation.set(0, -(back.heading + yaw), 0)
        rider.group.updateWorldMatrix(false, false)
      }
      rider.setHelmet(true)
      avatar.helmet.show(back.phase === 'walk' ? 0 : null)
      if (back.phase === 'walk') {
        rider.setHelmet(false)
        const there = back.stroll!.step(dt, me, footing.below)
        rider.group.position.copy(me.position)
        rider.group.rotation.set(0, -me.heading, 0)
        rider.pose(walkingPose(me.phase, me.speed, me))
        if (there) Object.assign(back, { phase: 'on', t: 0, worn: false })
      } else if (back.phase === 'fallen') {
        const f = fallBehind(back.t, side, seated)
        place(f.x, f.z, f.yaw)
        rider.pose(f.pose)
        me.position.copy(rider.group.position)
        me.heading = back.heading
      } else if (back.phase === 'on' || back.phase === 'off') {
        const on = back.phase === 'on'
        back.t += dt
        const move = on ? climbOn(back.t, back.perch, seated, back.worn) : climbOff(back.t, back.perch, seated)
        place(0, 0, 0)
        rider.setHelmet(move.helmet)
        avatar.helmet.show(move.helmet ? null : 0)
        rider.pose(move.pose)
        const at = byTheirs(move.pose.hip.x, move.pose.hip.z)
        me.position.set(at.x, back.at.y, at.z)
        me.heading = back.heading
        if (on && back.t >= CLIMB_ON - (back.worn ? WORN : 0)) back.phase = 'seated'
        if (!on && back.t >= CLIMB_OFF) {
          const p = byTheirs(WAIT.x, WAIT.z)
          me.place(p.x, footing.below(p.x, back.at.y, p.z) ?? back.at.y, p.z, back.heading)
          useUi.setState({ mode: 'walking' })
        }
      } else {
        me.position.copy(back.at)
        me.heading = back.heading
        rider.group.position.copy(back.at)
        rider.group.rotation.set(back.pitch, -back.heading, -back.lean, 'YXZ')
        rider.group.updateWorldMatrix(false, false)
        rider.pose(withGesture(seated, gesturing()))
      }
      prompt = back.phase === 'fallen' ? (back.t < UP ? 'Ouch! Getting up…' : '') : back.phase !== 'seated' ? '' : seat.prompt || 'Riding pillion. Ask your rider to stop to get off.'
    } else if (riding) {
      auto.current = null
      if (rider.group.parent !== avatar.group) avatar.group.add(rider.group)
      rider.group.position.set(0, 0, 0)
      rider.group.rotation.set(0, 0, 0)
      rider.setHelmet(true)
      avatar.helmet.show(null)
      const seated = withGesture(saddle(), gesturing())
      const c = crash.current
      // Lying there takes as long as it takes; after that, holding the throttle hurries things along.
      if (c.t) c.t += dt * (c.t > 1.7 && !ui.panel && !ui.menu && !ui.chatting && readRideInput().throttle > 0.3 ? 1.6 : 1)
      if (c.t >= crashSeconds(c.side)) {
        c.t = 0
        standing.current.load = 1
        useUi.setState({ crashed: false })
        // Whoever was behind climbs back on before they set off.
        if (passenger) held.until = performance.now() + 700
      }
      if (c.t) {
        const f = fall(c.t, c.side, model, seated, drawn.pitch)
        const cos = Math.cos(s.heading), sin = Math.sin(s.heading)
        if (rider.group.parent !== scene) scene.add(rider.group)
        const fx = bikeGround.x + cos * f.x - sin * f.z, fz = bikeGround.z + sin * f.x + cos * f.z
        const floor = f.x || f.z ? footing.below(fx, bikeGround.y, fz) ?? bikeGround.y : bikeGround.y
        // On whatever ground is there, eased over kerbs.
        if (c.t < 0.1) me.position.y = bikeGround.y
        if (Math.abs(floor - bikeGround.y) < 0.6) me.position.y += (floor - me.position.y) * (1 - Math.exp(-14 * dt))
        rider.group.position.set(fx, me.position.y, fz)
        rider.group.rotation.set(0, -(s.heading + f.yaw), 0)
        rider.group.updateWorldMatrix(false, false)
        fallen.x = rider.group.position.x
        fallen.z = rider.group.position.z
        rider.pose(f.pose)
        // The bike lies on its left until it is picked up.
        tilt.current!.rotation.z = -drawn.lean - f.lean
        model.setStand(f.stand)
        standing.current.load = f.load
      } else rider.pose(seated)
      rider.setFirstPerson(camera === 'pov' && !c.t)
      table.visible = false
      const pump = nearestStop(bikeGround, ['petrol'], PUMP, 5.5)
      const food = nearestStop(bikeGround, ['restaurant', 'stall'], COUNTER, 8)
      const inn = nearestStop(bikeGround, ['hotel'], DOOR, 12)
      if (c.t) prompt = c.t < UP ? 'Ouch! Getting up…   ·   Hold W to hurry   ·   R  Back on the bike' : 'Hold W to hurry   ·   R  Back on the bike'
      else if (held.on && held.name) prompt = `Hold still: ${held.name} is getting ${busy && !busy.pillion ? 'off' : 'on'}`
      else if (speed < 1.5) {
        const person = nearby.walker
        if (!useControls.getState().engine && !pump && !food && !inn && !arrived) prompt = 'I  Start the engine   ·   F  Get off'
        else if (pump) prompt = 'E  Petrol and repairs   ·   F  Get off'
        else if (food) prompt = `F  Get off and eat at ${food.name}`
        else if (arrived) prompt = 'E  Next destination or hotel   ·   F  Get off'
        else if (inn) prompt = `F  Get off and stay at ${inn.name}`
        else prompt = trip.fuel <= 0 ? 'Out of petrol. Hold W to push to a pump.' : person ? 'E  Talk' : ''
        if (use && pump) { useUi.setState({ panel: 'fuel', panelStop: pump.name }); talkAt('petrol', female) }
        else if (use && arrived) useUi.setState({ panel: 'arrived' })
        else if (use && person) { person.engage(); chat(person.female, female) }
        if (dismount) {
          me.place(bikeGround.x, bikeGround.y, bikeGround.z, s.heading)
          moving.current = 0
          // To the left, on the stand's side, unless something is in the way there.
          hop.current = { side: clearSide(-1) ? -1 : clearSide(1) ? 1 : -1, from: null }
          useUi.setState({ mode: 'dismounting', panel: null })
        }
      } else if (food && speed < 9) prompt = `${food.name}: stop and press F to eat`
    } else if (ui.mode === 'mounting' || ui.mode === 'dismounting') {
      const on = ui.mode === 'mounting'
      if (rider.group.parent !== scene) scene.add(rider.group)
      rider.setFirstPerson(false)
      table.visible = false
      // Someone already on the throttle is in a hurry. Nobody steps off before the bike stands still.
      const eager = !ui.panel && !ui.menu && !ui.chatting && Math.abs(readRideInput().throttle) > 0.3
      if (on || speed < 0.15) moving.current += dt * (eager ? 1.6 : 1)
      const t = moving.current
      const { side: way, from } = hop.current
      climbing.side = way
      const move = (on ? hopOn : hopOff)(t, way, model, saddle(), avatar.helmet.rest, drawn.pitch)
      standing.current = { lean: move.lean, stand: move.stand, load: move.load }
      tilt.current.rotation.z = -drawn.lean - move.lean
      model.setStand(move.stand)
      rider.setHelmet(move.helmet)
      const side = byBike(BESIDE.x * -way, BESIDE.z)
      const floor = footing.below(side.x, bikeGround.y, side.z) ?? bikeGround.y
      const y = Math.abs(floor - bikeGround.y) < 0.5 ? bikeGround.y + (floor - bikeGround.y) * besideHop(on ? t : HOP_ON * (1 - t / HOP_OFF)) : bikeGround.y
      rider.group.position.set(bikeGround.x, y, bikeGround.z)
      rider.group.rotation.set(0, -s.heading, 0)
      rider.group.updateWorldMatrix(false, false)
      // Straight out of the run, without stopping first.
      rider.pose(on && from && t < 0.24 ? blend(shifted(from.pose, from.x, from.z, from.yaw), move.pose, smooth(t / 0.24)) : move.pose)
      avatar.helmet.show(move.helmet ? null : move.carry)
      const at = byBike(move.pose.hip.x, move.pose.hip.z)
      me.position.set(at.x, y, at.z)
      me.heading = s.heading
      if (on && t >= HOP_ON) useUi.setState({ mode: 'riding' })
      else if (!on && t >= HOP_OFF) {
        me.place(side.x, y, side.z, s.heading)
        useUi.setState({ mode: 'walking' })
      }
    } else {
      if (rider.group.parent !== scene) scene.add(rider.group)
      rider.setFirstPerson(false)
      rider.setHelmet(false)
      avatar.helmet.show(0)
      const counter = nearestStop(me.position, ['restaurant', 'stall'], COUNTER, 3.2)
      const pump = nearestStop(me.position, ['petrol'], PUMP, 3.5)
      const toBike = me.position.distanceTo(bikeGround), nearBike = toBike < 2.2
      /** Near enough to run to it, with nothing in between */
      const reachable = nearBike || (toBike < 25 && Math.abs(me.position.y - bikeGround.y) < 3 && !footing.ahead(me.position.x, me.position.y + 0.9, me.position.z, (bikeGround.x - me.position.x) / toBike, (bikeGround.z - me.position.z) / toBike, toBike - 1.1))
      const inn = indoors.kind === 'hotel' ? MAP.stops.find((x) => x.id === indoors.id) : nearestStop(me.position, ['hotel'], DOOR, 4.5)
      if (ui.mode === 'walking') {
        const input = ui.panel || ui.menu || ui.chatting ? null : readRideInput()
        const going = auto.current
        if (going?.to === 'bike') {
          // Any fresh key press takes back control.
          const pressed = !!input && (Math.abs(input.throttle - input.brake) > 0.3 || Math.abs(input.steer) > 0.3)
          if (!pressed) going.free = true
          else if (going.free) auto.current = null
        }
        let there = false
        if (auto.current) there = auto.current.stroll.step(dt, me, footing.below)
        else me.step(dt, { move: input ? input.throttle - input.brake : 0, turn: input?.steer ?? 0, run: !!input?.boost, jump: !!input && jump }, footing)
        const v = VALLEY_ONLY && MAP.kind === 'open' ? (MAP as Nepal).valley : undefined
        if (v) {
          me.position.x = Math.max(v.x - v.halfX + 65, Math.min(v.x + v.halfX - 65, me.position.x))
          me.position.z = Math.max(v.z - v.halfZ + 65, Math.min(v.z + v.halfZ - 65, me.position.z))
        }
        // A foot comes down at every half turn of the gait.
        const step = Math.floor(me.phase / Math.PI)
        if (step !== h.step && me.grounded) {
          h.step = step
          const under = surfaceAt(me.position.x, me.position.z)
          if (me.depth > 0.05) splash(Math.min(0.25, 0.05 + me.depth * 0.2))
          else footstep(indoors.id ? 'wood' : under === 'snow' ? 'snow' : town || under === 'asphalt' ? 'paved' : 'dirt', Math.abs(me.speed) > 2.4)
        }
        gait.current = walkingPose(me.phase, me.speed, me)
        rider.pose(withGesture(gait.current, gesturing()))
        rider.group.position.copy(me.position)
        rider.group.position.y += me.lift
        rider.group.rotation.set(0, -me.heading, -me.bank, 'YXZ')
        // An empty plate stays on its table; one from the lap is handed back.
        if (!stool.current.swivel) table.visible = false
        const person = counter || pump || inn ? null : nearby.walker
        prompt = counter ? `E  Talk and order at ${counter.name}` : pump ? 'E  Petrol and repairs' : inn ? `E  Stay the night at ${inn.name}` : person ? 'E  Talk' : arrived ? `E  Next destination or hotel   ·   ${reachable ? 'F  Ride' : 'R  Back on the bike'}` : reachable ? (nearBike ? 'F  Ride' : 'F  Run to the bike') : 'R  Back on the bike'
        if (auto.current) prompt = ''
        else if (use && counter) { useUi.setState({ panel: 'food', panelStop: counter.id }); talkAt(counter.kind, female) }
        else if (use && pump) { useUi.setState({ panel: 'fuel', panelStop: pump.name }); talkAt('petrol', female) }
        else if (use && inn) useUi.setState({ panel: 'hotel', panelStop: inn.name })
        else if (use && !person && arrived) useUi.setState({ panel: 'arrived' })
        else if (use && person) { person.engage(); chat(person.female, female) }
        if (dismount && reachable && me.grounded && !auto.current) {
          const dx = me.position.x - bikeGround.x, dz = me.position.z - bikeGround.z
          const cos = Math.cos(s.heading), sin = Math.sin(s.heading)
          const x = cos * dx + sin * dz, z = cos * dz - sin * dx
          // Whichever side is nearer, unless a wall is hard up against it.
          const near: Side = x < 0 ? -1 : 1
          const { side, way } = approach(x, z, clearSide(near) || !clearSide(-near as Side) ? near : (-near as Side))
          hop.current = { side, from: null }
          auto.current = { stroll: new Stroll(way.map((p) => byBike(p.x, p.z)), s.heading, true), to: 'bike', free: false }
          useUi.setState({ panel: null })
        }
        if (there && auto.current?.to === 'bike') {
          auto.current = null
          moving.current = 0
          const dx = me.position.x - bikeGround.x, dz = me.position.z - bikeGround.z, cos = Math.cos(s.heading), sin = Math.sin(s.heading), off = me.heading - s.heading
          hop.current.from = { pose: gait.current!, x: cos * dx + sin * dz, z: cos * dz - sin * dx, yaw: Math.atan2(Math.sin(off), Math.cos(off)) }
          useUi.setState({ mode: 'mounting', panel: null })
        }
        if (there && auto.current?.to === 'seat') {
          auto.current = null
          const q = stool.current
          me.place(q.x, q.y, q.z, q.heading)
          clock.current.eating = 0
          table.clear()
          meal.current = buildMeal(trip.meal === 'breakfast' ? 'selroti' : trip.meal)
          table.add(meal.current.group)
          useUi.setState({ mode: 'eating' })
        } else if (ui.panel === null && trip.meal && auto.current?.to !== 'seat') {
          // An order was placed: go and sit down.
          const stop = MAP.stops.find((x) => x.id === ui.panelStop)
          if (stop) {
            // Everyone in the group has their own stool.
            const { lobby, myId } = useNet.getState()
            const slot = Math.max(0, lobby?.players.findIndex((p) => p.id === myId) ?? 0)
            const kind = stop.kind === 'stall' ? 'stall' : 'restaurant'
            const place = SEATS[kind][slot % 10]
            const [sx, sz, turned] = place
            const seat = stopPoint(stop, [sx, 0, sz])
            const dx = me.position.x - stop.x, dz = me.position.z - stop.z
            const cos = Math.cos(stop.facing), sin = Math.sin(stop.facing)
            const { way, swivel } = wayToSeat(kind, place, cos * dx + sin * dz, cos * dz - sin * dx)
            const heading = stop.facing + turned * Math.PI
            stool.current = { x: seat.x, y: seat.y, z: seat.z, heading, swivel, lift: 0, leaving: false, up: -1 }
            table.visible = false
            auto.current = { stroll: new Stroll(way.map((p) => stopPoint(stop, [p.x, 0, p.z])), heading + swivel), to: 'seat', free: false }
            order(trip.meal === 'breakfast' ? 'selroti' : trip.meal, female)
          }
        }
      } else {
        const q = stool.current
        const served = meal.current!
        const down = sitTime(q.swivel), atTable = q.swivel !== 0
        // Counted from when they are settled.
        const t = (clock.current.eating += dt) - down
        // A moment for the order to arrive, then sips of a drink or mouthfuls of food.
        const busy = t > 2.5 && t < 11 && !q.leaving
        const reach = busy ? Math.max(0, Math.sin((t - 2.5) * (served.drink ? 1.5 : 2.6))) ** (served.drink ? 0.8 : 2) : 0
        q.lift += (reach - q.lift) * (1 - Math.exp(-20 * dt))
        const { lift } = q
        // The glass goes down before they stand.
        if (q.leaving && lift < 0.02) q.up = q.up < 0 ? 0 : q.up + dt
        const gulp = lift > 0.93
        if (gulp && !h.gulp) (served.drink ? sip : munch)()
        h.gulp = gulp
        const sat = q.up >= 0 ? sitDown(Math.max(0, down - q.up), q.swivel, served.drink) : t < 0 ? sitDown(t + down, q.swivel, served.drink) : { pose: sittingPose(lift, atTable, served.drink), yaw: 0 }
        rider.group.position.copy(me.position)
        rider.group.rotation.set(0, -(me.heading + sat.yaw), 0)
        rider.group.updateWorldMatrix(false, false)
        rider.pose(sat.pose)
        table.visible = t > 1.8 && (atTable || q.up < 0)
        const fx = Math.sin(me.heading), fz = -Math.cos(me.heading)
        // On the table, or on the lap where there is none.
        const [ahead, up, aside] = atTable ? [0.42, 0.76, served.drink ? 0.17 : 0] : [0.33, 0.7, 0]
        const rest = new Vector3(me.position.x + fx * ahead - fz * aside, me.position.y + up, me.position.z + fz * ahead + fx * aside)
        // With no table to put it on, a glass stays in the hand.
        const held = !served.drink ? 0 : atTable ? Math.min(1, lift / 0.12) : 1
        if (held > 0) {
          // In the right hand, on its way to the mouth and tipping as it arrives.
          rider.group.updateWorldMatrix(true, true)
          if (!rider.rightHand?.(served.group.position)) served.group.position.copy(sat.pose.hands[1]).applyAxisAngle(new Vector3(0, 1, 0), -me.heading).add(me.position)
          // Held in the fingers, just in front of them.
          served.group.position.x += fx * 0.035
          served.group.position.z += fz * 0.035
          served.group.position.y -= 0.045
          served.group.position.lerp(rest, 1 - held)
          served.group.rotation.set(0, -me.heading, 0)
          served.group.rotateX(Math.max(0, lift - 0.6) * 1.7)
        } else {
          served.group.position.copy(rest)
          served.group.rotation.set(0, -me.heading, 0)
        }
        served.left(1 - Math.max(0, t - 2.5) / 9.5)
        const dish = MENU.find((d) => d.id === trip.meal)
        prompt = q.leaving || t < 0 ? '' : t < 11 ? `${served.drink ? 'Sipping' : 'Enjoying'} ${dish?.name ?? 'your order'}…` : 'F  Get up'
        if (t >= 11 && dish && t - dt < 11 && !q.leaving) { useTrip.setState({ energy: Math.min(100, trip.energy + dish.energy) }); afterwards(female) }
        if (dismount && t > 1.5) q.leaving = true
        if (q.up >= down) {
          const a = q.heading + q.swivel
          useTrip.setState({ meal: '' })
          me.place(q.x + Math.sin(a) * BEFORE_SEAT, q.y, q.z - Math.cos(a) * BEFORE_SEAT, a)
          useUi.setState({ mode: 'walking' })
        }
      }
    }
    if (seat.prompt && settled && !crash.current.t && ui.mode !== 'pillion') prompt = prompt ? `${prompt}   ·   ${seat.prompt}` : seat.prompt
    if (prompt !== ui.prompt) useUi.setState({ prompt })

    // The headlamp follows its switch, and comes on by itself after dark.
    const hour = gameMinutes() / 60
    const night = hour < 6.2 || hour > 17.9
    const beam = switches.lamp || (night ? 1 : 0)
    lamp.intensity = beam === 2 ? 140 : beam ? 60 : 0
    lamp.distance = beam === 2 ? 90 : 45
    lamp.target.position.y = beam === 2 ? 0.7 : 0.1

    // ---- mirrors ----
    const c = clock.current
    const mirrors = riding && camera === 'pov' && useSettings.getState().quality !== 'low'
    model.setMirror(mirrors ? rear.target.texture : null)
    if (mirrors && c.frame % 3 === 0) {
      const fx = Math.sin(s.heading), fz = -Math.cos(s.heading)
      rear.eye.position.set(pos.x - fx * 1.25, pos.y + 0.55, pos.z - fz * 1.25)
      rear.eye.lookAt(rear.look.set(pos.x - fx * 12, pos.y + 0.1, pos.z - fz * 12))
      const shadows = gl.shadowMap.autoUpdate
      gl.shadowMap.autoUpdate = false
      // Positions are already worked out, and far-off detail is too small to see in a mirror.
      scene.matrixWorldAutoUpdate = false
      const hidden = [...distant].filter((o) => o.visible)
      hidden.forEach((o) => (o.visible = false))
      gl.setRenderTarget(rear.target)
      gl.render(scene, rear.eye)
      gl.setRenderTarget(null)
      gl.shadowMap.autoUpdate = shadows
      scene.matrixWorldAutoUpdate = true
      hidden.forEach((o) => (o.visible = true))
    }

    // As drawn above, even if the mode has just moved on.
    const q = stool.current, sitting = ui.mode === 'eating', settling = clock.current.eating < sitTime(q.swivel)
    const doing = riding ? 0 : ui.mode === 'pillion' ? { walk: 1, on: 9, seated: 4, fallen: 4, off: 10 }[back.phase] : ui.mode === 'mounting' ? 5 : ui.mode === 'dismounting' ? 6 : sitting ? (q.up >= 0 ? 8 : settling ? 7 : 2) : me.grounded ? 1 : 3
    const since = [crash.current.t * crash.current.side, 0, 0, 0, 0, moving.current * hop.current.side, moving.current * hop.current.side, clock.current.eating, q.up, back.worn ? -back.t : back.t, back.t][doing]
    myPose.splice(0, 16, pos.x, pos.y - RIDE_HEIGHT, pos.z, s.heading, s.lean, s.slope + s.stunt, s.speed, sitting ? q.swivel : s.steer,
      doing, me.position.x, me.position.y, me.position.z, me.heading, since, packFlags(braking.current && riding, riding && (s.spin > 1 || Math.abs(s.drift) > 0.12), riding && s.stunt < -0.1 && s.speed > 0.4), gesturing())
    // Not on the very frame a move ends, when place and pose belong to different moments.
    if (connected() && (c.send += dt) >= 1 / 15 && useUi.getState().mode === ui.mode) {
      c.send = 0
      send('pose', myPose.map((v) => Math.round(v * 100) / 100))
    }
    if (ui.solo && ui.worldReady && !ui.menu) {
      const { from, to } = useSettings.getState()
      const destination = placeById(to === from ? MAP.places[1].id : to)
      if (midway.current.key !== `${from}>${to}`) {
        const route = findRoute(from, to)
        const p = route.points[Math.floor(route.points.length / 2)]
        midway.current = { key: `${from}>${to}`, x: p[0], z: p[2] }
      }
      const viewpoint = MAP.places.find((p) => p.id === 'bend') ?? midway.current
      const village = MAP.places.find((p) => p.id === 'village') ?? destination
      const m = stepMission(solo.current, new Map([['me', myPose]]), { destination, viewpoint, village }, dt)
      if (m.id !== 'none') useMission.setState({ id: m.id, progress: m.progress, done: m.done, detail: m.detail })
    }
    // Which house or hotel the rider is standing in, if any.
    const house = riding ? undefined : MAP.stops.find((x) => {
      if ((x.kind !== 'home' && x.kind !== 'hotel') || Math.abs(x.x - me.position.x) > 12 || Math.abs(x.z - me.position.z) > 12) return false
      const c = Math.cos(x.facing), sn = Math.sin(x.facing), dx = me.position.x - x.x, dz = me.position.z - x.z
      const lx = c * dx + sn * dz, lz = -sn * dx + c * dz
      return x.kind === 'home' ? Math.abs(lx) < 2.9 && Math.abs(lz) < 2.7 : Math.abs(lx) < 7.8 && lz > 1.7 && lz < 7.4
    })
    Object.assign(indoors, house ? { id: house.id, kind: house.kind, x: house.x, y: house.y, z: house.z, facing: house.facing } : { id: '', kind: '' })
    if (ui.solo && ui.worldReady && MAP.kind === 'open' && c.frame % 10 === 0) {
      const j = useJourney.getState()
      const next = stepJourney(j, new Map([['me', { x: focus.x, z: focus.z, walking: !riding }]]))
      if (next !== j) setJourney(next)
    }
    if (++c.frame % 5 === 0) {
      if (MAP.kind === 'open' && riding) {
        stepActivity(focus.x, focus.z)
        const town = (VALLEY_ONLY && MAP.sights ? MAP.sights : MAP.places).find((t) => Math.abs(t.x - focus.x) < 60 && Math.abs(t.z - focus.z) < 60)
        if (town) visit(town.id)
      }
      useHud.setState({ kmh: speed * 3.6, gear: s.gearLabel, rpm: s.rpm, surface: s.surface, boostLeft: s.boostLeft, boostWait: s.boostWait, x: focus.x, z: focus.z, heading: riding ? s.heading : me.heading })
    }
  })

  // After the bike has moved, so the camera never trails it by a frame.
  useCameraRig({ avatar, view, root, tilt, foot })

  return (
    <>
      <RigidBody ref={body} colliders={false} position={start} canSleep={false}>
        <CuboidCollider args={[0.22, 0.25, 0.75]} friction={0.2} />
        <group ref={root}>
          <group position={[0, -RIDE_HEIGHT, 0]}>
            <group ref={tilt}>
              <primitive object={lamp} />
              <primitive object={lamp.target} />
              <primitive object={avatar.group} />
            </group>
          </group>
        </group>
      </RigidBody>
    </>
  )
}

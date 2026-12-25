import { useFrame, useThree } from '@react-three/fiber'
import { CuboidCollider, RigidBody, useBeforePhysicsStep, useRapier, type RapierRigidBody } from '@react-three/rapier'
import { useEffect, useMemo, useRef } from 'react'
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, PerspectiveCamera, Quaternion, RepeatWrapping, SpotLight, Vector3, WebGLRenderTarget } from 'three'
import { bikeById } from '../config/bikes'
import { appearanceKey, characterById } from '../config/characters'
import { MENU, METRES_PER_KM, TIRING } from '../config/economy'
import { pollGamepad, readRideInput, take } from '../input/input'
import { connected, hasArrived, send, useNet } from '../net/client'
import { BikeSim, RIDE_HEIGHT } from '../physics/bikeSim'
import { WalkSim, type Footing } from '../physics/walkSim'
import { startMission, stepMission, type MissionProgress } from '../shared/missions'
import type { Stop } from '../shared/region'
import { distant, focus, myPose, nav } from '../state/live'
import { clockText, gameMinutes } from '../state/clock'
import { useHud, useMission, useSettings, useTrip, useUi } from '../state/store'
import { horn } from '../ui/sound'
import { findRoute, MAP, placeById, roadside, spotOnRoute, surfaceAt } from '../world/map'
import { stopPoint } from '../world/Stops'
import { COUNTER, PUMP, SEAT } from '../world/structures'
import { buildAvatar } from './avatar'
import { useCameraRig, type View } from './CameraRig'
import { ridingPose, sittingPose, walkingPose } from './rider'

/** Where this rider lines up: behind the start place, one bike length per slot. */
function spawnPoint() {
  const { from, to } = useSettings.getState()
  const route = findRoute(from, from === to ? MAP.places.find((p) => p.id !== from)!.id : to)
  const { lobby, myId } = useNet.getState()
  const slot = Math.max(0, lobby?.players.findIndex((p) => p.id === myId) ?? 0)
  return spotOnRoute(route, 4 + (slot % 10) * 3)
}

function nearestStop(at: Vector3, kind: Stop['kind'][], local: [number, number, number], reach: number) {
  const point = new Vector3()
  // Rule out the far ones cheaply first: there are hundreds, and this runs every frame.
  return MAP.stops.find((s) => Math.abs(s.x - at.x) < 25 && Math.abs(s.z - at.z) < 25 && kind.includes(s.kind) && stopPoint(s, local, point).distanceTo(at) < reach)
}

function plate() {
  const group = new Group()
  const dish = new Mesh(new CylinderGeometry(0.17, 0.13, 0.03, 24), new MeshStandardMaterial({ color: '#c9ccd1', metalness: 0.9, roughness: 0.25 }))
  group.add(dish)
  for (const [x, z, r, color] of [[-0.04, 0, 0.07, '#f4efe2'], [0.07, -0.05, 0.035, '#d9a21b'], [0.06, 0.06, 0.035, '#4c7a2f'], [-0.02, 0.09, 0.025, '#b33a1f']] as const) {
    const food = new Mesh(new CylinderGeometry(r * 0.5, r, 0.04, 14), new MeshStandardMaterial({ color, roughness: 0.8 }))
    food.position.set(x, 0.03, z)
    group.add(food)
  }
  return group
}

export function Bike() {
  const bikeId = useSettings((s) => s.bikeId)
  const look = useSettings(appearanceKey)
  const camera = useSettings((s) => s.camera)
  const spawn = useUi((s) => s.spawn)
  const missionId = useSettings((s) => s.mission)
  const bike = bikeById(bikeId)
  const avatar = useMemo(() => buildAvatar(bike, characterById(look)), [bike, look])
  const meal = useMemo(() => plate(), [])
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
  const view = useRef<View>({ heading: 0, lean: 0, pitch: 0, slope: 0, speed: 0, boosting: false })
  const turned = useRef(new Quaternion())
  const used = useRef({ km: 0, fuel: 0, energy: 0 })
  const midway = useRef({ key: '', x: 0, z: 0 })
  const solo = useRef<MissionProgress>(startMission('none'))
  const clock = useRef({ frame: 0, send: 0, eating: 0 })
  const position = useRef(new Vector3())
  const start = useMemo(() => { const s = spawnPoint(); return [s.x, s.y, s.z] as [number, number, number] }, [])

  // Rear view for the mirrors.
  const rear = useMemo(() => {
    const target = new WebGLRenderTarget(384, 208)
    target.texture.wrapS = RepeatWrapping
    target.texture.repeat.x = -1
    target.texture.offset.x = 1
    const eye = new PerspectiveCamera(42, 384 / 208, 0.2, 7000) // far enough to include the sky dome
    return { target, eye, look: new Vector3() }
  }, [])
  useEffect(() => () => rear.target.dispose(), [rear])

  // A rider on foot lives in world space, not on the bike.
  useEffect(() => {
    scene.add(meal)
    meal.visible = false
    return () => {
      scene.remove(meal)
      scene.remove(avatar.rider.group)
    }
  }, [scene, meal, avatar])

  useEffect(() => {
    if (!useUi.getState().solo) return
    solo.current = startMission(missionId)
    useMission.setState({ id: missionId, progress: 0, done: false, detail: '' })
  }, [missionId, spawn])

  useBeforePhysicsStep(() => {
    if (!body.current) return
    sim.current ??= new BikeSim(rapier, world, body.current, bike, surfaceAt)
    sim.current.bike = bike
    const p = body.current.translation()
    if (placed.current !== spawn) {
      const s = spawnPoint()
      sim.current.reset(s.x, s.y, s.z, s.heading)
      placed.current = spawn
    }
    const [x0, z0, x1, z1] = MAP.area
    const reset = take('reset') && useUi.getState().mode === 'riding'
    if (reset || p.y < -600 || p.x < x0 || p.x > x1 || p.z < z0 || p.z > z1) {
      const s = roadside(p.x, p.z, sim.current.state.heading)
      sim.current.reset(s.x, s.y, s.z, s.heading)
    }
    let input = readRideInput()
    const { mode, panel } = useUi.getState()
    if (mode !== 'riding' || panel === 'arrived' || panel === 'hotel') input = { throttle: 0, brake: 0, steer: 0, rearBrake: false, stop: true }
    else if (useTrip.getState().fuel <= 0) {
      // Out of petrol: push it, slowly.
      input = { ...input, boost: false, throttle: sim.current.state.speed > 2 ? 0 : input.throttle * 0.25 }
    }
    sim.current.step(world.timestep, input)
  })

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    pollGamepad(dt)
    if (take('horn')) { horn(); send('horn') }
    const s = sim.current?.state
    const pos = position.current
    root.current?.getWorldPosition(pos)
    if (!s || !tilt.current) { focus.copy(pos); return }
    const ui = useUi.getState()
    const { model, rider } = avatar
    const me = foot.current
    const riding = ui.mode === 'riding'
    focus.copy(riding ? pos : me.position)
    const speed = Math.abs(s.speed)

    const drawn = view.current
    const k = 1 - Math.exp(-28 * dt)
    root.current!.getWorldQuaternion(turned.current)
    drawn.heading = -2 * Math.atan2(turned.current.y, turned.current.w)
    drawn.lean += (s.lean - drawn.lean) * k
    drawn.pitch += (s.pitch - drawn.pitch) * k
    drawn.slope += (s.slope - drawn.slope) * k
    drawn.speed = s.speed
    drawn.boosting = s.boostLeft > 0
    tilt.current.rotation.set(drawn.pitch, 0, -drawn.lean, 'YXZ')
    model.setSuspension(s.fork, s.shock)
    // The bars turn a lot at walking pace and only slightly at speed.
    model.setSteer(s.steer * (0.07 + 0.45 / (1 + speed * 0.35)))
    model.wheels.forEach((w) => (w.rotation.x -= (s.speed * dt) / 0.32))
    const trip = useTrip.getState()
    model.drawDash({ kmh: speed * 3.6, gear: s.gearLabel, rpm: s.rpm, fuel: trip.fuel, km: trip.km, range: trip.fuel * bike.fuel * bike.mileage, clock: clockText(gameMinutes()), turn: nav.turn })

    if (riding && ui.worldReady && !ui.menu) {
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

    // ---- getting off, walking, eating, refuelling ----
    const bikeGround = new Vector3(pos.x, pos.y - RIDE_HEIGHT, pos.z)
    const use = take('use'), dismount = take('dismount'), jump = take('jump')
    const arrived = hasArrived()
    let prompt = ''
    if (riding) {
      if (rider.group.parent !== avatar.group) avatar.group.add(rider.group)
      rider.group.position.set(0, 0, 0)
      rider.group.rotation.set(0, 0, 0)
      rider.setHelmet(true)
      stopped.current += ((speed < 0.6 ? 1 : 0) - stopped.current) * Math.min(1, dt * 6)
      rider.pose(ridingPose(model, s.steer, stopped.current))
      rider.setFirstPerson(camera === 'pov')
      meal.visible = false
      const pump = nearestStop(bikeGround, ['petrol'], PUMP, 5.5)
      const food = nearestStop(bikeGround, ['restaurant', 'stall'], COUNTER, 8)
      if (speed < 1.5) {
        if (pump) prompt = 'E  Fill petrol   ·   F  Get off'
        else if (food) prompt = `F  Get off and eat at ${food.name}`
        else if (arrived) prompt = 'E  Next destination or hotel   ·   F  Get off'
        else prompt = trip.fuel <= 0 ? 'Out of petrol. Hold W to push to a pump.' : ''
        if (use && pump) useUi.setState({ panel: 'fuel', panelStop: pump.name })
        else if (use && arrived) useUi.setState({ panel: 'arrived' })
        if (dismount) {
          me.place(pos.x - Math.cos(s.heading) * 0.9, bikeGround.y, pos.z - Math.sin(s.heading) * 0.9, s.heading)
          scene.add(rider.group)
          useUi.setState({ mode: 'walking' })
        }
      } else if (food && speed < 9) prompt = `${food.name}: stop and press F to eat`
    } else {
      rider.setFirstPerson(false)
      rider.setHelmet(false)
      const counter = nearestStop(me.position, ['restaurant', 'stall'], COUNTER, 3.2)
      const pump = nearestStop(me.position, ['petrol'], PUMP, 3.5)
      const nearBike = me.position.distanceTo(bikeGround) < 2.2
      if (ui.mode === 'walking') {
        const input = ui.panel || ui.menu || ui.chatting ? null : readRideInput()
        me.step(dt, { move: input ? input.throttle - input.brake : 0, turn: input?.steer ?? 0, run: !!input?.boost, jump: !!input && jump }, footing)
        rider.pose(walkingPose(me.phase, me.speed, me))
        rider.group.position.copy(me.position)
        rider.group.position.y += me.lift
        rider.group.rotation.set(0, -me.heading, -me.bank, 'YXZ')
        meal.visible = false
        prompt = counter ? `E  See the menu at ${counter.name}` : pump ? 'E  Fill petrol' : nearBike ? 'F  Get back on   ·   Space  Jump' : arrived ? 'E  Next destination or hotel   ·   Shift  Run   ·   Space  Jump' : 'W S walk · A D turn · Shift run · Space jump · F near the bike to ride'
        if (use && counter) useUi.setState({ panel: 'food', panelStop: counter.id })
        else if (use && pump) useUi.setState({ panel: 'fuel', panelStop: pump.name })
        else if (use && arrived) useUi.setState({ panel: 'arrived' })
        if (dismount && nearBike) useUi.setState({ mode: 'riding', panel: null })
        if (ui.panel === null && trip.meal) {
          // An order was placed: go and sit down.
          const stop = MAP.stops.find((x) => x.id === ui.panelStop)
          if (stop) {
            const seat = stopPoint(stop, stop.kind === 'stall' ? [-1.6, 0, -0.2] : SEAT)
            me.place(seat.x, seat.y, seat.z, stop.facing)
            clock.current.eating = 0
            useUi.setState({ mode: 'eating' })
          }
        }
      } else {
        const t = (clock.current.eating += dt)
        const bite = t < 8 ? Math.max(0, Math.sin(t * 2.6)) ** 2 : 0
        rider.pose(sittingPose(bite))
        rider.group.position.copy(me.position)
        rider.group.rotation.set(0, -me.heading, 0)
        meal.visible = t < 8
        meal.position.set(me.position.x + Math.sin(me.heading) * 0.42, me.position.y + 0.78, me.position.z - Math.cos(me.heading) * 0.42)
        meal.scale.setScalar(Math.max(0.55, 1 - t / 18))
        const dish = MENU.find((d) => d.id === trip.meal)
        prompt = t < 8 ? `Enjoying ${dish?.name ?? 'the food'}…` : 'F  Get up'
        if (t >= 8 && dish && trip.energy < 100 && clock.current.eating - dt < 8) useTrip.setState({ energy: Math.min(100, trip.energy + dish.energy) })
        if (dismount && t > 1.5) {
          useTrip.setState({ meal: '' })
          me.position.x -= Math.sin(me.heading) * 0.55
          me.position.z += Math.cos(me.heading) * 0.55
          useUi.setState({ mode: 'walking' })
        }
      }
    }
    if (prompt !== ui.prompt) useUi.setState({ prompt })

    const hour = gameMinutes() / 60
    lamp.intensity = hour < 6.2 || hour > 17.9 ? 60 : 0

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

    myPose.splice(0, 13, pos.x, pos.y - RIDE_HEIGHT, pos.z, s.heading, s.lean, s.slope, s.speed, s.steer,
      riding ? 0 : ui.mode === 'eating' ? 2 : me.grounded ? 1 : 3, me.position.x, me.position.y, me.position.z, me.heading)
    if (connected() && (c.send += dt) >= 1 / 15) {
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
    if (++c.frame % 5 === 0) {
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

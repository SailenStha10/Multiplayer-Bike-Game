import type RapierApi from '@dimforge/rapier3d-compat'
import type { RigidBody, World } from '@dimforge/rapier3d-compat'
import type { BikeConfig } from '../config/bikes'
import { SURFACES, type Surface } from '../config/surfaces'

export interface RideInput {
  /** 0..1 */
  throttle: number
  /** 0..1, both brakes; at a standstill it walks the bike backwards */
  brake: number
  /** -1 (left) .. 1 (right) */
  steer: number
  /** Rear brake only: lets the tail step out */
  rearBrake: boolean
  /** Full stop on both brakes, without backing up */
  stop?: boolean
  /** Asks for a boost burst; only granted when it has recharged */
  boost?: boolean
  /** False when the ignition is off; left out means running */
  engine?: boolean
  /** The rider picks the gears */
  manual?: boolean
  /** Manual gearbox: one step up (1) or down (-1), given once */
  shift?: number
  /** Trying to lift the front wheel */
  wheelie?: boolean
  /** Trying to lift the back wheel under braking */
  stoppie?: boolean
}

export interface BikeState {
  /** Signed forward speed, m/s */
  speed: number
  /** Positive = leaning right, radians */
  lean: number
  /** Positive = nose up, radians: the slope plus dive under braking and squat under power */
  pitch: number
  /** Slope of the ground under the wheels, radians */
  slope: number
  /** Suspension travel at each wheel, metres from rest; positive = compressed */
  fork: number
  shock: number
  /** 0 = facing -Z, positive turns right */
  heading: number
  gear: number
  /** Gear as shown on the dash: R, N or 1.. */
  gearLabel: string
  rpm: number
  /** Seconds of boost still burning */
  boostLeft: number
  /** Seconds until boost can be used again */
  boostWait: number
  grounded: boolean
  surface: Surface
  /** Smoothed steering, -1..1, for turning the handlebar */
  steer: number
  /** Speed just lost against something solid, m/s */
  impact: number
  /** Wheelie (positive) or stoppie (negative) angle, radians */
  stunt: number
  /** Went past the balance point and fell */
  tipped: boolean
  /** Metres of water the wheels stand in */
  depth: number
}

export const G = 9.81
export const RIDER_KG = 75
/** How far ahead of its centre the bike touches a wall */
const NOSE = 1.05
export const RIDE_HEIGHT = 0.7
const SPRING_REACH = RIDE_HEIGHT + 0.25
/** A bike already on the ground follows it over crests and dips this far below the ride height. */
const HOLD_REACH = RIDE_HEIGHT + 0.9
const MAX_ACCEL = 8.5
/** Watts per horsepower as the game counts them: how hard a bike still pulls once it is moving. */
const PUNCH = 1300
/** Full braking, in g on dry tarmac: far stronger than life, so a fast bike can still pull up. */
const BRAKING = 1.6
const MIN_TURN_RADIUS = 3.2
/** Fastest change of steering at speed, full lock per second; twice this at walking pace */
const MAX_STEER_RATE = 3.4
/** Fore-and-aft rocking of the chassis on its springs: natural frequency (rad/s) and damping ratio */
const ROCK = 12
const ROCK_DAMPING = 0.6
/** Nose dive and squat, radians per m/s² of braking and acceleration */
const DIVE = 0.0065
const SQUAT = 0.004
/** Wheel travel from rest, metres */
const DROOP = -0.08
const FORK_TRAVEL = 0.12
const SHOCK_TRAVEL = 0.08
export const BOOST_SECONDS = 4
export const BOOST_RECHARGE = 15

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

/** Air drag coefficient chosen so full power balances drag at the bike's top speed. */
export function dragFactor(bike: BikeConfig): number {
  const top = bike.speed / 3.6
  const rolling = SURFACES.asphalt.drag * (bike.weight + RIDER_KG) * G
  return Math.max(0.05, ((bike.power * PUNCH) / top - rolling) / (top * top))
}

export function driveForce(bike: BikeConfig, speed: number): number {
  const fromTorque = bike.torque * 34
  const fromPower = (bike.power * PUNCH) / Math.max(speed, 1)
  return Math.min(fromTorque, fromPower, MAX_ACCEL * (bike.weight + RIDER_KG))
}

/** Water at a spot: the height of its surface and the way it flows. */
export interface Water { y: number; fx: number; fz: number }
/** A current this strong, m/s, carries off whatever stands chest-deep in it */
const CURRENT = 0.55

/**
 * Arcade-stable motorcycle model. The rigid body only yaws; lean and pitch are derived
 * values for the visuals. Two downward rays act as wheels and suspension.
 * Call step() once before every physics step.
 */
export class BikeSim {
  readonly state: BikeState = { speed: 0, lean: 0, pitch: 0, slope: 0, fork: 0, shock: 0, heading: 0, gear: 1, gearLabel: 'N', rpm: 1200, boostLeft: 0, boostWait: 0, grounded: false, surface: 'asphalt', steer: 0, impact: 0, stunt: 0, tipped: false, depth: 0 }
  private selected = 1
  private lift = 0
  private steer = 0
  private steerRate = 0
  private yawRate = 0
  private pitchRate = 0
  private throttle = 0
  private pedal = 0
  private rearPedal = 0
  /** How the current is carrying the bike, m/s */
  private driftX = 0
  private driftZ = 0
  /** Seconds the brake has been held at a standstill */
  private held = 0

  constructor(
    private rapier: typeof RapierApi,
    private world: World,
    private body: RigidBody,
    public bike: BikeConfig,
    private surfaceAt: (x: number, z: number) => Surface,
    private waterAt: (x: number, z: number) => Water | null = () => null,
  ) {
    body.setEnabledRotations(false, true, false, true)
  }

  reset(x: number, y: number, z: number, heading: number) {
    this.body.setTranslation({ x, y, z }, true)
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    this.body.setRotation({ x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) }, true)
    this.steer = this.steerRate = this.yawRate = this.pitchRate = 0
    this.throttle = this.pedal = this.rearPedal = this.held = 0
    Object.assign(this.state, { speed: 0, lean: 0, pitch: 0, slope: 0, fork: 0, shock: 0, heading, gear: 1, boostLeft: 0, impact: 0, stunt: 0, tipped: false })
    this.selected = 1
    this.lift = this.driftX = this.driftZ = 0
  }

  step(dt: number, input: RideInput) {
    const { bike, body, state } = this
    const q = body.rotation()
    const heading = -2 * Math.atan2(q.y, q.w)
    const fx = Math.sin(heading)
    const fz = -Math.cos(heading)
    const pos = body.translation()
    const vel = body.linvel()

    const half = bike.wheelbase / 2
    const reach = state.grounded ? HOLD_REACH : SPRING_REACH
    const front = this.wheelRay(pos.x + fx * half, pos.y, pos.z + fz * half, reach)
    const rear = this.wheelRay(pos.x - fx * half, pos.y, pos.z - fz * half, reach)
    const grounded = front !== null || rear !== null
    const running = input.engine !== false
    if (input.manual && input.shift) this.selected = clamp(this.selected + Math.sign(input.shift), 0, bike.gears)
    else if (!input.manual) this.selected = this.gearFor(Math.abs(state.speed))
    // How deep the wheels stand in water.
    const water = this.waterAt(pos.x, pos.z)
    const depth = (state.depth = water ? clamp(water.y - (pos.y - RIDE_HEIGHT), 0, 3) : 0)
    const wading = Math.min(1, depth / 1.2)
    const surface = depth > 0.04 ? 'water' : this.surfaceAt(pos.x, pos.z)
    const props = SURFACES[surface]
    const grip = lerp(props.grip, props.offroadGrip, bike.offroadGrip)

    if (input.boost && state.boostWait <= 0 && state.boostLeft <= 0) state.boostLeft = BOOST_SECONDS
    const boosting = state.boostLeft > 0
    if (boosting) {
      state.boostLeft = Math.max(0, state.boostLeft - dt)
      if (state.boostLeft === 0) state.boostWait = BOOST_RECHARGE
    } else state.boostWait = Math.max(0, state.boostWait - dt)

    let slope = state.slope
    // Eased, so seams and crests in the road do not twitch the bike.
    if (front !== null && rear !== null) slope += (Math.atan2(rear - front, bike.wheelbase) - slope) * ease(18, dt)
    else if (!grounded) slope *= 1 - ease(1.5, dt)
    /** Acceleration from engine and brakes, which rocks the chassis */
    let push = 0

    // Throttle opens gently so powerful bikes stay easy to ride.
    this.throttle += ((running ? input.throttle : 0) - this.throttle) * ease(input.throttle > this.throttle ? 5 : 14, dt)

    const vx = vel.x - this.driftX, vz = vel.z - this.driftZ
    let forward = vx * fx + vz * fz
    let side = vx * -fz + vz * fx // positive = sliding right
    let vy = vel.y
    state.impact *= Math.exp(-6 * dt)
    this.turnBars(clamp(input.steer, -1, 1), Math.abs(forward), dt)

    // The levers are squeezed, not switched: braking builds over a moment and lets go quicker.
    const squeeze = (now: number, want: number) => now + (want - now) * ease(want > now ? 4.2 : 12, dt)
    this.pedal = squeeze(this.pedal, Math.max(forward > 0.3 ? input.brake : 0, input.stop ? 1 : 0))
    this.rearPedal = squeeze(this.rearPedal, input.rearBrake ? 1 : 0)

    // Extra bite as the speed rises, or fast bends become impossible to make.
    const bite = 1 + 0.6 * clamp((Math.abs(forward) - 8) / 18, 0, 1)

    if (grounded) {
      const mass = bike.weight + RIDER_KG

      // Suspension. The vertical speed is set afresh from the road each step rather than pushed
      // against, so a lip or a bump cannot store up and throw the bike into the air.
      const hits = [front, rear].filter((d): d is number => d !== null)
      const dist = hits.reduce((a, b) => a + b, 0) / hits.length
      const climb = (vel.x * fx + vel.z * fz) * Math.tan(clamp(slope, -0.35, 0.35))
      const gap = RIDE_HEIGHT - dist
      vy = climb + clamp(gap * (gap > 0 ? 30 : 14), -6, 5) + G * dt
      // Where a slope starts sharply, never let the wheels go under: lift the bike, without any speed.
      const low = RIDE_HEIGHT - 0.07 - Math.min(dist, front ?? dist)
      if (low > 0) body.setTranslation({ x: pos.x, y: pos.y + Math.min(low, 6 * dt), z: pos.z }, true)

      // Engine, hill, air and rolling resistance.
      // Braking shuts the throttle, so the two never fight.
      // Feet down and brakes on, the throttle only revs the engine.
      const declutched = !!input.stop || (input.manual && this.selected === 0)
      let drive = Math.min(driveForce(bike, Math.abs(forward)), grip * mass * G * 0.95) * (1 - wading * 0.35) * this.throttle * (declutched || (input.brake > 0.05 && forward > 0.3) ? 0 : 1)
      if (input.manual && this.selected > 0) {
        // Each gear runs out at its own speed, and a tall one is sluggish from low down.
        const top = this.shiftSpeed(this.selected) * 1.08, from = this.selected > 1 ? this.shiftSpeed(this.selected - 1) : 0
        drive *= Math.abs(forward) >= top ? 0 : from ? clamp(0.3 + (0.7 * Math.abs(forward)) / (from * 0.85), 0.3, 1) : 1.1
        // Changing down too early drags the bike back.
        if (Math.abs(forward) > top) forward -= Math.sign(forward) * 4 * dt
      }
      const rollDrag = props.drag * (surface === 'asphalt' ? 1 : lerp(1, 0.45, bike.offroadGrip))
      const kick = boosting && forward > -0.1 && forward < (bike.speed / 3.6) * 1.15 ? grip * (3 + (drive / mass) * 0.4) : 0
      forward += (drive / mass + kick - G * Math.sin(slope)) * dt

      // Ease off over the last few km/h, as a rider does, so it settles instead of stopping dead.
      const rolling = Math.abs(forward)
      const feather = rolling < 0.4 ? 1 : lerp(0.5, 1, clamp(rolling / 5, 0, 1))
      const brakeForce = (this.pedal * BRAKING + this.rearPedal * 0.45) * feather * grip * G
      push = drive / mass + kick - (rolling > 0.4 ? Math.sign(forward) * brakeForce : 0)
      const resist = brakeForce + rollDrag * G + (dragFactor(bike) * forward * forward) / mass
      forward -= Math.sign(forward) * Math.min(Math.abs(forward), resist * dt)

      // Walk it backwards out of trouble, after a pause so that braking ends in a clean stop.
      const backing = input.brake > 0.05 && input.throttle < 0.05 && forward <= 0.3
      this.held = backing ? this.held + dt : 0
      if (this.held > 0.4 && forward > -1.6) forward -= 2 * input.brake * dt
      else if (backing && forward > -0.1) forward *= 1 - ease(12, dt)
      // Feet down: hold still on slopes when nothing is pressed.
      if (input.throttle < 0.05 && input.brake < 0.05 && Math.abs(forward) < 0.6) forward *= 1 - ease(12, dt)

      // Tyres resist sliding sideways, up to what the surface allows.
      const sideGrip = grip * G * 1.8 * lerp(1, 0.45, this.rearPedal)
      side -= Math.sign(side) * Math.min(Math.abs(side), sideGrip * dt)

      // Turning: tight at walking pace, limited by lean angle and grip at speed.
      const v = Math.abs(forward)
      const maxLat = G * Math.min(Math.tan((bike.maxLean * Math.PI) / 180), grip * 0.95) * bite
      const limit = Math.min(v / (MIN_TURN_RADIUS * (bike.wheelbase / 1.4)), maxLat / Math.max(v, 0.1))
      // Eased, so running from tarmac on to gravel does not snatch at the bars.
      this.yawRate += (this.steer * limit * Math.sign(forward) - this.yawRate) * ease(25, dt)

      // Walls stop the bike. Without this, holding the throttle grinds it into them.
      const way = Math.sign(forward)
      if (way) for (const offset of [-0.24, 0, 0.24]) {
        const gap = this.wallAhead(pos.x - fz * offset, pos.y + 0.1, pos.z + fx * offset, fx * way, fz * way, NOSE + Math.abs(forward) * dt)
        if (gap === null) continue
        const before = Math.abs(forward)
        forward = way * Math.min(before, Math.max(0, gap - NOSE) / dt)
        state.impact += before - Math.abs(forward)
      }
    } else {
      this.throttle *= 0.98
      this.yawRate *= 1 - ease(1.5, dt)
    }

    // Water is heavy: it drags harder the deeper and the faster, breaks a fall and carries things along.
    if (depth > 0) {
      const thick = Math.exp(-depth * 0.8 * (1 + Math.abs(forward) * 0.2) * dt)
      forward *= thick
      side *= thick
      if (!grounded) vy *= Math.exp(-4 * depth * dt)
    }
    const carried = water ? CURRENT * clamp((depth - 0.35) / 0.8, 0, 1) : 0
    this.driftX += ((water?.fx ?? 0) * carried - this.driftX) * ease(2, dt)
    this.driftZ += ((water?.fz ?? 0) * carried - this.driftZ) * ease(2, dt)

    // Over a crest it keeps its lean rather than snapping upright.
    // The extra bite is not leaned for, which keeps the roll from side to side even and in bounds.
    const lean = Math.atan((forward * this.yawRate) / (G * bite))
    state.lean += (lean - state.lean) * ease(16, dt)
    this.suspend(front, rear, slope, push, dt)

    body.setLinvel({ x: fx * forward - fz * side + this.driftX, y: vy, z: fz * forward + fx * side + this.driftZ }, true)
    body.setAngvel({ x: 0, y: -this.yawRate, z: 0 }, true)

    // Stunts. The throttle lifts the front and gravity brings it back; hold it at the balance
    // point, or go past it and fall. The back brake drops a wheelie at once.
    const pace = Math.abs(forward)
    const up = grounded && !!input.wheelie && running && pace > 3 && pace < 32 && this.throttle > 0.5
    const tip = grounded && !!input.stoppie && input.brake > 0.5 && pace > 5
    if (up || state.stunt > 0) {
      const push = up ? this.throttle * (5.2 - state.stunt * 1.6) : 0
      this.lift += (push - (state.stunt < 1.05 ? 3.6 * Math.cos(state.stunt * 1.35) : -2) - (input.rearBrake ? 9 : 0) - this.lift * 2.2) * dt
    } else if (tip || state.stunt < 0) {
      const push = tip ? input.brake * (4.4 + state.stunt * 1.6) : 0
      this.lift += (-push + (state.stunt > -0.8 ? 3.2 * Math.cos(state.stunt * 1.7) : -2) - this.lift * 2.4) * dt
    } else this.lift = 0
    const before = state.stunt
    let stunt = before + this.lift * dt
    if ((before > 0 && stunt <= 0) || (before < 0 && stunt >= 0)) { stunt = 0; this.lift = 0 }
    state.tipped = stunt > 1.15 || stunt < -0.95
    state.stunt = clamp(stunt, -0.95, 1.15)

    state.speed = forward
    state.steer = this.steer
    state.slope = slope
    state.heading = heading
    state.grounded = grounded
    state.surface = surface
    state.gear = input.manual ? Math.max(1, this.selected) : this.gearFor(Math.abs(forward))
    state.gearLabel = forward < -0.2 ? 'R' : input.manual ? (this.selected ? String(this.selected) : 'N') : Math.abs(forward) < 0.4 && input.throttle < 0.05 ? 'N' : String(state.gear)
    const low = state.gear === 1 ? 0 : this.shiftSpeed(state.gear - 1)
    const through = clamp((Math.abs(forward) - low) / (this.shiftSpeed(state.gear) - low), 0, 1)
    const free = state.gearLabel === 'N' || !!input.stop && Math.abs(forward) < 1
    const revs = !running ? 0 : free ? 1200 + this.throttle * 7800 : 2500 + through * 6500 + (state.gear === 1 ? 0 : 500)
    state.rpm += (revs - state.rpm) * ease(12, dt)
  }

  /**
   * Steering is a critically damped spring with a top speed: it gathers pace, rolls through
   * upright and settles without overshoot. Agile bikes answer sooner. At walking pace the bars
   * turn freely, for hairpins; the faster it goes the calmer it gets.
   */
  private turnBars(target: number, speed: number, dt: number) {
    const slow = 1 - clamp((speed - 3) / 9, 0, 1)
    const response = (2.8 + 0.62 * this.bike.agility) * (1 + slow)
    const fastest = MAX_STEER_RATE * (1 + slow)
    const offset = this.steer - target
    const push = (this.steerRate + response * offset) * dt
    const decay = Math.exp(-response * dt)
    const next = target + (offset + push) * decay
    const most = fastest * dt
    if (Math.abs(next - this.steer) > most) {
      this.steerRate = Math.sign(next - this.steer) * fastest
      this.steer += Math.sign(next - this.steer) * most
    } else {
      this.steerRate = (this.steerRate - response * push) * decay
      this.steer = next
    }
  }

  /** Chassis pitch on its springs, and how far that leaves each wheel compressed. */
  private suspend(front: number | null, rear: number | null, slope: number, push: number, dt: number) {
    const { state } = this
    const half = this.bike.wheelbase / 2
    if (front !== null || rear !== null) {
      const want = slope + clamp(push * (push < 0 ? DIVE : SQUAT), -0.08, 0.05)
      this.pitchRate += (ROCK * ROCK * (want - state.pitch) - 2 * ROCK_DAMPING * ROCK * this.pitchRate) * dt
    } else this.pitchRate *= 1 - ease(3, dt)
    state.pitch = clamp(state.pitch + this.pitchRate * dt, -0.9, 0.9)
    const nose = half * Math.tan(state.pitch)
    const travel = (gap: number | null, end: number, most: number) => (gap === null ? DROOP : clamp(RIDE_HEIGHT - gap - end, DROOP, most))
    state.fork += (travel(front, nose, FORK_TRAVEL) - state.fork) * ease(40, dt)
    state.shock += (travel(rear, -nose, SHOCK_TRAVEL) - state.shock) * ease(40, dt)
  }

  private shiftSpeed(gear: number): number {
    return (this.bike.speed / 3.6) * 0.9 * Math.pow(gear / this.bike.gears, 1.25)
  }

  private gearFor(speed: number): number {
    let gear = 1
    while (gear < this.bike.gears && speed > this.shiftSpeed(gear)) gear++
    return gear
  }

  /** Distance to something upright in that direction, ignoring slopes and ramps. */
  private wallAhead(x: number, y: number, z: number, dx: number, dz: number, reach: number): number | null {
    const ray = new this.rapier.Ray({ x, y, z }, { x: dx, y: 0, z: dz })
    const hit = this.world.castRayAndGetNormal(ray, reach, true, undefined, undefined, undefined, this.body)
    // A zero distance means the ray began inside something: let the bike back out.
    return hit && hit.timeOfImpact > 0 && Math.abs(hit.normal.y) < 0.35 ? hit.timeOfImpact : null
  }

  private wheelRay(x: number, y: number, z: number, reach: number): number | null {
    const ray = new this.rapier.Ray({ x, y, z }, { x: 0, y: -1, z: 0 })
    const hit = this.world.castRay(ray, reach, true, undefined, undefined, undefined, this.body)
    return hit ? hit.timeOfImpact : null
  }
}

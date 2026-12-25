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
  /** Positive = nose up, radians */
  pitch: number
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

/**
 * Arcade-stable motorcycle model. The rigid body only yaws; lean and pitch are derived
 * values for the visuals. Two downward rays act as wheels and suspension.
 * Call step() once before every physics step.
 */
export class BikeSim {
  readonly state: BikeState = { speed: 0, lean: 0, pitch: 0, heading: 0, gear: 1, gearLabel: 'N', rpm: 1200, boostLeft: 0, boostWait: 0, grounded: false, surface: 'asphalt', steer: 0, impact: 0, stunt: 0, tipped: false }
  private selected = 1
  private lift = 0
  private steer = 0
  private throttle = 0

  constructor(
    private rapier: typeof RapierApi,
    private world: World,
    private body: RigidBody,
    public bike: BikeConfig,
    private surfaceAt: (x: number, z: number) => Surface,
  ) {
    body.setEnabledRotations(false, true, false, true)
  }

  reset(x: number, y: number, z: number, heading: number) {
    this.body.setTranslation({ x, y, z }, true)
    this.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    this.body.setAngvel({ x: 0, y: 0, z: 0 }, true)
    this.body.setRotation({ x: 0, y: Math.sin(-heading / 2), z: 0, w: Math.cos(-heading / 2) }, true)
    this.steer = 0
    this.throttle = 0
    Object.assign(this.state, { speed: 0, lean: 0, pitch: 0, heading, gear: 1, boostLeft: 0, impact: 0, stunt: 0, tipped: false })
    this.selected = 1
    this.lift = 0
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
    const surface = this.surfaceAt(pos.x, pos.z)
    const props = SURFACES[surface]
    const grip = lerp(props.grip, props.offroadGrip, bike.offroadGrip)

    if (input.boost && state.boostWait <= 0 && state.boostLeft <= 0) state.boostLeft = BOOST_SECONDS
    const boosting = state.boostLeft > 0
    if (boosting) {
      state.boostLeft = Math.max(0, state.boostLeft - dt)
      if (state.boostLeft === 0) state.boostWait = BOOST_RECHARGE
    } else state.boostWait = Math.max(0, state.boostWait - dt)

    let pitch = state.pitch
    // Eased, so seams and crests in the road do not twitch the bike.
    if (front !== null && rear !== null) pitch += (Math.atan2(rear - front, bike.wheelbase) - pitch) * ease(18, dt)
    else if (!grounded) pitch *= 1 - ease(1.5, dt)

    // Throttle opens gently so powerful bikes stay easy to ride.
    this.throttle += ((running ? input.throttle : 0) - this.throttle) * ease(input.throttle > this.throttle ? 5 : 14, dt)
    // The bars answer sooner at speed, where there is less time to get round.
    this.steer += (clamp(input.steer, -1, 1) - this.steer) * ease(bike.agility * (1 + Math.min(1, Math.abs(state.speed) / 28)), dt)

    let forward = vel.x * fx + vel.z * fz
    let side = vel.x * -fz + vel.z * fx // positive = sliding right
    let vy = vel.y
    let yawRate = 0
    state.impact *= Math.exp(-6 * dt)

    if (grounded) {
      const mass = bike.weight + RIDER_KG

      // Suspension. The vertical speed is set afresh from the road each step rather than pushed
      // against, so a lip or a bump cannot store up and throw the bike into the air.
      const hits = [front, rear].filter((d): d is number => d !== null)
      const dist = hits.reduce((a, b) => a + b, 0) / hits.length
      const climb = (vel.x * fx + vel.z * fz) * Math.tan(clamp(pitch, -0.35, 0.35))
      const gap = RIDE_HEIGHT - dist
      vy = climb + clamp(gap * (gap > 0 ? 30 : 14), -6, 5) + G * dt
      // Where a slope starts sharply, never let the wheels go under: lift the bike, without any speed.
      const low = RIDE_HEIGHT - 0.07 - Math.min(dist, front ?? dist)
      if (low > 0) body.setTranslation({ x: pos.x, y: pos.y + Math.min(low, 6 * dt), z: pos.z }, true)

      // Engine, hill, air and rolling resistance.
      // Braking shuts the throttle, so the two never fight.
      // Feet down and brakes on, the throttle only revs the engine.
      const declutched = !!input.stop || (input.manual && this.selected === 0)
      let drive = Math.min(driveForce(bike, Math.abs(forward)), grip * mass * G * 0.95) * this.throttle * (declutched || (input.brake > 0.05 && forward > 0.3) ? 0 : 1)
      if (input.manual && this.selected > 0) {
        // Each gear runs out at its own speed, and a tall one is sluggish from low down.
        const top = this.shiftSpeed(this.selected) * 1.08, from = this.selected > 1 ? this.shiftSpeed(this.selected - 1) : 0
        drive *= Math.abs(forward) >= top ? 0 : from ? clamp(0.3 + (0.7 * Math.abs(forward)) / (from * 0.85), 0.3, 1) : 1.1
        // Changing down too early drags the bike back.
        if (Math.abs(forward) > top) forward -= Math.sign(forward) * 4 * dt
      }
      const rollDrag = props.drag * (surface === 'asphalt' ? 1 : lerp(1, 0.45, bike.offroadGrip))
      const kick = boosting && forward > -0.1 && forward < (bike.speed / 3.6) * 1.15 ? grip * (3 + (drive / mass) * 0.4) : 0
      forward += (drive / mass + kick - G * Math.sin(pitch)) * dt

      const pedal = Math.max(forward > 0.3 ? input.brake : 0, input.stop ? 1 : 0)
      const brakeForce = (pedal > 0.05 ? pedal * BRAKING * grip * G : 0) + (input.rearBrake ? 0.45 * grip * G : 0)
      const resist = brakeForce + rollDrag * G + (dragFactor(bike) * forward * forward) / mass
      forward -= Math.sign(forward) * Math.min(Math.abs(forward), resist * dt)

      // Walk it backwards out of trouble.
      if (input.brake > 0.05 && input.throttle < 0.05 && forward <= 0.3 && forward > -1.6) forward -= 2 * input.brake * dt
      // Feet down: hold still on slopes when nothing is pressed.
      if (input.throttle < 0.05 && input.brake < 0.05 && Math.abs(forward) < 0.6) forward *= 1 - ease(12, dt)

      // Tyres resist sliding sideways, up to what the surface allows.
      const sideGrip = grip * G * 1.8 * (input.rearBrake ? 0.45 : 1)
      side -= Math.sign(side) * Math.min(Math.abs(side), sideGrip * dt)

      // Turning: tight at walking pace, limited by lean angle and grip at speed.
      const v = Math.abs(forward)
      // Extra bite as the speed rises, or fast bends become impossible to make.
      const maxLat = G * Math.min(Math.tan((bike.maxLean * Math.PI) / 180), grip * 0.95) * (1 + 0.6 * clamp((v - 8) / 18, 0, 1))
      const limit = Math.min(v / (MIN_TURN_RADIUS * (bike.wheelbase / 1.4)), maxLat / Math.max(v, 0.1))
      yawRate = this.steer * limit * Math.sign(forward)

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
    }

    const most = (bike.maxLean * Math.PI) / 180
    const lean = grounded ? clamp(Math.atan((forward * yawRate) / G), -most, most) : 0
    state.lean += (lean - state.lean) * ease(9, dt)

    body.setLinvel({ x: fx * forward - fz * side, y: vy, z: fz * forward + fx * side }, true)
    body.setAngvel({ x: 0, y: -yawRate, z: 0 }, true)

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
    state.pitch = pitch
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

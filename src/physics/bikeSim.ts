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
  /** Elephant turn: front brake held, bars on full lock, the spinning back wheel swings the bike round */
  elephant?: boolean
  /** Burnout: front brake held, bars straight, back wheel spinning */
  burnout?: boolean
  /** Bunny hop: crouch while held, spring up on letting go */
  hop?: boolean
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
  /** How fast the back tyre slips over the ground while the front brake holds the bike, m/s */
  spin: number
  /** Sliding round a bend on the brakes: how far the nose points inside the way it travels, radians, positive in a right turn */
  drift: number
  /** Turning on the spot about the planted front wheel */
  pivoting: boolean
  /** Both springs squashed by a crouch or a landing, metres; the whole bike sinks by this much */
  bounce: number
  /** Off the ground after a hop, until it lands */
  flying: boolean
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
/** Height of the centre of mass of bike and rider, metres */
const MASS_HEIGHT = 0.62
/** Squared radius of gyration of bike and rider about that centre, m² */
const GYRATION = 0.25
/** What a dumped clutch and a pull on the bars add to a wheelie, and leaning forward to a stoppie, m/s² */
const CLUTCH_POP = 10
const LEAN_FORWARD = 3
/** Angles the rider balances at, short of the 0.85 or so where gravity takes over */
const WHEELIE_POISE = 0.62
const STOPPIE_POISE = 0.5
/** Share of the weight left on the back wheel when leaning over the bars, and grip of a sliding tyre */
const REAR_SHARE = 0.3
const SLIDING = 0.75
/** Inertia of the back wheel and what turns with it, as kilograms at the tread */
const WHEEL_KG = 40
/** Tyre slip fed in by the clutch alone, and with the throttle wide open, m/s */
const SPIN_EASY = 5.5
const SPIN_FULL = 8
/** Bars on the stop, radians, and how far a burnout can be steered */
const FULL_LOCK = 0.61
const BURNOUT_LOCK = 0.2
/** Twisting the planted front tyre on the spot, newton metres */
const SCRUB = 40
/** Drifting: angle of the slide at full lock (radians), speeds it starts and ends at (m/s), and the share of the brakes left, off and on the throttle */
const DRIFT_ANGLE = 0.62
const DRIFT_FROM = 5.5
const DRIFT_UNTIL = 2.5
const DRIFT_BRAKES = 0.34
const DRIFT_POWER = 0.12
/** Pushed backwards with the feet, m/s: a slow walk */
const WALK_BACK = 0.7
/** Leaned on to the inside foot for an elephant turn, radians */
const PIVOT_LEAN = 0.36
/** Work done by legs and springs in a full hop, joules: a light bike goes higher than a heavy one */
const HOP_WORK = 1200
const HOP_CROUCH = 0.35
/** The springs taking a landing: natural frequency (rad/s) and damping ratio */
const LANDING = 15
const LANDING_DAMPING = 0.45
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
 * The shape of a bumpy road, metres above or below its level: long swells, washboard and patches,
 * the same for every rider. `level` 0 to 3 says how rough it is.
 */
export function bump(x: number, z: number, level: number) {
  if (level <= 0) return 0
  const patch = 0.55 + 0.45 * Math.sin(x * 0.31 + 1.7) * Math.sin(z * 0.27)
  return [0, 0.012, 0.02, 0.03][Math.min(3, Math.ceil(level))] * patch * (Math.sin(x * 2.3 + z * 1.1) + 0.7 * Math.sin(z * 3.4 - x * 1.9 + 0.8) + 0.45 * Math.sin((x + z) * 5.6))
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
  readonly state: BikeState = { speed: 0, lean: 0, pitch: 0, slope: 0, fork: 0, shock: 0, heading: 0, gear: 1, gearLabel: 'N', rpm: 1200, boostLeft: 0, boostWait: 0, grounded: false, surface: 'asphalt', steer: 0, impact: 0, stunt: 0, tipped: false, depth: 0, spin: 0, drift: 0, pivoting: false, bounce: 0, flying: false }
  private selected = 1
  private lift = 0
  /** Thrust or braking the rider allows themselves while balancing on one wheel, m/s² */
  private feathered = Infinity
  /** Which way the last elephant turn went */
  private side = 1
  /** 0..1 crouched for a hop */
  private crouch = 0
  private bounceRate = 0
  /** How rough the road feels now, eased in and out */
  private bumpy = 0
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
  /** In a drift, or coming out of one */
  private drifting = false

  constructor(
    private rapier: typeof RapierApi,
    private world: World,
    private body: RigidBody,
    public bike: BikeConfig,
    private surfaceAt: (x: number, z: number) => Surface,
    private waterAt: (x: number, z: number) => Water | null = () => null,
    /** How bumpy the road is at a spot, 0 to 3 */
    private bumpsAt?: (x: number, z: number) => number,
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
    Object.assign(this.state, { speed: 0, lean: 0, pitch: 0, slope: 0, fork: 0, shock: 0, heading, gear: 1, boostLeft: 0, impact: 0, stunt: 0, tipped: false, spin: 0, drift: 0, pivoting: false, bounce: 0, flying: false })
    this.selected = 1
    this.drifting = false
    this.lift = this.driftX = this.driftZ = this.crouch = this.bounceRate = this.bumpy = 0
    this.feathered = Infinity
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
    // Bumps are felt through the springs, not built into the ground; standing still, they do nothing.
    const level = this.bumpsAt?.(pos.x, pos.z) ?? 0, felt = level * Math.min(1, Math.abs(state.speed) / 2)
    this.bumpy += (felt - this.bumpy) * ease(5, dt)
    const wheel = (s: number) => {
      const x = pos.x + fx * half * s, z = pos.z + fz * half * s, d = this.wheelRay(x, pos.y, z, reach)
      return d === null || this.bumpy < 0.05 ? d : d - (this.bumpy / Math.max(1, Math.ceil(this.bumpy))) * bump(x, z, Math.ceil(this.bumpy))
    }
    const front = wheel(1), rear = wheel(-1)
    // After a hop only gravity acts, until the wheels are back down to their ride height.
    if (state.flying && vel.y <= 0 && Math.min(front ?? Infinity, rear ?? Infinity) <= RIDE_HEIGHT + 0.02) state.flying = false
    const grounded = !state.flying && (front !== null || rear !== null)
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
    /** Front brake held and clutch slipping, to spin the back wheel */
    const trick = grounded && running && (!!input.elephant || !!input.burnout) && state.stunt === 0 && depth < 0.3 && !(input.manual && this.selected === 0)
    if (Math.abs(input.steer) > 0.2) this.side = Math.sign(input.steer)
    this.turnBars(trick && input.elephant ? this.side : clamp(input.steer, -1, 1), Math.abs(forward), dt)

    // The levers are squeezed, not switched: braking builds over a moment and lets go quicker.
    const squeeze = (now: number, want: number) => now + (want - now) * ease(want > now ? 4.2 : 12, dt)
    this.pedal = squeeze(this.pedal, Math.max(forward > 0.3 ? input.brake : 0, input.stop ? 1 : 0, trick ? 0.8 : 0))
    this.rearPedal = squeeze(this.rearPedal, input.rearBrake ? 1 : 0)

    // Braking in a bend lets the tail slide out; letting go, or straightening the bars, gathers it up again.
    const pace = Math.hypot(forward, side), slid = this.drifting ? Math.atan2(-side, forward) : 0
    const sliding = grounded && forward > 0 && state.stunt === 0 && !trick && !input.stoppie && !input.wheelie && depth < 0.3
      && (input.brake > 0.5 || !!input.stop || input.rearBrake) && Math.abs(input.steer) > 0.3 && pace > (this.drifting ? DRIFT_UNTIL : DRIFT_FROM)
    this.drifting = sliding || (this.drifting && grounded && forward > 0 && pace > 1 && Math.abs(slid) > 0.03)

    // Extra bite as the speed rises, or fast bends become impossible to make.
    const bite = 1 + 0.6 * clamp((Math.abs(forward) - 8) / 18, 0, 1)

    /** Forward speed before the engine and brakes act on it */
    const entry = forward
    let thrust = 0, braking = 0, spinning = false
    if (grounded) {
      const mass = bike.weight + RIDER_KG
      // Coming down: the springs take the speed of the fall.
      if (!state.grounded) this.bounceRate += clamp(-vel.y, 0, 5) * 0.8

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
      const declutched = !!input.stop || trick || (input.manual && this.selected === 0)
      let drive = Math.min(driveForce(bike, Math.abs(forward)), grip * mass * G * 0.95) * (1 - wading * 0.35) * this.throttle * (declutched || (input.brake > 0.05 && forward > 0.3) ? 0 : 1)
      if (input.manual && this.selected > 0) {
        // Each gear runs out at its own speed, and a tall one is sluggish from low down.
        const top = this.shiftSpeed(this.selected) * 1.08, from = this.selected > 1 ? this.shiftSpeed(this.selected - 1) : 0
        drive *= Math.abs(forward) >= top ? 0 : from ? clamp(0.3 + (0.7 * Math.abs(forward)) / (from * 0.85), 0.3, 1) : 1.1
        // Changing down too early drags the bike back.
        if (Math.abs(forward) > top) forward -= Math.sign(forward) * 4 * dt
      }
      const rollDrag = (props.drag + this.bumpy * 0.012) * (surface === 'asphalt' ? 1 : lerp(1, 0.45, bike.offroadGrip))
      const kick = boosting && forward > -0.1 && forward < (bike.speed / 3.6) * 1.15 ? grip * (3 + (drive / mass) * 0.4) : 0
      thrust = drive / mass + kick
      if (state.stunt > 0) thrust = Math.min(thrust, this.feathered)
      forward += (thrust - G * Math.sin(slope)) * dt

      // Ease off over the last few km/h, as a rider does, so it settles instead of stopping dead.
      const rolling = Math.abs(forward)
      const feather = rolling < 0.4 ? 1 : lerp(0.5, 1, clamp(rolling / 5, 0, 1))
      // A sliding tyre slows the bike far less, so the drift carries on round the bend.
      const held = sliding ? lerp(DRIFT_BRAKES, DRIFT_POWER, input.throttle) : 1
      braking = this.pedal * BRAKING * feather * grip * G * held
      if (state.stunt < 0) braking = Math.min(braking, this.feathered)
      const brakeForce = braking + this.rearPedal * 0.45 * feather * grip * G
      push = thrust - (rolling > 0.4 ? Math.sign(forward) * brakeForce : 0)
      const resist = brakeForce + rollDrag * G + (dragFactor(bike) * forward * forward) / mass
      forward -= Math.sign(forward) * Math.min(Math.abs(forward), resist * dt)

      // Walk it backwards out of trouble, after a pause so that braking ends in a clean stop.
      const backing = input.brake > 0.05 && input.throttle < 0.05 && forward <= 0.3
      this.held = backing ? this.held + dt : 0
      if (this.held > 0.4 && forward > -WALK_BACK) forward -= 1.1 * input.brake * dt
      else if (backing && forward > -0.1) forward *= 1 - ease(12, dt)
      // Feet down: hold still on slopes when nothing is pressed.
      if (input.throttle < 0.05 && input.brake < 0.05 && Math.abs(forward) < 0.6) forward *= 1 - ease(12, dt)

      // Tyres resist sliding sideways, up to what the surface allows.
      const sideGrip = grip * G * 1.8 * lerp(1, 0.45, this.rearPedal)
      if (!this.drifting) side -= Math.sign(side) * Math.min(Math.abs(side), sideGrip * dt)

      // Turning: tight at walking pace, limited by lean angle and grip at speed.
      const v = Math.abs(forward)
      const maxLat = G * Math.min(Math.tan((bike.maxLean * Math.PI) / 180), grip * 0.95) * bite
      // With the front wheel in the air the bars do nothing; only leaning turns it.
      const light = 1 - 0.7 * clamp(state.stunt / 0.3, 0, 1)
      const limit = light * Math.min(v / (MIN_TURN_RADIUS * (bike.wheelbase / 1.4)), maxLat / Math.max(v, 0.1))
      if (trick && Math.abs(forward) < 1.2) {
        spinning = true
        forward *= 1 - ease(12, dt)
        side = this.pivot(input, mass * G * REAR_SHARE * SLIDING * grip, mass, dt)
      } else if (state.stunt < -0.12) {
        // Stoppie turn: a twist of the hips swings the raised tail round the front wheel.
        // At speed the front tyre has only so much grip to change direction with.
        const swing = Math.min(2.4 * Math.min(1, -state.stunt / 0.4), (grip * G * 0.7) / Math.max(v, 0.1))
        this.yawRate += (this.steer * swing - this.yawRate) * ease(5, dt)
        side = -half * this.yawRate
        if (v > 0.5) forward += half * this.yawRate * this.yawRate * dt
      } else if (this.drifting) {
        // The bike keeps to its bend while the nose turns further in, up to the angle asked for.
        const speed = Math.max(0, pace + forward - entry), bend = this.steer * limit
        const want = sliding ? this.steer * DRIFT_ANGLE * clamp(pace / 9, 0.5, 1) : 0
        this.yawRate += (bend + (want - slid) * (sliding ? 4.5 : 6) - this.yawRate) * ease(14, dt)
        const angle = slid - bend * dt
        forward = speed * Math.cos(angle)
        side = -speed * Math.sin(angle)
      } else {
        // Eased, so running from tarmac on to gravel does not snatch at the bars.
        this.yawRate += (this.steer * limit * Math.sign(forward) - this.yawRate) * ease(25, dt)
      }

      // Bunny hop: crouch into the springs, then legs and springs throw the bike up.
      if (input.hop && !trick && state.stunt === 0 && depth < 0.3) this.crouch = Math.min(1, this.crouch + dt / HOP_CROUCH)
      else if (this.crouch > 0) {
        if (!input.hop && !trick && state.stunt === 0) {
          vy = climb + Math.sqrt((2 * HOP_WORK * Math.max(0.3, this.crouch)) / mass)
          state.flying = true
        }
        this.crouch = 0
      }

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
      this.crouch = 0
      this.yawRate *= 1 - ease(1.5, dt)
      // A wheel that gains speed in the air turns the bike the other way: throttle lifts the nose, brakes drop it.
      this.pitchRate += (this.throttle - this.pedal) * 2.5 * dt
      this.throttle *= 0.98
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
    const lean = Math.atan((forward * (this.drifting ? this.yawRate * 0.4 + this.steer * 0.6 * Math.min(1, 9 / Math.max(pace, 1)) : this.yawRate)) / (G * bite))
    state.lean += ((spinning && input.elephant ? this.steer * PIVOT_LEAN : lean) - state.lean) * ease(spinning || Math.abs(forward) < 1 ? 7 : 16, dt)
    state.pivoting = spinning
    if (!spinning) state.spin *= 1 - ease(9, dt)
    // A crouch and a landing both squash the springs, which then settle.
    this.bounceRate += (LANDING * LANDING * (this.crouch * 0.07 - state.bounce) - 2 * LANDING_DAMPING * LANDING * this.bounceRate) * dt
    state.bounce = clamp(state.bounce + this.bounceRate * dt, -0.03, 0.12)
    this.suspend(front, rear, slope, push, dt)

    body.setLinvel({ x: fx * forward - fz * side + this.driftX, y: vy, z: fz * forward + fx * side + this.driftZ }, true)
    body.setAngvel({ x: 0, y: -this.yawRate, z: 0 }, true)
    this.balance(input, grounded, running, Math.abs(forward), thrust, braking, slope, dt)

    state.drift = this.drifting ? Math.atan2(-side, forward) : 0
    state.speed = this.drifting ? Math.hypot(forward, side) : forward
    // The front wheel keeps pointing where the bike is going: opposite lock.
    state.steer = clamp(this.steer * (1 - Math.min(1, Math.abs(state.drift) * 1.6)) - state.drift * 1.1, -1, 1)
    state.slope = slope
    state.heading = heading
    state.grounded = grounded
    state.surface = surface
    state.gear = input.manual ? Math.max(1, this.selected) : this.gearFor(Math.abs(forward))
    state.gearLabel = forward < -0.2 ? 'R' : input.manual ? (this.selected ? String(this.selected) : 'N') : Math.abs(forward) < 0.4 && input.throttle < 0.05 ? 'N' : String(state.gear)
    const low = state.gear === 1 ? 0 : this.shiftSpeed(state.gear - 1)
    const through = clamp((Math.abs(forward) - low) / (this.shiftSpeed(state.gear) - low), 0, 1)
    const free = state.gearLabel === 'N' || !!input.stop && Math.abs(forward) < 1
    const revs = !running ? 0 : spinning ? 3200 + (state.spin / SPIN_FULL) * 5000 : free ? 1200 + this.throttle * 7800 : 2500 + through * 6500 + (state.gear === 1 ? 0 : 500)
    state.rpm += (revs - state.rpm) * ease(12, dt)
  }

  /**
   * The front brake holds the front wheel to one spot while the back wheel spins. Friction on a
   * sliding tyre points against its slip, so a faster spin also swings round faster. Returns the
   * sideways speed of the middle of the bike, which circles the front wheel.
   */
  private pivot(input: RideInput, friction: number, mass: number, dt: number): number {
    const { bike, body, state } = this
    // Something in the way of the tail has already slowed the turn.
    const turned = -body.angvel().y
    if (state.pivoting && Math.abs(turned) < Math.abs(this.yawRate)) this.yawRate = turned
    // First gear multiplies the engine's pull well beyond what the bike is given for riding off.
    const engine = driveForce(bike, state.spin) * 2, open = this.throttle
    const pull = lerp(Math.min(engine, friction * 1.6), engine, open)
    state.spin = clamp(state.spin + ((pull - friction) / WHEEL_KG) * dt, 0, lerp(SPIN_EASY, SPIN_FULL, open))
    const lock = this.steer * (input.elephant ? FULL_LOCK : BURNOUT_LOCK)
    const across = this.yawRate * bike.wheelbase
    const slip = Math.max(0.5, Math.hypot(state.spin, across))
    const grab = friction * Math.min(1, slip / 1.5)
    const torque = grab * bike.wheelbase * ((Math.sin(lock) * state.spin) / slip - across / slip)
    const inertia = mass * (GYRATION + (bike.wheelbase / 2) ** 2)
    this.yawRate += (torque / inertia) * dt
    this.yawRate -= Math.sign(this.yawRate) * Math.min(Math.abs(this.yawRate), (SCRUB / inertia) * dt)
    return (-bike.wheelbase / 2) * this.yawRate
  }

  /**
   * Wheelies and stoppies: bike and rider turn about the wheel still on the ground. Thrust or
   * braking acts through the height of their centre of mass and gravity through its distance from
   * that wheel, so past the balance point gravity pulls the bike over instead of back. (Seen from
   * the bike, a hill's pull along the road cancels out.) While the key is held the rider feathers
   * throttle or brake to stay short of that; a boost is too strong to feather.
   */
  private balance(input: RideInput, grounded: boolean, running: boolean, pace: number, thrust: number, braking: number, slope: number, dt: number) {
    const { state } = this
    const half = this.bike.wheelbase / 2, arm = Math.hypot(half, MASS_HEIGHT), rest = Math.atan2(MASS_HEIGHT, half)
    const weight = G * Math.cos(slope)
    const nose = state.stunt < 0
    const up = grounded && !!input.wheelie && running && !nose && this.throttle > 0.5 && pace > 3 && pace < 32
    const tip = grounded && !!input.stoppie && state.stunt <= 0 && !up && input.brake > 0.5 && pace > (nose ? 0.5 : 5)
    this.feathered = Infinity
    if (!up && !tip && state.stunt === 0) { this.lift = 0; state.tipped = false; return }

    const way = nose || (tip && state.stunt === 0) ? -1 : 1
    const angle = Math.abs(state.stunt), at = rest + angle
    let rate = this.lift * way
    let push = up ? thrust + this.throttle * CLUTCH_POP : tip ? braking + LEAN_FORWARD : 0
    if ((up && state.boostLeft <= 0) || tip) {
      const level = weight / Math.tan(at)
      const most = level + ((tip ? STOPPIE_POISE : WHEELIE_POISE) - angle) * 14 - rate * 7
      push = Math.min(push, Math.max(up ? -0.45 * G : 0, most))
      if (angle > 0.1) this.feathered = Math.max(0, push)
    }
    // Off the ground there is no wheel to turn about, and no torque.
    if (grounded) rate += (((push - (way > 0 ? this.rearPedal * 0.45 * G : 0)) * Math.sin(at) - weight * Math.cos(at)) * arm * dt) / (arm * arm + GYRATION)
    rate -= rate * 0.6 * dt
    let next = angle + rate * dt
    if (next <= 0) {
      // The wheel comes down, and its springs take the knock.
      if (angle > 0) this.pitchRate += way * rate * 0.3
      next = rate = 0
    }
    const limit = way > 0 ? 1.15 : 0.95
    state.tipped = next > limit
    state.stunt = way * Math.min(next, limit) || 0
    this.lift = way * rate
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
    const travel = (gap: number | null, end: number, most: number) => (gap === null ? DROOP : clamp(RIDE_HEIGHT - gap - end + state.bounce, DROOP, most))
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

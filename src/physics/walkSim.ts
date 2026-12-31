// A person on foot: momentum, running, jumping, slopes and walls. Plain TypeScript, so it can be tested without a browser.
import { Vector3 } from 'three'

export interface WalkInput {
  /** 1 forward, -1 backward */
  move: number
  /** 1 right, -1 left */
  turn: number
  run: boolean
  /** Pressed since the last step */
  jump: boolean
}

/** What the walker can feel of the world around them. */
export interface Footing {
  /** Height of the ground under a point, looking down from knee height; null if there is none */
  below(x: number, y: number, z: number): number | null
  /** Height of the water's surface at a point, if there is water */
  water?(x: number, z: number): number | null
  /** The nearest wall from a point in a level direction, and which way it faces */
  ahead(x: number, y: number, z: number, dx: number, dz: number, reach: number): { distance: number; nx: number; nz: number } | null
}

export const WALK = 1.6, RUN = 4.8, BACKWARD = 1.1
const GRAVITY = 9.81
/** Leaves the ground at this speed: a jump of a little under half a metre, as people really manage */
export const LEAP = 3
/** Knees bend this long before the feet leave the ground */
const WIND_UP = 0.11, WIND_UP_RUNNING = 0.07
/** Highest kerb or stair that can simply be stepped onto */
const STEP = 0.35
const RADIUS = 0.3
const HEIGHTS = [0.45, 1.2], WIDTHS = [-0.2, 0, 0.2]
const TICK = 1 / 60

const toward = (from: number, to: number, by: number) => (from < to ? Math.min(to, from + by) : Math.max(to, from - by))

/** Metres covered by one full cycle of both legs: longer steps, not just quicker ones, at speed. */
export const strideLength = (speed: number) => 0.7 + 0.5 * Math.abs(speed)

/** Radians turned on the spot in one full cycle of both legs */
export const TURN_STRIDE = 1.8
/** How much someone turning at `rate` (radians a second, right positive) at this speed is stepping round on the spot, -1..1 */
export const spinning = (rate: number, speed: number) => {
  const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t) }
  return Math.sign(rate) * ease((Math.abs(rate) - 0.15) / 0.6) * (1 - ease(Math.abs(speed) / 0.5))
}

/** In the air the legs are carried on to just before the next footfall, so that the leading foot lands. */
export const nextStep = (phase: number) => Math.max(phase, (Math.floor(phase / Math.PI) + 1) * Math.PI - 0.12)

export class WalkSim {
  readonly position = new Vector3()
  heading = 0
  /** Along the heading, metres per second */
  speed = 0
  /** Upward, metres per second */
  rise = 0
  grounded = true
  /** Metres of water stood in */
  depth = 0
  /** 0..1 how far the knees are bent, before a jump and on landing */
  crouch = 0
  /** Upward speed in the air; once down, what it was on landing */
  flight = 0
  /** 0..1 gathering for a jump */
  load = 0
  /** 0..1 fades the jumping pose in and out */
  air = 0
  /** Radians, one turn per cycle of both legs */
  phase = 0
  /** Leaning forward to speed up (+) or back to stop (-), radians */
  lean = 0
  /** Leaning into a corner, right positive, radians */
  bank = 0
  /** Stepping round on the spot, right positive, -1..1 */
  spin = 0
  /** Lags behind the feet, so that stairs and kerbs do not jolt the body */
  lift = 0

  private vx = 0
  private vz = 0
  private turning = 0
  private grade = 0
  private bending = 0
  private windUp = -1
  private wanted = 0
  private since = 0

  /** Standing still at a spot. */
  place(x: number, y: number, z: number, heading: number) {
    this.position.set(x, y, z)
    this.heading = heading
    this.speed = this.rise = this.flight = this.load = this.crouch = this.air = this.lean = this.bank = this.lift = this.spin = 0
    this.vx = this.vz = this.turning = this.grade = this.bending = this.wanted = this.since = 0
    this.windUp = -1
    this.grounded = true
  }

  step(dt: number, input: WalkInput, ground: Footing) {
    // Remembered briefly, so a press just before landing still counts.
    if (input.jump) this.wanted = 0.15
    const n = Math.max(1, Math.ceil(dt / TICK - 0.01))
    for (let i = 0; i < n; i++) this.tick(dt / n, input, ground)
  }

  private tick(dt: number, input: WalkInput, ground: Footing) {
    const p = this.position
    const before = this.speed

    // Turning is slower the faster one runs, and hardly possible in the air.
    const nimble = 2.8 - 0.9 * Math.min(1, Math.abs(this.speed) / RUN)
    const turn = input.turn * nimble * (this.grounded ? 1 : 0.25)
    this.turning += (turn - this.turning) * (1 - Math.exp(-12 * dt))
    this.heading += this.turning * dt
    const fx = Math.sin(this.heading), fz = -Math.cos(this.heading)

    this.depth = Math.max(0, (ground.water?.(p.x, p.z) ?? -Infinity) - p.y)
    // Nobody runs with the water over their knees.
    const wading = Math.min(1, this.depth / 1.1)
    if (this.grounded) {
      const top = (input.move > 0 ? (input.run && this.depth < 0.45 ? RUN : WALK) : BACKWARD) * (1 - wading * 0.55)
      // Hard work uphill, a touch easier downhill, careful again where it is steep.
      const climb = this.grade * Math.sign(input.move)
      const effort = climb > 0 ? Math.max(0.25, 1 - climb * 1.1) : Math.max(0.5, Math.min(1.08, 1 - climb * 0.4) - Math.max(0, -climb - 0.4))
      const want = input.move * top * effort
      const slowing = want === 0 || Math.abs(want) < Math.abs(this.speed) || want * this.speed < 0
      this.speed = toward(this.speed, want, (slowing ? 7.5 : 5) * dt)
      // The body carries on a moment in the old direction when it turns.
      const grip = 1 - Math.exp(-13 * dt)
      this.vx += (fx * this.speed - this.vx) * grip
      this.vz += (fz * this.speed - this.vz) * grip
    }

    this.since = this.grounded ? 0 : this.since + dt
    this.wanted -= dt
    if (this.wanted > 0 && this.windUp < 0 && this.since < 0.1 && this.rise <= 0) {
      this.windUp = Math.abs(this.speed) > 2.4 ? WIND_UP_RUNNING : WIND_UP
      this.wanted = 0
    }
    if (this.windUp >= 0 && (this.windUp -= dt) < 0) {
      this.windUp = -1
      this.rise = LEAP * (1 - wading * 0.75)
      this.grounded = false
    }

    const x0 = p.x, z0 = p.z
    this.move(this.vx * dt, this.vz * dt, ground)
    const gone = Math.hypot(p.x - x0, p.z - z0)

    let floor = ground.below(p.x, p.y, p.z)
    if (floor !== null && floor - p.y > STEP) {
      // Too high to step onto.
      p.x = x0
      p.z = z0
      this.vx = this.vz = this.speed = 0
      floor = ground.below(x0, p.y, z0)
    }
    if (this.grounded) {
      if (floor === null) this.rise = 0
      else if (p.y - floor > STEP) {
        this.grounded = false // walked off an edge
        this.rise = 0
      } else {
        const change = floor - p.y
        if (Math.abs(change) > 0.08) this.lift -= change
        else if (gone > 0.001) this.grade += (Math.max(-1, Math.min(1, change / gone)) * Math.sign(this.speed) - this.grade) * (1 - Math.exp(-8 * dt))
        p.y = floor
      }
    } else {
      p.y += this.rise * dt - 0.5 * GRAVITY * dt * dt
      this.rise -= GRAVITY * dt
      if (floor !== null && this.rise <= 0 && p.y <= floor) {
        const impact = -this.rise * (1 - wading * 0.8) // water breaks the fall
        p.y = floor
        this.rise = 0
        this.grounded = true
        // Knees give, and a heavy landing costs some pace.
        this.bending += Math.min(9, impact) * 4.5
        const kept = 1 - Math.min(0.7, impact * 0.05)
        this.speed *= kept
        this.vx *= kept
        this.vz *= kept
      }
    }

    // ---- how the body shows it ----
    if (!this.grounded) this.flight = this.rise
    this.lift *= Math.exp(-12 * dt)
    const pull = this.windUp >= 0 ? 0.55 : 0
    this.bending += ((pull - this.crouch) * (this.windUp >= 0 ? 900 : 170) - this.bending * (this.windUp >= 0 ? 40 : 23)) * dt
    this.crouch = Math.max(0, Math.min(1, this.crouch + this.bending * dt))
    this.load += ((this.windUp >= 0 ? 1 : 0) - this.load) * (1 - Math.exp(-(this.windUp >= 0 ? 24 : 11) * dt))
    this.air += ((this.grounded ? 0 : 1) - this.air) * (1 - Math.exp(-14 * dt))
    this.spin = this.grounded ? spinning(this.turning, this.speed) : 0
    this.phase += (Math.abs(this.turning * this.spin) * dt / TURN_STRIDE) * Math.PI * 2
    if (!this.grounded && this.speed > 0.5) this.phase += (nextStep(this.phase) - this.phase) * (1 - Math.exp(-6 * dt))
    if (this.grounded) this.phase += ((gone * Math.sign(this.speed)) / strideLength(this.speed)) * Math.PI * 2
    const ease = 1 - Math.exp(-9 * dt)
    this.lean += (Math.max(-0.16, Math.min(0.16, ((this.speed - before) / dt) * 0.028)) + Math.max(0, this.grade) * 0.2 - this.lean) * ease
    this.bank += (Math.max(-0.2, Math.min(0.2, (this.turning * this.speed) / GRAVITY * 0.25)) - this.bank) * ease
  }

  /** Go as far as the walls allow, sliding along them. */
  private move(dx: number, dz: number, ground: Footing) {
    const p = this.position
    for (let pass = 0; pass < 3; pass++) {
      const length = Math.hypot(dx, dz)
      if (length < 1e-6) return
      const ux = dx / length, uz = dz / length
      let hit: ReturnType<Footing['ahead']> = null
      for (const h of HEIGHTS) for (const w of WIDTHS) {
        const found = ground.ahead(p.x - uz * w, p.y + h, p.z + ux * w, ux, uz, RADIUS + length)
        if (found && (!hit || found.distance < hit.distance)) hit = found
      }
      const into = hit ? dx * hit.nx + dz * hit.nz : 0
      if (!hit || into >= 0) {
        p.x += dx
        p.z += dz
        return
      }
      if (pass === 2) break // wedged in a corner
      dx -= hit.nx * into
      dz -= hit.nz * into
      const pressed = this.vx * hit.nx + this.vz * hit.nz
      if (pressed < 0) {
        this.vx -= hit.nx * pressed
        this.vz -= hit.nz * pressed
      }
      // The legs slow to whatever pace the wall leaves.
      const along = this.vx * Math.sin(this.heading) - this.vz * Math.cos(this.heading)
      if (Math.abs(along) < Math.abs(this.speed)) this.speed = along
    }
    this.vx = this.vz = this.speed = 0
  }
}

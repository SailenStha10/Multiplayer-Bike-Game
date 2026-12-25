// The bike rides on springs: the body and rider dive under braking, squat under power and jolt over
// rough ground, while the wheels stay on the road. The local bike's own physics already works out the
// dive and squat, so there this adds only the jolts.
import type { Avatar } from './avatar'
import type { BikeConfig } from '../config/bikes'

const ROUGH: Record<string, number> = { asphalt: 0.12, gravel: 0.8, mud: 0.7, grass: 1, sand: 0.6, snow: 0.3, water: 0.5 }

export function suspension(avatar: Avatar, bike: BikeConfig) {
  // Long-travel trail bikes move more and settle more slowly than sports bikes.
  const soft = bike.style === 'dirt' || bike.style === 'adventure' ? 1.6 : bike.style === 'faired' ? 0.7 : 1
  const stiffness = 170 / soft, damping = 15 / Math.sqrt(soft)
  let heave = 0, vh = 0, pitch = 0, vp = 0, last = 0, until = 0, accel = 0

  return (dt: number, speed: number, surface: string, physics?: { fork: number; shock: number }, load = 1) => {
    // Springs stand taller with nobody on them, and dip as someone sits down.
    const rise = (1 - load) * 0.022 * soft
    // Speed only changes on physics steps, which do not line up with frames, so ease the estimate.
    const change = Math.max(-14, Math.min(10, (speed - last) / Math.max(dt, 1 / 240)))
    accel += (change - accel) * (1 - Math.exp(-7 * dt))
    last = speed
    // Stones and cracks come by distance covered, so they quicken with speed.
    until -= Math.abs(speed) * dt
    if (until < 0) {
      until = 0.8 + Math.random() * 3
      const hit = (ROUGH[surface] ?? 0.3) * Math.min(1, Math.abs(speed) / 12) * soft
      vh -= hit * (0.12 + Math.random() * 0.2)
      vp += (Math.random() - 0.5) * hit * 0.25
    }
    const aimPitch = physics ? 0 : Math.max(-0.06, Math.min(0.04, accel * 0.0055 * soft))
    vp += ((aimPitch - pitch) * stiffness - vp * damping) * dt
    vh += (((physics ? 0 : -Math.abs(accel) * 0.0016 * soft) + rise - heave) * stiffness - vh * damping) * dt
    pitch += vp * dt
    heave = Math.max(-0.09, Math.min(0.06, heave + vh * dt))

    const half = bike.wheelbase / 2
    avatar.group.position.y = heave
    avatar.group.rotation.x = pitch
    avatar.model.setSuspension((physics?.fork ?? 0) - heave - half * pitch, (physics?.shock ?? 0) - heave + half * pitch)
  }
}

import type { MissionId, MissionState, Pose } from './protocol'

export const MISSIONS: { id: MissionId; name: string; goal: string }[] = [
  { id: 'none', name: 'Free ride', goal: 'Just ride and enjoy the road.' },
  { id: 'arrive', name: 'Arrive together', goal: 'Every rider reaches the destination.' },
  { id: 'convoy', name: 'Stick together', goal: 'Ride 600 m with everyone within 40 m.' },
  { id: 'photo', name: 'Group photo', goal: 'Everyone stops side by side at the viewpoint.' },
  { id: 'chai', name: 'Chiya at the end', goal: 'Everyone parks up together at the last chiya stop.' },
]

export interface Spot { x: number; z: number }
export interface MissionContext { destination: Spot; viewpoint: Spot; village: Spot }

export interface MissionProgress extends MissionState {
  arrived: Set<string>
  metres: number
  held: number
}

export const startMission = (id: MissionId): MissionProgress => ({ id, progress: 0, done: false, detail: '', arrived: new Set(), metres: 0, held: 0 })

const near = (pose: Pose, spot: Spot, radius: number) => Math.hypot(pose[0] - spot.x, pose[2] - spot.z) <= radius

/** Metres from a spot to the person, who may have left the bike somewhere else. */
export const personAway = (pose: Pose, spot: Spot) => Math.hypot(pose[pose[8] ? 9 : 0] - spot.x, pose[pose[8] ? 11 : 2] - spot.z)

/** At the destination: right there, or parked just short of it. On foot counts too. */
export function atDestination(pose: Pose, spot: Spot): boolean {
  const away = personAway(pose, spot)
  return away <= 18 || (away <= 28 && (pose[8] !== 0 || Math.abs(pose[6]) < 0.6))
}

/** Advance a mission. `riders` holds the latest pose of everyone currently connected. */
export function stepMission(m: MissionProgress, riders: Map<string, Pose>, ctx: MissionContext, dt: number): MissionProgress {
  if (m.done || m.id === 'none' || riders.size === 0) return m
  const poses = [...riders.values()]

  if (m.id === 'arrive') {
    riders.forEach((pose, id) => atDestination(pose, ctx.destination) && m.arrived.add(id))
    const count = [...riders.keys()].filter((id) => m.arrived.has(id)).length
    m.progress = count / riders.size
    m.detail = `${count} of ${riders.size} arrived`
  } else if (m.id === 'convoy') {
    let spread = 0
    for (const a of poses) for (const b of poses) spread = Math.max(spread, Math.hypot(a[0] - b[0], a[2] - b[2]))
    const speed = poses.reduce((s, p) => s + Math.abs(p[6]), 0) / poses.length
    if (spread <= 40 && speed > 2) m.metres += speed * dt
    m.progress = Math.min(1, m.metres / 600)
    m.detail = spread > 40 ? `Too spread out (${Math.round(spread)} m)` : `${Math.round(m.metres)} of 600 m`
  } else {
    const spot = m.id === 'photo' ? ctx.viewpoint : ctx.village
    const ready = poses.filter((p) => near(p, spot, 16) && Math.abs(p[6]) < 0.6).length
    m.held = ready === poses.length ? m.held + dt : 0
    m.progress = Math.min(1, (ready / poses.length) * 0.5 + (m.held / 4) * 0.5)
    m.detail = m.held > 0 ? 'Hold still…' : `${ready} of ${poses.length} parked here`
    if (m.held >= 4) m.progress = 1
  }

  if (m.progress >= 1) {
    m.done = true
    m.detail = 'Mission complete!'
  }
  return m
}

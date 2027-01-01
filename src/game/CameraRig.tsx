import { useFrame, useThree } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useRef, type RefObject } from 'react'
import { Vector3, type Group, type PerspectiveCamera } from 'three'
import { climbing, fallen, indoors, lens, look as glance, orbit } from '../state/live'
import { settleView } from '../input/mouse'
import { useSettings, useUi } from '../state/store'
import type { Avatar } from './avatar'
import { RUN, type WalkSim } from '../physics/walkSim'

/** The bike as drawn this frame. */
export interface View { heading: number; lean: number; pitch: number; slope: number; speed: number; boosting: boolean; pivoting: boolean }
interface Props { avatar: Avatar; view: RefObject<View>; root: RefObject<Group | null>; tilt: RefObject<Group | null>; foot: RefObject<WalkSim> }

/** Classic chase, far sight, the rider's own eyes and a free 360° view; third person on foot. */
export function useCameraRig({ avatar, view, root, tilt, foot }: Props) {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const chosen = useSettings((s) => s.camera)
  // After a fall, watch from behind whatever view was picked.
  const crashed = useUi((s) => s.crashed)
  const mode = crashed ? 'classic' : chosen
  const { world, rapier } = useRapier()
  const v = useRef({ pos: new Vector3(), want: new Vector3(), stand: new Vector3(), look: new Vector3(), offset: new Vector3(), shift: new Vector3(), heading: 0, roll: 0, down: 0, chasing: false, around: 0, seen: 0, level: 0, state: '', last: new Vector3(), slip: new Vector3() })

  useFrame((_, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const s = view.current
    if (!root.current || !tilt.current) return
    const { pos, want, look, offset } = v.current
    // The camera's own heading and roll follow the bike's a moment later, like a rider's head.
    // A bike spinning on the spot is watched from where the camera stands, which then comes round behind.
    const moved = s.heading - v.current.seen
    v.current.seen = s.heading
    if (s.pivoting) v.current.around -= moved
    else v.current.around *= Math.exp(-3 * dt)
    v.current.around = Math.atan2(Math.sin(v.current.around), Math.cos(v.current.around))
    const facing = s.heading + v.current.around
    const turn = Math.atan2(Math.sin(facing - v.current.heading), Math.cos(facing - v.current.heading))
    v.current.heading += turn * (1 - Math.exp(-10 * dt))
    v.current.roll += (s.lean * 0.38 - v.current.roll) * (1 - Math.exp(-9 * dt))
    root.current.getWorldPosition(pos)
    camera.up.set(0, 1, 0)
    // While someone is down, frame both them and the bike, from a little higher.
    if (crashed) want.set((fallen.x - pos.x) / 2, 0.5, (fallen.z - pos.z) / 2)
    else want.set(0, 0, 0)
    pos.add(v.current.shift.lerp(want, 1 - Math.exp(-5 * dt)))
    v.current.down += ((crashed ? 1 : 0) - v.current.down) * (1 - Math.exp(-3 * dt))
    const { down } = v.current
    const state = useUi.getState().mode
    settleView(state === 'riding' ? s.speed : foot.current?.speed ?? 0, dt)
    /** Swing the camera round what it watches, and up or down, as far as the mouse has turned it. */
    const swing = (x: number, y: number, z: number, down: number) => {
      if (!glance.yaw && !down) return
      const dx = camera.position.x - x, dy = camera.position.y - y, dz = camera.position.z - z, c = Math.cos(glance.yaw), sn = Math.sin(glance.yaw)
      const flat = Math.hypot(dx, dz), far = Math.hypot(flat, dy), want = Math.atan2(dy, flat) + down, up = Math.max(0.03, Math.min(1.35, want)), k = (Math.cos(up) * far) / Math.max(flat, 0.01)
      camera.position.set(x + (dx * c - dz * sn) * k, y + Math.sin(up) * far, z + (dx * sn + dz * c) * k)
      const lx = look.x - x, lz = look.z - z
      // Low down against the road the camera can sink no further, so it tilts up instead.
      look.set(x + lx * c - lz * sn, look.y + Math.tan(Math.min(1.2, up - want)) * (far + Math.hypot(lx, lz)), z + lx * sn + lz * c)
    }
    let near = 0.4
    let fov = 62 + Math.min(18, Math.abs(s.speed) * 0.3) + (s.boosting ? 8 : 0)

    const chasing = state === 'riding' && mode !== 'pov' && mode !== 'orbit'
    if (chasing && !v.current.chasing) offset.copy(camera.position).sub(pos).clampLength(0, 25)
    v.current.chasing = chasing

    if (state !== 'riding') {
      const me = foot.current!
      const eating = state === 'eating'
      // Getting on and off is watched from behind the rider's outer shoulder, where the leg shows.
      const moving = state === 'mounting' || state === 'dismounting' || (state === 'pillion' && climbing.on)
      const a = me.heading + (eating ? 2.4 : moving ? -0.6 * climbing.side : 0) 
      const inside = indoors.kind === 'home', lobby = indoors.kind === 'hotel'
      const back = inside ? 1 : eating ? 2.6 : 3.4, { stand } = v.current
      // Follows a jump only partly, so that the person is seen to leave the ground.
      const gap = me.position.y - v.current.level
      v.current.level = Math.abs(gap) > 4 ? me.position.y : v.current.level + gap * (1 - Math.exp(-(me.grounded ? 8 : 2.5) * dt))
      const { level } = v.current
      want.set(me.position.x - Math.sin(a) * back, level + (inside ? 4.8 : eating || moving ? 1.7 : 2.1), me.position.z + Math.cos(a) * back)
      // Eased without the mouse's turn, which is added afterwards and so never lags.
      if (stand.lengthSq()) camera.position.copy(stand)
      if (lobby) {
        // From the back of the lobby, facing the doors, drifting a little with the rider.
        const c = Math.cos(indoors.facing), sn = Math.sin(indoors.facing)
        const lx = (c * (me.position.x - indoors.x) + sn * (me.position.z - indoors.z)) * 0.5 - 3.2, lz = 7.15
        want.set(indoors.x + c * lx - sn * lz, indoors.y + 2.85, indoors.z + sn * lx + c * lz)
        if (camera.position.distanceTo(want) > 6) camera.position.copy(want)
        else camera.position.lerp(want, 1 - Math.exp(-4 * dt))
      } else if (eating || moving) {
        // Round the rider, never through them.
        const near = 1 - Math.exp(-3 * dt)
        const cx = camera.position.x - me.position.x, cz = camera.position.z - me.position.z
        const now = Math.atan2(-cx, cz), r = Math.min(8, Math.hypot(cx, cz))
        const angle = now + Math.atan2(Math.sin(a - now), Math.cos(a - now)) * near, reach = r + (back - r) * near
        camera.position.set(me.position.x - Math.sin(angle) * reach, camera.position.y + (want.y - camera.position.y) * near, me.position.z + Math.cos(angle) * reach)
      } else camera.position.lerp(want, 1 - Math.exp(-5 * dt))
      look.set(me.position.x, level + (inside ? 0.7 : eating ? 0.95 : moving ? 0.95 : 1.25), me.position.z)
      stand.copy(camera.position)
      if (mode === 'orbit') { glance.yaw = orbit.yaw; swing(me.position.x, level + 0.9, me.position.z, orbit.pitch - 0.3); glance.yaw = 0 }
      else swing(me.position.x, level + 0.9, me.position.z, glance.pitch)
      fov = inside || lobby ? 68 : 55 + (eating || moving ? 0 : 6 * Math.min(1, Math.max(0, me.speed / RUN)))
    } else if (mode === 'pov') {
      // An action camera on the helmet: a wide lens with the horizon high in the picture, and the
      // hands, mirrors and instruments along the bottom of it.
      const { eye, meter } = avatar.model
      // Level with the rider's chin and just ahead of it: the road fills the picture, and the bars,
      // mirrors and instruments are large and clear along the bottom.
      const y = eye.y - 0.03, z = eye.z + 0.02
      fov = 78 + Math.min(5, Math.abs(s.speed) * 0.1) + (s.boosting ? 5 : 0)
      const down = Math.min(0.5, Math.max(0.2, Math.atan2(y - meter.y, z - meter.z) - Math.atan(0.32 * Math.tan((78 * Math.PI) / 360))))
      camera.position.copy(tilt.current.localToWorld(want.set(eye.x, y, z)))
      const side = Math.max(-1.9, Math.min(1.9, glance.yaw)), dip = Math.max(-0.8, Math.min(1.1, down + glance.pitch))
      tilt.current.localToWorld(look.set(eye.x + Math.sin(side) * 3, y - Math.tan(dip) * 3, z - Math.cos(side) * 3))
      // Eyes stay mostly on the road while the bike dives and squats beneath them.
      look.y -= Math.tan(s.pitch - s.slope) * 3 * 0.6
      const roll = v.current.roll * 1.6
      camera.up.set(Math.cos(s.heading) * Math.sin(roll), Math.cos(roll), Math.sin(s.heading) * Math.sin(roll))
      near = 0.3 // leaves out the rider's own chest and shoulders, right under the lens
    } else if (mode === 'orbit') {
      const a = facing + orbit.yaw
      const flat = Math.cos(orbit.pitch) * orbit.distance
      camera.position.set(pos.x - Math.sin(a) * flat, pos.y + 0.4 + Math.sin(orbit.pitch) * orbit.distance, pos.z + Math.cos(a) * flat)
      look.set(pos.x, pos.y + 0.3, pos.z)
    } else {
      const far = mode === 'far'
      const fx = Math.sin(facing), fz = -Math.cos(facing)
      // Drops back with speed. Easing the offset, not the position, keeps the bike steady on
      // screen however uneven the frame rate is.
      const back = (far ? 17 : 4.4) + Math.abs(s.speed) * 0.035 + Math.min(far ? 6 : 2.5, Math.abs(s.speed) / 7) + down * 1.3
      want.set(-fx * back, (far ? 7.5 : 1.4 + down * 0.9) - Math.sin(s.slope) * back, -fz * back)
      offset.lerp(want, 1 - Math.exp(-7 * dt))
      camera.position.copy(pos).add(offset)
      const ahead = far ? 12 : 4 - down * 3.6
      look.set(pos.x + Math.sin(v.current.heading) * ahead, pos.y + (far ? 0 : 0.45 - down * 0.5), pos.z - Math.cos(v.current.heading) * ahead)
      swing(pos.x, pos.y + 0.3, pos.z, glance.pitch)
    }
    if (state === 'riding') v.current.stand.set(0, 0, 0)
    // Pull the camera in rather than let a wall come between it and the rider.
    const strolling = state === 'walking' && !indoors.kind, me = foot.current
    if ((mode !== 'pov' && state === 'riding') || (strolling && me)) {
      const from = strolling && me ? { x: me.position.x, y: me.position.y + 1.4, z: me.position.z } : { x: pos.x, y: pos.y + 0.8, z: pos.z }
      const dx = camera.position.x - from.x, dy = camera.position.y - from.y, dz = camera.position.z - from.z
      const length = Math.hypot(dx, dy, dz)
      if (length > 0.5) {
        const ray = new rapier.Ray(from, { x: dx / length, y: dy / length, z: dz / length })
        const hit = world.castRay(ray, length, true, rapier.QueryFilterFlags.EXCLUDE_DYNAMIC)
        if (hit && hit.timeOfImpact > 0) camera.position.set(from.x, from.y, from.z).addScaledVector(want.set(dx, dy, dz).divideScalar(length), Math.max(0.8, hit.timeOfImpact - 0.3))
      }
    }
    // What it looks at changes with what the rider is doing; glide over instead of jumping.
    const { slip, last } = v.current
    if (v.current.state !== state) {
      slip.copy(last).sub(look)
      if (slip.length() > 8) slip.set(0, 0, 0)
      v.current.state = state
    }
    const worn = mode === 'pov' && state === 'riding'
    if (worn) slip.set(0, 0, 0)
    lens.bend += ((worn ? 1 : 0) - lens.bend) * (1 - Math.exp(-8 * dt))
    // Speed blurs only the view ahead: looking round, in 360° or with the mouse, everything stays clear.
    lens.blur = mode === 'orbit' ? 0 : Math.max(0, 1 - Math.max(Math.abs(glance.yaw), Math.abs(glance.pitch)) / 0.12)
    lens.bike = worn ? 0 : camera.position.distanceTo(pos)
    look.add(slip.multiplyScalar(Math.exp(-4 * dt)))
    last.copy(look)
    camera.lookAt(look)
    if (Math.abs(camera.fov - fov) > 0.1 || camera.near !== near) {
      camera.fov += (fov - camera.fov) * (1 - Math.exp(-6 * dt))
      camera.near = near
      camera.updateProjectionMatrix()
    }
  })
}

import { climbOff, climbOn, perchOf, pillionPose } from './pillion'
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace, type Group } from 'three'
import { bikeById } from '../config/bikes'
import { useNet } from '../net/client'
import { nextStep, spinning, strideLength, TURN_STRIDE } from '../physics/walkSim'
import type { PlayerInfo } from '../shared/protocol'
import { myPose, remotePoses } from '../state/live'
import { engine, footstep, type Engine } from '../audio/sound'
import { characterById } from '../config/characters'
import { buildAvatar } from './avatar'
import { suspension } from './suspension'
import { fall, fallBehind } from './crash'
import { hopOff, hopOn, PARKED, sitDown, sitTime, type Side } from './moves'
import { signals } from './signals'
import { decodeCustom } from '../config/custom'
import { withGesture } from './gestures'
import { unpackFlags } from '../state/controls'
import { ridingPose, sittingPose, walkingPose } from './rider'

export const RIDER_COLORS = ['#e4572e', '#17bebb', '#ffc914', '#76b041', '#a23b9a', '#2e86ab', '#f18f01', '#d1495b', '#66a182', '#8d6a9f']

function drawTag(canvas: HTMLCanvasElement, name: string, detail: string, color: string) {
  const g = canvas.getContext('2d')!
  g.clearRect(0, 0, 256, 80)
  g.fillStyle = 'rgba(12,18,24,0.72)'
  g.beginPath()
  g.roundRect(8, 4, 240, 72, 16)
  g.fill()
  g.fillStyle = color
  g.fillRect(24, 68, 208, 5)
  g.textAlign = 'center'
  g.fillStyle = '#fff'
  g.font = '600 30px system-ui'
  g.fillText(name, 128, 37, 224)
  g.font = '20px system-ui'
  g.fillStyle = '#cbd5df'
  g.fillText(detail, 128, 62)
}

/** Another rider: smoothed bike plus a name tag that stays readable at any distance. */
function Remote({ player, color, owner, lent }: { player: PlayerInfo; color: string; owner?: PlayerInfo; lent: boolean }) {
  // A borrowed bike looks like its owner's.
  const bikeId = owner?.bike ?? player.bike, style = owner?.style ?? player.style
  const group = useRef<Group>(null)
  const tilt = useRef<Group>(null)
  const walker = useRef<Group>(null)
  const avatar = useMemo(() => buildAvatar(bikeById(bikeId), characterById(player.character), style), [bikeId, player.character, style])
  const spring = useMemo(() => suspension(avatar, bikeById(bikeId)), [avatar, bikeId])
  const flash = useMemo(() => signals(bikeById(bikeId)), [bikeId])
  const gait = useRef({ phase: 0, x: 0, z: 0, at: 0, vx: 0, vz: 0, speed: 0, air: 0, rate: 0, y: 0, rise: 0, crouch: 0, bending: 0, lean: 0, on: false })
  const pace = useRef(0)
  /** Pushing their bike backwards with their feet */
  const backing = useRef({ paddle: 0, back: 0, slide: 0 })
  const paddle = (speed: number, dt: number, drift: number) => {
    const b = backing.current
    b.paddle += ((speed < -0.12 ? 1 : 0) - b.paddle) * Math.min(1, dt * 7)
    b.back = b.paddle < 0.02 ? 0 : b.back + Math.max(0, -speed) * dt
    b.slide += (drift - b.slide) * Math.min(1, dt * 11)
    return b
  }
  const move = useRef({ mode: 0, t: 0, load: 1, side: -1 as Side })
  /** Whose bike they sit behind on, remembered while they climb off, and what kind it is */
  const perch = useRef({ id: '', bike: '', seat: perchOf(bikeId, style) })
  const tag = useMemo(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 256
    canvas.height = 80
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    const sprite = new Sprite(new SpriteMaterial({ map: texture, depthTest: false, sizeAttenuation: false, fog: false, toneMapped: false }))
    sprite.scale.set(0.16, 0.05, 1)
    sprite.center.set(0.5, 0)
    sprite.position.y = 2.2
    sprite.renderOrder = 10
    return { canvas, texture, sprite, text: '' }
  }, [])
  useEffect(() => () => { tag.texture.dispose(); tag.sprite.material.dispose() }, [tag])
  const fresh = useRef(true)
  const motor = useRef<Engine | null>(null)
  useEffect(() => () => { motor.current?.stop(); motor.current = null }, [bikeId, style])

  useFrame((_, dt) => {
    const g = group.current!
    const remote = remotePoses.get(player.id)
    g.visible = !!remote
    if (!remote) { fresh.current = true; motor.current?.set(1200, 0, 0); return }
    const [x, y, z, heading, lean, pitch, speed, steer, mode, px, py, pz, ph, since, flags, gesture] = remote.pose
    const riderOf = player.pillion || perch.current.id
    const d = riderOf === useNet.getState().myId ? myPose : remotePoses.get(riderOf)?.pose
    const behind = mode === 4 || mode === 9 || mode === 10
    // A fall has its own clock, theirs or that of the rider in front.
    const crash = mode === 0 ? since : mode === 4 && d?.[8] === 0 ? d[13] : 0
    const clockMode = crash ? -1 : mode
    // Seconds into getting on, off, down or up: runs on by itself and keeps to what they send.
    const known = Math.abs(crash || since) + Math.min(0.2, (performance.now() - remote.at) / 1000)
    move.current.t = move.current.mode === clockMode ? move.current.t + dt + (known - move.current.t - dt) * Math.min(1, dt * 6) : known
    move.current.mode = clockMode
    if ((mode === 5 || mode === 6) && since) move.current.side = since < 0 ? -1 : 1
    const atBike = mode === 5 || mode === 6, sitting = mode === 2 || mode === 7 || mode === 8
    const switches = unpackFlags(flags)
    // Carry on along the heading between updates, then ease toward that point.
    const ahead = Math.min(0.25, (performance.now() - remote.at) / 1000) * speed
    const tx = x + Math.sin(heading) * ahead, tz = z - Math.cos(heading) * ahead
    const k = fresh.current || Math.hypot(tx - g.position.x, tz - g.position.z) > 25 ? 1 : 1 - Math.exp(-12 * dt)
    fresh.current = false
    g.position.set(g.position.x + (tx - g.position.x) * k, g.position.y + (y - g.position.y) * k, g.position.z + (tz - g.position.z) * k)
    g.rotation.y += Math.atan2(Math.sin(-heading - g.rotation.y), Math.cos(-heading - g.rotation.y)) * k
    tilt.current!.rotation.set(pitch, 0, -lean + (mode ? PARKED : 0), 'YXZ')
    avatar.model.setStand(mode ? 1 : 0)
    // Their braking shows from the change in speed between updates.
    const gained = (speed - pace.current) / Math.max(dt, 1e-3)
    pace.current += (speed - pace.current) * Math.min(1, dt * 8)
    const { model, rider } = avatar
    if (flash.group.parent !== avatar.group) avatar.group.add(flash.group)
    flash.set(switches)
    spring(Math.min(dt, 0.05), speed, 'asphalt', undefined, move.current.load)
    move.current.load = mode ? 0 : 1
    if (!sitting && !behind) model.setSteer(steer * (0.07 + 0.45 / (1 + Math.abs(speed) * 0.35)))
    model.wheels.forEach((w, i) => (w.rotation.x -= ((speed + (i && switches.spin && Math.abs(speed) < 2 ? 5 : 0)) * dt) / 0.32))
    rider.setHelmet(mode === 0 || mode === 4)
    // Taken off, it waits on the tank of their own bike.
    avatar.helmet.show(mode === 0 || behind || lent ? null : 0)
    // Their own bike is out with whoever borrowed it.
    model.group.visible = !(lent && mode !== 0)
    // Friends can be heard when they are near.
    const near = Math.max(0, 1 - Math.hypot(x - myPose[0], z - myPose[2]) / 60)
    if (near > 0 || motor.current) {
      motor.current ??= engine(bikeId, 'bike', decodeCustom(style).exhaust)
      motor.current.set(switches.spin && Math.abs(speed) < 2 ? 6500 : 1300 + (Math.abs(speed) % 11) * 520, switches.spin && Math.abs(speed) < 2 ? 0.9 : Math.abs(speed) > 1 ? 0.6 : 0, mode === 0 && switches.engine ? near * near * 0.7 : 0)
    }
    if (mode === 0) {
      if (rider.group.parent !== avatar.group) avatar.group.add(rider.group)
      rider.group.position.set(0, 0, 0)
      rider.group.rotation.set(0, 0, 0)
      const seated = withGesture(ridingPose(model, steer, speed < 0.6 ? 1 : 0, { speed, lean, pitch, brake: Math.min(1, Math.max(0, -gained / 40)), ...paddle(speed, dt, switches.spin && speed > 2 ? Math.sign(lean) : 0) }), gesture)
      if (crash) {
        const f = fall(move.current.t, Math.sign(crash), model, seated, pitch)
        const cos = Math.cos(heading), sin = Math.sin(heading)
        if (rider.group.parent !== walker.current) walker.current!.add(rider.group)
        rider.group.position.set(g.position.x + cos * f.x - sin * f.z, g.position.y + (Math.abs(py - y) < 0.6 ? py - y : 0), g.position.z + sin * f.x + cos * f.z)
        rider.group.rotation.set(0, -(heading + f.yaw), 0)
        rider.group.updateWorldMatrix(true, false)
        rider.pose(f.pose)
        tilt.current!.rotation.z = -lean - f.lean
        model.setStand(f.stand)
        move.current.load = f.load
      } else rider.pose(seated)
    } else if (behind) {
      // Behind their rider, wherever that rider is.
      if (rider.group.parent !== walker.current) walker.current!.add(rider.group)
      const p = perch.current
      if (player.pillion && p.id !== player.pillion) {
        const all = useNet.getState().lobby?.players, front = all?.find((q) => q.id === player.pillion)
        const machine = all?.find((q) => q.id === front?.borrowed) ?? front
        p.id = player.pillion
        p.seat = perchOf(machine?.bike ?? bikeId, machine?.style)
      }
      if (d) {
        // Eased along like the bike they are on.
        const at = rider.group.position, near = !gait.current.on && Math.hypot(d[0] - at.x, d[2] - at.z) < 8 && mode === 4 && !crash ? 1 - Math.exp(-14 * dt) : 1
        const seated = pillionPose(p.seat, { speed: d[6], lean: d[4] })
        const place = (fx: number, fz: number, yaw: number, y: number) => {
          at.set(d[0] + Math.cos(d[3]) * fx - Math.sin(d[3]) * fz, y, d[2] + Math.sin(d[3]) * fx + Math.cos(d[3]) * fz)
          rider.group.rotation.set(0, -(d[3] + yaw), 0)
          rider.group.updateWorldMatrix(true, false)
        }
        if (crash) {
          const f = fallBehind(move.current.t, Math.sign(crash), seated)
          place(f.x, f.z, f.yaw, Math.abs(py - d[1]) < 0.6 ? py : d[1])
          rider.pose(f.pose)
        } else if (mode === 4) {
          at.set(at.x + (d[0] - at.x) * near, at.y + (d[1] - at.y) * near, at.z + (d[2] - at.z) * near)
          rider.group.rotation.set(d[5], -d[3], -d[4], 'YXZ')
          rider.group.updateWorldMatrix(true, false)
          rider.pose(withGesture(seated, gesture))
        } else {
          const now = mode === 9 ? climbOn(move.current.t, p.seat, seated, since < 0) : climbOff(move.current.t, p.seat, seated)
          place(0, 0, 0, d[1])
          rider.setHelmet(now.helmet)
          rider.pose(now.pose)
        }
      }
      gait.current.on = false
    } else if (atBike) {
      if (rider.group.parent !== walker.current) walker.current!.add(rider.group)
      const now = (mode === 5 ? hopOn : hopOff)(move.current.t, move.current.side, model, ridingPose(model, steer, 1), avatar.helmet.rest, pitch)
      tilt.current!.rotation.z = -lean - now.lean
      model.setStand(now.stand)
      move.current.load = now.load
      rider.setHelmet(now.helmet)
      rider.group.position.set(g.position.x, g.position.y + py - y, g.position.z)
      rider.group.rotation.set(0, -heading, 0)
      rider.group.updateWorldMatrix(true, false)
      rider.pose(now.pose)
      avatar.helmet.show(now.helmet ? null : now.carry)
      gait.current.on = false
    } else if (sitting) {
      if (rider.group.parent !== walker.current) walker.current!.add(rider.group)
      const swivel = steer, down = sitTime(swivel), { t } = move.current
      const now = mode === 2 ? { pose: sittingPose(0, swivel !== 0), yaw: 0 } : sitDown(mode === 7 ? t : Math.max(0, down - t), swivel)
      rider.group.position.set(px, py, pz)
      rider.group.rotation.set(0, -(ph + now.yaw), 0)
      rider.group.updateWorldMatrix(true, false)
      rider.pose(now.pose)
      gait.current.on = false
    } else {
      // On foot the figure stands apart from the parked bike.
      if (rider.group.parent !== walker.current) walker.current!.add(rider.group)
      const m = gait.current, at = rider.group.position
      if (remote.at !== m.at) {
        // Pace, from how far they came since the last update.
        const gap = Math.max(0.03, (remote.at - m.at) / 1000)
        const known = m.on && gap < 0.6 && Math.hypot(px - m.x, pz - m.z) < 5
        m.vx = known ? (px - m.x) / gap : 0
        m.vz = known ? (pz - m.z) / gap : 0
        m.rise = known ? (py - m.y) / gap : 0
        Object.assign(m, { x: px, y: py, z: pz, at: remote.at })
      }
      const late = Math.min(0.15, (performance.now() - remote.at) / 1000)
      const goX = px + m.vx * late, goZ = pz + m.vz * late
      const jumped = !m.on || Math.hypot(goX - at.x, goZ - at.z) > 5
      const near = jumped ? 1 : 1 - Math.exp(-14 * dt)
      m.on = true
      at.set(at.x + (goX - at.x) * near, at.y + (py - at.y) * (jumped ? 1 : 1 - Math.exp(-22 * dt)), at.z + (goZ - at.z) * near)
      const turn = Math.atan2(Math.sin(-ph - rider.group.rotation.y), Math.cos(-ph - rider.group.rotation.y))
      rider.group.rotation.set(0, rider.group.rotation.y + turn * near, 0)
      const going = m.vx * Math.sin(ph) - m.vz * Math.cos(ph)
      m.rate += (jumped ? -m.rate : (-turn * near / Math.max(dt, 1e-3) - m.rate) * (1 - Math.exp(-10 * dt)))
      const paced = m.speed
      m.speed += (going - m.speed) * (1 - Math.exp(-8 * dt))
      m.lean += ((jumped ? 0 : Math.max(-0.14, Math.min(0.14, ((m.speed - paced) / Math.max(dt, 1e-3)) * 0.028))) - m.lean) * (1 - Math.exp(-8 * dt))
      // Back on the ground: their knees give as one's own do.
      if (mode !== 3 && m.air > 0.8) { m.bending = 13; m.air = 0.79 }
      m.bending += (-m.crouch * 170 - m.bending * 23) * dt
      m.crouch = Math.max(0, Math.min(1, m.crouch + m.bending * dt))
      m.air += ((mode === 3 ? 1 : 0) - m.air) * (1 - Math.exp(-14 * dt))
      const before = Math.floor(m.phase / Math.PI), spin = mode === 3 ? 0 : spinning(m.rate, m.speed)
      m.phase += (Math.abs(m.rate * spin) * dt / TURN_STRIDE) * Math.PI * 2
      if (mode === 3 && m.speed > 0.5) m.phase += (nextStep(m.phase) - m.phase) * (1 - Math.exp(-6 * dt))
      if (mode !== 3) m.phase += ((m.speed * dt) / strideLength(m.speed)) * Math.PI * 2
      if (Math.abs(m.speed) > 0.3 && Math.floor(m.phase / Math.PI) !== before && Math.hypot(px - myPose[9], pz - myPose[11]) < 12) footstep('paved', Math.abs(m.speed) > 2.4)
      rider.pose(withGesture(walkingPose(m.phase, m.speed, { air: m.air, flight: mode === 3 ? m.rise : -3, crouch: m.crouch, lean: m.lean, spin }), gesture))
    }

    // The name follows the person, not the parked bike.
    const [atX, atZ] = mode ? [px, pz] : [x, z]
    const metres = Math.hypot(atX - myPose[myPose[8] ? 9 : 0], atZ - myPose[myPose[8] ? 11 : 2])
    g.updateMatrixWorld()
    if (mode) g.worldToLocal(tag.sprite.position.set(px, py + 2, pz))
    else tag.sprite.position.set(0, 2.2, 0)
    const detail = metres > 1000 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres / 5) * 5} m`
    const text = `${player.name}|${detail}`
    if (text !== tag.text) {
      tag.text = text
      drawTag(tag.canvas, player.name, detail, color)
      tag.texture.needsUpdate = true
    }
  })

  return (
    <>
      <group ref={walker} />
      <group ref={group} visible={false}>
        <group ref={tilt}>
          <primitive object={avatar.group} />
        </group>
        <primitive object={tag.sprite} />
      </group>
    </>
  )
}

/** Everyone except you: your own name is never shown above your head. */
export function Remotes() {
  const players = useNet((s) => s.lobby?.players)
  const myId = useNet((s) => s.myId)
  return (
    <>
      {players?.map((p, i) => p.id !== myId && p.connected && <Remote key={p.id} player={p} color={RIDER_COLORS[i % 10]} owner={players.find((o) => o.id === p.borrowed)} lent={players.some((o) => o.borrowed === p.id)} />)}
    </>
  )
}

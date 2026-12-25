import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CanvasTexture, Sprite, SpriteMaterial, SRGBColorSpace, type Group } from 'three'
import { bikeById } from '../config/bikes'
import { useNet } from '../net/client'
import type { PlayerInfo } from '../shared/protocol'
import { myPose, remotePoses } from '../state/live'
import { engine, footstep, type Engine } from '../audio/sound'
import { characterById } from '../config/characters'
import { buildAvatar } from './avatar'
import { suspension } from './suspension'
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
function Remote({ player, color }: { player: PlayerInfo; color: string }) {
  const group = useRef<Group>(null)
  const tilt = useRef<Group>(null)
  const walker = useRef<Group>(null)
  const avatar = useMemo(() => buildAvatar(bikeById(player.bike), characterById(player.character)), [player.bike, player.character])
  const spring = useMemo(() => suspension(avatar, bikeById(player.bike)), [avatar, player.bike])
  const gait = useRef({ phase: 0, x: 0, z: 0 })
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
  useEffect(() => () => { motor.current?.stop(); motor.current = null }, [player.bike])

  useFrame((_, dt) => {
    const g = group.current!
    const remote = remotePoses.get(player.id)
    g.visible = !!remote
    if (!remote) { fresh.current = true; motor.current?.set(1200, 0, 0); return }
    const [x, y, z, heading, lean, pitch, speed, steer, mode, px, py, pz, ph] = remote.pose
    // Carry on along the heading between updates, then ease toward that point.
    const ahead = Math.min(0.25, (performance.now() - remote.at) / 1000) * speed
    const tx = x + Math.sin(heading) * ahead, tz = z - Math.cos(heading) * ahead
    const k = fresh.current || Math.hypot(tx - g.position.x, tz - g.position.z) > 25 ? 1 : 1 - Math.exp(-12 * dt)
    fresh.current = false
    g.position.set(g.position.x + (tx - g.position.x) * k, g.position.y + (y - g.position.y) * k, g.position.z + (tz - g.position.z) * k)
    g.rotation.y += Math.atan2(Math.sin(-heading - g.rotation.y), Math.cos(-heading - g.rotation.y)) * k
    tilt.current!.rotation.set(pitch, 0, -lean, 'YXZ')
    const { model, rider } = avatar
    spring(Math.min(dt, 0.05), speed, 'asphalt')
    model.setSteer(steer * (0.07 + 0.45 / (1 + Math.abs(speed) * 0.35)))
    model.wheels.forEach((w) => (w.rotation.x -= (speed * dt) / 0.32))
    rider.setHelmet(mode === 0)
    // Friends can be heard when they are near.
    const near = Math.max(0, 1 - Math.hypot(x - myPose[0], z - myPose[2]) / 60)
    if (near > 0 || motor.current) {
      motor.current ??= engine(player.bike)
      motor.current.set(1300 + (Math.abs(speed) % 11) * 520, Math.abs(speed) > 1 ? 0.6 : 0, mode === 0 ? near * near * 0.7 : 0)
    }
    if (mode === 0) {
      if (rider.group.parent !== avatar.group) avatar.group.add(rider.group)
      rider.group.position.set(0, 0, 0)
      rider.group.rotation.set(0, 0, 0)
      rider.pose(ridingPose(model, steer, Math.abs(speed) < 0.6 ? 1 : 0))
    } else {
      // On foot the figure stands apart from the parked bike.
      if (rider.group.parent !== walker.current) walker.current!.add(rider.group)
      const walked = Math.hypot(px - gait.current.x, pz - gait.current.z)
      const before = Math.floor(gait.current.phase / Math.PI)
      gait.current = { phase: gait.current.phase + Math.min(walked, 0.2) * 3.6, x: px, z: pz }
      if (Math.floor(gait.current.phase / Math.PI) !== before && Math.hypot(px - myPose[9], pz - myPose[11]) < 12) footstep(true)
      rider.pose(mode === 2 ? sittingPose(0) : walkingPose(gait.current.phase, walked > 0.005 ? 1 : 0))
      rider.group.position.set(px, py, pz)
      rider.group.rotation.set(0, -ph, 0)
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
      {players?.map((p, i) => p.id !== myId && p.connected && <Remote key={p.id} player={p} color={RIDER_COLORS[i % 10]} />)}
    </>
  )
}

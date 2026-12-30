// The home screen's scene: the player's own rider and bike, stopped at a real place in the valley
// in the evening light, with a long-lensed camera that drifts slowly and can be dragged round them.
import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Group, Mesh, type PerspectiveCamera, Vector3 } from 'three'
import { bikeById } from '../config/bikes'
import { appearanceKey, characterById } from '../config/characters'
import { buildAvatar } from '../game/avatar'
import { signals } from '../game/signals'
import { ridingPose } from '../game/rider'
import type { Nepal } from '../shared/nepal'
import { holdClock } from '../state/clock'
import { focus } from '../state/live'
import { useSettings } from '../state/store'
import { MAP, placeById, roadside } from './map'

export interface Scene {
  place: string
  /** Metres from the valley's middle, and the way the bike points, degrees clockwise from north */
  x: number; z: number; heading: number
  /** How far the paving there stands above the ground */
  lift: number
  /** Height above the sea for a place outside the valley */
  y?: number
  /** The camera: degrees round from the bike's nose, metres away and up, and how wide it sees */
  round: number; away: number; up: number; fov: number
  /** Where it aims: metres above the ground, and to the left of the bike, which leaves room for the menu */
  aim: number; aside: number
  minutes: number
}

export const SCENE: Scene = { place: 'Above the Kathmandu valley', x: 4067, z: 5297, heading: 142, lift: 0.06, round: 38, away: 10.5, up: 1.45, fov: 23, aim: 1.25, aside: 0.55, minutes: 14 * 60 + 50 }

/** What the player has done with the camera, and (in development) a scene to try instead. */
export const stage = { turn: 0, rise: 0, held: false, scene: SCENE, empty: false, /** What the garage is working on, for a closer look */ closeup: '' }

/** Degrees round from the nose, metres away, and the height looked at, for each part of the bike */
const CLOSE: Record<string, [number, number, number]> = { paint: [58, 7.2, 0.95], decal: [72, 6.4, 0.85], rim: [66, 6.2, 0.6], tyre: [48, 6, 0.55], exhaust: [118, 6.2, 0.6], parts: [40, 7, 0.95], setup: [70, 7, 0.8], rider: [30, 6, 1.35] }

const LEAN = 0.1
const at = new Vector3(), aim = new Vector3()

export function Showroom() {
  const camera = useThree((s) => s.camera) as PerspectiveCamera
  const bikeId = useSettings((s) => s.bikeId), style = useSettings((s) => s.style), look = useSettings(appearanceKey), from = useSettings((s) => s.from)
  const holder = useRef<Group>(null), tilt = useRef<Group>(null)
  const eased = useRef({ turn: 0, rise: 0, round: SCENE.round, away: SCENE.away, aim: SCENE.aim })

  const avatar = useMemo(() => {
    const bike = bikeById(bikeId)
    const made = buildAvatar(bike, characterById(look), style)
    made.rider.setHelmet(false)
    made.model.setSteer(-0.18)
    const lamps = signals(bike)
    lamps.set({ lamp: 1, left: false, right: false, brake: false })
    made.group.add(lamps.group)
    return made
  }, [bikeId, look, style])
  useEffect(() => () => avatar.group.traverse((o) => { if (o instanceof Mesh) o.geometry.dispose() }), [avatar])

  useEffect(() => {
    stage.turn = stage.rise = 0
    return () => {
      holdClock(null)
      camera.fov = 62
      camera.updateProjectionMatrix()
    }
  }, [camera])

  useFrame(({ clock }, dt) => {
    const s = stage.scene, valley = (MAP as Nepal).valley
    // The Kagbeni map has no Kathmandu in it: stop by the road where the ride begins instead.
    const kerb = valley ? null : roadside(placeById(from).x, placeById(from).z, 0)
    const x = kerb ? kerb.x : valley!.x + s.x, z = kerb ? kerb.z : valley!.z + s.z
    holdClock(s.minutes)
    const y = kerb ? kerb.y - 1 : (s.y ?? valley!.ground(x, z)) + s.lift
    focus.set(x, y, z)
    const heading = kerb ? kerb.heading : (s.heading * Math.PI) / 180
    holder.current!.position.set(x, y, z)
    holder.current!.rotation.y = -heading
    holder.current!.visible = !stage.empty
    tilt.current!.rotation.z = LEAN
    avatar.rider.pose(ridingPose(avatar.model, 0.35, 1, { lean: -LEAN }))

    const e = eased.current, k = 1 - Math.exp(-6 * Math.min(dt, 0.1))
    // Let go, and the camera wanders back.
    if (!stage.held) { stage.turn *= 1 - k * 0.12; stage.rise *= 1 - k * 0.12 }
    e.turn += (stage.turn - e.turn) * k
    e.rise += (stage.rise - e.rise) * k
    const [round0, away, aimAt] = CLOSE[stage.closeup] ?? [s.round, s.away, s.aim], slow = 1 - Math.exp(-3.2 * Math.min(dt, 0.1))
    e.round += (round0 - e.round) * slow
    e.away += (away - e.away) * slow
    e.aim += (aimAt - e.aim) * slow
    const sway = Math.sin(clock.elapsedTime * 0.13) * 0.05
    const round = heading + (e.round * Math.PI) / 180 + e.turn + sway
    at.set(x + Math.sin(round) * e.away, y + Math.max(0.35, s.up + e.rise + Math.sin(clock.elapsedTime * 0.21) * 0.05), z - Math.cos(round) * e.away)
    camera.position.copy(at)
    camera.up.set(0, 1, 0)
    // To the left as the camera sees it. A narrow window has no room beside the menu.
    const aside = s.aside * (e.away < s.away - 0.5 ? 0.55 : 1) * Math.min(1, Math.max(0, (camera.aspect - 0.9) / 0.8))
    aim.set(x + Math.cos(round) * aside, y + e.aim, z + Math.sin(round) * aside)
    camera.lookAt(aim)
    if (camera.fov !== s.fov) { camera.fov = s.fov; camera.updateProjectionMatrix() }
  })

  return <group ref={holder}><group ref={tilt}><primitive object={avatar.group} /></group></group>
}

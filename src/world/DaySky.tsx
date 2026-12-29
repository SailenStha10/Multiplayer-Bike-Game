// Sky, sun, moon and stars that follow the game clock, with lights and fog to match.
import { useFrame, useLoader, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { Color, DirectionalLight, EquirectangularReflectionMapping, FogExp2, Group, HemisphereLight, Mesh, Vector3 } from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import type { Quality } from '../config/quality'
import { gameMinutes, useClock } from '../state/clock'
import { focus } from '../state/live'
import type { Nepal } from '../shared/nepal'
import { BAKED } from './architecture'
import { MAP } from './map'
import { makeSky } from './sky'
import { SUN } from './shading'

/** hour, zenith, horizon, sun colour, sun strength, ambient strength */
const KEYS: [number, string, string, string, number, number][] = [
  [0, '#050a1a', '#0d1730', '#8fa8d8', 0.35, 0.22],
  [4.6, '#0a1230', '#1d2748', '#8fa8d8', 0.3, 0.25],
  [5.7, '#35508c', '#f08a5a', '#ff9a55', 0.9, 0.45],
  [6.6, '#5b8fd0', '#ffcf95', '#ffc27a', 1.9, 0.7],
  [9, '#4b86cc', '#b4cce6', '#fff1dc', 2.75, 1.1],
  [15, '#4681c8', '#b9cfe6', '#fff0d8', 2.75, 1.1],
  // The golden hour: a low amber sun, long shadows and cool shade.
  [16.4, '#5285cc', '#f7d29a', '#ffc46b', 2.6, 0.7],
  [17.3, '#5a7fc4', '#ffb877', '#ffa445', 2.5, 0.62],
  [18.3, '#3d4a86', '#f2735a', '#ff7a45', 1.0, 0.5],
  [19.3, '#141f48', '#5a3f66', '#9aa6d8', 0.35, 0.3],
  [20.5, '#050a1a', '#0d1730', '#8fa8d8', 0.35, 0.22],
  [24, '#050a1a', '#0d1730', '#8fa8d8', 0.35, 0.22],
]

const skyMaterial = makeSky()

const a = new Color(), b = new Color()
const UP = new Vector3(0, 1, 0)
const across = new Vector3(), along = new Vector3(), centre = new Vector3()

export function DaySky({ quality }: { quality: Quality }) {
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const hdr = useLoader(HDRLoader, '/assets/sky.hdr')
  const sun = useRef<DirectionalLight>(null)
  const ambient = useRef<HemisphereLight>(null)
  const target = useRef<Group>(null)
  const dome = useRef<Mesh>(null)
  const fog = useMemo(() => new FogExp2('#c3d3e2', 0.0016), [])
  const direction = useMemo(() => new Vector3(), [])
  const tick = useRef(0)

  useEffect(() => {
    hdr.mapping = EquirectangularReflectionMapping
    scene.environment = hdr
    scene.fog = fog
    scene.background = null
  }, [scene, hdr, fog])

  useEffect(() => {
    const light = sun.current!
    light.target = target.current!
    light.shadow.map?.dispose()
    light.shadow.map = null
    light.shadow.mapSize.setScalar(quality.shadow || 512)
    const eye = light.shadow.camera, r = quality.shadowRange
    eye.left = eye.bottom = -r
    eye.right = eye.top = r
    eye.updateProjectionMatrix()
  }, [quality.shadow, quality.shadowRange])

  useFrame((_, dt) => {
    const minutes = gameMinutes()
    if ((tick.current += dt) > 0.5) {
      tick.current = 0
      useClock.setState({ minutes: Math.floor(minutes) })
    }
    const hour = minutes / 60
    let i = 1
    while (i < KEYS.length - 1 && KEYS[i][0] < hour) i++
    const from = KEYS[i - 1], to = KEYS[i]
    const t = Math.max(0, Math.min(1, (hour - from[0]) / (to[0] - from[0])))
    const u = skyMaterial.uniforms
    u.top.value.copy(a.set(from[1])).lerp(b.set(to[1]), t)
    u.horizon.value.copy(a.set(from[2])).lerp(b.set(to[2]), t)
    u.glow.value.copy(a.set(from[3])).lerp(b.set(to[3]), t)
    const strength = from[4] + (to[4] - from[4]) * t
    const soft = from[5] + (to[5] - from[5]) * t

    // The sun rises in the east (+x) at 6 and sets in the west at 18.5; the moon takes the night.
    const day = hour > 5.4 && hour < 19
    const arc = day ? ((hour - 5.4) / 13.6) * Math.PI : ((((hour - 19 + 24) % 24) / 10.4) * Math.PI)
    direction.set(Math.cos(arc), Math.max(0.12, Math.sin(arc) * 0.9), 0.38).normalize()
    u.sun.value.copy(direction)
    const night = Math.max(0, Math.min(1, hour < 12 ? (6.2 - hour) / 1.4 : (hour - 18.3) / 1.2))
    u.night.value = night
    u.time.value += dt

    SUN.view.value.copy(direction).transformDirection(camera.matrixWorldInverse)
    SUN.color.value.copy(u.glow.value).multiplyScalar(strength * (1 - night))
    SUN.direction.copy(direction)
    sun.current!.color.copy(u.glow.value)
    sun.current!.intensity = strength * 1.3
    // Move the shadow map in whole texels, or shadow edges shimmer as the bike rides.
    const texel = (2 * quality.shadowRange) / sun.current!.shadow.mapSize.x
    across.crossVectors(UP, direction).normalize()
    along.crossVectors(direction, across)
    const u0 = focus.dot(across), v0 = focus.dot(along)
    centre.copy(focus).addScaledVector(across, Math.round(u0 / texel) * texel - u0).addScaledVector(along, Math.round(v0 / texel) * texel - v0)
    sun.current!.position.copy(centre).addScaledVector(direction, 120)
    target.current!.position.copy(centre)
    ambient.current!.intensity = soft * 0.72
    ambient.current!.color.copy(u.horizon.value).lerp(a.set('#e4ecf8'), 0.6 * (1 - night))
    // In the valley the distance is blue with air, as the hills in the sky are.
    const valley = (MAP as Nepal).valley
    const deep = valley ? Math.min(valley.halfX - Math.abs(focus.x - valley.x), valley.halfZ - Math.abs(focus.z - valley.z)) : -1
    const inside = Math.max(0, Math.min(1, deep / 300 + 0.5))
    u.valley.value = inside
    // Clear air over the city, so that it can be seen right across.
    SUN.valley = inside
    fog.density = quality.fog * (1 - 0.9 * inside)
    fog.color.copy(u.horizon.value).lerp(u.top.value, 0.22 * inside * (1 - night)).multiplyScalar(0.95)
    SUN.haze.copy(fog.color)
    scene.environmentIntensity = 0.38 * (1 - night * 0.85)
    BAKED.pane.emissiveIntensity = night * 1.1
    BAKED.glow.emissiveIntensity = night * 3
    dome.current!.position.copy(camera.position)
  })

  return (
    <>
      <mesh ref={dome} material={skyMaterial} renderOrder={-1} frustumCulled={false}>
        <sphereGeometry args={[6000, 32, 20]} />
      </mesh>
      <hemisphereLight ref={ambient} args={['#e4ecf8', '#857463', 0.9]} />
      <directionalLight ref={sun} castShadow={quality.shadow > 0} shadow-bias={-0.0004} shadow-normalBias={0.04} shadow-radius={quality.shadowRange > 40 ? 2.5 : 1.6}
        shadow-camera-near={1} shadow-camera-far={260} />
      <group ref={target} />
    </>
  )
}

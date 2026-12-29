// Still water that really mirrors what stands round it: the lakes, and the old ponds of the valley.
// Only the nearest one is drawn, and only from close by, since it draws the scene a second time.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CircleGeometry, Group, ShaderMaterial, UniformsLib, UniformsUtils } from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import type { QualityName } from '../config/quality'
import type { Nepal } from '../shared/nepal'
import { distant, focus } from '../state/live'
import { useSettings } from '../state/store'
import { MAP } from './map'

/** Real ponds of the valley, as [latitude, longitude, radius] */
const PONDS: [number, number, number][] = [[27.7079, 85.3153, 55], [27.7149, 85.3256, 26], [27.6734, 85.4209, 40]]
const SIZE: Record<QualityName, number> = { low: 0, medium: 384, high: 512, ultra: 512 }

const SHADER = {
  name: 'Pond',
  uniforms: UniformsUtils.merge([UniformsLib.fog, { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, time: { value: 0 } }]),
  vertexShader: `
uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vAt;
#include <fog_pars_vertex>
void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  vAt = (modelMatrix * vec4(position, 1.0)).xyz;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`,
  fragmentShader: `
uniform vec3 color; uniform sampler2D tDiffuse; uniform float time; varying vec4 vUv; varying vec3 vAt;
#include <fog_pars_fragment>
void main() {
  // Small ripples bend what is mirrored.
  vec2 p = vAt.xz;
  vec2 wave = vec2(sin(p.x * 1.7 + time * 1.3) + sin((p.x + p.y) * 0.9 - time), cos(p.y * 1.9 - time * 1.1) + sin((p.x - p.y) * 1.3 + time * 0.7));
  vec4 uv = vUv;
  uv.xy += wave * 0.006 * uv.w;
  vec3 mirrored = texture2DProj(tDiffuse, uv).rgb;
  // Looking down you see into the water; at a slant it is nearly a mirror.
  vec3 eye = normalize(cameraPosition - vAt);
  float shine = 0.25 + 0.75 * pow(1.0 - max(eye.y, 0.0), 3.0);
  gl_FragColor = vec4(mix(color, mirrored, shine), 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}`,
}

export function Ponds() {
  const name = useSettings((s) => s.quality)
  const root = useRef<Group>(null)
  const ponds = useMemo(() => {
    const world = MAP as Nepal
    const out = world.lakes.map((l) => ({ x: l.x, y: l.y, z: l.z, radius: l.radius }))
    const v = world.valley, o = world.valleyOrigin
    if (v && o) for (const [lat, lon, radius] of PONDS) {
      const x = v.x + (lon - o.lon) * 111320 * Math.cos((o.lat * Math.PI) / 180), z = v.z - (lat - o.lat) * 110540
      // Kept off the roads beside it.
      const road = world.net.nearest(x, z, 3)
      const room = Math.min(radius, road ? road.dist - road.half - 1 : radius)
      if (room > 8) out.push({ x, y: v.ground(x, z) + 0.05, z, radius: room })
    }
    return out
  }, [])
  const made = useRef<Reflector | null>(null)
  const at = useRef(-1)

  const drop = () => {
    const m = made.current
    if (!m) return
    distant.delete(m)
    m.removeFromParent()
    m.geometry.dispose()
    m.dispose()
    made.current = null
    at.current = -1
  }
  useEffect(() => drop, [name])

  useFrame(({ clock }) => {
    const size = SIZE[name]
    let best = -1, gap = name === 'high' || name === 'ultra' ? 170 : 110
    ponds.forEach((p, i) => {
      const away = Math.hypot(p.x - focus.x, p.z - focus.z) - p.radius
      if (size && away < gap) { gap = away; best = i }
    })
    if (best !== at.current) {
      drop()
      if (best >= 0) {
        const p = ponds[best]
        const water = new Reflector(new CircleGeometry(p.radius, 48), { textureWidth: size, textureHeight: size, color: '#33493f', shader: SHADER, clipBias: 0.003 })
        ;(water.material as ShaderMaterial).fog = true
        water.rotation.x = -Math.PI / 2
        water.position.set(p.x, p.y, p.z)
        root.current!.add(water)
        distant.add(water)
        made.current = water
        at.current = best
      }
    }
    if (made.current) (made.current.material as ShaderMaterial).uniforms.time.value = clock.elapsedTime
  })

  return <group ref={root} />
}

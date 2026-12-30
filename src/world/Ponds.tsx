// Still water that really mirrors what stands round it: the lakes, and the old ponds of the valley.
// Only the nearest one is drawn, and only from close by, since it draws the scene a second time.
import { useFrame } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { CircleGeometry, Float32BufferAttribute, Group, Mesh, Shape, ShaderMaterial, ShapeGeometry, UniformsLib, UniformsUtils, Vector2, type BufferGeometry } from 'three'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import type { QualityName } from '../config/quality'
import type { Nepal } from '../shared/nepal'
import { outside, PADS } from '../shared/pads'
import { distant, focus } from '../state/live'
import { useSettings } from '../state/store'
import { MAP } from './map'
import { flowing, muddy } from './water'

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
    const world = MAP as Nepal, v = world.valley
    const out: { x: number; y: number; z: number; away(x: number, z: number): number; shape(): BufferGeometry }[] = world.lakes.map((l) => ({ x: l.x, y: l.y, z: l.z, away: (x, z) => Math.hypot(l.x - x, l.z - z) - l.radius, shape: () => new CircleGeometry(l.radius, 48) }))
    // The valley's ponds, in their own outlines, on the beds dug for them (pads.ts).
    if (v) for (const p of PADS) {
      if (!p.pool) continue
      const ring = p.water ?? p.ring, cx = ring.reduce((s, q) => s + q[0] / ring.length, 0), cz = ring.reduce((s, q) => s + q[1] / ring.length, 0)
      out.push({
        x: v.x + cx, y: v.y + p.level - p.pool, z: v.z + cz, away: (x, z) => outside(ring, x - v.x, z - v.z),
        // A little past the edge, under the bank.
        shape: () => new ShapeGeometry(new Shape(ring.map(([x, z]) => { const dx = x - cx, dz = z - cz, l = Math.hypot(dx, dz) || 1; return new Vector2(dx * (1 + 0.6 / l), -dz * (1 + 0.6 / l)) }))),
      })
    }
    return out
  }, [])
  // Seen from too far for a mirror, each is plain water.
  const plain = useMemo(() => ponds.map((p) => {
    const g = p.shape(), at = g.getAttribute('position'), run = new Float32Array(at.count * 3)
    for (let i = 0; i < at.count; i++) run.set([at.getX(i), at.getY(i), -1], i * 3)
    g.setAttribute('uv', new Float32BufferAttribute(new Float32Array(at.count * 2).fill(0.5), 2))
    const m = new Mesh(flowing(g, Array.from(run)), muddy())
    m.rotation.x = -Math.PI / 2
    m.position.set(p.x, p.y - 0.02, p.z)
    m.receiveShadow = true
    return m
  }), [ponds])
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
  useEffect(() => {
    const g = root.current!
    // The lakes outside the valley have water of their own.
    plain.forEach((m, i) => { if (i >= (MAP as Nepal).lakes.length) g.add(m) })
    return () => { for (const m of plain) { m.removeFromParent(); m.geometry.dispose() } }
  }, [plain])

  useFrame(({ clock }) => {
    const size = SIZE[name]
    let best = -1, gap = name === 'high' || name === 'ultra' ? 170 : 110
    ponds.forEach((p, i) => {
      const away = p.away(focus.x, focus.z)
      plain[i].visible = away < 900 && i !== at.current
      if (size && away < gap) { gap = away; best = i }
    })
    if (best !== at.current) {
      drop()
      if (best >= 0) {
        const p = ponds[best]
        const water = new Reflector(p.shape(), { textureWidth: size, textureHeight: size, color: '#33493f', shader: SHADER, clipBias: 0.003 })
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

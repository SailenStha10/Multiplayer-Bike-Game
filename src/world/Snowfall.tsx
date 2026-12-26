// Snow falling round the camera, up in the high country.
import { useFrame } from '@react-three/fiber'
import { useMemo, useRef } from 'react'
import { BufferAttribute, BufferGeometry, Points, ShaderMaterial, Vector3 } from 'three'
import { focus } from '../state/live'
import { snowFree, snowLine } from './snow'

export function Snowfall({ flakes }: { flakes: number }) {
  const points = useRef<Points>(null)
  const geometry = useMemo(() => {
    const g = new BufferGeometry()
    const seeds = new Float32Array(flakes * 3)
    for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random()
    g.setAttribute('position', new BufferAttribute(seeds, 3))
    return g
  }, [flakes])
  const material = useMemo(() => new ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { time: { value: 0 }, eye: { value: new Vector3() }, strength: { value: 0 } },
    vertexShader: `uniform float time; uniform vec3 eye; varying float vFade;
void main() {
  vec3 box = vec3(44.0, 22.0, 44.0);
  vec3 fall = vec3(sin(time * 0.7 + position.y * 40.0) * 0.7 + time * 0.5, -time * (1.1 + position.x), cos(time * 0.5 + position.x * 30.0) * 0.6);
  vec3 p = eye + mod(position * box + fall - eye, box) - box * 0.5;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  vFade = 1.0 - smoothstep(12.0, 22.0, -mv.z);
  gl_PointSize = clamp((26.0 + position.z * 22.0) / -mv.z, 1.0, 9.0);
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: `uniform float strength; varying float vFade;
void main() {
  float d = length(gl_PointCoord - 0.5);
  if (d > 0.5) discard;
  gl_FragColor = vec4(0.95, 0.97, 1.0, (1.0 - d * 1.6) * vFade * strength);
}`,
  }), [])
  useFrame(({ camera }, dt) => {
    const strength = Math.max(0, Math.min(1, ((focus.x > snowFree.value.x && focus.x < snowFree.value.z && focus.z > snowFree.value.y && focus.z < snowFree.value.w ? 0 : focus.y) - snowLine.value + 8) / 25))
    points.current!.visible = strength > 0
    material.uniforms.strength.value = strength * 0.9
    material.uniforms.time.value += dt
    material.uniforms.eye.value.copy(camera.position)
  })
  return <points ref={points} geometry={geometry} material={material} frustumCulled={false} visible={false} />
}

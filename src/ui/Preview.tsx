import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef } from 'react'
import { PMREMGenerator, type Group } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { bikeById } from '../config/bikes'
import { characterById } from '../config/characters'
import { decodeCustom } from '../config/custom'
import { buildBike } from '../game/bikeMesh'
import { fitParts } from '../game/custom'
import { useSettings } from '../state/store'
import { buildRider, walkingPose } from '../game/rider'

function Studio({ radius }: { radius: number }) {
  const { gl, scene } = useThree()
  useEffect(() => {
    scene.environment = new PMREMGenerator(gl).fromScene(new RoomEnvironment(), 0.04).texture
  }, [gl, scene])
  return (
    <>
      <directionalLight position={[3, 5, -2]} intensity={2.2} castShadow />
      <directionalLight position={[-4, 2, 3]} intensity={0.8} color="#9cc4ff" />
      <mesh rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <circleGeometry args={[radius, 64]} />
        <meshStandardMaterial color="#141d26" roughness={1} envMapIntensity={0.25} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.004, 0]}>
        <ringGeometry args={[radius - 0.03, radius, 64]} />
        <meshBasicMaterial color="#f2c230" />
      </mesh>
    </>
  )
}

function Turntable({ kind, id, style }: { kind: 'bike' | 'rider'; id: string; style: string }) {
  const group = useRef<Group>(null)
  const object = useMemo(() => {
    if (kind === 'bike') {
      const bike = bikeById(id), custom = decodeCustom(style)
      const model = buildBike(custom.paint ? { ...bike, color: custom.paint } : bike)
      fitParts(model, bike, custom)
      return model.group
    }
    const rider = buildRider(characterById(id))
    rider.setHelmet(false)
    rider.pose(walkingPose(0, 0))
    return rider.group
  }, [kind, id, style])
  useFrame(({ camera }, dt) => {
    group.current!.rotation.y += dt * 0.45
    camera.lookAt(0, kind === 'bike' ? 0.55 : 0.88, 0)
  })
  return <group ref={group}><primitive object={object} /></group>
}

/** A slowly turning 3D view of the chosen bike or rider. */
export function Preview({ kind, id }: { kind: 'bike' | 'rider'; id: string }) {
  const style = useSettings((s) => s.style)
  return (
    <div className="preview">
      <Canvas key={kind} shadows dpr={[1, 1.5]} camera={{ fov: 30, position: kind === 'bike' ? [0, 1.35, 4.4] : [0, 1.25, -4.4] }}>
        <Studio radius={kind === 'bike' ? 1.35 : 0.65} />
        <Turntable kind={kind} id={id} style={style} />
      </Canvas>
    </div>
  )
}

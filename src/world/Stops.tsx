import { useFrame } from '@react-three/fiber'
import { useRapier } from '@react-three/rapier'
import { useEffect, useRef } from 'react'
import { Group, Quaternion, Vector3 } from 'three'
import { CHARACTERS } from '../config/characters'
import { buildRider, walkingPose } from '../game/rider'
import type { Stop } from '../shared/region'
import { focus } from '../state/live'
import { MAP } from './map'
import { buildStop, SOLIDS } from './structures'

const UP = new Vector3(0, 1, 0)

/** A point in a stop's local space, in world coordinates. */
export function stopPoint(stop: Stop, local: [number, number, number], out = new Vector3()) {
  return out.set(...local).applyAxisAngle(UP, -stop.facing).add(new Vector3(stop.x, stop.y, stop.z))
}

/** Restaurants, stalls, pumps and houses beside the road, with keepers behind the counters. */
export function Stops() {
  const root = useRef<Group>(null)
  const { world, rapier } = useRapier()
  const timer = useRef(1)

  useEffect(() => {
    const holder = root.current!
    const colliders: ReturnType<typeof world.createCollider>[] = []
    const houses = new Map<number, Group>()
    MAP.stops.forEach((stop, n) => {
      let model: Group
      if (stop.kind === 'house') {
        if (!houses.has(stop.variant)) houses.set(stop.variant, buildStop(stop))
        model = houses.get(stop.variant)!.clone()
      } else model = buildStop(stop)
      model.position.set(stop.x, stop.y, stop.z)
      model.rotation.y = -stop.facing
      if (stop.kind === 'restaurant' || stop.kind === 'stall') {
        const c = CHARACTERS[(n + 3) % CHARACTERS.length]
        const keeper = buildRider({ ...c, id: ['suman', 'tenzing', 'bikash', 'dawa'][n % 4], outfit: 'real', backpack: false, gloves: c.skin, boots: '#3a2b20', jacket: ['#7a3b69', '#2f6b5a', '#8c5a2b'][n % 3], helmet: 'open' })
        keeper.setHelmet(false)
        keeper.pose(walkingPose(0, 0))
        keeper.group.position.set(0.6, 0, stop.kind === 'stall' ? 1.45 : 1)
        model.add(keeper.group)
      }
      holder.add(model)
      const turn = new Quaternion().setFromAxisAngle(UP, -stop.facing)
      for (const [centre, half] of SOLIDS[stop.kind]) {
        const p = stopPoint(stop, centre)
        colliders.push(world.createCollider(rapier.ColliderDesc.cuboid(...half).setTranslation(p.x, p.y, p.z).setRotation(turn)))
      }
      if (stop.kind !== 'house') {
        // The forecourt: level ground from the road edge to the building.
        const p = stopPoint(stop, [0, -0.52, -0.6])
        colliders.push(world.createCollider(rapier.ColliderDesc.cuboid(stop.kind === 'stall' ? 2.5 : 6, 0.5, stop.kind === 'stall' ? 3 : 4.8).setTranslation(p.x, p.y, p.z).setRotation(turn)))
      }
    })
    return () => {
      colliders.forEach((c) => world.removeCollider(c, false))
      holder.clear()
    }
  }, [world])

  useFrame((_, dt) => {
    if ((timer.current += dt) < 0.4) return
    timer.current = 0
    for (const model of root.current!.children) model.visible = Math.hypot(model.position.x - focus.x, model.position.z - focus.z) < 420
  })

  return <group ref={root} />
}

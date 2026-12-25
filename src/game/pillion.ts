// Sitting behind the rider: on the rear seat, hands at their waist.
import { Vector3 } from 'three'
import type { BikeModel } from './bikeMesh'
import type { Pose } from './rider'

export function pillionPose(model: BikeModel): Pose {
  const hip = model.hip.clone().add(new Vector3(0, 0.07, 0.3))
  const chest = new Vector3(0, hip.y + 0.49, hip.z - 0.12)
  return {
    hip,
    chest,
    head: new Vector3(0, chest.y + 0.21, chest.z - 0.04),
    hands: [new Vector3(-0.17, hip.y + 0.2, hip.z - 0.27), new Vector3(0.17, hip.y + 0.2, hip.z - 0.27)],
    feet: [new Vector3(-0.23, 0.45, 0.42), new Vector3(0.23, 0.45, 0.42)],
    elbows: new Vector3(0.8, -0.5, 0.3),
    knees: new Vector3(0.45, 0.3, -1),
  }
}

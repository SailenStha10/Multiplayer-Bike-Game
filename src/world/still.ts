// Keeping still and unseen things out of the work done every frame: working out where every object
// stands is wasted on a house that never moves, or on the bones of somebody nobody can see.
import type { Object3D } from 'three'

/** Works out where everything in here stands, once. For things that never move again. */
export function still<T extends Object3D>(o: T): T {
  o.updateWorldMatrix(true, false)
  o.updateMatrixWorld(true)
  o.traverse((c) => { c.matrixAutoUpdate = false })
  o.updateMatrixWorld = () => {}
  return o
}

/** Works out where everything in here stands only while it is shown. */
export function whileShown<T extends Object3D>(o: T): T {
  const update = o.updateMatrixWorld
  o.updateMatrixWorld = function (force?: boolean) { if (this.visible) update.call(this, force) }
  return o
}

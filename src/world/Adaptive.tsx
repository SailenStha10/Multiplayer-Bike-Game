// On Low and Medium, lowers the resolution a little while the device cannot keep up, and raises it
// again when there is room to spare. High is left exactly as chosen. The HUD is always sharp.
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { QUALITY } from '../config/quality'
import { usePerf } from '../state/perf'
import { useSettings, useUi } from '../state/store'

/** Drawing sizes to choose from, as a share of the chosen resolution */
const SCALES = [1, 0.88, 0.78, 0.68]
/** Draw smaller when slower than this, frames a second, and larger again when at least this fast */
const TOO_SLOW = 45
const ROOM_TO_SPARE = 57

export function Adaptive() {
  const quality = useSettings((s) => s.quality)
  const pace = useRef({ step: 0, time: 0, frames: 0, settle: 8, good: 0, patience: 5 })
  // A newly chosen setting starts at full resolution.
  useEffect(() => {
    Object.assign(pace.current, { step: 0, time: 0, frames: 0, settle: 3, good: 0, patience: 5 })
    usePerf.setState({ scale: 1 })
  }, [quality])
  useFrame((_, dt) => {
    const p = pace.current, ui = useUi.getState()
    // Loading, menus and hidden tabs say nothing about how the ride runs.
    if (!QUALITY[quality].adaptive || ui.screen !== 'ride' || !ui.worldReady || ui.menu || dt > 0.25 || document.hidden) return
    if ((p.settle -= dt) > 0) return
    p.time += dt
    p.frames++
    if (p.time < 1.5) return
    const fps = p.frames / p.time
    p.time = p.frames = 0
    let next = p.step
    if (fps < TOO_SLOW) {
      // Went back up too soon: wait longer before trying again, so it never flips to and fro.
      if (p.good < 0) p.patience = Math.min(60, p.patience * 3)
      p.good = 0
      next = Math.min(SCALES.length - 1, p.step + 1)
    } else if (fps >= ROOM_TO_SPARE && p.step > 0 && ++p.good >= p.patience) {
      p.good = -5
      next = p.step - 1
    }
    if (next === p.step) return
    p.step = next
    p.settle = 1
    usePerf.setState({ scale: SCALES[next] })
  })
  return null
}

// On Low and Medium, lowers the resolution a little if the device cannot keep up. High is left
// exactly as chosen.
import { useFrame } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import { usePerf } from '../state/perf'
import { useSettings, useUi } from '../state/store'

export function Adaptive() {
  const quality = useSettings((s) => s.quality)
  const seen = useRef({ time: 0, frames: 0, settle: 8 })
  // A newly chosen setting starts at full resolution.
  useEffect(() => { usePerf.setState({ scale: 1 }) }, [quality])
  useFrame((_, dt) => {
    const s = seen.current, ui = useUi.getState()
    // Loading, menus and hidden tabs say nothing about how the ride runs.
    if (ui.screen !== 'ride' || !ui.worldReady || ui.menu || dt > 0.25 || document.hidden) return
    if ((s.settle -= dt) > 0) return
    s.time += dt
    s.frames++
    if (s.time < 3) return
    const fps = s.frames / s.time
    s.time = s.frames = 0
    const { scale } = usePerf.getState()
    if (fps < 42 && scale > 0.8) usePerf.setState({ scale: scale * 0.88 })
    s.settle = 3
  })
  return null
}

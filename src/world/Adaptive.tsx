// Watches the frame rate and lowers the resolution, then drops shadows and glow, on slow devices.
// It never turns things back up during a ride, so the picture does not flicker between the two.
import { useFrame } from '@react-three/fiber'
import { useRef } from 'react'
import { usePerf } from '../state/perf'
import { useUi } from '../state/store'

export function Adaptive() {
  const seen = useRef({ time: 0, frames: 0, settle: 8 })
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
    if (fps >= 48) return
    const { scale, lite } = usePerf.getState()
    if (scale > 0.65) usePerf.setState({ scale: scale * 0.82 })
    else if (!lite) usePerf.setState({ lite: true })
    s.settle = 3
  })
  return null
}

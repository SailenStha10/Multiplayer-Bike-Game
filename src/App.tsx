import { Canvas, useFrame } from '@react-three/fiber'
import { Physics } from '@react-three/rapier'
import { Suspense, useEffect, useState, useMemo } from 'react'
import { QUALITY } from './config/quality'
import { Bike } from './game/Bike'
import { loadPeople } from './game/people'
import { Remotes } from './game/Remotes'
import { focus } from './state/live'
import { usePerf } from './state/perf'
import { Adaptive } from './world/Adaptive'
import { useSettings, useUi } from './state/store'
import { Hud } from './ui/Hud'
import { Home, Setup } from './ui/Screens'
import { Crowd } from './world/Crowd'
import { loadImported } from './world/imported'
import { Traffic } from './world/Traffic'
import { DaySky } from './world/DaySky'
import { Effects } from './world/Effects'
import { OpenWorld } from './world/OpenWorld'
import { activateRegion, loadData, nearestRoad, placeById, regionKey } from './world/map'
import { Stops } from './world/Stops'
import { KagbeniWorld } from './world/World'

/** A slow drift over the chosen start while the menus are open. */
function Flyover() {
  useFrame(({ camera, clock }) => {
    const start = placeById(useSettings.getState().from)
    const t = clock.elapsedTime * 0.04
    const { y } = nearestRoad(start.x, start.z)
    focus.set(start.x, y, start.z)
    camera.position.set(start.x + Math.cos(t) * 90, y + 48, start.z + Math.sin(t) * 90)
    camera.up.set(0, 1, 0)
    camera.lookAt(start.x, y, start.z)
  })
  return null
}

export function App() {
  const [loaded, setLoaded] = useState(false)
  const screen = useUi((s) => s.screen)
  const solo = useUi((s) => s.solo)
  const menu = useUi((s) => s.menu)
  const ready = useUi((s) => s.worldReady)
  const panel = useUi((s) => s.panel)
  const chosen = QUALITY[useSettings((s) => s.quality)]
  const { scale, lite } = usePerf()
  const quality = useMemo(() => (lite ? { ...chosen, shadow: 0, effects: false } : chosen), [chosen, lite])

  const from = useSettings((s) => s.from)

  useEffect(() => { Promise.all([loadData(), loadPeople(), loadImported()]).then(() => setLoaded(true)) }, [])
  if (!loaded) return <div className="banner">Loading the map of Nepal…</div>
  const region = activateRegion(from)
  const key = regionKey(from)
  const riding = screen === 'ride'

  return (
    <>
      {/* The menus cover the valley; drawing it slower there keeps the previews smooth. */}
      <Canvas shadows dpr={Math.min(window.devicePixelRatio, quality.dpr) * scale} camera={{ fov: 62, near: 0.4, far: 40000 }} gl={{ powerPreference: 'high-performance' }}>
        <Suspense fallback={null}>
          <DaySky quality={quality} />
          <Adaptive />
          {/* Solo rides pause with the menu; a group ride never does. */}
          <Physics timeStep={1 / 60} paused={riding && (!ready || (solo && (menu || !!panel)))}>
            {region.kind === 'open' ? <><OpenWorld key={key} /><Crowd key={`crowd-${key}`} /><Traffic key={`traffic-${key}`} /></> : (
              <>
                <KagbeniWorld key={key} />
                <Stops />
              </>
            )}
            {riding && <Bike key={`bike-${key}`} />}
          </Physics>
          {riding ? <Remotes /> : <Flyover />}
          {riding && quality.effects && <Effects />}
        </Suspense>
      </Canvas>
      {screen === 'home' && <Home />}
      {screen === 'setup' && <Setup />}
      
      {riding && <Hud />}
    </>
  )
}

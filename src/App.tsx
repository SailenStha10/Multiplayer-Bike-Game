import { Splash } from './world/Splash'
import { TyreSmoke } from './world/TyreSmoke'
import { Retire } from './world/retire'
import { Marks } from './game/Marks'
import { Snowfall } from './world/Snowfall'
import { Showroom } from './world/Showroom'
import { Canvas, useFrame } from '@react-three/fiber'
import { PCFShadowMap } from 'three'
import { Physics } from '@react-three/rapier'
import { Suspense, useEffect, useState } from 'react'
import { QUALITY } from './config/quality'
import { Bike } from './game/Bike'
import { loadPeople } from './game/people'
import { Remotes } from './game/Remotes'
import { focus } from './state/live'
import { usePerf } from './state/perf'
import { Adaptive } from './world/Adaptive'
import { useSettings, useUi } from './state/store'
import { Hud } from './ui/Hud'
import { Home } from './ui/Home'
import { Setup } from './ui/Screens'
import { Title } from './ui/Title'
import { Crowd } from './world/Crowd'
import { loadImported } from './world/imported'
import { Street } from './world/Street'
import { Traffic } from './world/Traffic'
import { DaySky } from './world/DaySky'
import { Effects } from './world/Effects'
import { OpenWorld } from './world/OpenWorld'
import { wakeServer } from './net/client'
import { activateRegion, loadData, nearestRoad, placeById, regionKey } from './world/map'
import { Stops } from './world/Stops'
import { KagbeniWorld } from './world/World'
import { Ponds } from './world/Ponds'
import { ValleyWorld } from './world/valley/Valley'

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
  const scale = usePerf((s) => s.scale)
  const quality = chosen

  const from = useSettings((s) => s.from)

  const title = useUi((s) => s.title)
  const [parts, setParts] = useState(0)

  useEffect(wakeServer, [])
  useEffect(() => {
    const part = () => setParts((n) => n + 1)
    Promise.all([loadData().then(part), loadPeople().then(part), loadImported().then(part)]).then(() => setLoaded(true))
  }, [])
  // Three downloads, then the streets round the first view.
  const opening = title && <Title key="title" done={loaded && ready ? 1 : parts * 0.25} />
  if (!loaded) return opening || <div className="banner">Loading the map of Nepal…</div>
  const region = activateRegion(from)
  const key = regionKey(from)
  const riding = screen === 'ride'

  return (
    <>
      {/* With effects on, edges are smoothed in the effects pass, so the canvas need not do it again. */}
      {/* The menus cover the valley; drawing it slower there keeps the previews smooth. */}
      <Canvas shadows={{ type: PCFShadowMap }} dpr={Math.max(quality.sharp, Math.min(window.devicePixelRatio, quality.dpr)) * (quality.adaptive ? scale : 1)} camera={{ fov: 62, near: 0.4, far: 40000 }} gl={{ powerPreference: 'high-performance', antialias: !quality.effects }}
        // Checking each new shader for mistakes stops the ride while the graphics card finishes it.
        onCreated={({ gl }) => { gl.debug.checkShaderErrors = false }}>
        <Suspense fallback={null}>
          <DaySky quality={quality} />
          <Adaptive />
          {/* Solo rides pause with the menu; a group ride never does. */}
          <Physics timeStep={1 / 60} paused={riding && (!ready || (solo && (menu || !!panel)))}>
            {region.kind === 'open' ? <><OpenWorld key={key} /><Crowd key={`crowd-${key}`} /><Traffic key={`traffic-${key}`} /><Street key={`street-${key}`} /><ValleyWorld key={`valley-${key}`} /><Ponds key={`ponds-${key}`} /><Snowfall flakes={quality.occlusion ? 4000 : quality.effects ? 2200 : 900} /></> : (
              <>
                <KagbeniWorld key={key} />
                <Stops />
              </>
            )}
            {riding && <Bike key={`bike-${key}`} />}
            {riding && region.kind === 'open' && <Marks />}
            {riding && <Splash />}
            {riding && <TyreSmoke />}
            {screen === 'home' && <Showroom key={`home-${key}`} />}
            <Retire />
          </Physics>
          {riding ? <Remotes /> : screen !== 'home' && <Flyover />}
          {(riding || screen === 'home') && quality.effects && <Effects quality={quality} />}
        </Suspense>
      </Canvas>
      {screen === 'home' && !title && <Home />}
      {opening}
      {screen === 'setup' && <Setup />}
      
      {riding && <Hud />}
    </>
  )
}

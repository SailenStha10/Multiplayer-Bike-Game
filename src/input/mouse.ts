// The mouse held by the game: a click on the ride locks it, and moving it then turns the view in
// every camera. Esc lets it go. Anything with buttons on the screen frees it, and closing that takes it back.
import { look, orbit } from '../state/live'
import { useSettings, useUi } from '../state/store'

const scene = (e: EventTarget | null): e is HTMLCanvasElement => e instanceof HTMLCanvasElement && e.hasAttribute('data-engine')
/** Nothing is open that needs the pointer. */
const free = (ui = useUi.getState()) => ui.screen === 'ride' && !ui.menu && !ui.bigMap && !ui.panel && !ui.chatting
export const locked = () => !!document.pointerLockElement

let canvas: HTMLCanvasElement | null = null
/** Let go for a menu, to be taken back when it closes */
let lent = false
let freedAt = -Infinity

function lock() {
  if (!canvas?.isConnected || locked() || !free()) return
  // A browser may refuse, for instance right after Esc; the next click asks again.
  try { void Promise.resolve(canvas.requestPointerLock()).catch(() => {}) } catch { /* the pointer stays free */ }
}

/** Esc has only just freed the mouse, or is doing so now: that press is not also for the menu. */
export function escapeFrees(): boolean {
  if (!locked()) return performance.now() - freedAt < 250
  document.exitPointerLock()
  return true
}

/** One movement of the mouse, in pixels, turned into a turn of the view. */
export function turnView(dx: number, dy: number) {
  const { camera, mouse } = useSettings.getState(), k = 0.0024 * mouse
  // Browsers now and then report one wild jump.
  const x = Math.max(-250, Math.min(250, dx)) * k, y = Math.max(-250, Math.min(250, dy)) * k
  if (camera === 'orbit') {
    orbit.yaw += x
    orbit.pitch = Math.max(-0.05, Math.min(1.3, orbit.pitch + y))
    return
  }
  look.yaw = Math.atan2(Math.sin(look.yaw + x), Math.cos(look.yaw + x))
  look.pitch = Math.max(-0.7, Math.min(0.9, look.pitch + y))
  look.at = performance.now()
}

/** Seconds the view stays where the mouse left it before it swings back behind a moving bike */
const REST = 1.6
/** Called once a frame. */
export function settleView(speed: number, dt: number) {
  if (Math.abs(speed) < 1.5 || performance.now() - look.at < REST * 1000) return
  const k = Math.exp(-2.2 * dt)
  look.yaw *= k
  look.pitch *= k
}

window.addEventListener('pointerdown', (e) => {
  if (e.pointerType !== 'mouse' || !scene(e.target)) return
  canvas = e.target
  lock()
})
window.addEventListener('mousemove', (e) => { if (locked()) turnView(e.movementX, e.movementY) })
document.addEventListener('pointerlockchange', () => {
  if (!locked()) freedAt = lent ? -Infinity : performance.now()
  useUi.setState({ mouseLocked: locked() })
  // A menu may have opened while the browser was still answering.
  if (locked() && !free()) { lent = true; document.exitPointerLock() }
})
useUi.subscribe((ui, before) => {
  if (free(ui) === free(before)) return
  if (!free(ui)) {
    if (ui.screen !== 'ride') lent = false
    if (locked()) { lent = ui.screen === 'ride'; document.exitPointerLock() }
  } else if (lent) { lent = false; lock() }
})

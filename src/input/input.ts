import type { RideInput } from '../physics/bikeSim'
import { look, orbit } from '../state/live'
import { escapeFrees, locked } from './mouse'
import { cycleLamp, gesture, indicate, toggleEngine } from '../state/controls'
import { CAMERAS, cycleCamera, useSettings, useUi } from '../state/store'

const held = new Set<string>()
const requests = { reset: false, horn: false, dismount: false, use: false, jump: false, up: false, down: false, seat: false }
let padButtons: boolean[] = []

function act(code: string) {
  const ui = useUi.getState()
  if (ui.screen !== 'ride' || ui.panel === 'asleep' || ui.panel === 'dawn') return
  if (code === 'Escape') useUi.setState(ui.panel ? { panel: null } : ui.bigMap ? { bigMap: false } : { menu: !ui.menu })
  if (ui.menu) return
  if (code === 'KeyF') requests.dismount = true
  if (code === 'KeyE') requests.use = true
  if (code === 'Space') requests.jump = true
  if (code === 'KeyR') requests.reset = true
  if (code === 'KeyH') requests.horn = true
  if (code === 'KeyC') cycleCamera()
  if (code === 'KeyM') useUi.setState({ bigMap: !ui.bigMap })
  if (code === 'KeyI') toggleEngine()
  if (code === 'KeyL') cycleLamp()
  if (code === 'Comma') indicate(-1)
  if (code === 'Period') indicate(1)
  if (code === 'KeyT') useSettings.setState((s) => ({ manual: !s.manual }))
  if (code === 'KeyQ') requests.up = true
  if (code === 'KeyZ') requests.down = true
  if (code === 'KeyG') requests.seat = true
  if (code === 'KeyO' && !ui.solo) useUi.setState({ panel: ui.panel === 'riders' ? null : 'riders' })
  if (code === 'KeyJ') useUi.setState({ panel: ui.panel === 'jobs' ? null : 'jobs' })
  if (/^Digit[5-8]$/.test(code)) gesture(Number(code.slice(5)) - 4)
  if (code === 'KeyP') useUi.setState({ panel: ui.panel === 'phone' ? null : 'phone' })
  if (code === 'Enter' && !ui.solo) useUi.setState({ chatting: true })
  const n = /^Digit([1-4])$/.exec(code)
  if (n) useSettings.setState({ camera: CAMERAS[Number(n[1]) - 1].id })
}

/** An on-screen button standing in for a key. */
export function press(code: string, down: boolean) {
  if (!down) return void held.delete(code)
  held.add(code)
  act(code)
}

const typing = (e: Event) => e.target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)

window.addEventListener('keydown', (e) => {
  if (typing(e)) return
  // The arrival card is worked with buttons, so leave it the keys that press them.
  if (useUi.getState().panel === 'arrived' && (e.code === 'Space' || e.code === 'Enter')) return
  if (useUi.getState().screen === 'ride' && (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Enter')) e.preventDefault()
  if (e.code === 'Escape' && escapeFrees()) return
  held.add(e.code)
  if (!e.repeat) act(e.code)
})
window.addEventListener('keyup', (e) => held.delete(e.code))
window.addEventListener('blur', () => held.clear())

// Drag to look around in the 360° camera; scroll to zoom.
let dragging = false
window.addEventListener('pointerdown', (e) => (dragging = e.target instanceof HTMLCanvasElement))
window.addEventListener('pointerup', () => (dragging = false))
window.addEventListener('pointermove', (e) => {
  if (!dragging || locked()) return
  orbit.yaw -= e.movementX * 0.006
  orbit.pitch = Math.max(-0.05, Math.min(1.3, orbit.pitch + e.movementY * 0.004))
})
window.addEventListener('wheel', (e) => (orbit.distance = Math.max(3, Math.min(25, orbit.distance + e.deltaY * 0.01))), { passive: true })

const key = (...codes: string[]) => (codes.some((c) => held.has(c)) ? 1 : 0)
const deadzone = (v: number) => (Math.abs(v) < 0.12 ? 0 : (v - Math.sign(v) * 0.12) / 0.88)
const gamepad = () => navigator.getGamepads?.().find((p) => p)

/** Call once per frame: gamepad button presses and right-stick look (standard mapping). */
export function pollGamepad(dt: number) {
  const pad = gamepad()
  const now = pad ? pad.buttons.map((b) => b.pressed) : []
  const pressed = (i: number) => now[i] && !padButtons[i]
  if (pressed(0)) act('Space') // A: jump, on foot
  if (pressed(3)) act('KeyR') // Y
  if (pressed(2)) act('KeyC') // X
  if (pressed(9)) act('Escape') // Start
  if (pressed(8)) act('KeyM') // Back
  if (pressed(13)) act('KeyP') // D-pad down: group chat
  if (pressed(10)) act('KeyH') // left stick click
  if (pressed(14)) act('Comma') // D-pad left and right: indicators
  if (pressed(15)) act('Period')
  if (pressed(11)) act('KeyL') // right stick click: headlight
  if (pressed(5)) act('KeyF') // RB: get off or on
  if (pressed(12)) act('KeyE') // D-pad up: order or refuel
  padButtons = now
  if (pad) {
    const x = deadzone(pad.axes[2] ?? 0), y = deadzone(pad.axes[3] ?? 0)
    if ((x || y) && useSettings.getState().camera !== 'orbit') {
      look.yaw = Math.atan2(Math.sin(look.yaw + x * 2.5 * dt), Math.cos(look.yaw + x * 2.5 * dt))
      look.pitch = Math.max(-0.7, Math.min(0.9, look.pitch + y * 1.5 * dt))
      look.at = performance.now()
    }
    orbit.yaw -= x * 2.5 * dt
    orbit.pitch = Math.max(-0.05, Math.min(1.3, orbit.pitch + y * 1.5 * dt))
  }
}

export function readRideInput(): RideInput {
  const ui = useUi.getState()
  if (ui.screen !== 'ride' || ui.menu || ui.chatting || ui.panel) return { throttle: 0, brake: 0, steer: 0, rearBrake: false }
  const pad = gamepad()
  const stick = pad ? deadzone(pad.axes[0] ?? 0) : 0
  return {
    throttle: Math.max(key('KeyW', 'ArrowUp'), pad?.buttons[7]?.value ?? 0),
    brake: Math.max(key('KeyS', 'ArrowDown'), pad?.buttons[6]?.value ?? 0),
    // Curved stick response gives finer control near the centre.
    steer: stick ? stick * Math.abs(stick) : key('KeyD', 'ArrowRight') - key('KeyA', 'ArrowLeft'),
    stop: held.has('Space') || (pad?.buttons[0]?.pressed ?? false),
    boost: held.has('ShiftLeft') || held.has('ShiftRight') || (pad?.buttons[1]?.pressed ?? false),
    rearBrake: held.has('KeyX') || (pad?.buttons[4]?.pressed ?? false),
    wheelie: held.has('KeyB'),
    stoppie: held.has('KeyV'),
    elephant: held.has('KeyK'),
    burnout: held.has('KeyU'),
    hop: held.has('KeyN'),
  }
}

export function take(what: keyof typeof requests): boolean {
  const r = requests[what]
  requests[what] = false
  return r
}

// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from 'vitest'

// The browser parts the module listens to, by hand
const on: Record<string, (e: unknown) => void> = {}
class Canvas { isConnected = true; hasAttribute = () => true; requestPointerLock = () => { doc.pointerLockElement = this; on.pointerlockchange({}) } }
const doc = { pointerLockElement: null as unknown, addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f }, exitPointerLock: () => { doc.pointerLockElement = null; on.pointerlockchange({}) } }
vi.stubGlobal('HTMLCanvasElement', Canvas)
vi.stubGlobal('document', doc)
vi.stubGlobal('window', { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} }, addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f } })
const { escapeFrees, locked, settleView, turnView } = await import('../src/input/mouse')
const { look, orbit } = await import('../src/state/live')
const { useSettings, useUi } = await import('../src/state/store')
const click = () => on.pointerdown({ pointerType: 'mouse', target: new Canvas() })

beforeEach(() => { useUi.setState({ screen: 'ride', menu: false, panel: null }); if (locked()) doc.exitPointerLock(); Object.assign(look, { yaw: 0, pitch: 0 }); useSettings.setState({ camera: 'classic', mouse: 1 }) })

describe('mouse lock', () => {
  it('locks on a click, only during a ride', () => {
    useUi.setState({ screen: 'home' }); click(); expect(locked()).toBe(false)
    useUi.setState({ screen: 'ride' }); click(); expect(locked()).toBe(true)
    expect(useUi.getState().mouseLocked).toBe(true)
  })
  it('Esc frees it without opening the menu; a later Esc is the menu’s', () => {
    click()
    expect(escapeFrees()).toBe(true)
    expect(locked()).toBe(false)
    const now = vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 1000)
    expect(escapeFrees()).toBe(false)
    now.mockRestore()
  })
  it('gives the pointer to a menu and takes it back after, but not once Esc has freed it', () => {
    click(); useUi.setState({ panel: 'food' }); expect(locked()).toBe(false)
    useUi.setState({ panel: null }); expect(locked()).toBe(true)
    escapeFrees(); useUi.setState({ menu: true }); useUi.setState({ menu: false }); expect(locked()).toBe(false)
  })
  it('turns the view the way the mouse goes, and swings back behind a moving bike only', () => {
    click(); on.mousemove({ movementX: 100, movementY: 40 })
    expect(look.yaw).toBeGreaterThan(0.1); expect(look.pitch).toBeGreaterThan(0.05)
    const yaw = look.yaw; look.at = -Infinity
    settleView(0, 1); expect(look.yaw).toBe(yaw)
    settleView(10, 3); expect(Math.abs(look.yaw)).toBeLessThan(0.01)
    useSettings.setState({ camera: 'orbit' }); const from = orbit.yaw; turnView(100, 0); expect(orbit.yaw).toBeGreaterThan(from)
  })
})

import { newJourney } from '../shared/journey'
import { notify, setJourney, useJourney } from '../state/journey'
import { Client, type Room } from '@colyseus/sdk'
import { create } from 'zustand'
import { appearanceKey } from '../config/characters'
import { setClock } from '../state/clock'
import { ROOM, SERVER_PORT, type Lobby, type MissionState, type Pose } from '../shared/protocol'
import { remotePoses } from '../state/live'
import { startRiding, useMission, useSettings, useUi } from '../state/store'
import { horn } from '../audio/sound'
import { rideFrom } from '../state/live'
import { signal, stopVoice } from './voice'
import { wake } from '../state/night'

export const useNet = create(() => ({
  lobby: null as Lobby | null,
  myId: '',
  busy: false,
  /** Joining is taking a while: the ride server is probably starting up */
  waking: false,
  error: '',
  online: true,
  chat: [] as { name: string; text: string; at: number }[],
  boards: {} as Record<string, { name: string; value: number }[]>,
  invite: null as { from: string; name: string } | null,
  /** Riders whose chat and voice you have switched off */
  muted: [] as string[],
}))

const TOKEN = 'chunari-rejoin', OPEN = 'chunari-rejoin-open', TAB = 'chunari-tab'
/** A free host puts the server to sleep when nobody rides, and takes about a minute to wake it. */
const WAKE_LIMIT = 110_000, TRY_LIMIT = 75_000, SLOW = 4000
let room: Room | null = null
// The dev and preview servers only serve pages; the ride server is beside them. Otherwise the
// ride server is what served this page.
const serverHost = () => (import.meta.env.DEV || location.port === '4173' ? `${location.hostname}:${SERVER_PORT}` : location.host)
// A static host such as Vercel cannot run rooms, so point the build at the ride server with
// VITE_SERVER_URL, for example wss://my-ride-server.onrender.com
const serverUrl = () => import.meta.env.VITE_SERVER_URL || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${serverHost()}`
const client = () => new Client(serverUrl())
/** Called as the game loads, so a sleeping server is up by the time someone joins. */
export const wakeServer = () => { if (import.meta.env.VITE_SERVER_URL) fetch(serverUrl().replace(/^ws/, 'http'), { mode: 'no-cors' }).catch(() => {}) }
export const canRejoin = () => !!sessionStorage.getItem(TOKEN)

function attach(r: Room) {
  room = r
  const saveToken = () => sessionStorage.setItem(TOKEN, r.reconnectionToken)
  saveToken()
  useNet.setState({ myId: r.sessionId, busy: false, waking: false, error: '', online: true, chat: [], invite: null, muted: [] })
  useUi.setState({ solo: false, screen: 'setup', menu: false })

  r.onMessage('lobby', (lobby: Lobby) => {
    useNet.setState({ lobby })
    sessionStorage.setItem(OPEN, lobby.open ? '1' : '')
    useSettings.setState({ from: lobby.from, to: lobby.to, mission: lobby.mission })
    setClock(lobby.clock)
    if (lobby.journey && useUi.getState().screen === 'ride') setJourney(lobby.journey)
    for (const id of remotePoses.keys()) {
      if (!lobby.players.some((p) => p.id === id && p.connected)) remotePoses.delete(id)
    }
  })
  r.onMessage('poses', (list: [string, Pose][]) => {
    const at = performance.now()
    for (const [id, pose] of list) if (id !== r.sessionId) remotePoses.set(id, { pose, at })
  })
  r.onMessage('mission', (m: MissionState) => useMission.setState(m))
  r.onMessage('chat', (c: { name: string; text: string }) => useNet.setState((s) => {
    const sender = s.lobby?.players.find((p) => p.name === c.name)
    return sender && s.muted.includes(sender.id) ? {} : { chat: [...s.chat.slice(-5), { ...c, at: Date.now() }] }
  }))
  r.onMessage('invited', (invite: { from: string; name: string }) => useNet.setState({ invite }))
  // Handed the handlebar: carry on from where the bike is.
  r.onMessage('drive', (at: { x: number; y: number; z: number; heading: number }) => (rideFrom.at = { ...at, y: at.y + 0.9 }))
  r.onMessage('rtc', (m: { from: string; data: unknown }) => signal(m.from, m.data))
  r.onMessage('start', () => {
    const lobby = useNet.getState().lobby
    useJourney.setState(lobby?.journey ?? { ...newJourney(), stage: lobby?.open ? 'free' : 'plan' }, true)
    startRiding()
    if (useNet.getState().lobby?.journey?.stage === 'plan') notify('Where shall we ride? Open the group chat to set the plan.')
  })
  r.onMessage('morning', () => wake())
  r.onMessage('boards', (boards: Record<string, { name: string; value: number }[]>) => useNet.setState({ boards }))
  r.onMessage('horn', () => horn('bike', 0.6))
  r.onMessage('kicked', () => end('The host removed you from the ride.'))
  r.onDrop(() => useNet.setState({ online: false }))
  r.onReconnect(() => { saveToken(); useNet.setState({ online: true }) })
  r.onLeave(() => room === r && end('Disconnected from the ride.'))
}

function end(error = '') {
  room = null
  stopVoice()
  sessionStorage.removeItem(TOKEN)
  remotePoses.clear()
  useNet.setState({ lobby: null, myId: '', busy: false, error, online: true })
  useUi.setState({ screen: 'home', solo: true, menu: false, bigMap: false, chatting: false, panel: null })
}

let attempt = 0
/** Give up waiting. A room that answers after all is left again. */
export function cancelJoin() {
  attempt++
  useNet.setState({ busy: false, waking: false })
}

/** One try. The library waits for ever if the server never answers, so this does not. */
function limited(join: () => Promise<Room>, ms: number, mine: number): Promise<Room> {
  return new Promise((resolve, reject) => {
    let over = false
    const timer = setTimeout(() => { over = true; reject(new Error('timeout')) }, ms)
    join().then((r) => {
      clearTimeout(timer)
      if (over || mine !== attempt) { r.leave(); reject(new Error('cancelled')) } else resolve(r)
    }, (e) => { clearTimeout(timer); reject(e) })
  })
}

async function connect(join: () => Promise<Room>) {
  const mine = ++attempt, until = Date.now() + WAKE_LIMIT
  useNet.setState({ busy: true, waking: false, error: '' })
  const slow = setTimeout(() => mine === attempt && useNet.setState({ waking: true }), SLOW)
  try {
    for (;;) {
      try {
        const r = await limited(join, Math.min(TRY_LIMIT, until - Date.now()), mine)
        return attach(r)
      } catch (e) {
        if (mine !== attempt) return
        const message = e instanceof Error ? e.message : ''
        const answer = /full/i.test(message) ? 'Room is full' : /expired|disposed/i.test(message) ? 'That ride is over.' : /not found|invalid|locked/i.test(message) ? 'Invalid code' : ''
        // A server that is starting up refuses at first; a local one is simply not running.
        if (!answer && import.meta.env.VITE_SERVER_URL && Date.now() + 5000 < until) {
          await new Promise((done) => setTimeout(done, 3000))
          if (mine !== attempt) return
          continue
        }
        return useNet.setState({ busy: false, waking: false, error: answer || `Could not reach the ride server at ${serverUrl()}. It may be restarting: wait a minute and try again.` })
      }
    }
  } finally {
    clearTimeout(slow)
  }
}

/** Marks this browser tab, so refreshing the page does not leave a second rider behind. */
function tab() {
  let id = sessionStorage.getItem(TAB)
  if (!id) sessionStorage.setItem(TAB, (id = Math.random().toString(36).slice(2) + Date.now().toString(36)))
  return id
}
const profile = () => ({ name: useSettings.getState().name, bike: useSettings.getState().bikeId, character: appearanceKey(useSettings.getState()), home: useSettings.getState().home, style: useSettings.getState().style })
export const createRoom = (limit: number) => connect(async () => {
  const r = await client().create(ROOM, { ...profile(), limit })
  const { from, to, mission } = useSettings.getState()
  r.send('route', { from, to })
  r.send('clock', { minutes: useSettings.getState().startTime })
  r.send('mission', { id: mission })
  return r
})
async function enterPublic() {
  const r = await client().joinOrCreate(ROOM, { ...profile(), open: true, tab: tab() })
  useSettings.setState({ from: useSettings.getState().home, to: 'd:kaski', mission: 'none' })
  hello(r)
  return r
}
/** Asks for the latest news of the room; the public world answers by starting the ride. */
const hello = (r: Room) => setTimeout(() => r.send('hello'), 300)
export const joinPublic = () => connect(enterPublic)
export const joinRoom = (code: string) => connect(() => client().joinById(code.trim().toUpperCase(), profile()))
export const rejoin = () => connect(async () => {
  const open = !!sessionStorage.getItem(OPEN), token = sessionStorage.getItem(TOKEN)
  try {
    if (!token) throw new Error('expired')
    const r = await client().reconnect(token)
    if (open) hello(r)
    return r
  } catch (e) {
    // Only a server that answered can say the seat is gone.
    if (!/expired|disposed|invalid|not found/i.test(e instanceof Error ? e.message : '')) throw e
    sessionStorage.removeItem(TOKEN)
    if (open) return enterPublic()
    throw new Error('expired')
  }
})

export function leaveRoom() {
  const r = room
  end()
  r?.leave()
}

export const send = (type: string, payload?: unknown) => room?.send(type, payload)
export const connected = () => !!room

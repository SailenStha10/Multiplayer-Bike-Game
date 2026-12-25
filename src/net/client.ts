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
  error: '',
  online: true,
  chat: [] as { name: string; text: string; at: number }[],
  boards: {} as Record<string, { name: string; value: number }[]>,
  invite: null as { from: string; name: string } | null,
  /** Riders whose chat and voice you have switched off */
  muted: [] as string[],
}))

const TOKEN = 'chunari-rejoin'
let room: Room | null = null
// The dev and preview servers only serve pages; the ride server is beside them. Otherwise the
// ride server is what served this page.
const serverHost = () => (import.meta.env.DEV || location.port === '4173' ? `${location.hostname}:${SERVER_PORT}` : location.host)
// A static host such as Vercel cannot run rooms, so point the build at the ride server with
// VITE_SERVER_URL, for example wss://my-ride-server.onrender.com
const serverUrl = () => import.meta.env.VITE_SERVER_URL || `${location.protocol === 'https:' ? 'wss' : 'ws'}://${serverHost()}`
const client = () => new Client(serverUrl())
export const canRejoin = () => !!sessionStorage.getItem(TOKEN)

function attach(r: Room) {
  room = r
  const saveToken = () => sessionStorage.setItem(TOKEN, r.reconnectionToken)
  saveToken()
  useNet.setState({ myId: r.sessionId, busy: false, error: '', online: true, chat: [], invite: null, muted: [] })
  useUi.setState({ solo: false, screen: 'setup', menu: false })

  r.onMessage('lobby', (lobby: Lobby) => {
    useNet.setState({ lobby })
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

async function connect(join: () => Promise<Room>) {
  useNet.setState({ busy: true, error: '' })
  try {
    attach(await join())
  } catch (e) {
    const message = e instanceof Error ? e.message : ''
    const error = /full/i.test(message) ? 'Room is full' : /not found|invalid|locked/i.test(message) ? 'Invalid code' : `Could not reach the ride server at ${serverUrl()}. Check that it is still running, then reload the page.`
    useNet.setState({ busy: false, error })
  }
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
export const joinPublic = () => connect(async () => {
  const r = await client().joinOrCreate(ROOM, { ...profile(), open: true })
  useSettings.setState({ from: useSettings.getState().home, to: 'd:kaski', mission: 'none' })
  setTimeout(() => r.send('hello'), 300)
  return r
})
export const joinRoom = (code: string) => connect(() => client().joinById(code.trim().toUpperCase(), profile()))
export const rejoin = () => connect(async () => {
  try {
    return await client().reconnect(sessionStorage.getItem(TOKEN)!)
  } catch (e) {
    sessionStorage.removeItem(TOKEN)
    throw e
  }
})

export function leaveRoom() {
  const r = room
  end()
  r?.leave()
}

export const send = (type: string, payload?: unknown) => room?.send(type, payload)
export const connected = () => !!room

import { Client, type Room } from '@colyseus/sdk'
import { create } from 'zustand'
import { appearanceKey } from '../config/characters'
import { setClock } from '../state/clock'
import { ROOM, SERVER_PORT, type Lobby, type MissionState, type Pose } from '../shared/protocol'
import { remotePoses } from '../state/live'
import { startRiding, useMission, useSettings, useUi } from '../state/store'
import { horn } from '../ui/sound'

export const useNet = create(() => ({
  lobby: null as Lobby | null,
  myId: '',
  busy: false,
  error: '',
  online: true,
  /** When this rider last woke in the hotel (performance.now) */
  wokeAt: 0,
  chat: [] as { name: string; text: string; at: number }[],
}))

const TOKEN = 'chunari-rejoin'
let room: Room | null = null
const client = () => new Client(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.hostname}:${SERVER_PORT}`)
export const canRejoin = () => !!sessionStorage.getItem(TOKEN)

function attach(r: Room) {
  room = r
  const saveToken = () => sessionStorage.setItem(TOKEN, r.reconnectionToken)
  saveToken()
  useNet.setState({ myId: r.sessionId, busy: false, error: '', online: true, chat: [] })
  useUi.setState({ solo: false, screen: 'setup', menu: false })

  r.onMessage('lobby', (lobby: Lobby) => {
    useNet.setState({ lobby })
    useSettings.setState({ from: lobby.from, to: lobby.to, mission: lobby.mission })
    setClock(lobby.clock)
    for (const id of remotePoses.keys()) {
      if (!lobby.players.some((p) => p.id === id && p.connected)) remotePoses.delete(id)
    }
  })
  r.onMessage('poses', (list: [string, Pose][]) => {
    const at = performance.now()
    for (const [id, pose] of list) if (id !== r.sessionId) remotePoses.set(id, { pose, at })
  })
  r.onMessage('mission', (m: MissionState) => useMission.setState(m))
  r.onMessage('chat', (c: { name: string; text: string }) => useNet.setState((s) => ({ chat: [...s.chat.slice(-5), { ...c, at: Date.now() }] })))
  r.onMessage('morning', (ids: string[]) => ids.includes(r.sessionId) && useNet.setState({ wokeAt: performance.now() }))
  r.onMessage('start', () => startRiding())
  r.onMessage('horn', () => horn())
  r.onMessage('kicked', () => end('The host removed you from the ride.'))
  r.onDrop(() => useNet.setState({ online: false }))
  r.onReconnect(() => { saveToken(); useNet.setState({ online: true }) })
  r.onLeave(() => room === r && end('Disconnected from the ride.'))
}

function end(error = '') {
  room = null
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
    const error = /full/i.test(message) ? 'Room is full' : /not found|invalid|locked/i.test(message) ? 'Invalid code' : 'Could not reach the ride server.'
    useNet.setState({ busy: false, error })
  }
}

const profile = () => ({ name: useSettings.getState().name, bike: useSettings.getState().bikeId, character: appearanceKey(useSettings.getState()) })
export const createRoom = (limit: number) => connect(async () => {
  const r = await client().create(ROOM, { ...profile(), limit })
  const { from, to, mission } = useSettings.getState()
  r.send('route', { from, to })
  r.send('clock', { minutes: useSettings.getState().startTime })
  r.send('mission', { id: mission })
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
/** In a group ride, at the place everyone is heading for. */
export const hasArrived = () => { const { lobby, myId } = useNet.getState(); return !!lobby?.started && lobby.arrived.includes(myId) }

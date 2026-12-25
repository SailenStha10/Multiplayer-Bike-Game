// Voice chat. Audio goes straight from browser to browser (WebRTC); the ride server only passes
// the introductions. A public STUN server is asked for each browser's outside address.
import { create } from 'zustand'
import { remotePoses, myPose } from '../state/live'
import { send, useNet } from './client'

export const useVoice = create(() => ({ on: false, mode: 'nearby' as 'nearby' | 'group', error: '', talking: 0 }))
const NEAR = 50
let mic: MediaStream | null = null
let timer: ReturnType<typeof setInterval> | null = null
const peers = new Map<string, { pc: RTCPeerConnection; audio: HTMLAudioElement; waiting: RTCIceCandidateInit[] }>()

const distance = (id: string) => {
  const r = remotePoses.get(id)
  if (!r) return Infinity
  const at = r.pose[8] ? [r.pose[9], r.pose[11]] : [r.pose[0], r.pose[2]]
  return Math.hypot(at[0] - myPose[myPose[8] ? 9 : 0], at[1] - myPose[myPose[8] ? 11 : 2])
}
/** A private room is one group; in the public world it is the riders you have teamed up with. */
const teamed = (id: string) => {
  const { lobby, myId } = useNet.getState()
  const me = lobby?.players.find((p) => p.id === myId), them = lobby?.players.find((p) => p.id === id)
  return !!lobby && (!lobby.open || (!!me?.group && me.group === them?.group))
}
/** How loud a rider should be, 0..1. */
function volume(id: string) {
  if (useNet.getState().muted.includes(id)) return 0
  if (useVoice.getState().mode === 'group') return teamed(id) ? 1 : 0
  return Math.max(0, 1 - distance(id) / NEAR)
}

function drop(id: string) {
  const p = peers.get(id)
  if (!p) return
  p.pc.close()
  p.audio.srcObject = null
  peers.delete(id)
}

function peer(id: string) {
  let p = peers.get(id)
  if (p) return p
  const pc = new RTCPeerConnection({ iceServers: [{ urls: 'stun:stun.l.google.com:19302' }] })
  const audio = new Audio()
  audio.autoplay = true
  audio.volume = 0
  mic?.getTracks().forEach((t) => pc.addTrack(t, mic!))
  pc.onicecandidate = (e) => e.candidate && send('rtc', { to: id, data: { candidate: e.candidate.toJSON() } })
  pc.ontrack = (e) => { audio.srcObject = e.streams[0]; audio.play().catch(() => {}) }
  pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') drop(id) }
  peers.set(id, (p = { pc, audio, waiting: [] }))
  return p
}

export async function signal(from: string, data: unknown) {
  if (!useVoice.getState().on) return
  const m = data as { description?: RTCSessionDescriptionInit; candidate?: RTCIceCandidateInit }
  try {
    if (m.description?.type === 'offer') {
      drop(from)
      const p = peer(from)
      await p.pc.setRemoteDescription(m.description)
      await p.pc.setLocalDescription(await p.pc.createAnswer())
      send('rtc', { to: from, data: { description: p.pc.localDescription } })
      for (const c of p.waiting.splice(0)) await p.pc.addIceCandidate(c)
    } else if (m.description) {
      const p = peers.get(from)
      if (!p) return
      await p.pc.setRemoteDescription(m.description)
      for (const c of p.waiting.splice(0)) await p.pc.addIceCandidate(c)
    } else if (m.candidate) {
      const p = peer(from)
      if (p.pc.remoteDescription) await p.pc.addIceCandidate(m.candidate)
      else p.waiting.push(m.candidate)
    }
  } catch {
    drop(from)
  }
}

/** Connect to whoever should be heard, hang up on the rest, and set how loud each one is. */
function tick() {
  const { lobby, myId } = useNet.getState()
  const wanted = new Set((lobby?.players ?? []).filter((p) => p.id !== myId && p.connected && p.voice && (teamed(p.id) || distance(p.id) < NEAR * 1.3)).map((p) => p.id))
  for (const id of peers.keys()) if (!wanted.has(id)) drop(id)
  for (const id of wanted) {
    // One side of each pair does the calling, so they never both dial at once.
    if (!peers.has(id) && myId < id) {
      const p = peer(id)
      p.pc.createOffer().then(async (offer) => { await p.pc.setLocalDescription(offer); send('rtc', { to: id, data: { description: p.pc.localDescription } }) }).catch(() => drop(id))
    }
    const p = peers.get(id)
    if (p) p.audio.volume = volume(id)
  }
  useVoice.setState({ talking: [...peers.values()].filter((p) => p.pc.connectionState === 'connected').length })
}

export async function startVoice() {
  try {
    mic = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
  } catch {
    useVoice.setState({ error: 'The microphone is not available. Allow it in the browser, and use https or localhost.' })
    return
  }
  useVoice.setState({ on: true, error: '' })
  send('voice', true)
  timer = setInterval(tick, 700)
}

export function stopVoice() {
  if (timer) clearInterval(timer)
  timer = null
  for (const id of [...peers.keys()]) drop(id)
  mic?.getTracks().forEach((t) => t.stop())
  mic = null
  useVoice.setState({ on: false, talking: 0 })
  send('voice', false)
}

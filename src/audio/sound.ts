// All game sound, synthesised in the browser: engines, footsteps, horns and the world around.
// No audio files, so there is nothing to download or license.
import { useSettings } from '../state/store'

/** How one bike's engine is built. Angles are where each cylinder fires in the 720° cycle. */
interface EngineVoice {
  fires: number[]
  /** Pitch of each exhaust pulse, Hz at 3000 rpm, and how fast it dies away */
  tone: number
  decay: number
  /** Mechanical rasp mixed in, 0..1 */
  rasp: number
  /** Exhaust brightness, Hz */
  bright: number
  level: number
}
const thumper = (tone: number, bright: number, rasp = 0.12): EngineVoice => ({ fires: [0], tone, decay: 95, rasp, bright, level: 1 })
const single = (tone: number, bright: number, rasp = 0.3): EngineVoice => ({ fires: [0], tone, decay: 180, rasp, bright, level: 0.8 })
const ENGINES: Record<string, EngineVoice> = {
  classic350: thumper(92, 900), meteor350: thumper(110, 800, 0.08), hunter350: thumper(128, 1200), baap150: single(175, 1300, 0.16),
  himalayan450: single(150, 1500, 0.22), speed400: single(170, 1900, 0.2), dominar400: single(160, 1600, 0.26),
  duke390: single(215, 3200, 0.42), adv390: single(190, 2600, 0.36), g310gs: single(230, 2100, 0.2),
  pulsar220f: single(200, 1700, 0.3), ns200: single(245, 2700, 0.38), apache200: single(260, 2900, 0.34),
  r15: single(300, 3600, 0.3), xpulse200: single(180, 1800, 0.5), crf300: single(205, 2400, 0.55),
  gt650: { fires: [0, 270], tone: 135, decay: 120, rasp: 0.18, bright: 1900, level: 0.95 },
  ninja400: { fires: [0, 180], tone: 270, decay: 230, rasp: 0.2, bright: 4200, level: 0.75 },
  hayabusa: { fires: [0, 180, 360, 540], tone: 310, decay: 260, rasp: 0.16, bright: 5200, level: 0.75 },
}

let context: AudioContext | null = null
let master: GainNode
/** Separate volume controls for the player: engines, the world around, and people talking. */
let buses: Record<'bike' | 'world' | 'voice', GainNode>
let noise: AudioBuffer

function audio(): AudioContext {
  if (context) return context
  context = new AudioContext()
  master = context.createGain()
  const squash = context.createDynamicsCompressor()
  master.connect(squash).connect(context.destination)
  master.gain.value = useSettings.getState().sound ? 1 : 0
  const bus = () => { const g = context!.createGain(); g.connect(master); return g }
  buses = { bike: bus(), world: bus(), voice: bus() }
  const levels = () => {
    const s = useSettings.getState(), t = context!.currentTime
    master.gain.setTargetAtTime(s.sound ? 1 : 0, t, 0.05)
    buses.bike.gain.setTargetAtTime(s.bikeVolume, t, 0.05)
    buses.world.gain.setTargetAtTime(s.worldVolume, t, 0.05)
    buses.voice.gain.setTargetAtTime(s.voiceVolume, t, 0.05)
  }
  levels()
  useSettings.subscribe(levels)
  noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  return context
}
// Browsers only allow sound after the player has done something.
for (const event of ['pointerdown', 'keydown']) window.addEventListener(event, () => void audio().resume())

const beats = new Map<string, AudioBuffer>()
/** Each engine's beat is made once and shared by every vehicle that has it. */
function beatOf(ctx: AudioContext, voice: EngineVoice) {
  const key = JSON.stringify(voice)
  return beats.get(key) ?? beats.set(key, beat(ctx, voice)).get(key)!
}
/** A looping stretch of one engine's exhaust beat, recorded at 3000 rpm. */
function beat(ctx: AudioContext, voice: EngineVoice): AudioBuffer {
  const cycle = 0.04, cycles = 12
  const buffer = ctx.createBuffer(1, Math.round(ctx.sampleRate * cycle * cycles), ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let k = 0; k < cycles; k++) for (const angle of voice.fires) {
    const start = Math.round((k + angle / 720) * cycle * ctx.sampleRate)
    const strength = 0.8 + Math.random() * 0.3, pitch = voice.tone * (0.97 + Math.random() * 0.06)
    for (let i = 0; i < ctx.sampleRate * 0.05; i++) {
      const t = i / ctx.sampleRate
      const body = Math.sin(2 * Math.PI * pitch * t) + 0.5 * Math.sin(2 * Math.PI * pitch * 2.02 * t)
      data[(start + i) % data.length] += strength * Math.exp(-t * voice.decay) * (body * (1 - voice.rasp) + (Math.random() * 2 - 1) * voice.rasp * 1.6)
    }
  }
  let peak = 0
  for (const v of data) peak = Math.max(peak, Math.abs(v))
  for (let i = 0; i < data.length; i++) data[i] /= peak
  return buffer
}

function loop(buffer: AudioBuffer, filter: BiquadFilterType, frequency: number, bus: 'bike' | 'world' = 'world') {
  const ctx = audio()
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = true
  const tone = ctx.createBiquadFilter()
  tone.type = filter
  tone.frequency.value = frequency
  const gain = ctx.createGain()
  gain.gain.value = 0
  source.connect(tone).connect(gain).connect(buses[bus])
  source.start(0, Math.random() * buffer.duration)
  const set = (volume: number, hz?: number, rate?: number) => {
    const t = ctx.currentTime
    gain.gain.setTargetAtTime(volume, t, 0.06)
    if (hz) tone.frequency.setTargetAtTime(hz, t, 0.08)
    if (rate) source.playbackRate.setTargetAtTime(rate, t, 0.05)
  }
  return { set, stop: () => { source.stop(); gain.disconnect() } }
}

/** A running engine: one per rider or vehicle that can be heard. */
/** What each exhaust does to the note: brightness, rasp and loudness. */
const PIPES: Record<string, [number, number, number]> = { sport: [1.5, 0.14, 1.3], twin: [0.85, 0.04, 1.15], short: [1.25, 0.22, 1.25] }

export function engine(bikeId: string, bus: 'bike' | 'world' = 'bike', exhaust = 'stock') {
  const base = ENGINES[bikeId] ?? ENGINES.himalayan450
  const [bright, rasp, level] = PIPES[exhaust] ?? [1, 0, 1]
  const voice = { ...base, bright: base.bright * bright, rasp: base.rasp + rasp, level: base.level * level }
  const sound = loop(beatOf(audio(), voice), 'lowpass', voice.bright, bus)
  return {
    /** `volume` 0..1 covers distance; load 0..1 is how hard it is working. */
    set(rpm: number, load: number, volume: number) {
      sound.set(volume * voice.level * (0.14 + load * 0.2), voice.bright * (0.45 + load * 0.75), Math.max(0.3, rpm / 3000))
    },
    stop: sound.stop,
  }
}
export type Engine = ReturnType<typeof engine>

/** A short burst of filtered noise: footsteps, gear clunks, splashes. */
function knock(frequency: number, length: number, volume: number, type: BiquadFilterType = 'bandpass', delay = 0) {
  const ctx = audio(), t = ctx.currentTime + delay
  const source = ctx.createBufferSource()
  source.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = type
  filter.frequency.value = frequency
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(volume, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + length)
  source.connect(filter).connect(gain).connect(buses.world)
  source.start(t, Math.random())
  source.stop(t + length)
}
function note(frequencies: number[], length: number, volume: number, bus: 'bike' | 'world') {
  const ctx = audio(), t = ctx.currentTime
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(volume, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + length)
  gain.connect(buses[bus])
  for (const f of frequencies) {
    const o = ctx.createOscillator()
    o.type = 'triangle'
    o.frequency.value = f
    o.connect(gain)
    o.start(t)
    o.stop(t + length)
  }
}

/** One step: the heel landing, then the sole rolling onto whatever is underfoot. */
export function footstep(ground: 'paved' | 'dirt' | 'snow' | 'wood', running = false) {
  const vary = () => 0.8 + Math.random() * 0.4
  const push = running ? 1.5 : 1
  // The body's weight: a short low thud
  knock((ground === 'wood' ? 210 : ground === 'snow' ? 90 : 130) * vary(), running ? 0.11 : 0.09, 0.32 * push * vary(), 'lowpass')
  const roll = running ? 0.025 : 0.06
  if (ground === 'paved') {
    knock(1700 * vary(), 0.035, 0.07 * push, 'bandpass')
    knock(3200 * vary(), 0.05, 0.035 * push, 'highpass', roll)
  } else if (ground === 'wood') {
    knock(520 * vary(), 0.07, 0.14 * push, 'bandpass')
    knock(900 * vary(), 0.04, 0.05, 'bandpass', roll)
  } else if (ground === 'snow') {
    for (let i = 0; i < 6; i++) knock(1300 * vary(), 0.05, 0.05 * push * vary(), 'bandpass', i * 0.018)
  } else {
    // Grit: a scatter of tiny stones
    for (let i = 0; i < 5; i++) knock(2400 * vary(), 0.018, 0.06 * push * vary(), 'highpass', Math.random() * (roll + 0.05))
    knock(650 * vary(), 0.08, 0.07 * push, 'bandpass', roll / 2)
  }
}
export function shift() {
  knock(1600, 0.05, 0.18)
}
/** A bike going down: a heavy thud, the scrape of metal and a second bump. */
export const crashSound = () => { knock(160, 0.35, 0.9, 'lowpass'); knock(2200, 0.6, 0.2, 'bandpass', 0.08); knock(120, 0.25, 0.5, 'lowpass', 0.55) }

export function horn(kind: 'bike' | 'car' | 'bus' | 'truck' = 'bike', volume = 1) {
  const notes = { bike: [420, 525], car: [330, 415], bus: [220, 277], truck: [175, 220] }[kind]
  note(notes, kind === 'bike' ? 0.35 : 0.5, (kind === 'bike' ? 0.07 : 0.035) * volume, kind === 'bike' ? 'bike' : 'world')
}
export const sip = () => knock(700, 0.25, 0.12)
export const munch = () => { knock(1100, 0.08, 0.12); knock(800, 0.08, 0.1, 'bandpass', 0.16) }

/** Something heavy meeting water. `k` 0..1 is how hard. */
export const splash = (k: number) => {
  knock(420, 0.35 + k * 0.4, 0.12 + k * 0.4, 'lowpass')
  for (let i = 0; i < 4; i++) knock(900 + Math.random() * 1500, 0.12 + Math.random() * 0.2, (0.04 + k * 0.1) * Math.random(), 'bandpass', Math.random() * 0.3)
}

const clips = new Map<string, Promise<AudioBuffer>>()
/** Play a recorded clip; resolves when it ends. */
export async function playClip(url: string, volume: number): Promise<void> {
  const ctx = audio()
  if (ctx.state !== 'running') return
  let clip = clips.get(url)
  if (!clip) clips.set(url, (clip = fetch(url).then((r) => r.arrayBuffer()).then((data) => ctx.decodeAudioData(data))))
  try {
    const source = ctx.createBufferSource()
    source.buffer = await clip
    const gain = ctx.createGain()
    gain.gain.value = volume
    source.connect(gain).connect(buses.voice)
    await new Promise<void>((done) => { source.onended = () => done(); source.start() })
  } catch (error) {
    console.warn(`Could not play ${url}`, error)
  }
}

interface Loops { road: ReturnType<typeof loop>; skid: ReturnType<typeof loop>; water: ReturnType<typeof loop>; town: ReturnType<typeof loop> }
let loops: Loops | null = null

/** The rider's own ride and surroundings, all kept quiet. Call every frame. */
export function ambience(a: { speed: number; surface: string; braking: boolean; spin: number; town: boolean; water: number; quiet: boolean }) {
  if (!context || context.state !== 'running') return
  loops ??= { road: loop(noise, 'bandpass', 900), skid: loop(noise, 'bandpass', 2400), water: loop(noise, 'bandpass', 620), town: loop(noise, 'lowpass', 260) }
  const k = a.quiet ? 0 : 1
  const rough = a.surface !== 'asphalt'
  loops.road.set(k * Math.min(rough ? 0.06 : 0.015, a.speed * (rough ? 0.004 : 0.0007)), rough ? 420 : 1100)
  loops.skid.set(k * (a.spin > 1 && a.surface === 'asphalt' ? 0.045 : a.braking && a.speed > 8 ? 0.035 : 0))
  loops.water.set(k * a.water * 0.025)
  loops.town.set(k * (a.town ? 0.015 : 0))
}

/** What of an aircraft can be heard: `power` and `spin` 0..1, `away` and `high` in metres */
export interface Flying { key: string; kind: 'atr' | 'twin' | 'narrow' | 'wide' | 'heli'; away: number; power: number; spin: number; high: number }
/** Aircraft near by or passing over, the nearest three, kept quiet: a rush of air and a whine for jets, a hum for propellers, a beat for a helicopter. */
export function aircraftSound() {
  type Voice = { key: string; rush: ReturnType<typeof loop>; tone: OscillatorNode; second: OscillatorNode; level: GainNode; chop: OscillatorNode; depth: GainNode; was: number; at: number }
  const voices: (Voice | null)[] = [null, null, null]
  const make = (): Voice => {
    const ctx = audio(), level = ctx.createGain(), tone = ctx.createOscillator(), second = ctx.createOscillator(), chop = ctx.createOscillator(), depth = ctx.createGain(), beat = ctx.createGain()
    level.gain.value = 0; depth.gain.value = 0; beat.gain.value = 1; tone.type = 'triangle'; second.type = 'sine'
    tone.connect(level); second.connect(level); chop.connect(depth).connect(beat.gain); level.connect(beat).connect(buses.world)
    for (const o of [tone, second, chop]) o.start()
    return { key: '', rush: loop(noise, 'lowpass', 500), tone, second, level, chop, depth, was: 0, at: 0 }
  }
  return {
    set(list: Flying[]) {
      if (!context || context.state !== 'running') return
      const t = context.currentTime
      voices.forEach((v, i) => {
        const a = list[i]
        // Heard out to about a kilometre and a half, further with the engines at full power.
        const far = a ? (300 + 1500 * a.power) * (a.kind === 'twin' || a.kind === 'heli' ? 0.7 : 1) : 1, k = a ? Math.max(0, 1 - a.away / far) ** 2 * Math.max(0.15, a.spin) : 0
        if (!v) { if (!k) return; v = voices[i] = make() }
        if (!a || !k) { v.rush.set(0); v.level.gain.setTargetAtTime(0, t, 0.4); return }
        // Higher as it comes, lower as it goes.
        const same = v.key === a.key && t - v.at < 1, speed = same && t > v.at ? (v.was - a.away) / (t - v.at) : 0, shift = 1 + Math.max(-0.22, Math.min(0.22, speed / 340))
        v.key = a.key; v.was = a.away; v.at = t
        const jet = a.kind === 'narrow' || a.kind === 'wide', base = { atr: 100, twin: 88, narrow: 1450, wide: 980, heli: 62 }[a.kind]
        v.rush.set(k * (jet ? 0.05 + a.power * 0.11 : 0.02 + a.power * 0.035), (jet ? 380 + a.power * 900 : 420 + a.power * 300) * (0.4 + 0.6 * Math.min(1, k * 4)))
        v.tone.frequency.setTargetAtTime(base * (jet ? 0.55 + a.power * 0.6 : 0.8 + a.power * 0.25) * a.spin ** 0.5 * shift, t, 0.15)
        v.second.frequency.setTargetAtTime(base * (jet ? 1.1 + a.power : 2.02) * shift, t, 0.15)
        v.level.gain.setTargetAtTime(k * (jet ? 0.0035 * (1 - a.power * 0.6) : 0.028), t, 0.2)
        v.chop.frequency.setTargetAtTime(a.kind === 'heli' ? 19 : a.kind === 'wide' ? 0.7 : 7, t, 0.2)
        v.depth.gain.setTargetAtTime(a.kind === 'heli' ? 0.7 : jet ? 0 : 0.25, t, 0.2)
      })
    },
    stop() { for (const v of voices) if (v) { v.rush.stop(); v.tone.stop(); v.second.stop(); v.chop.stop(); v.level.disconnect() } voices.fill(null) },
  }
}

let context: AudioContext | null = null

/** A short two-tone motorcycle horn. */
export function horn() {
  context ??= new AudioContext()
  const t = context.currentTime
  const gain = context.createGain()
  gain.gain.setValueAtTime(0.08, t)
  gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35)
  gain.connect(context.destination)
  for (const f of [420, 525]) {
    const o = context.createOscillator()
    o.type = 'square'
    o.frequency.value = f
    o.connect(gain)
    o.start(t)
    o.stop(t + 0.35)
  }
}

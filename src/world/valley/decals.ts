// Marks that age and use leave on walls and roads, painted by the game on one sheet: rain runs, damp,
// moss, cracks, fallen plaster, posters, mended tarmac, oil, manholes, dead leaves and petals.
import { CanvasTexture, SRGBColorSpace } from 'three'
import type { Pen, V, Wall } from './pen'

/** In the order they are painted, four to a row. */
export const DECALS = ['runs', 'damp', 'moss', 'crack', 'peel', 'posters', 'notice', 'soot', 'patch', 'cracks', 'oil', 'manhole', 'leaves', 'petals', 'violet', 'tyres'] as const
export type Decal = typeof DECALS[number]
const COLS = 4, S = 256

const rand = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }

export function decalSheet() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = S * COLS
  const g = canvas.getContext('2d')!
  const blot = (x: number, y: number, r: number, rgb: string, a: number, flat = 1) => {
    g.save(); g.translate(x, y); g.scale(1, flat)
    const f = g.createRadialGradient(0, 0, 0, 0, 0, r)
    f.addColorStop(0, `rgba(${rgb},${a})`); f.addColorStop(0.55, `rgba(${rgb},${a * 0.6})`); f.addColorStop(1, `rgba(${rgb},0)`)
    g.fillStyle = f; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.restore()
  }
  /** A crack that wanders and splits. */
  const crack = (x: number, y: number, way: number, long: number, wide: number, seed: number, rgb: string, a: number) => {
    for (let i = 0; i < long; i++) {
      const u = x + Math.cos(way) * 5, v = y + Math.sin(way) * 5
      if (u < 12 || v < 12 || u > S - 12 || v > S - 12) return
      g.strokeStyle = `rgba(${rgb},${a})`; g.lineWidth = wide * (1 - (i / long) * 0.7); g.beginPath(); g.moveTo(x, y); g.lineTo(u, v); g.stroke()
      x = u; y = v; way += (rand(i, seed) - 0.5) * 1.1
      if (wide > 1.2 && rand(seed, i + 9) < 0.13) crack(x, y, way + (rand(i, seed + 3) < 0.5 ? 1 : -1), long * 0.45, wide * 0.6, seed + i + 1, rgb, a)
    }
  }
  const scatter = (n: number, tones: string[], size: number, thin: number, seed: number) => {
    for (let i = 0; i < n; i++) {
      // Thick in the middle, a few blown to the edge.
      const a = rand(i, seed) * 6.283, d = Math.pow(rand(i, seed + 1), 0.7) * (S / 2 - 10), x = S / 2 + Math.cos(a) * d, y = S / 2 + Math.sin(a) * d
      g.save(); g.translate(x, y); g.rotate(rand(i, seed + 2) * 6.3)
      g.fillStyle = 'rgba(20,14,8,0.28)'; g.beginPath(); g.ellipse(1, 1.4, size, size * thin, 0, 0, 7); g.fill()
      g.fillStyle = tones[Math.floor(rand(i, seed + 3) * tones.length)]; g.beginPath(); g.ellipse(0, 0, size * (0.7 + rand(i, seed + 4) * 0.5), size * thin, 0, 0, 7); g.fill(); g.restore()
    }
  }
  const paint: Record<Decal, () => void> = {
    runs() { for (let i = 0; i < 46; i++) { const x = 8 + rand(i, 1) * (S - 16), w = 1.5 + rand(i, 2) * 9, l = 60 + rand(i, 3) * 190, f = g.createLinearGradient(0, 0, 0, l); f.addColorStop(0, `rgba(30,25,18,${0.12 + rand(i, 4) * 0.3})`); f.addColorStop(1, 'rgba(30,25,18,0)'); g.fillStyle = f; g.fillRect(x, 0, w, l) } },
    damp() { for (let i = 0; i < 60; i++) { const y = S - Math.pow(rand(i, 5), 2) * 170; blot(rand(i, 6) * S, y, 18 + rand(i, 7) * 34, i % 3 ? '52,44,32' : '58,62,36', 0.2) } },
    moss() { for (let i = 0; i < 150; i++) { const y = S - Math.pow(rand(i, 8), 2.4) * 200; blot(rand(i, 9) * S, y, 4 + rand(i, 10) * 15, ['62,84,34', '84,102,44', '44,60,28'][i % 3], 0.42) } },
    crack() { crack(40, 16, 1.2, 70, 3, 3, '26,21,17', 0.75); crack(180, 20, 1.8, 40, 2, 8, '26,21,17', 0.6) },
    peel() {
      // Plaster off the brick, with a lit lower lip.
      const edge = (r: number) => { g.beginPath(); for (let k = 0; k <= 26; k++) { const a = (k / 26) * 6.283, q = r * (0.72 + rand(k % 26, 11) * 0.4); g.lineTo(S / 2 + Math.cos(a) * q, S / 2 + Math.sin(a) * q * 0.8) } g.closePath() }
      edge(112); g.fillStyle = 'rgba(214,206,190,0.95)'; g.fill(); edge(103); g.save(); g.clip(); g.fillStyle = '#8f8678'; g.fillRect(0, 0, S, S)
      for (let y = 0; y < 17; y++) for (let x = -1; x < 7; x++) { const c = rand(x + 2, y); g.fillStyle = `rgb(${132 + c * 44},${70 + c * 26},${50 + c * 20})`; g.fillRect(x * 44 + (y % 2) * 22, y * 16, 41, 13) }
      g.strokeStyle = 'rgba(20,14,10,0.55)'; g.lineWidth = 9; edge(107); g.stroke(); g.restore()
    },
    posters() {
      const tones = ['#c8402f', '#2f6db0', '#e6b93a', '#efeade', '#2f8a5a', '#d8d2c2', '#7a3f8a']
      for (let i = 0; i < 9; i++) {
        const w = 62 + rand(i, 12) * 14, h = 84 + rand(i, 13) * 20, x = 12 + (i % 3) * 80 + rand(i, 14) * 8, y = 6 + Math.floor(i / 3) * 80 + rand(i, 15) * 8
        g.save(); g.translate(x + w / 2, y + h / 2); g.rotate((rand(i, 16) - 0.5) * 0.12); g.fillStyle = tones[(i * 3) % 7]; g.fillRect(-w / 2, -h / 2, w, h)
        g.fillStyle = tones[(i * 3 + 2) % 7]; g.fillRect(-w / 2 + 5, -h / 2 + 6, w - 10, 16); g.fillStyle = 'rgba(30,26,22,0.6)'; g.beginPath(); g.ellipse(0, 2, w * 0.24, h * 0.2, 0, 0, 7); g.fill()
        for (let k = 0; k < 4; k++) g.fillRect(-w / 2 + 8, h / 2 - 26 + k * 6, (w - 16) * (0.5 + rand(i, k) * 0.5), 2.5)
        // Torn corners and sun.
        g.fillStyle = 'rgba(235,225,205,0.25)'; g.fillRect(-w / 2, -h / 2, w, h); g.restore()
        if (rand(i, 17) < 0.5) { g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(x + w + 6, y - 4); g.lineTo(x + w - 26, y - 4); g.lineTo(x + w + 6, y + 34); g.fill(); g.globalCompositeOperation = 'source-over' }
      }
    },
    notice() {
      // The request every owner paints on a wall, and which nobody heeds.
      g.fillStyle = 'rgba(150,32,28,0.82)'; g.textAlign = 'center'; g.font = 'bold 44px "Kohinoor Devanagari", "Noto Sans Devanagari", system-ui'
      g.fillText('यहाँ पोष्टर', S / 2, 104, S - 24); g.fillText('नटाँस्नुहोला', S / 2, 160, S - 24)
      g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 90; i++) blot(rand(i, 18) * S, rand(i, 19) * S, 3 + rand(i, 20) * 9, '0,0,0', 0.5); g.globalCompositeOperation = 'source-over'
    },
    soot() { for (let i = 0; i < 40; i++) blot(S / 2 + (rand(i, 21) - 0.5) * 120, S - 30 - rand(i, 22) * 190, 18 + rand(i, 23) * 34, '22,20,18', 0.13) },
    patch() {
      g.fillStyle = 'rgba(38,38,40,0.8)'; g.beginPath(); for (let k = 0; k <= 20; k++) { const t = k / 5, side = Math.floor(t) % 4, f = t % 1, m = 22 + rand(k % 20, 24) * 9, q = S - m, a = m + f * (S - 2 * m); g.lineTo(...([[a, m], [q, a], [S - a, q], [m, S - a]][side] as [number, number])) } g.closePath(); g.fill()
      g.strokeStyle = 'rgba(12,12,13,0.75)'; g.lineWidth = 5; g.stroke()
      for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(${rand(i, 25) < 0.5 ? '90,90,92' : '16,16,18'},0.45)`; g.fillRect(30 + rand(i, 26) * 196, 30 + rand(i, 27) * 196, 2, 2) }
    },
    cracks() { for (let k = 0; k < 5; k++) crack(30 + k * 46, 128 + (rand(k, 28) - 0.5) * 120, rand(k, 29) * 6.3, 46, 2.4, k * 7 + 40, '18,18,19', 0.7) },
    oil() { for (let i = 0; i < 9; i++) blot(S / 2 + (rand(i, 30) - 0.5) * 110, S / 2 + (rand(i, 31) - 0.5) * 110, 16 + rand(i, 32) * 46, '10,10,14', 0.34) },
    manhole() {
      const c = S / 2; g.fillStyle = 'rgba(120,116,108,0.9)'; g.fillRect(28, 28, 200, 200); g.fillStyle = '#3c3e41'; g.beginPath(); g.arc(c, c, 86, 0, 7); g.fill()
      g.strokeStyle = '#17181a'; g.lineWidth = 6; g.stroke(); g.save(); g.clip(); g.fillStyle = '#5b5e62'; for (let y = 0; y < 13; y++) for (let x = 0; x < 13; x++) if ((x + y) % 2) g.fillRect(44 + x * 13, 44 + y * 13, 9, 9); g.restore()
    },
    leaves() { scatter(150, ['#9a7a34', '#7d5a26', '#b59238', '#6d7a34', '#8a4a24'], 4.4, 0.45, 50) },
    petals() { scatter(620, ['#f0bccd', '#f6d3df', '#e59db6', '#f8e4ea'], 2.6, 0.65, 60) },
    violet() { scatter(600, ['#9a8cc6', '#b7a9dc', '#8172b0', '#a698d0'], 2.8, 0.55, 70) },
    tyres() { for (const x of [74, 182]) { const f = g.createLinearGradient(0, 0, 0, S); f.addColorStop(0, 'rgba(14,14,15,0)'); f.addColorStop(0.35, 'rgba(14,14,15,0.5)'); f.addColorStop(1, 'rgba(14,14,15,0)'); g.fillStyle = f; for (let k = 0; k < 4; k++) g.fillRect(x - 13 + k * 7, 0, 4.5, S) } },
  }
  DECALS.forEach((name, i) => {
    g.save(); g.translate((i % COLS) * S, Math.floor(i / COLS) * S); g.beginPath(); g.rect(3, 3, S - 6, S - 6); g.clip(); paint[name](); g.restore()
  })
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

const uvOf = (what: Decal, flip: boolean): [number, number][] => {
  const i = DECALS.indexOf(what), u = (i % COLS) / COLS, v = 1 - (Math.floor(i / COLS) + 1) / COLS, w = 1 / COLS, [a, b] = flip ? [u + w, u] : [u, u + w]
  return [[a, v], [b, v], [b, v + w], [a, v + w]]
}

/** On a wall, from its left end and the floor. */
export function markWall(pen: Pen, w: Wall, what: Decal, u: number, y: number, wide: number, tall: number, strength = 1, out = 0.016) {
  pen.quad('decal', [w.at(u, y, out), w.at(u + wide, y, out), w.at(u + wide, y + tall, out), w.at(u, y + tall, out)], uvOf(what, (u * 7) % 2 > 1), Array(4).fill([1, 1, 1, strength]))
}

/** On the ground: `turn` as a heading, `y` over the street's level. Follows a slope corner by corner. */
export function markGround(pen: Pen, what: Decal, x: number, z: number, turn: number, wide: number, long: number, y: number, strength = 1) {
  const c = Math.cos(turn), s = Math.sin(turn), at = (u: number, v: number): V => [x + u * c + v * s, y, z - u * s + v * c]
  pen.quad('decal', [at(-wide / 2, long / 2), at(wide / 2, long / 2), at(wide / 2, -long / 2), at(-wide / 2, -long / 2)], uvOf(what, false), Array(4).fill([1, 1, 1, strength]))
}

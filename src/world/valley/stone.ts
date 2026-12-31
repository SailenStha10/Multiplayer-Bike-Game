// The grain of worn paving stone, painted by the game: speckle, blotches, stains and hairline cracks.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

export function flagstone(size = 512) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  const rand = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
  g.fillStyle = '#d6d2cc'
  g.fillRect(0, 0, size, size)
  // Each mark is drawn again across the edges, so that the picture joins up with itself.
  const wrapped = (x: number, y: number, draw: (x: number, y: number) => void) => {
    for (const dx of [-size, 0, size]) for (const dy of [-size, 0, size]) draw(x + dx, y + dy)
  }
  for (let i = 0; i < 260; i++) {
    const r = 10 + rand(i, 1) * 55, light = rand(i, 4) < 0.45
    wrapped(rand(i, 2) * size, rand(i, 3) * size, (x, y) => {
      const fade = g.createRadialGradient(x, y, 0, x, y, r)
      fade.addColorStop(0, light ? 'rgba(255,250,240,0.2)' : `rgba(${70 + rand(i, 5) * 40},66,58,0.17)`)
      fade.addColorStop(1, 'rgba(0,0,0,0)')
      g.fillStyle = fade
      g.fillRect(x - r, y - r, r * 2, r * 2)
    })
  }
  for (let i = 0; i < 9000; i++) {
    g.fillStyle = rand(i, 6) < 0.5 ? 'rgba(40,38,36,0.3)' : 'rgba(255,255,250,0.35)'
    g.fillRect(rand(i, 7) * size, rand(i, 8) * size, 1 + rand(i, 9) * 2, 1 + rand(i, 10) * 2)
  }
  g.strokeStyle = 'rgba(45,40,36,0.4)'
  g.lineWidth = 1
  for (let i = 0; i < 22; i++) {
    let x = rand(i, 11) * size, y = rand(i, 12) * size, way = rand(i, 13) * 6.283
    g.beginPath()
    g.moveTo(x, y)
    for (let k = 0; k < 7; k++) {
      way += rand(i, 14 + k) - 0.5
      g.lineTo((x += Math.cos(way) * 9), (y += Math.sin(way) * 9))
    }
    g.stroke()
  }
  const t = new CanvasTexture(canvas)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 16
  return t
}

/**
 * Brick paving laid in courses, each brick its own shade, worn and chipped, with sanded joints
 * between. Drawn here; the second picture leans the edges of each brick so that they catch light.
 */
export function courses(size = 1024) {
  const COLS = 8, ROWS = 16, w = size / COLS, h = size / ROWS
  // Wrapped, so that the brick running off one edge comes back on the other.
  return bricks(size, Array.from({ length: ROWS * (COLS + 1) }, (_, k) => {
    const row = Math.floor(k / (COLS + 1)), col = (k % (COLS + 1)) - 1
    return [row * 31 + ((col + COLS) % COLS), col * w + (row % 2) * (w / 2), row * h, w, h]
  }))
}

/** The same bricks laid in a herringbone, as the ground of Bhaktapur Durbar Square is. */
export function herringbone(size = 1024) {
  const N = 16, u = size / N, laid: [number, number, number, number, number][] = []
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const way = (i - j + N) % 4, id = j * 37 + i
    // One lying, one standing, each a step along from the pair in the row before.
    if (way === 0) for (const off of i === N - 1 ? [0, -size] : [0]) laid.push([id, i * u + off, j * u, u * 2, u])
    if (way === 3) for (const off of j === N - 1 ? [0, -size] : [0]) laid.push([id, i * u, j * u + off, u, u * 2])
  }
  return bricks(size, laid)
}

/** Paints bricks: which it is, where, and how wide and deep. */
function bricks(size: number, laid: [number, number, number, number, number][]) {
  const rand = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
  const canvas = () => { const c = document.createElement('canvas'); c.width = c.height = size; return [c, c.getContext('2d')!] as const }
  const [colour, g] = canvas(), [lean, n] = canvas()
  g.fillStyle = '#8d8176'
  g.fillRect(0, 0, size, size)
  n.fillStyle = '#8080ff'
  n.fillRect(0, 0, size, size)
  for (const [id, left, top, w, h] of laid) {
    const x = left + 3 + (rand(id, 1) - 0.5) * 3, y = top + 3 + (rand(id, 2) - 0.5) * 3
    const bw = w - 6, bh = h - 6
    const warm = rand(id, 3), light = 0.84 + rand(id, 4) * 0.28
    const base = warm < 0.2 ? [196, 186, 176] : warm < 0.75 ? [214, 190, 174] : [222, 178, 156]
    g.fillStyle = `rgb(${base.map((v) => Math.min(255, Math.round(v * light))).join(',')})`
    g.fillRect(x, y, bw, bh)
    // Grain, stains and a chipped corner or two.
    for (let i = 0; i < 70; i++) {
      g.fillStyle = rand(id, 10 + i) < 0.55 ? 'rgba(60,44,34,0.22)' : 'rgba(255,246,232,0.25)'
      g.fillRect(x + rand(id, 90 + i) * (bw - 3), y + rand(id, 170 + i) * (bh - 3), 1 + rand(id, i) * 3, 1 + rand(id, i + 40) * 3)
    }
    if (rand(id, 5) < 0.3) { g.fillStyle = 'rgba(70,56,46,0.2)'; g.fillRect(x, y, bw * (0.3 + rand(id, 6) * 0.7), bh) }
    if (rand(id, 7) < 0.35) {
      g.fillStyle = '#8d8176'
      g.beginPath()
      const cx = x + (rand(id, 8) < 0.5 ? 0 : bw), cy = y + (rand(id, 9) < 0.5 ? 0 : bh)
      g.arc(cx, cy, 4 + rand(id, 11) * 9, 0, Math.PI * 2)
      g.fill()
    }
    // The four bevels, as a normal map: red leans right and left, green up and down.
    for (const [ex, ey, ew, eh, tint] of [[x, y, 5, bh, '#5080f0'], [x + bw - 5, y, 5, bh, '#b080f0'], [x, y, bw, 5, '#80b0f0'], [x, y + bh - 5, bw, 5, '#8050f0']] as const) {
      n.fillStyle = tint
      n.fillRect(ex, ey, ew, eh)
    }
  }
  const make = (c: HTMLCanvasElement, srgb: boolean) => {
    const t = new CanvasTexture(c)
    t.wrapS = t.wrapT = RepeatWrapping
    if (srgb) t.colorSpace = SRGBColorSpace
    t.anisotropy = 16
    return t
  }
  return { map: make(colour, true), normalMap: make(lean, false) }
}

/** Pale pictures that the colour of each thing is laid over: woven cloth and grained wood. */
export function grain(kind: 'weave' | 'wood', size = 256) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const g = canvas.getContext('2d')!
  const rand = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
  g.fillStyle = '#e4e0da'
  g.fillRect(0, 0, size, size)
  if (kind === 'weave') {
    for (let i = 0; i < size; i += 4) {
      g.fillStyle = `rgba(60,50,40,${0.1 + rand(i, 1) * 0.16})`
      g.fillRect(i, 0, 2, size)
      g.fillStyle = `rgba(255,252,244,${0.1 + rand(i, 2) * 0.2})`
      g.fillRect(0, i, size, 2)
    }
  } else {
    for (let i = 0; i < 190; i++) {
      g.fillStyle = rand(i, 3) < 0.65 ? `rgba(70,45,28,${0.12 + rand(i, 4) * 0.3})` : 'rgba(255,244,225,0.3)'
      g.fillRect(rand(i, 5) * size - 60, rand(i, 6) * size, 60 + rand(i, 7) * size, 1 + rand(i, 8) * 3)
    }
  }
  // Fading and dirt.
  for (let i = 0; i < 60; i++) {
    const x = rand(i, 9) * size, y = rand(i, 10) * size, r = 12 + rand(i, 11) * 40
    const fade = g.createRadialGradient(x, y, 0, x, y, r)
    fade.addColorStop(0, rand(i, 12) < 0.5 ? 'rgba(90,76,62,0.14)' : 'rgba(255,250,240,0.14)')
    fade.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = fade
    g.fillRect(x - r, y - r, r * 2, r * 2)
  }
  const t = new CanvasTexture(canvas)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

/** A carved window screen: a heavy inner frame, a diagonal lattice and the dark behind it. */
export function carved() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 256
  const g = canvas.getContext('2d')!
  g.fillStyle = '#1a100a'
  g.fillRect(0, 0, 256, 256)
  const bar = (x0: number, y0: number, x1: number, y1: number, wide: number, colour: string) => {
    g.strokeStyle = colour
    g.lineWidth = wide
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x1, y1)
    g.stroke()
  }
  // The lattice: two sets of slats across one another, each with a lit edge.
  for (let k = -256; k <= 512; k += 30) {
    bar(k, 0, k + 256, 256, 9, '#6b4228')
    bar(k, 256, k + 256, 0, 9, '#7a4c2e')
    bar(k - 3, 256, k + 253, 0, 2, '#a7744c')
  }
  for (const [inset, wide, colour] of [[6, 14, '#5c3826'], [18, 8, '#8a5a3c'], [26, 3, '#2a180e']] as const) {
    g.strokeStyle = colour
    g.lineWidth = wide
    g.strokeRect(inset, inset, 256 - inset * 2, 256 - inset * 2)
  }
  bar(128, 20, 128, 236, 12, '#6b4228')
  bar(125, 20, 125, 236, 2, '#a7744c')
  // A carved rosette where the middle post and rail meet.
  bar(20, 128, 236, 128, 9, '#6b4228')
  for (const [r, colour] of [[22, '#8a5a3c'], [13, '#4a2c1c'], [6, '#b98a4a']] as const) {
    g.fillStyle = colour
    g.beginPath()
    g.arc(128, 128, r, 0, Math.PI * 2)
    g.fill()
  }
  const t = new CanvasTexture(canvas)
  t.wrapS = t.wrapT = RepeatWrapping
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

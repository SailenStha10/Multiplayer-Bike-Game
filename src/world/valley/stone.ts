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
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 8
  return t
}

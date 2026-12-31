// Paint and print, all of the game's own design: pictures on house walls in the manner of Mithila and
// Newar painting, advertisements painted on brick, hoardings for made-up firms, and parking signs.
import { CanvasTexture, SRGBColorSpace } from 'three'
import { hash } from './dwelling'
import type { Pen, V } from './pen'

const SIZE = 2048
/** x, y, width and height on the sheet, in pixels */
type Cell = [number, number, number, number]
export const MURALS = ['fish', 'peacock', 'mountains', 'mandala', 'elephant', 'mask', 'kites', 'rhino'] as const
export const ADS = ['tea', 'noodles', 'bank', 'trek', 'phone', 'cement', 'college', 'bike'] as const
export const WALLADS = ['cement', 'paint', 'oil', 'school'] as const
export const BITS = ['no', 'park', 'kalash', 'garland'] as const
export type Art = `m:${typeof MURALS[number]}` | `a:${typeof ADS[number]}` | `w:${typeof WALLADS[number]}` | `s:${typeof BITS[number]}`

const CELLS = new Map<string, Cell>([
  ...MURALS.map((n, i): [string, Cell] => [`m:${n}`, [(i % 4) * 512, Math.floor(i / 4) * 512, 512, 512]]),
  ...ADS.map((n, i): [string, Cell] => [`a:${n}`, [(i % 4) * 512, 1024 + Math.floor(i / 4) * 256, 512, 256]]),
  ...WALLADS.map((n, i): [string, Cell] => [`w:${n}`, [i * 512, 1536, 512, 256]]),
  ...BITS.map((n, i): [string, Cell] => [`s:${n}`, [i * 256, 1792, 256, 256]]),
])

const RED = '#a8322a', OCHRE = '#d59a2e', INK = '#241c18', CREAM = '#efe3c8', BLUE = '#2b5f86', GREEN = '#3f7148', PINK = '#c7627a'

export function artSheet() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = SIZE
  const g = canvas.getContext('2d')!
  g.lineJoin = g.lineCap = 'round'
  const disc = (x: number, y: number, r: number, fill: string, line = '', wide = 4) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = fill; g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = wide; g.stroke() } }
  const path = (fill: string, line: string, wide: number, draw: () => void) => { g.beginPath(); draw(); if (fill) { g.fillStyle = fill; g.fill() } if (line) { g.strokeStyle = line; g.lineWidth = wide; g.stroke() } }
  const petals = (x: number, y: number, r: number, n: number, fill: string, long = 0.4, line = INK) => { for (let i = 0; i < n; i++) { g.save(); g.translate(x, y); g.rotate((i * Math.PI * 2) / n); path(fill, line, 2.5, () => { g.moveTo(r, 0); g.quadraticCurveTo(r * (1 + long * 0.6), -r * 0.24, r * (1 + long), 0); g.quadraticCurveTo(r * (1 + long * 0.6), r * 0.24, r, 0) }); g.restore() } }
  /** Bands of leaves and dots round the edge, as Mithila paintings have. */
  const border = (a: string, b: string, ground: string) => {
    g.fillStyle = ground; g.fillRect(0, 0, 512, 512)
    g.fillStyle = a; g.fillRect(0, 0, 512, 46); g.fillRect(0, 466, 512, 46); g.fillRect(0, 0, 46, 512); g.fillRect(466, 0, 46, 512)
    for (let i = 0; i < 14; i++) for (const [x, y] of [[23 + i * 35.8, 23], [23 + i * 35.8, 489], [23, 23 + i * 35.8], [489, 23 + i * 35.8]]) { petals(x, y, 3, 4, b, 3, INK); disc(x, y, 4, CREAM) }
    g.strokeStyle = INK; g.lineWidth = 4; g.strokeRect(46, 46, 420, 420); g.strokeRect(54, 54, 404, 404)
  }
  const vine = (x: number, y: number, tall: number, tone: string) => { path('', GREEN, 6, () => { g.moveTo(x, y); g.bezierCurveTo(x + 26, y - tall * 0.3, x - 26, y - tall * 0.7, x, y - tall) }); for (let k = 1; k < 6; k++) for (const s of [-1, 1]) { g.save(); g.translate(x + Math.sin(k * 1.2) * 8, y - (tall * k) / 6); g.rotate(s * 0.7 - Math.PI / 2 + (s > 0 ? 0.9 : -0.9)); path(GREEN, INK, 2, () => { g.ellipse(14, 0, 14, 6, 0, 0, 7) }); g.restore() } petals(x, y - tall, 9, 8, tone, 1.2); disc(x, y - tall, 9, OCHRE, INK, 2) }
  const murals: Record<typeof MURALS[number], () => void> = {
    fish() {
      border(RED, OCHRE, CREAM)
      const fish = (x: number, y: number, s: number, tone: string, way: number) => {
        g.save(); g.translate(x, y); g.scale(s * way, s)
        path(tone, INK, 5, () => { g.moveTo(-90, 0); g.quadraticCurveTo(-20, -62, 74, 0); g.quadraticCurveTo(-20, 62, -90, 0) })
        path(OCHRE, INK, 4, () => { g.moveTo(70, 0); g.lineTo(118, -36); g.lineTo(104, 0); g.lineTo(118, 36); g.closePath() })
        for (let i = 0; i < 5; i++) path('', INK, 3, () => { g.arc(-34 + i * 22, 0, 26, -0.9, 0.9) })
        path(PINK, INK, 3, () => { g.moveTo(-20, -40); g.quadraticCurveTo(6, -74, 36, -32); g.closePath() })
        disc(-58, -8, 9, '#ffffff', INK, 3); disc(-59, -8, 4, INK)
        g.restore()
      }
      fish(230, 170, 1.15, BLUE, 1); fish(285, 330, 1.15, RED, -1)
      for (const [x, y] of [[110, 260], [400, 246], [120, 410], [405, 110], [256, 250]]) { petals(x, y, 8, 8, PINK, 1.6); disc(x, y, 8, OCHRE, INK, 2) }
      for (let i = 0; i < 9; i++) path('', BLUE, 4, () => { g.moveTo(70 + i * 42, 440); g.quadraticCurveTo(80 + i * 42, 426, 91 + i * 42, 440); g.quadraticCurveTo(101 + i * 42, 452, 112 + i * 42, 440) })
    },
    peacock() {
      border(BLUE, PINK, '#f2d9a4')
      for (let r = 3; r > 0; r--) for (let i = 0; i < 6 + r * 3; i++) {
        const a = Math.PI + ((i + 0.5) / (6 + r * 3)) * Math.PI, x = 256 + Math.cos(a) * r * 62, y = 330 + Math.sin(a) * r * 74
        path('', GREEN, 4, () => { g.moveTo(256, 336); g.lineTo(x, y) })
        disc(x, y, 21, GREEN, INK, 3); disc(x, y, 13, OCHRE); disc(x, y, 7, BLUE)
      }
      path(BLUE, INK, 5, () => { g.ellipse(256, 356, 44, 58, 0, 0, 7) })
      path(BLUE, INK, 5, () => { g.moveTo(236, 330); g.quadraticCurveTo(212, 250, 244, 214); g.quadraticCurveTo(282, 212, 272, 262); g.quadraticCurveTo(268, 300, 282, 336) })
      path(OCHRE, INK, 3, () => { g.moveTo(228, 226); g.lineTo(200, 240); g.lineTo(230, 246); g.closePath() })
      disc(248, 230, 7, '#ffffff', INK, 2); disc(247, 230, 3, INK)
      for (const x of [-12, 0, 12]) { path('', INK, 3, () => { g.moveTo(256, 212); g.lineTo(256 + x, 184) }); disc(256 + x, 182, 5, RED) }
      for (const x of [238, 272]) path('', RED, 6, () => { g.moveTo(x, 410); g.lineTo(x, 446); g.moveTo(x - 12, 448); g.lineTo(x + 12, 448) })
      vine(96, 440, 150, RED); vine(416, 440, 150, RED)
    },
    mountains() {
      const sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, '#2f6690'); sky.addColorStop(0.45, '#e8a866'); sky.addColorStop(1, '#d9654a'); g.fillStyle = sky; g.fillRect(0, 0, 512, 512)
      disc(360, 150, 46, '#f6d27a')
      const range = (y: number, tall: number, tone: string, snow: string, k: number) => { for (let i = -1; i < 5; i++) { const x = i * 130 + k * 47, h = tall * (0.7 + hash(i, k) * 0.5); path(tone, '', 0, () => { g.moveTo(x - 120, y); g.lineTo(x, y - h); g.lineTo(x + 130, y) }); if (snow) path(snow, '', 0, () => { g.moveTo(x - 36, y - h * 0.7); g.lineTo(x, y - h); g.lineTo(x + 39, y - h * 0.7); g.lineTo(x + 16, y - h * 0.76); g.lineTo(x, y - h * 0.66); g.lineTo(x - 14, y - h * 0.77); g.closePath() }) } }
      range(330, 200, '#5f7f9e', '#f4f1ea', 1); range(380, 120, '#3d5f6b', '', 2); range(440, 90, '#2f4f3c', '', 3)
      g.fillStyle = '#26402f'; g.fillRect(0, 436, 512, 80)
      for (let i = 0; i < 9; i++) { const x = 30 + i * 57, y = 440 + hash(i, 4) * 44; petals(x, y, 7, 7, i % 2 ? '#d23a4a' : '#e8708a', 2, '#7a1c2a'); disc(x, y, 6, '#f4d27a') }
      for (let i = 0; i < 5; i++) path('', INK, 4, () => { const x = 90 + i * 34, y = 90 + (i % 2) * 22; g.moveTo(x - 13, y - 7); g.quadraticCurveTo(x - 5, y - 11, x, y); g.quadraticCurveTo(x + 5, y - 11, x + 13, y - 7) })
    },
    mandala() {
      g.fillStyle = '#7d2230'; g.fillRect(0, 0, 512, 512)
      for (const [r, n, tone] of [[196, 28, OCHRE], [160, 24, BLUE], [124, 18, CREAM], [88, 14, RED], [54, 10, GREEN]] as const) { disc(256, 256, r + 6, tone === CREAM ? OCHRE : INK); petals(256, 256, r - 24, n, tone, 0.34 + 14 / r) }
      disc(256, 256, 40, OCHRE, INK, 5); petals(256, 256, 12, 8, RED, 1.6); disc(256, 256, 12, CREAM, INK, 3)
      for (const [x, y] of [[52, 52], [460, 52], [52, 460], [460, 460]]) { petals(x, y, 14, 10, OCHRE, 1.3); disc(x, y, 13, CREAM, INK, 3) }
    },
    elephant() {
      border(GREEN, OCHRE, '#f0dcb4')
      path('#7d8791', INK, 6, () => { g.moveTo(130, 240); g.quadraticCurveTo(140, 150, 270, 160); g.quadraticCurveTo(392, 160, 396, 270); g.lineTo(396, 400); g.lineTo(346, 400); g.lineTo(340, 320); g.lineTo(240, 322); g.lineTo(234, 400); g.lineTo(184, 400); g.lineTo(178, 310); g.quadraticCurveTo(150, 330, 138, 400); g.quadraticCurveTo(128, 430, 104, 414); g.quadraticCurveTo(92, 330, 130, 240) })
      path('#96a0a8', INK, 4, () => { g.ellipse(212, 236, 34, 50, 0.2, 0, 7) })
      disc(158, 226, 7, '#ffffff', INK, 3)
      path(CREAM, INK, 3, () => { g.moveTo(150, 288); g.quadraticCurveTo(128, 322, 112, 304); g.quadraticCurveTo(134, 300, 142, 276) })
      path(RED, INK, 4, () => { g.moveTo(250, 160); g.lineTo(358, 172); g.lineTo(364, 272); g.lineTo(256, 278); g.closePath() })
      for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { petals(276 + i * 24, 194 + k * 30, 4, 6, OCHRE, 1.2, '#5a1a14') }
      for (let i = 0; i < 6; i++) disc(260 + i * 20, 288, 6, OCHRE, INK, 2)
      vine(430, 440, 200, PINK); vine(84, 200, 110, PINK)
    },
    mask() {
      g.fillStyle = '#1f3d5c'; g.fillRect(0, 0, 512, 512)
      for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2; path('', i % 2 ? '#d23a2a' : '#8a1f1c', 15, () => { g.moveTo(256 + Math.cos(a) * 140, 250 + Math.sin(a) * 140); g.quadraticCurveTo(256 + Math.cos(a + 0.2) * 190, 250 + Math.sin(a + 0.2) * 190, 256 + Math.cos(a + 0.05) * 226, 250 + Math.sin(a + 0.05) * 226) }) }
      path('#c23a2c', INK, 6, () => { g.ellipse(256, 262, 146, 152, 0, 0, 7) })
      for (let i = 0; i < 5; i++) { path(OCHRE, INK, 4, () => { g.moveTo(160 + i * 48 - 22, 144); g.lineTo(160 + i * 48, 88); g.lineTo(160 + i * 48 + 22, 144); g.closePath() }); disc(160 + i * 48, 128, 9, CREAM, INK, 3) }
      for (const s of [-1, 1]) { path('#fff8e8', INK, 5, () => { g.ellipse(256 + s * 60, 226, 36, 26, 0, 0, 7) }); disc(256 + s * 56, 228, 13, INK); path('', INK, 9, () => { g.moveTo(256 + s * 22, 190); g.quadraticCurveTo(256 + s * 60, 164, 256 + s * 108, 196) }) }
      path('#e0a02a', INK, 4, () => { g.ellipse(256, 184, 12, 20, 0, 0, 7) })
      path('#9c2a20', INK, 5, () => { g.moveTo(256, 226); g.lineTo(222, 290); g.quadraticCurveTo(256, 310, 290, 290); g.closePath() })
      path('#2a0f0c', INK, 5, () => { g.ellipse(256, 342, 86, 34, 0, 0, 7) })
      for (let i = 0; i < 7; i++) { g.fillStyle = CREAM; g.fillRect(184 + i * 21, 318, 17, 18) }
      for (const s of [-1, 1]) path(CREAM, INK, 3, () => { g.moveTo(256 + s * 66, 320); g.lineTo(256 + s * 78, 372); g.lineTo(256 + s * 50, 330); g.closePath() })
    },
    kites() {
      const sky = g.createLinearGradient(0, 0, 0, 512); sky.addColorStop(0, '#5b9ac2'); sky.addColorStop(1, '#f2dfb8'); g.fillStyle = sky; g.fillRect(0, 0, 512, 512)
      for (const [x, y, s, a, c, d] of [[140, 130, 66, 0.3, RED, OCHRE], [340, 100, 54, -0.3, GREEN, CREAM], [400, 250, 46, 0.5, PINK, BLUE], [210, 260, 40, -0.2, OCHRE, RED]] as const) { path('', INK, 2, () => { g.moveTo(x, y); g.bezierCurveTo(x - 30, y + 140, x + 60, y + 180, 250, 430) }); g.save(); g.translate(x, y); g.rotate(a); path(c, INK, 4, () => { g.moveTo(0, -s); g.lineTo(s * 0.8, 0); g.lineTo(0, s); g.lineTo(-s * 0.8, 0); g.closePath() }); path(d, INK, 3, () => { g.moveTo(0, -s); g.lineTo(0, s); g.lineTo(-s * 0.8, 0); g.closePath() }); path(d, INK, 3, () => { g.moveTo(0, s); g.lineTo(s * 0.24, s * 1.35); g.lineTo(-s * 0.24, s * 1.35); g.closePath() }); g.restore() }
      for (const [x, w, h, c] of [[0, 120, 90, '#a8523a'], [110, 96, 130, '#c98a5a'], [200, 110, 74, '#8c4030'], [306, 90, 116, '#b9683f'], [392, 124, 84, '#9a4a34']] as const) { g.fillStyle = c; g.fillRect(x, 512 - h, w, h); path('#5a2c22', INK, 3, () => { g.moveTo(x - 12, 512 - h); g.lineTo(x + w / 2, 470 - h); g.lineTo(x + w + 12, 512 - h); g.closePath() }); for (let i = 0; i < 2; i++) { g.fillStyle = INK; g.fillRect(x + 20 + i * (w / 2 - 6), 532 - h, w / 5, 30) } }
    },
    rhino() {
      border('#5a3a6a', OCHRE, '#dfe6c0')
      path('#8d8f94', INK, 6, () => { g.moveTo(94, 290); g.lineTo(82, 236); g.lineTo(112, 262); g.quadraticCurveTo(140, 200, 210, 204); g.quadraticCurveTo(300, 168, 386, 214); g.quadraticCurveTo(424, 250, 412, 320); g.lineTo(404, 396); g.lineTo(356, 396); g.lineTo(350, 336); g.lineTo(236, 340); g.lineTo(230, 396); g.lineTo(184, 396); g.lineTo(178, 330); g.quadraticCurveTo(110, 336, 94, 290) })
      for (const x of [214, 330]) path('', INK, 4, () => { g.moveTo(x, 200); g.quadraticCurveTo(x + 24, 270, x - 4, 334) })
      disc(138, 260, 7, '#ffffff', INK, 3)
      path('#a7a9ad', INK, 4, () => { g.moveTo(166, 206); g.lineTo(158, 168); g.lineTo(190, 200); g.closePath() })
      for (let i = 0; i < 12; i++) disc(240 + (i % 4) * 26, 230 + Math.floor(i / 4) * 30, 4, INK)
      for (let i = 0; i < 16; i++) path('', i % 2 ? GREEN : '#7d9a3a', 6, () => { const x = 70 + i * 25; g.moveTo(x, 448); g.quadraticCurveTo(x + 4, 420, x + (hash(i, 2) - 0.5) * 34, 392 - hash(i, 3) * 26) })
      disc(120, 116, 30, OCHRE, INK, 4); petals(120, 116, 34, 14, RED, 0.5); vine(400, 190, 90, PINK)
    },
  }
  const words = (text: string, x: number, y: number, size: number, fill: string, weight = 800, wide = 470, align: CanvasTextAlign = 'center') => { g.font = `${weight} ${size}px "Noto Sans Devanagari", "Kohinoor Devanagari", "Mangal", system-ui, sans-serif`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = fill; g.fillText(text, x, y, wide) }
  const wash = (a: string, b: string) => { const f = g.createLinearGradient(0, 0, 512, 256); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.fillRect(0, 0, 512, 256) }
  const ads: Record<typeof ADS[number], () => void> = {
    tea() { wash('#8f1f1c', '#c9532a'); disc(410, 140, 74, '#efe3c8'); path('#ffffff', '#6a2a18', 5, () => { g.moveTo(364, 116); g.lineTo(456, 116); g.lineTo(442, 184); g.lineTo(378, 184); g.closePath() }); g.fillStyle = '#a8602a'; g.fillRect(370, 118, 80, 16); for (const x of [392, 414, 434]) path('', '#ffffff', 5, () => { g.moveTo(x, 104); g.quadraticCurveTo(x - 12, 86, x, 70) }); words('सयपत्री चिया', 170, 92, 58, '#ffe9b0', 900, 300); words('हरेक बिहानको साथी', 170, 156, 30, '#ffffff', 600, 300); words('SAYAPATRI TEA', 170, 208, 24, '#ffd9a0', 700, 300) },
    noodles() { wash('#f2b21c', '#e2621e'); disc(400, 140, 84, '#b3261e'); disc(400, 140, 72, '#f6e2a8'); for (let i = 0; i < 16; i++) path('', '#d9962a', 5, () => { g.arc(400 + Math.cos(i) * 22, 140 + Math.sin(i * 1.7) * 22, 24 + (i % 4) * 5, i, i + 2.2) }); disc(376, 116, 11, GREEN); disc(428, 164, 10, RED); words('झट्पट चाउचाउ', 160, 96, 58, '#7a130f', 900, 290); words('२ मिनेटमा तयार!', 160, 164, 34, '#ffffff', 700, 290) },
    bank() { wash('#12395f', '#1f6f8c'); path('#f2c24a', '', 0, () => { g.moveTo(70, 104); g.lineTo(120, 66); g.lineTo(170, 104); g.closePath() }); g.fillStyle = '#f2c24a'; for (let i = 0; i < 4; i++) g.fillRect(80 + i * 23, 112, 12, 54); g.fillRect(70, 172, 100, 11); words('हाम्रो सहकारी', 336, 88, 54, '#ffffff', 900, 320); words('बचत गरौं, भविष्य बनाऔं', 336, 148, 28, '#cfe6ef', 600, 320); words('HAMRO SAVINGS CO-OP', 336, 196, 22, '#f2c24a', 700, 320) },
    trek() { wash('#4a90b8', '#dfe9ea'); path('#6f8aa0', '', 0, () => { g.moveTo(0, 256); g.lineTo(120, 70); g.lineTo(210, 180); g.lineTo(320, 44); g.lineTo(512, 256) }); path('#ffffff', '', 0, () => { g.moveTo(270, 108); g.lineTo(320, 44); g.lineTo(376, 106); g.lineTo(340, 98); g.lineTo(318, 122); g.lineTo(298, 98); g.closePath() }); g.fillStyle = 'rgba(12,34,48,0.72)'; g.fillRect(0, 160, 512, 96); words('DANPHE TREKS', 256, 190, 48, '#ffffff', 900); words('हिमाल बोलाउँदैछ', 256, 232, 28, '#ffd98a', 600) },
    phone() { wash('#3b2a7a', '#b8327a'); g.fillStyle = '#14141a'; g.beginPath(); g.roundRect(380, 28, 92, 200, 14); g.fill(); g.fillStyle = '#8fd0ff'; g.fillRect(388, 44, 76, 162); disc(426, 118, 26, '#ffd24a'); words('तारा मोबाइल', 190, 88, 60, '#ffffff', 900, 330); words('नयाँ वर्ष, नयाँ फोन', 190, 150, 30, '#ffd9ec', 600, 330); words('TARA MOBILE', 190, 200, 26, '#ffd24a', 700, 330) },
    cement() { wash('#5c6066', '#23262b'); path('#c8ccd0', '#101214', 5, () => { g.moveTo(356, 64); g.lineTo(464, 54); g.lineTo(476, 206); g.lineTo(362, 212); g.closePath() }); words('गोरखा', 416, 134, 30, '#a8261f', 900, 100); words('गोरखा सिमेन्ट', 176, 92, 58, '#ffd24a', 900, 320); words('घर एक पटक बन्छ', 176, 156, 32, '#ffffff', 700, 320) },
    college() { wash('#f4f0e2', '#cfe0d0'); g.fillStyle = '#1f5a3c'; g.fillRect(0, 0, 512, 62); words('ADMISSION OPEN', 256, 33, 40, '#ffffff', 900); words('शिखर कलेज', 256, 116, 66, '#a8261f', 900); words('+2 Science · Management · BBS', 256, 178, 28, '#23402f', 700); words('भर्ना खुल्यो', 256, 222, 28, '#1f5a3c', 700) },
    bike() { wash('#14171c', '#5a2a18'); for (const x of [330, 456]) disc(x, 170, 42, '#0a0a0b', '#c8ccd0', 7); path('#d2461e', '#1a0c08', 4, () => { g.moveTo(330, 160); g.lineTo(366, 104); g.lineTo(428, 98); g.lineTo(466, 118); g.lineTo(430, 132); g.lineTo(404, 168); g.closePath() }); path('', '#c8ccd0', 6, () => { g.moveTo(330, 170); g.lineTo(354, 92); g.lineTo(338, 84) }); words('यात्रा टायर', 150, 88, 58, '#ffb04a', 900, 280); words('पहाड होस् या तराई', 150, 150, 28, '#ffffff', 600, 280) },
  }
  const wallads: Record<typeof WALLADS[number], () => void> = {
    cement() { g.fillStyle = '#1f4f8c'; g.fillRect(0, 0, 512, 256); words('गोरखा सिमेन्ट', 256, 100, 78, '#ffd24a', 900); words('बलियो घर, बलियो विश्वास', 256, 188, 38, '#ffffff', 700) },
    paint() { g.fillStyle = '#efe6cf'; g.fillRect(0, 0, 512, 256); for (const [i, c] of [RED, OCHRE, GREEN, BLUE, PINK].entries()) { g.fillStyle = c; g.fillRect(i * 103, 188, 103, 68) } words('इन्द्रेणी पेन्ट्स', 256, 78, 80, '#a8261f', 900); words('घरमा रङ, मनमा उमङ्ग', 256, 148, 34, '#23402f', 700) },
    oil() { g.fillStyle = '#d9a21c'; g.fillRect(0, 0, 512, 256); words('तोरी तेल', 200, 96, 92, '#7a130f', 900, 360); words('शुद्ध · कोल्हुको', 200, 188, 40, '#23402f', 700, 360); path('#f6e2a8', '#7a130f', 6, () => { g.roundRect(410, 70, 64, 150, 12) }); g.fillStyle = '#7a130f'; g.fillRect(426, 44, 32, 28); g.fillStyle = '#c98a14'; g.fillRect(416, 120, 52, 92) },
    school() { g.fillStyle = '#2f6b45'; g.fillRect(0, 0, 512, 256); words('ज्ञानोदय विद्यालय', 256, 92, 70, '#ffffff', 900); words('नर्सरी देखि कक्षा १० सम्म', 256, 176, 38, '#ffd98a', 700) },
  }
  const bits: Record<typeof BITS[number], () => void> = {
    no() { disc(128, 128, 122, '#c3221c'); disc(128, 128, 98, '#1c4f9a'); g.save(); g.translate(128, 128); g.rotate(Math.PI / 4); g.fillStyle = '#c3221c'; g.fillRect(-106, -13, 212, 26); g.restore() },
    park() { g.fillStyle = '#1c4f9a'; g.beginPath(); g.roundRect(6, 6, 244, 244, 20); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 8; g.stroke(); words('P', 128, 108, 150, '#ffffff', 900, 200); words('मोटरसाइकल', 128, 212, 34, '#ffffff', 700, 216) },
    kalash() { petals(128, 60, 8, 6, GREEN, 4); disc(128, 74, 22, '#a8602a', INK, 4); path(OCHRE, INK, 5, () => { g.moveTo(100, 100); g.lineTo(156, 100); g.quadraticCurveTo(206, 160, 152, 214); g.lineTo(104, 214); g.quadraticCurveTo(50, 160, 100, 100) }); path('', RED, 9, () => { g.moveTo(128, 138); g.lineTo(128, 190); g.moveTo(102, 164); g.lineTo(154, 164) }); g.fillStyle = RED; g.fillRect(92, 216, 72, 12) },
    garland() { for (let i = 0; i < 17; i++) { const x = 10 + i * 14.8, y = 30 + Math.sin((i / 16) * Math.PI) * 42; disc(x, y, 12, i % 2 ? '#e8861c' : '#f2b41c', '#a84a10', 2) } for (const x of [12, 244]) for (let k = 0; k < 9; k++) disc(x, 44 + k * 20, 11, k % 2 ? '#e8861c' : '#f2b41c', '#a84a10', 2) },
  }
  const all: [string, () => void][] = [...MURALS.map((n): [string, () => void] => [`m:${n}`, murals[n]]), ...ADS.map((n): [string, () => void] => [`a:${n}`, ads[n]]), ...WALLADS.map((n): [string, () => void] => [`w:${n}`, wallads[n]]), ...BITS.map((n): [string, () => void] => [`s:${n}`, bits[n]])]
  for (const [name, draw] of all) {
    const [x, y, w, h] = CELLS.get(name)!
    g.save(); g.translate(x, y); g.beginPath(); g.rect(0, 0, w, h); g.clip(); draw()
    // Paint on a wall is worn: scratched, faded in patches and streaked by rain.
    if (name[0] === 'm' || name[0] === 'w') {
      for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${hash(i, 1) < 0.6 ? '206,196,176' : '60,50,40'},${0.08 + hash(i, 2) * 0.2})`; g.fillRect(hash(i, 3) * w, hash(i, 4) * h, 1 + hash(i, 5) * 9, 1 + hash(i, 6) * 5) }
      for (let i = 0; i < 16; i++) { const f = g.createLinearGradient(0, 0, 0, h * (0.3 + hash(i, 8) * 0.6)); f.addColorStop(0, 'rgba(60,52,42,0.3)'); f.addColorStop(1, 'rgba(60,52,42,0)'); g.fillStyle = f; g.fillRect(hash(i, 7) * w, 0, 3 + hash(i, 9) * 14, h) }
    }
    g.restore()
  }
  const t = new CanvasTexture(canvas)
  t.colorSpace = SRGBColorSpace
  t.anisotropy = 16
  return t
}

/** A picture on four corners, anticlockwise from the lower left as seen from the front. */
export function hang(pen: Pen, what: Art, q: [V, V, V, V], shade = 1) {
  const [x, y, w, h] = CELLS.get(what)!, m = 1.5
  const [a, b, c, d] = [(x + m) / SIZE, (x + w - m) / SIZE, 1 - (y + h - m) / SIZE, 1 - (y + m) / SIZE]
  pen.quad('art', q, [[a, c], [b, c], [b, d], [a, d]], Array(4).fill([shade, shade, shade, 1]))
}

// What hangs in and over the shops of Ganga Path, painted by the game: the rooms seen through the
// shop windows, wide signboards, marigolds and other hanging wares, and the street's worn stone.
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

const rand = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')!] as const }
function texture(c: HTMLCanvasElement, { repeat = false, colour = true } = {}) {
  const t = new CanvasTexture(c)
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping
  if (colour) t.colorSpace = SRGBColorSpace
  t.anisotropy = 16
  return t
}
type G = CanvasRenderingContext2D

/** The rooms, in the order they are painted: four to a row */
export const ROOMS = ['clothes', 'shoes', 'jewellery', 'pharmacy', 'grocery', 'brass', 'masks', 'books'] as const
export type Room = typeof ROOMS[number]
export const ROOM_COLS = 4, ROOM_ROWS = 2

const CLOTHES = ['#b8322f', '#1f4e8c', '#e0a127', '#2c7a55', '#7a3a80', '#d8d2c4', '#c65a2a', '#3b3f4c', '#c97f95', '#6aa0b8']
export function rooms() {
  const S = 512, [canvas, g] = canvasOf(S * ROOM_COLS, S * ROOM_ROWS)
  const shelves = (ys: number[], tone: string) => { for (const y of ys) { g.fillStyle = tone; g.fillRect(14, y, S - 28, 9); g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(14, y + 9, S - 28, 12) } }
  const ball = (x: number, y: number, r: number, tone: string) => {
    const f = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
    f.addColorStop(0, 'rgba(255,255,255,0.55)'); f.addColorStop(0.35, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(0,0,0,0.5)')
    g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = tone; g.fill(); g.fillStyle = f; g.fill()
  }
  const paint: Record<Room, (n: number) => void> = {
    clothes(n) {
      shelves([330, 392, 454], '#7b5a3c')
      for (let r = 0; r < 3; r++) for (let k = 0; k < 11; k++) for (let s = 0; s < 4; s++) { g.fillStyle = CLOTHES[Math.floor(rand(n + k * 3 + r, s) * 10)]; g.fillRect(22 + k * 43, 318 + r * 62 - s * 9 - 9 + 12, 38, 8) }
      g.fillStyle = '#9aa0a6'; g.fillRect(10, 82, S - 20, 5)
      for (let k = 0; k < 15; k++) {
        const x = 30 + k * 32, long = 150 + rand(n, k) * 70, tone = CLOTHES[Math.floor(rand(k, n + 5) * 10)]
        g.fillStyle = tone; g.beginPath(); g.moveTo(x - 7, 88); g.lineTo(x + 7, 88); g.lineTo(x + 21, 108); g.lineTo(x + 17, 88 + long); g.lineTo(x - 17, 88 + long); g.lineTo(x - 21, 108); g.fill()
        for (let f = 0; f < 4; f++) { g.fillStyle = f % 2 ? 'rgba(255,255,255,0.13)' : 'rgba(0,0,0,0.22)'; g.fillRect(x - 13 + f * 8, 108, 3, long - 22) }
        if (rand(k, 9) < 0.5) { g.fillStyle = 'rgba(255,230,160,0.6)'; g.fillRect(x - 16, 78 + long, 32, 5) }
      }
    },
    shoes(n) {
      const rows = [110, 178, 246, 314, 382, 450]
      shelves(rows, '#b98e5c')
      for (const [r, y] of rows.entries()) for (let k = 0; k < 10; k++) {
        const x = 24 + k * 47, tone = ['#3a2a22', '#7c4526', '#d9d5cc', '#202226', '#a03028', '#2f4668', '#b98a4c'][Math.floor(rand(k + r * 11, n) * 7)]
        for (const d of [0, 17]) { g.fillStyle = tone; g.beginPath(); g.moveTo(x + d, y - 2); g.lineTo(x + d, y - 25); g.quadraticCurveTo(x + d + 9, y - 28, x + d + 12, y - 15); g.quadraticCurveTo(x + d + 25, y - 13, x + d + 25, y - 2); g.fill(); g.fillStyle = 'rgba(255,255,255,0.3)'; g.fillRect(x + d, y - 4, 25, 3) }
      }
    },
    jewellery(n) {
      for (let k = 0; k < 6; k++) for (let r = 0; r < 3; r++) {
        const x = 18 + k * 81, y = 90 + r * 135
        g.fillStyle = (k + r) % 2 ? '#701a22' : '#3a1030'; g.fillRect(x, y, 72, 118)
        g.strokeStyle = '#c79a3c'; g.lineWidth = 3; g.strokeRect(x, y, 72, 118)
        for (let j = 0; j < 3; j++) { g.strokeStyle = '#f0c65a'; g.lineWidth = 3; g.beginPath(); g.arc(x + 36, y + 14 + j * 5, 15 + j * 9, 0.15, 3); g.stroke(); ball(x + 36, y + 32 + j * 15, 4 + rand(k, r + j) * 3, ['#e8c46a', '#d84a3a', '#3fa58a'][Math.floor(rand(n + k, j + r) * 3)]) }
      }
    },
    pharmacy(n) {
      g.fillStyle = '#dfe6e2'; g.fillRect(8, 70, S - 16, S - 84)
      const rows = [128, 184, 240, 296, 352]
      for (const [r, y] of rows.entries()) {
        for (let x = 20, k = 0; x < S - 34; k++) { const w = 12 + rand(k, r + n) * 20, h = 20 + rand(k, r + 7) * 24; g.fillStyle = ['#ffffff', '#4e8fc4', '#e6e0d0', '#d5533f', '#54a06a', '#f0c850', '#9cc4d8'][Math.floor(rand(k * 3, r) * 7)]; g.fillRect(x, y - h, w, h); g.fillStyle = 'rgba(0,30,60,0.35)'; g.fillRect(x + 2, y - h * 0.6, w - 4, 4); x += w + 2 }
        g.fillStyle = '#9fb0ae'; g.fillRect(12, y, S - 24, 7)
      }
      g.fillStyle = '#c9d6d2'; g.fillRect(8, 390, S - 16, 110); g.fillStyle = '#1f8a4c'; g.fillRect(236, 408, 28, 78); g.fillRect(211, 433, 78, 28)
    },
    grocery(n) {
      shelves([120, 188, 256], '#6e5136')
      for (let r = 0; r < 3; r++) for (let k = 0; k < 18; k++) { const h = 28 + rand(k, r) * 20, x = 20 + k * 26; g.fillStyle = CLOTHES[Math.floor(rand(k + r * 7, n + 2) * 10)]; g.fillRect(x, 120 + r * 68 - h, 22, h); g.fillStyle = 'rgba(255,255,255,0.5)'; g.fillRect(x + 3, 120 + r * 68 - h * 0.65, 16, 8) }
      for (let b = 0; b < 8; b++) {
        const x = 64 + (b % 4) * 128, y = b < 4 ? 380 : 470, tone = ['#c5382c', '#e08a2a', '#5f9440', '#e3cf62', '#7a3a6a', '#d8a06a', '#3f7a3a', '#b84a30'][(b + n) % 8]
        g.fillStyle = '#7d5a34'; g.fillRect(x - 56, y - 8, 112, 36)
        for (let i = 0; i < 26; i++) ball(x - 48 + rand(i, b) * 96, y - 8 - rand(i, b + 4) * 26, 10 + rand(i, b + 9) * 4, tone)
      }
    },
    brass(n) {
      const rows = [140, 232, 324, 416, 500]
      shelves(rows, '#5a3d28')
      for (const [r, y] of rows.entries()) for (let k = 0; k < 9; k++) {
        const x = 36 + k * 55, R = 15 + rand(k, r + n) * 10, tone = ['#c79a45', '#9c6a34', '#b9bcc0', '#d8b05a', '#7a5a3a'][Math.floor(rand(k * 5, r) * 5)]
        ball(x, y - R - 2, R, tone); g.fillStyle = tone; g.fillRect(x - R * 0.45, y - R * 2.5, R * 0.9, R * 0.7); g.fillRect(x - R * 0.7, y - R * 2.6, R * 1.4, 4)
      }
    },
    masks(n) {
      for (let r = 0; r < 4; r++) for (let k = 0; k < 6; k++) {
        const x = 46 + k * 84, y = 118 + r * 104, tone = ['#a02c22', '#1f5a88', '#c08a2a', '#3a7a4a', '#6a2f22', '#d2b48a'][Math.floor(rand(k + r * 6, n) * 6)]
        g.fillStyle = tone; g.beginPath(); g.ellipse(x, y, 29, 38, 0, 0, 7); g.fill()
        g.fillStyle = '#e0b040'; for (let c = 0; c < 5; c++) { g.beginPath(); g.moveTo(x - 28 + c * 14, y - 30); g.lineTo(x - 21 + c * 14, y - 54); g.lineTo(x - 14 + c * 14, y - 30); g.fill() }
        for (const e of [-11, 11]) { ball(x + e, y - 7, 8, '#f4ecd8'); ball(x + e, y - 6, 3.5, '#14100c') }
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x - 4, y - 2, 8, 15); g.fillStyle = '#f4ecd8'; g.fillRect(x - 14, y + 18, 28, 7)
      }
    },
    books(n) {
      const rows = [130, 210, 290, 370, 450]
      shelves(rows, '#8a6844')
      for (const [r, y] of rows.entries()) for (let x = 20, k = 0; x < S - 28; k++) { const w = 7 + rand(k, r + n) * 12, h = 42 + rand(k, r + 3) * 22; g.fillStyle = CLOTHES[Math.floor(rand(k * 7, r + 1) * 10)]; g.fillRect(x, y - h, w, h); g.fillStyle = 'rgba(255,245,215,0.55)'; g.fillRect(x + 1.5, y - h * 0.8, w - 3, 6); x += w + 1 }
    },
  }
  ROOMS.forEach((name, n) => {
    g.save()
    g.translate((n % ROOM_COLS) * S, Math.floor(n / ROOM_COLS) * S)
    g.beginPath(); g.rect(0, 0, S, S); g.clip()
    // A lit back wall, going dark toward the sides and the floor.
    g.fillStyle = '#6d5a45'; g.fillRect(0, 0, S, S)
    paint[name](n * 13 + 1)
    const light = g.createRadialGradient(S / 2, 60, 40, S / 2, 160, 430)
    light.addColorStop(0, 'rgba(255,220,160,0.3)'); light.addColorStop(0.45, 'rgba(60,40,20,0.12)'); light.addColorStop(1, 'rgba(8,5,3,0.72)')
    g.fillStyle = light; g.fillRect(0, 0, S, S)
    g.fillStyle = '#fff4d8'; g.fillRect(90, 26, S - 180, 9); g.fillStyle = 'rgba(255,236,190,0.35)'; g.fillRect(70, 18, S - 140, 26)
    g.restore()
  })
  return texture(canvas)
}

/** Wide boards: Nepali large, English small. The names are inventions, not real businesses. */
const NAMES: [string, string, string, string][] = [
  ['मखमल लुगा घर', 'MAKHMAL CLOTHING', '#f2eee4', '#26303c'], ['जुत्ता संसार', 'SHOE WORLD', '#f6f2ea', '#a8261e'], ['सुनको झुम्का', 'JHUMKA JEWELLERS', '#a31f22', '#ffe9b0'], ['आरोग्य औषधि', 'AROGYA PHARMACY', '#57286e', '#ffd75e'],
  ['चोक किराना', 'CHOWK GROCERY', '#1d6a45', '#fdf4cf'], ['काँसको थाल', 'KANSA & BRASS', '#1c4f8f', '#ffffff'], ['लाखे कला', 'LAKHE ARTS', '#4b2f20', '#f3dcae'], ['ज्ञान पुस्तक', 'GYAN BOOKS', '#173f7a', '#ffffff'],
  ['आँगन चिया', 'AANGAN TEA', '#b7481f', '#fff6e0'], ['रेशम साडी', 'RESHAM SAREES', '#efe8d8', '#7a1f4a'], ['पाइला जुत्ता', 'PAILA FOOTWEAR', '#0f6a68', '#ffffff'], ['माला र पोते', 'MALA & BEADS', '#c8302a', '#fff3d6'],
  ['तुलसी पूजा भण्डार', 'TULASI PUJA STORE', '#1f4e8c', '#ffffff'], ['दाइको मोमो', "DAI'S MOMO", '#f4efe2', '#1c2a4a'], ['घडी घर', 'GHADI WATCHES', '#24262b', '#f0c95a'], ['ऊन र धागो', 'WOOL & THREAD', '#f1ede2', '#2f6a48'],
  ['चश्मा पसल', 'CHASMA OPTICS', '#2767a8', '#ffffff'], ['मिठो मिठाई', 'MITHO SWEETS', '#d98a18', '#4a1a0c'], ['नेवा भान्छा', 'NEWA KITCHEN', '#5a2a1c', '#f6e2b8'], ['टोपी घर', 'TOPI HOUSE', '#eee7d6', '#8a2a1c'],
  ['रङ्ग र ब्रस', 'PAINT & BRUSH', '#c4402a', '#ffffff'], ['फोटो स्टुडियो', 'PHOTO STUDIO', '#2a2f3a', '#e8e4da'], ['झोला बजार', 'BAGS & LUGGAGE', '#184f3c', '#ffffff'], ['माटोको भाँडा', 'CLAY POTTERY', '#7a3f24', '#ffe9c8'],
]
export const BOARD_COLS = 2, BOARD_ROWS = 12
/** Which boards suit which room */
export const BOARDS: Record<Room, number[]> = { clothes: [0, 9, 15, 19], shoes: [1, 10, 22], jewellery: [2, 14, 16], pharmacy: [3], grocery: [4, 8, 17, 13], brass: [5, 12, 23], masks: [6, 11, 18], books: [7, 20, 21] }
export function boards() {
  const W = 1024, H = 170, [canvas, g] = canvasOf(W * BOARD_COLS, H * BOARD_ROWS)
  NAMES.forEach(([nepali, english, back, ink], i) => {
    g.save(); g.translate((i % BOARD_COLS) * W, Math.floor(i / BOARD_COLS) * H); g.beginPath(); g.rect(0, 0, W, H); g.clip()
    g.fillStyle = back; g.fillRect(0, 0, W, H)
    const sheen = g.createLinearGradient(0, 0, 0, H); sheen.addColorStop(0, 'rgba(255,255,255,0.14)'); sheen.addColorStop(1, 'rgba(0,0,0,0.16)'); g.fillStyle = sheen; g.fillRect(0, 0, W, H)
    g.fillStyle = ink; g.fillRect(0, 0, W, 5); g.fillRect(0, H - 5, W, 5)
    const wide = i % 3 === 0
    g.textAlign = 'center'; g.textBaseline = 'middle'
    // Either one over the other or side by side, as sign painters do.
    g.font = `800 ${wide ? 98 : 88}px "Anek Devanagari", "Kohinoor Devanagari", "Noto Sans Devanagari", system-ui`
    if (wide) { g.fillText(nepali, W * 0.31, H * 0.52, W * 0.54); g.font = '700 46px "Helvetica Neue", Arial, sans-serif'; g.fillText(english, W * 0.79, H * 0.54, W * 0.36) }
    else { g.fillText(nepali, W / 2, H * 0.4, W * 0.8); g.font = '700 34px "Helvetica Neue", Arial, sans-serif'; g.fillText(english.split('').join('\u200a'), W / 2, H * 0.83, W * 0.7) }
    g.fillStyle = 'rgba(50,38,26,0.13)'
    for (let s = 0; s < 26; s++) g.fillRect(rand(s, i) * W, 0, 2 + rand(s, 3) * 5, 30 + rand(s, i + 5) * H * 0.7)
    for (let s = 0; s < 40; s++) { g.fillStyle = 'rgba(70,52,36,0.2)'; g.fillRect(rand(s, i + 9) * W, H - rand(s, i + 2) ** 3 * H, 3 + rand(s, 6) * 9, 2) }
    g.restore()
  })
  return texture(canvas)
}

/** Things hung over a doorway, cut out: marigold strings, beads and malas, clothes on hangers, prayer cloths */
export const HANGINGS = ['marigold', 'malas', 'garments', 'cloths'] as const
export type Hanging = typeof HANGINGS[number]
export function hangings() {
  const W = 512, H = 512, [canvas, g] = canvasOf(W * 4, H)
  const bead = (x: number, y: number, r: number, tone: string, i: number) => {
    g.fillStyle = tone; g.beginPath(); for (let k = 0; k <= 9; k++) { const a = (k / 9) * 6.283, q = r * (0.82 + rand(i, k) * 0.36); g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q) } g.fill()
    g.fillStyle = 'rgba(90,20,0,0.35)'; g.beginPath(); g.arc(x + r * 0.2, y + r * 0.35, r * 0.6, 0, 7); g.fill()
    g.fillStyle = 'rgba(255,205,110,0.45)'; g.beginPath(); g.arc(x - r * 0.3, y - r * 0.35, r * 0.38, 0, 7); g.fill()
  }
  for (let k = 0; k < 24; k++) { const x = 11 + k * 21.3, n = 13 + Math.floor(rand(k, 1) * 7); for (let j = 0; j < n; j++) bead(x + (rand(k, j) - 0.5) * 5, 12 + j * 23, 14, ['#e05c02', '#e87206', '#d24a02', '#ee8410'][Math.floor(rand(k * 3, j) * 4)], k * 40 + j) }
  for (let k = 0; k < 17; k++) { const x = W + 16 + k * 30, tone = ['#b3202a', '#6a2f8a', '#2e8a4a', '#e2a51e', '#c2417a', '#e8e0cc', '#1f6aa8'][Math.floor(rand(k, 4) * 7)], n = 15 + Math.floor(rand(k, 6) * 8); for (let j = 0; j < n; j++) bead(x + Math.sin(j * 0.6 + k) * 2, 10 + j * 21, j === n - 1 ? 15 : 10, j % 5 === 4 ? '#f0d060' : tone, k * 50 + j) }
  for (let k = 0; k < 8; k++) {
    const x = W * 2 + 34 + k * 63, long = 330 + rand(k, 2) * 150, tone = CLOTHES[(k * 3 + 1) % 10]
    g.fillStyle = '#555'; g.fillRect(x - 1, 0, 3, 24)
    g.fillStyle = tone; g.beginPath(); g.moveTo(x - 9, 18); g.lineTo(x + 9, 18); g.lineTo(x + 30, 46); g.lineTo(x + 25, 130); g.lineTo(x + 29, long); g.lineTo(x - 29, long); g.lineTo(x - 25, 130); g.lineTo(x - 30, 46); g.fill()
    for (let f = 0; f < 5; f++) { g.fillStyle = f % 2 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.2)'; g.fillRect(x - 22 + f * 10, 60, 4, long - 66) }
    g.fillStyle = 'rgba(255,225,150,0.75)'; g.fillRect(x - 28, long - 16, 56, 6); for (let d = 0; d < 5; d++) g.fillRect(x - 18 + d * 9, 90 + (d % 2) * 20, 5, 5)
  }
  for (let k = 0; k < 7; k++) { const x = W * 3 + 5 + k * 73; g.fillStyle = CLOTHES[(k * 2 + 1) % 10]; g.fillRect(x, 0, 64, 300 + rand(k, 8) * 170); g.fillStyle = 'rgba(255,240,200,0.6)'; for (let s = 0; s < 4; s++) g.fillRect(x, 40 + s * 62, 64, 6); for (let f = 0; f < 4; f++) { g.fillStyle = 'rgba(0,0,0,0.16)'; g.fillRect(x + 8 + f * 16, 0, 5, 460) } }
  return texture(canvas)
}

/** Metres of street in one repeat of `slabs`: along it, and across it */
export const SLAB_REPEAT: [number, number] = [5.4, 3.7]
/** Long narrow paving stones in staggered courses, each its own grey or buff, chipped, with open joints. */
export function slabs() {
  const W = 2048, H = 1536, ROWS = 12, h = H / ROWS
  const [colour, g] = canvasOf(W, H), [lean, n] = canvasOf(W, H)
  g.fillStyle = '#3a342d'; g.fillRect(0, 0, W, H); n.fillStyle = '#8080ff'; n.fillRect(0, 0, W, H)
  const TONES = [[142, 131, 117], [124, 118, 110], [156, 141, 121], [113, 110, 106], [148, 128, 108], [131, 119, 104]]
  for (let row = 0; row < ROWS; row++) {
    // Stones of a course add up to the whole width, so that the picture joins up with itself.
    const cuts = Array.from({ length: 5 }, (_, k) => 0.75 + rand(row * 7 + k, 1) * 0.6), sum = cuts.reduce((a, b) => a + b, 0)
    let x = -rand(row, 2) * W * 0.2
    const start = x
    for (let k = 0; x < W; k++) {
      const c = k % 5, id = row * 9 + c, w = (cuts[c] / sum) * W, y = row * h, t = TONES[Math.floor(rand(id, 3) * 6)], light = 0.88 + rand(id, 4) * 0.22
      const gap = 2 + rand(id, 5) * 2.5, X = x + gap, Y = y + gap, w1 = w - gap * 2, h1 = h - gap * 2
      g.fillStyle = `rgb(${t.map((v) => Math.min(255, Math.round(v * light))).join()})`
      g.beginPath(); g.moveTo(X + 6 * rand(id, 6), Y); g.lineTo(X + w1 - 7 * rand(id, 7), Y + 2 * rand(id, 8)); g.lineTo(X + w1, Y + h1 - 6 * rand(id, 9)); g.lineTo(X + 5 * rand(id, 10), Y + h1); g.fill()
      g.save(); g.clip()
      for (let i = 0; i < 9; i++) { const a = X + rand(id, 20 + i) * w1, b = Y + rand(id, 40 + i) * h1, r = 30 + rand(id, 60 + i) * 90, f = g.createRadialGradient(a, b, 0, a, b, r); f.addColorStop(0, rand(id, 80 + i) < 0.5 ? 'rgba(74,62,48,0.2)' : 'rgba(255,246,228,0.17)'); f.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = f; g.fillRect(a - r, b - r, r * 2, r * 2) }
      for (let i = 0; i < 260; i++) { g.fillStyle = rand(id, 100 + i) < 0.5 ? 'rgba(40,34,28,0.2)' : 'rgba(255,250,238,0.17)'; g.fillRect(X + rand(id, 400 + i) * w1, Y + rand(id, 700 + i) * h1, 1 + rand(i, 2) * 3, 1 + rand(i, 3) * 2) }
      // Tooling marks along the stone, and now and then a crack.
      g.strokeStyle = 'rgba(50,42,34,0.14)'; g.lineWidth = 1.5
      for (let i = 0; i < 7; i++) { const b = Y + rand(id, 200 + i) * h1; g.beginPath(); g.moveTo(X + rand(id, 220 + i) * w1 * 0.6, b); g.lineTo(X + w1 * (0.5 + rand(id, 240 + i) * 0.5), b + (rand(id, 260 + i) - 0.5) * 14); g.stroke() }
      if (rand(id, 11) < 0.16) { g.strokeStyle = 'rgba(35,28,22,0.6)'; g.lineWidth = 2; g.beginPath(); let a = X + w1 * (0.3 + rand(id, 12) * 0.4); g.moveTo(a, Y); for (let s = 1; s <= 5; s++) { a += (rand(id, 12 + s) - 0.5) * 26; g.lineTo(a, Y + (h1 * s) / 5) } g.stroke() }
      g.restore()
      for (const [a, b, c1, d, tint] of [[X, Y, 6, h1, '#5080f0'], [X + w1 - 6, Y, 6, h1, '#b080f0'], [X, Y, w1, 6, '#80b0f0'], [X, Y + h1 - 6, w1, 6, '#8050f0']] as const) { n.fillStyle = tint; n.fillRect(a, b, c1, d) }
      x += w
      if (x - start > W * 1.25) break
    }
  }
  return { map: texture(colour, { repeat: true }), normalMap: texture(lean, { repeat: true, colour: false }) }
}

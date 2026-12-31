// What modern Kathmandu is faced with: curtain-wall glass, cladding panels, and the painted name
// boards of the malls, the Bhat-Bhateni stores and the parliament. All drawn here; no logo is copied.
import busparks from './busparks.json'
import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

/** Name boards, each eight times as wide as high. */
export const PLATES = ['bbsm', 'bhatbhateni', 'BOUDHA', 'MAHARAJGUNJ', 'KOTESHWOR', 'TANGAL', 'TOKHA', 'ANAMNAGAR', 'KALANKI', 'BALAJU', 'UWTC', 'PATAN', 'SATDOBATO', 'SANAGAUN', 'BHAKTAPUR',
  'LABIM MALL', 'EYEPLEX MALL', 'CIVIL MALL', 'CITY CENTRE', 'CITY SQUARE MALL', 'parliament', 'parliament-en', 'entrance', 'parking', 'cinema', 'height', 'welcome', 'foodcourt',
  // The bus parks (busparks.ts)
  'gongabu', 'sundhara', 'lagankhel', 'bagbazar', 'tinkune', 'greenline', 'bhaktapur', 'balkumari', 'chabahil', 'jorpati', 'kirtipur', 'swayambhu', 'ticket', 'waiting', 'east', 'west',
  // Painted numbers for the bays, and the lines of a timetable
  'digits', 'times', 'line-0', 'line-1', 'line-2', 'line-3'] as const
export type Plate = typeof PLATES[number]
/** Square pictures: the store's gold badge, posters, and the parking sign. */
export const SQUARES = ['badge', 'groceries', 'fashion', 'kitchen', 'toys', 'dashain', 'p', 'film'] as const
export type Square = typeof SQUARES[number]
const W = 2048, ROW = 128, ROWS = PLATES.length / 2, BIG = 256, H = ROWS * ROW + BIG

/** Where a picture is on the sheet: u0, v0, u1, v1. */
export function platePlace(id: Plate | Square): [number, number, number, number] {
  const p = PLATES.indexOf(id as Plate), q = SQUARES.indexOf(id as Square)
  const [x, y, w, h] = p >= 0 ? [(p % 2) * 1024, (p >> 1) * ROW, 1024, ROW] : [q * BIG, ROWS * ROW, BIG, BIG]
  return [(x + 1) / W, 1 - (y + h - 1) / H, (x + w - 1) / W, 1 - (y + 1) / H]
}

function sheet(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas')
  canvas.width = w; canvas.height = h
  return [canvas, canvas.getContext('2d')!]
}
const texture = (canvas: HTMLCanvasElement, colour: boolean, repeat = true) => {
  const t = new CanvasTexture(canvas)
  if (colour) t.colorSpace = SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping
  t.anisotropy = 8
  return t
}
const chance = (n: number) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s) }

/** Twelve metres of glass in panes of a metre and a half: colours, how rough, and the rooms lit at night. */
export function glazing() {
  const S = 1024, P = S / 8, [a, g] = sheet(S, S), [b, r] = sheet(S, S), [c, e] = sheet(S, S)
  r.fillStyle = '#00a060'; r.fillRect(0, 0, S, S); e.fillStyle = '#000000'; e.fillRect(0, 0, S, S)
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) {
    const x = i * P, y = j * P, k = chance(i * 9 + j * 71), tone = 178 + k * 60
    const fall = g.createLinearGradient(x, y, x, y + P)
    fall.addColorStop(0, `rgb(${tone},${tone},${tone})`); fall.addColorStop(1, `rgb(${tone * 0.82},${tone * 0.84},${tone * 0.86})`)
    g.fillStyle = fall; g.fillRect(x, y, P, P)
    // Blinds and stock seen dimly behind some panes.
    if (k > 0.72) { g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(x, y, P, P * (0.2 + chance(i + j * 5) * 0.5)) }
    r.fillStyle = '#0014a8'; r.fillRect(x + 4, y + 4, P - 8, P - 8)
    if (chance(i * 31 + j * 17) < 0.5) { const w = chance(i * 3 + j) * 60; e.fillStyle = `rgb(255,${196 + w},${130 + w * 1.6})`; e.globalAlpha = 0.45 + k * 0.5; e.fillRect(x + 5, y + 5, P - 10, P - 10); e.globalAlpha = 1 }
  }
  g.fillStyle = '#3d454c'
  for (let i = 0; i <= 8; i++) { g.fillRect(i * P - 4, 0, 8, S); g.fillRect(0, i * P - (i % 2 ? 3 : 6), S, i % 2 ? 6 : 12) }
  return [texture(a, true), texture(b, false), texture(c, true)] as const
}

/** Six metres of cladding panels, a metre and a half by three quarters, with their dark joints and faint streaks. */
export function panels() {
  const S = 1024, [a, g] = sheet(S, S)
  for (let j = 0; j < 8; j++) for (let i = 0; i < 4; i++) { const t = 236 + chance(i * 7 + j * 13) * 16; g.fillStyle = `rgb(${t},${t},${t - 2})`; g.fillRect(i * 256, j * 128, 256, 128) }
  for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(90,86,76,${0.02 + chance(i) * 0.05})`; g.fillRect(chance(i + 90) * S, Math.floor(chance(i + 40) * 8) * 128, 2 + chance(i + 7) * 9, 40 + chance(i + 3) * 88) }
  g.fillStyle = '#8f9498'
  for (let i = 0; i <= 4; i++) g.fillRect(i * 256 - 1.5, 0, 3, S)
  for (let j = 0; j <= 8; j++) g.fillRect(0, j * 128 - 1.5, S, 3)
  return texture(a, true)
}

const DEVA = '"Kohinoor Devanagari", "Nirmala UI", "Noto Sans Devanagari", Mangal, system-ui'
export function plates() {
  const [canvas, g] = sheet(W, H)
  g.textAlign = 'center'; g.textBaseline = 'middle'
  const text = (s: string, x: number, y: number, size: number, ink: string, max: number, font = 'Arial, system-ui') => { g.fillStyle = ink; g.font = `bold ${size}px ${font}`; g.fillText(s, x, y, max) }
  PLATES.forEach((id, n) => {
    const x = (n % 2) * 1024, y = (n >> 1) * ROW, back = (c: string) => { g.fillStyle = c; g.fillRect(x, y, 1024, ROW) }, m = x + 512, c = y + 66
    const edge = (colour: string, w: number) => { g.strokeStyle = colour; g.lineWidth = w; g.strokeRect(x + w / 2 + 2, y + w / 2 + 2, 1020 - w, ROW - 4 - w) }
    if (id === 'bbsm') { back('#f6f5f0'); text('BHAT-BHATENI', m, y + 46, 66, '#b5171f', 960); text('SUPERMARKET & DEPARTMENTAL STORE', m, y + 101, 36, '#1d3f86', 960) }
    else if (id === 'bhatbhateni') { back('#b5171f'); text('भाटभटेनी सुपरमार्केट', m, c, 78, '#ffffff', 960, DEVA) }
    else if (n < 15) { back('#1f4f8f'); text(`BHAT-BHATENI SUPER STORE · ${id}`, m, c, 60, '#ffffff', 980) }
    else if (id === 'LABIM MALL') { back('#5b2f1c'); text('LABIM MALL', m, c, 92, '#f7efe0', 900, 'Georgia, serif') }
    else if (id === 'EYEPLEX MALL') { back('#17181c'); edge('#c81e24', 10); text('EYEPLEX MALL', m, c, 82, '#ffffff', 900) }
    else if (id === 'CIVIL MALL') { back('#c4161c'); text('CIVIL MALL', m, c, 96, '#ffffff', 900) }
    else if (id === 'CITY CENTRE') { back('#12324f'); text('CITY CENTRE', m, c, 90, '#f4d27a', 900) }
    else if (id === 'CITY SQUARE MALL') { back('#f1f1ee'); text('CITY SQUARE MALL', m, c, 82, '#a3182b', 930) }
    else if (id === 'parliament') { back('#7a2c1c'); edge('#d9ab45', 6); text('संघीय संसद भवन', m, c, 84, '#f3cf6b', 900, DEVA) }
    else if (id === 'parliament-en') { back('#7a2c1c'); edge('#d9ab45', 6); text('FEDERAL PARLIAMENT OF NEPAL', m, c, 56, '#f3cf6b', 930, 'Georgia, serif') }
    else if (id === 'entrance') { back('#1d6a45'); text('प्रवेश  ENTRANCE', m, c, 74, '#ffffff', 900, DEVA) }
    else if (id === 'parking') { back('#1f56a8'); text('P  पार्किङ  PARKING', m, c, 74, '#ffffff', 900, DEVA) }
    else if (id === 'cinema') { back('#15161a'); text('CINEMAS', m, c, 88, '#f4b51d', 900) }
    else if (id === 'height') { for (let k = -1; k < 17; k++) { g.save(); g.beginPath(); g.rect(x, y, 1024, ROW); g.clip(); g.fillStyle = k % 2 ? '#18181a' : '#f2c21a'; g.beginPath(); g.moveTo(x + k * 64, y + ROW); g.lineTo(x + k * 64 + 64, y + ROW); g.lineTo(x + k * 64 + 128, y); g.lineTo(x + k * 64 + 64, y); g.fill(); g.restore() } }
    else if (id === 'welcome') { back('#c8551b'); text('स्वागतम्  WELCOME', m, c, 74, '#fff8ec', 900, DEVA) }
    else if (id === 'ticket') { back('#f2c21a'); text('टिकट काउन्टर  TICKET COUNTER', m, c, 60, '#1c1c1e', 960, DEVA) }
    else if (id === 'waiting') { back('#1d6a45'); text('प्रतीक्षालय  WAITING AREA', m, c, 64, '#ffffff', 960, DEVA) }
    else if (id === 'east') { back('#f4f2ea'); edge('#b5171f', 6); text('काठमाडौं – नारायणगढ – हेटौंडा – काकडभिट्टा', m, c, 48, '#b5171f', 960, DEVA) }
    else if (id === 'west') { back('#f4f2ea'); edge('#1f4f8f', 6); text('काठमाडौं – मुग्लिङ – पोखरा – बुटवल', m, c, 52, '#1f4f8f', 960, DEVA) }
    else if (id === 'digits') { back('#f2c21a'); for (let k = 0; k < 10; k++) text('०१२३४५६७८९'[k], x + (k + 0.5) * 102.4, c, 96, '#1c1c1e', 90, DEVA) }
    else if (id === 'times') { back('#1f4f8f'); text('समय तालिका  TIME TABLE', m, c, 66, '#ffffff', 960, DEVA) }
    else if (id.startsWith('line-')) { const k = Number(id.slice(5)); back(k % 2 ? '#fbf8ee' : '#e9ecf0'); g.fillStyle = '#9aa4b0'; for (const u of [470, 740]) g.fillRect(x + u, y, 4, ROW); text(['पोखरा', 'चितवन', 'बिरगञ्ज', 'जनकपुर'][k], x + 235, c, 62, '#b5171f', 430, DEVA); text(['७:००', '८:३०', '६:१५', '१७:४५'][k], x + 606, c, 58, '#1c1c1e', 240, DEVA); text(['रु ८००', 'रु ६००', 'रु ९५०', 'रु १२००'][k], x + 884, c, 56, '#1f4f8f', 250, DEVA) }
    else if (n >= 28) { const park = busparks.find((b) => b.id === id); back('#1f4f8f'); edge('#ffffff', 4); text(park?.np ?? '', m, y + 46, 58, '#ffffff', 960, DEVA); text(park?.en ?? '', m, y + 101, 34, '#f4d27a', 960) }
    else { back('#2c6a45'); text('FOOD COURT  ·  फुड कोर्ट', m, c, 66, '#fdf4cf', 900, DEVA) }
  })
  SQUARES.forEach((id, n) => {
    const x = n * BIG, y = ROWS * ROW, m = x + 128
    const back = (a: string, b: string) => { const f = g.createLinearGradient(x, y, x + BIG, y + BIG); f.addColorStop(0, a); f.addColorStop(1, b); g.fillStyle = f; g.fillRect(x, y, BIG, BIG) }
    const disc = (cx: number, cy: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x + cx, y + cy, r, 0, 7); g.fill() }
    if (id === 'badge') { back('#f7f6f2', '#efeee8'); disc(128, 122, 104, '#b98a24'); disc(128, 122, 94, '#f7f6f2'); disc(128, 122, 86, '#c99a30'); text('BBSM', m, y + 112, 56, '#ffffff', 150, 'Georgia, serif'); text('ESTD. 1984 A.D.', m, y + 154, 17, '#ffffff', 140) }
    else if (id === 'p') { back('#1f56a8', '#1f56a8'); text('P', m, y + 134, 210, '#ffffff', 220) }
    else if (id === 'groceries') { back('#2f8a48', '#1c5c30'); for (let k = 0; k < 16; k++) disc(30 + (k % 8) * 28, 150 + (k >> 3) * 34, 17, ['#d8322a', '#f2b01e', '#8cc63f', '#e8702a'][(k * 3) % 4]); text('ताजा FRESH', m, y + 66, 46, '#ffffff', 230, DEVA); text('every day', m, y + 232, 26, '#f6f0c8', 200) }
    else if (id === 'fashion') { back('#d9486e', '#6c2a7a'); g.fillStyle = '#ffe9d2'; g.beginPath(); g.moveTo(x + 104, y + 96); g.lineTo(x + 152, y + 96); g.lineTo(x + 190, y + 214); g.lineTo(x + 66, y + 214); g.fill(); disc(128, 72, 22, '#ffe9d2'); text('FASHION', m, y + 26, 32, '#ffffff', 220) }
    else if (id === 'kitchen') { back('#f0ead8', '#d8c8a0'); g.fillStyle = '#b5171f'; g.fillRect(x + 62, y + 112, 132, 70); g.fillRect(x + 190, y + 128, 44, 12); g.fillStyle = '#3a3c40'; g.fillRect(x + 54, y + 100, 148, 14); text('KITCHEN & HOME', m, y + 44, 27, '#5b2f1c', 230); text('20% छुट', m, y + 220, 38, '#b5171f', 220, DEVA) }
    else if (id === 'toys') { back('#ffd23c', '#f28c1e'); disc(84, 150, 44, '#d8322a'); disc(172, 150, 44, '#1f56a8'); disc(128, 96, 40, '#2f8a48'); text('TOYS · खेलौना', m, y + 224, 32, '#3a1c10', 230, DEVA) }
    else if (id === 'dashain') { back('#a3182b', '#6c0f1c'); for (let k = 0; k < 12; k++) disc(128 + Math.cos(k * 0.5236) * 62, 146 + Math.sin(k * 0.5236) * 62, 18, k % 2 ? '#f2b01e' : '#f08a1e'); text('महा सेल', m, y + 146, 40, '#ffffff', 110, DEVA); text('GRAND SALE', m, y + 40, 34, '#ffe08a', 230) }
    else { back('#1b1c22', '#3b2a52'); disc(128, 116, 58, '#e8e4da'); disc(128, 116, 12, '#1b1c22'); for (let k = 0; k < 5; k++) disc(128 + Math.cos(k * 1.257) * 34, 116 + Math.sin(k * 1.257) * 34, 13, '#1b1c22'); text('NOW SHOWING', m, y + 222, 28, '#f4b51d', 230) }
  })
  return texture(canvas, true, false)
}

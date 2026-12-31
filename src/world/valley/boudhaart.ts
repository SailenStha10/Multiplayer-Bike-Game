// Everything painted at Boudhanath, on one sheet drawn by the game: signs over the shops, the rooms
// seen through their doors, windows, scroll paintings, the eight lucky signs, painted beams, prayer
// wheels, clouds and a wall painting. scripts/blender/boudha.py (ART) says where each lies, in
// sixty-fourths of the sheet from its lower left corner. The shop names are made up.
import { CanvasTexture, SRGBColorSpace } from 'three'

type G = CanvasRenderingContext2D
const rand = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
const TAU = Math.PI * 2

const NAMES: [string, string][] = [
  ['LOTUS THANGKA ART', 'थाङ्का'], ['HIMALAYA SINGING BOWL', 'सिंगिङ बाउल'], ['STUPA HANDICRAFT', 'हस्तकला'], ['SNOW LION CAFE', 'क्याफे'],
  ['PADMA BOOKS & INCENSE', 'धूप'], ['MANDALA GALLERY', 'मण्डल'], ['TASHI JEWELLERS', 'गहना'], ['YAK WOOL SHAWLS', 'पश्मिना'],
  ['KORA VIEW RESTAURANT', 'रेस्टुरेन्ट'], ['DHARMA STATUE HOUSE', 'मूर्ति'], ['TURQUOISE & CORAL', 'मूंगा'], ['WHITE CONCH CRAFTS', 'शंख'],
  ['GOLDEN FISH THUKPA', 'थुक्पा'], ['PRAYER FLAG CENTRE', 'लुङ्दर'], ['BODHI TREE CURIO', 'क्युरियो'], ['JUNIPER INCENSE', 'धूपी'],
  ['ROOFTOP GARDEN CAFE', 'छाना क्याफे'], ['MANI WHEEL SOUVENIRS', 'उपहार'], ['TIBETAN CARPETS', 'गलैंचा'], ['LAMA DRESS TAILOR', 'टेलर्स'],
  ['EVEREST MASKS', 'मुखुण्डो'], ['BUTTER LAMP STORE', 'बत्ती'], ['VALLEY MONEY CHANGER', 'सटही'], ['EIGHT SIGNS SILVER', 'चाँदी'],
]
const BOARDS: [string, string][] = [['#7c1f1f', '#f4d988'], ['#1f3f6d', '#f4efe0'], ['#e9dfc4', '#7a221c'], ['#214b36', '#f1dc94'], ['#d9a52c', '#4b1712'], ['#2a2422', '#e6b54c'], ['#a8432a', '#fff3d6'], ['#5b3a24', '#f0d9a6']]
const BRIGHT = ['#b8303a', '#e0a81e', '#2f6fae', '#7d3f98', '#3c8d76', '#d9812b', '#e6dfcf', '#8e2430', '#2b4a78', '#c46a86']

function ball(g: G, x: number, y: number, r: number, tone: string) {
  const f = g.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r)
  f.addColorStop(0, 'rgba(255,255,255,0.5)'); f.addColorStop(0.4, 'rgba(255,255,255,0)'); f.addColorStop(1, 'rgba(0,0,0,0.5)')
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = tone; g.fill(); g.fillStyle = f; g.fill()
}

function sign(g: G, k: number) {
  const [name, below] = NAMES[k], [ground, ink] = BOARDS[(k * 5 + Math.floor(k / 4)) % 8]
  g.fillStyle = ground; g.fillRect(0, 0, 256, 64)
  g.strokeStyle = ink; g.lineWidth = 1.5; g.strokeRect(4, 4, 248, 56)
  const round = k % 3 !== 1
  if (round) { ball(g, 28, 32, 18, BRIGHT[k % 10]); g.strokeStyle = ink; g.beginPath(); g.arc(28, 32, 12, 0, TAU); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; g.beginPath(); g.moveTo(28 - Math.cos(a) * 12, 32 - Math.sin(a) * 12); g.lineTo(28 + Math.cos(a) * 12, 32 + Math.sin(a) * 12); g.stroke() } }
  g.fillStyle = ink; g.textAlign = 'center'; g.textBaseline = 'middle'
  const mid = round ? 150 : 128, wide = round ? 196 : 238
  g.font = 'bold 21px Georgia, serif'; g.fillText(name, mid, 24, wide)
  g.font = '17px "Nirmala UI", "Noto Sans Devanagari", sans-serif'; g.fillText(below, mid, 47, wide)
}

function thangka(g: G, k: number) {
  const silk = ['#7a2230', '#2a4470', '#6b4a1e', '#5a2a55', '#24523f', '#8a5a1c', '#742a1a', '#33406a'][k]
  g.fillStyle = silk; g.fillRect(0, 0, 128, 192)
  for (let i = 0; i < 60; i++) { g.fillStyle = 'rgba(235,190,90,0.35)'; g.fillRect(rand(i, k) * 126, rand(k, i) * 190, 2.5, 2.5) }
  g.fillStyle = '#d9a93c'; g.fillRect(17, 21, 94, 142)
  g.fillStyle = '#8c1f26'; g.fillRect(19, 23, 90, 138)
  const sky = g.createLinearGradient(0, 26, 0, 158)
  sky.addColorStop(0, '#24467e'); sky.addColorStop(0.55, '#7aa9b8'); sky.addColorStop(0.7, '#3f7a4a'); sky.addColorStop(1, '#255036')
  g.fillStyle = k === 3 || k === 6 ? '#191614' : sky; g.fillRect(22, 26, 84, 132)
  if (k % 4 === 1) { // a mandala
    g.fillStyle = '#c8b073'; g.fillRect(22, 26, 84, 132)
    for (const [r, tone] of [[40, '#a8322a'], [36, '#2c5a92'], [32, '#e2bb4a'], [28, '#2f7a56']] as const) { g.fillStyle = tone; g.beginPath(); g.arc(64, 92, r, 0, TAU); g.fill() }
    for (const [r, tone] of [[22, '#b8362c'], [17, '#e8d9a8'], [13, '#2c5a92'], [8, '#e2bb4a']] as const) { g.fillStyle = tone; g.fillRect(64 - r, 92 - r, r * 2, r * 2) }
    g.strokeStyle = '#f0dc9a'; g.lineWidth = 1; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(42, 92 + 22 * s); g.lineTo(86, 92 - 22 * s); g.stroke() }
    ball(g, 64, 92, 5, '#b8362c')
  } else {
    const skin = ['#d9a440', '', '#f0ead8', '#24518a', '#3f8a5a', '', '#b83a2c', '#d9a440'][k] || '#d9a440'
    g.fillStyle = k === 3 ? '#a8401c' : '#e8d28a'; g.beginPath(); g.arc(64, 84, 32, 0, TAU); g.fill()
    g.fillStyle = k === 3 ? '#d9701c' : '#2f6f62'; g.beginPath(); g.arc(64, 84, 27, 0, TAU); g.fill()
    g.fillStyle = '#c8475a'; for (let i = 0; i < 9; i++) { g.beginPath(); g.ellipse(36 + i * 7, 126, 5, 8, 0, 0, TAU); g.fill() }
    g.fillStyle = '#a8322a'; g.beginPath(); g.ellipse(64, 116, 30, 11, 0, 0, TAU); g.fill()
    g.beginPath(); g.moveTo(46, 84); g.quadraticCurveTo(64, 74, 82, 84); g.lineTo(76, 114); g.lineTo(52, 114); g.fill()
    g.fillStyle = skin; g.beginPath(); g.ellipse(68, 94, 9, 16, 0.3, 0, TAU); g.fill()
    ball(g, 64, 66, 9, skin); g.fillStyle = '#1c2a50'; g.beginPath(); g.arc(64, 60, 8, Math.PI, TAU); g.fill(); g.beginPath(); g.arc(64, 53, 4, 0, TAU); g.fill()
    for (const [x, y] of [[34, 40], [94, 40], [34, 146], [94, 146], [64, 146]]) { g.fillStyle = '#e8d28a'; g.beginPath(); g.arc(x, y, 8, 0, TAU); g.fill(); ball(g, x, y, 5, BRIGHT[(x + y + k) % 10]) }
  }
  g.fillStyle = '#4a2c18'; g.fillRect(4, 0, 120, 7); g.fillRect(0, 182, 128, 8); g.fillStyle = '#d9a93c'; g.fillRect(0, 182, 6, 8); g.fillRect(122, 182, 6, 8)
}

/** The eight lucky signs, in gilt relief on maroon. */
function roundel(g: G, k: number) {
  g.fillStyle = '#6b2422'; g.fillRect(0, 0, 128, 128)
  const gold = g.createLinearGradient(20, 10, 100, 118); gold.addColorStop(0, '#f6dc84'); gold.addColorStop(0.5, '#d29c32'); gold.addColorStop(1, '#8f6018')
  g.strokeStyle = g.fillStyle = gold; g.lineWidth = 5; g.lineJoin = g.lineCap = 'round'
  g.shadowColor = 'rgba(20,0,0,0.7)'; g.shadowBlur = 5; g.shadowOffsetX = 2; g.shadowOffsetY = 3
  g.lineWidth = 4; g.beginPath(); g.arc(64, 64, 57, 0, TAU); g.stroke(); g.lineWidth = 5
  const line = (...p: number[]) => { g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke() }
  if (k === 0) { g.beginPath(); g.arc(64, 58, 34, Math.PI, TAU); g.closePath(); g.fill(); for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(37 + i * 13.5, 60, 6, 0, Math.PI); g.fill() } line(64, 24, 64, 104) }
  if (k === 1) for (const s of [-1, 1]) { g.save(); g.translate(64 + s * 15, 64); g.rotate(s * 0.35); g.beginPath(); g.ellipse(0, -6, 11, 30, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(0, 18); g.lineTo(-13, 38); g.lineTo(13, 38); g.fill(); g.restore() }
  if (k === 2) { g.beginPath(); g.ellipse(64, 72, 27, 25, 0, 0, TAU); g.fill(); g.fillRect(52, 34, 24, 18); g.fillRect(44, 30, 40, 7); g.fillRect(48, 94, 32, 9); ball(g, 64, 23, 7, '#e8b84a') }
  if (k === 3) for (let i = -3; i <= 3; i++) { g.save(); g.translate(64, 88); g.rotate(i * 0.42); g.beginPath(); g.ellipse(0, -30, 9, 28, 0, 0, TAU); g.fill(); g.lineWidth = 1.5; g.strokeStyle = '#6b2422'; g.stroke(); g.restore() }
  if (k === 4) { g.beginPath(); g.moveTo(40, 34); g.bezierCurveTo(98, 14, 108, 78, 64, 106); g.bezierCurveTo(66, 84, 30, 72, 40, 34); g.fill(); g.strokeStyle = '#6b2422'; g.lineWidth = 3; g.beginPath(); g.arc(68, 48, 15, 0.4, 5); g.stroke() }
  if (k === 5) { g.lineWidth = 6; for (const o of [-20, 0, 20]) { line(64 + o - 28, 64 - o * 0 - 28 + Math.abs(o) * 0, 64 + o + 28 - Math.abs(o), 92 - Math.abs(o)); line(64 + o + 28, 36, 64 + o - 28 + Math.abs(o), 92 - Math.abs(o)) } line(64, 24, 104, 64, 64, 104, 24, 64, 64, 24) }
  if (k === 6) { for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(44 - i * 1.5, 38 + i * 16); g.lineTo(84 + i * 1.5, 38 + i * 16); g.lineTo(88 + i * 1.5, 50 + i * 16); g.lineTo(40 - i * 1.5, 50 + i * 16); g.fill() } line(64, 20, 64, 108); g.beginPath(); g.arc(64, 34, 15, Math.PI, TAU); g.fill() }
  if (k === 7) { g.lineWidth = 7; g.beginPath(); g.arc(64, 64, 34, 0, TAU); g.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4; line(64 - Math.cos(a) * 44, 64 - Math.sin(a) * 44, 64 + Math.cos(a) * 44, 64 + Math.sin(a) * 44) } ball(g, 64, 64, 11, '#e8b84a') }
}

function cornice(g: G) {
  g.fillStyle = '#7a2420'; g.fillRect(0, 0, 1024, 64)
  for (let i = 0; i < 32; i++) {
    const x = i * 32
    g.fillStyle = ['#2c5c94', '#2f7a58', '#b8402c', '#d09a2e'][i % 4]; g.fillRect(x + 2, 3, 28, 26)
    g.fillStyle = '#ecdcae'; g.beginPath(); g.arc(x + 16, 16, 8, 0, TAU); g.fill()
    g.fillStyle = ['#b8303a', '#d09a2e', '#2c5c94', '#7a2420'][i % 4]; for (let p = 0; p < 6; p++) { g.beginPath(); g.arc(x + 16 + Math.cos(p * TAU / 6) * 5, 16 + Math.sin(p * TAU / 6) * 5, 2.6, 0, TAU); g.fill() }
    g.fillStyle = '#d9aa3e'; g.fillRect(x, 30, 32, 4)
    for (const [r, tone] of [[14, '#e8d9b0'], [11, ['#2f6fae', '#3c8d76', '#c4462e'][i % 3]], [7, '#e8b84a'], [3, '#7a2420']] as const) { g.fillStyle = tone; g.beginPath(); g.arc(x + 16, 36, r, 0, Math.PI); g.fill() }
  }
  g.fillStyle = '#d9aa3e'; g.fillRect(0, 54, 1024, 3); g.fillStyle = '#1f3d5c'; g.fillRect(0, 57, 1024, 7)
}

const MANI = 'ༀམཎིཔདྨེཧཱུྃ'
function wheels(g: G) {
  g.fillStyle = '#4a1c18'; g.fillRect(0, 0, 1024, 64)
  for (let i = 0; i < 20; i++) {
    const x = i * 51.2, f = g.createLinearGradient(x + 6, 0, x + 45, 0)
    f.addColorStop(0, '#5a3a12'); f.addColorStop(0.35, '#f0c65a'); f.addColorStop(0.6, '#c8902c'); f.addColorStop(1, '#4a2c0c')
    g.fillStyle = f; g.fillRect(x + 6, 8, 39, 48); g.fillStyle = 'rgba(80,20,10,0.8)'; g.fillRect(x + 6, 15, 39, 2.5); g.fillRect(x + 6, 47, 39, 2.5)
    g.font = 'bold 18px "Microsoft Himalaya", "Noto Serif Tibetan", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('མཎི', x + 25.6, 33, 34)
    g.fillStyle = '#8c5a2c'; g.fillRect(x - 3, 0, 6, 64)
  }
  g.fillStyle = '#7a2c22'; g.fillRect(0, 0, 1024, 5); g.fillRect(0, 59, 1024, 5)
}

function mantra(g: G) {
  g.fillStyle = '#8f2422'; g.fillRect(0, 0, 1024, 64)
  g.fillStyle = '#e2b244'; g.fillRect(0, 3, 1024, 4); g.fillRect(0, 57, 1024, 4)
  g.font = 'bold 54px "Microsoft Himalaya", "Noto Serif Tibetan", serif'; g.textAlign = 'center'; g.textBaseline = 'middle'
  for (let i = 0; i < 5; i++) g.fillText(MANI, 102 + i * 204.8, 34, 186)
}

function clouds(g: G) {
  const f = g.createLinearGradient(0, 0, 0, 128); f.addColorStop(0, '#1f4f86'); f.addColorStop(1, '#5f9cb4'); g.fillStyle = f; g.fillRect(0, 0, 1024, 128)
  const tones = ['#e8dfcc', '#c86a6a', '#5fa08a', '#e0b45a', '#b8d0d8']
  for (let i = 0; i < 46; i++) {
    const x = rand(i, 1) * 1024, y = 12 + rand(i, 2) * 112, r = 9 + rand(i, 3) * 13
    for (const [k, tone] of [[1, '#fbf4e2'], [0.8, tones[i % 5]], [0.45, '#fbf4e2'], [0.3, tones[(i + 1) % 5]]] as const) { g.fillStyle = tone; for (const [dx, dy] of [[0, 0], [-1.1, 0.35], [1.1, 0.35]]) { g.beginPath(); g.arc(x + dx * r, y + dy * r, r * k, 0, TAU); g.fill() } }
  }
  for (const s of [-1, 1]) { // a dragon either side of a jewel
    g.lineCap = 'round'
    for (const [w, tone] of [[20, '#7a4a10'], [16, '#e2ae38'], [6, '#f7dd86']] as const) { g.strokeStyle = tone; g.lineWidth = w; g.beginPath(); g.moveTo(512 + s * 60, 58); for (let i = 1; i < 40; i++) g.lineTo(512 + s * (60 + i * 8.5), 62 + Math.sin(i * 0.42) * (22 + i * 0.3)); g.stroke() }
    ball(g, 512 + s * 56, 54, 17, '#e2ae38'); g.fillStyle = '#b8302a'; g.beginPath(); g.ellipse(512 + s * 42, 62, 11, 4, 0, 0, TAU); g.fill(); g.fillStyle = '#17100c'; g.beginPath(); g.arc(512 + s * 52, 48, 3, 0, TAU); g.fill()
  }
  ball(g, 512, 54, 15, '#d8402c'); g.fillStyle = '#d9aa3e'; g.fillRect(0, 0, 1024, 5)
}

function shop(g: G, k: number) {
  const f = g.createRadialGradient(128, 70, 10, 128, 120, 190)
  f.addColorStop(0, '#c79a5e'); f.addColorStop(0.5, '#7a5432'); f.addColorStop(1, '#24170f'); g.fillStyle = f; g.fillRect(0, 0, 256, 256)
  const shelf = (y: number) => { g.fillStyle = '#5b3c22'; g.fillRect(8, y, 240, 5); g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(8, y + 5, 240, 5) }
  const small = (x: number, y: number, s: number, n: number) => { g.save(); g.beginPath(); g.rect(x, y, 128 * s, 192 * s); g.clip(); g.translate(x, y); g.scale(s, s); thangka(g, n % 8); g.restore() }
  if (k === 0 || k === 5) { for (let i = 0; i < 4; i++) small(10 + i * 60, 18, 0.43, i + k); for (let i = 0; i < 4; i++) small(10 + i * 60, 112, 0.43, i * 3 + k + 1); g.fillStyle = '#4a2f1c'; g.fillRect(0, 206, 256, 50); for (let i = 0; i < 9; i++) { g.fillStyle = '#e4d6b4'; g.fillRect(12 + i * 27, 194, 22, 14) } }
  if (k === 1 || k === 6) { for (let r = 0; r < 5; r++) { const y = 56 + r * 45; shelf(y); for (let i = 0; i < 9 - (r % 2); i++) { const x = 22 + i * 27, q = 7 + rand(i, r + k) * 7; if (k === 1) { const tone = ['#b98a3a', '#8c6428', '#d2a850'][(i + r) % 3]; g.fillStyle = tone; g.beginPath(); g.arc(x, y - q, q, 0, Math.PI); g.fill(); g.fillStyle = '#3a240e'; g.beginPath(); g.ellipse(x, y - q, q, q * 0.3, 0, 0, TAU); g.fill(); g.strokeStyle = '#f0d48a'; g.lineWidth = 1.5; g.stroke() } else { g.fillStyle = '#c89636'; g.beginPath(); g.moveTo(x - 11, y); g.lineTo(x + 11, y); g.lineTo(x + 5, y - 18); g.lineTo(x - 5, y - 18); g.fill(); ball(g, x, y - 23, 6, '#e0b24a') } } } }
  if (k === 2) for (let r = 0; r < 4; r++) for (let i = 0; i < 5; i++) { const x = 30 + i * 49, y = 32 + r * 56; ball(g, x, y, 18, ['#a8322a', '#c89636', '#3a6a58', '#6b3a22', '#2b4a78'][(i * 3 + r) % 5]); g.fillStyle = '#17100c'; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(x + s * 7, y - 2, 4.5, 2.4, s * 0.35, 0, TAU); g.fill(); g.strokeStyle = '#e8c05a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + s * 2, y - 6); g.lineTo(x + s * 13, y - 10); g.stroke() } g.fillStyle = '#5a1512'; g.fillRect(x - 8, y + 7, 16, 5); g.fillStyle = '#f0e6cc'; for (let t = 0; t < 4; t++) g.fillRect(x - 7 + t * 4, y + 7, 2.4, 3); g.fillStyle = '#e8b84a'; for (let p = -2; p <= 2; p++) { g.beginPath(); g.arc(x + p * 8, y - 19, 3.5, 0, TAU); g.fill() } }
  if (k === 3) { for (let i = 0; i < 14; i++) { const x = 6 + i * 17.6; g.fillStyle = BRIGHT[(i * 7) % 10]; g.fillRect(x, 24, 16, 118 + rand(i, 2) * 40); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(x + 11, 24, 5, 140); g.fillStyle = 'rgba(255,235,180,0.4)'; g.fillRect(x, 110 + rand(i, 3) * 30, 16, 4) } for (let r = 0; r < 4; r++) for (let i = 0; i < 8; i++) { g.fillStyle = BRIGHT[(i * 3 + r) % 10]; g.fillRect(8 + i * 30, 188 + r * 15, 28, 13) } }
  if (k === 4) { for (let i = 0; i < 18; i++) { g.strokeStyle = ['#2fa8a0', '#c8382c', '#e0a82e', '#efe6d0', '#2b4a78'][i % 5]; g.lineWidth = 4; g.setLineDash([4, 2.5]); g.beginPath(); g.moveTo(8 + i * 13.6, 26); g.quadraticCurveTo(15 + i * 13.6, 110 + rand(i, 1) * 60, 20 + i * 13.6, 26); g.stroke() } g.setLineDash([]); g.fillStyle = '#d8c8a8'; g.fillRect(8, 184, 240, 60); for (let i = 0; i < 40; i++) ball(g, 18 + (i % 10) * 24, 194 + Math.floor(i / 10) * 13, 5, ['#2fa8a0', '#c8382c', '#c9c9c9', '#e0a82e'][i % 4]) }
  if (k === 7) { g.fillStyle = 'rgba(255,214,140,0.5)'; for (const x of [60, 128, 196]) { g.beginPath(); g.arc(x, 46, 20, 0, TAU); g.fill(); ball(g, x, 46, 8, '#fff2c8') } g.fillStyle = '#3a2416'; g.fillRect(16, 168, 90, 7); g.fillRect(150, 168, 90, 7); for (const x of [30, 90, 164, 226]) g.fillRect(x, 168, 6, 80); g.fillStyle = '#8c2f28'; g.fillRect(24, 128, 74, 40); g.fillRect(158, 128, 74, 40); g.fillStyle = '#efe6d0'; g.fillRect(104, 76, 48, 66); g.fillStyle = '#3a2416'; for (let i = 0; i < 6; i++) g.fillRect(110, 86 + i * 9, 26 + rand(i, 4) * 10, 3) }
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, 256, 12); g.fillRect(0, 0, 6, 256); g.fillRect(250, 0, 6, 256)
}

function pane(g: G, x: number, y: number, w: number, h: number, seed: number) {
  const f = g.createLinearGradient(x, y, x + w * 0.4, y + h); f.addColorStop(0, '#6d8494'); f.addColorStop(0.45, '#2a343c'); f.addColorStop(1, '#141a1e'); g.fillStyle = f; g.fillRect(x, y, w, h)
  if (rand(seed, 3) < 0.6) { g.fillStyle = 'rgba(205,190,160,0.5)'; g.fillRect(x, y, w * 0.32, h) }
}
function windowOf(g: G, k: number) {
  const wood = ['#6b3a24', '#e9e5da', '#2a1d18', '#8c2a22', '#5b3420', '#2f6b4e', '#7a4a2c', '#4a3324'][k]
  g.fillStyle = wood; g.fillRect(0, 0, 128, 256)
  if (k === 4) { // carved lattice
    g.fillStyle = '#150d09'; g.fillRect(14, 16, 100, 226); g.strokeStyle = '#8a5836'; g.lineWidth = 4.5
    g.save(); g.beginPath(); g.rect(14, 16, 100, 226); g.clip()
    for (let i = -20; i < 40; i++) for (const s of [-1, 1]) { g.beginPath(); g.moveTo(64 + s * (i * 14 - 260), 0); g.lineTo(64 + s * (i * 14), 256); g.stroke() }
    g.restore(); g.fillStyle = '#75452a'; g.fillRect(60, 14, 8, 230); g.strokeStyle = '#9a6a42'; g.lineWidth = 3; g.strokeRect(12, 14, 104, 230); return
  }
  if (k === 3) { // Tibetan: red frame, gold lines, small panes, a pleated valance
    pane(g, 14, 40, 100, 204, 5); g.fillStyle = '#8c2a22'; g.fillRect(59, 40, 10, 204); for (const y of [92, 160]) g.fillRect(14, y, 100, 8)
    g.strokeStyle = '#e2b244'; g.lineWidth = 3; g.strokeRect(7, 7, 114, 242); g.strokeRect(13, 39, 46, 205); g.strokeRect(69, 39, 46, 205)
    for (let i = 0; i < 12; i++) { g.fillStyle = ['#e8dfcc', '#2f6fae', '#b8303a', '#e0a81e'][i % 4]; g.fillRect(12 + i * 8.7, 10, 8.7, 27) } return
  }
  if (k === 2) { pane(g, 8, 8, 112, 240, 9); g.fillStyle = wood; g.fillRect(60, 0, 8, 256); for (const y of [84, 150]) g.fillRect(0, y, 128, 6); g.fillStyle = 'rgba(190,205,215,0.13)'; g.fillRect(12, 90, 44, 56); return }
  if (k === 7) { pane(g, 6, 6, 116, 244, 2); g.fillStyle = 'rgba(255,205,130,0.35)'; g.fillRect(6, 90, 116, 160); return }
  const top = k === 6 ? 60 : 0
  pane(g, 11, 12, 48, 232, k + 1); pane(g, 69, 12, 48, 232, k + 4)
  g.fillStyle = wood; if (top) g.fillRect(0, top, 128, 8); if (k !== 1) for (const y of [118, 182]) g.fillRect(8, y, 112, 5); else g.fillRect(8, 74, 112, 8)
  if (k === 0 || k === 6 || k === 5) { g.fillStyle = 'rgba(0,0,0,0.3)'; for (const x of [58, 116]) g.fillRect(x, 10, 3, 236); for (let i = 0; i < 9; i++) if (rand(i, k) < 0.5) { g.fillStyle = '#4a4440'; g.fillRect(14 + i * 12, 14, 2, 228) } }
  g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(8, 8, 112, 6)
}

/** The guardians of the four quarters among clouds and hills. */
function mural(g: G) {
  const f = g.createLinearGradient(0, 0, 0, 256); f.addColorStop(0, '#1f4a80'); f.addColorStop(0.6, '#6aa0a8'); f.addColorStop(0.72, '#3a7a4c'); f.addColorStop(1, '#214a34'); g.fillStyle = f; g.fillRect(0, 0, 1024, 256)
  for (let i = 0; i < 26; i++) { const x = rand(i, 6) * 1024, y = 14 + rand(i, 7) * 80; for (const [r, tone] of [[15, '#f2ead6'], [11, BRIGHT[i % 10]], [6, '#f2ead6']] as const) for (const d of [-14, 0, 14]) { g.fillStyle = tone; g.beginPath(); g.arc(x + d, y + Math.abs(d) * 0.3, r, 0, TAU); g.fill() } }
  for (let i = 0; i < 4; i++) {
    const x = 128 + i * 256, body = ['#efe6d6', '#2f5fa8', '#b8382c', '#d9a436'][i]
    g.fillStyle = '#d8702a'; g.beginPath(); g.arc(x, 72, 48, 0, TAU); g.fill(); g.fillStyle = '#e8c25a'; g.beginPath(); g.arc(x, 72, 38, 0, TAU); g.fill()
    g.fillStyle = BRIGHT[(i * 3 + 1) % 10]; g.beginPath(); g.moveTo(x - 36, 102); g.lineTo(x + 36, 102); g.lineTo(x + 84, 236); g.lineTo(x - 84, 236); g.fill()
    g.fillStyle = BRIGHT[(i * 3 + 4) % 10]; g.beginPath(); g.moveTo(x - 24, 112); g.lineTo(x + 24, 112); g.lineTo(x + 46, 200); g.lineTo(x - 46, 200); g.fill()
    g.fillStyle = '#d9a93c'; for (let r = 0; r < 4; r++) for (let q = -3; q <= 3; q++) { g.beginPath(); g.arc(x + q * 11, 126 + r * 17, 4, 0, TAU); g.fill() }
    g.strokeStyle = body; g.lineWidth = 14; g.lineCap = 'round'; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x + s * 34, 112); g.quadraticCurveTo(x + s * 76, 134, x + s * 44, 162); g.stroke() }
    ball(g, x, 74, 24, body); for (const s of [-1, 1]) { g.fillStyle = '#fbf4e2'; g.beginPath(); g.ellipse(x + s * 10, 71, 6.5, 3.4, s * -0.2, 0, TAU); g.fill(); g.fillStyle = '#17100c'; g.beginPath(); g.arc(x + s * 9, 71, 2.6, 0, TAU); g.fill(); g.strokeStyle = '#17100c'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x + s * 3, 65); g.quadraticCurveTo(x + s * 11, 59, x + s * 19, 66); g.stroke(); g.lineWidth = 3.4; g.beginPath(); g.moveTo(x + s, 84); g.quadraticCurveTo(x + s * 9, 82, x + s * 15, 90); g.stroke() }
    g.fillStyle = 'rgba(90,30,16,0.7)'; g.fillRect(x - 2.5, 70, 5, 10); g.fillStyle = '#a02420'; g.beginPath(); g.ellipse(x, 88, 6, 2.6, 0, 0, TAU); g.fill(); g.fillStyle = '#17100c'; g.beginPath(); g.moveTo(x - 8, 93); g.lineTo(x + 8, 93); g.lineTo(x, 106); g.fill()
    g.fillStyle = '#e2b244'; for (let q = -2; q <= 2; q++) { g.beginPath(); g.moveTo(x + q * 11 - 7, 54); g.lineTo(x + q * 11, 30 + Math.abs(q) * 5); g.lineTo(x + q * 11 + 7, 54); g.fill() }
    g.strokeStyle = 'rgba(20,10,8,0.6)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 36, 102); g.lineTo(x - 84, 236); g.moveTo(x + 36, 102); g.lineTo(x + 84, 236); g.stroke()
    g.fillStyle = '#d9a93c'; g.fillRect(i * 256 - 3, 0, 6, 256)
  }
  g.strokeStyle = '#d9a93c'; g.lineWidth = 10; g.strokeRect(0, 0, 1024, 256)
}

/** The sheet, `scale` times 2048 by 1024 pixels. */
export function boudhaArt(scale: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 2048 * scale; canvas.height = 1024 * scale
  const g = canvas.getContext('2d')!
  const at = (u: number, v: number, w: number, h: number, paint: (g: G) => void) => {
    g.save(); g.scale(scale, scale); g.beginPath(); g.rect(u * 32, 1024 - (v + h) * 16, w * 32, h * 16); g.clip(); g.translate(u * 32, 1024 - (v + h) * 16); paint(g); g.restore()
  }
  for (let k = 0; k < 24; k++) at((k % 4) * 8, 40 + Math.floor(k / 4) * 4, 8, 4, (g) => sign(g, k))
  for (let k = 0; k < 8; k++) {
    at(k * 4, 28, 4, 12, (g) => thangka(g, k))
    at(k * 4, 20, 4, 8, (g) => roundel(g, k))
    at(32 + (k % 4) * 8, 32 + Math.floor(k / 4) * 16, 8, 16, (g) => shop(g, k))
    at(32 + k * 4, 16, 4, 16, (g) => windowOf(g, k))
  }
  at(0, 16, 32, 4, cornice); at(0, 12, 32, 4, wheels); at(0, 8, 32, 4, mantra); at(0, 0, 32, 8, clouds); at(32, 0, 32, 16, mural)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  return map
}

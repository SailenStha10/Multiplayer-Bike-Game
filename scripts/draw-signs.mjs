// Turns the names on the public buildings into flat shapes (rows of rectangles), drawn once by a
// browser so that the Devanagari letters join as they should. Writes scripts/blender/data/signs.json.
// Names already drawn are kept as they are (fonts differ between computers); add --all to draw them all again.
//   CHROME=/path/to/chrome node scripts/draw-signs.mjs
import { execFileSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'

const SIGNS = {
  airport: 'TRIBHUVAN INTERNATIONAL AIRPORT', airportNe: 'त्रिभुवन अन्तर्राष्ट्रिय विमानस्थल', domestic: 'DOMESTIC TERMINAL', arrival: 'ARRIVAL',
  court: 'सर्वोच्च अदालत', president: 'राष्ट्रपति भवन', runwayNorth: '02', runwaySouth: '20',
  presidentEn: 'OFFICE OF THE PRESIDENT', teaching: 'त्रिभुवन विश्वविद्यालय शिक्षण अस्पताल', teachingEn: 'T. U. TEACHING HOSPITAL', emergency: 'EMERGENCY', pharmacy: 'PHARMACY', manmohan: 'MANMOHAN CARDIOTHORACIC CENTER',
  norvic: 'Norvic International Hospital', norvicShort: 'Norvic', grande: 'GRANDE', grandeEn: 'INTERNATIONAL HOSPITAL',
  thapathali: 'थापाथली क्याम्पस', thapathaliEn: 'THAPATHALI CAMPUS', ioe: 'INSTITUTE OF ENGINEERING', pulchowk: 'पुल्चोक क्याम्पस', pulchowkEn: 'PULCHOWK CAMPUS', ict: 'IOE ICT', library: 'LIBRARY',
  ioeNe: 'इन्जिनियरिङ अध्ययन संस्थान', padma: 'पद्मकन्या कलेज', padmaNe: 'पद्मकन्या बहुमुखी क्याम्पस', padmaEn: 'PADMA KANYA MULTIPLE CAMPUS', bagbazar: 'BAGBAZAR, KATHMANDU',
  dean: 'DEAN\'S OFFICE', civil: 'DEPARTMENT OF CIVIL ENGINEERING', mechanical: 'DEPARTMENT OF MECHANICAL ENGINEERING', electrical: 'DEPARTMENT OF ELECTRICAL ENGINEERING', architecture: 'DEPARTMENT OF ARCHITECTURE', science: 'DEPARTMENT OF SCIENCE AND HUMANITIES',
  administration: 'ADMINISTRATION', workshops: 'WORKSHOP', canteen: 'CANTEEN', dblock: 'BLOCK D', eblock: 'BLOCK E', guards: 'SECURITY',
  telecom: 'नेपाल टेलिकम', telecomEn: 'NEPAL TELECOM', telecomHq: 'केन्द्रीय कार्यालय', telecomHqEn: 'CENTRAL OFFICE', exchange: 'TELEPHONE EXCHANGE',
  dharahara: 'धरहरा', dharaharaEn: 'DHARAHARA', tickets: 'DHARAHARA TICKET COUNTER', ticketsNe: 'धरहरा टिकट काउन्टर', museum: 'MUSEUM', sundhara: 'सुनधारा',
}
const FILE = 'scripts/blender/data/signs.json', kept = existsSync(FILE) && !process.argv.includes('--all') ? JSON.parse(readFileSync(FILE, 'utf8')) : {}
for (const key of Object.keys(kept)) delete SIGNS[key]
const page = `<body><script>
const out = {}
for (const [key, text] of Object.entries(${JSON.stringify(SIGNS)})) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), font = '700 34px "Nirmala UI","Noto Sans Devanagari","Kohinoor Devanagari",Arial'
  g.font = font
  const w = c.width = Math.ceil(g.measureText(text).width) + 4, h = c.height = 60
  g.font = font; g.fillText(text, 2, 42)
  const px = g.getImageData(0, 0, w, h).data, on = (x, y) => px[(y * w + x) * 4 + 3] > 120, used = new Set(), rects = []
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!on(x, y) || used.has(y * w + x)) continue
    let a = x; while (a < w && on(a, y) && !used.has(y * w + a)) a++
    let b = y + 1
    grow: for (; b < h; b++) for (let i = x; i < a; i++) if (!on(i, b) || used.has(b * w + i)) break grow
    for (let j = y; j < b; j++) for (let i = x; i < a; i++) used.add(j * w + i)
    rects.push([x, y, a, b])
  }
  const top = Math.min(...rects.map((r) => r[1])), foot = Math.max(...rects.map((r) => r[3]))
  out[key] = { w, h: foot - top, rects: rects.map(([x, y, a, b]) => [x, foot - b, a, foot - y]) }
}
document.body.textContent = JSON.stringify(out)
</script>`
const dir = mkdtempSync(join(tmpdir(), 'signs-'))
writeFileSync(join(dir, 'signs.html'), `<meta charset="utf-8">${page}`)
const dom = execFileSync(process.env.CHROME ?? 'google-chrome', ['--headless=new', '--no-first-run', `--user-data-dir=${join(dir, 'profile')}`, '--dump-dom', pathToFileURL(join(dir, 'signs.html')).href], { encoding: 'utf8', maxBuffer: 1 << 26 })
const signs = JSON.parse(dom.slice(dom.indexOf('{"'), dom.lastIndexOf('}') + 1))
writeFileSync(FILE, JSON.stringify({ ...kept, ...signs }))
for (const [key, s] of Object.entries(signs)) console.log(key, s.w, 'x', s.h, s.rects.length, 'rectangles')
try { rmSync(dir, { recursive: true, force: true }) } catch { /* still held by the browser; the system clears it */ }

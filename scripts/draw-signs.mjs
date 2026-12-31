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
  rangasala: 'दशरथ रंगशाला', rangasalaEn: 'DASHARATH RANGASALA', vip: 'VIP', gate1: 'GATE 1', gate2: 'GATE 2', gate3: 'GATE 3', gate4: 'GATE 4',
  tuCricket: 'त्रिभुवन विश्वविद्यालय क्रिकेट मैदान', tuCricketEn: 'TU INTERNATIONAL CRICKET GROUND', nepalTeam: 'NEPAL', visitors: 'VISITORS', overs: 'OVERS 18.4', media: 'MEDIA CENTRE',
  army: 'नेपाली सेना', armyHq: 'जङ्गी अड्डा', armyEn: 'NEPALI ARMY HEADQUARTERS', noEntry: 'सैनिक क्षेत्र',
  bhadrakali: 'श्री भद्रकाली मन्दिर', bhadrakaliEn: 'BHADRAKALI TEMPLE', ratna: 'रत्नपार्क', ratnaEn: 'RATNA PARK',
  fun: 'काठमाडौं फन पार्क', funEn: 'KATHMANDU FUN PARK', ticketsEn: 'TICKETS', columbus: 'COLUMBUS', horror: 'HOUSE OF HORROR', boating: 'BOATING', carousel: 'MERRY GO ROUND', coaster: 'ROLLER COASTER', wheel: 'GIANT WHEEL', cars: 'BUMPER CARS', train: 'TOY TRAIN', snacks: 'MOMO · CHIYA · ICE CREAM',
  narayanhiti: 'नारायणहिटी दरबार संग्रहालय', narayanhitiEn: 'NARAYANHITI PALACE MUSEUM', ticketNe: 'टिकट काउन्टर', dreams: 'स्वप्न बगैंचा', dreamsEn: 'GARDEN OF DREAMS', cafe: 'CAFE', basanta: 'BASANTA', barkha: 'BARKHA',
  opd: 'बहिरङ्ग विभाग', opdEn: 'OUT PATIENT DEPARTMENT', emergencyNe: 'आकस्मिक कक्ष', ambulance: 'AMBULANCE', ambulanceNe: 'एम्बुलेन्स', bloodBank: 'BLOOD BANK', laboratory: 'LABORATORY', radiology: 'RADIOLOGY', noHorn: 'NO HORN', parking: 'PARKING', iom: 'INSTITUTE OF MEDICINE, MAHARAJGUNJ',
  norvicNe: 'नर्भिक अन्तर्राष्ट्रिय अस्पताल', grandeNe: 'ग्राण्डी अन्तर्राष्ट्रिय अस्पताल', grandeFull: 'GRANDE INTERNATIONAL HOSPITAL', wayIn: 'IN', wayOut: 'OUT',
  // Tribhuvan airport (airport.py): its own wording, and the figures and letters of the stand numbers
  intl: 'INTERNATIONAL TERMINAL', intlNe: 'अन्तर्राष्ट्रिय टर्मिनल', departure: 'DEPARTURE', departureNe: 'प्रस्थान', arrivalNe: 'आगमन', domesticNe: 'आन्तरिक टर्मिनल',
  checkIn: 'CHECK-IN', prepaidTaxi: 'PREPAID TAXI SERVICE', moneyExchange: 'MONEY EXCHANGE', info: 'INFORMATION', baggageClaim: 'BAGGAGE CLAIM', customs: 'CUSTOMS', immigration: 'IMMIGRATION', security: 'SECURITY CHECK',
  welcomeNepal: 'WELCOME TO NEPAL', welcomeNe: 'नेपालमा स्वागत छ', stop: 'STOP', exit: 'EXIT', entry: 'ENTRY', gates: 'GATES', cargo: 'CARGO', cargoNe: 'कार्गो', taxi: 'TAXI', simCards: 'SIM CARDS', waiting: 'VISITORS WAITING AREA', passengersOnly: 'PASSENGERS ONLY', payHere: 'PAY HERE', noSmoking: 'NO SMOKING',
  ...Object.fromEntries([...'0123456789ABCDH'].map((c) => [`glyph${c}`, c])),
}
// With --buses it letters the buses instead, into src/world/busart.json: places on the route boards, made-up
// firms, the sayings painted on them, and number plates.
const BUSES = {
  pokhara: 'पोखरा', chitwan: 'चितवन', butwal: 'बुटवल', dharan: 'धरान', biratnagar: 'विराटनगर', hetauda: 'हेटौंडा', janakpur: 'जनकपुर', nepalgunj: 'नेपालगन्ज', ringroad: 'चक्रपथ', lagankhel: 'लगनखेल', ratnapark: 'रत्नपार्क', bhaktapur: 'भक्तपुर',
  himshikhar: 'हिमशिखर यातायात', sagun: 'सगुन ट्राभल्स', laligurans: 'LALIGURANS DELUXE', pancharatna: 'पञ्चरत्न एक्सप्रेस', ktm: 'KATHMANDU', kathmandu: 'काठमाडौं',
  blessing: 'माता पिताको आशीर्वाद', again: 'फेरि भेटौंला', horn: 'HORN PLEASE', seeyou: 'SEE YOU', tourist: 'TOURIST', deluxe: 'DELUXE', ac: 'A/C', express: 'EXPRESS', door: 'ढोका', exit: 'EMERGENCY EXIT',
  plate0: 'बा ३ ख ४५२१', plate1: 'बा ५ ख १८०७', plate2: 'ग १ ख ७३९६', plate3: 'ना ४ ख २६५८',
}
const buses = process.argv.includes('--buses')
if (buses) { for (const key of Object.keys(SIGNS)) delete SIGNS[key]; Object.assign(SIGNS, BUSES) }
const FILE = buses ? 'src/world/busart.json' : 'scripts/blender/data/signs.json', kept = existsSync(FILE) && !process.argv.includes('--all') ? JSON.parse(readFileSync(FILE, 'utf8')) : {}
for (const key of Object.keys(kept)) delete SIGNS[key]
const page = `<body><script>
const out = {}
for (const [key, text] of Object.entries(${JSON.stringify(SIGNS)})) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }), font = '700 ${buses ? 22 : 34}px "Nirmala UI","Noto Sans Devanagari","Kohinoor Devanagari",Arial'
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

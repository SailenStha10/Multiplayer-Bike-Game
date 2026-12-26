// Builds the national road network: district headquarters joined by real road shapes (OSRM on
// OpenStreetMap data) with real altitudes (Open-Meteo elevation). Output: public/world/nepal.json
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'

// district|headquarters|lat|lon
const TOWNS = `
Taplejung|Phungling|27.354|87.669
Panchthar|Phidim|27.149|87.766
Ilam|Ilam|26.911|87.928
Jhapa|Bhadrapur|26.544|88.094
Morang|Biratnagar|26.455|87.272
Sunsari|Inaruwa|26.607|87.148
Dhankuta|Dhankuta|26.983|87.343
Terhathum|Myanglung|27.128|87.542
Sankhuwasabha|Khandbari|27.375|87.205
Bhojpur|Bhojpur|27.172|87.047
Solukhumbu|Salleri|27.502|86.586
Okhaldhunga|Siddhicharan|27.314|86.502
Khotang|Diktel|27.214|86.795
Udayapur|Gaighat|26.792|86.697
Saptari|Rajbiraj|26.540|86.748
Siraha|Siraha|26.654|86.208
Dhanusha|Janakpur|26.728|85.925
Mahottari|Jaleshwar|26.647|85.800
Sarlahi|Malangwa|26.857|85.558
Sindhuli|Sindhulimadhi|27.256|85.973
Ramechhap|Manthali|27.394|86.061
Dolakha|Charikot|27.667|86.042
Sindhupalchok|Chautara|27.773|85.714
Kavrepalanchok|Dhulikhel|27.622|85.557
Lalitpur|Patan|27.667|85.324
Bhaktapur|Bhaktapur|27.671|85.429
Kathmandu|Kathmandu|27.717|85.324
Nuwakot|Bidur|27.894|85.165
Rasuwa|Dhunche|28.110|85.297
Dhading|Dhading Besi|27.908|84.898
Makwanpur|Hetauda|27.428|85.032
Rautahat|Gaur|26.768|85.279
Bara|Kalaiya|27.033|85.006
Parsa|Birgunj|27.012|84.877
Chitwan|Bharatpur|27.677|84.435
Gorkha|Gorkha|28.000|84.628
Lamjung|Besisahar|28.232|84.376
Tanahun|Damauli|27.978|84.267
Syangja|Putalibazar|28.096|83.874
Kaski|Pokhara|28.209|83.985
Manang|Chame|28.553|84.241
Mustang|Jomsom|28.781|83.723
Myagdi|Beni|28.346|83.564
Parbat|Kushma|28.229|83.685
Baglung|Baglung|28.272|83.590
Gulmi|Tamghas|28.066|83.244
Palpa|Tansen|27.867|83.546
Nawalparasi East|Kawasoti|27.648|84.129
Nawalparasi West|Parasi|27.533|83.667
Rupandehi|Butwal|27.700|83.448
Kapilvastu|Taulihawa|27.545|83.056
Arghakhanchi|Sandhikharka|27.976|83.134
Pyuthan|Pyuthan|28.100|82.866
Rolpa|Liwang|28.301|82.633
Eastern Rukum|Rukumkot|28.601|82.640
Western Rukum|Musikot|28.627|82.478
Salyan|Salyan|28.375|82.162
Dang|Ghorahi|28.040|82.486
Banke|Nepalgunj|28.050|81.617
Bardiya|Gulariya|28.206|81.346
Surkhet|Birendranagar|28.601|81.634
Dailekh|Dailekh|28.844|81.710
Jajarkot|Khalanga|28.700|82.194
Dolpa|Dunai|28.937|82.901
Jumla|Jumla|29.275|82.184
Kalikot|Manma|29.135|81.597
Mugu|Gamgadhi|29.550|82.163
Humla|Simikot|29.971|81.819
Bajura|Martadi|29.447|81.472
Bajhang|Chainpur|29.555|81.196
Achham|Mangalsen|29.137|81.280
Doti|Silgadhi|29.263|80.983
Kailali|Dhangadhi|28.700|80.590
Kanchanpur|Mahendranagar|28.964|80.177
Dadeldhura|Dadeldhura|29.300|80.583
Baitadi|Dasharathchand|29.535|80.471
Darchula|Darchula|29.848|80.546
`.trim().split('\n').map((l) => {
  const [district, name, lat, lon] = l.split('|')
  return { id: `d:${district.toLowerCase().replaceAll(' ', '-')}`, district, name, lat: +lat, lon: +lon }
})

// Neighbouring headquarters along the road network.
const LINKS = `Taplejung-Panchthar Panchthar-Ilam Ilam-Jhapa Jhapa-Morang Morang-Sunsari Sunsari-Dhankuta Dhankuta-Terhathum Terhathum-Taplejung
Dhankuta-Bhojpur Dhankuta-Sankhuwasabha Bhojpur-Khotang Khotang-Okhaldhunga Okhaldhunga-Solukhumbu Khotang-Udayapur Sunsari-Udayapur
Sunsari-Saptari Saptari-Siraha Siraha-Dhanusha Dhanusha-Mahottari Mahottari-Sarlahi Sarlahi-Rautahat Rautahat-Bara Bara-Parsa Udayapur-Sindhuli
Sindhuli-Dhanusha Sindhuli-Ramechhap Ramechhap-Okhaldhunga Ramechhap-Dolakha Dolakha-Sindhupalchok Sindhupalchok-Kavrepalanchok
Sindhuli-Kavrepalanchok Kavrepalanchok-Bhaktapur Bhaktapur-Lalitpur Lalitpur-Kathmandu Kathmandu-Nuwakot Nuwakot-Rasuwa Kathmandu-Dhading
Kathmandu-Makwanpur Makwanpur-Parsa Makwanpur-Chitwan Dhading-Gorkha Dhading-Chitwan Gorkha-Lamjung Gorkha-Tanahun Tanahun-Chitwan
Tanahun-Lamjung Tanahun-Kaski Lamjung-Manang Kaski-Syangja Kaski-Parbat Parbat-Baglung Baglung-Myagdi Myagdi-Mustang Syangja-Palpa
Palpa-Rupandehi Palpa-Gulmi Gulmi-Baglung Gulmi-Arghakhanchi Arghakhanchi-Kapilvastu Chitwan-Nawalparasi_East Nawalparasi_East-Nawalparasi_West
Nawalparasi_West-Rupandehi Rupandehi-Kapilvastu Kapilvastu-Dang Dang-Pyuthan Pyuthan-Rolpa Rolpa-Eastern_Rukum Eastern_Rukum-Western_Rukum
Western_Rukum-Salyan Salyan-Dang Baglung-Eastern_Rukum Dang-Banke Banke-Bardiya Banke-Surkhet Surkhet-Salyan Surkhet-Dailekh Dailekh-Jajarkot
Jajarkot-Western_Rukum Jajarkot-Dolpa Dailekh-Kalikot Kalikot-Jumla Jumla-Mugu Mugu-Humla Kalikot-Bajura Bajura-Bajhang Kalikot-Achham
Achham-Doti Achham-Bajura Doti-Bajhang Doti-Dadeldhura Bardiya-Kailali Kailali-Kanchanpur Kailali-Doti Kanchanpur-Dadeldhura
Dadeldhura-Baitadi Baitadi-Darchula Bajhang-Darchula`.trim().split(/\s+/).map((l) => l.split('-').map((d) => TOWNS.findIndex((t) => t.district === d.replaceAll('_', ' '))))

const UA = { 'User-Agent': 'bike-game-build-script/0.1' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
mkdirSync('data/raw', { recursive: true })
const CACHE = 'data/raw/national-cache.json'
const cache = existsSync(CACHE) ? JSON.parse(readFileSync(CACHE)) : {}
const km = (a, b) => Math.hypot((a[0] - b[0]) * 111, (a[1] - b[1]) * 98)

const edges = []
for (const [a, b] of LINKS) {
  if (a < 0 || b < 0) throw new Error('unknown district in links')
  const A = TOWNS[a], B = TOWNS[b], key = `${A.district}-${B.district}`
  if (!cache[key]) {
    let line = [[A.lat, A.lon], [B.lat, B.lon]], real = false
    const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${A.lon},${A.lat};${B.lon},${B.lat}?overview=full&geometries=geojson`, { headers: UA })
    const data = await res.json()
    await sleep(1100)
    const route = data.routes?.[0]
    // Reject absurd detours (no drivable road yet): fall back to a straight mountain track.
    if (route && route.distance / 1000 < km(line[0], line[1]) * 6 + 30) {
      line = route.geometry.coordinates.map(([lon, lat]) => [lat, lon])
      real = true
    }
    const length = line.reduce((s, p, i) => (i ? s + km(p, line[i - 1]) : 0), 0)
    const count = Math.max(2, Math.min(90, Math.round(length / 1.5) + 1))
    const points = []
    for (let i = 0, j = 1, done = 0; i < count; i++) {
      const at = (length * i) / (count - 1)
      while (j < line.length - 1 && done + km(line[j], line[j - 1]) < at) done += km(line[j], line[(j++) - 1])
      const seg = km(line[j], line[j - 1]) || 1
      const t = Math.max(0, Math.min(1, (at - done) / seg))
      points.push([0, 1].map((k) => +(line[j - 1][k] + (line[j][k] - line[j - 1][k]) * t).toFixed(5)))
    }
    let elevation
    for (let attempt = 0; !elevation; attempt++) {
      const e = await (await fetch(`https://api.open-meteo.com/v1/elevation?latitude=${points.map((p) => p[0])}&longitude=${points.map((p) => p[1])}`, { headers: UA })).json()
      elevation = e.elevation
      if (!elevation) { if (attempt > 4) throw new Error(e.reason); console.log('elevation limit, waiting a minute'); await sleep(62000) }
    }
    await sleep(700)
    cache[key] = { real, km: +length.toFixed(1), points: points.map((p, i) => [...p, Math.round(elevation[i])]) }
    writeFileSync(CACHE, JSON.stringify(cache))
    console.log(key, cache[key].km, 'km', real ? '' : '(straight-line track)')
  }
  edges.push({ a, b, ...cache[key] })
}
// Keep the Kathmandu valley, which scripts/build-valley.mjs puts in the same file.
const old = (() => { try { return JSON.parse(readFileSync('public/world/nepal.json', 'utf8')) } catch { return {} } })()
writeFileSync('public/world/nepal.json', JSON.stringify({ towns: TOWNS, edges, valley: old.valley }))
console.log(TOWNS.length, 'districts,', edges.length, 'roads,', edges.filter((e) => !e.real).length, 'without mapped road')

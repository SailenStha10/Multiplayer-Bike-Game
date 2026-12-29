// Downloads freely licensed photos of the landmarks from Wikimedia Commons into references/commons/,
// with who took each and under what licence in references/SOURCES.md.
//   node scripts/fetch-references.mjs
// The photos are only looked at while building; they are not shipped with the game.
import { mkdir, readFile, writeFile, access } from 'node:fs/promises'

const WANT = {
  'new-road-gate': ['New Road Gate Kathmandu', 'New road Kathmandu gate'],
  basantapur: ['Basantapur Kathmandu', 'Basantapur tower', 'Kathmandu Durbar Square'],
  dharahara: ['Dharahara 2021', 'Dharahara tower', 'Dharahara Sundhara'],
  kalanki: ['Kalanki underpass', 'Kalanki Kathmandu ring road'],
  swayambhu: ['Swayambhunath', 'Swayambhunath stairs', 'Swayambhu hill'],
  pashupatinath: ['Pashupatinath temple', 'Pashupatinath Bagmati', 'Pashupatinath ghat'],
  boudhanath: ['Boudhanath stupa', 'Boudha stupa surrounding houses'],
  tundikhel: ['Tundikhel Kathmandu'],
  'patan-durbar': ['Patan Durbar Square', 'Krishna Mandir Patan'],
  'bhaktapur-durbar': ['Bhaktapur Durbar Square 55 window palace', 'Nyatapola temple', 'Bhaktapur Golden Gate'],
  roads: ['New Road Kathmandu street', 'Tripureshwor Kathmandu road', 'Ring Road Kathmandu'],
}
const PER = 8
const AGENT = { 'User-Agent': 'chunari-game-reference/1.0' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const plain = (html = '') => html.replace(/<[^>]+>/g, '').replace(/[|\n]+/g, ' ').trim().slice(0, 80)

async function get(url) {
  for (let attempt = 0; attempt < 6; attempt++) {
    const response = await fetch(url, { headers: AGENT })
    if (response.ok) return response
    await sleep(5000 * (attempt + 1))
  }
  throw new Error(`gave up on ${url}`)
}

await mkdir('references/commons', { recursive: true })
const rows = []
for (const [place, searches] of Object.entries(WANT)) {
  const found = new Map()
  for (const search of searches) {
    const url = `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', generator: 'search', gsrsearch: `${search} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '10', prop: 'imageinfo', iiprop: 'url|mime|size|extmetadata', iiurlwidth: '1280' })}`
    // A busy search still answers 200, with an error inside: wait and ask again.
    let answer
    for (let attempt = 1; attempt < 14; attempt++) {
      answer = await (await get(url)).json()
      if (!answer.error) break
      await sleep(Math.min(60000, 10000 * attempt))
    }
    if (answer.error) throw new Error(`${search}: ${answer.error.info}`)
    const pages = Object.values(answer.query?.pages ?? {}).sort((a, b) => a.index - b.index)
    let taken = 0
    for (const page of pages) {
      const info = page.imageinfo[0], meta = info.extmetadata
      const licence = plain(meta.LicenseShortName?.value)
      if (info.mime !== 'image/jpeg' || info.width < 900 || !/^(CC|Public domain)/i.test(licence) || found.has(page.title)) continue
      found.set(page.title, { url: info.thumburl, page: info.descriptionurl, licence, author: plain(meta.Artist?.value), taken: plain(meta.DateTimeOriginal?.value).slice(0, 10) })
      if (++taken >= Math.ceil(PER / searches.length) || found.size >= PER) break
    }
    await sleep(1000)
  }
  let n = 0
  for (const [title, p] of found) {
    const file = `references/commons/${place}-${++n}.jpg`
    if (!(await access(file).then(() => true, () => false))) {
      await writeFile(file, Buffer.from(await (await get(p.url)).arrayBuffer()))
      await sleep(1500)
    }
    rows.push(`| ${place}-${n}.jpg | [${plain(title.replace('File:', ''))}](${p.page}) | ${p.author || 'see page'} | ${p.licence} | ${p.taken} |`)
  }
  console.log(place, n)
}
// The photos of ordinary houses were chosen by hand: keep their list.
const kept = await readFile('references/SOURCES.md', 'utf8').then((t) => t.slice(t.indexOf('\n## Ordinary houses') >>> 0), () => '')
await writeFile('references/SOURCES.md', `# Reference photos from Wikimedia Commons\n\nUsed only to look at while building. Not shipped with the game.\n\n| File | Photo | Author | Licence | Taken |\n|---|---|---|---|---|\n${rows.join('\n')}\n${kept}`)

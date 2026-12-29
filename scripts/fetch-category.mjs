// Downloads a place's freely licensed Commons photos into references/<place>/ and credits each one in
// CREDITS.md. The photos are only looked at while building; they are not shipped with the game.
//   node scripts/fetch-category.mjs <place> <Commons category> [only titles matching this]
import { mkdir, writeFile, readFile, access } from 'node:fs/promises'

const [place, category, match = ''] = process.argv.slice(2)
if (!category) throw new Error('give a place and a Commons category')
const AGENT = { 'User-Agent': 'chunari-game-reference/1.0' }
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const plain = (html = '') => html.replace(/<[^>]+>/g, '').replace(/[|\n]+/g, ' ').trim().slice(0, 100)
async function get(url) {
  for (let attempt = 1; attempt < 8; attempt++) {
    const response = await fetch(url, { headers: AGENT })
    if (response.ok) return response
    await sleep(8000 * attempt)
  }
  throw new Error(`gave up on ${url}`)
}

const query = new URLSearchParams({ action: 'query', format: 'json', generator: 'categorymembers', gcmtitle: `Category:${category}`, gcmtype: 'file', gcmlimit: '100', prop: 'imageinfo', iiprop: 'url|mime|extmetadata', iiurlwidth: '1920' })
const answer = await (await get(`https://commons.wikimedia.org/w/api.php?${query}`)).json()
const pages = Object.values(answer.query?.pages ?? {}).filter((p) => new RegExp(match, 'i').test(p.title)).sort((a, b) => a.title.localeCompare(b.title))
await mkdir(`references/${place}`, { recursive: true })
const rows = []
let n = 0
for (const page of pages) {
  const info = page.imageinfo?.[0]
  if (!info) continue
  const meta = info.extmetadata
  const licence = plain(meta.LicenseShortName?.value)
  if (info.mime !== 'image/jpeg' || !/^(CC|Public domain)/i.test(licence)) continue
  const file = `${place}-${++n}.jpg`
  if (!(await access(`references/${place}/${file}`).then(() => true, () => false))) {
    await writeFile(`references/${place}/${file}`, Buffer.from(await (await get(info.thumburl)).arrayBuffer()))
    await sleep(2000)
  }
  rows.push(`| ${place}/${file} | [${plain(page.title.replace('File:', ''))}](${info.descriptionurl}) | ${plain(meta.Artist?.value) || 'see page'} | ${licence} | ${plain(meta.DateTimeOriginal?.value).slice(0, 10)} |`)
}
// One block per place, replaced when run again.
const open = `<!-- photos:${place} -->`, close = `<!-- /photos:${place} -->`
const block = `${open}\n### Reference photos: ${place} (looked at only, not shipped)\n\n| File | Photo | Author | Licence | Taken |\n|---|---|---|---|---|\n${rows.join('\n')}\n${close}`
const credits = await readFile('CREDITS.md', 'utf8')
await writeFile('CREDITS.md', credits.includes(open) ? credits.slice(0, credits.indexOf(open)) + block + credits.slice(credits.indexOf(close) + close.length) : `${credits.trimEnd()}\n\n${block}\n`)
console.log(place, n)

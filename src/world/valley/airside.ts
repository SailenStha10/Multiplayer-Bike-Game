// Two small pictures for the airport, worked out here rather than loaded: the wire of its fences and
// the polished floor of its halls.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace } from 'three'

function picture(size: number, colour: (x: number, y: number) => [number, number, number, number]) {
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) data.set(colour(x, y), (y * size + x) * 4)
  const t = new DataTexture(data, size, size)
  t.wrapS = t.wrapT = RepeatWrapping
  t.magFilter = LinearFilter
  t.minFilter = LinearMipmapLinearFilter
  t.generateMipmaps = true
  t.anisotropy = 8
  t.colorSpace = SRGBColorSpace
  t.needsUpdate = true
  return t
}

/** Wire woven in diamonds, clear between. One picture is four diamonds, for a quarter of a metre. */
export function chainlink() {
  const size = 64, cell = size / 4
  const t = picture(size, (x, y) => {
    const near = Math.min(...[(x + y) % cell, (x - y + size) % cell].map((d) => Math.min(d, cell - d)))
    return [168, 174, 178, Math.round(255 * Math.max(0, 1 - near / 2.4))]
  })
  t.repeat.set(4, 4)
  return t
}

/** Granite squares of 60 cm with fine joints, no two quite alike. The scripts give a repeat of 3 m. */
export function granite() {
  const size = 160, tile = size / 5
  const chance = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) }
  return picture(size, (x, y) => {
    const joint = x % tile < 1 || y % tile < 1
    const k = (joint ? 0.62 : 0.9 + 0.08 * chance(Math.floor(x / tile), Math.floor(y / tile))) - 0.07 * chance(x, y)
    return [Math.round(250 * k), Math.round(244 * k), Math.round(232 * k), 255]
  })
}

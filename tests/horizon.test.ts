// The skyline drawn in the valley's sky: hills all round, and snow to the north.
import sharp from 'sharp'
import { expect, test } from 'vitest'

test('the skyline has hills all round and snow only where the Himalaya are', async () => {
  const { data, info } = await sharp('public/world/valley/horizon.png').raw().toBuffer({ resolveWithObject: true })
  const W = info.width, H = info.height / 2
  expect([W, H]).toEqual([4096, 256])
  let north = 0, south = 0
  for (let x = 0; x < W; x++) {
    // Height in the top half is in blue; how much of the pixel is land, in the bottom half's green.
    let land = 0, snow = false
    for (let y = 0; y < H; y++) {
      const k = (y * W + x) * info.channels
      if (!data[k + W * H * info.channels + 1]) continue
      land++
      if ((data[k + 2] / 255) * 9000 > 5200) snow = true
    }
    // Something stands about level every way (a degree under, at the river gaps): the valley is a bowl.
    expect(land).toBeGreaterThan(H * (2 / 15))
    expect(land).toBeLessThan(H)
    const azimuth = (x / W) * 360
    if (snow && (azimuth < 60 || azimuth > 300)) north++
    if (snow && azimuth > 120 && azimuth < 240) south++
  }
  expect(north).toBeGreaterThan(W / 8)
  expect(south).toBe(0)
})

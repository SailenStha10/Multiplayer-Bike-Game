// How a rider has done up their bike, kept as one short string so friends can be told.
export const PAINTS = [['', 'Factory colour'], ['#c0261c', 'Red'], ['#1f4f9c', 'Blue'], ['#10131a', 'Black'], ['#e7e9ec', 'White'], ['#e8a013', 'Marigold'], ['#1d7a4c', 'Green'], ['#6b2f8a', 'Purple'], ['#e05a12', 'Orange']] as const
export const EXHAUSTS = [['stock', 'Stock'], ['sport', 'Big sports can'], ['twin', 'Twin pipes'], ['short', 'Short chrome stub']] as const
export const DECALS = [['none', 'None'], ['stripes', 'Racing stripes'], ['flames', 'Flames'], ['flag', 'Nepal flag'], ['mountain', 'Himalaya'], ['name', 'Chunari Chunari']] as const
export const RIMS = [['', 'Stock rims'], ['#d4af37', 'Gold'], ['#c0261c', 'Red'], ['#1e88e5', 'Blue'], ['#39d353', 'Green'], ['#f2f2f2', 'White']] as const
export const TYRES = [['stock', 'Stock'], ['white', 'White-wall'], ['knobbly', 'Knobbly off-road'], ['redline', 'Red line']] as const

export interface Custom {
  paint: string
  exhaust: string
  decal: string
  rim: string
  tyre: string
  guard: boolean
  mirrors: boolean
  lamps: boolean
  box: boolean
}

export const STOCK: Custom = { paint: '', exhaust: 'stock', decal: 'none', rim: '', tyre: 'stock', guard: false, mirrors: false, lamps: false, box: false }

export const encodeCustom = (c: Custom) => [c.paint, c.exhaust, c.decal, c.rim, c.tyre, +c.guard, +c.mirrors, +c.lamps, +c.box].join('|')

/** Anything unknown falls back to stock, so a stray message cannot put odd values on a bike. */
export function decodeCustom(code: unknown): Custom {
  const p = typeof code === 'string' ? code.split('|') : []
  const known = (list: readonly (readonly [string, string])[], v: string, fallback: string) => (list.some(([id]) => id === v) ? v : fallback)
  return {
    paint: known(PAINTS, p[0], ''), exhaust: known(EXHAUSTS, p[1], 'stock'), decal: known(DECALS, p[2], 'none'), rim: known(RIMS, p[3], ''), tyre: known(TYRES, p[4], 'stock'),
    guard: p[5] === '1', mirrors: p[6] === '1', lamps: p[7] === '1', box: p[8] === '1',
  }
}

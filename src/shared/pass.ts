// The road over Thorong La, from Manang to Mustang: in life a walking trail at 5,416 m, here a
// winding mountain road so riders can reach the snow. It is added to the national road data.
import type { National } from './nepal'

export function withPass(data: National): National {
  const a = data.towns.findIndex((t) => t.id === 'd:manang'), b = data.towns.findIndex((t) => t.id === 'd:mustang')
  if (a < 0 || b < 0) return data
  const from = data.towns[a], to = data.towns[b]
  const points = Array.from({ length: 81 }, (_, i): [number, number, number] => {
    const t = i / 80, swing = Math.sin(t * Math.PI)
    return [
      from.lat + (to.lat - from.lat) * t + swing * (0.12 + 0.025 * Math.sin(t * 31)),
      from.lon + (to.lon - from.lon) * t + swing * 0.02 * Math.sin(t * 23),
      2700 + (i > 40 ? 72 : 0) + 2700 * swing ** 1.3,
    ]
  })
  return { ...data, edges: [...data.edges, { a, b, real: false, km: 40, points }] }
}

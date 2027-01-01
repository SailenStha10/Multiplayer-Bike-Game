// What makes each model recognisable: its headlamp, exhaust, frame, badges and extras.
import { CanvasTexture, Group, Mesh, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TorusGeometry } from 'three'
import type { BikeConfig } from '../config/bikes'
import { Builder, lacquer, MAT, std, type V3 } from './builder'

interface Detail {
  lamp?: 'round' | 'tiger' | 'projector' | 'ktm' | 'busa' | 'twin' | 'led' | 'rally'
  exhaust?: 'long' | 'twin' | 'belly' | 'stubby' | 'high' | 'busa'
  fork?: 'gold' | 'black'
  rim?: string
  discs?: number
  cylinders?: 2 | 4
  /** Badge on the tank and model lettering on the side panel */
  tank: string
  side: string
  badge?: string
  trellis?: string
  stripe?: string
  stripe2?: string
  extras?: ('rack' | 'guards' | 'gaiters' | 'knuckles' | 'springs' | 'hump' | 'bellypan' | 'windshield' | 'backrest' | 'jerry' | 'crash')[]
}

export const DETAIL: Record<string, Partial<Detail> & { tank: string; side: string }> = {
  pulsar220f: { lamp: 'projector', tank: 'PULSAR', side: '220F DTS-i', stripe: '#f2f2f2', stripe2: '#111111', extras: ['bellypan'] },
  classic350: { lamp: 'tiger', exhaust: 'long', tank: 'GHUMANTE', side: 'LAHURE 350', badge: '#d8b45a', stripe: '#d8b45a', extras: ['springs', 'crash'] },
  baap150: { lamp: 'round', exhaust: 'long', tank: 'GHUMANTE', side: 'Baap 150', stripe: '#263ad6', stripe2: '#d62230', extras: ['rack', 'crash'] },
  himalayan450: { lamp: 'round', tank: 'HIMALAYAN', side: '450', rim: '#141518', extras: ['rack', 'guards', 'knuckles', 'jerry', 'crash'] },
  hunter350: { lamp: 'round', exhaust: 'stubby', rim: '#141518', tank: 'ROYAL ENFIELD', side: 'HUNTER 350', stripe: '#f2f2f2', stripe2: '#e06a2b' },
  duke390: { lamp: 'ktm', exhaust: 'belly', rim: '#e8620c', trellis: '#e8620c', tank: 'KTM', side: '390 DUKE', stripe: '#111111', fork: 'gold', discs: 1 },
  speed400: { lamp: 'led', tank: 'TRIUMPH', side: 'SPEED 400', badge: '#f0d27a', stripe: '#f0d27a', fork: 'gold', discs: 1 },
  g310gs: { lamp: 'led', tank: 'BMW', side: 'G 310 GS', stripe: '#1f4e9b', stripe2: '#c5251f', trellis: '#c5251f', extras: ['rack', 'knuckles'] },
  hayabusa: { lamp: 'busa', exhaust: 'busa', cylinders: 4, tank: 'SUZUKI', side: 'HAYABUSA 隼', badge: '#d8b45a', stripe: '#c9a227', extras: ['hump', 'bellypan'], discs: 2 },
  ns200: { lamp: 'twin', exhaust: 'belly', trellis: '#d8dade', rim: '#1f3c88', tank: 'PULSAR', side: 'NS 200', stripe: '#f2f2f2', discs: 1 },
  apache200: { lamp: 'twin', exhaust: 'twin', tank: 'TVS APACHE', side: 'RTR 200 4V', stripe: '#f2f2f2', stripe2: '#111111', extras: ['bellypan'] },
  r15: { lamp: 'twin', exhaust: 'high', tank: 'YAMAHA', side: 'R15', stripe: '#f2f2f2', rim: '#1746a2', fork: 'gold', discs: 1 },
  dominar400: { lamp: 'led', exhaust: 'twin', tank: 'DOMINAR', side: '400', stripe: '#e8e8e8', extras: ['windshield', 'knuckles', 'rack', 'backrest'], discs: 1 },
  adv390: { lamp: 'ktm', rim: '#e8620c', trellis: '#e8620c', tank: 'KTM', side: '390 ADVENTURE', stripe: '#111111', extras: ['rack', 'knuckles', 'guards'] },
  xpulse200: { lamp: 'rally', exhaust: 'high', tank: 'HERO', side: 'XPulse 200', stripe: '#c5251f', stripe2: '#1f4e9b', extras: ['gaiters', 'rack', 'knuckles'] },
  crf300: { lamp: 'rally', exhaust: 'high', tank: 'HONDA', side: 'CRF 300L', stripe: '#f2f2f2', rim: '#141518', extras: ['gaiters', 'knuckles'] },
  ninja400: { lamp: 'twin', exhaust: 'stubby', cylinders: 2, trellis: '#c5251f', tank: 'Kawasaki', side: 'NINJA 400', stripe: '#111111', stripe2: '#f2f2f2', extras: ['bellypan'] },
  gt650: { lamp: 'round', exhaust: 'twin', cylinders: 2, tank: 'ROYAL ENFIELD', side: 'Continental GT', badge: '#e6e8ea', stripe: '#e6e8ea', extras: ['hump', 'springs'], discs: 1 },
  meteor350: { lamp: 'round', exhaust: 'long', tank: 'ROYAL ENFIELD', side: 'Meteor 350', badge: '#d8b45a', stripe: '#d8b45a', extras: ['windshield', 'backrest'] },
}

function lettering(text: string, color: string, width: number): Mesh {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 96
  const g = canvas.getContext('2d')!
  g.font = 'italic 800 58px system-ui'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineWidth = 7
  g.strokeStyle = '#0008'
  g.strokeText(text, 256, 50, 500)
  g.fillStyle = color
  g.fillText(text, 256, 50, 500)
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  return new Mesh(new PlaneGeometry(width, width * 0.1875), new MeshStandardMaterial({ map, transparent: true, roughness: 0.35, metalness: 0.3, depthWrite: false }))
}

interface Front { bars: number; barZ: number; axisZ(y: number): number; r: number; half: number; head: V3 }
export function detailFront(f: Builder, bike: BikeConfig, d: Partial<Detail>, at: Front) {
  const { bars, axisZ } = at
  const y = bars - 0.17, z = axisZ(y) - 0.12
  const body = lacquer(bike.color)
  if (d.lamp === 'round' || d.lamp === 'tiger') {
    f.blob([0, y, z + 0.02], [0.2, 0.2, 0.17], d.lamp === 'tiger' ? body : MAT.black)
    f.add(new TorusGeometry(0.082, 0.012, 8, 32), MAT.chrome, [0, y, z - 0.055])
    f.blob([0, y, z - 0.05], [0.155, 0.155, 0.04], MAT.lamp)
    f.box([0, y, z - 0.072], [0.14, 0.006, 0.004], MAT.chrome)
    if (d.lamp === 'tiger') {
      // The Classic's two little "tiger eye" lamps and peak.
      for (const s of [-1, 1]) { f.blob([s * 0.095, y + 0.09, z + 0.01], [0.04, 0.04, 0.05], MAT.chrome); f.blob([s * 0.095, y + 0.09, z - 0.015], [0.03, 0.03, 0.012], MAT.lamp) }
      f.shell([{ p: [0, y + 0.085, z - 0.09], w: 0.02, h: 0.006 }, { p: [0, y + 0.11, z - 0.03], w: 0.1, h: 0.012 }, { p: [0, y + 0.1, z + 0.08], w: 0.07, h: 0.01 }], body)
    }
  } else if (d.lamp === 'projector') {
    f.shell([{ p: [0, y, z - 0.1], w: 0.05, h: 0.035 }, { p: [0, y + 0.02, z - 0.04], w: 0.14, h: 0.1, n: 3 }, { p: [0, y + 0.05, z + 0.08], w: 0.13, h: 0.1, n: 3 }], body)
    f.add(new TorusGeometry(0.034, 0.008, 8, 24), MAT.chrome, [0, y + 0.01, z - 0.095])
    f.blob([0, y + 0.01, z - 0.093], [0.062, 0.062, 0.035], MAT.lamp)
    for (const s of [-1, 1]) f.box([s * 0.085, y - 0.012, z - 0.072], [0.055, 0.014, 0.012], MAT.lamp, [0, s * 0.5, s * 0.3])
    f.shell([{ p: [0, y + 0.1, z - 0.02], w: 0.09, h: 0.006 }, { p: [0, y + 0.2, z + 0.05], w: 0.05, h: 0.006 }], MAT.glass)
  } else if (d.lamp === 'ktm') {
    // Split LED headlamp with a pointed mask
    f.shell([{ p: [0, y - 0.05, z - 0.04], w: 0.02, h: 0.02 }, { p: [0, y + 0.01, z - 0.045], w: 0.09, h: 0.09, n: 4 }, { p: [0, y + 0.09, z - 0.01], w: 0.075, h: 0.035 }, { p: [0, y + 0.03, z + 0.08], w: 0.05, h: 0.05 }], lacquer('#141518'))
    for (const s of [-1, 1]) f.box([s * 0.042, y + 0.012, z - 0.09], [0.03, 0.12, 0.014], MAT.lamp, [0, 0, s * -0.35])
    f.box([0, y + 0.02, z - 0.088], [0.012, 0.15, 0.018], body)
  } else if (d.lamp === 'twin') {
    f.shell([{ p: [0, y, z - 0.09], w: 0.03, h: 0.03 }, { p: [0, y + 0.02, z - 0.04], w: 0.12, h: 0.085, n: 3 }, { p: [0, y + 0.04, z + 0.08], w: 0.09, h: 0.08 }], body)
    for (const s of [-1, 1]) { f.blob([s * 0.052, y + 0.012, z - 0.068], [0.07, 0.036, 0.05], MAT.lamp, [0, s * 0.45, s * 0.35]); f.box([s * 0.055, y + 0.047, z - 0.068], [0.07, 0.008, 0.012], MAT.black, [0, s * 0.45, s * 0.35]) }
  } else if (d.lamp === 'led') {
    f.blob([0, y, z + 0.02], [0.19, 0.18, 0.16], MAT.black)
    f.add(new TorusGeometry(0.078, 0.01, 8, 32), MAT.alloy, [0, y, z - 0.052])
    f.blob([0, y, z - 0.048], [0.145, 0.145, 0.035], MAT.glass)
    for (const dy of [-0.025, 0.025]) f.box([0, y + dy, z - 0.066], [0.075, 0.022, 0.008], MAT.lamp)
    f.add(new TorusGeometry(0.055, 0.005, 6, 24, Math.PI), MAT.lamp, [0, y, z - 0.064])
  } else if (d.lamp === 'rally') {
    f.shell([{ p: [0, y - 0.02, z - 0.06], w: 0.07, h: 0.075, n: 4 }, { p: [0, y + 0.02, z - 0.02], w: 0.1, h: 0.13, n: 4 }, { p: [0, y + 0.02, z + 0.06], w: 0.07, h: 0.09, n: 3 }], body)
    f.blob([0, y - 0.015, z - 0.064], [0.085, 0.09, 0.03], MAT.lamp)
    f.shell([{ p: [0, y + 0.13, z - 0.02], w: 0.085, h: 0.006 }, { p: [0, y + 0.24, z + 0.04], w: 0.055, h: 0.006 }], MAT.glass)
  }
  if (d.lamp === 'busa') return
  if (d.extras?.includes('gaiters')) for (const x of [-0.105, 0.105]) for (let i = 0; i < 9; i++) {
    const gy = at.r + 0.33 + i * 0.026
    f.add(new TorusGeometry(0.031, 0.011, 6, 14), MAT.rubber, [x, gy, axisZ(gy)], [Math.PI / 2 - 0.45, 0, 0])
  }
  if (d.extras?.includes('knuckles')) for (const s of [-1, 1]) f.shell([{ p: [s * 0.33, bars - 0.015, at.barZ - 0.11], w: 0.03, h: 0.03 }, { p: [s * 0.36, bars + 0.005, at.barZ - 0.085], w: 0.085, h: 0.045, n: 3 }, { p: [s * 0.39, bars, at.barZ - 0.05], w: 0.05, h: 0.028 }], lacquer(d.stripe === '#111111' ? '#141518' : bike.color))
  if (d.extras?.includes('windshield')) f.shell([{ p: [0, bars + 0.02, at.head[2] - 0.15], w: 0.13, h: 0.007 }, { p: [0, bars + 0.18, at.head[2] - 0.1], w: 0.16, h: 0.007 }, { p: [0, bars + 0.31, at.head[2] - 0.02], w: 0.09, h: 0.007 }], MAT.glass)
}

interface Frame { seat: number; bars: number; half: number; r: number; tankW: number; tankH: number; tankY: number; headZ: number; tailUp: number }
export function detailFrame(b: Builder, group: Group, bike: BikeConfig, d: Partial<Detail>, at: Frame) {
  const { seat, half, tankW, tankY, headZ } = at
  const body = lacquer(bike.color)
  const has = (x: NonNullable<Detail['extras']>[number]) => !!d.extras?.includes(x)

  // Badges and lettering on both sides
  for (const s of [-1, 1]) {
    const tank = lettering(d.tank ?? '', d.badge ?? '#ffffff', 0.27)
    tank.name = 'tank_name'
    tank.position.set(s * (tankW * 1.06 + 0.012), tankY + 0.035, -0.17)
    tank.rotation.y = (s * Math.PI) / 2
    const side = lettering(d.side ?? '', d.badge ?? '#ffffff', 0.25)
    side.position.set(s * 0.152, seat - 0.155, 0.21)
    side.rotation.y = (s * Math.PI) / 2
    group.add(tank, side)
    if (d.stripe) b.box([s * (tankW * 1.04), tankY - 0.012, -0.16], [0.006, 0.014, 0.24], lacquer(d.stripe), [0.05, 0, 0])
    if (d.stripe2) b.box([s * (tankW * 1.02), tankY - 0.034, -0.15], [0.006, 0.014, 0.2], lacquer(d.stripe2), [0.05, 0, 0])
  }

  if (d.trellis) {
    const paint = lacquer(d.trellis)
    for (const s of [-1, 1]) {
      const x = s * 0.135
      const top: V3[] = [[x, seat - 0.06, headZ + 0.12], [x, seat - 0.11, -0.2], [x, seat - 0.14, -0.04], [x, seat - 0.11, 0.14]]
      const low: V3[] = [[x, seat - 0.2, headZ + 0.1], [x, seat - 0.3, -0.21], [x, seat - 0.33, -0.02], [x, 0.46, 0.14]]
      for (let i = 0; i < 3; i++) {
        b.rod(top[i], top[i + 1], 0.017, paint); b.rod(low[i], low[i + 1], 0.017, paint)
        b.rod(top[i], low[i + 1], 0.012, paint); b.rod(low[i], top[i], 0.012, paint)
      }
    }
  }

  // Extra cylinders show as more header pipes.
  if (d.cylinders) for (let i = 0; i < d.cylinders; i++) {
    const x = -0.09 + (i * 0.18) / (d.cylinders - 1)
    b.tube([[x, 0.6, -0.26], [x, 0.44, -0.37], [x * 0.7, 0.24, -0.27], [x * 0.5 + 0.06, 0.23, -0.08]], 0.019, MAT.chrome)
  }

  const chrome = d.exhaust === 'long' || d.exhaust === 'twin'
  const metal = chrome ? MAT.chrome : MAT.alloy
  const header: V3[] = [[0.04, 0.62, -0.27], [0.1, 0.45, -0.38], [0.11, 0.24, -0.26], [0.13, 0.23, 0.08]]
  const can = (from: V3, to: V3, radius: number, mat = chrome ? MAT.chrome : MAT.cast) => {
    b.rod(from, to, radius * 0.82, mat, radius)
    b.blob(to, [radius * 1.7, radius * 1.7, 0.05], MAT.black)
    b.blob([to[0], to[1], to[2] + 0.012], [radius * 0.7, radius * 0.7, 0.04], MAT.alloy)
  }
  if (d.exhaust === 'long') {
    b.tube([...header, [0.18, 0.3, half - 0.4]], 0.028, metal)
    can([0.18, 0.3, half - 0.4], [0.2, 0.34, half + 0.28], 0.055)
  } else if (d.exhaust === 'twin') {
    for (const s of [-1, 1]) {
      b.tube(header.map(([x, y, z]) => [x * s, y, z] as V3).concat([[0.18 * s, 0.33, half - 0.4]]), 0.026, metal)
      can([0.18 * s, 0.33, half - 0.4], [0.2 * s, 0.43, half + 0.18], 0.05)
    }
  } else if (d.exhaust === 'belly') {
    b.tube([...header.slice(0, 3), [0.08, 0.22, -0.14]], 0.028, metal)
    b.shell([{ p: [0.06, 0.22, -0.18], w: 0.05, h: 0.045 }, { p: [0.07, 0.22, 0], w: 0.11, h: 0.075, n: 3.5 }, { p: [0.11, 0.24, 0.16], w: 0.06, h: 0.055 }], MAT.cast)
    b.blob([0.13, 0.25, 0.18], [0.08, 0.06, 0.06], MAT.black)
  } else if (d.exhaust === 'stubby') {
    b.tube([...header, [0.17, 0.32, half - 0.34]], 0.027, metal)
    can([0.17, 0.32, half - 0.34], [0.19, 0.44, half - 0.02], 0.062)
  } else if (d.exhaust === 'high') {
    b.tube([...header, [0.17, seat - 0.3, half - 0.4], [0.17, seat - 0.19, half - 0.22]], 0.026, metal)
    can([0.17, seat - 0.19, half - 0.22], [0.17, seat - 0.11, half + 0.14], 0.055)
  } else if (d.exhaust === 'busa') {
    for (const s of [-1, 1]) {
      b.tube([[0.05 * s, 0.3, -0.3], [0.13 * s, 0.22, 0], [0.18 * s, 0.34, half - 0.42]], 0.03, metal)
      can([0.18 * s, 0.34, half - 0.42], [0.21 * s, 0.46, half + 0.16], 0.075, MAT.alloy)
    }
  }

  if (d.lamp === 'busa') {
    // Ram-air intakes either side of the nose
    for (const s of [-1, 1]) b.blob([s * 0.12, seat - 0.05, headZ - 0.2], [0.07, 0.035, 0.1], MAT.black, [0, s * 0.5, s * 0.3])
  }
  if (has('hump')) b.shell([{ p: [0, seat + at.tailUp - 0.005, half - 0.18], w: 0.09, h: 0.02 }, { p: [0, seat + at.tailUp + 0.035, half - 0.04], w: 0.1, h: 0.06, n: 3 }, { p: [0, seat + at.tailUp + 0.015, half + 0.12], w: 0.04, h: 0.03 }], body)
  if (has('rack')) {
    const y = seat + 0.035
    for (const x of [-0.13, 0.13]) b.tube([[x, seat - 0.08, half - 0.14], [x, y, half - 0.02], [x, y, half + 0.2]], 0.012, MAT.black)
    for (const z of [half + 0.04, half + 0.12, half + 0.2]) b.rod([-0.13, y, z], [0.13, y, z], 0.01, MAT.black)
  }
  if (has('jerry')) for (const s of [-1, 1]) b.box([s * 0.19, seat - 0.12, -0.34], [0.07, 0.2, 0.12], std('#2b2f26', 0.2, 0.7))
  if (has('guards')) for (const s of [-1, 1]) {
    b.tube([[s * 0.1, seat + 0.04, headZ + 0.05], [s * 0.245, seat - 0.01, headZ + 0.02], [s * 0.25, seat - 0.24, headZ + 0.08], [s * 0.12, seat - 0.3, headZ + 0.2]], 0.012, MAT.black)
    b.rod([s * 0.245, seat - 0.12, headZ + 0.03], [s * 0.13, seat - 0.12, headZ + 0.16], 0.009, MAT.black)
  }
  if (has('crash')) for (const s of [-1, 1]) b.tube([[s * 0.08, 0.66, -0.36], [s * 0.3, 0.6, -0.34], [s * 0.31, 0.42, -0.3], [s * 0.1, 0.3, -0.22]], 0.016, has('springs') ? MAT.chrome : MAT.black)
  if (has('springs')) for (const s of [-1, 1]) {
    // Sprung saddle
    b.tube(Array.from({ length: 33 }, (_, i) => [s * 0.075 + Math.cos(i * 1.18) * 0.025, seat - 0.14 + i * 0.0025, 0.3 + Math.sin(i * 1.18) * 0.025] as V3), 0.006, MAT.chrome)
  }
  if (has('bellypan')) b.shell([{ p: [0, 0.22, -0.32], w: 0.05, h: 0.035 }, { p: [0, 0.19, -0.14], w: 0.13, h: 0.05, n: 4 }, { p: [0, 0.22, 0.08], w: 0.09, h: 0.035 }], body)
  if (has('backrest')) {
    for (const x of [-0.08, 0.08]) b.rod([x, seat - 0.06, half - 0.02], [x, seat + 0.26, half + 0.08], 0.012, MAT.chrome)
    b.blob([0, seat + 0.23, half + 0.065], [0.2, 0.14, 0.05], MAT.leather)
  }
}

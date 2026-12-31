// The valley's birds: pigeons that walk, peck, burst up when someone comes close, wheel round and land
// again, and black kites turning on spread wings high over the town. Each kind is one shape with its wings
// both folded and spread; the graphics card opens and beats them, so a whole flock is one draw.
import { BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshDepthMaterial, MeshStandardMaterial, Quaternion, RGBADepthPacking, Vector3, type WebGLProgramParametersWithUniforms } from 'three'

type V = [number, number, number]
type Tone = (part: 'body' | 'head' | 'bill' | 'eye' | 'leg' | 'arm' | 'hand' | 'tail', along: number, across: number) => string
interface Kind { /** Body outline from tail to neck: along, up, half width, half height */ body: V4[]; head: V4[]; bill: number; span: number; chord: number; /** How far the wing tips sweep back */ sweep: number; fingers: number; tail: number; fork: number; legs: number; tone: Tone }
type V4 = [number, number, number, number]

/** The shape of one bird, nose along +z, its feet at the origin. `folded` is where each corner lies with the
 *  wings shut; `joint` says what moves it: x -1 or 1 a wing, 2 the head, 3 the legs; y how far out along the wing. */
export function birdShape(k: Kind): BufferGeometry {
  const pos: number[] = [], folded: number[] = [], joint: number[] = [], col: number[] = [], normal: number[] = [], c = new Color()
  const a3 = new Vector3(), b3 = new Vector3()
  const tri = (p: V[], f: V[], j: [number, number][], tones: string[]) => {
    a3.set(p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]); b3.set(p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2])
    a3.cross(b3).normalize()
    for (let i = 0; i < 3; i++) { pos.push(...p[i]); folded.push(...f[i]); joint.push(...j[i]); normal.push(a3.x, a3.y, a3.z); c.set(tones[i]); col.push(c.r, c.g, c.b) }
  }
  const quad = (p: V[], f: V[], j: [number, number][], t: string[]) => { for (const q of [[0, 1, 2], [0, 2, 3]]) tri(q.map((i) => p[i]), q.map((i) => f[i]), q.map((i) => j[i]), q.map((i) => t[i])) }
  /** Rings round a line, smooth, closed at both ends. */
  const loft = (rings: V4[], sides: number, part: 'body' | 'head', move: number) => {
    const at = (i: number, s: number): V => { const [z, y, w, h] = rings[i], a = (s / sides) * Math.PI * 2; return [Math.sin(a) * w, y + Math.cos(a) * h, z] }
    const from = normal.length
    for (let i = 0; i + 1 < rings.length; i++) for (let s = 0; s < sides; s++) {
      const p = [at(i, s), at(i, s + 1), at(i + 1, s + 1), at(i + 1, s)], tones = [[i, s], [i, s + 1], [i + 1, s + 1], [i + 1, s]].map(([a, b]) => k.tone(part, a / (rings.length - 1), Math.cos((b / sides) * Math.PI * 2)))
      quad(p, p, Array(4).fill([move, 0]), tones)
    }
    // Smooth round the body rather than facet by facet.
    for (let n = from; n < normal.length; n += 3) {
      const x = pos[n], y = pos[n + 1], z = pos[n + 2], r = rings.reduce((m, q) => (Math.abs(q[0] - z) < Math.abs(m[0] - z) ? q : m)), l = Math.hypot(x / (r[2] || 1e-3) ** 2, (y - r[1]) / (r[3] || 1e-3) ** 2) || 1
      normal[n] = x / (r[2] || 1e-3) ** 2 / l; normal[n + 1] = (y - r[1]) / (r[3] || 1e-3) ** 2 / l; normal[n + 2] = 0
    }
  }
  loft(k.body, 10, 'body', 0)
  loft(k.head, 8, 'head', 2)
  // Bill and eyes.
  const nose = k.head[k.head.length - 1], hz = nose[0], hy = nose[1], w = nose[2] * 1.1 + 0.004
  const tip: V = [0, hy - k.bill * 0.35, hz + k.bill], bill = k.tone('bill', 0, 0)
  for (const [a, b] of [[[-w, hy, hz], [w, hy, hz]], [[w, hy, hz], [0, hy - w, hz]], [[0, hy - w, hz], [-w, hy, hz]], [[-w, hy, hz], [0, hy + w * 0.8, hz - 0.004]], [[0, hy + w * 0.8, hz - 0.004], [w, hy, hz]]] as [V, V][]) tri([a, b, tip], [a, b, tip], Array(3).fill([2, 0]), [bill, bill, k.tone('bill', 1, 0)])
  const mid = k.head[Math.floor(k.head.length / 2)]
  for (const s of [-1, 1]) {
    const e = mid[2] * 0.3, at = (a: number, r: number): V => [s * (mid[2] * 0.97 + (r ? 0 : 0.002)), mid[1] + mid[3] * 0.18 + Math.sin(a) * r, mid[0] + 0.006 + Math.cos(a) * r]
    for (let i = 0; i < 6; i++) { const p = [at(0, 0), at((i * Math.PI) / 3, e), at(((i + 1) * Math.PI) / 3, e)]; tri(s > 0 ? [p[0], p[2], p[1]] : p, s > 0 ? [p[0], p[2], p[1]] : p, Array(3).fill([2, 0]), [k.tone('eye', 0, 0), k.tone('eye', 1, 0), k.tone('eye', 1, 0)]) }
  }
  // Tail: a fan that opens in flight; shut, its feathers lie over one another.
  const root = k.body[0], n = 6
  for (let i = 0; i < n; i++) {
    const edge = (q: number, open: number, far: boolean): V => { const u = (q / n) * 2 - 1, a = u * open; return [Math.sin(a) * (far ? k.tail : 0.01) + u * 0.012, root[1] + 0.004 - Math.abs(u) * 0.006, root[0] + 0.02 - Math.cos(a) * (far ? k.tail * (1 + k.fork * (Math.abs(u) - 0.5)) : 0)] }
    const p = (open: number) => [edge(i, open, false), edge(i, open, true), edge(i + 1, open, true), edge(i + 1, open, false)]
    const out = k.tone('tail', 1, i / (n - 1)), near = k.tone('tail', 0, i / (n - 1))
    quad(p(0.55), p(0.13), Array(4).fill([0, 0]), [near, out, out, near])
  }
  // Wings: an arm and a hand, with the flight feathers parted at the tip. Shut, they lie along the flanks.
  const shoulder = k.body[Math.floor(k.body.length * 0.68)], sy = shoulder[1] + shoulder[3] * 0.45, sx = shoulder[2] * 0.75, sz = shoulder[0]
  const cells = 9
  for (const s of [-1, 1]) {
    /** f out along the wing 0 to 1; q 0 at its front edge, 1 at the back. */
    const spread = (f: number, q: number): V => {
      const front = sz + 0.02 + k.chord * (f < 0.42 ? f * 0.5 : 0.21 - (f - 0.42) ** 1.6 * k.sweep), deep = k.chord * (f < 0.5 ? 1 : 1 - (f - 0.5) ** 2 * 2.6)
      return [s * (sx + f * k.span), sy + 0.012 * Math.sin(Math.PI * q) - f * 0.004, front - q * deep]
    }
    const shut = (f: number, q: number): V => {
      // The arm runs back along the flank and the long feathers cross over the tail.
      const back = root[0] - k.tail * 0.62, z = sz + 0.03 + (back - sz - 0.03) * Math.min(1, f * 0.55 + q * 0.45), body = k.body.reduce((m, r) => (Math.abs(r[0] - z) < Math.abs(m[0] - z) ? r : m)), up = 1 - Math.min(1, q * 0.9 + 0.1 * f)
      const wide = Math.max(0.012, body[2] * 1.06)
      return [s * wide * (0.55 + 0.45 * Math.sin(up * Math.PI * 0.5 + 0.55)), body[1] + body[3] * (0.75 - up * 0.95) + 0.004, z]
    }
    for (let i = 0; i < cells; i++) for (let q = 0; q < 3; q++) {
      const f0 = i / cells, f1 = (i + 1) / cells, q0 = q / 3, q1 = (q + 1) / 3, part = f0 < 0.45 ? 'arm' : 'hand'
      // Gaps between the last feathers.
      const pinch = q === 2 && f0 > 0.55 && k.fingers ? k.fingers / cells : 0
      const c4: [number, number][] = [[f0, q0], [f1, q0], [f1 - pinch, q1], [f0, q1]]
      const p = c4.map(([f, r]) => spread(f, r)), g = c4.map(([f, r]) => shut(f, r)), j = c4.map(([f]) => [s, f] as [number, number]), t = c4.map(([f, r]) => k.tone(part, f, r))
      if (s > 0) quad(p, g, j, t); else quad([...p].reverse(), [...g].reverse(), [...j].reverse(), [...t].reverse())
    }
  }
  // Legs and toes.
  if (k.legs) for (const s of [-1, 1]) {
    const x = s * 0.022, y = k.legs, r = 0.0035, leg = k.tone('leg', 0, 0), bar = (a: V, b: V, w0: number) => { const p: V[] = [[a[0] - w0, a[1], a[2]], [a[0] + w0, a[1], a[2]], [b[0] + w0, b[1], b[2]], [b[0] - w0, b[1], b[2]]], q: V[] = [[a[0], a[1] + w0, a[2] - w0], [a[0], a[1] - w0, a[2] + w0], [b[0], b[1] - w0, b[2] + w0], [b[0], b[1] + w0, b[2] - w0]]; quad(p, p, Array(4).fill([3, s]), Array(4).fill(leg)); quad(q, q, Array(4).fill([3, s]), Array(4).fill(leg)) }
    bar([x, y + 0.02, -0.004], [x, 0.004, 0.004], r)
    for (const [dx, dz] of [[-0.012, 0.028], [0, 0.034], [0.012, 0.028], [0, -0.016]]) bar([x, 0.004, 0.004], [x + dx, 0.002, 0.004 + dz], r * 0.8)
  }
  const g = new BufferGeometry()
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(normal, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3))
  g.setAttribute('folded', new Float32BufferAttribute(folded, 3)); g.setAttribute('joint', new Float32BufferAttribute(joint, 2))
  return g
}

const PIGEON: Kind = {
  body: [[-0.125, 0.098, 0.01, 0.008], [-0.095, 0.1, 0.03, 0.022], [-0.05, 0.102, 0.05, 0.043], [0, 0.106, 0.059, 0.055], [0.045, 0.114, 0.056, 0.055], [0.078, 0.128, 0.045, 0.045], [0.098, 0.146, 0.031, 0.032], [0.108, 0.164, 0.022, 0.022]],
  head: [[0.09, 0.152, 0.023, 0.022], [0.101, 0.176, 0.02, 0.019], [0.112, 0.196, 0.0225, 0.0225], [0.127, 0.2, 0.0215, 0.021], [0.139, 0.197, 0.015, 0.014], [0.146, 0.194, 0.006, 0.006]],
  bill: 0.02, span: 0.3, chord: 0.125, sweep: 0.95, fingers: 0.35, tail: 0.115, fork: 0, legs: 0.05,
  tone: (part, a, b) => part === 'body' ? (a > 0.72 ? (b > 0.2 ? '#3f5f58' : '#5d4a68') : b > 0.3 ? '#8d95a1' : '#7a828f')
    : part === 'head' ? (a < 0.35 ? '#46655c' : '#525c6b') : part === 'bill' ? (a ? '#2b2a2c' : '#d9d4cc') : part === 'eye' ? (a ? '#d5642a' : '#120c0a') : part === 'leg' ? '#b8473f'
      : part === 'tail' ? (a ? '#33383f' : '#7f8894')
        // Two dark bars across a pale wing, darker at the tips.
        : part === 'arm' ? (b > 0.6 && b < 0.7 ? '#2f343b' : b > 0.9 ? '#454b54' : '#a7aeb8') : a > 0.85 || b > 0.9 ? '#3b4048' : '#868e9a',
}
const KITE: Kind = {
  body: [[-0.24, 0.1, 0.02, 0.016], [-0.17, 0.1, 0.05, 0.04], [-0.08, 0.1, 0.08, 0.065], [0.02, 0.1, 0.09, 0.075], [0.11, 0.104, 0.08, 0.068], [0.18, 0.11, 0.055, 0.05]],
  head: [[0.15, 0.108, 0.052, 0.048], [0.2, 0.116, 0.045, 0.042], [0.235, 0.118, 0.042, 0.038], [0.265, 0.114, 0.028, 0.026], [0.28, 0.11, 0.013, 0.013]],
  bill: 0.035, span: 0.72, chord: 0.25, sweep: 0.8, fingers: 0.6, tail: 0.27, fork: 0.28, legs: 0,
  tone: (part, a, b) => part === 'body' ? (b > 0 ? '#4b3524' : '#6b4d34') : part === 'head' ? '#7a624c' : part === 'bill' ? '#2a2521' : part === 'eye' ? '#1a120c' : part === 'tail' ? (a ? '#4a3524' : '#6a4c33')
    : part === 'arm' ? (b < 0.4 ? '#6b4e35' : '#3b2a1e') : a > 0.6 && a < 0.8 && b < 0.7 ? '#a08a70' : '#2a1e16',
}

/** Opens, folds and beats the wings, dips the head and tucks the legs: `state` is how far the wings are open,
 *  their beat, how far the head is down, and how far the legs are drawn up. */
const MOVE = `
attribute vec3 folded; attribute vec2 joint; attribute vec4 state;
vec3 birdMove(vec3 spread, inout vec3 n) {
  float open = state.x;
  vec3 p = mix(folded, spread, open);
  if (abs(joint.x) < 1.5 && joint.x != 0.0) {
    float s = joint.x, root = ROOTX, y0 = ROOTY, out1 = max(0.0, abs(p.x) - root);
    // The hand follows a little behind the arm.
    float a = open * (sin(state.y) * 0.95 * BEAT + 0.12), b = open * sin(state.y - 0.9) * 0.55 * BEAT * smoothstep(0.35, 1.0, joint.y);
    float t = a + b;
    p.x = mix(p.x, s * (root + out1 * cos(t)), open); p.y += out1 * sin(t) * open;
    p.z -= open * joint.y * max(0.0, cos(state.y)) * 0.05 * BEAT;
    n = mix(normalize(vec3(s * 0.9, 0.45, 0.0)), vec3(-s * sin(t), cos(t), 0.0), open);
  } else if (joint.x == 2.0) {
    float d = state.z * 1.25; vec2 o = p.yz - vec2(NECKY, NECKZ); float c = cos(d), q = sin(d);
    p.yz = vec2(NECKY, NECKZ) + vec2(o.x * c - o.y * q, o.x * q + o.y * c) + vec2(-0.055, 0.02) * state.z;
    vec2 m = n.yz; n.yz = vec2(m.x * c - m.y * q, m.x * q + m.y * c);
  } else if (joint.x == 3.0) {
    float d = state.w > 0.0 ? state.w * 1.3 : 0.0; float hip = LEG; vec2 o = p.yz - vec2(hip, 0.0);
    // Walking: one foot forward, the other back.
    if (state.w < 0.0) d = joint.y * sin(-state.w) * 0.42;
    p.yz = vec2(hip, 0.0) + vec2(o.x * cos(d) + o.y * sin(d), o.x * sin(d) + o.y * cos(d)) ;
  }
  return p;
}`

function plumage(k: Kind, beat: number) {
  const s = k.body[Math.floor(k.body.length * 0.68)], n = k.head[0], g = (v: number) => v.toFixed(4)
  const code = MOVE.replaceAll('ROOTX', g(s[2] * 0.75)).replaceAll('ROOTY', g(s[1])).replaceAll('NECKY', g(n[1])).replaceAll('NECKZ', g(n[0])).replaceAll('LEG', g(k.legs + 0.02)).replaceAll('BEAT', g(beat))
  const inject = (shader: WebGLProgramParametersWithUniforms) => {
    shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>${code}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n  vec3 birdAt = birdMove(position, objectNormal);')
      .replace('#include <begin_vertex>', shader.vertexShader.includes('#include <beginnormal_vertex>') && !shader.vertexShader.includes('#ifdef USE_DISPLACEMENTMAP') ? 'vec3 transformed = birdAt;' : 'vec3 birdN = vec3(0.0, 1.0, 0.0); vec3 transformed = birdMove(position, birdN);')
  }
  const look = new MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.05, side: DoubleSide }), shadow = new MeshDepthMaterial({ depthPacking: RGBADepthPacking, side: DoubleSide })
  look.onBeforeCompile = shadow.onBeforeCompile = inject
  look.customProgramCacheKey = shadow.customProgramCacheKey = () => `bird${k.span}`
  return { look, shadow }
}

type Mode = 'walk' | 'peck' | 'look' | 'fly' | 'land'
interface Bird { x: number; y: number; z: number; vx: number; vy: number; vz: number; h: number; bank: number; mode: Mode; until: number; open: number; beat: number; dip: number; legs: number; tx: number; tz: number; own: number; startle: number }
interface Flock { x: number; z: number; r: number; mesh: InstancedMesh; state: InstancedBufferAttribute; birds: Bird[]; near: boolean }

/** How near someone may come before a pigeon goes up. */
const SHY = 3.2

export function makeBirds(ground: (x: number, z: number) => number, places: number[][]) {
  const root = new Group(), pigeon = birdShape(PIGEON), kiteShape = birdShape(KITE), pigeonLook = plumage(PIGEON, 1), kiteLook = plumage(KITE, 0.42)
  const matrix = new Matrix4(), turn = new Quaternion(), lean = new Quaternion(), at = new Vector3(), size = new Vector3(), up = new Vector3(0, 1, 0), ahead = new Vector3(0, 0, 1), side = new Vector3(1, 0, 0)
  const flockOf = (shape: BufferGeometry, look: ReturnType<typeof plumage>, n: number) => {
    // Its own copy of the list of parts, for each flock's birds move by themselves; the corners are shared.
    const g = new BufferGeometry()
    for (const [name, a] of Object.entries(shape.attributes)) g.setAttribute(name, a)
    const state = new InstancedBufferAttribute(new Float32Array(n * 4), 4)
    state.setUsage(DynamicDrawUsage)
    g.setAttribute('state', state)
    const mesh = new InstancedMesh(g, look.look, n)
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.customDepthMaterial = look.shadow
    mesh.frustumCulled = false
    mesh.castShadow = true
    root.add(mesh)
    return { mesh, state }
  }
  const seen = new Set<string>(), shade = new Color()
  const flocks: Flock[] = places.filter((p) => { const key = p.join(); return !seen.has(key) && !!seen.add(key) }).map(([x, z, r, n]) => {
    const { mesh, state } = flockOf(pigeon, pigeonLook, n)
    const birds = Array.from({ length: n }, (_, i): Bird => {
      // Mostly blue-grey, some dark, a few brown or nearly white.
      mesh.setColorAt(i, shade.set(['#ffffff', '#c9ced8', '#f4f2f0', '#8d919b', '#ffffff', '#b99a86', '#dfe3ea', '#6f737c', '#ffffff', '#ffffff', '#d9d9dc'][(i * 7) % 11]).multiplyScalar(i % 23 === 5 ? 1.9 : 1))
      const a = i * 2.39996, d = r * Math.sqrt((i + 0.5) / n), px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d
      return { x: px, y: ground(px, pz), z: pz, vx: 0, vy: 0, vz: 0, h: i * 1.9, bank: 0, mode: 'look', until: (i % 9) * 0.4, open: 0, beat: i, dip: 0, legs: 0, tx: px, tz: pz, own: (i * 0.618) % 1, startle: 0 }
    })
    return { x, z, r, mesh, state, birds, near: false }
  })
  const KITES = 6, kites = flockOf(kiteShape, kiteLook, KITES)
  kites.mesh.castShadow = false

  function ground_(b: Bird, f: Flock, time: number, dt: number) {
    if (time > b.until) {
      const next = Math.random()
      b.mode = next < 0.42 ? 'peck' : next < 0.82 ? 'walk' : 'look'
      b.until = time + (b.mode === 'peck' ? 1.2 + Math.random() * 2.6 : b.mode === 'walk' ? 0.8 + Math.random() * 2.4 : 0.6 + Math.random() * 1.8)
      if (b.mode === 'walk') {
        const a = Math.random() * 6.283, d = f.r * Math.sqrt(Math.random())
        // Toward a new crumb, never far off, and back in if it has strayed.
        const tx = f.x + Math.cos(a) * d, tz = f.z + Math.sin(a) * d
        b.tx = tx; b.tz = tz
      }
    }
    let dip = 0
    if (b.mode === 'walk') {
      const want = Math.atan2(b.tx - b.x, b.tz - b.z), off = Math.atan2(Math.sin(want - b.h), Math.cos(want - b.h)), pace = 0.24 + b.own * 0.12
      b.h += Math.max(-4 * dt, Math.min(4 * dt, off))
      b.x += Math.sin(b.h) * pace * dt; b.z += Math.cos(b.h) * pace * dt
      b.beat += dt * 13
      if (Math.hypot(b.tx - b.x, b.tz - b.z) < 0.15) b.until = 0
      // The head stays put while the body walks under it, then jerks on.
      dip = 0.1 + 0.12 * Math.max(0, Math.sin(b.beat * 2))
    } else if (b.mode === 'peck') dip = Math.max(0, Math.sin(time * (5 + b.own * 3) + b.own * 9)) ** 0.6 * (Math.sin(time * 0.9 + b.own * 20) > -0.5 ? 1 : 0.25)
    else b.h += Math.sin(time * 1.3 + b.own * 30) * dt * 0.5
    b.dip += (dip - b.dip) * Math.min(1, dt * 16)
    b.y = ground(b.x, b.z)
    b.legs = b.mode === 'walk' ? -b.beat : -Math.PI * 1000
    b.open = Math.max(0, b.open - dt * 3.5)
    b.bank *= Math.max(0, 1 - dt * 6)
  }

  function air(b: Bird, f: Flock, time: number, dt: number, clear: boolean) {
    const land = ground(b.x, b.z)
    let tx: number, ty: number, tz: number, top = 8.5
    if (b.mode === 'fly') {
      // The flock wheels as one, each a little way from the next.
      const a = time * 0.62 + (f.x % 7) + (b.own - 0.5) * 1.5, r = f.r * 0.9 + 5 + b.own * 3.5
      tx = f.x + Math.cos(a) * r; tz = f.z + Math.sin(a) * r; ty = ground(f.x, f.z) + 5.5 + ((b.own * 7) % 1) * 3.6 + Math.sin(time * 0.8 + b.own * 6) * 0.8
      if (time > b.until && clear) { b.mode = 'land'; const q = Math.random() * 6.283, d = f.r * Math.sqrt(Math.random()); b.tx = f.x + Math.cos(q) * d; b.tz = f.z + Math.sin(q) * d }
    } else {
      const d = Math.hypot(b.tx - b.x, b.tz - b.z)
      tx = b.tx; tz = b.tz; ty = ground(b.tx, b.tz) + Math.min(6, d * 0.42)
      top = Math.max(0.7, Math.min(7, d * 1.3))
      if (d < 0.35 && b.y < land + 0.12) { b.mode = 'look'; b.until = time + 0.5 + Math.random(); b.vx = b.vy = b.vz = 0; b.y = land; return }
      if (!clear) { b.mode = 'fly'; b.until = time + 5 + b.own * 4 }
    }
    const dx = tx - b.x, dy = ty - b.y, dz = tz - b.z, l = Math.hypot(dx, dy, dz) || 1, pull = b.mode === 'land' ? 5 : 2.6
    b.vx += ((dx / l) * top - b.vx) * Math.min(1, dt * pull); b.vz += ((dz / l) * top - b.vz) * Math.min(1, dt * pull); b.vy += ((dy / l) * Math.min(top, 5) - b.vy) * Math.min(1, dt * pull)
    b.x += b.vx * dt; b.y = Math.max(land, b.y + b.vy * dt); b.z += b.vz * dt
    const pace = Math.hypot(b.vx, b.vz)
    if (pace > 0.3) {
      const off = Math.atan2(Math.sin(Math.atan2(b.vx, b.vz) - b.h), Math.cos(Math.atan2(b.vx, b.vz) - b.h)), step = Math.max(-6 * dt, Math.min(6 * dt, off))
      b.h += step
      b.bank += (Math.max(-0.9, Math.min(0.9, (-step / Math.max(dt, 1e-3)) * 0.5)) - b.bank) * Math.min(1, dt * 5)
    }
    b.open = Math.min(1, b.open + dt * 7)
    // Hard beats going up and settling, and short glides in between.
    const glide = b.mode === 'fly' && b.vy < 0.5 && Math.sin(time * 0.9 + b.own * 6.28) > 0.72
    b.beat = glide ? b.beat + (Math.round(b.beat / 6.2832) * 6.2832 + 0.35 - b.beat) * Math.min(1, dt * 8) : b.beat + dt * (b.vy > 1 || b.mode === 'land' ? 50 : 38)
    b.legs = b.mode === 'land' && b.y < land + 2 ? 0.001 : Math.min(1, Math.max(0, b.legs) + dt * 4)
    b.dip *= Math.max(0, 1 - dt * 8)
  }

  const write = (mesh: InstancedMesh, state: InstancedBufferAttribute, i: number, x: number, y: number, z: number, h: number, pitch: number, bank: number, scale: number, open: number, beat: number, dip: number, legs: number) => {
    turn.setFromAxisAngle(up, h)
    if (pitch) turn.multiply(lean.setFromAxisAngle(side, pitch))
    if (bank) turn.multiply(lean.setFromAxisAngle(ahead, bank))
    mesh.setMatrixAt(i, matrix.compose(at.set(x, y, z), turn, size.setScalar(scale)))
    state.setXYZW(i, open, beat % 6283.1853, dip, legs)
  }

  return {
    root,
    count: flocks.length,
    update(x: number, z: number, time: number, dt: number) {
      for (const f of flocks) {
        const away = Math.hypot(f.x - x, f.z - z)
        f.mesh.visible = away < 130
        if (!f.mesh.visible) continue
        const clear = away > f.r + 5
        f.birds.forEach((b, i) => {
          if (b.mode === 'fly' || b.mode === 'land') air(b, f, time, dt, clear)
          else {
            const d = Math.hypot(b.x - x, b.z - z)
            // One goes up, and those behind it a moment later.
            if (d < SHY && !b.startle) b.startle = time
            else if (!b.startle && away < f.r + SHY && d < SHY + 5 && f.birds[(i + 1) % f.birds.length].mode === 'fly') b.startle = time + 0.08 + b.own * 0.5
            if (b.startle && time >= b.startle) { b.startle = 0; b.mode = 'fly'; b.until = time + 7 + b.own * 6; b.vy = 3.4 + b.own; const a = Math.atan2(b.x - x, b.z - z) + (b.own - 0.5); b.vx = Math.sin(a) * 2.5; b.vz = Math.cos(a) * 2.5; b.legs = 0 }
            else ground_(b, f, time, dt)
          }
          const flying = b.mode === 'fly' || b.mode === 'land', slow = 1 - Math.min(1, Math.hypot(b.vx, b.vz) / 5)
          // Nose up while climbing steeply or settling.
          write(f.mesh, f.state, i, b.x, b.y, b.z, b.h, flying ? -Math.max(-0.35, Math.min(0.8, b.vy * 0.09 + slow * 0.7)) : 0, flying ? b.bank : 0, 1.12, b.open, b.beat, b.dip, b.legs)
        })
        f.mesh.instanceMatrix.needsUpdate = f.state.needsUpdate = true
      }
      // Kites ride the warm air in wide slow circles, beating their wings only now and then. Their circles
      // stand at fixed places a few hundred metres apart; the ones round the rider are drawn.
      const gx = Math.floor(x / 420), gz = Math.floor(z / 420)
      for (let i = 0; i < KITES; i++) {
        const cx = gx + (i % 3) - 1, cz = gz + Math.floor(i / 3), s = Math.abs(Math.sin(cx * 12.9898 + cz * 78.233) * 43758.5453) % 1
        const r = 24 + s * 30, way = s > 0.5 ? 1 : -1, a = (time * 7.5 * way) / r + s * 40, ox = (cx + 0.2 + 0.6 * s) * 420, oz = (cz + 0.2 + ((s * 7) % 1) * 0.6) * 420
        const y = ground(ox, oz) + 46 + s * 34 + Math.sin(time * 0.11 + s * 30) * 7, flap = Math.max(0, Math.sin(time * 0.35 + s * 50) - 0.86) * 7
        write(kites.mesh, kites.state, i, ox + Math.cos(a) * r, y, oz + Math.sin(a) * r, way > 0 ? -a : Math.PI - a, 0, way * 0.42, 1.25, 1, flap > 0 ? time * 13 : 0.25 + Math.sin(time * 0.9 + s * 9) * 0.12, 0, 0)
      }
      kites.mesh.instanceMatrix.needsUpdate = kites.state.needsUpdate = true
    },
    dispose() {
      for (const o of [...flocks.map((f) => f.mesh), kites.mesh]) { o.dispose(); o.geometry.dispose() }
      for (const k of [pigeonLook, kiteLook]) { k.look.dispose(); k.shadow.dispose() }
      pigeon.dispose(); kiteShape.dispose()
      root.removeFromParent()
    },
  }
}
export type Birds = ReturnType<typeof makeBirds>

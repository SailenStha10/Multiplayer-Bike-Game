// The whole valley out to the horizon: every building as a light block (from city.bin, made by
// scripts/build-city.mjs), the floor of the valley painted with its roads and rivers, and trees.
// Nothing here can be touched; the streets close by are drawn over it by Valley.tsx.
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedBufferAttribute,
  InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, NearestFilter, Quaternion, RedFormat, SRGBColorSpace, Vector3, type Material,
} from 'three'
import { CLEARWAY } from './flights'
import type { Network } from '../../shared/network'
import type { Valley } from '../../shared/valley'
import { landOf } from './land'
import { materials } from '../materials'
import { FAR_PLANTS } from '../plants'
import { TILE } from './build'
import { still } from '../still'
import { heightOf, roofTone, wallTone } from './tones'

const CELL = 1000, BYTES = 10
/** Trees this close have leaves and a trunk; further off a plain crown will do. */
const LEAFY = 260, ROOM = 900
/** How much of a square kilometre is drawn, by how far away it is: [metres, share]. Big ones first. */
const SHARE = {
  low: [[1200, 0.6], [2500, 0.25], [4500, 0.1]],
  medium: [[1500, 1], [3000, 0.55], [6000, 0.28], [99999, 0.12]],
  high: [[2000, 1], [3500, 0.55], [6000, 0.3], [99999, 0.15]],
  ultra: [[2000, 1], [3500, 0.55], [6000, 0.3], [99999, 0.15]],
}

/**
 * Haze for things kilometres off: it thickens with distance but never swallows them. The city's own
 * dust is warm; only far across the valley does the air turn blue, so each row of roofs stands
 * apart from the next.
 */
const HAZE = 'float away = length(vViewPosition); float hazed = min(0.68, 0.9 * (1.0 - exp(-max(away - 150.0, 0.0) / 5200.0))); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor * mix(vec3(1.2, 1.03, 0.8), vec3(1.0), smoothstep(1800.0, 8000.0, away)), hazed);'
/** Far off, the floor sinks a little, or it would flicker through the roads and rivers lying on it. */
const SINK = 'transformed.y -= 7.0 * smoothstep(350.0, 4000.0, distance(transformed.xz, cameraPosition.xz));'

const hash = (a: number, b: number) => { const s = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return s - Math.floor(s) }

export function makeCity(
  valley: Valley, net: Network, newar: (x: number, z: number) => boolean, quality: keyof typeof SHARE,
  /** Spots where no tree may stand: monuments and their squares. */ busy: (x: number, z: number) => boolean,
) {
  const root = new Group()
  const x0 = valley.x - valley.halfX, z0 = valley.z - valley.halfZ
  const night = { value: 0 }
  // Which 250 m squares already show their buildings close up.
  const across = Math.ceil((valley.halfX * 2) / TILE), down = Math.ceil((valley.halfZ * 2) / TILE)
  const mask = new DataTexture(new Uint8Array(across * down), across, down, RedFormat)
  mask.magFilter = mask.minFilter = NearestFilter
  mask.unpackAlignment = 1
  mask.needsUpdate = true

  // Where a tree would stand in a road or a house, on a grid of STEP metres over the whole valley.
  const STEP = 25, wide = Math.ceil((valley.halfX * 2) / STEP), deep = Math.ceil((valley.halfZ * 2) / STEP)
  const taken = new Uint8Array(wide * deep)
  function take(x: number, z: number, reach: number) {
    for (let v = Math.floor((z - z0 - reach) / STEP); v <= Math.floor((z - z0 + reach) / STEP); v++) {
      for (let u = Math.floor((x - x0 - reach) / STEP); u <= Math.floor((x - x0 + reach) / STEP); u++) if (u >= 0 && v >= 0 && u < wide && v < deep) taken[v * wide + u] = 1
    }
  }
  for (const c of net.chains) {
    if (!c.valley) continue
    for (let i = 0; i + 1 < c.points.length; i++) {
      const a = c.points[i], b = c.points[i + 1], n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 10)
      for (let k = 0; k <= n; k++) take(a[0] + ((b[0] - a[0]) * k) / n, a[2] + ((b[2] - a[2]) * k) / n, c.half + 3)
    }
  }
  // Nor on the airfield.
  for (const [line, reach] of CLEARWAY) line.slice(1).forEach((b, i) => { const a = line[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 20); for (let k = 0; k <= n; k++) take(valley.x + a[0] + ((b[0] - a[0]) * k) / n, valley.z + a[1] + ((b[1] - a[1]) * k) / n, reach) })

  // ---- buildings ----
  const walls = new MeshLambertMaterial()
  walls.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uNear: { value: mask }, uNight: night })
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
uniform sampler2D uNear;
attribute float aTop; attribute vec3 aRoof;
varying float vTop, vHigh, vAlong, vSeed; varying vec3 vRoof; varying vec2 vAcross, vHalf;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
vec3 size = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz));
vec2 at = (instanceMatrix[3].xz - vec2(${x0.toFixed(1)}, ${z0.toFixed(1)})) / ${TILE}.0;
if (texture2D(uNear, (floor(at) + 0.5) / vec2(${across}.0, ${down}.0)).r > 0.5) transformed = vec3(0.0);
vTop = aTop; vRoof = aRoof; vHigh = position.y * size.y; vSeed = fract(instanceMatrix[3].x * 0.137 + instanceMatrix[3].z * 0.291);
vAlong = abs(normal.x) > 0.5 ? position.z * size.z : position.x * size.x;
vAcross = position.xz * size.xz; vHalf = size.xz;`)
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform float uNight; varying float vTop, vHigh, vAlong, vSeed; varying vec3 vRoof; varying vec2 vAcross, vHalf;')
      .replace('#include <color_fragment>', `#include <color_fragment>
// Rows of windows, fading to their average before they get too fine to draw.
vec2 pane = vec2(vAlong / 2.4 + vSeed, (vHigh - 6.0) / 2.9);
float fine = smoothstep(0.25, 0.8, max(fwidth(pane.x), fwidth(pane.y)));
float window = step(0.25, fract(pane.x)) * step(fract(pane.x), 0.7) * step(0.3, fract(pane.y)) * step(fract(pane.y), 0.75) * step(0.0, pane.y);
if (vTop > 0.5) {
  // A low wall round the edge, a stair head in one corner and a black water tank, painted on.
  float sharp = 1.0 - smoothstep(0.35, 1.4, max(fwidth(vAcross.x), fwidth(vAcross.y)));
  vec2 edge = vHalf - abs(vAcross);
  vec2 corner = vec2(fract(vSeed * 7.0) < 0.5 ? -1.0 : 1.0, fract(vSeed * 13.0) < 0.5 ? -1.0 : 1.0);
  vec2 stair = abs(vAcross - corner * vHalf * 0.55) - min(vHalf * 0.4, vec2(1.6));
  float head = step(max(stair.x, stair.y), 0.0);
  float tank = step(distance(vAcross, -corner * vHalf * 0.5), 0.7) * step(0.3, fract(vSeed * 29.0));
  diffuseColor.rgb = vRoof * (1.0 + sharp * (0.35 * step(min(edge.x, edge.y), 0.35) + 0.3 * head));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012, 0.013, 0.016), tank * sharp);
} else diffuseColor.rgb *= 1.0 - 0.7 * mix(window, 0.3, fine);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float lit = step(0.84, fract(sin(dot(floor(pane), vec2(12.9898, 78.233)) + vSeed * 40.0) * 43758.5453));
totalEmissiveRadiance += vec3(1.0, 0.62, 0.25) * uNight * (1.0 - step(0.5, vTop)) * mix(window * lit, 0.025, fine) * 0.8;`)
      .replace('#include <fog_fragment>', HAZE)
  }
  walls.customProgramCacheKey = () => 'city'

  // A box standing on its base, with no floor, and a mark on its top.
  const block = new BoxGeometry(2, 1, 2).translate(0, 0.5, 0)
  const corners = block.getAttribute('position'), normals = block.getAttribute('normal')
  const kept: number[] = [], normal: number[] = [], top: number[] = [], sides: number[] = []
  for (let i = 0; i < corners.count; i += 4) {
    if (normals.getY(i) < -0.5) continue
    const n = kept.length / 3
    sides.push(n, n + 2, n + 1, n + 2, n + 3, n + 1)
    for (let k = i; k < i + 4; k++) {
      kept.push(corners.getX(k), corners.getY(k), corners.getZ(k))
      normal.push(normals.getX(k), normals.getY(k), normals.getZ(k))
      top.push(normals.getY(k) > 0.5 ? 1 : 0)
    }
  }
  block.dispose()
  const tree = new IcosahedronGeometry(1, 0).scale(1, 1.25, 1).translate(0, 1.1, 0)
  const leaves = new MeshLambertMaterial({ flatShading: true })
  leaves.onBeforeCompile = (shader) => { shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', HAZE) }
  leaves.customProgramCacheKey = () => 'cityleaf'
  // The plain crowns step aside round the rider, where the leafy ones stand.
  const rider = { value: new Vector3() }
  const crowns = leaves.clone()
  crowns.onBeforeCompile = (shader) => {
    shader.uniforms.uRider = rider
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 uRider;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nif (distance(instanceMatrix[3].xz, uRider.xz) < ${LEAFY}.0) transformed = vec3(0.0);`)
    shader.fragmentShader = shader.fragmentShader.replace('#include <fog_fragment>', HAZE)
  }
  crowns.customProgramCacheKey = () => 'citycrown'
  const bark = materials(quality !== 'low')
  const close = [new InstancedMesh(FAR_PLANTS.tree.leaves, bark.leaf, ROOM), new InstancedMesh(FAR_PLANTS.tree.wood!, bark.bark, ROOM)]
  for (const mesh of close) { mesh.count = 0; mesh.frustumCulled = false; root.add(mesh) }

  interface Cell { x: number; z: number; from: number; count: number; houses: InstancedMesh | null; trees: InstancedMesh | null; spots: number[]; built: boolean }
  let cells: Cell[] = []
  let data: DataView | null = null, head = 0
  let gone = false
  const matrix = new Matrix4(), turn = new Quaternion(), up = new Vector3(0, 1, 0), position = new Vector3(), scale = new Vector3(), colour = new Color()

  function build(cell: Cell) {
    cell.built = true
    const n = cell.count
    const steps = CELL / STEP
    if (n) {
      const g = new BufferGeometry()
      g.setAttribute('position', new Float32BufferAttribute(kept, 3))
      g.setAttribute('normal', new Float32BufferAttribute(normal, 3))
      g.setAttribute('aTop', new Float32BufferAttribute(top, 1))
      g.setIndex(sides)
      const roofs = new Float32Array(n * 3)
      g.setAttribute('aRoof', new InstancedBufferAttribute(roofs, 3))
      const mesh = new InstancedMesh(g, walls, n)
      for (let i = 0; i < n; i++) {
        const at = head + (cell.from + i) * BYTES
        const x = valley.x + data!.getInt16(at, true) / 2, z = valley.z + data!.getInt16(at + 2, true) / 2
        const hw = data!.getUint8(at + 4) / 4, hd = data!.getUint8(at + 5) / 4, angle = (data!.getUint8(at + 6) / 256) * Math.PI
        const floors = data!.getUint8(at + 7), kind = data!.getUint8(at + 8)
        const old = newar(x, z)
        // Standing on its highest ground, as it does close up (footing.ts).
        const c = Math.cos(angle), s = Math.sin(angle)
        let high = -Infinity, low = Infinity
        for (const [u, v] of [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]]) { const y = valley.ground(x + u * c - v * s, z + u * s + v * c); high = Math.max(high, y); low = Math.min(low, y) }
        const base = Math.min(high, low + 3.2) + 0.16 - 6
        // The box is a little smaller than the outline's own, which takes in its notches.
        matrix.compose(position.set(x, base, z), turn.setFromAxisAngle(up, -angle), scale.set(hw * 0.95, 6 + heightOf(floors, kind, x, z, old), hd * 0.95))
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, wallTone(x, z, old || kind === 1))
        roofTone(x, z, old || kind === 1).toArray(roofs, i * 3)
        take(x, z, Math.min(hw, hd))
      }
      mesh.computeBoundingSphere()
      cell.houses = mesh
      root.add(still(mesh))
    }
    // Trees: thick on the hills, where nothing is built; a few among the houses.
    const spots: number[] = []
    for (let v = 0; v < steps; v++) for (let u = 0; u < steps; u++) {
      if (taken[(cell.z / STEP + v) * wide + cell.x / STEP + u]) continue
      const px = x0 + cell.x + (u + hash(u + cell.x, v + cell.z)) * STEP, pz = z0 + cell.z + (v + hash(v + cell.z, u - cell.x)) * STEP
      if (px > valley.x + valley.halfX || pz > valley.z + valley.halfZ) continue
      const wooded = woodedness(valley, px, pz)
      if (hash(px, pz) > (wooded > 0.5 ? 0.85 : n ? 0.04 : 0.03)) continue
      spots.push(px, pz)
    }
    if (spots.length) {
      cell.spots = spots
      const mesh = new InstancedMesh(tree, crowns, spots.length / 2)
      for (let i = 0; i < spots.length / 2; i++) {
        const x = spots[i * 2], z = spots[i * 2 + 1], s = 2.2 + hash(z, x) * 2.2
        matrix.compose(position.set(x, valley.ground(x, z) - 0.8, z), turn.setFromAxisAngle(up, x), scale.setScalar(s))
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, colour.set(['#2f4a24', '#3b5a2a', '#28401f', '#4a6330', '#35532b'][Math.floor(hash(x, z * 2) * 5)]))
      }
      mesh.computeBoundingSphere()
      cell.trees = mesh
      root.add(still(mesh))
    }
  }

  // ---- the floor of the valley ----
  const paint = document.createElement('canvas')
  paint.width = quality === 'low' ? 2048 : 4096
  paint.height = Math.round((paint.width * valley.halfZ) / valley.halfX)
  const floor = new CanvasTexture(paint)
  floor.colorSpace = SRGBColorSpace
  floor.anisotropy = 8
  const soil = new MeshLambertMaterial({ map: floor, polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 4 })
  soil.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n${SINK}`)
    shader.fragmentShader = shader.fragmentShader
      // Close by, the streets' own ground is drawn instead.
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (length(vViewPosition) < 260.0) discard;')
      .replace('#include <fog_fragment>', HAZE)
  }
  soil.customProgramCacheKey = () => 'citysoil'

  function ground() {
    const STEP = 60
    const nx = Math.ceil((valley.halfX * 2) / STEP), nz = Math.ceil((valley.halfZ * 2) / STEP)
    const pos = new Float32Array((nx + 1) * (nz + 1) * 3), uv = new Float32Array((nx + 1) * (nz + 1) * 2)
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = Math.min(valley.x + valley.halfX, x0 + i * STEP), z = Math.min(valley.z + valley.halfZ, z0 + j * STEP)
      // The lowest hereabouts, so that no ridge of the coarse floor stands above a road.
      let y = valley.ground(x, z)
      for (const [dx, dz] of [[-30, 0], [30, 0], [0, -30], [0, 30]]) y = Math.min(y, valley.ground(x + dx, z + dz))
      const k = j * (nx + 1) + i
      pos.set([x, y - 0.7, z], k * 3)
      uv.set([(x - x0) / (valley.halfX * 2), 1 - (z - z0) / (valley.halfZ * 2)], k * 2)
    }
    const index = new Uint32Array(nx * nz * 6)
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const a = j * (nx + 1) + i, b = a + nx + 1
      index.set([a, b, a + 1, a + 1, b, b + 1], (j * nx + i) * 6)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(pos, 3))
    g.setAttribute('uv', new BufferAttribute(uv, 2))
    g.setIndex(new BufferAttribute(index, 1))
    g.computeVertexNormals()
    const mesh = new Mesh(g, soil)
    root.add(still(mesh))
  }

  /** Fields and woods, then the roofs, roads and rivers over them. A piece at a time. */
  function* painting(rivers: number[][]) {
    const g = paint.getContext('2d')!
    const k = paint.width / (valley.halfX * 2)
    const PATCH = 40
    for (let z = 0; z < valley.halfZ * 2; z += PATCH) {
      for (let x = 0; x < valley.halfX * 2; x += PATCH) {
        const wooded = woodedness(valley, x0 + x + PATCH / 2, z0 + z + PATCH / 2)
        const r = hash(x, z)
        g.fillStyle = wooded > 0.5 ? ['#34492a', '#3d5330', '#2f4326'][Math.floor(r * 3)] : ['#7b7d52', '#8a8760', '#6c7546', '#97906a', '#75764d'][Math.floor(hash(Math.floor(x / 120), Math.floor(z / 120)) * 5)]
        g.fillRect(x * k, z * k, PATCH * k + 1, PATCH * k + 1)
      }
      if (z % 800 === 0) yield
    }
    // Parks, woods, fields and yards as mapped.
    const TONE = { park: '#4f6a33', grass: '#66773f', wood: '#3a4f2c', field: '#7d8449', pitch: '#6f8446', pond: '#4c5f52', parking: '#85827c', riverside: '#6d7547', grounds: '#8b8763' }
    for (const { use, p } of landOf(valley.x, valley.z).shapes) {
      g.fillStyle = TONE[use]
      g.beginPath()
      for (let i = 0; i < p.length; i += 2) g.lineTo((p[i] - x0) * k, (p[i + 1] - z0) * k)
      g.fill()
    }
    yield
    // The beaten ground and yards round every building.
    const count = data!.getUint32(12, true)
    for (let i = 0; i < count; i++) {
      const at = head + i * BYTES
      const x = data!.getInt16(at, true) / 2 + valley.halfX, z = data!.getInt16(at + 2, true) / 2 + valley.halfZ
      const wide = (data!.getUint8(at + 4) + data!.getUint8(at + 5)) / 4 + 7
      g.fillStyle = ['#97897a', '#8b8077', '#a09385', '#867a70'][i % 4]
      g.fillRect((x - wide / 2) * k, (z - wide / 2) * k, wide * k, wide * k)
      if (i % 6000 === 5999) yield
    }
    g.lineCap = g.lineJoin = 'round'
    g.strokeStyle = '#5d7a72'
    g.lineWidth = 24 * k
    for (const line of rivers) {
      g.beginPath()
      for (let i = 0; i < line.length; i += 2) g.lineTo((line[i] + valley.halfX) * k, (line[i + 1] + valley.halfZ) * k)
      g.stroke()
    }
    yield
    let done = 0
    for (const c of net.chains) {
      if (!c.valley) continue
      g.strokeStyle = c.surface === 2 ? '#a89678' : c.surface === 3 ? '#9a6250' : '#77767a'
      g.lineWidth = Math.max(1, c.half * 2 * k)
      g.beginPath()
      for (const p of c.points) g.lineTo((p[0] - x0) * k, (p[2] - z0) * k)
      g.stroke()
      if (++done % 4000 === 0) yield
    }
    floor.needsUpdate = true
  }

  let painter: Generator | null = null
  void Promise.all([
    fetch('/world/valley/city.bin').then((r) => (r.ok ? r.arrayBuffer() : null)),
    fetch('/world/valley/rivers.json').then((r) => (r.ok ? r.json() : [])),
  ]).then(([buffer, rivers]) => {
    if (gone || !buffer) return
    data = new DataView(buffer)
    const cols = data.getUint32(0, true), rows = data.getUint32(4, true)
    head = 16 + (cols * rows + 1) * 4
    cells = Array.from({ length: cols * rows }, (_, c) => ({
      x: (c % cols) * CELL, z: Math.floor(c / cols) * CELL, from: data!.getUint32(16 + c * 4, true), count: data!.getUint32(20 + c * 4, true) - data!.getUint32(16 + c * 4, true),
      houses: null, trees: null, spots: [], built: false,
    }))
    painter = painting(rivers)
    ground()
  }).catch(() => {})
  // Plain green until it is painted.
  const blank = paint.getContext('2d')!
  blank.fillStyle = '#86805f'
  blank.fillRect(0, 0, paint.width, paint.height)

  /** Fill the leafy trees from the spots round the rider. */
  function leafy() {
    let n = 0
    const { x, z } = rider.value
    for (const c of cells) {
      if (Math.max(x0 + c.x - x, x - x0 - c.x - CELL, z0 + c.z - z, z - z0 - c.z - CELL) > LEAFY) continue
      for (let i = 0; i < c.spots.length && n < ROOM; i += 2) {
        const px = c.spots[i], pz = c.spots[i + 1]
        if (Math.hypot(px - x, pz - z) >= LEAFY || busy(px, pz)) continue
        matrix.compose(position.set(px, valley.ground(px, pz) - 0.2, pz), turn.setFromAxisAngle(up, px), scale.setScalar(1 + hash(pz, px) * 0.7))
        for (const mesh of close) mesh.setMatrixAt(n, matrix)
        n++
      }
    }
    for (const mesh of close) { mesh.count = n; mesh.instanceMatrix.needsUpdate = true }
  }

  let since = 1
  return {
    root,
    /** A square now shows its own buildings, or no longer does. */
    near(i: number, j: number, shown: boolean) {
      if (i < 0 || j < 0 || i >= across || j >= down) return
      ;(mask.image.data as Uint8Array)[j * across + i] = shown ? 255 : 0
      mask.needsUpdate = true
    },
    update(x: number, z: number, dark: number, dt: number) {
      night.value = dark
      if (!cells.length) return
      const until = performance.now() + 3
      if (painter) while (performance.now() < until) if (painter.next().done) { painter = null; break }
      const away = (c: Cell) => Math.hypot(Math.max(0, x0 + c.x - x, x - x0 - c.x - CELL), Math.max(0, z0 + c.z - z, z - z0 - c.z - CELL))
      // The nearest cell not yet made, one or two a frame.
      let next: Cell | null = null, best = 1e9
      for (const c of cells) if (!c.built) { const d = away(c); if (d < best) { best = d; next = c } }
      if (next) build(next)
      if (Math.hypot(x - rider.value.x, z - rider.value.z) > 30 || (next && away(next) < LEAFY)) {
        rider.value.set(x, 0, z)
        leafy()
      }
      if ((since += dt) < 0.4 && !next) return
      since = 0
      for (const c of cells) {
        if (!c.built) continue
        const d = away(c)
        const share = SHARE[quality].find(([reach]) => d < reach)?.[1] ?? 0
        for (const [mesh, part] of [[c.houses, share], [c.trees, share * share]] as const) {
          if (!mesh) continue
          mesh.visible = part > 0
          mesh.count = Math.ceil(mesh.instanceMatrix.count * part)
        }
      }
    },
    dispose() {
      gone = true
      for (const mesh of close) { mesh.removeFromParent(); mesh.dispose() }
      root.traverse((o) => {
        if (o instanceof InstancedMesh) { o.dispose(); if (o.geometry !== tree) o.geometry.dispose() } else if (o instanceof Mesh) o.geometry.dispose()
      })
      for (const m of [walls, leaves, crowns, soil] as Material[]) m.dispose()
      for (const t of [tree, mask, floor]) t.dispose()
      root.removeFromParent()
    },
  }
}
export type City = ReturnType<typeof makeCity>

/** 1 on the wooded hills round the valley, 0 on its floor. A guess from height and slope. */
export function woodedness(valley: Valley, x: number, z: number) {
  const y = valley.ground(x, z), above = y - valley.y
  const slope = Math.hypot(valley.ground(x + 40, z) - y, valley.ground(x, z + 40) - y) / 40
  const patchy = hash(Math.floor(x / 90), Math.floor(z / 90))
  return slope > 0.2 || above > 110 || (above > 55 && slope > 0.09 && patchy > 0.3) ? 1 : 0
}

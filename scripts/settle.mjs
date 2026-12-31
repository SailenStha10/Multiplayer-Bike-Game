// Stands the Blender models on the ground. They are made for level ground, so on a slope a plinth, a
// flight of steps or a row of columns ends in the air on the downhill side. Every part left hanging is
// carried on down to the drawn ground, with its own surface.
//   node scripts/settle.mjs   (all landmarks as they are, a few at a time; `npm run blender` does it by itself)
import { readFile, writeFile } from 'node:fs/promises'
import { build } from 'esbuild'

/** Hung or flown on purpose. */
const HUNG = new Set(['cloth', 'string', 'foliage', 'lamp', 'lit', 'sign', 'marking', 'lawn', 'tarmac', 'gilt', 'paint', 'boudhaart'])
/** Surfaces laid along the ground: nothing stands on them that does not stand on the ground. */
const SHEET = new Set(['lawn', 'tarmac', 'marking'])
/** How far under a part the ground may be for it to be carried down, and how deep it goes in. */
const REACH = 1.7, DEEP = 0.12

/** The level of the drawn ground, from the game's own map: metres from the valley's middle. */
export async function groundLevel() {
  const out = await build({ entryPoints: ['src/shared/nepal.ts'], bundle: true, write: false, format: 'esm', platform: 'node', loader: { '.json': 'json' } })
  const { buildNepal } = await import(`data:text/javascript;base64,${Buffer.from(out.outputFiles[0].contents).toString('base64')}`)
  const { valley } = buildNepal(JSON.parse(await readFile('public/world/nepal.json', 'utf8')))
  return (x, z) => valley.ground(valley.x + x, valley.z + z) - valley.y - 0.12
}

/** Works on one level of detail of a model; returns how many edges were carried down, and how many parts hung clear of the ground. */
function settleNode(doc, node, ground, slack) {
  const faces = [], points = [], index = new Map()
  const gather = (n) => {
    const m = n.getWorldMatrix(), v = [0, 0, 0]
    for (const prim of n.getMesh()?.listPrimitives() ?? []) {
      const at = prim.getAttribute('POSITION'), ix = prim.getIndices(), count = ix ? ix.getCount() : at.getCount(), name = prim.getMaterial()?.getName() ?? ''
      for (let i = 0; i < count; i += 3) {
        const own = [0, 1, 2].map((k) => (ix ? ix.getScalar(i + k) : i + k)), ids = own.map((o) => {
          at.getElement(o, v)
          const p = [0, 1, 2].map((r) => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r]), key = p.map((q) => Math.round(q * 50)).join()
          let id = index.get(key)
          if (id === undefined) { index.set(key, (id = points.length)); points.push(p) }
          return id
        })
        faces.push({ prim, m, own, ids, name })
      }
    }
    n.listChildren().forEach(gather)
  }
  gather(node)
  // Which corners belong to one part.
  const up = points.map((_, i) => i), find = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  for (const { ids } of faces) { up[find(ids[0])] = find(ids[1]); up[find(ids[1])] = find(ids[2]) }
  // What lies over each quarter metre of ground, to see what stands on what.
  const G = 0.25, cells = new Map(), key = (x, z) => (Math.floor(x / G) + 80000) * 200000 + Math.floor(z / G) + 80000
  for (const { ids, name } of faces) {
    if (SHEET.has(name)) continue
    const [a, b, c] = ids.map((i) => points[i])
    // Only what is near the ground is looked at.
    if (Math.min(a[1], b[1], c[1]) > ground((a[0] + b[0] + c[0]) / 3, (a[2] + b[2] + c[2]) / 3) + 3) continue
    const part = find(ids[0]), d = (p, q) => Math.hypot(p[0] - q[0], p[2] - q[2])
    const n = Math.min(400, Math.max(1, Math.ceil(Math.max(d(a, b), d(b, c), d(c, a)) / (G * 0.9))))
    let last = -1
    for (let s = 0; s <= n; s++) for (let t = 0; s + t <= n; t++) {
      const r = 1 - (s + t) / n, f = (k) => a[k] * r + (b[k] * s) / n + (c[k] * t) / n, k = key(f(0), f(2))
      if (k === last) continue
      last = k
      const list = cells.get(k)
      if (list) list.push([f(1), part]); else cells.set(k, [[f(1), part]])
    }
  }
  const parts = new Map()
  points.forEach((_, i) => { const r = find(i), list = parts.get(r); if (list) list.push(i); else parts.set(r, [i]) })
  /** Height of what is under a point of a part: another part or the ground. */
  const under = ([x, y, z], part) => {
    let best = ground(x, z)
    for (const [h, o] of cells.get(key(x, z)) ?? []) if (o !== part && h < y + slack && h > best) best = h
    return best
  }
  const material = new Map()
  for (const f of faces) material.set(find(f.ids[0]), f.name)
  const low = new Map()
  let hung = 0
  for (const [part, own] of parts) {
    const name = material.get(part)
    if (HUNG.has(name)) continue
    const box = [0, 1, 2].map((k) => { let a = Infinity, b = -Infinity; for (const i of own) { a = Math.min(a, points[i][k]); b = Math.max(b, points[i][k]) } return [a, b] })
    const [w, h, d] = box.map(([a, b]) => b - a)
    const foot = own.filter((i) => points[i][1] < box[1][0] + 0.06)
    if (!foot.some((i) => points[i][1] - ground(points[i][0], points[i][2]) < REACH)) continue
    const gaps = foot.map((i) => points[i][1] - under(points[i], part)), sorted = [...gaps].sort((a, b) => a - b), most = sorted.at(-1), least = sorted[0], mid = sorted[sorted.length >> 1]
    if (most < 0.04 || least > REACH) continue
    // In the ground at one end and out of it at the other: a plinth or a step on a slope. Nothing under
    // most of its foot: only what must stand, a column, a wall or a slab, and not a sill or a table top.
    const sunk = foot.some((i) => points[i][1] - ground(points[i][0], points[i][2]) < 0.04)
    const stands = mid > 0.04 && mid < REACH && ((h > 2.2 && (!/wood|lattice|glass/.test(name) || mid < 0.6)) || (Math.min(w, d) > 1.4 && h < 1.5) || (mid < 0.3 && h > 0.4))
    if (sunk || stands) low.set(part, box[1][0] + 0.06)
    if (stands && mid > 0.3) hung++
  }
  // Each lowest edge of an upright face gets a strip down into the ground.
  const added = new Map()
  let strips = 0
  for (const f of faces) {
    const part = find(f.ids[0]), line = low.get(part)
    if (line === undefined) continue
    const P = f.ids.map((i) => points[i])
    for (let k = 0; k < 3; k++) {
      const i = k, j = (k + 1) % 3, o = (k + 2) % 3
      if (P[i][1] > line || P[j][1] > line || P[o][1] <= line) continue
      const drop = [P[i], P[j]].map((p) => p[1] - under(p, part))
      if (Math.max(...drop) < 0.04 || Math.min(...drop) > REACH + 0.6) continue
      const list = added.get(f.prim) ?? added.set(f.prim, []).get(f.prim)
      list.push({ f, i, j, o, drop: drop.map((q) => Math.max(0, q) + DEEP) })
      strips++
    }
  }
  for (const [prim, list] of added) {
    const semantics = prim.listSemantics(), ix = prim.getIndices(), at = prim.getAttribute('POSITION'), n = at.getCount()
    const extra = Object.fromEntries(semantics.map((s) => [s, []])), more = []
    list.forEach(({ f, i, j, o, drop }, q) => {
      const [a, b, c] = [f.own[i], f.own[j], f.own[o]], pa = points[f.ids[i]], pb = points[f.ids[j]], pc = points[f.ids[o]], along = [pb[0] - pa[0], pb[1] - pa[1], pb[2] - pa[2]]
      const l2 = along.reduce((s, x) => s + x * x, 0) || 1, t = (pc[0] - pa[0]) * (along[0] / l2) + (pc[1] - pa[1]) * (along[1] / l2) + (pc[2] - pa[2]) * (along[2] / l2)
      // How far the third corner is above this edge, for the texture to run on at the same size.
      const rise = Math.hypot(...pc.map((x, k) => x - pa[k] - along[k] * t)) || 1
      for (const s of semantics) {
        const acc = prim.getAttribute(s), va = acc.getElement(a, []), vb = acc.getElement(b, []), vc = acc.getElement(c, [])
        let la = [...va], lb = [...vb]
        if (s === 'POSITION') { la[1] -= drop[0] / f.m[5]; lb[1] -= drop[1] / f.m[5] }
        else if (s.startsWith('TEXCOORD')) { const g = va.map((x, k) => (x + (vb[k] - x) * t - vc[k]) / rise); la = va.map((x, k) => x + g[k] * drop[0]); lb = vb.map((x, k) => x + g[k] * drop[1]) }
        extra[s].push(...va, ...vb, ...la, ...lb)
      }
      const z = n + q * 4
      more.push(z, z + 2, z + 1, z + 1, z + 2, z + 3)
    })
    const old = ix ? Array.from(ix.getArray()) : Array.from({ length: n }, (_, k) => k), buffer = at.getBuffer()
    for (const s of semantics) {
      const acc = prim.getAttribute(s), size = acc.getElementSize(), array = new Float32Array(n * size + extra[s].length)
      const v = []
      for (let k = 0; k < n; k++) array.set(acc.getElement(k, v), k * size)
      array.set(extra[s], n * size)
      prim.setAttribute(s, doc.createAccessor().setType(acc.getType()).setBuffer(buffer).setArray(array))
    }
    prim.setIndices(doc.createAccessor().setType('SCALAR').setBuffer(buffer).setArray(new Uint32Array(old.concat(more))))
  }
  return [strips, hung]
}

/** `slack`: a part let into another by no more than this stands on it. */
export function settle(doc, ground, slack = 0.06) {
  return doc.getRoot().getDefaultScene().listChildren().map((n) => [n.getName(), ...settleNode(doc, n, ground, slack)])
}

if (process.argv[1]?.endsWith('settle.mjs')) {
  const { NodeIO } = await import('@gltf-transform/core'), { ALL_EXTENSIONS, EXTMeshoptCompression } = await import('@gltf-transform/extensions')
  const { dequantize, prune, quantize, reorder, weld } = await import('@gltf-transform/functions'), { MeshoptDecoder, MeshoptEncoder } = await import('meshoptimizer')
  await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready])
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder })
  const OUT = 'public/models/valley', manifest = JSON.parse(await readFile(`${OUT}/manifest.json`, 'utf8')), one = process.argv[2]
  if (!one) {
    // Each in a process of its own, three at a time; then the sizes are noted.
    const { execFile } = await import('node:child_process'), { promisify } = await import('node:util'), { stat } = await import('node:fs/promises')
    const queue = [...manifest.landmarks]
    await Promise.all([1, 2, 3].map(async () => { for (let e; (e = queue.shift()); ) console.log((await promisify(execFile)(process.execPath, [process.argv[1], e.file])).stdout.split('\n').filter((l) => l.startsWith('landmarks')).join('\n')) }))
    for (const e of manifest.landmarks) e.bytes = (await stat(`${OUT}/${e.file}`)).size
    await writeFile(`${OUT}/manifest.json`, JSON.stringify(manifest))
    process.exit(0)
  }
  const ground = await groundLevel()
  for (const entry of manifest.landmarks.filter((l) => l.file === one)) {
    const doc = await io.read(`${OUT}/${entry.file}`), names = doc.getRoot().listMaterials().map((m) => m.getName())
    await doc.transform(dequantize())
    const made = settle(doc, ground)
    if (!made.some(([, n]) => n)) { console.log(entry.file, 'stands already'); continue }
    await doc.transform(prune({ keepAttributes: true }), weld(), reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(POSITION|NORMAL|COLOR)(_\d+)?$/, quantizePosition: 16, quantizeNormal: 8 }))
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER })
    const bytes = await io.writeBinary(doc), kept = new Set((await io.readBinary(bytes)).getRoot().listMaterials().map((m) => m.getName()))
    for (const n of names) if (!kept.has(n)) throw new Error(`${entry.file}: lost the material ${n}`)
    await writeFile(`${OUT}/${entry.file}`, bytes)
    console.log(entry.file, made.map((m) => `${m[0]} ${m[1]} (${m[2]})`).join(', '), `${(entry.bytes / 1e6).toFixed(2)} -> ${(bytes.length / 1e6).toFixed(2)} MB`)
  }
}

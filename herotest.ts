import { AmbientLight, Color, DirectionalLight, GridHelper, PerspectiveCamera, PMREMGenerator, Scene, Vector3, WebGLRenderer, ACESFilmicToneMapping, PCFSoftShadowMap, Mesh, PlaneGeometry, MeshStandardMaterial } from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { loadPeople } from './src/game/people'
import { characterById } from './src/config/characters'
import { BIKES, bikeById } from './src/config/bikes'
import { buildAvatar } from './src/game/avatar'
import { buildRider, ridingPose, sittingPose, walkingPose, type Pose } from './src/game/rider'
import { getOn, hopOn, hopOff, HOP_OFF, HOP_ON } from './src/game/moves'
import { fall } from './src/game/crash'
import { withGesture } from './src/game/gestures'
await loadPeople()
const q = new URLSearchParams(location.search), set = q.get('set')!, who = q.get('who') ?? 'aayush|real|'
const cols = +(q.get('cols') ?? 5), W = innerWidth, H = innerHeight
const r = new WebGLRenderer({ antialias: true, preserveDrawingBuffer: true })
r.setSize(W, H); r.toneMapping = ACESFilmicToneMapping; r.shadowMap.enabled = true; r.shadowMap.type = PCFSoftShadowMap
document.body.append(r.domElement); r.setScissorTest(true); r.autoClear = false
const env = new PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture
type Shot = { build: (s: Scene) => void; from: [number, number, number]; at: [number, number, number]; fov?: number }
const shots: Shot[] = []
const person = (pose: Pose, w = who) => (s: Scene) => { const p = buildRider(characterById(w)); p.setHelmet(false); s.add(p.group); s.updateMatrixWorld(true); p.pose(pose); if (q.get('blink')) { const t = performance.now; } }
// @ts-nocheck
const F: [number, number, number] = [1.6, 1.4, -3.6], AT: [number, number, number] = [0, 0.92, 0]
if (set === 'foot') {
  for (const [ph, sp, a] of [[0, 0, {}], [0.6, 1.5, {}], [2.4, 1.5, {}], [0.6, 4.6, {}], [2.4, 4.6, {}], [0, 0, { crouch: 0.6 }], [0, 0, { air: 1 }], [1, 4.6, { air: 1 }]] as const) shots.push({ build: person({ ...walkingPose(ph, sp, a), turn: 0 }), from: F, at: AT })
  for (const g of [1, 2, 3, 4]) shots.push({ build: person(withGesture({ ...walkingPose(0, 0), turn: 0 }, g)), from: F, at: AT })
  shots.push({ build: person(sittingPose(0, false)), from: F, at: AT }, { build: person(sittingPose(0.5, true)), from: F, at: AT })
}
if (set === 'turn') for (let i = 0; i < 7; i++) shots.push({ build: person({ ...walkingPose((i / 7) * Math.PI * 2, 0, { spin: 1 }), turn: 0 }), from: [1.2, 1.2, -3], at: [0, 0.6, 0] })
if (set === 'neck') for (const f of [[0, 1.6, -0.75], [0.5, 1.62, -0.6]] as [number, number, number][]) shots.push({ build: person({ ...walkingPose(0, 0), turn: 0 }), from: f, at: [0, 1.48, 0], fov: 26 })
if (set === 'hand') for (const g of [1, 2, 3, 4]) shots.push({ build: person(withGesture({ ...walkingPose(0, 0), turn: 0 }, g)), from: [1.1, 1.6, -2.2], at: [0, 1.4, 0] })
if (set === 'face') for (const w of (q.get('list') ?? who).split(',')) for (const f of [[0, 1.68, -1.1], [0.75, 1.7, -0.8], [1.1, 1.68, 0]] as [number, number, number][]) shots.push({ build: person({ ...walkingPose(0, 0), turn: 0 }, w), from: f, at: [0, 1.66, 0], fov: 24 })
if (set === 'outfits') for (const o of ['real', 'suit', 'leather', 'puffer', 'hoodie', 'tshirt', 'daura']) { shots.push({ build: person({ ...walkingPose(0, 0), turn: 0 }, `${who.split('|')[0]}|${o}|#b3202c`), from: F, at: AT }) }
const bikeShot = (id: string, act: (a: ReturnType<typeof buildAvatar>, s: Scene) => void, from: [number, number, number], at: [number, number, number] = [0, 0.9, 0]): Shot => ({ from, at, build: (s) => { const a = buildAvatar(bikeById(id), characterById(who)); s.add(a.group); s.updateMatrixWorld(true); a.rider.setHelmet(q.get('helmet') !== '0'); a.helmet.show(null); act(a, s) } })
if (set === 'bikes') for (const b of BIKES) for (const f of [[3.2, 1.3, -2.2]] as [number, number, number][]) shots.push(bikeShot(b.id, (a) => a.rider.pose(ridingPose(a.model, 0, 0)), f))
if (set === 'ride') { const b = q.get('bike') ?? 'himalayan450'
  for (const f of [[3.4, 1.2, 0], [0, 1.4, -3.6], [-2.4, 1.5, 2.6], [1.1, 1.5, -1.3]] as [number, number, number][]) shots.push(bikeShot(b, (a) => a.rider.pose(ridingPose(a.model, 0, 0)), f, f[0] === 1.1 ? [0.2, 1.05, -0.35] : [0, 0.9, 0]))
  shots.push(bikeShot(b, (a) => a.rider.pose(ridingPose(a.model, 0, 1)), [-3, 1.2, -2])) }
if (set === 'on' || set === 'off') { const T = set === 'on' ? HOP_ON : HOP_OFF
  for (let i = 0; i < 10; i++) shots.push(bikeShot('himalayan450', (a) => { const m = (set === 'on' ? hopOn : hopOff)((T * i) / 9, -1, a.model, ridingPose(a.model, 0, 1), a.helmet.rest); a.rider.setHelmet(m.helmet); a.group.rotation.z = 0; a.rider.pose(m.pose); a.helmet.show(m.helmet ? null : m.carry) }, [-3, 1.5, -2.4], [-0.3, 0.9, 0])) }
if (set === 'fall') for (let i = 0; i < 10; i++) shots.push(bikeShot('himalayan450', (a) => { const f = fall(0.15 + i * 0.6, 1, a.model, ridingPose(a.model, 0, 0)); a.rider.group.position.set(f.x, 0, f.z); a.rider.group.rotation.y = -f.yaw; a.rider.group.updateWorldMatrix(true, true); a.rider.pose(f.pose); a.model.group.visible = false }, [3.5, 2, 3], [0.6, 0.5, 0.3]))
const rows = Math.ceil(shots.length / cols), w = W / cols, h = H / rows
shots.forEach((shot, i) => {
  const s = new Scene(); s.background = new Color('#9fb0ba'); s.environment = env; s.environmentIntensity = 0.7
  const sun = new DirectionalLight('#fff2dd', 2.4); sun.position.set(2.5, 5, -3); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -2, right: 2, top: 2.5, bottom: -2 }); sun.shadow.normalBias = 0.02; s.add(sun)
  const floor = new Mesh(new PlaneGeometry(12, 12), new MeshStandardMaterial({ color: '#7d7f7a' })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; s.add(floor)
  shot.build(s)
  const c = new PerspectiveCamera(shot.fov ?? 32, w / h, 0.05, 50); c.position.set(...shot.from); c.lookAt(new Vector3(...shot.at))
  const x = (i % cols) * w, y = H - (Math.floor(i / cols) + 1) * h
  r.setViewport(x, y, w, h); r.setScissor(x, y, w, h); r.clear(); r.render(s, c)
})
document.title = 'done'

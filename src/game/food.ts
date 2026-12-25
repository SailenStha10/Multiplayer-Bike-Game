// What arrives at the table: each dish looks like itself, and drinks come in a glass you can lift.
import { CylinderGeometry, Group, Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry, TubeGeometry, CatmullRomCurve3, Vector3, BoxGeometry, type BufferGeometry } from 'three'

const paint = (color: string, roughness = 0.75, metalness = 0, extra = {}) => new MeshStandardMaterial({ color, roughness, metalness, ...extra })
const STEEL = paint('#d3d6da', 0.25, 0.9), BRASS = paint('#c79a3b', 0.3, 0.85)
function add(group: Group, geometry: BufferGeometry, material: MeshStandardMaterial, x = 0, y = 0, z = 0, sx = 1, sy = 1, sz = 1) {
  const mesh = new Mesh(geometry, material)
  mesh.position.set(x, y, z)
  mesh.scale.set(sx, sy, sz)
  mesh.castShadow = true
  group.add(mesh)
  return mesh
}
const ball = new SphereGeometry(1, 14, 10)
const disc = (top: number, bottom: number, h: number) => new CylinderGeometry(top, bottom, h, 24)
const bowl = (group: Group, x: number, z: number, r: number, fill: string, material = STEEL) => {
  add(group, new CylinderGeometry(r, r * 0.65, 0.045, 20, 1, true), material, x, 0.033, z).material.side = 2
  add(group, disc(r * 0.92, r * 0.92, 0.008), paint(fill, 0.5), x, 0.043, z)
}

export interface Meal { group: Group; drink: boolean; /** 0..1 of it left */ left(amount: number): void }

export function buildMeal(dish: string): Meal {
  const group = new Group()
  const food = new Group() // the part that gets used up
  group.add(food)
  let left: (a: number) => unknown = (a) => food.scale.set(1, Math.max(0.05, a), 1)
  const drink = dish === 'chiya' || dish === 'lassi'

  if (drink) {
    const tall = dish === 'lassi'
    const h = tall ? 0.16 : 0.095, r = tall ? 0.042 : 0.032
    add(group, new CylinderGeometry(r, r * 0.75, h, 20, 1, true), paint('#dff1f5', 0.05, 0.1, { transparent: true, opacity: 0.32, side: 2, depthWrite: false }), 0, h / 2, 0)
    add(group, disc(r * 0.76, r * 0.76, 0.006), STEEL, 0, 0.003, 0)
    const liquid = add(food, disc(r * 0.93, r * 0.76, h * 0.82), paint(tall ? '#f7f0dc' : '#b9793f', 0.3), 0, h * 0.42, 0)
    if (tall) {
      add(group, disc(0.004, 0.004, 0.2), paint('#d7263d'), 0.014, 0.13, 0).rotation.z = -0.22
      for (let i = 0; i < 5; i++) add(food, ball, paint('#c8862b'), Math.sin(i * 2.4) * 0.02, h * 0.83, Math.cos(i * 2.4) * 0.02, 0.005, 0.003, 0.005)
    }
    left = (a) => { food.scale.y = Math.max(0.08, a); liquid.visible = a > 0.02 }
  } else {
    add(group, disc(dish === 'thakali' ? 0.21 : 0.15, dish === 'thakali' ? 0.19 : 0.12, 0.018), dish === 'thakali' ? BRASS : STEEL, 0, 0.009, 0)
    if (dish === 'thakali') {
      add(food, ball, paint('#f5f1e6', 0.95), 0, 0.018, 0.045, 0.085, 0.05, 0.075) // rice
      bowl(food, -0.105, -0.055, 0.042, '#c9912a', BRASS) // dal
      bowl(food, 0, -0.12, 0.038, '#7a3d1a', BRASS) // meat curry
      bowl(food, 0.105, -0.055, 0.036, '#e8e4d0', BRASS) // curd
      for (let i = 0; i < 14; i++) add(food, ball, paint('#3f6b23'), 0.115 + Math.sin(i * 2.1) * 0.035, 0.028, 0.035 + Math.cos(i * 3.7) * 0.03, 0.018, 0.01, 0.014) // saag
      for (let i = 0; i < 6; i++) add(food, ball, paint('#c0391b', 0.4), -0.11 + Math.sin(i * 2) * 0.022, 0.024, 0.06 + Math.cos(i * 2) * 0.02, 0.011, 0.008, 0.011) // achar
      add(food, disc(0.055, 0.055, 0.004), paint('#e6c77a'), -0.06, 0.024, 0.13) // papad
    } else if (dish === 'momo') {
      bowl(food, 0, 0, 0.034, '#c4451c')
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2, x = Math.cos(a) * 0.092, z = Math.sin(a) * 0.092
        const dough = paint('#efe3c4', 0.55)
        add(food, ball, dough, x, 0.038, z, 0.029, 0.024, 0.029)
        add(food, new CylinderGeometry(0.002, 0.014, 0.016, 8), dough, x, 0.064, z)
      }
    } else if (dish === 'chowmein') {
      const noodle = paint('#e3b85a', 0.45)
      for (let i = 0; i < 34; i++) {
        const points = [0, 1, 2, 3].map((k) => new Vector3(Math.sin(i * 1.7 + k * 2.1) * 0.085, 0.022 + ((i % 7) * 0.006) + Math.sin(k * 2 + i) * 0.008, Math.cos(i * 2.9 + k * 1.3) * 0.085))
        add(food, new TubeGeometry(new CatmullRomCurve3(points), 16, 0.0035, 5), noodle)
      }
      const chip = new BoxGeometry(0.022, 0.006, 0.009)
      for (let i = 0; i < 16; i++) add(food, chip, paint(['#e8601c', '#3f8a2a', '#c92a2a'][i % 3]), Math.sin(i * 2.4) * 0.07, 0.066, Math.cos(i * 4.1) * 0.07).rotation.y = i
    } else {
      const ring = new TorusGeometry(0.055, 0.012, 10, 30)
      for (const [x, z, y] of [[-0.04, -0.02, 0.03], [0.02, 0.03, 0.05]]) add(food, ring, paint('#b86a22', 0.4), x, y, z).rotation.x = Math.PI / 2
      const cube = new BoxGeometry(0.028, 0.025, 0.028)
      for (let i = 0; i < 9; i++) add(food, cube, paint('#d9a520'), 0.075 + (i % 3) * 0.024, 0.032 + Math.floor(i / 5) * 0.02, -0.07 + Math.floor(i / 3) * 0.027).rotation.y = i * 0.7
    }
  }
  return { group, drink, left: (a) => left(a) }
}

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { bikeById } from '../src/config/bikes'
import { lookOf } from '../src/game/bikeMesh'
import { BAAP, LAHURE } from '../src/game/modelled'

/** The description inside a packed model: a GLB starts with a 20 byte header, then JSON. */
function described(name: string) {
  const file = readFileSync(`public/bikes/${name}.glb`)
  return JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as { nodes: { name: string; translation?: number[] }[] }
}
const PARTS = ['bike', 'body', 'steer', 'fork_lower', 'wheel_front', 'wheel_rear', 'swingarm', 'shock_upper', 'shock_lower', 'shock_spring', 'stand_side', 'grip_left', 'grip_right', 'peg_left', 'gauge', 'gauge_lcd', 'gauge_needle', 'headlight_glass', 'mirror_left', 'mirror_right', 'mirror_arm_left', 'mirror_arm_right', 'silencer', 'tank_name']

describe.each([
  { id: LAHURE, file: 'lahure350', name: 'Lahure 350', seat: 0.8, own: ['gauge_navigator', 'seat_pillion'] },
  { id: BAAP, file: 'baap150', name: 'Baap 150', seat: 0.775, own: ['gauge_needle_fuel', 'leg_guard'] },
])('the $name', ({ id, file, name, seat, own }) => {
  const { nodes } = described(file), bike = bikeById(id)

  it('has every part the game moves or swaps', () => {
    const names = new Set(nodes.map((n) => n.name))
    for (const part of [...PARTS, ...own]) expect(names, part).toContain(part)
  })

  it('is as long as the bike the physics rides, and its name is right', () => {
    const at = (part: string, axis: number): number => nodes.find((n) => n.name === part)!.translation?.[axis] ?? 0
    // The rear wheel hangs on the swinging arm.
    expect(at('swingarm', 2) + at('wheel_rear', 2)).toBeCloseTo(bike.wheelbase / 2, 2)
    expect(at('swingarm', 1) + at('wheel_rear', 1)).toBeCloseTo(lookOf(bike).wheel, 2)
    expect(bike.name).toBe(name)
    expect(lookOf(bike).seat).toBeCloseTo(seat)
  })
})

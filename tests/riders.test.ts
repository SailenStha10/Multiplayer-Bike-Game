// Who can be ridden as, and that everything the game poses by name is there in their models.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { appearanceKey, characterById, RIDERS, riderFor } from '../src/config/characters'

/** The names of everything in a GLB, from its JSON part */
const names = (id: string) => {
  const file = readFileSync(`public/people/${id}.glb`)
  const json = JSON.parse(file.subarray(20, 20 + file.readUInt32LE(12)).toString()) as { nodes: { name?: string }[]; materials: { name: string }[] }
  return { nodes: json.nodes.map((n) => n.name ?? ''), materials: json.materials.map((m) => m.name) }
}

describe('riders', () => {
  it('keeps the rider a player chose, and swaps the others for one who can be chosen', () => {
    for (const r of RIDERS) expect(riderFor(r.id)).toBe(r.id)
    expect(riderFor('sabina')).toBe('aasha')
    expect(riderFor('tenzing')).toBe('dawa')
  })

  it('dresses each rider only in what fits them', () => {
    expect(characterById('aayush|leather|').outfit).toBe('leather')
    expect(characterById('aayush|daura|').outfit).toBe('real')
    expect(characterById('dawa|daura|').outfit).toBe('daura')
    expect(appearanceKey({ characterId: 'aayush', outfit: 'real', outfitColor: '' })).toBe('aayush|real|')
  })

  it.each(RIDERS.map((r) => r.id))('has every joint that riding, walking and greeting move: %s', (id) => {
    const { nodes, materials } = names(id)
    const sides = ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot', 'Toe0', ...[0, 1, 2, 3, 4].flatMap((f) => [`Finger${f}`, `Finger${f}1`, `Finger${f}2`])]
    const wanted = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head', 'LEye', 'REye', 'LEyeBlinkTop', 'REyeBlinkTop', ...sides.flatMap((n) => [`L ${n}`, `R ${n}`])]
    for (const n of wanted) expect(nodes, n).toContain(`Bip01 ${n}`)
    // The clothes are told from the face by these names.
    expect(materials.some((m) => m.includes('body'))).toBe(true)
    expect(materials.some((m) => m.includes('head'))).toBe(true)
  })
})

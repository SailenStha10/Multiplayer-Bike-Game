export type HelmetStyle = 'full' | 'adventure' | 'sport' | 'open' | 'modular'
export type HairStyle = 'short' | 'ponytail' | 'long' | 'bun' | 'cropped' | 'swept'

export interface Character {
  id: string
  name: string
  blurb: string
  skin: string
  hair: string
  hairStyle: HairStyle
  jacket: string
  accent: string
  trousers: string
  boots: string
  gloves: string
  helmet: HelmetStyle
  helmetColor: string
  /** Shoulder width and overall height factors */
  build: number
  height: number
  backpack?: boolean
  beard?: boolean
  female?: boolean
  /** For passers-by: a shade over the face and hair, and things worn, so that few faces go further. */
  tone?: string
  wears?: ('topi' | 'cap' | 'shawl' | 'jhola' | 'pack' | 'shopping' | 'glasses' | 'mask')[]
  /** Cloth: 0 plain, 1 checked, 2 striped, 3 small flowers */
  print?: number
  outfit?: OutfitId
  /** Where their own top ends, metres up, when it is not a waist-length one */
  hem?: number
  /** The clothes that sit well over their own, when not all do */
  fits?: OutfitId[]
}

export type OutfitId = 'real' | 'suit' | 'leather' | 'puffer' | 'hoodie' | 'tshirt' | 'daura'
export const OUTFITS: { id: OutfitId; name: string; trousers?: string }[] = [
  { id: 'real', name: 'Own clothes' },
  { id: 'suit', name: 'Riding suit' },
  { id: 'leather', name: 'Leather jacket & jeans', trousers: '#33496e' },
  { id: 'puffer', name: 'Puffer jacket', trousers: '#2a2d33' },
  { id: 'hoodie', name: 'Hoodie & cargo', trousers: '#5a5440' },
  { id: 'tshirt', name: 'T-shirt & jeans', trousers: '#3c5a86' },
  { id: 'daura', name: 'Daura suruwal / kurta' },
]
export const OUTFIT_COLORS = ['#b3202c', '#1b1c20', '#1f4e9b', '#2f6b45', '#e07b1f', '#f1f0ee', '#7b2d6b', '#d9a21b']

export const CHARACTERS: Character[] = [
  { id: 'aasha', female: true, name: 'Aasha', blurb: 'Touring suit, full-face helmet', skin: '#c08a62', hair: '#1a100c', hairStyle: 'ponytail', jacket: '#b3202c', accent: '#f2f2f2', trousers: '#1d1f25', boots: '#141416', gloves: '#141416', helmet: 'full', helmetColor: '#b3202c', build: 0.9, height: 0.96 },
  { id: 'bikash', name: 'Bikash', blurb: 'All-black riding leathers', skin: '#a8734e', hair: '#0e0b0a', hairStyle: 'short', jacket: '#1b1c20', accent: '#f2c230', trousers: '#17181b', boots: '#0f0f10', gloves: '#1b1c20', helmet: 'full', helmetColor: '#141519', build: 1.08, height: 1.02, beard: true },
  { id: 'dawa', name: 'Dawa', blurb: 'Adventure suit for high passes', skin: '#b98259', hair: '#141010', hairStyle: 'cropped', jacket: '#56603c', accent: '#e06a2b', trousers: '#44473a', boots: '#3a2b1e', gloves: '#2a2a26', helmet: 'adventure', helmetColor: '#e8e4da', build: 1.02, height: 1, backpack: true },
  { id: 'sabina', female: true, name: 'Sabina', blurb: 'Sport suit and racing boots', skin: '#d29c74', hair: '#3b2116', hairStyle: 'long', jacket: '#f1f0ee', accent: '#e0467c', trousers: '#23242a', boots: '#f1f0ee', gloves: '#e0467c', helmet: 'sport', helmetColor: '#f1f0ee', build: 0.88, height: 0.94 },
  { id: 'suman', name: 'Suman', blurb: 'Retro jacket, open-face helmet', skin: '#b67c55', hair: '#1c130d', hairStyle: 'swept', jacket: '#3d5a80', accent: '#d9c7a0', trousers: '#2e3b52', boots: '#5a3a22', gloves: '#6b4426', helmet: 'open', helmetColor: '#d9c7a0', build: 1, height: 1, beard: true },
  { id: 'tenzing', name: 'Tenzing', blurb: 'Weatherproof gear and backpack', skin: '#ad7750', hair: '#100d0b', hairStyle: 'bun', jacket: '#e07b1f', accent: '#22262c', trousers: '#2b3038', boots: '#1e1a17', gloves: '#22262c', helmet: 'modular', helmetColor: '#2f343c', build: 1.04, height: 1.01, backpack: true },
  { id: 'aayush', name: 'Sailen', blurb: 'Brown wool jacket and striped shirt', skin: '#c18e6c', hair: '#120f0e', hairStyle: 'swept', jacket: '#5a4030', accent: '#d9c7a0', trousers: '#1b1c20', boots: '#17181b', gloves: '#1d1a18', helmet: 'full', helmetColor: '#1b1c20', build: 1, height: 0.996, hem: 0.885, fits: ['real', 'suit', 'leather', 'hoodie'] },
  // Only met on the road. Without a line here they would all come out as Aasha.
  { id: 'didi', female: true, name: 'Didi', blurb: 'Met on the road', skin: '#b98259', hair: '#17100d', hairStyle: 'long', jacket: '#3d5a80', accent: '#d9c7a0', trousers: '#2e3b52', boots: '#3a2b20', gloves: '#b98259', helmet: 'open', helmetColor: '#d9c7a0', build: 0.92, height: 0.95 },
  { id: 'bahini', female: true, name: 'Bahini', blurb: 'Met on the road', skin: '#c08a62', hair: '#17100d', hairStyle: 'ponytail', jacket: '#3d5a80', accent: '#d9c7a0', trousers: '#2e3b52', boots: '#3a2b20', gloves: '#c08a62', helmet: 'open', helmetColor: '#d9c7a0', build: 0.88, height: 0.93 },
  { id: 'dai', name: 'Dai', blurb: 'Met on the road', skin: '#a8734e', hair: '#0e0b0a', hairStyle: 'short', jacket: '#3d5a80', accent: '#d9c7a0', trousers: '#2e3b52', boots: '#3a2b20', gloves: '#a8734e', helmet: 'open', helmetColor: '#d9c7a0', build: 1.04, height: 1.0 },
  { id: 'kiran', name: 'Kiran', blurb: 'Met on the road', skin: '#c39270', hair: '#17110e', hairStyle: 'swept', jacket: '#3d5a80', accent: '#d9c7a0', trousers: '#2e3b52', boots: '#3a2b20', gloves: '#c39270', helmet: 'open', helmetColor: '#d9c7a0', build: 1, height: 1 },
  { id: 'hari', name: 'Hari', blurb: 'Met on the road', skin: '#b98a6a', hair: '#3a2a20', hairStyle: 'cropped', jacket: '#3d5a80', accent: '#d9c7a0', trousers: '#2e3b52', boots: '#3a2b20', gloves: '#b98a6a', helmet: 'open', helmetColor: '#d9c7a0', build: 1.02, height: 0.98 },
  { id: 'rohan', name: 'Rohan', blurb: 'Met on the road', skin: '#a8734e', hair: '#0e0b0a', hairStyle: 'short', jacket: '#3d5a80', accent: '#d9c7a0', trousers: '#2e3b52', boots: '#3a2b20', gloves: '#a8734e', helmet: 'open', helmetColor: '#d9c7a0', build: 1.02, height: 1.0, beard: true },
  { id: 'clara', female: true, name: 'Clara', blurb: 'Met on the road', skin: '#e0b698', hair: '#b98d54', hairStyle: 'ponytail', jacket: '#3d5a80', accent: '#d9c7a0', trousers: '#2e3b52', boots: '#3a2b20', gloves: '#e0b698', helmet: 'open', helmetColor: '#d9c7a0', build: 0.9, height: 0.97 },
]

/** The people players can ride as. The others are met on the road. */
export const RIDERS = ['dawa', 'aasha', 'aayush'].map((id) => CHARACTERS.find((c) => c.id === id)!)
/** Whoever a player chose before there were only these becomes the one most like them. */
export const riderFor = (id: string) => (RIDERS.some((r) => r.id === id) ? id : CHARACTERS.find((c) => c.id === id)?.female ? 'aasha' : 'dawa')

/**
 * A rider and what they wear, from "id" or "id|outfit|colour". This one string is what players
 * send each other.
 */
export function characterById(value: string): Character {
  const [id, outfit, color] = value.split('|')
  const base = CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0]
  const chosen = OUTFITS.find((o) => o.id === outfit && (base.fits?.includes(o.id) ?? true)) ?? OUTFITS[0]
  return {
    ...base, outfit: chosen.id,
    jacket: OUTFIT_COLORS.includes(color) ? color : base.jacket,
    trousers: chosen.id === 'daura' ? (base.female ? '#e9e2d0' : '#d8d2c2') : chosen.trousers ?? base.trousers,
    backpack: base.backpack && (chosen.id === 'suit' || chosen.id === 'hoodie'),
  }
}
export const appearanceKey = (s: { characterId: string; outfit: string; outfitColor: string }) => `${s.characterId}|${s.outfit}|${s.outfitColor}`

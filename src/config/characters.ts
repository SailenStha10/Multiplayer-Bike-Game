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
}

export const CHARACTERS: Character[] = [
  { id: 'aasha', name: 'Aasha', blurb: 'Touring suit, full-face helmet', skin: '#c08a62', hair: '#1a100c', hairStyle: 'ponytail', jacket: '#b3202c', accent: '#f2f2f2', trousers: '#1d1f25', boots: '#141416', gloves: '#141416', helmet: 'full', helmetColor: '#b3202c', build: 0.9, height: 0.96 },
  { id: 'bikash', name: 'Bikash', blurb: 'All-black riding leathers', skin: '#a8734e', hair: '#0e0b0a', hairStyle: 'short', jacket: '#1b1c20', accent: '#f2c230', trousers: '#17181b', boots: '#0f0f10', gloves: '#1b1c20', helmet: 'full', helmetColor: '#141519', build: 1.08, height: 1.02, beard: true },
  { id: 'dawa', name: 'Dawa', blurb: 'Adventure suit for high passes', skin: '#b98259', hair: '#141010', hairStyle: 'cropped', jacket: '#56603c', accent: '#e06a2b', trousers: '#44473a', boots: '#3a2b1e', gloves: '#2a2a26', helmet: 'adventure', helmetColor: '#e8e4da', build: 1.02, height: 1, backpack: true },
  { id: 'prerana', name: 'Prerana', blurb: 'Sport suit and racing boots', skin: '#d29c74', hair: '#3b2116', hairStyle: 'long', jacket: '#f1f0ee', accent: '#e0467c', trousers: '#23242a', boots: '#f1f0ee', gloves: '#e0467c', helmet: 'sport', helmetColor: '#f1f0ee', build: 0.88, height: 0.94 },
  { id: 'suman', name: 'Suman', blurb: 'Retro jacket, open-face helmet', skin: '#b67c55', hair: '#1c130d', hairStyle: 'swept', jacket: '#3d5a80', accent: '#d9c7a0', trousers: '#2e3b52', boots: '#5a3a22', gloves: '#6b4426', helmet: 'open', helmetColor: '#d9c7a0', build: 1, height: 1, beard: true },
  { id: 'tenzing', name: 'Tenzing', blurb: 'Weatherproof gear and backpack', skin: '#ad7750', hair: '#100d0b', hairStyle: 'bun', jacket: '#e07b1f', accent: '#22262c', trousers: '#2b3038', boots: '#1e1a17', gloves: '#22262c', helmet: 'modular', helmetColor: '#2f343c', build: 1.04, height: 1.01, backpack: true },
]

export const characterById = (id: string): Character => CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0]

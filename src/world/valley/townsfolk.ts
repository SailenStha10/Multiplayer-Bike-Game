// The people of the square: the game's thirteen faces, told apart by what they wear and how tall they
// stand. Muted everyday clothes, with daura suruwal and kurta among them.
import { characterById, type Character } from '../../config/characters'

const FACES = ['didi', 'dai', 'bahini', 'rohan', 'suman', 'aasha', 'hari', 'dawa', 'sabina', 'bikash', 'didi', 'kiran', 'tenzing', 'bahini', 'rohan', 'dai', 'hari', 'clara']
/** Paler models, given the brown of most faces here; Clara is a traveller and keeps her own */
const WARM: Record<string, string> = { hari: '#e8cdb4', kiran: '#e6c8ae', sabina: '#ecd2bb' }
const WEAR = ['tshirt', 'daura', 'puffer', 'hoodie', 'daura', 'leather', 'tshirt']
const TOPS = ['#8c3b33', '#3f5573', '#6b6f4a', '#c9bfae', '#5d4a66', '#a8823f', '#4a4d52', '#d6d0c2', '#2f6660', '#9a6a72', '#7a5238']
const TONES = ['#ffffff', '#e6d3c6', '#f5e9e0', '#cfb6a6', '#ffffff', '#dcc4b2']
const TROUSERS = ['#3b4a63', '#2e2f33', '#55503f', '#6a5b4a', '#27324a']

export function townsfolk(n: number): Character {
  const who = characterById(`${FACES[n % FACES.length]}|${WEAR[(n * 3) % WEAR.length]}`)
  const wears: NonNullable<Character['wears']> = who.female ? (n % 3 === 0 ? ['shawl'] : []) : who.id === 'hari' ? ['topi'] : who.id === 'rohan' ? [] : n % 4 === 1 ? ['cap'] : n % 4 === 3 ? ['topi'] : []
  // What they carry: a cloth bag, a rucksack, the shopping, or nothing.
  const carries = (['jhola', null, 'pack', 'shopping', null, 'pack', 'shopping'] as const)[(n * 5 + 2) % 7]
  if (carries && !(carries !== 'shopping' && wears.includes('shawl'))) wears.push(carries)
  if (n % 5 === 2) wears.push('glasses')
  // The dust of the city: every sixth person covers nose and mouth.
  if (n % 6 === 4) wears.push('mask')
  return {
    ...who,
    tone: WARM[who.id] ?? TONES[(n * 5) % TONES.length],
    wears,
    // Flowered kurtas, checked shirts, striped jumpers.
    print: who.outfit === 'daura' ? (who.female ? 3 : 0) : who.outfit === 'tshirt' ? [0, 2, 1][n % 3] : who.outfit === 'hoodie' && n % 2 ? 2 : 0,
    accent: TOPS[(n * 3 + 4) % TOPS.length],
    jacket: TOPS[n % TOPS.length],
    trousers: who.outfit === 'daura' ? who.trousers : TROUSERS[(n * 7) % TROUSERS.length],
    backpack: false, gloves: who.skin, boots: '#3a2b20', helmet: 'open',
    height: who.height * (0.93 + ((n * 13) % 11) / 100),
  }
}

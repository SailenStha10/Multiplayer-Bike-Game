// The people of the square: the game's nine faces, told apart by what they wear and how tall they
// stand. Muted everyday clothes, with daura suruwal and kurta among them.
import { characterById, type Character } from '../../config/characters'

const FACES = ['didi', 'dai', 'bahini', 'suman', 'dawa', 'aasha', 'bikash', 'sabina', 'tenzing']
const WEAR = ['tshirt', 'daura', 'puffer', 'real', 'hoodie', 'daura', 'leather', 'tshirt']
const TOPS = ['#8c3b33', '#3f5573', '#6b6f4a', '#a8823f', '#5d4a66', '#c9bfae', '#4a4d52', '#7a5238', '#2f6660', '#9a6a72', '#d6d0c2']
const TROUSERS = ['#3b4a63', '#2e2f33', '#55503f', '#6a5b4a', '#27324a']

export function townsfolk(n: number): Character {
  const who = characterById(`${FACES[n % FACES.length]}|${WEAR[(n * 3) % WEAR.length]}`)
  return {
    ...who,
    jacket: TOPS[(n * 5) % TOPS.length],
    trousers: who.outfit === 'daura' ? who.trousers : TROUSERS[(n * 7) % TROUSERS.length],
    backpack: false, gloves: who.skin, boots: '#3a2b20', helmet: 'open',
    height: who.height * (0.93 + ((n * 13) % 11) / 100),
  }
}

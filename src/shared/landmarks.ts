// The places the Kathmandu valley is built around. Positions from OpenStreetMap; the last ten stand
// at their gates or doors, where a rider can arrive.
export interface Landmark { id: string; name: string; about: string; lat: number; lon: number }
export const LANDMARKS: Landmark[] = [
  { id: 'v:basantapur', name: 'Basantapur', about: 'Kathmandu Durbar Square and its old palace', lat: 27.70431, lon: 85.30767 },
  { id: 'v:new-road', name: 'New Road Gate', about: 'Where every ride begins', lat: 27.70327, lon: 85.31309 },
  { id: 'v:dharahara', name: 'Dharahara', about: 'The white tower over the city', lat: 27.70061, lon: 85.31187 },
  { id: 'v:swayambhu', name: 'Swayambhunath', about: 'The stupa on its wooded hill', lat: 27.71493, lon: 85.2904 },
  { id: 'v:pashupati', name: 'Pashupatinath', about: 'Temples on the bank of the Bagmati', lat: 27.71047, lon: 85.34863 },
  { id: 'v:boudha', name: 'Boudhanath', about: 'The great dome and its prayer flags', lat: 27.72143, lon: 85.362 },
  { id: 'v:tundikhel', name: 'Tundikhel', about: 'The open ground in the middle of town', lat: 27.70086, lon: 85.31502 },
  { id: 'v:patan', name: 'Patan Durbar Square', about: 'Stone temples and Newar courtyards', lat: 27.6734, lon: 85.32506 },
  { id: 'v:bhaktapur', name: 'Bhaktapur Durbar Square', about: 'The brick city in the east', lat: 27.67219, lon: 85.4281 },
  { id: 'v:kalanki', name: 'Kalanki underpass', about: 'The busy western gate of the Ring Road', lat: 27.6933, lon: 85.2816 },
  { id: 'v:airport', name: 'Tribhuvan International Airport', about: 'Arrivals, taxis and jet noise', lat: 27.69937, lon: 85.35599 },
  { id: 'v:singha-durbar', name: 'Singha Durbar', about: 'The white palace of the government', lat: 27.69842, lon: 85.32185 },
  { id: 'v:parliament', name: 'Federal Parliament', about: 'New Baneshwor’s way into town', lat: 27.69907, lon: 85.3258 },
  { id: 'v:supreme-court', name: 'Supreme Court', about: 'Ram Shah Path', lat: 27.6968, lon: 85.32125 },
  { id: 'v:shital-niwas', name: 'Shital Niwas', about: 'The President’s house in Maharajgunj', lat: 27.73257, lon: 85.32808 },
  { id: 'v:teaching', name: 'Teaching Hospital', about: 'The university’s great hospital in Maharajgunj', lat: 27.73505, lon: 85.32972 },
  { id: 'v:norvic', name: 'Norvic Hospital', about: 'By the Bagmati at Thapathali', lat: 27.68944, lon: 85.31874 },
  { id: 'v:grande', name: 'Grande Hospital', about: 'The tower with a helipad in Dhapasi', lat: 27.75275, lon: 85.32582 },
  { id: 'v:thapathali', name: 'Thapathali Campus', about: 'Brick workshops of young engineers', lat: 27.69409, lon: 85.31927 },
  { id: 'v:pulchowk', name: 'Pulchowk Campus', about: 'A Rana palace among the engineers', lat: 27.68086, lon: 85.31793 },
]

// Prices in Nepali rupees and how fast things run out. All tunable.
export const BUDGETS = [1000, 3000, 5000, 10000]
export const PETROL_PER_LITRE = 170
/**
 * Game metres that count as one kilometre for mileage. Roads are compressed to 45 m per real km;
 * counting 100 keeps a full tank good for a long ride while still running out.
 */
export const METRES_PER_KM = 100
export const START_FUEL = 0.6
/** Harm done by one fall, 0..1, and what putting right a wreck would cost */
export const FALL_DAMAGE = 0.25
export const REPAIR_PRICE = 1600
/** Energy lost per second of riding, out of 100 */
export const TIRING = 0.11

export interface Dish { id: string; name: string; price: number; energy: number }
export const MENU: Dish[] = [
  { id: 'breakfast', name: 'Breakfast: puri, tarkari and egg', price: 140, energy: 45 },
  { id: 'thakali', name: 'Thakali khana set', price: 450, energy: 100 },
  { id: 'momo', name: 'Buff momo (10)', price: 180, energy: 55 },
  { id: 'chowmein', name: 'Veg chowmein', price: 160, energy: 50 },
  { id: 'selroti', name: 'Sel roti and aloo', price: 110, energy: 35 },
  { id: 'lassi', name: 'Sweet lassi', price: 90, energy: 20 },
  { id: 'chiya', name: 'Milk chiya', price: 40, energy: 12 },
]

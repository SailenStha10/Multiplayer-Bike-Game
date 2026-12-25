// Prices in Nepali rupees and how fast things run out. All tunable.
export const BUDGETS = [1000, 3000, 5000, 10000]
export const PETROL_PER_LITRE = 170
/** Compressed distances need compressed mileage. */
export const METRES_PER_LITRE = 550
export const START_FUEL = 0.45
/** Energy lost per second of riding, out of 100 */
export const TIRING = 0.11

export interface Dish { id: string; name: string; price: number; energy: number }
export const MENU: Dish[] = [
  { id: 'thakali', name: 'Thakali khana set', price: 450, energy: 100 },
  { id: 'momo', name: 'Buff momo (10)', price: 180, energy: 55 },
  { id: 'chowmein', name: 'Veg chowmein', price: 160, energy: 50 },
  { id: 'selroti', name: 'Sel roti and aloo', price: 110, energy: 35 },
  { id: 'lassi', name: 'Sweet lassi', price: 90, energy: 20 },
  { id: 'chiya', name: 'Milk chiya', price: 40, energy: 12 },
]

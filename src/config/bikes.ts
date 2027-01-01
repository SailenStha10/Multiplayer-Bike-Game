// Every bike's name, stats and look. Rename or retune here; nothing else needs to change.
export type BikeStyle = 'street' | 'faired' | 'cruiser' | 'roadster' | 'adventure' | 'naked' | 'dirt'

export interface BikeConfig {
  id: string
  name: string
  blurb: string
  /** Top speed, km/h */
  speed: number
  /** Kerb weight, kg */
  weight: number
  /** Peak torque, Nm: launch and climbing */
  torque: number
  /** Peak power, kW */
  power: number
  /** 0 = road only, 1 = happiest on dirt */
  offroadGrip: number
  /** Tank, litres (used from phase 5) */
  fuel: number
  /** Kilometres per litre in everyday riding */
  mileage: number
  /** 0..1, resistance to damage (used from phase 5) */
  durability: number
  gears: number
  /** Metres between the wheels */
  wheelbase: number
  /** Maximum lean, degrees */
  maxLean: number
  /** How quickly it tips into a corner, 1/s */
  agility: number
  style: BikeStyle
  color: string
}

export const BIKES: BikeConfig[] = [
  { id: 'pulsar220f', name: 'Pulsar 220F', blurb: 'Light, friendly everyday sport bike', speed: 135, weight: 160, torque: 18.5, power: 15, offroadGrip: 0.3, fuel: 15, mileage: 38, durability: 0.55, gears: 5, wheelbase: 1.35, maxLean: 40, agility: 6, style: 'faired', color: '#c0392b' },
  { id: 'classic350', name: 'Lahure 350', blurb: 'Slow, heavy, thumping cruiser', speed: 115, weight: 195, torque: 27, power: 15, offroadGrip: 0.4, fuel: 13, mileage: 35, durability: 0.8, gears: 5, wheelbase: 1.39, maxLean: 33, agility: 3.6, style: 'cruiser', color: '#31372c' },
  { id: 'himalayan450', name: 'Himalayan 450', blurb: 'Goes anywhere, long legs, tough', speed: 150, weight: 196, torque: 40, power: 29, offroadGrip: 0.92, fuel: 17, mileage: 30, durability: 0.9, gears: 6, wheelbase: 1.51, maxLean: 38, agility: 4.4, style: 'adventure', color: '#8d9a7b' },
  { id: 'baap150', name: 'Baap 150', blurb: 'Light, thrifty, never lets you down', speed: 105, weight: 112, torque: 12, power: 9.5, offroadGrip: 0.35, fuel: 9.8, mileage: 65, durability: 0.85, gears: 4, wheelbase: 1.236, maxLean: 38, agility: 6.2, style: 'street', color: '#0f0f12' },
  { id: 'hunter350', name: 'Hunter 350', blurb: 'Compact and nimble city roadster', speed: 115, weight: 181, torque: 27, power: 15, offroadGrip: 0.38, fuel: 13, mileage: 36, durability: 0.75, gears: 5, wheelbase: 1.37, maxLean: 38, agility: 4.8, style: 'roadster', color: '#2e6da4' },
  { id: 'duke390', name: 'Duke 390', blurb: 'Sharp and eager, loves corners', speed: 167, weight: 168, torque: 39, power: 33, offroadGrip: 0.22, fuel: 15, mileage: 28, durability: 0.5, gears: 6, wheelbase: 1.36, maxLean: 45, agility: 7, style: 'naked', color: '#e67e22' },
  { id: 'speed400', name: 'Triumph Speed 400', blurb: 'Smooth, balanced modern classic', speed: 160, weight: 176, torque: 37.5, power: 29, offroadGrip: 0.35, fuel: 13, mileage: 29, durability: 0.65, gears: 6, wheelbase: 1.38, maxLean: 42, agility: 5.4, style: 'roadster', color: '#7b1f2b' },
  { id: 'g310gs', name: 'BMW G 310 GS', blurb: 'Light and easy dual-sport', speed: 145, weight: 175, torque: 28, power: 25, offroadGrip: 0.75, fuel: 11, mileage: 30, durability: 0.7, gears: 6, wheelbase: 1.42, maxLean: 38, agility: 5.2, style: 'adventure', color: '#dfe3e8' },
  { id: 'hayabusa', name: 'Hayabusa', blurb: 'Huge power, long and heavy, hates dirt', speed: 299, weight: 266, torque: 150, power: 140, offroadGrip: 0.08, fuel: 20, mileage: 17, durability: 0.45, gears: 6, wheelbase: 1.48, maxLean: 46, agility: 3.4, style: 'faired', color: '#34495e' },
  { id: 'ns200', name: 'Pulsar NS200', blurb: 'Punchy naked street bike', speed: 136, weight: 156, torque: 18.5, power: 18, offroadGrip: 0.3, fuel: 12, mileage: 36, durability: 0.55, gears: 6, wheelbase: 1.36, maxLean: 42, agility: 6.2, style: 'naked', color: '#1f3c88' },
  { id: 'apache200', name: 'Apache RTR 200', blurb: 'Sporty and light on its feet', speed: 127, weight: 152, torque: 18, power: 15, offroadGrip: 0.3, fuel: 12, mileage: 37, durability: 0.55, gears: 5, wheelbase: 1.35, maxLean: 42, agility: 6.4, style: 'street', color: '#d62828' },
  { id: 'r15', name: 'Yamaha R15', blurb: 'Small, sharp, fully faired', speed: 140, weight: 141, torque: 14, power: 13.5, offroadGrip: 0.18, fuel: 11, mileage: 45, durability: 0.5, gears: 6, wheelbase: 1.33, maxLean: 46, agility: 6.8, style: 'faired', color: '#1746a2' },
  { id: 'dominar400', name: 'Dominar 400', blurb: 'Heavy-set highway tourer', speed: 160, weight: 193, torque: 35, power: 29, offroadGrip: 0.35, fuel: 13, mileage: 27, durability: 0.65, gears: 6, wheelbase: 1.45, maxLean: 38, agility: 4.4, style: 'street', color: '#14532d' },
  { id: 'adv390', name: '390 Adventure', blurb: 'Fast tourer that likes gravel', speed: 160, weight: 177, torque: 37, power: 32, offroadGrip: 0.72, fuel: 14.5, mileage: 28, durability: 0.65, gears: 6, wheelbase: 1.43, maxLean: 40, agility: 5.4, style: 'adventure', color: '#f97316' },
  { id: 'xpulse200', name: 'XPulse 200', blurb: 'Featherweight trail bike', speed: 115, weight: 158, torque: 17, power: 14, offroadGrip: 0.88, fuel: 13, mileage: 40, durability: 0.75, gears: 5, wheelbase: 1.41, maxLean: 36, agility: 6, style: 'dirt', color: '#e5e7eb' },
  { id: 'crf300', name: 'CRF 300L', blurb: 'Proper dirt bike for the rough', speed: 130, weight: 142, torque: 27, power: 20, offroadGrip: 0.98, fuel: 8, mileage: 32, durability: 0.8, gears: 6, wheelbase: 1.45, maxLean: 36, agility: 6.5, style: 'dirt', color: '#c1121f' },
  { id: 'ninja400', name: 'Ninja 400', blurb: 'Smooth twin-cylinder sports bike', speed: 190, weight: 168, torque: 38, power: 33, offroadGrip: 0.15, fuel: 14, mileage: 25, durability: 0.5, gears: 6, wheelbase: 1.37, maxLean: 48, agility: 6, style: 'faired', color: '#3a7d2c' },
  { id: 'gt650', name: 'Continental GT 650', blurb: 'Classic twin café racer', speed: 165, weight: 202, torque: 52, power: 35, offroadGrip: 0.25, fuel: 13.7, mileage: 25, durability: 0.75, gears: 6, wheelbase: 1.4, maxLean: 42, agility: 4.6, style: 'roadster', color: '#0f766e' },
  { id: 'meteor350', name: 'Meteor 350', blurb: 'Laid-back long-ride cruiser', speed: 115, weight: 191, torque: 27, power: 15, offroadGrip: 0.35, fuel: 15, mileage: 36, durability: 0.8, gears: 5, wheelbase: 1.4, maxLean: 32, agility: 3.5, style: 'cruiser', color: '#4c1d95' },
]

export const bikeById = (id: string): BikeConfig => BIKES.find((b) => b.id === id) ?? BIKES[2]

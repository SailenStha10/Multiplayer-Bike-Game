// The places offered when planning a journey. Every district town is still in the world and can be
// ridden to; these are the ten worth setting out for.
export const DESTINATIONS = [
  { id: 'd:kathmandu', name: 'Kathmandu', about: 'The capital: Boudha stupa and Dharahara', hotel: 'Hotel Yak & Yeti' },
  { id: 'd:kaski', name: 'Pokhara', about: 'Phewa lake under the Annapurnas', hotel: 'Lakeside Resort' },
  { id: 'd:chitwan', name: 'Chitwan', about: 'Jungle plains and elephants', hotel: 'Jungle Safari Lodge' },
  { id: 'd:rupandehi', name: 'Lumbini', about: 'Where the Buddha was born', hotel: 'Lumbini Grand Hotel' },
  { id: 'd:dhanusha', name: 'Janakpur', about: 'The white Janaki Mandir', hotel: 'Mithila Palace Hotel' },
  { id: 'd:ilam', name: 'Ilam', about: 'Green tea gardens in the east', hotel: 'Ilam Tea Resort' },
  { id: 'd:solukhumbu', name: 'Solukhumbu', about: 'The road towards Everest', hotel: 'Everest View Hotel' },
  { id: 'd:manang', name: 'Manang', about: 'High valley below the Thorong La pass', hotel: 'Tilicho Mountain Hotel' },
  { id: 'd:mustang', name: 'Jomsom', about: 'Mustang’s dry valley and monasteries', hotel: 'Jomsom Mountain Resort' },
  { id: 'd:jumla', name: 'Jumla', about: 'Remote hills on the way to Rara lake', hotel: 'Karnali Guest House' },
]
export const isDestination = (id: string) => DESTINATIONS.some((d) => d.id === id)

// Facts about particular streets, from newspapers (CREDITS.md). Places are metres from the middle of
// the valley, x east and z south; how far each reaches is judged by eye.
type Round = readonly [x: number, z: number, r: number]
const within = (list: readonly Round[]) => (x: number, z: number) => list.some(([a, b, r]) => Math.hypot(x - a, z - b) < r)

/** Where roadside parking is banned: New Road to Indrachowk, Khichapokhari, Mahabouddha and Bir Hospital; Durbar Marg; Bagbazar; Putalisadak; Naya Baneshwar. */
export const NO_PARKING: readonly Round[] = [[-5220, -1560, 300], [-4570, -2480, 130], [-4680, -2300, 130], [-4790, -2130, 130], [-4584, -1713, 200], [-4189, -1492, 190], [-2654, -290, 210]]
export const noParking = within(NO_PARKING)

/** Where the press has named big hoardings. The city keeps taking them down, so which stand today is not known. */
export const BOARDS: readonly Round[] = [
  [-4330, -540, 110], [-4421, -176, 100], [-5224, -1163, 110], [-6445, -938, 110], [-8231, -366, 130], [-5520, -3213, 100], [-3892, -2731, 100],
  [-2654, -290, 120], [-1536, 1265, 130], [-1577, 388, 110], [-986, -997, 140], [-4189, -1492, 90], [-4584, -1713, 90], [-3568, -4762, 110],
  [-5016, -420, 110], [-1808, -3004, 110], [-3937, 3590, 120], [-3253, 2582, 110], [-5915, -3984, 110],
]
/** Quarters known for painted walls, and how many of the walls that could carry a painting do. */
export const PAINTED: readonly (readonly [...Round, number])[] = [
  [-4591, 513, 420, 0.24], [-3937, 1835, 520, 0.2], [-5155, -2947, 480, 0.16], [-3350, -3825, 420, 0.2], [-3700, 150, 380, 0.24],
  [-5105, -1907, 220, 0.22], [-5089, 1941, 380, 0.22], [-8552, 1474, 620, 0.2], [-5250, -760, 260, 0.2], [6100, 2100, 700, 0.12],
]
export const paintedShare = (x: number, z: number) => PAINTED.find(([a, b, r]) => Math.hypot(x - a, z - b) < r)?.[3] ?? 0

/** Great open grounds, Tundikhel's three: grass and nothing standing on it. Blender plants the trees round their edges. */
export const OPEN_GROUNDS: [number, number][][] = [[[-5051, -1350], [-4797, -1341], [-4802, -1553], [-4808, -1554], [-4808, -1559], [-4808, -1565], [-4803, -1564], [-4804, -1590], [-5030, -1608], [-5034, -1576], [-5035, -1571], [-5009, -1570], [-5012, -1521], [-5039, -1519], [-5039, -1507], [-5037, -1497], [-5031, -1486], [-5028, -1475], [-5028, -1461], [-5031, -1449], [-5036, -1438], [-5040, -1431]], [[-5051, -1350], [-4797, -1341], [-4787, -1092], [-4788, -1087], [-4795, -1079], [-4800, -1071], [-4803, -1056], [-4812, -1051], [-4899, -1069], [-4906, -1077], [-4910, -1083], [-4916, -1087], [-4923, -1090], [-4932, -1091], [-4940, -1091], [-4947, -1089], [-4954, -1083], [-4958, -1082], [-4966, -1082], [-5012, -1093], [-5051, -1103], [-5061, -1109], [-5067, -1119], [-5066, -1129]], [[-4993, -1746], [-4996, -1720], [-5001, -1715], [-5008, -1704], [-5027, -1636], [-5028, -1614], [-4805, -1596], [-4819, -1683]]]

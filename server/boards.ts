// Best scores since the server started, shared by every room. There is no database, so they are
// forgotten when the server restarts, and they are only as honest as the browsers sending them.
const boards = new Map<string, Map<string, number>>()

export function score(board: unknown, name: string, value: unknown) {
  if (typeof board !== 'string' || !/^(level|[dv]:[a-z-]+>[dv]:[a-z-]+)$/.test(board) || typeof value !== 'number' || !Number.isFinite(value)) return
  const level = board === 'level'
  if (level ? value < 1 || value > 100 : value < 5 || value > 36000) return
  let rows = boards.get(board)
  if (!rows) {
    if (boards.size >= 40) return
    boards.set(board, (rows = new Map()))
  }
  const best = rows.get(name)
  if (best === undefined || (level ? value > best : value < best)) rows.set(name, value)
  if (rows.size > 200) rows.delete(rows.keys().next().value!)
}

export const topScores = () => Object.fromEntries([...boards].map(([board, rows]) => [board,
  [...rows].map(([name, value]) => ({ name, value })).sort((a, b) => (board === 'level' ? b.value - a.value : a.value - b.value)).slice(0, 10)]))

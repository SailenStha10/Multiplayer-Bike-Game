const ROWS: [string, string, string][] = [
  ['Forward / brake and reverse', 'W S  or  ↑ ↓', 'RT / LT'],
  ['Steer', 'A D  or  ← →', 'Left stick'],
  ['Brake', 'Space', 'A'],
  ['Boost (4 s, then recharges)', 'Shift', 'B'],
  ['Rear brake (slide)', 'X', 'LB'],
  ['Camera · pick one', 'C · 1–4', 'X'],
  ['Look around in 360°', 'Drag, scroll', 'Right stick'],
  ['Get off / get on the bike', 'F', 'RB'],
  ['On foot: walk and turn', 'W S · A D', 'RT / LT · left stick'],
  ['On foot: run', 'Shift', 'B'],
  ['On foot: jump', 'Space', 'A'],
  ['Talk to people · order · petrol · arrival choices', 'E', 'D-pad up'],
  ['Back to the road', 'R', 'Y'],
  ['Map · horn · quick message', 'M · H · Enter', 'Back · L3'],
  ['Group chat and journey plan', 'P', 'D-pad down'],
  ['Menu', 'Esc', 'Start'],
]

export function Controls() {
  return (
    <table className="controls">
      <thead><tr><th /><th>Keyboard</th><th>Gamepad</th></tr></thead>
      <tbody>{ROWS.map(([what, keys, pad]) => <tr key={what}><td>{what}</td><td>{keys}</td><td>{pad}</td></tr>)}</tbody>
    </table>
  )
}

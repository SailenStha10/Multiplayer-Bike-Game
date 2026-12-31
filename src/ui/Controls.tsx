const ROWS: [string, string, string][] = [
  ['Forward / brake and reverse', 'W S  or  ↑ ↓', 'RT / LT'],
  ['Steer', 'A D  or  ← →', 'Left stick'],
  ['Brake', 'Space', 'A'],
  ['Drift', 'turn + Space or S', 'stick + A or LT'],
  ['Boost (4 s, then recharges)', 'Shift', 'B'],
  ['Rear brake (slide)', 'X', 'LB'],
  ['Camera · pick one', 'C · 1–4', 'X'],
  ['Look around', 'Click to lock the mouse, then move it · Esc frees it', 'Right stick'],
  ['360° camera: nearer, further', 'Scroll', ''],
  ['Get off, or run to the bike and get on', 'F', 'RB'],
  ['On foot: walk and turn', 'W S · A D', 'RT / LT · left stick'],
  ['On foot: run', 'Shift', 'B'],
  ['On foot: jump', 'Space', 'A'],
  ['Talk to people · order · petrol · arrival choices', 'E', 'D-pad up'],
  ['Reset: back on the bike at once', 'R', 'Y'],
  ['Map · horn · quick message', 'M · H · Enter', 'Back · L3'],
  ['Group chat and journey plan', 'P', 'D-pad down'],
  ['Engine on / off', 'I', ''],
  ['Rev while standing', 'hold Space + W', 'A + RT'],
  ['Gearbox: auto or manual · shift up / down', 'T · Q / Z', ''],
  ['Indicators left / right', ', / .', 'D-pad ◀ ▶'],
  ['Headlight: low, high', 'L', 'R3'],
  ['Wheelie (with throttle) · stoppie (with brake)', 'B · V', ''],
  ['Elephant turn: spin round the front wheel (A D picks the side, W faster)', 'hold K', ''],
  ['Burnout (A D swings the tail)', 'hold U', ''],
  ['Bunny hop (in the air: W nose up, S nose down)', 'hold N, let go', ''],
  ['Stoppie turn: swing the raised tail round', 'S + V + A D', ''],
  ['Wave · namaste · thumbs up · follow me', '5 · 6 · 7 · 8', ''],
  ['Swap seats / ride pillion', 'G', ''],
  ['Jobs: story, deliveries, trials, badges', 'J', ''],
  ['Riders: invite, group destination, voice, mute', 'O', ''],
  ['Menu', 'Esc (twice with the mouse locked)', 'Start'],
]

export function Controls() {
  return (
    <table className="controls">
      <thead><tr><th /><th>Keyboard</th><th>Gamepad</th></tr></thead>
      <tbody>{ROWS.map(([what, keys, pad]) => <tr key={what}><td>{what}</td><td>{keys}</td><td>{pad}</td></tr>)}</tbody>
    </table>
  )
}

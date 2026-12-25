// Where everyone is: ahead of you or behind along the road, and how far.
import { useEffect, useState } from 'react'
import { RIDER_COLORS } from '../game/Remotes'
import { useNet } from '../net/client'
import { remotePoses } from '../state/live'
import { useHud } from '../state/store'
import { currentTarget } from '../state/target'
import { MAP, routeTo } from '../world/map'

const far = (m: number) => (m >= 1000 ? `${(m / 1000).toFixed(1)} km` : `${Math.round(m / 5) * 5} m`)

export function Riders() {
  const players = useNet((s) => s.lobby?.players)
  const myId = useNet((s) => s.myId)
  const [rows, setRows] = useState<{ id: string; name: string; color: string; gap: string; where: string }[]>([])

  useEffect(() => {
    // Routing everyone is not free, so once a second is enough.
    const update = () => {
      const { x, z } = useHud.getState()
      const goal = currentTarget()
      const toGo = (px: number, pz: number) => routeTo(px, pz, goal!).length
      const mine = goal && MAP.kind ? toGo(x, z) : 0
      setRows((players ?? []).flatMap((p, i) => {
        const r = remotePoses.get(p.id)
        if (p.id === myId || !r) return []
        const walking = r.pose[8] > 0
        const px = r.pose[walking ? 9 : 0], pz = r.pose[walking ? 11 : 2]
        const straight = Math.hypot(px - x, pz - z)
        const lead = goal ? mine - toGo(px, pz) : 0
        const where = straight < 25 ? 'with you' : !goal ? 'away' : lead > 20 ? '▲ ahead' : lead < -20 ? '▼ behind' : 'level'
        const gap = goal && Math.abs(lead) > 20 && straight >= 25 ? far(Math.abs(lead)) : far(straight)
        return [{ id: p.id, name: p.name, color: RIDER_COLORS[i % 10], gap, where }]
      }))
    }
    update()
    const t = setInterval(update, 1000)
    return () => clearInterval(t)
  }, [players, myId])

  if (!rows.length) return null
  return (
    <ul className="riders">
      {rows.map((r) => <li key={r.id}><i style={{ background: r.color }} /><b>{r.name}</b><span>{r.where}</span><em>{r.gap}</em></li>)}
    </ul>
  )
}

import { useEffect, useState } from 'react'
import { bikeById } from '../config/bikes'
import { BOOST_RECHARGE, BOOST_SECONDS } from '../physics/bikeSim'
import { SURFACES } from '../config/surfaces'
import { useHud, useSettings, useUi } from '../state/store'

const SWEEP = 240
const polar = (fraction: number, r: number): [number, number] => {
  const a = ((150 + fraction * SWEEP) * Math.PI) / 180
  return [110 + Math.cos(a) * r, 110 + Math.sin(a) * r]
}
const arc = (from: number, to: number, r: number) => {
  const [x0, y0] = polar(from, r), [x1, y1] = polar(to, r)
  return `M${x0} ${y0}A${r} ${r} 0 ${(to - from) * SWEEP > 180 ? 1 : 0} 1 ${x1} ${y1}`
}

/** Analog dial and digital readout, with rev band, gear indicator and boost meter. */
export function Speedo() {
  const { kmh, gear, rpm, surface, boostLeft, boostWait } = useHud()
  const bike = bikeById(useSettings((s) => s.bikeId))
  const max = Math.ceil((bike.speed * 1.2) / 40) * 40
  const needle = Math.min(1, kmh / max)
  const revs = Math.min(1, rpm / 10000)
  const gears = ['R', 'N', ...Array.from({ length: bike.gears }, (_, i) => String(i + 1))]
  const [shifted, setShifted] = useState(false)
  useEffect(() => {
    setShifted(true)
    const t = setTimeout(() => setShifted(false), 260)
    return () => clearTimeout(t)
  }, [gear])
  const boost = boostLeft > 0 ? boostLeft / BOOST_SECONDS : 1 - boostWait / BOOST_RECHARGE

  // From the saddle the bike's own instruments show speed and revs.
  const pov = useSettings((s) => s.camera === 'pov')
  const saddle = useUi((s) => s.mode) === 'riding' && pov
  return (
    <div className={saddle ? 'speedo saddle' : 'speedo'}>
      <svg viewBox="0 0 220 190" width="240">
        <circle cx="110" cy="110" r="104" fill="rgba(10,15,20,0.72)" />
        <path d={arc(0, 1, 96)} stroke="#ffffff22" strokeWidth="6" fill="none" />
        <path d={arc(0, Math.max(0.001, needle), 96)} stroke={boostLeft > 0 ? '#ff6b35' : '#f2c230'} strokeWidth="6" fill="none" />
        {Array.from({ length: max / 20 + 1 }, (_, i) => {
          const f = (i * 20) / max, major = i % 2 === 0
          const [x0, y0] = polar(f, 90), [x1, y1] = polar(f, major ? 80 : 85), [tx, ty] = polar(f, 68)
          return (
            <g key={i}>
              <line x1={x0} y1={y0} x2={x1} y2={y1} stroke="#fff" strokeOpacity={major ? 0.9 : 0.4} strokeWidth={major ? 2 : 1} />
              {major && i % (max > 240 ? 4 : 2) === 0 && <text x={tx} y={ty + 3} textAnchor="middle" fontSize="9" fill="#cfd8e0">{i * 20}</text>}
            </g>
          )
        })}
        <path d={arc(0.02, 0.98, 52)} stroke="#ffffff1a" strokeWidth="4" fill="none" />
        <path d={arc(0.02, 0.02 + revs * 0.96, 52)} stroke={revs > 0.85 ? '#ff4d4d' : '#4fc3f7'} strokeWidth="4" fill="none" />
        <g transform={`rotate(${150 + needle * SWEEP} 110 110)`} style={{ transition: 'transform 90ms linear' }}>
          <line x1="132" y1="110" x2="198" y2="110" stroke="#ff4d4d" strokeWidth="3" strokeLinecap="round" />
        </g>
        <text x="110" y="112" textAnchor="middle" fontSize="38" fontWeight="700" fill="#fff" style={{ fontVariantNumeric: 'tabular-nums' }}>{Math.round(kmh)}</text>
        <text x="110" y="126" textAnchor="middle" fontSize="10" fill="#9fb0bf">km/h</text>
        <text x="110" y="166" textAnchor="middle" fontSize={shifted ? 36 : 28} fontWeight="800" fill={shifted ? '#fff' : '#f2c230'}>{gear}</text>
      </svg>
      <div className="gears">{gears.map((g) => <span key={g} className={g === gear ? 'on' : ''}>{g}</span>)}</div>
      <div className="boost">
        <div style={{ width: `${Math.max(0, boost) * 100}%`, background: boostLeft > 0 ? '#ff6b35' : boostWait > 0 ? '#6b7a88' : '#4fe08a' }} />
        <span>{boostLeft > 0 ? 'BOOST!' : boostWait > 0 ? `Boost in ${Math.ceil(boostWait)} s` : 'Boost ready · Shift'}</span>
      </div>
      <small>{bike.name} · {SURFACES[surface].label}</small>
    </div>
  )
}

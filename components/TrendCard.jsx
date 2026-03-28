'use client'
import { useState, useRef, useCallback } from 'react'
import { BADGE_COLORS, TREND_STROKE, COLORS } from '@/lib/constants'

// Chart area inside viewBox "0 0 220 100"
const C = { x0: 36, x1: 214, y0: 8, y1: 78 }
const XP = [36, 66, 96, 125, 154, 184, 214]
const XL = ['90d', '75d', '60d', '45d', '30d', '15d', 'Now']

function toY(value, min, max) {
  if (max === min) return (C.y0 + C.y1) / 2
  return C.y1 - ((value - min) / (max - min)) * (C.y1 - C.y0)
}

function fmt(v, unit) {
  if (unit === 'V')  return v.toFixed(2) + ' V'
  if (unit === '%')  return v.toFixed(1) + '%'
  if (unit === 'Ω')  return Math.round(v) + ' Ω'
  if (unit === 'ms') return Math.round(v) + ' ms'
  if (unit === 'h')  return v.toFixed(1) + ' h'
  if (unit === '/60') return v + '/60'
  return String(v) + (unit ? ' ' + unit : '')
}

export default function TrendCard({ trend, selected, onClick }) {
  const [hovered, setHovered] = useState(false)
  const [hoverIdx, setHoverIdx] = useState(null)
  const svgRef = useRef()

  const bs = BADGE_COLORS[trend.badgeLevel] || BADGE_COLORS.ok
  const stroke = TREND_STROKE[trend.badgeLevel] || TREND_STROKE.ok
  const isActive = selected || hovered

  const values = trend.values
  const unit = trend.unit || ''
  const rawMin = Math.min(...values)
  const rawMax = Math.max(...values)
  const pad = (rawMax - rawMin) * 0.12 || rawMax * 0.05 || 0.5
  const sMin = rawMin - pad
  const sMax = rawMax + pad

  const pts = values.map((v, i) => ({ x: XP[i], y: toY(v, sMin, sMax), v }))
  const path = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ')

  // 3 Y-axis ticks
  const yTicks = [
    { val: rawMax, y: toY(rawMax, sMin, sMax) },
    { val: (rawMax + rawMin) / 2, y: toY((rawMax + rawMin) / 2, sMin, sMax) },
    { val: rawMin, y: toY(rawMin, sMin, sMax) },
  ]

  const handleMove = useCallback((e) => {
    const rect = svgRef.current?.getBoundingClientRect()
    if (!rect) return
    const svgX = ((e.clientX - rect.left) / rect.width) * 220
    let best = 0, bestD = Infinity
    XP.forEach((x, i) => { const d = Math.abs(x - svgX); if (d < bestD) { bestD = d; best = i } })
    setHoverIdx(best)
  }, [])

  const hp = hoverIdx !== null ? pts[hoverIdx] : null

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => { setHovered(false); setHoverIdx(null) }}
      aria-label={`${trend.label} trend: ${trend.badge}`}
      style={{
        background: selected ? COLORS.blueBg : COLORS.surface,
        border: `${selected ? 2 : 1}px solid ${selected ? COLORS.blueMid : hovered ? COLORS.blueFocus : COLORS.border}`,
        borderRadius: 8, padding: '9px 11px', cursor: 'pointer',
        transition: 'all 0.15s ease',
        transform: isActive ? 'translateY(-1px)' : 'none',
        boxShadow: isActive ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
        textAlign: 'left', width: '100%', fontFamily: 'inherit',
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
        <span style={{ fontSize: 10, fontWeight: 500, color: COLORS.text2 }}>{trend.label}</span>
        <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 6, background: bs.bg, color: bs.color, fontWeight: 600 }}>
          {trend.badge}
        </span>
      </div>

      {/* Chart */}
      <svg
        ref={svgRef}
        width="100%" height="100" viewBox="0 0 220 100"
        role="img" aria-label={`${trend.label} chart`}
        style={{ display: 'block', overflow: 'visible' }}
        onMouseMove={handleMove}
        onMouseLeave={() => setHoverIdx(null)}
      >
        <defs>
          <linearGradient id={`g-${trend.id}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={stroke} stopOpacity={0.2} />
            <stop offset="100%" stopColor={stroke} stopOpacity={0} />
          </linearGradient>
        </defs>

        {/* Y gridlines + labels */}
        {yTicks.map((t, i) => (
          <g key={i}>
            <line x1={C.x0} y1={t.y} x2={C.x1} y2={t.y}
              stroke={COLORS.border} strokeWidth={0.5} strokeDasharray="3,3" />
            <text x={C.x0 - 3} y={t.y + 3.5} textAnchor="end"
              fontSize={6.5} fill={COLORS.text3} fontFamily="DM Mono,monospace">
              {fmt(t.val, unit)}
            </text>
          </g>
        ))}

        {/* X axis baseline */}
        <line x1={C.x0} y1={C.y1} x2={C.x1} y2={C.y1}
          stroke={COLORS.border2} strokeWidth={0.8} />

        {/* X labels */}
        {XP.map((x, i) => (
          <text key={i} x={x} y={91} textAnchor="middle"
            fontSize={6.5} fill={COLORS.text3} fontFamily="DM Mono,monospace">
            {XL[i]}
          </text>
        ))}

        {/* Area */}
        <path d={`${path} L${C.x1} ${C.y1} L${C.x0} ${C.y1} Z`}
          fill={`url(#g-${trend.id})`} />

        {/* Line */}
        <path d={path} fill="none" stroke={stroke} strokeWidth={1.6}
          strokeLinecap="round" strokeLinejoin="round" />

        {/* Dots */}
        {pts.map((p, i) => (
          <circle key={i} cx={p.x} cy={p.y} r={1.8}
            fill={stroke} opacity={hoverIdx === i ? 1 : 0.35} />
        ))}

        {/* Hover */}
        {hp && (() => {
          const tipW = 50, tipH = 18
          const tipX = Math.min(Math.max(hp.x - tipW / 2, C.x0), C.x1 - tipW)
          const above = hp.y - tipH - 7
          const tipY = above > C.y0 ? above : hp.y + 7
          return (
            <g>
              <line x1={hp.x} y1={C.y0} x2={hp.x} y2={C.y1}
                stroke={stroke} strokeWidth={0.8} strokeDasharray="2,2" opacity={0.5} />
              <circle cx={hp.x} cy={hp.y} r={3.5} fill={stroke} />
              <circle cx={hp.x} cy={hp.y} r={6.5} fill={stroke} opacity={0.15} />
              <rect x={tipX} y={tipY} width={tipW} height={tipH} rx={4}
                fill={COLORS.header} opacity={0.93} />
              <text x={tipX + tipW / 2} y={tipY + 12} textAnchor="middle"
                fontSize={8} fill="#fff" fontFamily="DM Mono,monospace" fontWeight="500">
                {fmt(hp.v, unit)}
              </text>
            </g>
          )
        })()}
      </svg>
    </button>
  )
}

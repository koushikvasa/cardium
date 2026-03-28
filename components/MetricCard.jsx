'use client'
import { useState, useEffect, useRef } from 'react'
import { LEVEL, COLORS } from '@/lib/constants'

function TrendArrow({ sub, level }) {
  const up = sub.includes('↑') || sub.includes('▲')
  const down = sub.includes('↓') || sub.includes('▼')
  if (!up && !down) return null
  const color = level === 'red' ? COLORS.red : level === 'amber' ? COLORS.amber : COLORS.green
  return (
    <span style={{ fontSize: 9, color, marginLeft: 3, fontWeight: 700 }}>
      {up ? '▲' : '▼'}
    </span>
  )
}

export default function MetricCard({ metric, selected, onClick }) {
  const [hovered, setHovered] = useState(false)
  const [flash, setFlash] = useState(false)
  const prevValueRef = useRef(metric.value)
  const lv = LEVEL[metric.level] || LEVEL.ok

  useEffect(() => {
    if (prevValueRef.current !== metric.value) {
      prevValueRef.current = metric.value
      setFlash(true)
      const t = setTimeout(() => setFlash(false), 700)
      return () => clearTimeout(t)
    }
  }, [metric.value])
  const isActive = selected || hovered
  const accentColor = metric.level === 'red' ? COLORS.red : metric.level === 'amber' ? COLORS.amber : 'transparent'

  return (
    <button
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label={`${metric.label}: ${metric.value}, ${metric.sub}`}
      style={{
        background: selected ? COLORS.blueBg : lv.bg,
        borderTop: `${selected ? 2 : 1}px solid ${selected ? COLORS.blueMid : hovered ? COLORS.blueFocus : lv.border}`,
        borderRight: `${selected ? 2 : 1}px solid ${selected ? COLORS.blueMid : hovered ? COLORS.blueFocus : lv.border}`,
        borderBottom: `${selected ? 2 : 1}px solid ${selected ? COLORS.blueMid : hovered ? COLORS.blueFocus : lv.border}`,
        borderLeft: metric.level !== 'ok' && !selected
          ? `3px solid ${accentColor}`
          : `${selected ? 2 : 1}px solid ${selected ? COLORS.blueMid : hovered ? COLORS.blueFocus : lv.border}`,
        borderRadius: 8,
        padding: '9px 11px',
        cursor: 'pointer',
        transition: 'all 0.15s ease',
        transform: isActive ? 'translateY(-1px)' : 'none',
        boxShadow: isActive ? '0 2px 8px rgba(0,0,0,0.06)' : 'none',
        textAlign: 'left',
        width: '100%',
        fontFamily: 'inherit',
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      <div style={{ fontSize: 9, color: COLORS.text3, fontFamily: 'DM Mono, monospace', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span>{metric.label}</span>
        {metric.level !== 'ok' && (
          <span style={{
            fontSize: 7, fontWeight: 600, padding: '1px 5px', borderRadius: 4,
            background: metric.level === 'red' ? COLORS.red : COLORS.amber,
            color: '#fff', letterSpacing: '0.06em', textTransform: 'uppercase',
          }}>
            {metric.level === 'red' ? 'alert' : 'watch'}
          </span>
        )}
      </div>
      <div style={{ fontSize: 16, fontWeight: 700, lineHeight: 1.2, letterSpacing: -0.3, transition: 'color 0.6s ease', color: flash ? COLORS.blueMid : lv.val }}>
        {metric.value}
      </div>
      <div style={{
        fontSize: 9,
        color: metric.level === 'ok' ? COLORS.text3 : lv.val,
        marginTop: 3,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
        display: 'flex', alignItems: 'center',
      }}>
        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{metric.sub}</span>
        <TrendArrow sub={metric.sub} level={metric.level} />
      </div>
      {/* Hover hint */}
      {hovered && !selected && (
        <div style={{
          position: 'absolute', bottom: 4, right: 7,
          fontSize: 8, color: COLORS.blueMid, opacity: 0.7,
          fontFamily: 'DM Mono, monospace',
        }}>
          analyse →
        </div>
      )}
    </button>
  )
}

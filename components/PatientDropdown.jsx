'use client'
import { useState, useRef, useEffect, useCallback } from 'react'
import { PATIENTS } from '@/data/patients'
import { BADGE_COLORS, DOT_STYLE, COLORS } from '@/lib/constants'

function StatusDot({ level }) {
  return <div style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, ...DOT_STYLE[level] }} />
}

export default function PatientDropdown({ current, onChange }) {
  const [open, setOpen] = useState(false)
  const [focusIdx, setFocusIdx] = useState(current)
  const ref = useRef()
  const itemRefs = useRef([])

  // Close on outside click
  useEffect(() => {
    function handler(e) {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Focus the active item when dropdown opens
  useEffect(() => {
    if (open) {
      setFocusIdx(current)
      setTimeout(() => itemRefs.current[current]?.focus(), 50)
    }
  }, [open, current])

  const handleKeyDown = useCallback((e) => {
    if (!open) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault()
        setOpen(true)
      }
      return
    }

    switch (e.key) {
      case 'Escape':
        e.preventDefault()
        setOpen(false)
        break
      case 'ArrowDown':
        e.preventDefault()
        setFocusIdx(prev => {
          const next = Math.min(prev + 1, PATIENTS.length - 1)
          itemRefs.current[next]?.focus()
          return next
        })
        break
      case 'ArrowUp':
        e.preventDefault()
        setFocusIdx(prev => {
          const next = Math.max(prev - 1, 0)
          itemRefs.current[next]?.focus()
          return next
        })
        break
      case 'Enter':
        e.preventDefault()
        onChange(focusIdx)
        setOpen(false)
        break
    }
  }, [open, focusIdx, onChange])

  const p = PATIENTS[current]

  return (
    <div ref={ref} style={{ position: 'relative' }} onKeyDown={handleKeyDown}>
      <button
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-label={`Select patient, current: ${p.name}`}
        style={{
          display: 'flex', alignItems: 'center', gap: 8,
          padding: '5px 10px', borderRadius: 7,
          border: '1px solid rgba(255,255,255,0.13)',
          background: open ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.07)',
          cursor: 'pointer', transition: 'background 0.15s',
          fontFamily: 'inherit', color: 'inherit',
        }}
      >
        <div>
          <div style={{ fontSize: 9, color: 'rgba(255,255,255,0.4)', lineHeight: 1, textAlign: 'left' }}>Patient</div>
          <div style={{ fontSize: 12, fontWeight: 500, color: '#fff', lineHeight: 1.4 }}>
            {p.name} <span style={{ color: 'rgba(255,255,255,0.3)', fontSize: 10 }}>{open ? '\u25b4' : '\u25be'}</span>
          </div>
        </div>
        <div style={{
          fontSize: 9, fontWeight: 500, padding: '2px 7px', borderRadius: 10,
          background: p.alertLevel === 'ok' ? 'rgba(21,128,61,0.2)' : p.alertLevel === 'amber' ? COLORS.amberBg : COLORS.redBg,
          color: p.alertLevel === 'ok' ? '#86efac' : p.alertLevel === 'amber' ? COLORS.amberText : COLORS.redText
        }}>
          {p.alertCount === 0 ? 'Stable' : `${p.alertCount} alert${p.alertCount > 1 ? 's' : ''}`}
        </div>
      </button>

      {open && (
        <div
          className="dropdown-in"
          role="listbox"
          aria-label="Patient list"
          style={{
            position: 'absolute', top: 44, left: 0,
            background: COLORS.surface, border: `1px solid ${COLORS.border2}`,
            borderRadius: 10, padding: 4, zIndex: 200,
            boxShadow: '0 4px 24px rgba(0,0,0,0.16)', minWidth: 260,
          }}
        >
          {PATIENTS.map((pt, i) => (
            <div
              key={pt.id}
              ref={el => itemRefs.current[i] = el}
              role="option"
              aria-selected={i === current}
              tabIndex={-1}
              onClick={() => { onChange(i); setOpen(false) }}
              style={{
                padding: '8px 10px', borderRadius: 7, cursor: 'pointer',
                display: 'flex', alignItems: 'center', gap: 8,
                background: i === current ? COLORS.blueBg : i === focusIdx ? '#F4F5F7' : 'transparent',
                transition: 'background 0.1s',
                outline: 'none',
              }}
              onMouseEnter={() => setFocusIdx(i)}
            >
              <StatusDot level={pt.alertLevel} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: i === current ? 600 : 500, color: COLORS.text }}>{pt.name}</div>
                <div style={{ fontSize: 10, color: COLORS.text3, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pt.deviceBadge}</div>
              </div>
              <div style={{
                fontSize: 9, fontWeight: 500, padding: '2px 6px', borderRadius: 8,
                background: BADGE_COLORS[pt.alertLevel]?.bg,
                color: BADGE_COLORS[pt.alertLevel]?.color,
              }}>
                {pt.alertCount === 0 ? 'stable' : `${pt.alertCount} alert${pt.alertCount > 1 ? 's' : ''}`}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

'use client'
import { useState, useEffect, useRef } from 'react'
import { PATIENTS } from '@/data/patients'
import { COLORS, DOT_STYLE, PART_METRIC_MAP, PART_CHIPS } from '@/lib/constants'
import PatientDropdown from './PatientDropdown'
import MetricCard from './MetricCard'
import TrendCard from './TrendCard'
import ChatPanel from './ChatPanel'
import dynamic from 'next/dynamic'
const PacemakerModel = dynamic(() => import('./PacemakerModel'), { ssr: false })

function StatusDot({ level }) {
  return <div style={{ width: 8, height: 8, borderRadius: '50%', flexShrink: 0, ...DOT_STYLE[level] }} />
}

// ── Live data helpers ──────────────────────────────────────────────────────

const DRIFT_CFG = {
  rv_imp:    { range: 14,   min: 300,  max: 2500 },
  ra_imp:    { range: 7,    min: 200,  max: 900  },
  lv_imp:    { range: 7,    min: 300,  max: 900  },
  impedance: { range: 7,    min: 400,  max: 900  },
  alp_imp:   { range: 5,    min: 300,  max: 700  },
  vlp_imp:   { range: 5,    min: 300,  max: 700  },
  af:        { range: 0.09, min: 0,    max: 15   },
  biv:       { range: 0.07, min: 85,   max: 100  },
  vp:        { range: 0.09, min: 0,    max: 100  },
  i2i:       { range: 0.07, min: 80,   max: 100  },
  av_sync:   { range: 0.06, min: 80,   max: 100  },
  rwave:     { range: 0.06, min: 3,    max: 20   },
  threshold: { range: 0.01, min: 0.3,  max: 2.0  },
  activity:  { range: 0.09, min: 0,    max: 12   },
  optivol:   { range: 0.4,  min: 0,    max: 59   },
}

function parseLiveMetric(value) {
  if (!value) return null
  if (value.includes('·') || value.includes('yrs') || value.includes('months') ||
      /^[A-Za-z~]/.test(value.trim())) return null
  const v = value.replace(/,/g, '').trim()
  if (v.endsWith(' Ω')) {
    const num = parseFloat(v); if (isNaN(num)) return null
    return { num, fmt: n => n >= 1000 ? `${Math.round(n).toLocaleString('en-US')} Ω` : `${Math.round(n)} Ω` }
  }
  if (v.endsWith('%')) {
    const num = parseFloat(v); if (isNaN(num)) return null
    const dec = (v.split('.')[1]?.replace('%', '') || '').length
    return { num, fmt: n => `${Math.max(0, Math.min(100, n)).toFixed(dec)}%` }
  }
  if (v.includes('/ 60')) {
    const num = parseFloat(v); if (isNaN(num)) return null
    return { num, fmt: n => `${Math.round(Math.max(0, Math.min(60, n)))} / 60` }
  }
  if (v.endsWith(' mV')) {
    const num = parseFloat(v); if (isNaN(num)) return null
    return { num, fmt: n => `${n.toFixed(1)} mV` }
  }
  if (v.endsWith('V') && !v.includes(' ')) {
    const num = parseFloat(v); if (isNaN(num)) return null
    return { num, fmt: n => `${n.toFixed(2)}V` }
  }
  if (v.endsWith(' hrs/day')) {
    const num = parseFloat(v); if (isNaN(num)) return null
    return { num, fmt: n => `${Math.max(0, n).toFixed(1)} hrs/day` }
  }
  return null
}

function fmtClock(date) {
  return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
}

function useWindowWidth() {
  const [w, setW] = useState(1280)
  useEffect(() => {
    setW(window.innerWidth)
    const fn = () => setW(window.innerWidth)
    window.addEventListener('resize', fn)
    return () => window.removeEventListener('resize', fn)
  }, [])
  return w
}

export default function App() {
  const [patientIdx, setPatientIdx] = useState(0)
  const [selectedPart, setSelectedPart] = useState(null)
  const [selectedMetric, setSelectedMetric] = useState(null)
  const [selectedTrend, setSelectedTrend] = useState(null)
  const [panelOpen, setPanelOpen] = useState(false)
  const [triggerCtx, setTriggerCtx] = useState(null)
  const [alertPopover, setAlertPopover] = useState(false)
  const [show3D, setShow3D] = useState(false)
  const [liveTime, setLiveTime] = useState(null)
  const [liveMetrics, setLiveMetrics] = useState([])
  const [isReceiving, setIsReceiving] = useState(false)
  const [txTimestamp, setTxTimestamp] = useState('')
  const alertBadgeRef = useRef()
  const alertTimerRef = useRef()
  const alertFiredRef = useRef(false)
  const liveNumsRef = useRef({})

  const patient = PATIENTS[patientIdx]

  // Responsive breakpoints
  const vw = useWindowWidth()
  const isMobile  = vw <= 480
  const isTabletP = vw > 480 && vw <= 768
  const isTabletL = vw > 768 && vw <= 1024
  const sidebarW  = isTabletL ? 190 : 230
  const bodyIsCol = isMobile || isTabletP
  const metricsCol = isMobile ? 2 : isTabletP || isTabletL ? 2 : 3
  const trendsCol  = isMobile || isTabletP ? '1fr' : '1fr 1fr'
  const isBottomSheet = isMobile || isTabletP

  // Live clock — ticks every second (initialized client-side to avoid hydration mismatch)
  useEffect(() => {
    setLiveTime(new Date())
    setTxTimestamp(fmtClock(new Date()))
    const t = setInterval(() => setLiveTime(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  // Reset everything on patient switch + auto-alert timer
  useEffect(() => {
    setSelectedPart(null); setSelectedMetric(null); setSelectedTrend(null)
    setPanelOpen(false); setTriggerCtx(null); setAlertPopover(false); alertFiredRef.current = false
    clearTimeout(alertTimerRef.current)
    if (patient.alertLevel === 'red') {
      alertTimerRef.current = setTimeout(() => {
        if (!alertFiredRef.current) { alertFiredRef.current = true; fireAlert() }
      }, 10000)
    }
    return () => clearTimeout(alertTimerRef.current)
  }, [patientIdx])

  // Initialize live numeric values on patient switch
  useEffect(() => {
    const nums = {}
    patient.metrics.forEach(m => {
      const p = parseLiveMetric(m.value)
      if (p) nums[m.id] = p.num
    })
    liveNumsRef.current = nums
    setLiveMetrics([...patient.metrics])
    setIsReceiving(false)
  }, [patientIdx])

  // Metric drift (A) + periodic transmission pulse (B)
  useEffect(() => {
    function applyDrift(multiplier = 1) {
      setLiveMetrics(patient.metrics.map(m => {
        const cfg = DRIFT_CFG[m.id]
        const cur = liveNumsRef.current[m.id]
        if (!cfg || cur === undefined) return m
        const parsed = parseLiveMetric(m.value)
        if (!parsed) return m
        const delta = (Math.random() - 0.5) * 2 * cfg.range * multiplier
        const newNum = Math.max(cfg.min, Math.min(cfg.max, cur + delta))
        liveNumsRef.current[m.id] = newNum
        return { ...m, value: parsed.fmt(newNum) }
      }))
    }

    let driftTimer, txTimer

    function scheduleDrift() {
      const delay = 4000 + Math.random() * 4000
      driftTimer = setTimeout(() => { applyDrift(); scheduleDrift() }, delay)
    }

    function scheduleTx() {
      txTimer = setTimeout(() => {
        setIsReceiving(true)
        setTxTimestamp(fmtClock(new Date()))
        applyDrift(2.5)
        setTimeout(() => setIsReceiving(false), 2500)
        scheduleTx()
      }, 45000)
    }

    scheduleDrift()
    scheduleTx()
    return () => { clearTimeout(driftTimer); clearTimeout(txTimer) }
  }, [patientIdx])

  function fireAlert() {
    const alertMetric = patient.metrics.find(m => m.level === 'red')
    openPanel({
      key: 'auto-alert-' + Date.now(),
      title: '⚠ Critical Alert',
      context: alertMetric ? `${alertMetric.label}: ${alertMetric.value} — threshold breached` : 'Critical threshold breached',
      color: COLORS.red, isAlert: true,
      question: `CRITICAL ALERT: ${alertMetric?.label} is ${alertMetric?.value} (${alertMetric?.sub}). What does this mean clinically and what immediate actions are required for ${patient.name}?`,
      chips: ['Is this an emergency?', 'Schedule urgent appt', 'Draft patient message', 'What caused this?'],
    })
  }

  function openPanel(ctx) { setTriggerCtx(ctx); setPanelOpen(true) }
  function clearSel() { setSelectedPart(null); setSelectedMetric(null); setSelectedTrend(null) }

  function openForPart(partId) {
    clearSel(); setSelectedPart(partId)
    const ctx = patient.aiContext?.[partId]
    if (!ctx) return
    openPanel({
      key: partId + '-' + patient.id,
      title: ctx.title, context: ctx.context, color: ctx.color || COLORS.blueMid, isAlert: ctx.isAlert || false,
      question: `Analyse the ${ctx.title} for ${patient.name}. Context: ${ctx.context}. Provide a concise clinical assessment and any recommended actions.`,
      chips: PART_CHIPS[partId] || ['Clinical significance?', 'Actions required?', 'Compare to normal?'],
    })
  }

  function openForMetric(metric) {
    clearSel(); setSelectedMetric(metric.id)
    openPanel({
      key: metric.id + '-' + patient.id,
      title: metric.label + (metric.level === 'red' ? ' ⚠' : ''),
      context: `${metric.label}: ${metric.value} (${metric.sub})`,
      color: metric.level === 'red' ? COLORS.red : metric.level === 'amber' ? COLORS.amber : COLORS.blueMid,
      isAlert: metric.level === 'red',
      question: `Explain what ${metric.label} at ${metric.value} (${metric.sub}) means clinically for ${patient.name}. Is any action required?`,
      chips: metric.level === 'red'
        ? ['Immediate actions?', 'Is this emergency?', 'Draft urgent note', 'Schedule procedure?']
        : metric.level === 'amber'
        ? ['How urgent?', 'Watch or act?', 'Contributing factors?', 'Treatment options?']
        : ['Clinical significance?', 'Within normal range?', 'Trend analysis?', 'Compare to average?'],
    })
  }

  function openForTrend(trend) {
    clearSel(); setSelectedTrend(trend.id)
    openPanel({
      key: trend.id + '-' + patient.id,
      title: trend.label + ' trend',
      context: `90-day trend · ${trend.badge}`,
      color: trend.badgeLevel === 'red' ? COLORS.red : trend.badgeLevel === 'amber' ? COLORS.amber : COLORS.green,
      isAlert: false,
      question: `Analyse the 90-day ${trend.label} trend for ${patient.name}. The trend shows: ${trend.badge}. What does this pattern mean clinically?`,
      chips: ['When did this start?', 'Project forward?', 'Contributing factors?', 'Treatment options?'],
    })
  }

  function openGeneral() {
    clearSel()
    openPanel({
      key: 'general-' + patient.id,
      title: 'AI Analysis',
      context: `${patient.name} · ${patient.deviceBadge} · ${patient.alertCount} alert${patient.alertCount !== 1 ? 's' : ''}`,
      color: COLORS.blueMid, isAlert: false,
      question: `Provide a concise clinical summary of today's transmission for ${patient.name}. What are the key findings, their significance, and what actions are needed today?`,
      chips: ['Priority actions today?', 'Draft patient message', 'Compare to last month', 'Clinical note draft'],
    })
  }

  return (
    <div style={{ height: '100vh', display: 'flex', flexDirection: 'column', background: COLORS.bg, fontFamily: 'DM Sans, sans-serif' }}>

      {/* ── TOP BAR ── */}
      <header style={{ background: COLORS.header, height: 50, display: 'flex', alignItems: 'center', padding: isMobile ? '0 12px' : '0 16px', gap: isMobile ? 8 : 12, flexShrink: 0, zIndex: 50 }}>
        <span style={{ fontSize: 17, fontWeight: 700, color: '#fff', letterSpacing: -0.4 }}>
          Car<span style={{ color: COLORS.blueLight }}>dium</span>
        </span>
        <div style={{ width: 1, height: 22, background: 'rgba(255,255,255,0.12)' }} />
        <PatientDropdown current={patientIdx} onChange={i => setPatientIdx(i)} />
        <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: isMobile ? 6 : 10 }}>
          {/* Clock — hidden on mobile */}
          {!isMobile && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
              <div style={{
                width: 6, height: 6, borderRadius: '50%', flexShrink: 0,
                background: '#4ADE80', boxShadow: '0 0 6px #4ADE80',
                animation: isReceiving ? 'pulse-amber 0.4s ease-in-out infinite' : 'none',
              }} />
              <div>
                <div style={{ fontSize: 10, fontWeight: 500, color: isReceiving ? '#4ADE80' : 'rgba(255,255,255,0.75)', fontFamily: 'DM Mono, monospace', letterSpacing: '0.02em', lineHeight: 1.2 }}>
                  {isReceiving ? 'RECEIVING...' : liveTime ? fmtClock(liveTime) : '--:--:--'}
                </div>
                <div style={{ fontSize: 8, color: 'rgba(255,255,255,0.3)', fontFamily: 'DM Mono, monospace', lineHeight: 1.2 }}>
                  {txTimestamp ? `Last TX ${txTimestamp}` : ''}
                </div>
              </div>
            </div>
          )}
          {/* Alert badge — clickable popover trigger */}
          <div style={{ position: 'relative' }} ref={alertBadgeRef}>
            <button
              onClick={() => setAlertPopover(o => !o)}
              style={{
                fontSize: 10, fontWeight: 500, padding: '3px 9px', borderRadius: 10,
                background: patient.alertLevel === 'ok' ? 'rgba(74,222,128,0.12)' : patient.alertLevel === 'amber' ? 'rgba(180,83,9,0.2)' : 'rgba(185,28,28,0.2)',
                color: patient.alertLevel === 'ok' ? '#4ADE80' : patient.alertLevel === 'amber' ? '#FCD34D' : '#FCA5A5',
                border: `1px solid ${patient.alertLevel === 'ok' ? 'rgba(74,222,128,0.2)' : patient.alertLevel === 'amber' ? 'rgba(253,211,77,0.2)' : 'rgba(252,165,165,0.2)'}`,
                cursor: patient.alertCount > 0 ? 'pointer' : 'default',
                fontFamily: 'inherit', transition: 'all 0.15s',
                outline: alertPopover ? `2px solid rgba(255,255,255,0.2)` : 'none',
              }}
            >
              {patient.alertCount === 0 ? '✓ Stable' : `${patient.alertCount} alert${patient.alertCount > 1 ? 's' : ''} ▾`}
            </button>

            {/* Popover */}
            {alertPopover && patient.alertCount > 0 && (
              <div
                className="dropdown-in"
                style={{
                  position: 'absolute', top: 34, right: 0,
                  background: COLORS.surface, border: `1px solid ${COLORS.border2}`,
                  borderRadius: 12, padding: 12, zIndex: 200,
                  boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
                  minWidth: 280,
                }}
                onMouseLeave={() => setAlertPopover(false)}
              >
                {/* Header */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, marginBottom: 10 }}>
                  <div style={{
                    width: 7, height: 7, borderRadius: '50%', flexShrink: 0,
                    background: patient.alertLevel === 'red' ? COLORS.redGlow : COLORS.amber,
                    boxShadow: `0 0 6px ${patient.alertLevel === 'red' ? COLORS.redGlow : COLORS.amber}`,
                    animation: `pulse-${patient.alertLevel === 'red' ? 'red' : 'amber'} 1.5s ease-in-out infinite`,
                  }} />
                  <span style={{ fontSize: 11, fontWeight: 600, color: COLORS.text }}>
                    {patient.alertCount} active finding{patient.alertCount > 1 ? 's' : ''}
                  </span>
                  <span style={{ marginLeft: 'auto', fontSize: 9, color: COLORS.text3, fontFamily: 'DM Mono, monospace' }}>
                    {patient.txTime}
                  </span>
                </div>

                {/* Flagged metrics */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 10 }}>
                  {patient.metrics.filter(m => m.level !== 'ok').map(m => (
                    <button
                      key={m.id}
                      onClick={() => { setAlertPopover(false); openForMetric(m) }}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        padding: '7px 10px', borderRadius: 8, cursor: 'pointer',
                        background: m.level === 'red' ? COLORS.redBg : COLORS.amberBg,
                        border: `1px solid ${m.level === 'red' ? '#FECACA' : '#FDE68A'}`,
                        fontFamily: 'inherit', textAlign: 'left', width: '100%',
                        transition: 'opacity 0.1s',
                      }}
                      onMouseEnter={e => e.currentTarget.style.opacity = '0.8'}
                      onMouseLeave={e => e.currentTarget.style.opacity = '1'}
                    >
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 600, color: m.level === 'red' ? COLORS.red : COLORS.amber }}>
                          {m.label}
                        </div>
                        <div style={{ fontSize: 9, color: COLORS.text2, marginTop: 1 }}>{m.value} · {m.sub}</div>
                      </div>
                      <span style={{
                        fontSize: 8, fontWeight: 600, padding: '2px 6px', borderRadius: 5,
                        background: m.level === 'red' ? COLORS.red : COLORS.amber,
                        color: '#fff', textTransform: 'uppercase', letterSpacing: '0.04em',
                      }}>
                        {m.level === 'red' ? 'critical' : 'watch'}
                      </span>
                    </button>
                  ))}
                </div>

                {/* Analyse CTA */}
                <button
                  onClick={() => { setAlertPopover(false); openGeneral() }}
                  style={{
                    width: '100%', padding: '8px 0', borderRadius: 8,
                    background: COLORS.blueMid, color: '#fff',
                    border: 'none', fontSize: 11, fontWeight: 500,
                    cursor: 'pointer', fontFamily: 'inherit',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = COLORS.blue}
                  onMouseLeave={e => e.currentTarget.style.background = COLORS.blueMid}
                >
                  Analyse with AI →
                </button>
              </div>
            )}
          </div>
          {/* Ask AI + DR — hidden on mobile */}
          {!isMobile && (
            <>
              <div style={{ width: 1, height: 20, background: 'rgba(255,255,255,0.12)' }} />
              <button
                onClick={openGeneral}
                disabled={panelOpen}
                style={{
                  display: 'flex', alignItems: 'center', gap: 6,
                  padding: '5px 12px', borderRadius: 8,
                  background: panelOpen ? 'rgba(255,255,255,0.05)' : 'rgba(37,99,235,0.75)',
                  border: '1px solid rgba(255,255,255,0.15)',
                  color: panelOpen ? 'rgba(255,255,255,0.3)' : '#fff',
                  fontSize: 11, fontWeight: 500, cursor: panelOpen ? 'default' : 'pointer',
                  fontFamily: 'inherit', transition: 'all 0.15s',
                }}
                onMouseEnter={e => { if (!panelOpen) e.currentTarget.style.background = 'rgba(37,99,235,0.95)' }}
                onMouseLeave={e => { if (!panelOpen) e.currentTarget.style.background = 'rgba(37,99,235,0.75)' }}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                Ask AI
              </button>
              <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'rgba(255,255,255,0.1)', border: '1px solid rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.8)' }}>DR</div>
            </>
          )}
        </div>
      </header>

      {/* ── BODY ── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: bodyIsCol ? 'column' : 'row', overflow: 'hidden', position: 'relative' }}>

        {/* ── 3D SIDEBAR / STRIP ── */}
        {/* Desktop & iPad landscape: vertical sidebar | iPad portrait: horizontal strip | Mobile: collapsible strip */}
        {(!isMobile || show3D) && (
          <aside style={{
            width: bodyIsCol ? '100%' : sidebarW,
            height: isTabletP ? 200 : isMobile ? 200 : undefined,
            flexShrink: 0,
            background: COLORS.modelBg,
            display: 'flex',
            flexDirection: bodyIsCol ? 'row' : 'column',
            borderRight: bodyIsCol ? 'none' : '1px solid rgba(255,255,255,0.07)',
            borderBottom: bodyIsCol ? '1px solid rgba(255,255,255,0.07)' : 'none',
          }}>
            {/* Canvas */}
            <div style={{ flex: bodyIsCol ? 'none' : 1, width: bodyIsCol ? 180 : '100%', minHeight: 0, minWidth: 0 }}>
              <PacemakerModel patient={patient} selectedPart={selectedPart} onSelect={openForPart} />
            </div>
            {/* Info: header + legend */}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0, overflow: 'hidden' }}>
              {/* Header */}
              <div style={{ padding: bodyIsCol ? '8px 12px' : '9px 14px', borderBottom: '1px solid rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                <span style={{ fontSize: 10, color: 'rgba(255,255,255,0.45)', fontFamily: 'DM Mono, monospace', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                  3D Model
                </span>
                <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 6, background: 'rgba(96,165,250,0.12)', color: COLORS.blueLight, border: '1px solid rgba(96,165,250,0.15)' }}>
                  {patient.deviceBadge}
                </span>
                {isMobile && (
                  <button onClick={() => setShow3D(false)} style={{ marginLeft: 'auto', background: 'none', border: 'none', color: 'rgba(255,255,255,0.4)', fontSize: 14, cursor: 'pointer', lineHeight: 1 }}>✕</button>
                )}
              </div>
              {/* Parts legend */}
              <div style={{ padding: '8px 12px', flex: 1, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 6 }}>
                <span style={{ fontSize: 8, color: 'rgba(255,255,255,0.2)', fontFamily: 'DM Mono, monospace', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 2 }}>
                  drag · hover · click to analyse
                </span>
                {patient.parts.map(partId => {
                  const ctx = patient.aiContext?.[partId]
                  const relM = patient.metrics.find(m => m.id === PART_METRIC_MAP[partId])
                  const dotLevel = ctx?.isAlert ? 'red' : relM?.level === 'amber' ? 'amber' : 'ok'
                  return (
                    <button key={partId} onClick={() => openForPart(partId)}
                      style={{ display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', background: 'none', border: 'none', padding: 0, fontFamily: 'inherit' }}>
                      <StatusDot level={dotLevel} />
                      <span style={{ fontSize: 9, color: 'rgba(255,255,255,0.35)', transition: 'color 0.15s' }}
                        onMouseEnter={e => e.currentTarget.style.color = 'rgba(255,255,255,0.75)'}
                        onMouseLeave={e => e.currentTarget.style.color = 'rgba(255,255,255,0.35)'}
                      >
                        {ctx?.title || partId.replace(/_/g, ' ')}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </aside>
        )}

        {/* ── MAIN COLUMN ── */}
        <main style={{ flex: 1, overflowY: 'auto', padding: isMobile ? 10 : 14, display: 'flex', flexDirection: 'column', gap: isMobile ? 10 : 12, minWidth: 0 }}>

          {/* Mobile 3D toggle */}
          {isMobile && !show3D && (
            <button onClick={() => setShow3D(true)} style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px',
              background: COLORS.modelBg, border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: 10, cursor: 'pointer', fontFamily: 'inherit', color: 'rgba(255,255,255,0.6)',
              fontSize: 11, fontWeight: 500,
            }}>
              <span style={{ fontSize: 14 }}>⬡</span> View 3D Model · {patient.deviceBadge}
            </button>
          )}

          {/* Patient strip */}
          <section style={{ background: COLORS.surface, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{
              width: 44, height: 44, borderRadius: '50%',
              background: patient.alertLevel === 'red' ? '#FEE2E2' : patient.alertLevel === 'amber' ? '#FEF3C7' : COLORS.blueBg,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: 14, fontWeight: 700,
              color: patient.alertLevel === 'red' ? COLORS.red : patient.alertLevel === 'amber' ? COLORS.amber : COLORS.blue,
              flexShrink: 0, border: `2px solid ${patient.alertLevel === 'red' ? '#FECACA' : patient.alertLevel === 'amber' ? '#FDE68A' : '#DBEAFE'}`,
            }}>
              {patient.initials}
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: COLORS.text, display: 'flex', alignItems: 'baseline', gap: 6 }}>
                {patient.name}
                <span style={{ fontSize: 10, color: COLORS.text3, fontWeight: 400 }}>{patient.age}y · {patient.sex}</span>
              </div>
              <div style={{ fontSize: 10, color: COLORS.text2, marginTop: 1, fontFamily: 'DM Mono, monospace' }}>
                MRN {patient.mrn} · {patient.indication}
              </div>
              <div style={{ display: 'flex', gap: 4, marginTop: 5, flexWrap: 'wrap' }}>
                {patient.tags.map((tag, i) => (
                  <span key={i} style={{ fontSize: 9, padding: '2px 7px', borderRadius: 8, fontWeight: 500, background: tag.bg, color: tag.color }}>
                    {tag.text}
                  </span>
                ))}
              </div>
            </div>
            <button
              onClick={openGeneral}
              title="AI Analysis"
              style={{
                textAlign: 'right', flexShrink: 0, cursor: 'pointer',
                background: 'none', border: 'none', padding: '4px 6px',
                borderRadius: 8, fontFamily: 'inherit',
                transition: 'background 0.15s',
              }}
              onMouseEnter={e => e.currentTarget.style.background = COLORS.blueBg}
              onMouseLeave={e => e.currentTarget.style.background = 'none'}
            >
              {isMobile ? (
                /* Compact badge on mobile */
                <span style={{
                  fontSize: 10, fontWeight: 600, padding: '3px 8px', borderRadius: 8,
                  background: patient.alertLevel === 'ok' ? '#DCFCE7' : patient.alertLevel === 'amber' ? '#FEF3C7' : '#FEE2E2',
                  color: patient.alertLevel === 'ok' ? COLORS.green : patient.alertLevel === 'amber' ? COLORS.amber : COLORS.red,
                }}>
                  {patient.alertCount === 0 ? '✓' : `${patient.alertCount} alert${patient.alertCount > 1 ? 's' : ''}`}
                </span>
              ) : (
                /* Large number on desktop */
                <>
                  <div style={{ fontSize: 26, fontWeight: 700, color: patient.alertLevel === 'ok' ? COLORS.green : patient.alertLevel === 'amber' ? COLORS.amber : COLORS.red, lineHeight: 1 }}>
                    {patient.alertCount}
                  </div>
                  <div style={{ fontSize: 9, color: COLORS.text3 }}>
                    {patient.alertCount === 0 ? 'stable' : `alert${patient.alertCount > 1 ? 's' : ''}`}
                  </div>
                </>
              )}
            </button>
          </section>

          {/* Metrics */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 10, fontWeight: 500, color: COLORS.text3, textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'DM Mono, monospace' }}>
              {isMobile ? 'Live metrics' : `Live metrics · ${txTimestamp || patient.txTime}`}
            </span>
            {(() => {
              const redCount = patient.metrics.filter(m => m.level === 'red').length
              const amberCount = patient.metrics.filter(m => m.level === 'amber').length
              return (
                <>
                  {redCount > 0 && <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 6, background: COLORS.redBg, color: COLORS.red, fontWeight: 600 }}>{redCount} critical</span>}
                  {amberCount > 0 && <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 6, background: COLORS.amberBg, color: COLORS.amber, fontWeight: 600 }}>{amberCount} watch</span>}
                </>
              )
            })()}
            <button
              onClick={() => {
                const flagged = patient.metrics.filter(m => m.level !== 'ok')
                openPanel({
                  key: 'metrics-' + patient.id,
                  title: 'Metrics Analysis',
                  context: `${patient.metrics.length} metrics · ${patient.alertCount} flagged`,
                  color: patient.alertLevel === 'red' ? COLORS.red : patient.alertLevel === 'amber' ? COLORS.amber : COLORS.blueMid,
                  isAlert: patient.alertLevel === 'red',
                  question: `Summarise all ${patient.metrics.length} transmission metrics for ${patient.name}. Focus on the ${flagged.length > 0 ? flagged.map(m => m.label).join(', ') : 'key findings'} and what clinical action, if any, is needed today.`,
                  chips: ['Priority action today?', 'Any urgent findings?', 'Compare to last month', 'Draft clinical note'],
                })
              }}
              style={{
                marginLeft: 'auto', fontSize: 9, padding: '2px 8px', borderRadius: 6,
                border: `1px solid ${COLORS.border}`, background: 'none',
                color: COLORS.text3, cursor: 'pointer', fontFamily: 'inherit',
                transition: 'all 0.12s', display: isMobile ? 'none' : undefined,
              }}
              onMouseEnter={e => { e.currentTarget.style.background = COLORS.blueBg; e.currentTarget.style.borderColor = COLORS.blueFocus; e.currentTarget.style.color = COLORS.blueMid }}
              onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.borderColor = COLORS.border; e.currentTarget.style.color = COLORS.text3 }}
            >
              Ask AI
            </button>
          </div>
          <div className="metrics-grid" style={{ display: 'grid', gridTemplateColumns: `repeat(${metricsCol}, 1fr)`, gap: 7 }}>
            {liveMetrics.map(m => (
              <MetricCard key={m.id} metric={m} selected={selectedMetric === m.id} onClick={() => openForMetric(m)} />
            ))}
          </div>

          {/* Trends */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 10, fontWeight: 500, color: COLORS.text3, textTransform: 'uppercase', letterSpacing: '0.05em', fontFamily: 'DM Mono, monospace' }}>
              90-day trends
            </span>
            {patient.trends.filter(t => t.badgeLevel !== 'ok').length > 0 && (
              <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 6, background: '#F4F5F7', color: COLORS.text3, fontWeight: 500 }}>
                {patient.trends.filter(t => t.badgeLevel !== 'ok').length} trending
              </span>
            )}
            <button
              onClick={() => {
                const watchTrends = patient.trends.filter(t => t.badgeLevel !== 'ok')
                openPanel({
                  key: 'trends-' + patient.id,
                  title: '90-day Trend Analysis',
                  context: `${patient.trends.length} trends · ${watchTrends.length} watching`,
                  color: watchTrends.some(t => t.badgeLevel === 'red') ? COLORS.red : watchTrends.length > 0 ? COLORS.amber : COLORS.green,
                  isAlert: false,
                  question: `Analyse the 90-day trends for ${patient.name}. The trends show: ${patient.trends.map(t => `${t.label} (${t.badge})`).join(', ')}. What do these patterns mean clinically and is there anything concerning in the trajectory?`,
                  chips: ['Which trend is most concerning?', 'Project forward 90 days', 'What changed recently?', 'Contributing factors?'],
                })
              }}
              style={{
                marginLeft: 'auto', fontSize: 9, padding: '2px 8px', borderRadius: 6,
                border: `1px solid ${COLORS.border}`, background: 'none',
                color: COLORS.text3, cursor: 'pointer', fontFamily: 'inherit',
                transition: 'all 0.12s', display: isMobile ? 'none' : undefined,
              }}
              onMouseEnter={e => { e.currentTarget.style.background = COLORS.blueBg; e.currentTarget.style.borderColor = COLORS.blueFocus; e.currentTarget.style.color = COLORS.blueMid }}
              onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.borderColor = COLORS.border; e.currentTarget.style.color = COLORS.text3 }}
            >
              Ask AI
            </button>
          </div>
          <div className="trends-grid" style={{ display: 'grid', gridTemplateColumns: trendsCol, gap: 7 }}>
            {patient.trends.map(t => (
              <TrendCard key={t.id} trend={t} selected={selectedTrend === t.id} onClick={() => openForTrend(t)} />
            ))}
          </div>

          <div style={{ height: isBottomSheet && panelOpen ? '58vh' : 16 }} />
        </main>

        {/* ── CHAT PANEL ── */}
        {panelOpen && (
          <ChatPanel patient={patient} open={panelOpen} onClose={() => { setPanelOpen(false); clearSel() }} triggerContext={triggerCtx} isBottomSheet={isBottomSheet} />
        )}

      </div>
    </div>
  )
}

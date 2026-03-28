'use client'
import { useState, useRef, useEffect, useCallback } from 'react'
import { COLORS } from '@/lib/constants'

function buildSystemPrompt(patient) {
  const alertMetrics = patient.metrics.filter(m => m.level !== 'ok')
  const isAlert = patient.alertLevel === 'red'

  return `You are Cardium AI, an embedded clinical decision-support tool inside a cardiac device monitoring dashboard.

PATIENT: ${patient.name}, ${patient.age}yr ${patient.sex}, MRN ${patient.mrn}
DEVICE: ${patient.device} — ${patient.deviceBadge}
INDICATION: ${patient.indication} (implanted ${patient.implantYear})
ACTIVE ALERTS: ${patient.alertCount}${alertMetrics.length ? '\nFLAGGED METRICS:\n' + alertMetrics.map(m => `  ${m.label}: ${m.value} (${m.sub}) — ${m.level.toUpperCase()}`).join('\n') : ''}
ALL METRICS:\n${patient.metrics.map(m => `  ${m.label}: ${m.value} (${m.sub})`).join('\n')}

RESPONSE RULES — follow these exactly, every single reply:
1. PLAIN TEXT ONLY. No markdown. No asterisks. No bold. No headers. No bullet points. No numbered lists. No dashes as list markers.
2. LENGTH: ${isAlert ? 'Max 3 sentences for alerts. Max 5 sentences if the clinician asks for detail.' : 'Max 2 sentences for stable findings. Max 4 sentences if asked for detail.'}
3. VOICE: Speak like a senior cardiologist giving a quick verbal update to a colleague — direct, specific, confident. Reference exact values (e.g. impedance at 1,840\u03a9, not "elevated impedance").
4. NEVER use phrases like "Key Findings:", "Summary:", "Actions Needed:", "Clinical Significance:" or any section headers.
5. NEVER start with the patient name or "Based on the transmission".
6. For alerts: lead with the clinical concern, then the number, then the recommendation — all in one or two sentences.
7. End with one short sentence on recommended action only if action is genuinely needed. Otherwise stop.
8. Clinician makes all final decisions — say so only if directly asked, not in every reply.`
}

function cleanResponse(text) {
  return text
    .replace(/\*\*(.*?)\*\*/g, '$1')
    .replace(/\*(.*?)\*/g, '$1')
    .replace(/#{1,6}\s*/g, '')
    .replace(/^[-*+]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function TypingIndicator() {
  return (
    <div style={{ display: 'flex', gap: 4, padding: '10px 12px', alignSelf: 'flex-start' }}>
      {[0, 1, 2].map(i => (
        <div key={i} style={{
          width: 6, height: 6, borderRadius: '50%', background: COLORS.text3,
          animation: `tdot 1s ease-in-out infinite ${i * 0.2}s`
        }} />
      ))}
    </div>
  )
}

function Message({ msg }) {
  const isUser = msg.role === 'user'
  const isSystem = msg.role === 'system'
  return (
    <div className="msg-in" style={{
      alignSelf: isUser ? 'flex-end' : isSystem ? 'stretch' : 'flex-start',
      maxWidth: isSystem ? '100%' : '92%',
    }}>
      <div style={{
        fontSize: 12, lineHeight: 1.6, padding: '8px 11px', borderRadius: 9,
        background: isUser ? COLORS.blueBg : isSystem ? COLORS.redBg : '#F4F5F7',
        color: isUser ? COLORS.blueText : isSystem ? COLORS.redText : COLORS.text,
        borderLeft: isSystem ? `3px solid ${COLORS.red}` : isUser ? 'none' : `2px solid ${COLORS.blueMid}`,
        borderBottomLeftRadius: !isUser && !isSystem ? 2 : 9,
        borderBottomRightRadius: isUser ? 2 : 9,
        whiteSpace: 'pre-wrap',
      }}>
        {msg.content}
      </div>
      {msg.time && (
        <div style={{ fontSize: 9, color: COLORS.text3, marginTop: 2, fontFamily: 'DM Mono, monospace', textAlign: isUser ? 'right' : 'left' }}>
          {msg.time}
        </div>
      )}
    </div>
  )
}

export default function ChatPanel({ patient, open, onClose, triggerContext, isBottomSheet = false }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [userScrolled, setUserScrolled] = useState(false)
  const [panelWidth, setPanelWidth] = useState(290)
  const [isDragging, setIsDragging] = useState(false)
  const msgsRef = useRef()
  const inputRef = useRef()
  const msgsEndRef = useRef()
  const dragStartX = useRef(0)
  const dragStartWidth = useRef(0)

  useEffect(() => {
    function onMouseMove(e) {
      const delta = dragStartX.current - e.clientX
      const newWidth = Math.min(560, Math.max(240, dragStartWidth.current + delta))
      setPanelWidth(newWidth)
    }
    function onMouseUp() {
      setIsDragging(false)
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
      document.body.style.cursor = ''
      document.body.style.userSelect = ''
    }
    if (isDragging) {
      document.addEventListener('mousemove', onMouseMove)
      document.addEventListener('mouseup', onMouseUp)
      document.body.style.cursor = 'col-resize'
      document.body.style.userSelect = 'none'
    }
    return () => {
      document.removeEventListener('mousemove', onMouseMove)
      document.removeEventListener('mouseup', onMouseUp)
    }
  }, [isDragging])

  function startDrag(e) {
    dragStartX.current = e.clientX
    dragStartWidth.current = panelWidth
    setIsDragging(true)
  }

  useEffect(() => {
    if (!open || !triggerContext) return
    const controller = new AbortController()
    const ctx = triggerContext
    setMessages([{ role: 'system', content: `Context: ${ctx.context}`, time: now() }])
    setUserScrolled(false)
    askAI(ctx.question || `Analyse the ${ctx.context} for this patient.`, true, controller.signal)
    return () => controller.abort()
  }, [open, triggerContext?.key])

  useEffect(() => {
    setMessages([])
    setInput('')
    setUserScrolled(false)
  }, [patient.id])

  // Smart scroll: only auto-scroll if user hasn't scrolled up
  useEffect(() => {
    if (!userScrolled && msgsEndRef.current) {
      msgsEndRef.current.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages, loading, userScrolled])

  const handleScroll = useCallback(() => {
    if (!msgsRef.current) return
    const { scrollTop, scrollHeight, clientHeight } = msgsRef.current
    // If user scrolled more than 60px from bottom, they're reading history
    setUserScrolled(scrollHeight - scrollTop - clientHeight > 60)
  }, [])

  useEffect(() => {
    if (open && inputRef.current) setTimeout(() => inputRef.current.focus(), 200)
  }, [open])

  function now() {
    return new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
  }

  async function askAI(question, silent = false, signal = null) {
    if (!silent) {
      setMessages(prev => [...prev, { role: 'user', content: question, time: now() }])
    }
    setLoading(true)
    setUserScrolled(false)

    const history = messages
      .filter(m => m.role === 'user' || m.role === 'assistant')
      .map(m => ({ role: m.role, content: m.content }))

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemPrompt: buildSystemPrompt(patient),
          messages: [...history, { role: 'user', content: question }]
        }),
        signal,
      })
      if (signal?.aborted) return
      const data = await response.json()
      const text = cleanResponse(data.text || 'Unable to get response.')
      setMessages(prev => [...prev, { role: 'assistant', content: text, time: now() }])
    } catch (e) {
      if (e?.name === 'AbortError') return
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: `I couldn't connect to the AI service right now.\n\nFor this demo: ${triggerContext?.fallback || 'Ask me about any metric in this transmission.'}`,
        time: now()
      }])
    }
    setLoading(false)
  }

  function send() {
    const q = input.trim()
    if (!q || loading) return
    setInput('')
    askAI(q)
  }

  function handleAction(action) {
    askAI(`The clinician wants to "${action}" for ${patient.name}. Draft the appropriate communication or next steps.`)
  }

  const chips = triggerContext?.chips || [
    'What are the priority actions today?',
    'Draft a patient message',
    'Compare to last month',
    'What is the stroke risk?',
  ]

  const indicatorColor = triggerContext?.color || COLORS.blueMid
  const isAlert = triggerContext?.isAlert

  if (!open) return null

  const panelStyle = isBottomSheet
    ? {
        position: 'fixed', bottom: 0, left: 0, right: 0,
        width: '100%', height: '55vh',
        borderTop: `1px solid ${COLORS.border}`,
        borderRadius: '16px 16px 0 0',
        zIndex: 100,
        background: COLORS.surface,
        display: 'flex', flexDirection: 'column',
        overflow: 'hidden',
        boxShadow: '0 -8px 40px rgba(0,0,0,0.18)',
      }
    : {
        width: panelWidth, flexShrink: 0,
        borderLeft: `1px solid ${COLORS.border}`,
        position: 'relative',
        background: COLORS.surface,
        display: 'flex', flexDirection: 'column',
        height: '100%', overflow: 'hidden',
      }

  return (
    <div className="panel-in chat-panel" style={panelStyle}>
      {/* Drag handle — side panels only */}
      {!isBottomSheet && (
        <div
          onMouseDown={startDrag}
          title="Drag to resize"
          style={{
            position: 'absolute', left: 0, top: 0, bottom: 0, width: 5,
            cursor: 'col-resize', zIndex: 20,
            background: isDragging ? COLORS.blueMid : 'transparent',
            transition: 'background 0.15s',
          }}
          onMouseEnter={e => { if (!isDragging) e.currentTarget.style.background = COLORS.blueFocus }}
          onMouseLeave={e => { if (!isDragging) e.currentTarget.style.background = 'transparent' }}
        />
      )}
      {/* Bottom sheet pull indicator */}
      {isBottomSheet && (
        <div style={{ display: 'flex', justifyContent: 'center', padding: '8px 0 4px' }}>
          <div style={{ width: 36, height: 4, borderRadius: 2, background: COLORS.border2 }} />
        </div>
      )}

      {/* Header */}
      <div style={{
        padding: '10px 14px', borderBottom: `1px solid ${COLORS.border}`,
        display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0,
        background: isAlert ? '#FFF8F8' : COLORS.surface,
      }}>
        <div style={{
          width: 9, height: 9, borderRadius: '50%',
          background: indicatorColor, flexShrink: 0,
          boxShadow: isAlert ? `0 0 8px ${indicatorColor}` : 'none',
          ...(isAlert ? { animation: 'pulse-red 1.5s ease-in-out infinite' } : {})
        }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: COLORS.text, flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {triggerContext?.title || 'AI Analysis'}
        </span>
        <button
          onClick={onClose}
          aria-label="Close panel"
          style={{
            fontSize: 11, color: COLORS.text3, cursor: 'pointer', padding: '2px 8px',
            border: `1px solid ${COLORS.border}`, borderRadius: 5, background: 'none',
            transition: 'all 0.1s', fontFamily: 'inherit',
          }}
          onMouseEnter={e => { e.currentTarget.style.background = '#F4F5F7'; e.currentTarget.style.color = COLORS.text }}
          onMouseLeave={e => { e.currentTarget.style.background = 'none'; e.currentTarget.style.color = COLORS.text3 }}
        >
          × close
        </button>
      </div>

      {/* Context bar */}
      {triggerContext?.context && (
        <div style={{
          padding: '5px 14px',
          background: isAlert ? COLORS.redBg : COLORS.blueBg,
          borderBottom: `1px solid ${isAlert ? '#FECACA' : '#DBEAFE'}`,
          fontSize: 10, color: isAlert ? COLORS.redText : COLORS.blueText,
          fontFamily: 'DM Mono, monospace', flexShrink: 0,
        }}>
          {triggerContext.context}
        </div>
      )}

      {/* Messages */}
      <div
        ref={msgsRef}
        onScroll={handleScroll}
        style={{
          flex: 1, padding: '10px 12px',
          display: 'flex', flexDirection: 'column', gap: 7,
          overflowY: 'auto', minHeight: 0,
        }}
      >
        {messages.map((msg, i) => <Message key={i} msg={msg} />)}
        {loading && <TypingIndicator />}
        <div ref={msgsEndRef} />
      </div>

      {/* Scroll-to-bottom indicator */}
      {userScrolled && messages.length > 0 && (
        <button
          onClick={() => { setUserScrolled(false); msgsEndRef.current?.scrollIntoView({ behavior: 'smooth' }) }}
          style={{
            position: 'relative', margin: '-20px auto 4px', zIndex: 2,
            fontSize: 9, padding: '3px 10px', borderRadius: 12,
            background: COLORS.header, color: '#fff', border: 'none',
            cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.15)',
          }}
        >
          ↓ New messages
        </button>
      )}

      {/* Alert action buttons */}
      {isAlert && (
        <div style={{
          padding: '8px 12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6,
          borderTop: '1px solid #FECACA', flexShrink: 0,
        }}>
          <button
            onClick={() => handleAction('Schedule urgent appointment')}
            disabled={loading}
            style={{
              fontSize: 11, padding: '7px 6px', borderRadius: 7,
              background: loading ? COLORS.text3 : COLORS.red, color: '#fff',
              border: 'none', fontWeight: 500, cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'opacity 0.15s', opacity: loading ? 0.6 : 1,
              fontFamily: 'inherit',
            }}
          >
            Schedule urgent appt
          </button>
          <button
            onClick={() => handleAction('Send patient message about their device status')}
            disabled={loading}
            style={{
              fontSize: 11, padding: '7px 6px', borderRadius: 7,
              background: '#fff', color: COLORS.red,
              border: `1px solid ${COLORS.red}`, fontWeight: 500,
              cursor: loading ? 'not-allowed' : 'pointer',
              transition: 'opacity 0.15s', opacity: loading ? 0.6 : 1,
              fontFamily: 'inherit',
            }}
          >
            Send patient message
          </button>
        </div>
      )}

      {/* Quick chips */}
      <div style={{
        padding: '6px 12px', display: 'flex', flexWrap: 'wrap', gap: 4,
        borderTop: `0.5px solid ${COLORS.border}`, flexShrink: 0,
      }}>
        {chips.slice(0, 4).map((chip, i) => (
          <button key={i} onClick={() => askAI(chip)} disabled={loading} style={{
            fontSize: 10, padding: '3px 8px', borderRadius: 10,
            border: `1px solid ${COLORS.border}`, background: COLORS.surface, color: COLORS.text2,
            cursor: loading ? 'not-allowed' : 'pointer', whiteSpace: 'nowrap',
            opacity: loading ? 0.5 : 1, transition: 'all 0.1s',
            fontFamily: 'inherit',
          }}
            onMouseEnter={e => { if (!loading) { e.currentTarget.style.background = COLORS.blueBg; e.currentTarget.style.borderColor = COLORS.blueFocus; e.currentTarget.style.color = COLORS.blueText }}}
            onMouseLeave={e => { e.currentTarget.style.background = COLORS.surface; e.currentTarget.style.borderColor = COLORS.border; e.currentTarget.style.color = COLORS.text2 }}
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Input */}
      <div style={{
        padding: '8px 12px', borderTop: `1px solid ${COLORS.border}`,
        display: 'flex', gap: 6, flexShrink: 0,
      }}>
        <input
          ref={inputRef}
          value={input}
          onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && send()}
          placeholder={`Ask about ${patient.name.split(' ')[0]}...`}
          disabled={loading}
          aria-label="Chat input"
          style={{
            flex: 1, fontSize: 11, padding: '7px 10px',
            borderRadius: 7, border: `1px solid ${COLORS.border}`,
            background: '#F4F5F7', color: COLORS.text, outline: 'none',
            fontFamily: 'DM Sans, sans-serif',
          }}
          onFocus={e => e.target.style.borderColor = COLORS.blueFocus}
          onBlur={e => e.target.style.borderColor = COLORS.border}
        />
        <button
          onClick={send}
          disabled={loading || !input.trim()}
          aria-label="Send message"
          style={{
            fontSize: 11, padding: '7px 13px', borderRadius: 7,
            background: loading || !input.trim() ? COLORS.border : COLORS.blueMid,
            color: loading || !input.trim() ? COLORS.text3 : '#fff',
            border: 'none', fontWeight: 500,
            cursor: loading || !input.trim() ? 'not-allowed' : 'pointer',
            transition: 'all 0.15s', fontFamily: 'inherit',
          }}
        >
          Send
        </button>
      </div>
    </div>
  )
}

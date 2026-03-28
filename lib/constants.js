// ── Centralized color & style constants for Cardium ──

export const COLORS = {
  bg: '#F4F5F7',
  surface: '#FFFFFF',
  header: '#141C2E',
  modelBg: '#0B0F1C',

  text: '#0F1623',
  text2: '#4B5563',
  text3: '#9CA3AF',

  border: '#E2E4E9',
  border2: '#CBD0DA',

  green: '#15803D',
  greenBg: '#DCFCE7',
  greenText: '#14532D',

  amber: '#B45309',
  amberBg: '#FEF3C7',
  amberText: '#78350F',

  red: '#B91C1C',
  redBg: '#FEE2E2',
  redText: '#7F1D1D',
  redGlow: '#EF4444',

  blue: '#1D4ED8',
  blueMid: '#2563EB',
  blueBg: '#EFF6FF',
  blueText: '#1E3A8A',
  blueLight: '#60A5FA',
  blueGlow: '#3B82F6',
  blueFocus: '#93C5FD',
}

// Status-level styling for metric cards
export const LEVEL = {
  red:   { border: COLORS.red, bg: COLORS.redBg, text: COLORS.redText, val: COLORS.red },
  amber: { border: COLORS.amber, bg: COLORS.amberBg, text: COLORS.amberText, val: COLORS.amber },
  ok:    { border: COLORS.border, bg: COLORS.surface, text: COLORS.text3, val: COLORS.text },
}

// Badge colors for trends and dropdowns
export const BADGE_COLORS = {
  red:   { bg: COLORS.redBg, color: COLORS.redText },
  amber: { bg: COLORS.amberBg, color: COLORS.amberText },
  ok:    { bg: COLORS.greenBg, color: COLORS.greenText },
}

// Status dot animated styles
export const DOT_STYLE = {
  red:   { background: COLORS.red, boxShadow: `0 0 6px ${COLORS.redGlow}`, animation: 'pulse-red 1.5s ease-in-out infinite' },
  amber: { background: COLORS.amber, boxShadow: `0 0 4px #D97706`, animation: 'pulse-amber 2s ease-in-out infinite' },
  ok:    { background: COLORS.green, boxShadow: `0 0 4px ${COLORS.green}` },
}

// Trend sparkline stroke colors
export const TREND_STROKE = {
  red: '#DC2626',
  amber: '#D97706',
  ok: COLORS.green,
}

// Part ID → metric ID mapping
export const PART_METRIC_MAP = {
  rv_lead: 'rv_imp',
  ra_lead: 'ra_imp',
  af_indicator: 'af',
  lv_lead: 'biv',
  generator: 'battery',
  micra_device: 'impedance',
  alp_device: 'alp_imp',
  vlp_device: 'vlp_imp',
  i2i_signal: 'i2i',
}

// Chips per device part
export const PART_CHIPS = {
  generator: ['Battery ERI timeline?', 'Device programming?', 'Implant history?'],
  ra_lead: ['P-wave trend?', 'Lead age concern?', 'Sensing adequacy?'],
  rv_lead: ['Is this dangerous?', 'What causes this?', 'Draft referral note'],
  af_indicator: ['Stroke risk score?', 'Anticoagulation needed?', 'Episode breakdown?'],
  lv_lead: ['BiV% implication?', 'CRT optimisation?', 'Fluid status?'],
  micra_device: ['Battery life?', 'Fixation status?', 'All stable?'],
  alp_device: ['ALP performance?', 'Replacement timing?'],
  vlp_device: ['VLP performance?', 'Replacement timing?'],
  i2i_signal: ['What causes degradation?', 'When to intervene?', 'AV sync impact?'],
}

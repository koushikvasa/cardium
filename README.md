# Cardium

A clinical cardiac device monitoring dashboard for managing pacemaker and ICD patients. Built for cardiologists and device clinic nurses to review remote transmissions, track 90-day trends, and get instant AI-powered clinical summaries.

---

## Features

- **Interactive 3D Device Models** — Real-time Three.js models of Dual Chamber (DDD), CRT, Leadless VVI (Micra), and Leadless DC devices. Click any part (generator, leads, electrodes) to trigger AI analysis of that component.
- **Live Metric Simulation** — Impedance, battery voltage, AF burden, pacing %, R-wave sensing, OptiVol and more drift realistically between transmissions.
- **90-Day Trend Charts** — Chart.js line charts for every tracked parameter with alert-level badges.
- **Cardium AI** — Embedded Claude-powered clinical decision support. Context-aware: knows the patient, device, all metrics, and alert state. Responds like a senior cardiologist — direct, specific, no markdown fluff.
- **Alert System** — Auto-fires AI analysis on critical findings after 10 seconds. Clickable alert popover lists all flagged metrics.
- **Resizable Chat Panel** — Drag to resize on desktop. Bottom sheet on tablet/mobile.
- **Multi-Patient** — Switch between patients with different device types and alert states.
- **Fully Responsive** — Desktop, iPad landscape, iPad portrait, and mobile layouts with breakpoint-aware components.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16.2 (App Router) |
| UI | React 19, inline styles, DM Sans / DM Mono |
| 3D | Three.js 0.169, @react-three/fiber 9.5, @react-three/drei 10.7 |
| Charts | Chart.js 4.5, react-chartjs-2 |
| AI | Anthropic SDK (`claude-sonnet-4-6`) |
| Styling | Tailwind CSS 4 (utility resets only), CSS custom properties |
| Deployment | Vercel |

---

## Getting Started

### Prerequisites

- Node.js 18+
- An [Anthropic API key](https://console.anthropic.com)

### Installation

```bash
git clone https://github.com/<your-username>/cardium.git
cd cardium
npm install
```

### Environment Variables

Create a `.env.local` file in the project root:

```env
ANTHROPIC_API_KEY=sk-ant-...
```

### Run Locally

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Project Structure

```
cardium/
├── app/
│   ├── api/chat/route.js       # Claude API endpoint
│   ├── globals.css             # Global styles, keyframes, CSS vars
│   ├── layout.js               # Root layout
│   └── page.js                 # Entry point (renders <App />)
│
├── components/
│   ├── App.jsx                 # Main dashboard — layout, state, responsive logic
│   ├── ChatPanel.jsx           # AI chat — side panel (desktop) / bottom sheet (mobile)
│   ├── MetricCard.jsx          # Single metric tile with live value + alert level
│   ├── TrendCard.jsx           # 90-day chart card
│   ├── PatientDropdown.jsx     # Patient switcher in header
│   ├── PacemakerModel.jsx      # Re-export shim — loaded via dynamic(ssr:false)
│   └── PacemakerModel3D.jsx    # All Three.js / R3F scene code
│
├── data/
│   └── patients.js             # Patient records, metrics, trends, AI context
│
├── lib/
│   └── constants.js            # Color palette, dot styles, part→metric mapping
│
└── vercel.json                 # Vercel deployment config
```

---

## Responsive Breakpoints

| Screen | Layout |
|---|---|
| > 1024px (Desktop) | 230px 3D sidebar + scrollable data column + side chat panel |
| 769–1024px (iPad Landscape) | 190px 3D sidebar + data column + side chat panel |
| 481–768px (iPad Portrait) | Full-width 3D strip (top) + data column + bottom sheet chat |
| ≤ 480px (Mobile) | Collapsible 3D toggle + compact header + data column + bottom sheet chat |

---

## Key Architecture Notes

- **SSR Safety** — `PacemakerModel` is loaded via `dynamic(() => import(...), { ssr: false })` in `App.jsx`. Three.js requires `window`/`WebGL` — never imported server-side.
- **Hydration** — `liveTime` and `txTimestamp` initialise to `null`/`''` and are set in `useEffect` to prevent server/client timestamp mismatch.
- **Performance** — `PacemakerModel3D` is wrapped in `React.memo()` to prevent the 1-second clock from re-rendering the WebGL scene every tick.
- **Three.js Version** — Pinned to `0.169.0`. `@react-three/fiber@9.5` uses `THREE.Clock` which was removed in Three.js ≥ 0.170.

---

## Deployment

Configured for [Vercel](https://vercel.com).

1. Push to GitHub
2. Import the repo in Vercel
3. Add `ANTHROPIC_API_KEY` in **Settings → Environment Variables**
4. Deploy

---

## License

MIT

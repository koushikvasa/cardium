'use client'
import { useRef, useState, useMemo, memo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Html, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'

// ── Theme (matches app dark palette) ─────────────────────────────────────────
const T = {
  gen:      '#1A3A6A',
  genGlow:  '#3B82F6',
  raLead:   '#60A5FA',
  rvLead:   '#22D3EE',
  rvAlert:  '#EF4444',
  lvLead:   '#A855F7',
  lvAmber:  '#F59E0B',
  capsule:  '#1E4080',
  heart:    '#EF4444',
}

// ── Shared: curved tube lead ──────────────────────────────────────────────────
function Lead({ points, color, isAlert = false, r = 0.022 }) {
  const geo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3(
      points.map(([x, y, z]) => new THREE.Vector3(x, y, z))
    )
    return new THREE.TubeGeometry(curve, 24, r, 6, false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...points.flat(), r])

  return (
    <mesh geometry={geo} dispose={null}>
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={isAlert ? 0.6 : 0.2}
        metalness={0.5}
        roughness={0.45}
      />
    </mesh>
  )
}

// ── Shared: small sphere electrode tip ───────────────────────────────────────
function ElectrodeTip({ position, color, isAlert = false, r = 0.045 }) {
  const meshRef = useRef()
  useFrame(({ clock }) => {
    if (!meshRef.current || !isAlert) return
    meshRef.current.material.emissiveIntensity =
      0.4 + Math.sin(clock.elapsedTime * 3) * 0.3
  })
  return (
    <mesh ref={meshRef} position={position}>
      <sphereGeometry args={[r, 8, 8]} />
      <meshStandardMaterial
        color={color}
        emissive={color}
        emissiveIntensity={isAlert ? 0.6 : 0.35}
        metalness={0.6}
        roughness={0.3}
      />
    </mesh>
  )
}

// ── Shared: pulsing alert ring ────────────────────────────────────────────────
function PulseRing({ position, color }) {
  const meshRef = useRef()
  useFrame(({ clock }) => {
    if (!meshRef.current) return
    const t = clock.elapsedTime * 1.8
    const s = 1 + Math.sin(t) * 0.4
    meshRef.current.scale.setScalar(s)
    meshRef.current.material.opacity = Math.max(0.05, 0.5 - Math.sin(t) * 0.35)
  })
  return (
    <mesh ref={meshRef} position={position}>
      <torusGeometry args={[0.09, 0.007, 8, 20]} />
      <meshBasicMaterial color={color} transparent opacity={0.4} />
    </mesh>
  )
}

// ── Shared: semi-transparent heart outline ────────────────────────────────────
function HeartOutline({ position = [0, -0.65, -0.06], r = 0.72 }) {
  return (
    <mesh position={position}>
      <sphereGeometry args={[r, 16, 12]} />
      <meshStandardMaterial
        color={T.heart}
        transparent
        opacity={0.045}
        roughness={1}
        side={THREE.FrontSide}
      />
    </mesh>
  )
}

// ── Shared: hover / select tooltip ───────────────────────────────────────────
function Tooltip({ label, isAlert }) {
  return (
    <Html center style={{ pointerEvents: 'none' }}>
      <div style={{
        background: 'rgba(7,11,20,0.93)',
        border: `1px solid ${isAlert ? '#EF4444' : '#3B82F6'}`,
        color: isAlert ? '#FCA5A5' : '#93C5FD',
        padding: '2px 7px',
        borderRadius: 5,
        fontSize: '9px',
        fontFamily: 'DM Mono, monospace',
        whiteSpace: 'normal',
        maxWidth: '100px',
        textAlign: 'center',
        lineHeight: '1.4',
        transform: 'translateX(-50%) translateY(-110%)',
        boxShadow: `0 0 10px ${isAlert ? 'rgba(239,68,68,0.3)' : 'rgba(59,130,246,0.2)'}`,
      }}>
        {label}
      </div>
    </Html>
  )
}

// ── Shared: interactive part group ───────────────────────────────────────────
function Part({ id, selected, onHover, onSelect, children, label, isAlert = false }) {
  const [hov, setHov] = useState(false)
  const active = selected === id || hov

  return (
    <group
      onClick={e => { e.stopPropagation(); onSelect(id) }}
      onPointerOver={e => { e.stopPropagation(); setHov(true); onHover(id) }}
      onPointerOut={e => { e.stopPropagation(); setHov(false); onHover(null) }}
    >
      {children}
      {active && label && <Tooltip label={label} isAlert={isAlert} />}
    </group>
  )
}

// ── Scene lighting ────────────────────────────────────────────────────────────
function Lights() {
  return (
    <>
      <ambientLight intensity={0.45} color="#1a2a5e" />
      <directionalLight position={[3, 5, 4]} intensity={1.9} color="#ffffff" />
      <directionalLight position={[-2, 0, 3]} intensity={0.55} color="#3B82F6" />
      <pointLight position={[0, 2, 2]} intensity={0.65} color="#60A5FA" />
    </>
  )
}

// ── Battery bar strip on generator face ──────────────────────────────────────
function BatteryBar({ level, alert }) {
  const fillW = alert || level === 'red' ? 0.18 : 0.52
  const fillColor = level === 'red' ? '#B91C1C' : '#15803D'
  return (
    <group position={[0, 0.84, 0.08]}>
      {/* Track */}
      <mesh>
        <boxGeometry args={[0.62, 0.08, 0.01]} />
        <meshBasicMaterial color="#040b18" />
      </mesh>
      {/* Fill */}
      <mesh position={[-0.31 + fillW / 2, 0, 0.006]}>
        <boxGeometry args={[fillW, 0.055, 0.01]} />
        <meshBasicMaterial color={fillColor} />
      </mesh>
    </group>
  )
}

// ═══════════════════════════════════════════════════════════════
// MODEL 1 — DUAL CHAMBER (James Mitchell, David Park)
// ═══════════════════════════════════════════════════════════════
function DualChamberModel({ patient, selected, onHover, onSelect }) {
  const rvAlert = !!patient.aiContext?.rv_lead?.isAlert
  const batAlert = !!patient.aiContext?.generator?.isAlert
  const batLevel = patient.metrics.find(m => m.id === 'battery')?.level || 'ok'
  const afLevel  = patient.metrics.find(m => m.id === 'af')?.level  || 'ok'

  const raPoints = useMemo(() => [
    [-0.28, 0.57, 0], [-0.52, 0.1, 0.06],
    [-0.55, -0.38, 0.04], [-0.42, -0.82, 0.02], [-0.36, -1.1, 0.03],
  ], [])
  const rvPoints = useMemo(() => [
    [0.28, 0.57, 0], [0.48, 0.05, -0.05],
    [0.44, -0.42, -0.04], [0.24, -0.88, 0], [0.12, -1.22, 0.02],
  ], [])
  const raTip = raPoints[raPoints.length - 1]
  const rvTip = rvPoints[rvPoints.length - 1]

  return (
    <group>
      <HeartOutline />

      {/* Generator */}
      <Part id="generator" selected={selected} onHover={onHover} onSelect={onSelect}
            label="Generator" isAlert={batAlert}>
        <RoundedBox args={[1.0, 0.66, 0.14]} radius={0.07} position={[0, 0.88, 0]}>
          <meshStandardMaterial
            color={batAlert ? '#2D0A0A' : T.gen}
            emissive={batAlert ? T.rvAlert : T.genGlow}
            emissiveIntensity={selected === 'generator' ? 0.45 : 0.1}
            roughness={0.2} metalness={0.8}
          />
        </RoundedBox>
        <BatteryBar level={batLevel} alert={batAlert} />
      </Part>

      {/* RA Lead */}
      <Part id="ra_lead" selected={selected} onHover={onHover} onSelect={onSelect}
            label="RA Lead — Right Atrium">
        <Lead points={raPoints} color={T.raLead} />
        <ElectrodeTip position={raTip} color={T.raLead} />
      </Part>

      {/* RV Lead */}
      <Part id="rv_lead" selected={selected} onHover={onHover} onSelect={onSelect}
            label={rvAlert ? 'RV Lead ⚠ — ALERT' : 'RV Lead — Right Ventricle'}
            isAlert={rvAlert}>
        <Lead points={rvPoints} color={rvAlert ? T.rvAlert : T.rvLead}
              isAlert={rvAlert} r={rvAlert ? 0.028 : 0.022} />
        <ElectrodeTip position={rvTip} color={rvAlert ? T.rvAlert : T.rvLead}
                      isAlert={rvAlert} r={rvAlert ? 0.055 : 0.045} />
        {rvAlert && <PulseRing position={rvTip} color={T.rvAlert} />}
      </Part>

      {/* AF Monitor strip */}
      <Part id="af_indicator" selected={selected} onHover={onHover} onSelect={onSelect}
            label={`AF Monitor — ${afLevel === 'amber' ? 'Watch' : 'Stable'}`}
            isAlert={afLevel === 'amber'}>
        <mesh position={[0, -1.48, 0]}>
          <boxGeometry args={[0.88, 0.12, 0.07]} />
          <meshStandardMaterial
            color={afLevel === 'amber' ? '#241507' : '#0a1a0a'}
            emissive={afLevel === 'amber' ? T.lvAmber : '#15803D'}
            emissiveIntensity={0.28}
            roughness={0.6}
          />
        </mesh>
      </Part>
    </group>
  )
}

// ═══════════════════════════════════════════════════════════════
// MODEL 2 — CRT-P (Maria Santos)
// ═══════════════════════════════════════════════════════════════
function CRTModel({ patient, selected, onHover, onSelect }) {
  const bivLevel = patient.metrics.find(m => m.id === 'biv')?.level || 'ok'
  const lvColor  = bivLevel === 'amber' ? T.lvAmber : T.lvLead
  const lvAlert  = bivLevel === 'amber'

  const raPoints = useMemo(() => [
    [-0.32, 0.6, 0], [-0.55, 0.1, 0.06],
    [-0.58, -0.38, 0.04], [-0.45, -0.8, 0.02],
  ], [])
  const rvPoints = useMemo(() => [
    [0.05, 0.6, 0], [0.22, 0.05, -0.04],
    [0.24, -0.4, -0.04], [0.16, -0.88, 0],
  ], [])
  const lvPoints = useMemo(() => [
    [0.3, 0.58, 0], [0.62, 0.2, -0.06], [0.72, -0.22, -0.08],
    [0.65, -0.6, -0.06], [0.22, -0.95, -0.04], [0.06, -1.05, -0.02],
  ], [])

  return (
    <group>
      <HeartOutline position={[0, -0.6, -0.06]} r={0.75} />

      {/* Generator (slightly larger for CRT) */}
      <Part id="generator" selected={selected} onHover={onHover} onSelect={onSelect}
            label="CRT Generator — Percepta">
        <RoundedBox args={[1.1, 0.74, 0.15]} radius={0.08} position={[0, 0.92, 0]}>
          <meshStandardMaterial
            color={T.gen} emissive={T.genGlow}
            emissiveIntensity={selected === 'generator' ? 0.45 : 0.1}
            roughness={0.2} metalness={0.8}
          />
        </RoundedBox>
      </Part>

      {/* RA Lead */}
      <Part id="ra_lead" selected={selected} onHover={onHover} onSelect={onSelect}
            label="RA Lead — Right Atrium">
        <Lead points={raPoints} color={T.raLead} />
        <ElectrodeTip position={raPoints[raPoints.length - 1]} color={T.raLead} />
      </Part>

      {/* RV Lead */}
      <Part id="rv_lead" selected={selected} onHover={onHover} onSelect={onSelect}
            label="RV Lead — Right Ventricle">
        <Lead points={rvPoints} color={T.rvLead} />
        <ElectrodeTip position={rvPoints[rvPoints.length - 1]} color={T.rvLead} />
      </Part>

      {/* LV Lead — coronary sinus route */}
      <Part id="lv_lead" selected={selected} onHover={onHover} onSelect={onSelect}
            label={lvAlert ? 'LV Lead ⚠ — BiV Sync Watch' : 'LV Lead — Coronary Sinus'}
            isAlert={lvAlert}>
        <Lead points={lvPoints} color={lvColor} isAlert={lvAlert} r={0.025} />
        <ElectrodeTip position={lvPoints[lvPoints.length - 1]} color={lvColor} isAlert={lvAlert} />
        {lvAlert && <PulseRing position={lvPoints[lvPoints.length - 1]} color={T.lvAmber} />}
      </Part>
    </group>
  )
}

// ═══════════════════════════════════════════════════════════════
// MODEL 3 — LEADLESS VVI — Micra TPS (Robert Chen)
// ═══════════════════════════════════════════════════════════════
function LeadlessVVIModel({ selected, onHover, onSelect }) {
  const capsuleRef = useRef()
  useFrame(({ clock }) => {
    if (!capsuleRef.current) return
    capsuleRef.current.material.emissiveIntensity =
      0.12 + Math.sin(clock.elapsedTime * 1.4) * 0.06
  })

  return (
    <group>
      {/* Larger heart for full in-heart device */}
      <mesh position={[0, -0.55, -0.05]}>
        <sphereGeometry args={[0.88, 16, 12]} />
        <meshStandardMaterial color={T.heart} transparent opacity={0.055} roughness={1} />
      </mesh>

      {/* Micra capsule implanted in RV */}
      <Part id="micra_device" selected={selected} onHover={onHover} onSelect={onSelect}
            label="Micra TPS — Leadless VVI">
        <group position={[0.1, -0.6, 0.06]}>
          {/* Capsule body */}
          <mesh ref={capsuleRef}>
            <capsuleGeometry args={[0.1, 0.28, 8, 16]} />
            <meshStandardMaterial
              color={T.capsule}
              emissive={T.genGlow}
              emissiveIntensity={0.15}
              roughness={0.18}
              metalness={0.88}
            />
          </mesh>
          {/* Helix fixation tines */}
          <mesh position={[0, -0.2, 0]}>
            <torusGeometry args={[0.07, 0.012, 6, 12]} />
            <meshStandardMaterial
              color={T.raLead} emissive={T.raLead}
              emissiveIntensity={0.35} metalness={0.7}
            />
          </mesh>
          {/* Soft glow aura */}
          <mesh>
            <sphereGeometry args={[0.22, 12, 8]} />
            <meshStandardMaterial
              color={T.genGlow} transparent opacity={0.04} roughness={1}
            />
          </mesh>
        </group>
        <ElectrodeTip position={[0.1, -0.84, 0.06]} color={T.raLead} r={0.04} />
      </Part>

      {/* "No external device" label floating above */}
      <mesh position={[0, 0.6, 0]}>
        <boxGeometry args={[1.1, 0.14, 0.04]} />
        <meshStandardMaterial
          color="#0a1a10" emissive="#15803D"
          emissiveIntensity={0.2} roughness={0.7}
        />
      </mesh>
    </group>
  )
}

// ═══════════════════════════════════════════════════════════════
// MODEL 4 — LEADLESS DC — Aveir DR (Anne Williams)
// ═══════════════════════════════════════════════════════════════
function I2iArc({ from, to, color }) {
  const geo = useMemo(() => {
    const mid = [
      (from[0] + to[0]) / 2 - 0.28,
      (from[1] + to[1]) / 2,
      (from[2] + to[2]) / 2 + 0.2,
    ]
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(...from),
      new THREE.Vector3(...mid),
      new THREE.Vector3(...to),
    ])
    return new THREE.TubeGeometry(curve, 18, 0.015, 5, false)
  }, [])

  const meshRef = useRef()
  useFrame(({ clock }) => {
    if (!meshRef.current) return
    meshRef.current.material.emissiveIntensity =
      0.3 + Math.abs(Math.sin(clock.elapsedTime * 3.2)) * 0.55
  })

  return (
    <mesh ref={meshRef} geometry={geo} dispose={null}>
      <meshStandardMaterial
        color={color} emissive={color}
        emissiveIntensity={0.5} transparent opacity={0.85}
        roughness={0.3}
      />
    </mesh>
  )
}

function LeadlessDCModel({ patient, selected, onHover, onSelect }) {
  const i2iLevel = patient.metrics.find(m => m.id === 'i2i')?.level || 'ok'
  const i2iColor = i2iLevel === 'amber' ? T.lvAmber : T.raLead
  const i2iAlert = i2iLevel === 'amber'

  const alpPos = [-0.18, -0.15, 0.06]
  const vlpPos = [0.2, -0.82, 0]
  // arc connects from bottom of ALP to top of VLP
  const arcFrom = [-0.18, -0.32, 0.06]
  const arcTo   = [0.2,   -0.65, 0]

  return (
    <group>
      <mesh position={[0, -0.55, -0.05]}>
        <sphereGeometry args={[0.85, 16, 12]} />
        <meshStandardMaterial color={T.heart} transparent opacity={0.055} roughness={1} />
      </mesh>

      {/* ALP — Atrial capsule */}
      <Part id="alp_device" selected={selected} onHover={onHover} onSelect={onSelect}
            label="ALP — Atrial Leadless Pacemaker">
        <group position={alpPos}>
          <mesh>
            <capsuleGeometry args={[0.085, 0.22, 8, 12]} />
            <meshStandardMaterial
              color={T.capsule} emissive={T.genGlow}
              emissiveIntensity={0.14} roughness={0.18} metalness={0.88}
            />
          </mesh>
          <mesh position={[0, -0.18, 0]}>
            <torusGeometry args={[0.06, 0.01, 6, 10]} />
            <meshStandardMaterial
              color={T.raLead} emissive={T.raLead}
              emissiveIntensity={0.3} metalness={0.7}
            />
          </mesh>
        </group>
        <ElectrodeTip position={[alpPos[0], alpPos[1] - 0.29, alpPos[2]]} color={T.raLead} r={0.038} />
      </Part>

      {/* VLP — Ventricular capsule */}
      <Part id="vlp_device" selected={selected} onHover={onHover} onSelect={onSelect}
            label="VLP — Ventricular Leadless Pacemaker">
        <group position={vlpPos}>
          <mesh>
            <capsuleGeometry args={[0.09, 0.26, 8, 12]} />
            <meshStandardMaterial
              color={T.capsule} emissive={T.genGlow}
              emissiveIntensity={0.14} roughness={0.18} metalness={0.88}
            />
          </mesh>
          <mesh position={[0, -0.2, 0]}>
            <torusGeometry args={[0.065, 0.011, 6, 10]} />
            <meshStandardMaterial
              color={T.raLead} emissive={T.raLead}
              emissiveIntensity={0.3} metalness={0.7}
            />
          </mesh>
        </group>
        <ElectrodeTip position={[vlpPos[0], vlpPos[1] - 0.33, vlpPos[2]]} color={T.raLead} r={0.04} />
      </Part>

      {/* i2i wireless communication arc */}
      <Part id="i2i_signal" selected={selected} onHover={onHover} onSelect={onSelect}
            label={i2iAlert ? 'i2i Signal ⚠ — Sync Degraded' : 'i2i Signal — AV Sync OK'}
            isAlert={i2iAlert}>
        <I2iArc from={arcFrom} to={arcTo} color={i2iColor} />
        {i2iAlert && <PulseRing position={[
          (arcFrom[0] + arcTo[0]) / 2,
          (arcFrom[1] + arcTo[1]) / 2,
          (arcFrom[2] + arcTo[2]) / 2,
        ]} color={T.lvAmber} />}
      </Part>
    </group>
  )
}

// ── Device type → model component ────────────────────────────────────────────
const MODELS = {
  dual:        DualChamberModel,
  crt:         CRTModel,
  leadless:    LeadlessVVIModel,
  leadless_dc: LeadlessDCModel,
}

// ── Main scene (inside Canvas) ────────────────────────────────────────────────
function Scene({ patient, selectedPart, onSelect }) {
  const Model = MODELS[patient.deviceType] || DualChamberModel

  return (
    <>
      <Lights />
      <Model
        patient={patient}
        selected={selectedPart}
        onHover={() => {}}
        onSelect={onSelect}
      />
      <OrbitControls
        enablePan={false}
        enableZoom={false}
        autoRotate={!selectedPart}
        autoRotateSpeed={0.55}
        minPolarAngle={Math.PI / 4}
        maxPolarAngle={Math.PI * 0.72}
      />
    </>
  )
}

// ── Exported component ────────────────────────────────────────────────────────
function PacemakerModel3D({ patient, selectedPart, onSelect }) {
  return (
    <div style={{ width: '100%', height: '100%' }}>
      <Canvas
        camera={{ position: [0, 0.15, 3.55], fov: 44 }}
        gl={{ antialias: true, alpha: true }}
        style={{ width: '100%', height: '100%', display: 'block', background: 'transparent' }}
        dpr={[1, 2]}
        onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
        onPointerMissed={() => onSelect && onSelect(null)}
      >
        <Scene patient={patient} selectedPart={selectedPart} onSelect={onSelect} />
      </Canvas>
    </div>
  )
}

// memo prevents the 1-second clock in App from re-rendering the 3D scene
export default memo(PacemakerModel3D)

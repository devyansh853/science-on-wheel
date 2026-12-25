import React, { useEffect, useRef, useState } from 'react';
import { api } from '../lib/api';
import { setPlayingAttempt } from '../lib/activity';

export interface GameItem {
  id: string; title: string; slug: string; subject: string; description: string; instructions: string;
  difficulty: string; maxScore: number; xpReward: number; icon: string; playable: boolean;
  modelDescription?: string; modelInstructions?: string; modelLimits?: string;
  labMaterials?: readonly string[]; labSetup?: string; labSafety?: string; labSteps?: readonly string[]; labUnits?: string;
  experiment?: { id: string; name: string; isActive: boolean };
  userBestScore: number | null; userPlayCount: number;
}
export interface GameCelebration { kind: 'game'; title: string; message: string; detail: string; xp: number; }
interface Props { game: GameItem; onClose: () => void; onComplete: () => void; onCelebrate?: (result: GameCelebration) => void; }
const message = (e: any) => e.response?.data?.message || 'Connection interrupted. Please retry.';

export function InteractiveGameEngine({ game, onClose, onComplete, onCelebrate }: Props) {
  const [attempt, setAttempt] = useState<any>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Universal game states
  const [values, setValues] = useState({
    // Orbital slingshot
    velocity: 7.5,
    angleDeg: 0,
    // Atom builder
    protons: 6,
    neutrons: 6,
    electrons: 6,
    // DNA synthesizer
    mrnaSequence: [] as string[],
    // Kinetic rollercoaster
    dropHeight: 45,
    // Volcano gas laws
    ventOpenPercent: 40,
    coolantFlowPercent: 30,
    // Ecosystem balance
    herbivores: 100,
    predators: 10
  });

  const [result, setResult] = useState<any>(null);
  const [expired, setExpired] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(0);
  const heading = useRef<HTMLHeadingElement>(null);
  const starting = useRef(false);

  const start = async () => {
    if (starting.current) return;
    starting.current = true;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post(`/games/${game.id}/attempts`, {});
      setAttempt(data);
      setResult(null);
      setExpired(false);

      const ch = data.challenge;
      // Initialize sliders closer to intuitive start values
      if (game.slug === 'orbital-slingshot') {
        setValues(v => ({ ...v, velocity: Math.round(ch.targetVelocity * 0.9 * 10) / 10, angleDeg: 0 }));
      } else if (game.slug === 'atom-builder') {
        setValues(v => ({ ...v, protons: ch.z, neutrons: ch.n, electrons: ch.e }));
      } else if (game.slug === 'dna-synthesizer') {
        setValues(v => ({ ...v, mrnaSequence: [] }));
      } else if (game.slug === 'kinetic-rollercoaster') {
        setValues(v => ({ ...v, dropHeight: Math.round(ch.minSafeHeight * 1.1) }));
      } else if (game.slug === 'volcano-gas-laws') {
        setValues(v => ({ ...v, ventOpenPercent: 30, coolantFlowPercent: 25 }));
      } else if (game.slug === 'ecosystem-balance') {
        setValues(v => ({ ...v, herbivores: ch.targetHerbivores, predators: ch.targetPredators }));
      }
    } catch (e) {
      setError(message(e));
    } finally {
      setBusy(false);
      starting.current = false;
    }
  };

  useEffect(() => {
    heading.current?.focus();
    void start();
  }, []);

  useEffect(() => {
    setPlayingAttempt(attempt && !result && !expired ? attempt.id : null);
    return () => setPlayingAttempt(null);
  }, [attempt?.id, result, expired]);

  useEffect(() => {
    if (!attempt || result) return;
    const update = () => {
      const left = Math.max(0, Math.ceil((Date.parse(attempt.expiresAt) - Date.now()) / 1000));
      setSecondsLeft(left);
      if (!left) setExpired(true);
    };
    update();
    const interval = window.setInterval(update, 1000);
    return () => window.clearInterval(interval);
  }, [attempt, result]);

  const c = attempt?.challenge;
  const set = (key: keyof typeof values, value: any) => setValues(v => ({ ...v, [key]: value }));

  const slider = (key: keyof typeof values, label: string, min: number, max: number, step = 0.1, unit = '') => (
    <label className="lab-control" key={key}>
      <span>
        {label}
        <output>{Number(values[key]).toFixed(step < 1 ? 1 : 0)} {unit}</output>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={Number(values[key])}
        onChange={e => set(key, Number(e.target.value))}
      />
      <input
        aria-label={`${label} precise value`}
        type="number"
        min={min}
        max={max}
        step={step}
        value={Number(values[key])}
        onChange={e => set(key, Number(e.target.value))}
      />
    </label>
  );

  const submit = async () => {
    setBusy(true);
    setError('');

    let answers: Record<string, any> = {};
    if (game.slug === 'orbital-slingshot') {
      answers = { velocity: values.velocity, angleDeg: values.angleDeg };
    } else if (game.slug === 'atom-builder') {
      answers = { protons: values.protons, neutrons: values.neutrons, electrons: values.electrons };
    } else if (game.slug === 'dna-synthesizer') {
      answers = { mrnaSequence: values.mrnaSequence };
    } else if (game.slug === 'kinetic-rollercoaster') {
      answers = { dropHeight: values.dropHeight };
    } else if (game.slug === 'volcano-gas-laws') {
      answers = { ventOpenPercent: values.ventOpenPercent, coolantFlowPercent: values.coolantFlowPercent };
    } else if (game.slug === 'ecosystem-balance') {
      answers = { herbivores: values.herbivores, predators: values.predators };
    }

    try {
      const { data } = await api.post(`/games/${game.id}/submit`, { attemptId: attempt.id, answers });
      setResult(data);
      onComplete();
      onCelebrate?.({
        kind: 'game',
        title: `${game.title} complete`,
        message: `${data.score}/100 · +${data.xpEarned} XP`,
        detail: data.explanation,
        xp: data.xpEarned
      });
    } catch (e: any) {
      setError(message(e));
      if (e.response?.status === 410) setExpired(true);
    } finally {
      setBusy(false);
    }
  };

  // Build live graphics and readouts
  let readout = '';
  let graphic: React.ReactNode = null;

  if (c) {
    if (game.slug === 'orbital-slingshot') {
      const circularV = Math.sqrt(398600 / c.radiusKm);
      const diff = Math.abs(values.velocity - circularV);
      const isStable = diff < 0.35 && Math.abs(values.angleDeg) < 3;
      const isEscape = values.velocity > circularV * 1.35;
      const isReentry = values.velocity < circularV * 0.75;
      const statusText = isStable ? '🟢 Stable Circular Orbit' : isEscape ? '🟡 Hyperbolic Escape (Deep Space)' : isReentry ? '🔴 Orbital Decay (Atmospheric Re-entry)' : '🔵 Elliptical Trajectory';

      readout = `Target Radius: ${c.radiusKm} km · v(circ) = ${circularV.toFixed(2)} km/s · Current: ${values.velocity.toFixed(2)} km/s at ${values.angleDeg.toFixed(1)}° · ${statusText}`;

      // Scaled drawing coordinates
      const orbitR = 85;
      const currentR = orbitR * (values.velocity / circularV);
      graphic = (
        <svg viewBox="0 0 500 240" role="img" aria-label="Orbital launch trajectory simulation">
          <defs>
            <radialGradient id="earthGlow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#38bdf8" />
              <stop offset="70%" stopColor="#0284c7" />
              <stop offset="100%" stopColor="#0c4a6e" />
            </radialGradient>
            <radialGradient id="atmoGlow" cx="50%" cy="50%" r="50%">
              <stop offset="60%" stopColor="#38bdf8" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#0369a1" stopOpacity="0" />
            </radialGradient>
          </defs>
          {/* Deep space stars */}
          <circle cx="45" cy="35" r="1.5" fill="#e2e8f0" opacity="0.6" />
          <circle cx="430" cy="50" r="1.5" fill="#e2e8f0" opacity="0.7" />
          <circle cx="470" cy="180" r="1" fill="#e2e8f0" opacity="0.5" />
          <circle cx="80" cy="200" r="1" fill="#e2e8f0" opacity="0.5" />

          {/* Target Orbit (dashed cyan) */}
          <circle cx="250" cy="120" r={orbitR} fill="none" stroke="#38bdf8" strokeWidth="2" strokeDasharray="5 5" opacity="0.75" />
          <text x="250" y="25" textAnchor="middle" fill="#38bdf8" fontSize="11">Target Orbit: {c.radiusKm} km</text>

          {/* Actual orbital path */}
          <ellipse
            cx={250 + (values.velocity - circularV) * 15}
            cy="120"
            rx={Math.max(45, Math.min(180, currentR))}
            ry={Math.max(40, Math.min(130, currentR * Math.cos((values.angleDeg * Math.PI) / 180)))}
            fill="none"
            stroke={isStable ? '#10b981' : isReentry ? '#ef4444' : '#f59e0b'}
            strokeWidth="2.5"
          />

          {/* Earth Atmosphere & Globe */}
          <circle cx="250" cy="120" r="46" fill="url(#atmoGlow)" />
          <circle cx="250" cy="120" r="38" fill="url(#earthGlow)" />
          <circle cx="250" cy="120" r="38" fill="none" stroke="#7dd3fc" strokeWidth="1" />
          {/* Continents rough shapes */}
          <path d="M235 110 Q245 100 255 112 T265 125 T240 130 Z" fill="#22c55e" opacity="0.7" />
          <text x="250" y="124" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">EARTH</text>

          {/* Spacecraft icon */}
          <g transform={`translate(${250 + Math.cos(Date.now() / 800) * currentR - 8}, ${120 + Math.sin(Date.now() / 800) * (currentR * 0.8) - 8})`}>
            <circle cx="8" cy="8" r="6" fill="#fcd34d" />
            <rect x="0" y="6" width="16" height="4" rx="1" fill="#94a3b8" />
          </g>
        </svg>
      );
    } else if (game.slug === 'atom-builder') {
      const charge = values.protons - values.electrons;
      const mass = values.protons + values.neutrons;
      const isTarget = values.protons === c.z && values.neutrons === c.n && values.electrons === c.e;
      const ionStatus = charge === 0 ? 'Neutral Atom' : charge > 0 ? `Cation (+${charge})` : `Anion (${charge})`;

      readout = `Synthesizing: ${c.name} (${c.symbol}) · Protons (Z): ${values.protons}/${c.z} · Neutrons (N): ${values.neutrons}/${c.n} · Electrons: ${values.electrons}/${c.e} · Net Charge: ${charge >= 0 ? '+' : ''}${charge} (${ionStatus})`;

      // Shell distribution
      const kElectrons = Math.min(2, values.electrons);
      const lElectrons = Math.min(8, Math.max(0, values.electrons - 2));
      const mElectrons = Math.min(8, Math.max(0, values.electrons - 10));

      graphic = (
        <svg viewBox="0 0 500 240" role="img" aria-label="Bohr atomic model simulation">
          {/* Shells */}
          <circle cx="250" cy="120" r="50" fill="none" stroke="#475569" strokeWidth="1.5" strokeDasharray="3 3" />
          <circle cx="250" cy="120" r="75" fill="none" stroke="#475569" strokeWidth="1.5" strokeDasharray="3 3" />
          <circle cx="250" cy="120" r="100" fill="none" stroke="#475569" strokeWidth="1.5" strokeDasharray="3 3" />

          {/* K Shell Electrons (up to 2) */}
          {Array.from({ length: kElectrons }).map((_, i) => {
            const angle = (i * Math.PI) + (Date.now() / 1500);
            return <circle key={`k-${i}`} cx={250 + 50 * Math.cos(angle)} cy={120 + 50 * Math.sin(angle)} r="4" fill="#38bdf8" />;
          })}

          {/* L Shell Electrons (up to 8) */}
          {Array.from({ length: lElectrons }).map((_, i) => {
            const angle = (i * (Math.PI / 4)) - (Date.now() / 2000);
            return <circle key={`l-${i}`} cx={250 + 75 * Math.cos(angle)} cy={120 + 75 * Math.sin(angle)} r="4" fill="#38bdf8" />;
          })}

          {/* M Shell Electrons (up to 8) */}
          {Array.from({ length: mElectrons }).map((_, i) => {
            const angle = (i * (Math.PI / 4)) + (Date.now() / 2500);
            return <circle key={`m-${i}`} cx={250 + 100 * Math.cos(angle)} cy={120 + 100 * Math.sin(angle)} r="4" fill="#38bdf8" />;
          })}

          {/* Central Nucleus */}
          <circle cx="250" cy="120" r="28" fill="#1e293b" stroke={isTarget ? '#10b981' : '#f59e0b'} strokeWidth="2" />
          {/* Proton & Neutron spheres inside nucleus */}
          <circle cx="242" cy="115" r="7" fill="#ef4444" />
          <circle cx="258" cy="115" r="7" fill="#3b82f6" />
          <circle cx="250" cy="126" r="7" fill="#ef4444" />
          <text x="250" y="105" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">NUCLEUS</text>

          {/* Periodic tile overlay on corner */}
          <rect x="25" y="25" width="85" height="100" rx="8" fill="#0f172a" stroke="#38bdf8" strokeWidth="2" />
          <text x="35" y="45" fill="#94a3b8" fontSize="11">{values.protons}</text>
          <text x="68" y="80" textAnchor="middle" fill="#38bdf8" fontSize="28" fontWeight="bold">{c.symbol}</text>
          <text x="68" y="100" textAnchor="middle" fill="#f1f5f9" fontSize="10">{c.name.split('-')[0]}</text>
          <text x="68" y="115" textAnchor="middle" fill="#64748b" fontSize="9">Mass {mass}</text>
        </svg>
      );
    } else if (game.slug === 'dna-synthesizer') {
      const strand = c.dnaStrand || [];
      const userSeq = values.mrnaSequence;
      const isComplete = userSeq.length === 6;

      const baseColors: Record<string, string> = {
        A: '#10b981', // Green
        T: '#0ea5e9', // Blue
        U: '#06b6d4', // Cyan
        C: '#f59e0b', // Amber
        G: '#f43f5e'  // Rose
      };

      readout = `Template DNA: [${strand.join('-')}] · Target: ${c.targetPeptide} (${c.trait}) · mRNA: [${userSeq.join('-')}] (${userSeq.length}/6 bases paired)`;

      graphic = (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', padding: '10px 0' }}>
          {/* Top DNA Template Strand */}
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', color: '#94a3b8', width: '75px', textAlign: 'right' }}>DNA (3'→5'):</span>
            {strand.map((base: string, i: number) => (
              <div key={`dna-${i}`} style={{ width: '42px', height: '42px', borderRadius: '8px', background: baseColors[base] || '#334155', color: '#0f172a', fontWeight: 'bold', fontSize: '18px', display: 'grid', placeItems: 'center' }}>
                {base}
              </div>
            ))}
          </div>

          {/* Hydrogen Bonds */}
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <span style={{ fontSize: '10px', color: '#64748b', width: '75px', textAlign: 'right' }}>H-Bonds:</span>
            {strand.map((_: any, i: number) => (
              <div key={`bond-${i}`} style={{ width: '42px', textAlign: 'center', color: userSeq[i] ? '#38bdf8' : '#334155', fontSize: '14px' }}>
                {userSeq[i] ? '⋮⋮' : '·'}
              </div>
            ))}
          </div>

          {/* Bottom mRNA Transcript Strand */}
          <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
            <span style={{ fontSize: '11px', color: '#38bdf8', width: '75px', textAlign: 'right' }}>mRNA (5'→3'):</span>
            {strand.map((_: any, i: number) => (
              <div key={`mrna-${i}`} style={{ width: '42px', height: '42px', borderRadius: '8px', border: '2px dashed #475569', background: userSeq[i] ? baseColors[userSeq[i]] : '#0f172a', color: userSeq[i] ? '#0f172a' : '#64748b', fontWeight: 'bold', fontSize: '18px', display: 'grid', placeItems: 'center' }}>
                {userSeq[i] || '?'}
              </div>
            ))}
          </div>

          {/* Peptide Translation Card */}
          <div style={{ padding: '8px 16px', borderRadius: '20px', background: isComplete ? 'rgba(16, 185, 129, 0.2)' : 'rgba(255, 255, 255, 0.05)', border: `1px solid ${isComplete ? '#10b981' : '#334155'}`, color: '#e2e8f0', fontSize: '12px' }}>
            🧬 Expressed Trait: <strong>{c.trait}</strong> · Codons: {userSeq.slice(0, 3).join('') || '---'} | {userSeq.slice(3, 6).join('') || '---'}
          </div>
        </div>
      );
    } else if (game.slug === 'kinetic-rollercoaster') {
      const R = c.loopRadius;
      const minSafeH = c.minSafeHeight;
      const h = values.dropHeight;
      const vBottom = Math.sqrt(2 * 9.81 * h);
      const vTopSq = 2 * 9.81 * (h - 2 * R);
      const clearsLoop = h >= minSafeH;
      const excessiveG = h > R * 4.2;

      const status = !clearsLoop
        ? '⚠️ Cart Stalls at Loop Crest (Falls off track!)'
        : excessiveG
          ? '⚡ High G-Force (> 6G) Warning!'
          : '✅ Safe Inversion & Smooth Loop Clearance';

      readout = `Loop Radius R = ${R} m · Drop Height h = ${h.toFixed(1)} m · Min Safe Height: ${minSafeH} m · v(bottom) = ${vBottom.toFixed(1)} m/s · ${status}`;

      // Coaster track SVG
      graphic = (
        <svg viewBox="0 0 500 220" role="img" aria-label="Rollercoaster loop energy diagram">
          {/* Ground */}
          <line x1="20" y1="195" x2="480" y2="195" stroke="#475569" strokeWidth="2" />

          {/* Coaster Track Curve */}
          {/* Drop hill: (40, 195 - h*1.6) down to (180, 195), into loop of radius R*2.8 */}
          <path
            d={`M 30 ${Math.max(25, 195 - h * 1.8)} Q 120 195 190 195 C 240 195 240 ${Math.max(30, 195 - R * 5.5)} 210 ${Math.max(30, 195 - R * 5.5)} C 175 ${Math.max(30, 195 - R * 5.5)} 175 195 240 195 L 470 195`}
            fill="none"
            stroke={clearsLoop && !excessiveG ? '#38bdf8' : '#f43f5e'}
            strokeWidth="4"
          />

          {/* Coaster Cart on drop */}
          <circle cx="45" cy={Math.max(30, 195 - h * 1.8)} r="7" fill="#fcd34d" />

          {/* Height marker */}
          <line x1="30" y1={Math.max(25, 195 - h * 1.8)} x2="30" y2="195" stroke="#fcd34d" strokeWidth="1" strokeDasharray="3 3" />
          <text x="35" y={Math.max(45, 195 - h * 1.8 + 20)} fill="#fcd34d" fontSize="10">h = {h.toFixed(1)} m</text>

          {/* Loop radius marker */}
          <text x="210" y={Math.max(50, 195 - R * 5.5 + 25)} textAnchor="middle" fill="#38bdf8" fontSize="11">R = {R} m</text>

          {/* Energy Bar Meters */}
          <g transform="translate(320, 30)">
            <rect x="0" y="0" width="150" height="70" rx="8" fill="#0f172a" stroke="#334155" />
            <text x="10" y="18" fill="#94a3b8" fontSize="10">ENERGY CONSERVATION</text>
            <text x="10" y="38" fill="#fcd34d" fontSize="9">PE (mgh): {Math.round(500 * 9.81 * h / 1000)} kJ</text>
            <rect x="10" y="42" width={Math.min(130, h * 1.5)} height="6" fill="#fcd34d" rx="3" />
            <text x="10" y="58" fill="#38bdf8" fontSize="9">KE (½mv²): {Math.round(500 * 9.81 * h / 1000)} kJ</text>
          </g>
        </svg>
      );
    } else if (game.slug === 'volcano-gas-laws') {
      const ventFactor = 1 - (values.ventOpenPercent * 0.5) / 100;
      const tempFactor = 1 - (values.coolantFlowPercent * 0.4) / 100;
      const curPressure = c.initialPressureBar * ventFactor * tempFactor;
      const isTarget = Math.abs(curPressure - c.targetPressureBar) <= 15;
      const isErupt = curPressure > 200;
      const status = isErupt ? '💥 CRITICAL ERUPTION RISK (>200 bar)' : isTarget ? '🟢 Safe Geothermal Energy Production' : curPressure < 80 ? '🔵 Depressurized / Energy Stalled' : '🟡 High Magmatic Pressure';

      readout = `Initial: ${c.initialPressureBar} bar at ${c.initialTempK} K · Vent Valve: ${values.ventOpenPercent}% · Coolant Flow: ${values.coolantFlowPercent}% · Chamber Pressure: ${curPressure.toFixed(1)} bar · ${status}`;

      graphic = (
        <svg viewBox="0 0 500 230" role="img" aria-label="Volcano magma chamber pressure model">
          {/* Volcano mountain shape */}
          <polygon points="50,210 220,70 280,70 450,210" fill="#292524" />
          <polygon points="215,70 250,95 285,70" fill="#1c1917" />

          {/* Subterranean Magma Chamber */}
          <ellipse cx="250" cy="165" rx="90" ry="45" fill="#ea580c" opacity="0.9" />
          <ellipse cx="250" cy="165" rx="80" ry="38" fill="#f97316" />
          <text x="250" y="170" textAnchor="middle" fill="#fef08a" fontSize="12" fontWeight="bold">MAGMA RESERVOIR</text>

          {/* Geothermal Steam Vent Tube & Jet */}
          <line x1="230" y1="125" x2="230" y2="40" stroke="#78716c" strokeWidth="8" />
          {values.ventOpenPercent > 0 && (
            <path
              d={`M 225 40 Q 220 15 210 5 Q 235 10 230 40`}
              fill="#e2e8f0"
              opacity={values.ventOpenPercent / 100}
            />
          )}

          {/* Coolant Injection Tube */}
          <line x1="270" y1="125" x2="270" y2="55" stroke="#0284c7" strokeWidth="6" />

          {/* Pressure Dial Gauge on corner */}
          <g transform="translate(360, 40)">
            <circle cx="45" cy="45" r="40" fill="#0f172a" stroke="#475569" strokeWidth="3" />
            <path d="M 15 60 A 35 35 0 1 1 75 60" fill="none" stroke="#e2e8f0" strokeWidth="5" />
            {/* Safe zone arc in green */}
            <path d="M 32 20 A 35 35 0 0 1 58 20" fill="none" stroke="#22c55e" strokeWidth="5" />
            {/* Needle */}
            <line
              x1="45"
              y1="45"
              x2={45 + 30 * Math.cos(((curPressure / 350) * Math.PI) + Math.PI * 0.8)}
              y2={45 + 30 * Math.sin(((curPressure / 350) * Math.PI) + Math.PI * 0.8)}
              stroke="#ef4444"
              strokeWidth="2.5"
            />
            <text x="45" y="55" textAnchor="middle" fill="#f8fafc" fontSize="10" fontWeight="bold">{Math.round(curPressure)} bar</text>
            <text x="45" y="70" textAnchor="middle" fill="#94a3b8" fontSize="8">PRESSURE</text>
          </g>
        </svg>
      );
    } else if (game.slug === 'ecosystem-balance') {
      const grass = c.grassBiomassTons;
      const h = values.herbivores;
      const p = values.predators;

      const herbRatio = (h * 10) / grass; // Ideal is ~1.0
      const predRatio = p > 0 ? (p * 10) / h : 0; // Ideal is ~1.0
      const isBalanced = Math.abs(herbRatio - 1) < 0.25 && Math.abs(predRatio - 1) < 0.35;
      const status = isBalanced
        ? '🟢 Balanced 10% Trophic Pyramid'
        : herbRatio > 1.4
          ? '🔴 Overgrazing Threat (Herbivores depleting grassland)'
          : predRatio > 1.4
            ? '🟡 Predator Overpopulation (Prey scarcity)'
            : '🔵 Unsustainable Ecological Ratio';

      readout = `Grassland Biomass: ${grass} tons · Herbivore Population: ${h} (Target ~${c.targetHerbivores}) · Apex Predators: ${p} (Target ~${c.targetPredators}) · ${status}`;

      graphic = (
        <svg viewBox="0 0 500 220" role="img" aria-label="Ecological trophic pyramid model">
          {/* Trophic Pyramid Tiers */}
          {/* Base: Grassland Biomass */}
          <polygon points="120,200 380,200 340,140 160,140" fill="#15803d" />
          <text x="250" y="175" textAnchor="middle" fill="#f0fdf4" fontSize="13" fontWeight="bold">🌿 PRIMARY PRODUCERS: {grass} TONS</text>

          {/* Middle: Herbivores */}
          <polygon points="160,140 340,140 300,85 200,85" fill="#d97706" />
          <text x="250" y="118" textAnchor="middle" fill="#fef3c7" fontSize="13" fontWeight="bold">🦌 HERBIVORES: {h} HEAD</text>

          {/* Top: Predators */}
          <polygon points="200,85 300,85 250,25" fill="#7e22ce" />
          <text x="250" y="65" textAnchor="middle" fill="#faf5ff" fontSize="13" fontWeight="bold">🦁 APEX: {p}</text>

          {/* 10% Transfer Rule Banner */}
          <rect x="25" y="25" width="110" height="50" rx="8" fill="#0f172a" stroke="#334155" />
          <text x="80" y="44" textAnchor="middle" fill="#38bdf8" fontSize="11" fontWeight="bold">10% RULE</text>
          <text x="80" y="60" textAnchor="middle" fill="#94a3b8" fontSize="9">Trophic Efficiency</text>
        </svg>
      );
    }
  }

  // Interactive Target description text
  const target = !c ? ''
    : game.slug === 'orbital-slingshot' ? `Attain circular velocity v = √(GM/r) to place the satellite in orbit at ${c.radiusKm} km radius.`
    : game.slug === 'atom-builder' ? `Synthesize neutral ${c.name} (${c.symbol}) with atomic number Z=${c.z}, neutrons N=${c.n}, and electrons e=${c.e}.`
    : game.slug === 'dna-synthesizer' ? `Pair complementary mRNA bases to transcribe the template DNA [${(c.dnaStrand || []).join('-')}] and express ${c.targetPeptide}.`
    : game.slug === 'kinetic-rollercoaster' ? `Calculate and select the safe drop height to clear a loop of radius R = ${c.loopRadius} m (h ≥ 2.5R).`
    : game.slug === 'volcano-gas-laws' ? `Regulate vent bypass and coolant injection to stabilize subterranean chamber pressure at ${c.targetPressureBar} bar.`
    : `Balance herbivore and predator populations according to the 100:10:1 ecological trophic ratio.`;

  return (
    <section className="local-lab" aria-labelledby="lab-title">
      <header>
        <div>
          <span className="eyebrow">INTERACTIVE LAB · SERVER-VERIFIED</span>
          <h2 id="lab-title" tabIndex={-1} ref={heading}>{game.icon} {game.title}</h2>
        </div>
        <button onClick={onClose}>Back to catalogue</button>
      </header>

      <p className="lab-introduction">{game.modelInstructions || game.instructions}</p>

      <div className="lab-guidance">
        <div>
          <strong>Materials</strong>
          <ul>{(game.labMaterials || ['Virtual model controls']).map(item => <li key={item}>{item}</li>)}</ul>
        </div>
        <div>
          <strong>Setup</strong>
          <p>{game.labSetup || 'Follow the on-screen controls.'}</p>
          <strong>Safety</strong>
          <p>{game.labSafety || 'Virtual activity only. Physical science laboratories require trained supervision.'}</p>
        </div>
      </div>

      {error && <p role="alert" className="lab-error">{error}</p>}

      {!attempt ? (
        <button onClick={start} disabled={busy}>{busy ? 'Preparing your challenge…' : 'Retry challenge'}</button>
      ) : result ? (
        <div className="lab-result" role="status">
          <span className="eyebrow">EXPERIMENT RECORDED</span>
          <h3>{result.score} / 100 · +{result.xpEarned} XP</h3>
          <p>{result.explanation}</p>
          <p>Level {result.level} · {result.totalXp} total XP</p>
          {result.newBadges?.map((b: any) => (
            <p key={b.id}>{b.icon} Badge unlocked: {b.name}</p>
          ))}
          <button onClick={start} disabled={busy}>Try a new challenge</button>
        </div>
      ) : (
        <>
          <div className="lab-target">
            <span aria-hidden="true">◎</span>
            <div>
              <strong>YOUR MISSION</strong>
              <p>{target}</p>
            </div>
            <small>{Math.floor(secondsLeft / 60)}:{String(secondsLeft % 60).padStart(2, '0')} left · Up to {attempt.xpReward} XP</small>
          </div>

          <ol className="lab-steps">
            {(game.labSteps || ['Observe the scientific model.', 'Tune the controls.', 'Submit and record your verified result.']).map((step, i) => (
              <li key={step}><b>{i + 1}</b>{step}</li>
            ))}
          </ol>

          <div className="lab-workspace">
            <div className="lab-arena">
              <div className="lab-workspace-label">
                <span>01 · OBSERVE THE MODEL</span>
                <span>LIVE PREVIEW</span>
              </div>
              {graphic}
              <p aria-live="polite">{readout}</p>
            </div>

            <fieldset disabled={busy || expired} className="lab-controls">
              <legend>Experiment controls</legend>
              <p className="lab-control-help">02 · Adjust parameters and verify how the system reacts.</p>

              {/* 1. Orbital Slingshot Controls */}
              {game.slug === 'orbital-slingshot' && (
                <>
                  {slider('velocity', 'Orbital Velocity', 4.0, 12.0, 0.05, 'km/s')}
                  {slider('angleDeg', 'Launch Angle', -20.0, 20.0, 0.5, '°')}
                </>
              )}

              {/* 2. Atom Builder Controls */}
              {game.slug === 'atom-builder' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                  <label className="lab-control">
                    <span>Protons (Z) <output>{values.protons}</output></span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" onClick={() => set('protons', Math.max(1, values.protons - 1))}>-</button>
                      <input type="range" min={1} max={20} value={values.protons} onChange={e => set('protons', Number(e.target.value))} />
                      <button type="button" onClick={() => set('protons', Math.min(20, values.protons + 1))}>+</button>
                    </div>
                  </label>

                  <label className="lab-control">
                    <span>Neutrons (N) <output>{values.neutrons}</output></span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" onClick={() => set('neutrons', Math.max(0, values.neutrons - 1))}>-</button>
                      <input type="range" min={0} max={25} value={values.neutrons} onChange={e => set('neutrons', Number(e.target.value))} />
                      <button type="button" onClick={() => set('neutrons', Math.min(25, values.neutrons + 1))}>+</button>
                    </div>
                  </label>

                  <label className="lab-control">
                    <span>Electrons (e⁻) <output>{values.electrons}</output></span>
                    <div style={{ display: 'flex', gap: '8px' }}>
                      <button type="button" onClick={() => set('electrons', Math.max(0, values.electrons - 1))}>-</button>
                      <input type="range" min={0} max={20} value={values.electrons} onChange={e => set('electrons', Number(e.target.value))} />
                      <button type="button" onClick={() => set('electrons', Math.min(20, values.electrons + 1))}>+</button>
                    </div>
                  </label>
                </div>
              )}

              {/* 3. DNA Synthesizer Controls */}
              {game.slug === 'dna-synthesizer' && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  <p style={{ margin: 0, fontSize: '12px', color: '#94a3b8' }}>Select complementary RNA bases in sequence (6 total):</p>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px' }}>
                    {['A', 'U', 'C', 'G'].map(b => (
                      <button
                        key={b}
                        type="button"
                        disabled={values.mrnaSequence.length >= 6}
                        onClick={() => set('mrnaSequence', [...values.mrnaSequence, b])}
                        style={{ padding: '12px', fontSize: '18px', fontWeight: 'bold' }}
                      >
                        {b}
                      </button>
                    ))}
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button
                      type="button"
                      disabled={values.mrnaSequence.length === 0}
                      onClick={() => set('mrnaSequence', values.mrnaSequence.slice(0, -1))}
                    >
                      ⌫ Backspace
                    </button>
                    <button
                      type="button"
                      disabled={values.mrnaSequence.length === 0}
                      onClick={() => set('mrnaSequence', [])}
                    >
                      Clear
                    </button>
                  </div>
                </div>
              )}

              {/* 4. Kinetic Rollercoaster Controls */}
              {game.slug === 'kinetic-rollercoaster' && (
                slider('dropHeight', 'Drop Tower Height (h)', 15, 90, 0.5, 'm')
              )}

              {/* 5. Volcano Gas Laws Controls */}
              {game.slug === 'volcano-gas-laws' && (
                <>
                  {slider('ventOpenPercent', 'Geothermal Vent Bypass', 0, 100, 1, '%')}
                  {slider('coolantFlowPercent', 'Coolant Injection Rate', 0, 100, 1, '%')}
                </>
              )}

              {/* 6. Ecosystem Balance Controls */}
              {game.slug === 'ecosystem-balance' && (
                <>
                  {slider('herbivores', 'Herbivore Herd Count', 10, 400, 5, 'heads')}
                  {slider('predators', 'Apex Predator Count', 0, 50, 1, 'individuals')}
                </>
              )}
            </fieldset>
          </div>

          <div className="lab-submit">
            <button
              className="btn-primary"
              onClick={submit}
              disabled={busy || expired || (game.slug === 'dna-synthesizer' && values.mrnaSequence.length !== 6)}
            >
              {busy ? 'Recording…' : error ? 'Retry recording result' : 'Record experiment & earn XP'}
            </button>
            <small>Expires at {new Date(attempt.expiresAt).toLocaleTimeString()} · {game.labUnits || 'Readings use standard science units'} · server-verified</small>
          </div>

          {expired && (
            <p role="status">This run expired. <button onClick={start} disabled={busy}>Start a fresh challenge</button></p>
          )}
        </>
      )}

      <aside className="lab-limits">
        <strong>Model & scientific limits</strong>
        <p>{game.modelLimits}</p>
        <small>Live readings are illustrative previews. Scores and rewards are calculated by the server from your submitted experiment settings.</small>
      </aside>
    </section>
  );
}

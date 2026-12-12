import React from 'react';
import {
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  Circle,
  Compass,
  Crosshair,
  FlaskConical,
  GraduationCap,
  RotateCcw,
} from 'lucide-react';
import {
  EXPLAIN_CARDS,
  FIBRE_PRESETS,
  MEDIUM_PRESETS,
  MISCONCEPTION_QUESTIONS,
  TEACHER_PRESETS,
} from '../data/curriculum';
import {
  selectFibreResult,
  selectInterfaceResult,
  selectPrismResult,
  useStudioStore,
  type DrawerMode,
} from '../store/useStudioStore';
import { OpticalPlots } from './OpticalPlots';

export const WorkbenchPanels: React.FC = () => {
  const state = useStudioStore();
  const interfaceRes = selectInterfaceResult(state);
  const prismRes = selectPrismResult(state);
  const fibreRes = selectFibreResult(state);

  const tabs: Array<{ id: DrawerMode; label: string; icon: React.ReactNode }> = [
    { id: 'explore', label: 'Explore', icon: <Compass size={14} aria-hidden="true" /> },
    { id: 'explain', label: 'Explain', icon: <BookOpen size={14} aria-hidden="true" /> },
    { id: 'investigate', label: 'Investigate', icon: <FlaskConical size={14} aria-hidden="true" /> },
    { id: 'teacher', label: 'Teacher', icon: <GraduationCap size={14} aria-hidden="true" /> },
  ];

  // Mission completion logic
  const m1Done = state.inquiry.measuredCriticalPairs.length >= 2;
  const m2Done = state.inquiry.verifiedLowToHighNoTIR;
  const m3Done = state.inquiry.achievedPrism90 && state.inquiry.achievedPrism180;
  const m4Done = state.inquiry.verifiedFibreGuided && state.inquiry.verifiedFibreLeaked;
  const completedCount = [m1Done, m2Done, m3Done, m4Done].filter(Boolean).length;

  return (
    <aside className="workbench-drawer" aria-label="Laboratory controls and learning drawer">
      <div className="drawer-tabs" role="tablist" aria-label="Learning mode">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={state.drawerMode === t.id}
            className={`drawer-tab ${state.drawerMode === t.id ? 'is-active' : ''}`}
            onClick={() => state.setDrawerMode(t.id)}
          >
            {t.icon}
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      <div className="drawer-body">
        {/* ============================================================ */}
        {/* EXPLORE TAB                                                  */}
        {/* ============================================================ */}
        {state.drawerMode === 'explore' && (
          <>
            {state.apparatus === 'interface' && (
              <>
                <section className="panel-section">
                  <div className="section-heading">
                    <h2>Interface Goniometer</h2>
                    <span className="tier-tag g10">
                      {state.gradeTier === 'grade10' ? 'Grade 10' : 'Grade 12'}
                    </span>
                  </div>

                  <div className="control-group">
                    <div className="control-header">
                      <label htmlFor="slider-incidence">Incidence Angle θᵢ</label>
                      <span className="control-readout">{state.incidenceDeg.toFixed(2)}°</span>
                    </div>
                    <input
                      id="slider-incidence"
                      className="atelier-slider"
                      type="range"
                      min={0}
                      max={89.5}
                      step={0.1}
                      value={state.incidenceDeg}
                      onChange={(e) =>
                        state.setInterfaceParams({ incidenceDeg: parseFloat(e.target.value) })
                      }
                    />
                  </div>

                  <div className="action-row">
                    <button
                      type="button"
                      className="btn-sakura"
                      onClick={state.snapToCriticalAngle}
                      disabled={!interfaceRes.canTIR}
                      style={{ opacity: interfaceRes.canTIR ? 1 : 0.5 }}
                    >
                      <Crosshair size={14} aria-hidden="true" />
                      Snap to θc{' '}
                      {interfaceRes.criticalAngleDeg !== null
                        ? `(${interfaceRes.criticalAngleDeg.toFixed(2)}°)`
                        : '(None)'}
                    </button>
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={state.swapInterfaceMedia}
                    >
                      <ArrowLeftRight size={14} aria-hidden="true" />
                      Swap n₁ ↔ n₂
                    </button>
                  </div>
                </section>

                <section className="panel-section">
                  <div className="section-heading">
                    <h3>Medium 1 (Incident Dome)</h3>
                    <span className="control-readout">n₁ = {state.n1.toFixed(3)}</span>
                  </div>
                  <input
                    aria-label="Medium 1 refractive index"
                    className="atelier-slider"
                    type="range"
                    min={1.0}
                    max={2.45}
                    step={0.01}
                    value={state.n1}
                    onChange={(e) => state.setInterfaceParams({ n1: parseFloat(e.target.value) })}
                  />
                  <div className="preset-chip-row">
                    {MEDIUM_PRESETS.filter((m) =>
                      ['air', 'water', 'crown', 'flint', 'diamond'].includes(m.id)
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`preset-chip ${Math.abs(state.n1 - m.n) < 0.005 ? 'is-selected' : ''}`}
                        onClick={() => state.setInterfaceParams({ n1: m.n })}
                      >
                        {m.name} ({m.n})
                      </button>
                    ))}
                  </div>
                </section>

                <section className="panel-section">
                  <div className="section-heading">
                    <h3>Medium 2 (Upper Medium)</h3>
                    <span className="control-readout">n₂ = {state.n2.toFixed(3)}</span>
                  </div>
                  <input
                    aria-label="Medium 2 refractive index"
                    className="atelier-slider"
                    type="range"
                    min={1.0}
                    max={2.45}
                    step={0.01}
                    value={state.n2}
                    onChange={(e) => state.setInterfaceParams({ n2: parseFloat(e.target.value) })}
                  />
                  <div className="preset-chip-row">
                    {MEDIUM_PRESETS.filter((m) =>
                      ['air', 'water', 'crown', 'flint'].includes(m.id)
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        className={`preset-chip ${Math.abs(state.n2 - m.n) < 0.005 ? 'is-selected' : ''}`}
                        onClick={() => state.setInterfaceParams({ n2: m.n })}
                      >
                        {m.name} ({m.n})
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {state.apparatus === 'prism' && (
              <>
                <section className="panel-section">
                  <div className="section-heading">
                    <h2>45°–90°–45° Reflecting Prism</h2>
                    <span className="tier-tag g12">Grade 12</span>
                  </div>

                  <div className="preset-chip-row">
                    <button
                      type="button"
                      className={`preset-chip ${Math.abs(state.prismRotationDeg - 0) < 1 ? 'is-selected' : ''}`}
                      onClick={() => state.setPrismParams({ prismRotationDeg: 0 })}
                    >
                      90° Periscope Bend (0°)
                    </button>
                    <button
                      type="button"
                      className={`preset-chip ${Math.abs(state.prismRotationDeg - 135) < 1 ? 'is-selected' : ''}`}
                      onClick={() => state.setPrismParams({ prismRotationDeg: 135 })}
                    >
                      180° Porro Retro (135°)
                    </button>
                    <button
                      type="button"
                      className={`preset-chip ${Math.abs(state.prismRotationDeg - 45) < 1 ? 'is-selected' : ''}`}
                      onClick={() => state.setPrismParams({ prismRotationDeg: 45 })}
                    >
                      45° Oblique Sweep
                    </button>
                  </div>

                  <div className="control-group">
                    <div className="control-header">
                      <label htmlFor="slider-prism-rot">Rotary Table Angle φ</label>
                      <span className="control-readout">{state.prismRotationDeg.toFixed(1)}°</span>
                    </div>
                    <input
                      id="slider-prism-rot"
                      className="atelier-slider"
                      type="range"
                      min={0}
                      max={359.5}
                      step={0.5}
                      value={state.prismRotationDeg}
                      onChange={(e) =>
                        state.setPrismParams({ prismRotationDeg: parseFloat(e.target.value) })
                      }
                    />
                  </div>

                  <div className="control-group">
                    <div className="control-header">
                      <label htmlFor="slider-prism-n">Prism Index n_prism</label>
                      <span className="control-readout">{state.nPrism.toFixed(3)}</span>
                    </div>
                    <input
                      id="slider-prism-n"
                      className="atelier-slider"
                      type="range"
                      min={1.0}
                      max={2.0}
                      step={0.01}
                      value={state.nPrism}
                      onChange={(e) =>
                        state.setPrismParams({ nPrism: parseFloat(e.target.value) })
                      }
                    />
                    <div className="preset-chip-row">
                      <button
                        type="button"
                        className={`preset-chip ${Math.abs(state.nPrism - 1.333) < 0.01 ? 'is-selected' : ''}`}
                        onClick={() => state.setPrismParams({ nPrism: 1.333 })}
                      >
                        Water (1.333 — Leaks!)
                      </button>
                      <button
                        type="button"
                        className={`preset-chip ${Math.abs(state.nPrism - 1.5) < 0.01 ? 'is-selected' : ''}`}
                        onClick={() => state.setPrismParams({ nPrism: 1.5 })}
                      >
                        Crown Glass (1.50)
                      </button>
                      <button
                        type="button"
                        className={`preset-chip ${Math.abs(state.nPrism - 1.62) < 0.01 ? 'is-selected' : ''}`}
                        onClick={() => state.setPrismParams({ nPrism: 1.62 })}
                      >
                        Flint Glass (1.62)
                      </button>
                    </div>
                  </div>

                  <div className="control-group">
                    <div className="control-header">
                      <label htmlFor="slider-prism-offset">Beam Vertical Offset</label>
                      <span className="control-readout">
                        {state.prismBeamOffsetCm >= 0 ? '+' : ''}
                        {state.prismBeamOffsetCm.toFixed(2)} cm
                      </span>
                    </div>
                    <input
                      id="slider-prism-offset"
                      className="atelier-slider"
                      type="range"
                      min={-1.8}
                      max={1.8}
                      step={0.05}
                      value={state.prismBeamOffsetCm}
                      onChange={(e) =>
                        state.setPrismParams({ prismBeamOffsetCm: parseFloat(e.target.value) })
                      }
                    />
                  </div>
                </section>
              </>
            )}

            {state.apparatus === 'fibre' && (
              <>
                <section className="panel-section">
                  <div className="section-heading">
                    <h2>Step-Index Optical Fibre</h2>
                    <span className="tier-tag g12">Grade 12</span>
                  </div>

                  <div className="control-group">
                    <div className="control-header">
                      <label htmlFor="slider-fibre-angle">External Launch Angle θ₀</label>
                      <span className="control-readout">
                        {state.launchAngleDeg >= 0 ? '+' : ''}
                        {state.launchAngleDeg.toFixed(2)}°
                      </span>
                    </div>
                    <input
                      id="slider-fibre-angle"
                      className="atelier-slider"
                      type="range"
                      min={-45}
                      max={45}
                      step={0.2}
                      value={state.launchAngleDeg}
                      onChange={(e) =>
                        state.setFibreParams({ launchAngleDeg: parseFloat(e.target.value) })
                      }
                    />
                  </div>

                  <div className="control-group">
                    <div className="control-header">
                      <label htmlFor="slider-fibre-core">Core Refractive Index n_core</label>
                      <span className="control-readout">{state.nCore.toFixed(3)}</span>
                    </div>
                    <input
                      id="slider-fibre-core"
                      className="atelier-slider"
                      type="range"
                      min={1.3}
                      max={1.9}
                      step={0.005}
                      value={state.nCore}
                      onChange={(e) =>
                        state.setFibreParams({ nCore: parseFloat(e.target.value) })
                      }
                    />
                  </div>

                  <div className="control-group">
                    <div className="control-header">
                      <label htmlFor="slider-fibre-clad">Cladding Index n_clad</label>
                      <span className="control-readout">{state.nClad.toFixed(3)}</span>
                    </div>
                    <input
                      id="slider-fibre-clad"
                      className="atelier-slider"
                      type="range"
                      min={1.0}
                      max={1.7}
                      step={0.005}
                      value={state.nClad}
                      onChange={(e) =>
                        state.setFibreParams({ nClad: parseFloat(e.target.value) })
                      }
                    />
                  </div>

                  <div className="preset-chip-row">
                    {FIBRE_PRESETS.map((fp) => (
                      <button
                        key={fp.id}
                        type="button"
                        className={`preset-chip ${
                          Math.abs(state.nCore - fp.nCore) < 0.004 &&
                          Math.abs(state.nClad - fp.nClad) < 0.004 &&
                          Math.abs(state.nAmbient - fp.nAmbient) < 0.01
                            ? 'is-selected'
                            : ''
                        }`}
                        onClick={() =>
                          state.setFibreParams({
                            nCore: fp.nCore,
                            nClad: fp.nClad,
                            nAmbient: fp.nAmbient,
                            launchAngleDeg: fp.launchAngleDeg,
                          })
                        }
                      >
                        {fp.name}
                      </button>
                    ))}
                  </div>
                </section>
              </>
            )}

            {/* Shared Visual Overlay Controls */}
            <section className="panel-section">
              <div className="section-heading">
                <h3>Precision Overlays</h3>
                <button
                  type="button"
                  className="preset-chip"
                  onClick={state.resetStudio}
                  title="Reset parameters to defaults"
                >
                  <RotateCcw size={12} aria-hidden="true" /> Reset
                </button>
              </div>
              <div className="toggle-list">
                <label className="toggle-item">
                  <span>Show dashed virtual ray extensions</span>
                  <input
                    type="checkbox"
                    checked={state.showVirtualExtensions}
                    onChange={() => state.toggleOption('showVirtualExtensions')}
                  />
                </label>
                {state.apparatus === 'interface' && (
                  <>
                    <label className="toggle-item">
                      <span>Show angle arcs (θᵢ, θₜ)</span>
                      <input
                        type="checkbox"
                        checked={state.showAngleArcs}
                        onChange={() => state.toggleOption('showAngleArcs')}
                      />
                    </label>
                    <label className="toggle-item">
                      <span>Show Fresnel R / T intensity plate</span>
                      <input
                        type="checkbox"
                        checked={state.showFresnelLabels}
                        onChange={() => state.toggleOption('showFresnelLabels')}
                      />
                    </label>
                    {state.gradeTier === 'grade12' && (
                      <label className="toggle-item">
                        <span>Show evanescent field depth (TIR)</span>
                        <input
                          type="checkbox"
                          checked={state.showEvanescentWave}
                          onChange={() => state.toggleOption('showEvanescentWave')}
                        />
                      </label>
                    )}
                  </>
                )}
                {state.apparatus === 'prism' && (
                  <label className="toggle-item">
                    <span>Dual rays A &amp; B (show image inversion)</span>
                    <input
                      type="checkbox"
                      checked={state.showDualPrismRays}
                      onChange={() => state.toggleOption('showDualPrismRays')}
                    />
                  </label>
                )}
                {state.apparatus === 'fibre' && (
                  <label className="toggle-item">
                    <span>Show shaded acceptance cone (±θa)</span>
                    <input
                      type="checkbox"
                      checked={state.showAcceptanceCone}
                      onChange={() => state.toggleOption('showAcceptanceCone')}
                    />
                  </label>
                )}
              </div>
            </section>

            {/* Live Compact Scientific Plot right in Explore for Grade 12 */}
            {state.gradeTier === 'grade12' && <OpticalPlots />}
          </>
        )}

        {/* ============================================================ */}
        {/* EXPLAIN TAB                                                  */}
        {/* ============================================================ */}
        {state.drawerMode === 'explain' && (
          <>
            <section className="panel-section">
              <div className="section-heading">
                <h2>Concept Architecture</h2>
                <span className={`tier-tag ${state.gradeTier === 'grade10' ? 'g10' : 'g12'}`}>
                  {state.gradeTier === 'grade10' ? 'Grade 10 View' : 'Grade 12 Full Depth'}
                </span>
              </div>
              {EXPLAIN_CARDS.filter((c) =>
                state.gradeTier === 'grade10' ? c.tier === 'Grade 10 Foundation' || c.id === 'critical-angle-law' : true
              ).map((card) => (
                <article key={card.id} className="editorial-card">
                  <div className="section-heading">
                    <h4>{card.title}</h4>
                    <span
                      className={`tier-tag ${
                        card.tier === 'Grade 10 Foundation'
                          ? 'g10'
                          : card.tier === 'Grade 12 Board'
                            ? 'g12'
                            : 'enrich'
                      }`}
                    >
                      {card.tier}
                    </span>
                  </div>
                  {card.equation && <div className="equation-plate">{card.equation}</div>}
                  <p>{card.body}</p>
                  <div className="takeaway-note">{card.keyTakeaway}</div>
                </article>
              ))}
            </section>

            <section className="panel-section">
              <OpticalPlots />
            </section>
          </>
        )}

        {/* ============================================================ */}
        {/* INVESTIGATE TAB                                              */}
        {/* ============================================================ */}
        {state.drawerMode === 'investigate' && (
          <>
            <section className="panel-section">
              <div className="section-heading">
                <h2>Guided Inquiry Missions</h2>
                <span className="tier-tag g12 mono">{completedCount} / 4 verified</span>
              </div>

              <div className={`mission-item ${m1Done ? 'is-done' : ''}`}>
                <div className="mission-head">
                  <span className="mission-title">
                    {m1Done ? (
                      <CheckCircle2 size={16} color="#1F6E75" aria-hidden="true" />
                    ) : (
                      <Circle size={16} color="#A8834B" aria-hidden="true" />
                    )}
                    1. Measure θc for Two Medium Pairs
                  </span>
                  <span className="tier-tag g10">G10 &amp; G12</span>
                </div>
                <p className="mission-desc">
                  Sweep the laser onto θc (within ±1.2°) for two distinct denser→rarer pairs (e.g.,
                  Crown Glass→Air 41.81° &amp; Water→Air 48.61°). Logged pairs:{' '}
                  <strong className="mono">
                    {state.inquiry.measuredCriticalPairs.length > 0
                      ? state.inquiry.measuredCriticalPairs.join(', ')
                      : 'none yet'}
                  </strong>
                  .
                </p>
              </div>

              <div className={`mission-item ${m2Done ? 'is-done' : ''}`}>
                <div className="mission-head">
                  <span className="mission-title">
                    {m2Done ? (
                      <CheckCircle2 size={16} color="#1F6E75" aria-hidden="true" />
                    ) : (
                      <Circle size={16} color="#A8834B" aria-hidden="true" />
                    )}
                    2. Prove Low-to-High n Cannot TIR
                  </span>
                  <span className="tier-tag g10">G10 &amp; G12</span>
                </div>
                <p className="mission-desc">
                  Click <strong>Swap n₁ ↔ n₂</strong> so n₁ &lt; n₂ (e.g., Air → Glass) and sweep
                  θᵢ ≥ 60° to confirm the ray bends toward the normal with zero TIR.
                </p>
              </div>

              <div className={`mission-item ${m3Done ? 'is-done' : ''}`}>
                <div className="mission-head">
                  <span className="mission-title">
                    {m3Done ? (
                      <CheckCircle2 size={16} color="#1F6E75" aria-hidden="true" />
                    ) : (
                      <Circle size={16} color="#A8834B" aria-hidden="true" />
                    )}
                    3. Achieve 90° &amp; 180° Prism TIR
                  </span>
                  <span className="tier-tag g12">Grade 12</span>
                </div>
                <p className="mission-desc">
                  In <strong>Reflecting Prism</strong> mode, configure both a 90° bend (
                  {state.inquiry.achievedPrism90 ? '✓' : 'pending'}) and a 180° Porro
                  retroreflection ({state.inquiry.achievedPrism180 ? '✓' : 'pending'}). Bonus: drop
                  n below √2 to observe leakage.
                </p>
              </div>

              <div className={`mission-item ${m4Done ? 'is-done' : ''}`}>
                <div className="mission-head">
                  <span className="mission-title">
                    {m4Done ? (
                      <CheckCircle2 size={16} color="#1F6E75" aria-hidden="true" />
                    ) : (
                      <Circle size={16} color="#A8834B" aria-hidden="true" />
                    )}
                    4. Map Optical Fibre Acceptance Cone
                  </span>
                  <span className="tier-tag g12">Grade 12</span>
                </div>
                <p className="mission-desc">
                  In <strong>Optical Fibre</strong> mode (1.48 / 1.46), launch inside θa ≈ 14.03°
                  ({state.inquiry.verifiedFibreGuided ? '✓ guided' : 'pending'}) and outside θa (
                  {state.inquiry.verifiedFibreLeaked ? '✓ leak seen' : 'pending'}).
                </p>
              </div>
            </section>

            {/* Conceptual Misconception Checks */}
            <section className="panel-section">
              <div className="section-heading">
                <h2>Misconception Checks</h2>
                <span className="tier-tag enrich">Diagnostic</span>
              </div>

              {MISCONCEPTION_QUESTIONS.map((q) => {
                const chosen = state.quizAnswers[q.id];
                const answered = chosen !== undefined;
                return (
                  <article key={q.id} className="editorial-card">
                    <div className="section-heading">
                      <span className={`tier-tag ${q.tier === 'Grade 10' ? 'g10' : 'g12'}`}>
                        {q.tier}
                      </span>
                    </div>
                    <p style={{ color: 'var(--navy)', fontWeight: 500 }}>{q.prompt}</p>
                    <div className="quiz-options">
                      {q.options.map((opt, idx) => {
                        let cls = 'quiz-opt';
                        if (answered) {
                          if (idx === q.correctIndex) cls += ' is-correct';
                          else if (idx === chosen) cls += ' is-wrong';
                        }
                        return (
                          <button
                            key={idx}
                            type="button"
                            className={cls}
                            onClick={() => state.answerQuiz(q.id, idx)}
                          >
                            {opt}
                          </button>
                        );
                      })}
                    </div>
                    {answered && <div className="takeaway-note">{q.explanation}</div>}
                  </article>
                );
              })}
            </section>
          </>
        )}

        {/* ============================================================ */}
        {/* TEACHER TAB                                                  */}
        {/* ============================================================ */}
        {state.drawerMode === 'teacher' && (
          <>
            <section className="panel-section">
              <div className="section-heading">
                <h2>CBSE &amp; Oracle Verification Presets</h2>
                <span className="tier-tag g12">8 Demos</span>
              </div>
              {TEACHER_PRESETS.map((preset) => (
                <article key={preset.id} className="editorial-card">
                  <div className="section-heading">
                    <h4>{preset.title}</h4>
                    <span className={`tier-tag ${preset.level === 'Grade 10' ? 'g10' : 'g12'}`}>
                      {preset.level}
                    </span>
                  </div>
                  <p>{preset.summary}</p>
                  <div className="action-row">
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => state.applyTeacherPreset(preset.apparatus, preset.apply)}
                    >
                      Load on Optical Bench
                    </button>
                  </div>
                </article>
              ))}
            </section>

            <section className="panel-section">
              <div className="section-heading">
                <h3>Live Solver Telemetry</h3>
                <span className="tier-tag enrich">Exact</span>
              </div>
              <div className="editorial-card mono" style={{ fontSize: '12px' }}>
                {state.apparatus === 'interface' && (
                  <>
                    <div>Regime: {interfaceRes.regime}</div>
                    <div>
                      θc: {interfaceRes.criticalAngleDeg?.toFixed(4) ?? 'None'}° | θB:{' '}
                      {interfaceRes.brewsterAngleDeg?.toFixed(4) ?? 'None'}°
                    </div>
                    <div>
                      Rs: {(interfaceRes.fresnel.rs * 100).toFixed(2)}% | Rp:{' '}
                      {(interfaceRes.fresnel.rp * 100).toFixed(2)}%
                    </div>
                  </>
                )}
                {state.apparatus === 'prism' && (
                  <>
                    <div>Alignment: {prismRes.alignmentTag}</div>
                    <div>
                      Deviation δ: {prismRes.primaryDeviationDeg?.toFixed(3) ?? '—'}° | TIR count:{' '}
                      {prismRes.traces[0]?.tirCount ?? 0}
                    </div>
                    <div>n_min(45°): {prismRes.minIndexFor45TIR.toFixed(5)}</div>
                  </>
                )}
                {state.apparatus === 'fibre' && (
                  <>
                    <div>
                      NA: {fibreRes.numericalAperture.toFixed(5)} | θa:{' '}
                      {fibreRes.acceptanceAngleDeg.toFixed(3)}°
                    </div>
                    <div>
                      Core θc: {fibreRes.coreCriticalAngleDeg?.toFixed(3) ?? 'None'}° | θ_wall:{' '}
                      {fibreRes.wallIncidenceDeg?.toFixed(3) ?? '—'}°
                    </div>
                    <div>
                      Dispersion Δt/L: {fibreRes.intermodalDelayNsPerKm?.toFixed(2) ?? '—'} ns/km
                    </div>
                  </>
                )}
              </div>
            </section>
          </>
        )}
      </div>
    </aside>
  );
};

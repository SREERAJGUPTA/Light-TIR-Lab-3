import React from 'react';
import {
  Box,
  Cable,
  Compass,
  Flower2,
  Layers,
  Triangle,
} from 'lucide-react';
import { OpticalStage2D } from './components/OpticalStage2D';
import { OpticalStage3D } from './components/OpticalStage3D';
import { ObservationTableBar } from './components/ObservationTableBar';
import { SakuraPetalsOverlay } from './components/SakuraPetalsOverlay';
import { WorkbenchPanels } from './components/WorkbenchPanels';
import {
  selectFibreResult,
  selectInterfaceResult,
  selectPrismResult,
  useStudioStore,
} from './store/useStudioStore';

export const App: React.FC = () => {
  const state = useStudioStore();
  const interfaceRes = selectInterfaceResult(state);
  const prismRes = selectPrismResult(state);
  const fibreRes = selectFibreResult(state);

  const renderStatusRibbon = () => {
    if (state.apparatus === 'interface') {
      const badgeClass = interfaceRes.isTIR
        ? 'is-tir'
        : interfaceRes.isCritical
          ? 'is-critical'
          : interfaceRes.clippedAtAperture
            ? 'is-warn'
            : 'is-refracted';
      const badgeText = interfaceRes.isTIR
        ? 'Total Internal Reflection (R = 100%)'
        : interfaceRes.isCritical
          ? 'Critical Grazing Emergence (θₜ = 90°)'
          : interfaceRes.isMatchedMedia
            ? 'Matched Media (No Bending)'
            : interfaceRes.canTIR
              ? 'Partial Reflection + Refraction'
              : 'Low → High n (TIR Impossible)';

      return (
        <div className="stage-status-ribbon">
          <div className="metric-strip">
            <div className="metric-item">
              <span className="metric-label">Incidence θᵢ</span>
              <span className="metric-value">{interfaceRes.incidenceDeg.toFixed(2)}°</span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Transmitted θₜ</span>
              <span className="metric-value accent-teal">
                {interfaceRes.transmittedDeg !== null
                  ? `${interfaceRes.transmittedDeg.toFixed(2)}°`
                  : 'None (TIR)'}
              </span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Critical Angle θc</span>
              <span className="metric-value accent-sakura">
                {interfaceRes.criticalAngleDeg !== null
                  ? `${interfaceRes.criticalAngleDeg.toFixed(2)}°`
                  : 'Undefined (n₁ ≤ n₂)'}
              </span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Fresnel R / T</span>
              <span className="metric-value accent-gold">
                {(interfaceRes.fresnel.rUnpol * 100).toFixed(1)}% /{' '}
                {(interfaceRes.fresnel.tUnpol * 100).toFixed(1)}%
              </span>
            </div>
          </div>
          <span className={`regime-badge ${badgeClass}`}>{badgeText}</span>
        </div>
      );
    }

    if (state.apparatus === 'prism') {
      const badgeClass =
        prismRes.alignmentTag === '90°-bend' || prismRes.alignmentTag === '180°-retro'
          ? 'is-tir'
          : prismRes.hasLeakage
            ? 'is-warn'
            : 'is-refracted';
      const badgeText =
        prismRes.alignmentTag === '90°-bend'
          ? '90° Total Internal Reflection Bend'
          : prismRes.alignmentTag === '180°-retro'
            ? '180° Porro Retroreflection (A ↔ B Inverted)'
            : prismRes.hasLeakage
              ? 'Refraction Leakage (θ_face < θc)'
              : prismRes.alignmentTag === 'missed'
                ? 'Beam Misses Prism Aperture'
                : 'Oblique Prism Refraction';

      return (
        <div className="stage-status-ribbon">
          <div className="metric-strip">
            <div className="metric-item">
              <span className="metric-label">Table Angle φ</span>
              <span className="metric-value">{prismRes.rotationDeg.toFixed(1)}°</span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Total Deviation δ</span>
              <span className="metric-value accent-teal">
                {prismRes.primaryDeviationDeg !== null
                  ? `${prismRes.primaryDeviationDeg.toFixed(1)}°`
                  : '—'}
              </span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Internal TIR Bounces</span>
              <span className="metric-value accent-gold">
                {prismRes.traces[0]?.tirCount ?? 0} per ray
              </span>
            </div>
            <div className="metric-item">
              <span className="metric-label">Prism θc</span>
              <span className="metric-value accent-sakura">
                {prismRes.criticalAngleDeg !== null
                  ? `${prismRes.criticalAngleDeg.toFixed(2)}°`
                  : 'None'}
              </span>
            </div>
          </div>
          <span className={`regime-badge ${badgeClass}`}>{badgeText}</span>
        </div>
      );
    }

    // Fibre Status Ribbon
    const fibreBadgeClass = fibreRes.isGuided
      ? 'is-tir'
      : fibreRes.status === 'critical-boundary'
        ? 'is-critical'
        : 'is-warn';
    const fibreBadgeText = fibreRes.isGuided
      ? `Guided TIR Mode (${fibreRes.bounceCount} wall bounces)`
      : fibreRes.status === 'cladding-leak'
        ? 'Cladding Leakage (|θ₀| > θa)'
        : fibreRes.status === 'invalid-index'
          ? 'Cannot Guide (n_core ≤ n_clad)'
          : 'Clipped at Entrance Aperture';

    return (
      <div className="stage-status-ribbon">
        <div className="metric-strip">
          <div className="metric-item">
            <span className="metric-label">Launch θ₀</span>
            <span className="metric-value">{fibreRes.launchAngleDeg.toFixed(2)}°</span>
          </div>
          <div className="metric-item">
            <span className="metric-label">Numerical Aperture</span>
            <span className="metric-value accent-teal">
              {fibreRes.numericalAperture.toFixed(5)}
            </span>
          </div>
          <div className="metric-item">
            <span className="metric-label">Acceptance ±θa</span>
            <span className="metric-value accent-sakura">
              ±{fibreRes.acceptanceAngleDeg.toFixed(2)}°
            </span>
          </div>
          <div className="metric-item">
            <span className="metric-label">Core Wall θw / θc</span>
            <span className="metric-value accent-gold">
              {fibreRes.wallIncidenceDeg !== null
                ? `${fibreRes.wallIncidenceDeg.toFixed(2)}°`
                : '—'}{' '}
              /{' '}
              {fibreRes.coreCriticalAngleDeg !== null
                ? `${fibreRes.coreCriticalAngleDeg.toFixed(2)}°`
                : '—'}
            </span>
          </div>
        </div>
        <span className={`regime-badge ${fibreBadgeClass}`}>{fibreBadgeText}</span>
      </div>
    );
  };

  return (
    <>
      <SakuraPetalsOverlay visible={state.showPetals} />

      <div className="studio-shell">
        {/* Top Atelier Navigation Bar */}
        <header className="studio-header">
          <div className="brand-group">
            <div className="brand-seal" aria-hidden="true">
              03
            </div>
            <div className="brand-titles">
              <span className="brand-kicker">Sakura Atelier • The Light Atelier</span>
              <h1>Total Internal Reflection Studio</h1>
            </div>
          </div>

          <div className="header-controls">
            {/* Grade 10 vs Grade 12 Pedagogical Depth Toggle */}
            <div className="segmented-control" role="group" aria-label="Curriculum tier">
              <button
                type="button"
                className={`segmented-btn ${state.gradeTier === 'grade10' ? 'is-active' : ''}`}
                onClick={() => state.setGradeTier('grade10')}
              >
                Grade 10 Foundation
              </button>
              <button
                type="button"
                className={`segmented-btn ${state.gradeTier === 'grade12' ? 'is-active' : ''}`}
                onClick={() => state.setGradeTier('grade12')}
              >
                Grade 12 Depth
              </button>
            </div>

            {/* 2D Precision Scientific vs 3D Atelier View Switch */}
            <div className="segmented-control" role="group" aria-label="Optical stage view mode">
              <button
                type="button"
                className={`segmented-btn ${state.viewMode === '2d' ? 'is-active-teal' : ''}`}
                onClick={() => state.setViewMode('2d')}
              >
                <Layers size={14} aria-hidden="true" />
                2D Scientific
              </button>
              <button
                type="button"
                className={`segmented-btn ${state.viewMode === '3d' ? 'is-active-teal' : ''}`}
                onClick={() => state.setViewMode('3d')}
              >
                <Box size={14} aria-hidden="true" />
                3D Atelier
              </button>
            </div>

            {/* Subtle Atmospheric Petals Toggle */}
            <button
              type="button"
              className={`icon-pill-btn ${state.showPetals ? 'is-on' : ''}`}
              onClick={() => state.toggleOption('showPetals')}
              aria-pressed={state.showPetals}
              title="Toggle atmospheric drifting Sakura petals"
            >
              <Flower2 size={14} aria-hidden="true" />
              Petals
            </button>
          </div>
        </header>

        {/* Main Stage + Drawer */}
        <main className="studio-main">
          <div className="stage-column">
            {/* Apparatus Switcher */}
            <div className="apparatus-bar">
              <div className="segmented-control" role="tablist" aria-label="Optical apparatus">
                <button
                  type="button"
                  role="tab"
                  aria-selected={state.apparatus === 'interface'}
                  className={`segmented-btn ${state.apparatus === 'interface' ? 'is-active' : ''}`}
                  onClick={() => state.setApparatus('interface')}
                >
                  <Compass size={14} aria-hidden="true" />
                  Interface Goniometer
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={state.apparatus === 'prism'}
                  className={`segmented-btn ${state.apparatus === 'prism' ? 'is-active' : ''}`}
                  onClick={() => state.setApparatus('prism')}
                >
                  <Triangle size={14} aria-hidden="true" />
                  Reflecting Prism (90°/180°)
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={state.apparatus === 'fibre'}
                  className={`segmented-btn ${state.apparatus === 'fibre' ? 'is-active' : ''}`}
                  onClick={() => state.setApparatus('fibre')}
                >
                  <Cable size={14} aria-hidden="true" />
                  Step-Index Optical Fibre
                </button>
              </div>
            </div>

            {/* Active 2D or 3D Stage bound to exact same Zustand state */}
            <section className="stage-card" aria-label="Optical workbench stage">
              {state.viewMode === '2d' ? <OpticalStage2D /> : <OpticalStage3D />}
              {renderStatusRibbon()}
            </section>
          </div>

          <WorkbenchPanels />
        </main>

        {/* Exportable CSV Observation Log */}
        <ObservationTableBar />

        {/* Screen-Reader Live Region */}
        <div className="sr-only" aria-live="polite" aria-atomic="true">
          {state.liveAnnouncement}
        </div>
      </div>
    </>
  );
};

export default App;

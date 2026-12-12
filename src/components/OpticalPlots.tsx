import React, { useMemo } from 'react';
import {
  generateFibreNAPlotSeries,
  generateInterfacePlotSeries,
} from '../physics';
import { useStudioStore } from '../store/useStudioStore';

export const OpticalPlots: React.FC = () => {
  const apparatus = useStudioStore((s) => s.apparatus);
  const gradeTier = useStudioStore((s) => s.gradeTier);
  const n1 = useStudioStore((s) => s.n1);
  const n2 = useStudioStore((s) => s.n2);
  const incidenceDeg = useStudioStore((s) => s.incidenceDeg);
  const nPrism = useStudioStore((s) => s.nPrism);
  const nEnv = useStudioStore((s) => s.nEnv);
  const nCore = useStudioStore((s) => s.nCore);
  const nClad = useStudioStore((s) => s.nClad);
  const nAmbient = useStudioStore((s) => s.nAmbient);
  const setInterfaceParams = useStudioStore((s) => s.setInterfaceParams);

  // Use either interface pair or prism pair for Fresnel curves
  const effN1 = apparatus === 'prism' ? nPrism : n1;
  const effN2 = apparatus === 'prism' ? nEnv : n2;

  const series = useMemo(
    () => generateInterfacePlotSeries(effN1, effN2, 1.5),
    [effN1, effN2]
  );

  const fibreSeries = useMemo(
    () => generateFibreNAPlotSeries(nClad, nAmbient),
    [nClad, nAmbient]
  );

  // Plot geometry helpers
  const W = 360;
  const H = 165;
  const pad = { l: 38, r: 14, t: 14, b: 28 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const xAngle = (deg: number) => pad.l + (deg / 90) * plotW;
  const yPct = (frac: number) => pad.t + (1 - frac) * plotH;
  const yDeg = (deg: number) => pad.t + (1 - deg / 90) * plotH;

  const toPath = (pts: Array<{ x: number; y: number }>) =>
    pts
      .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');

  const rUnpolPath = toPath(
    series.points.map((p) => ({ x: xAngle(p.incidenceDeg), y: yPct(p.rUnpol) }))
  );
  const tUnpolPath = toPath(
    series.points.map((p) => ({ x: xAngle(p.incidenceDeg), y: yPct(p.tUnpol) }))
  );
  const rsPath = toPath(
    series.points.map((p) => ({ x: xAngle(p.incidenceDeg), y: yPct(p.rs) }))
  );
  const rpPath = toPath(
    series.points.map((p) => ({ x: xAngle(p.incidenceDeg), y: yPct(p.rp) }))
  );

  const refractedPts = series.points
    .filter((p) => p.transmittedDeg !== null)
    .map((p) => ({ x: xAngle(p.incidenceDeg), y: yDeg(p.transmittedDeg!) }));
  const refractedPath = toPath(refractedPts);

  const currentX = xAngle(apparatus === 'prism' ? 45 : incidenceDeg);

  if (apparatus === 'fibre') {
    const minN = fibreSeries[0]?.nCore ?? 1.4;
    const maxN = fibreSeries[fibreSeries.length - 1]?.nCore ?? 1.85;
    const spanN = Math.max(0.05, maxN - minN);
    const xN = (n: number) => pad.l + ((n - minN) / spanN) * plotW;
    const yNA = (na: number) => pad.t + (1 - Math.min(1.2, na) / 1.2) * plotH;
    const yAcc = (deg: number) => pad.t + (1 - deg / 90) * plotH;

    const naPath = toPath(fibreSeries.map((p) => ({ x: xN(p.nCore), y: yNA(p.na) })));
    const accPath = toPath(
      fibreSeries.map((p) => ({ x: xN(p.nCore), y: yAcc(p.acceptanceAngleDeg) }))
    );

    const curNA =
      nCore > nClad ? Math.sqrt(Math.max(0, nCore * nCore - nClad * nClad)) : 0;
    const curX = xN(Math.max(minN, Math.min(maxN, nCore)));

    return (
      <div className="plot-card">
        <div className="plot-header">
          <span className="plot-title">Fibre NA &amp; Acceptance Angle vs. n_core</span>
          <span className="tier-tag g12">Grade 12</span>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          role="img"
          aria-label="Graph of Numerical Aperture and Acceptance Half-Angle versus Core Refractive Index"
        >
          {/* Gridlines */}
          {[0, 0.3, 0.6, 0.9, 1.2].map((v) => (
            <g key={v}>
              <line
                x1={pad.l}
                y1={yNA(v)}
                x2={W - pad.r}
                y2={yNA(v)}
                stroke="rgba(198,167,123,0.28)"
                strokeWidth="1"
              />
              <text
                x={pad.l - 6}
                y={yNA(v) + 3.5}
                textAnchor="end"
                fontSize="9.5"
                fill="#55647F"
              >
                {v.toFixed(1)}
              </text>
            </g>
          ))}

          {/* Curves */}
          <path d={naPath} fill="none" stroke="#1F6E75" strokeWidth="2.2" />
          <path
            d={accPath}
            fill="none"
            stroke="#A8834B"
            strokeWidth="1.8"
            strokeDasharray="4 3"
          />

          {/* Live operating point */}
          <line
            x1={curX}
            y1={pad.t}
            x2={curX}
            y2={H - pad.b}
            stroke="#8F3152"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
          <circle cx={curX} cy={yNA(curNA)} r="4.2" fill="#1F6E75" stroke="#FFFDF9" strokeWidth="1.5" />

          {/* Axes labels */}
          <text x={pad.l + plotW / 2} y={H - 5} textAnchor="middle" fontSize="10" fill="#334361">
            Core index n_core (fixed n_clad = {nClad.toFixed(2)})
          </text>
          <text x={pad.l} y={H - 16} fontSize="9.5" fill="#55647F">
            {minN.toFixed(2)}
          </text>
          <text x={W - pad.r} y={H - 16} textAnchor="end" fontSize="9.5" fill="#55647F">
            {maxN.toFixed(2)}
          </text>
        </svg>
        <div className="plot-legend">
          <span className="legend-swatch">
            <span className="legend-dot" style={{ background: '#1F6E75' }} /> NA (left scale 0–1.2)
          </span>
          <span className="legend-swatch">
            <span className="legend-dot" style={{ background: '#A8834B' }} /> θa (0°–90°, dashed)
          </span>
        </div>
      </div>
    );
  }

  return (
    <>
      {/* Plot 1: Fresnel Reflectance R & Transmittance T vs Incidence Angle */}
      <div className="plot-card">
        <div className="plot-header">
          <span className="plot-title">
            Fresnel Intensity R(θᵢ) &amp; T(θᵢ) — {effN1.toFixed(2)} → {effN2.toFixed(2)}
          </span>
          <span className="tier-tag enrich">
            {gradeTier === 'grade12' ? 'Grade 12' : 'Visual'}
          </span>
        </div>
        <svg
          viewBox={`0 0 ${W} ${H}`}
          width="100%"
          role="img"
          aria-label="Graph of Fresnel reflectance and transmittance versus incidence angle"
          style={{ cursor: apparatus === 'interface' ? 'crosshair' : 'default' }}
          onClick={(e) => {
            if (apparatus !== 'interface') return;
            const rect = e.currentTarget.getBoundingClientRect();
            const relX = ((e.clientX - rect.left) / rect.width) * W;
            const deg = ((relX - pad.l) / plotW) * 90;
            if (deg >= 0 && deg <= 89.5) {
              setInterfaceParams({ incidenceDeg: deg });
            }
          }}
        >
          {/* Shaded TIR zone */}
          {series.criticalAngleDeg !== null && (
            <rect
              x={xAngle(series.criticalAngleDeg)}
              y={pad.t}
              width={Math.max(0, xAngle(90) - xAngle(series.criticalAngleDeg))}
              height={plotH}
              fill="rgba(198, 167, 123, 0.14)"
            />
          )}

          {/* Gridlines */}
          {[0, 0.25, 0.5, 0.75, 1].map((v) => (
            <g key={v}>
              <line
                x1={pad.l}
                y1={yPct(v)}
                x2={W - pad.r}
                y2={yPct(v)}
                stroke="rgba(198,167,123,0.26)"
                strokeWidth="1"
              />
              <text x={pad.l - 6} y={yPct(v) + 3.5} textAnchor="end" fontSize="9.5" fill="#55647F">
                {Math.round(v * 100)}%
              </text>
            </g>
          ))}

          {[0, 30, 60, 90].map((a) => (
            <g key={a}>
              <line
                x1={xAngle(a)}
                y1={pad.t}
                x2={xAngle(a)}
                y2={H - pad.b}
                stroke="rgba(198,167,123,0.2)"
                strokeWidth="1"
              />
              <text x={xAngle(a)} y={H - 14} textAnchor="middle" fontSize="9.5" fill="#55647F">
                {a}°
              </text>
            </g>
          ))}

          {/* Critical angle vertical marker */}
          {series.criticalAngleDeg !== null && (
            <g>
              <line
                x1={xAngle(series.criticalAngleDeg)}
                y1={pad.t}
                x2={xAngle(series.criticalAngleDeg)}
                y2={H - pad.b}
                stroke="#8F3152"
                strokeWidth="1.3"
                strokeDasharray="3 3"
              />
              <text
                x={Math.min(W - pad.r - 18, xAngle(series.criticalAngleDeg) + 4)}
                y={pad.t + 11}
                fontSize="9.5"
                fontWeight="600"
                fill="#8F3152"
              >
                θc {series.criticalAngleDeg.toFixed(1)}°
              </text>
            </g>
          )}

          {/* Optional Rs / Rp curves in Grade 12 */}
          {gradeTier === 'grade12' && (
            <>
              <path
                d={rsPath}
                fill="none"
                stroke="#C6A77B"
                strokeWidth="1.15"
                strokeDasharray="3 2"
              />
              <path
                d={rpPath}
                fill="none"
                stroke="#E8B7C8"
                strokeWidth="1.35"
                strokeDasharray="2 2"
              />
            </>
          )}

          {/* Main R & T curves */}
          <path d={tUnpolPath} fill="none" stroke="#1F6E75" strokeWidth="2.1" />
          <path d={rUnpolPath} fill="none" stroke="#A9364E" strokeWidth="2.2" />

          {/* Brewster angle dot */}
          {gradeTier === 'grade12' && series.brewsterAngleDeg !== null && (
            <circle
              cx={xAngle(series.brewsterAngleDeg)}
              cy={yPct(0)}
              r="3"
              fill="#8F3152"
            />
          )}

          {/* Current incidence indicator */}
          <line
            x1={currentX}
            y1={pad.t}
            x2={currentX}
            y2={H - pad.b}
            stroke="#14213D"
            strokeWidth="1.4"
          />

          <text x={pad.l + plotW / 2} y={H - 3} textAnchor="middle" fontSize="9.5" fill="#334361">
            Incidence angle θᵢ (click graph to scrub)
          </text>
        </svg>
        <div className="plot-legend">
          <span className="legend-swatch">
            <span className="legend-dot" style={{ background: '#A9364E' }} /> Reflected R
          </span>
          <span className="legend-swatch">
            <span className="legend-dot" style={{ background: '#1F6E75' }} /> Transmitted T
          </span>
          {gradeTier === 'grade12' && (
            <span className="legend-swatch">
              <span className="legend-dot" style={{ background: '#C6A77B' }} /> Rs / Rp (dashed)
            </span>
          )}
        </div>
      </div>

      {/* Plot 2: Refracted Angle theta_t vs theta_i */}
      {apparatus === 'interface' && (
        <div className="plot-card">
          <div className="plot-header">
            <span className="plot-title">Refracted Angle θₜ vs. θᵢ (Snell’s Law)</span>
            <span className="tier-tag g10">Snell Curve</span>
          </div>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            width="100%"
            role="img"
            aria-label="Graph of refracted angle versus incidence angle"
          >
            {/* Shaded TIR zone */}
            {series.criticalAngleDeg !== null && (
              <rect
                x={xAngle(series.criticalAngleDeg)}
                y={pad.t}
                width={Math.max(0, xAngle(90) - xAngle(series.criticalAngleDeg))}
                height={plotH}
                fill="rgba(198, 167, 123, 0.16)"
              />
            )}

            {[0, 30, 60, 90].map((v) => (
              <g key={v}>
                <line
                  x1={pad.l}
                  y1={yDeg(v)}
                  x2={W - pad.r}
                  y2={yDeg(v)}
                  stroke="rgba(198,167,123,0.24)"
                  strokeWidth="1"
                />
                <text x={pad.l - 6} y={yDeg(v) + 3.5} textAnchor="end" fontSize="9.5" fill="#55647F">
                  {v}°
                </text>
              </g>
            ))}

            {/* Reference diagonal theta_t = theta_i */}
            <line
              x1={xAngle(0)}
              y1={yDeg(0)}
              x2={xAngle(90)}
              y2={yDeg(90)}
              stroke="#9CA7B8"
              strokeWidth="1"
              strokeDasharray="3 3"
            />

            {/* Snell curve */}
            {refractedPath && (
              <path d={refractedPath} fill="none" stroke="#1F6E75" strokeWidth="2.2" />
            )}

            {/* Critical angle termination marker */}
            {series.criticalAngleDeg !== null && (
              <>
                <circle
                  cx={xAngle(series.criticalAngleDeg)}
                  cy={yDeg(90)}
                  r="4"
                  fill="#8F3152"
                  stroke="#FFFDF9"
                  strokeWidth="1.4"
                />
                <text
                  x={xAngle(Math.min(82, series.criticalAngleDeg + 14))}
                  y={pad.t + plotH / 2}
                  textAnchor="middle"
                  fontSize="10"
                  fontWeight="600"
                  fill="#76572B"
                >
                  TIR Zone
                </text>
              </>
            )}

            {/* Current angle vertical cursor */}
            <line
              x1={currentX}
              y1={pad.t}
              x2={currentX}
              y2={H - pad.b}
              stroke="#14213D"
              strokeWidth="1.2"
              strokeDasharray="2 2"
            />

            <text x={pad.l + plotW / 2} y={H - 3} textAnchor="middle" fontSize="9.5" fill="#334361">
              θᵢ (dashed line = no bending, n₁ = n₂)
            </text>
          </svg>
        </div>
      )}
    </>
  );
};

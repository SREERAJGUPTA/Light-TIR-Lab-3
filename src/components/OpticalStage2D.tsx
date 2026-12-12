import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  DEG_TO_RAD,
  type RayKind,
  type RaySegment,
  type Vec2,
} from '../physics';
import {
  selectFibreResult,
  selectInterfaceResult,
  selectPrismResult,
  useStudioStore,
} from '../store/useStudioStore';

// Convert 2D physics bench coordinates (cm, +y up) to SVG user space (y down)
const SCALE = 42; // px per cm
const VB_W = 1008;
const VB_H = 630;
const CX = VB_W / 2;
const CY = VB_H / 2;

function toSvg(p: Vec2, offsetXCm = 0, offsetYCm = 0): { x: number; y: number } {
  return {
    x: CX + (p.x + offsetXCm) * SCALE,
    y: CY - (p.y + offsetYCm) * SCALE,
  };
}

function rayColor(kind: RayKind): string {
  switch (kind) {
    case 'incident':
      return '#A9364E';
    case 'tir':
      return '#B67D2D';
    case 'reflected':
      return '#8D6D43';
    case 'transmitted':
      return '#1F6E75';
    case 'leaked':
      return '#B4532A';
    case 'virtual-extension':
      return '#605784';
  }
}

function rayStrokeWidth(seg: RaySegment): number {
  if (seg.dashed) return 1.8;
  if (seg.kind === 'incident' || seg.kind === 'tir') return 3.2;
  if (seg.kind === 'leaked') return 2.6;
  return 1.5 + 1.8 * Math.max(0.15, Math.min(1, seg.intensity));
}

function rayOpacity(seg: RaySegment): number {
  if (seg.dashed) return 0.72;
  if (seg.kind === 'incident' || seg.kind === 'tir') return 0.98;
  if (seg.kind === 'leaked') return 0.88;
  return Math.max(0.24, Math.min(0.98, 0.22 + 0.78 * seg.intensity));
}

function renderArrowhead(
  from: { x: number; y: number },
  to: { x: number; y: number },
  color: string,
  opacity: number,
  t = 0.54
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const len = Math.hypot(dx, dy);
  if (len < 32) return null;
  const mx = from.x + dx * t;
  const my = from.y + dy * t;
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  return (
    <polygon
      points="-6,-4 5,0 -6,4"
      fill={color}
      opacity={opacity}
      transform={`translate(${mx.toFixed(1)}, ${my.toFixed(1)}) rotate(${angle.toFixed(1)})`}
    />
  );
}

function mediumFill(n: number): string {
  if (n <= 1.02) return '#FFFBF4';
  if (n <= 1.38) return '#E2EFF0';
  if (n <= 1.55) return '#D7E7E9';
  if (n <= 1.85) return '#CBE0E5';
  return '#DFE6EE';
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startRad: number,
  endRad: number
): string {
  const x1 = cx + r * Math.cos(startRad);
  const y1 = cy + r * Math.sin(startRad);
  const x2 = cx + r * Math.cos(endRad);
  const y2 = cy + r * Math.sin(endRad);
  const delta = Math.abs(endRad - startRad);
  const largeArc = delta > Math.PI ? 1 : 0;
  const sweep = endRad > startRad ? 1 : 0;
  return `M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r} ${r} 0 ${largeArc} ${sweep} ${x2.toFixed(1)} ${y2.toFixed(1)}`;
}

export const OpticalStage2D: React.FC = () => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const [dragging, setDragging] = useState(false);

  const state = useStudioStore();
  const interfaceRes = useMemo(() => selectInterfaceResult(state), [
    state.n1,
    state.n2,
    state.incidenceDeg,
    state.showVirtualExtensions,
  ]);
  const prismRes = useMemo(() => selectPrismResult(state), [
    state.nPrism,
    state.nEnv,
    state.prismRotationDeg,
    state.prismBeamOffsetCm,
    state.showDualPrismRays,
    state.showVirtualExtensions,
  ]);
  const fibreRes = useMemo(() => selectFibreResult(state), [
    state.nCore,
    state.nClad,
    state.nAmbient,
    state.launchAngleDeg,
    state.launchOffsetRatio,
    state.showVirtualExtensions,
  ]);

  // Pointer-to-bench conversion
  const clientToBench = useCallback(
    (clientX: number, clientY: number, offsetXCm = 0, offsetYCm = 0): Vec2 | null => {
      const svg = svgRef.current;
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      const svgX = ((clientX - rect.left) / rect.width) * VB_W;
      const svgY = ((clientY - rect.top) / rect.height) * VB_H;
      return {
        x: (svgX - CX) / SCALE - offsetXCm,
        y: (CY - svgY) / SCALE - offsetYCm,
      };
    },
    []
  );

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      if (state.apparatus === 'interface') {
        const pt = clientToBench(clientX, clientY);
        if (!pt) return;
        // Laser lives in lower-left quadrant (x <= 0, y <= 0); incidence measured from negative y-axis
        const dx = Math.max(0, -pt.x);
        const dy = Math.max(0.01, -pt.y);
        const angleDeg = (Math.atan2(dx, dy) * 180) / Math.PI;
        state.setInterfaceParams({ incidenceDeg: Math.max(0, Math.min(89.5, angleDeg)) });
      } else if (state.apparatus === 'prism') {
        const pt = clientToBench(clientX, clientY, 0.8, 0);
        if (!pt) return;
        const rawDeg = (Math.atan2(pt.y, pt.x) * 180) / Math.PI;
        state.setPrismParams({ prismRotationDeg: (rawDeg + 360) % 360 });
      } else if (state.apparatus === 'fibre') {
        const pt = clientToBench(clientX, clientY, -3.4, 0);
        if (!pt) return;
        const y0 = state.launchOffsetRatio * (fibreRes.coreDiameterCm / 2);
        // Launch collimator sits to the left of (0, y0)
        const dx = Math.max(0.25, -pt.x);
        const dy = y0 - pt.y; // dragging emitter down aims beam UP (+launchAngleDeg)
        const deg = (Math.atan2(dy, dx) * 180) / Math.PI;
        state.setFibreParams({ launchAngleDeg: Math.max(-55, Math.min(55, deg)) });
      }
    },
    [clientToBench, fibreRes.coreDiameterCm, state]
  );

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragging) return;
    updateFromPointer(e.clientX, e.clientY);
  };

  const handlePointerUp = (e: React.PointerEvent<SVGSVGElement>) => {
    if (dragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setDragging(false);
    }
  };

  // Full keyboard accessibility on the 2D optical bench
  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    const fine = e.shiftKey;
    if (state.apparatus === 'interface') {
      const step = fine ? 0.1 : 1.0;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        state.setInterfaceParams({ incidenceDeg: state.incidenceDeg + step });
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        state.setInterfaceParams({ incidenceDeg: state.incidenceDeg - step });
      } else if (e.key === 'c' || e.key === 'C') {
        e.preventDefault();
        state.snapToCriticalAngle();
      }
    } else if (state.apparatus === 'prism') {
      const step = fine ? 1 : 5;
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        state.setPrismParams({ prismRotationDeg: state.prismRotationDeg + step });
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        state.setPrismParams({ prismRotationDeg: state.prismRotationDeg - step });
      }
    } else if (state.apparatus === 'fibre') {
      const step = fine ? 0.2 : 1.0;
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') {
        e.preventDefault();
        state.setFibreParams({ launchAngleDeg: state.launchAngleDeg + step });
      } else if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') {
        e.preventDefault();
        state.setFibreParams({ launchAngleDeg: state.launchAngleDeg - step });
      }
    }
  };

  const stageAriaLabel =
    state.apparatus === 'interface'
      ? `Interface Goniometer optical bench. Incidence angle ${state.incidenceDeg.toFixed(1)} degrees. Use Left and Right arrow keys to sweep incidence angle, Shift for 0.1 degree precision, or press C to snap to critical angle.`
      : state.apparatus === 'prism'
        ? `Right-Angle Reflecting Prism bench. Prism rotation ${state.prismRotationDeg.toFixed(1)} degrees. Use arrow keys to rotate prism.`
        : `Step-Index Optical Fibre bench. Launch angle ${state.launchAngleDeg.toFixed(1)} degrees. Use arrow keys to tune launch angle.`;

  // ========================================================================
  // Render Apparatus A: Interface Goniometer & Semicircular Dome
  // ========================================================================
  const renderInterfaceBench = () => {
    const rDomePx = interfaceRes.domeRadiusCm * SCALE;
    const goniometerPx = rDomePx + 36;
    const laserArmPx = rDomePx + 54;
    const thetaIRad = interfaceRes.incidenceDeg * DEG_TO_RAD;
    const laserX = CX - Math.sin(thetaIRad) * laserArmPx;
    const laserY = CY + Math.cos(thetaIRad) * laserArmPx;
    const laserRotDeg = (Math.atan2(CY - laserY, CX - laserX) * 180) / Math.PI;

    // Graduated protractor ticks
    const ticks: React.ReactNode[] = [];
    for (let deg = 0; deg < 360; deg += 5) {
      const isMajor = deg % 15 === 0;
      const rad = (deg - 90) * DEG_TO_RAD;
      const rIn = goniometerPx - (isMajor ? 10 : 5);
      const rOut = goniometerPx;
      ticks.push(
        <line
          key={deg}
          x1={CX + rIn * Math.cos(rad)}
          y1={CY + rIn * Math.sin(rad)}
          x2={CX + rOut * Math.cos(rad)}
          y2={CY + rOut * Math.sin(rad)}
          stroke={isMajor ? '#8A6B3F' : 'rgba(168, 131, 75, 0.45)'}
          strokeWidth={isMajor ? 1.3 : 0.8}
        />
      );
      // Display angle from normal (0° at top & bottom, 90° at horizon)
      if (deg % 30 === 0) {
        const fromNormal =
          deg <= 90 ? deg : deg <= 180 ? 180 - deg : deg <= 270 ? deg - 180 : 360 - deg;
        const rText = goniometerPx + 14;
        ticks.push(
          <text
            key={`lbl-${deg}`}
            x={CX + rText * Math.cos(rad)}
            y={CY + rText * Math.sin(rad) + 3.5}
            textAnchor="middle"
            fontSize="10"
            fontFamily="var(--font-mono)"
            fill="#55647F"
          >
            {fromNormal}°
          </text>
        );
      }
    }

    // Critical angle dashed indicator line in Medium 1
    const critRad =
      interfaceRes.criticalAngleDeg !== null
        ? interfaceRes.criticalAngleDeg * DEG_TO_RAD
        : null;

    return (
      <g>
        {/* Medium 2 upper half-plane (y > 0 => SVG y < CY) */}
        <rect
          x={0}
          y={0}
          width={VB_W}
          height={CY}
          fill={mediumFill(interfaceRes.n2)}
          opacity={0.72}
        />

        {/* Medium 1 lower background subtly warm */}
        <rect x={0} y={CY} width={VB_W} height={VB_H - CY} fill="#F8F3EA" opacity={0.6} />

        {/* Semicircular Optical Dome (Medium 1, y <= 0 => SVG y >= CY) */}
        <path
          d={`M ${CX - rDomePx} ${CY} A ${rDomePx} ${rDomePx} 0 0 0 ${CX + rDomePx} ${CY} Z`}
          fill={mediumFill(interfaceRes.n1)}
          stroke="#9BB5B9"
          strokeWidth="2"
        />
        {/* Delicate inner optical bevel highlight on dome */}
        <path
          d={`M ${CX - rDomePx + 5} ${CY + 3} A ${rDomePx - 5} ${rDomePx - 5} 0 0 0 ${CX + rDomePx - 5} ${CY + 3}`}
          fill="none"
          stroke="rgba(255, 255, 255, 0.72)"
          strokeWidth="2.5"
        />

        {/* Brass Goniometer Protractor Ring */}
        <circle
          cx={CX}
          cy={CY}
          r={goniometerPx}
          fill="none"
          stroke="#C6A77B"
          strokeWidth="2"
          opacity={0.85}
        />
        <circle
          cx={CX}
          cy={CY}
          r={goniometerPx - 12}
          fill="none"
          stroke="rgba(198, 167, 123, 0.35)"
          strokeWidth="1"
        />
        {ticks}

        {/* Flat Interface Horizon Line (y = 0) */}
        <line
          x1={32}
          y1={CY}
          x2={VB_W - 32}
          y2={CY}
          stroke="#7B8EA3"
          strokeWidth="1.6"
        />

        {/* Vertical Normal Line */}
        <line
          x1={CX}
          y1={36}
          x2={CX}
          y2={VB_H - 36}
          stroke="#6A7890"
          strokeWidth="1.3"
          strokeDasharray="6 5"
        />
        <text
          x={CX + 8}
          y={50}
          fontSize="11"
          fontWeight="600"
          fill="#55647F"
          letterSpacing="0.06em"
        >
          NORMAL (0°)
        </text>

        {/* Medium Labels */}
        <g>
          <rect
            x={32}
            y={28}
            width={186}
            height={44}
            rx={10}
            fill="rgba(255, 249, 240, 0.9)"
            stroke="rgba(198, 167, 123, 0.4)"
          />
          <text x={44} y={46} fontSize="10" fontWeight="600" fill="#55647F" letterSpacing="0.06em">
            MEDIUM 2 (UPPER)
          </text>
          <text x={44} y={63} fontSize="13.5" fontWeight="600" fill="#14213D" fontFamily="var(--font-mono)">
            n₂ = {interfaceRes.n2.toFixed(3)}
          </text>
        </g>

        <g>
          <rect
            x={32}
            y={VB_H - 72}
            width={196}
            height={44}
            rx={10}
            fill="rgba(255, 249, 240, 0.9)"
            stroke="rgba(198, 167, 123, 0.4)"
          />
          <text x={44} y={VB_H - 54} fontSize="10" fontWeight="600" fill="#55647F" letterSpacing="0.06em">
            MEDIUM 1 (SEMICIRCLE)
          </text>
          <text x={44} y={VB_H - 37} fontSize="13.5" fontWeight="600" fill="#14213D" fontFamily="var(--font-mono)">
            n₁ = {interfaceRes.n1.toFixed(3)}
          </text>
        </g>

        {/* Critical Angle Reference Marker */}
        {critRad !== null && (
          <g>
            <line
              x1={CX}
              y1={CY}
              x2={CX - Math.sin(critRad) * (goniometerPx - 6)}
              y2={CY + Math.cos(critRad) * (goniometerPx - 6)}
              stroke="#8F3152"
              strokeWidth="1.4"
              strokeDasharray="4 4"
              opacity={0.72}
            />
            <text
              x={CX - Math.sin(critRad) * (rDomePx * 0.72) - 8}
              y={CY + Math.cos(critRad) * (rDomePx * 0.72) + 12}
              textAnchor="end"
              fontSize="11"
              fontWeight="600"
              fontFamily="var(--font-mono)"
              fill="#8F3152"
            >
              θc = {interfaceRes.criticalAngleDeg!.toFixed(2)}°
            </text>
          </g>
        )}

        {/* Grade 12 Evanescent Wave Penetration Indicator during TIR */}
        {state.showEvanescentWave &&
          state.gradeTier === 'grade12' &&
          interfaceRes.isTIR && (
            <g opacity={0.85}>
              <path
                d={`M ${CX - 34} ${CY - 2} Q ${CX - 22} ${CY - 16}, ${CX - 10} ${CY - 2} T ${CX + 14} ${CY - 2} T ${CX + 38} ${CY - 2} T ${CX + 62} ${CY - 2}`}
                fill="none"
                stroke="#1F6E75"
                strokeWidth="1.8"
                strokeDasharray="3 2"
              />
              <text
                x={CX + 70}
                y={CY - 8}
                fontSize="10.5"
                fontFamily="var(--font-mono)"
                fill="#1F6E75"
                fontWeight="600"
              >
                Evanescent field (d_p ≈ {interfaceRes.evanescentDepthNm?.toFixed(0)} nm)
              </text>
            </g>
          )}

        {/* Angle Arcs */}
        {state.showAngleArcs && interfaceRes.incidenceDeg > 1.5 && (
          <g>
            {/* Incidence arc in lower-left */}
            <path
              d={describeArc(CX, CY, 58, Math.PI / 2, Math.PI / 2 + thetaIRad)}
              fill="none"
              stroke="#A9364E"
              strokeWidth="1.6"
            />
            <text
              x={CX - Math.sin(thetaIRad / 2) * 76}
              y={CY + Math.cos(thetaIRad / 2) * 76 + 4}
              textAnchor="middle"
              fontSize="11"
              fontFamily="var(--font-mono)"
              fontWeight="600"
              fill="#A9364E"
            >
              θᵢ {interfaceRes.incidenceDeg.toFixed(1)}°
            </text>

            {/* Reflection arc in lower-right */}
            {!interfaceRes.isMatchedMedia && (
              <path
                d={describeArc(CX, CY, 50, Math.PI / 2 - thetaIRad, Math.PI / 2)}
                fill="none"
                stroke={interfaceRes.isTIR ? '#B67D2D' : '#8D6D43'}
                strokeWidth="1.5"
                opacity={interfaceRes.isTIR ? 0.95 : 0.65}
              />
            )}

            {/* Transmitted arc in upper-right */}
            {interfaceRes.transmittedDeg !== null && interfaceRes.transmittedDeg > 1.5 && (
              <>
                <path
                  d={describeArc(
                    CX,
                    CY,
                    58,
                    -Math.PI / 2,
                    -Math.PI / 2 + interfaceRes.transmittedDeg * DEG_TO_RAD
                  )}
                  fill="none"
                  stroke="#1F6E75"
                  strokeWidth="1.6"
                />
                <text
                  x={CX + Math.sin((interfaceRes.transmittedDeg * DEG_TO_RAD) / 2) * 78}
                  y={CY - Math.cos((interfaceRes.transmittedDeg * DEG_TO_RAD) / 2) * 78}
                  textAnchor="middle"
                  fontSize="11"
                  fontFamily="var(--font-mono)"
                  fontWeight="600"
                  fill="#1F6E75"
                >
                  θₜ {interfaceRes.transmittedDeg.toFixed(1)}°
                </text>
              </>
            )}
          </g>
        )}

        {/* Optical Rays */}
        {interfaceRes.rays.map((seg, i) => {
          const p1 = toSvg(seg.from);
          const p2 = toSvg(seg.to);
          const color = rayColor(seg.kind);
          const op = rayOpacity(seg);
          const sw = rayStrokeWidth(seg);
          return (
            <g key={i}>
              {/* Subtle soft sheen behind TIR ray */}
              {seg.kind === 'tir' && (
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#E8C78B"
                  strokeWidth={sw + 5}
                  strokeLinecap="round"
                  opacity={0.34}
                />
              )}
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={color}
                strokeWidth={sw}
                strokeDasharray={seg.dashed ? '6 5' : undefined}
                strokeLinecap="round"
                opacity={op}
              />
              {!seg.dashed && renderArrowhead(p1, p2, color, op)}
            </g>
          );
        })}

        {/* Fresnel Percentage Callouts */}
        {state.showFresnelLabels && !interfaceRes.isMatchedMedia && (
          <g>
            <rect
              x={VB_W - 216}
              y={28}
              width={184}
              height={58}
              rx={10}
              fill="rgba(255, 249, 240, 0.92)"
              stroke="rgba(198, 167, 123, 0.42)"
            />
            <text x={VB_W - 202} y={48} fontSize="11" fontWeight="600" fill="#1F6E75" fontFamily="var(--font-mono)">
              Transmitted T: {(interfaceRes.fresnel.tUnpol * 100).toFixed(1)}%
            </text>
            <text x={VB_W - 202} y={68} fontSize="11" fontWeight="600" fill="#8F3152" fontFamily="var(--font-mono)">
              Reflected R:   {(interfaceRes.fresnel.rUnpol * 100).toFixed(1)}%
            </text>
          </g>
        )}

        {/* Point of Incidence Jewel */}
        <circle
          cx={CX}
          cy={CY}
          r={interfaceRes.isTIR ? 6.5 : 4.8}
          fill={interfaceRes.isTIR ? '#C6A77B' : '#FFF9F0'}
          stroke={interfaceRes.isTIR ? '#8F3152' : '#14213D'}
          strokeWidth="2"
        />

        {/* Draggable Polished Brass Laser Collimator */}
        <g
          transform={`translate(${laserX.toFixed(1)}, ${laserY.toFixed(1)}) rotate(${laserRotDeg.toFixed(1)})`}
          style={{ cursor: dragging ? 'grabbing' : 'grab' }}
        >
          {/* Subtle brass grip halo */}
          <circle cx={0} cy={0} r={24} fill="rgba(198, 167, 123, 0.16)" stroke="#C6A77B" strokeWidth="1" strokeDasharray="3 2" />
          {/* Machined brass body */}
          <rect
            x={-26}
            y={-10}
            width={42}
            height={20}
            rx={5}
            fill="url(#brassGrad)"
            stroke="#76572B"
            strokeWidth="1.4"
          />
          {/* Knurled collar */}
          <rect x={-16} y={-11.5} width={8} height={23} rx={2} fill="#8F6E3B" />
          {/* Aperture nozzle */}
          <rect x={16} y={-6} width={9} height={12} rx={2} fill="#253552" />
          {/* Ruby indicator band */}
          <rect x={5} y={-9} width={4} height={18} fill="#A9364E" />
        </g>
      </g>
    );
  };

  // ========================================================================
  // Render Apparatus B: Right-Angle Reflecting Prism (45°-90°-45°)
  // ========================================================================
  const renderPrismBench = () => {
    const offsetX = 0.8;
    const center = toSvg({ x: 0, y: 0 }, offsetX, 0);
    const tableRadiusPx = 195;

    const polyPoints = prismRes.vertices
      .map((v) => {
        const p = toSvg(v, offsetX, 0);
        return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
      })
      .join(' ');

    // Brass drag handle on perimeter of rotary table
    const handleRad = -prismRes.rotationDeg * DEG_TO_RAD;
    const handleX = center.x + Math.cos(handleRad) * tableRadiusPx;
    const handleY = center.y + Math.sin(handleRad) * tableRadiusPx;

    // Emitter block on left
    const emitterCenter = toSvg({ x: -9.5, y: state.prismBeamOffsetCm }, offsetX, 0);

    return (
      <g>
        {/* Subtle rotary table shadow & brass graduated ring */}
        <circle
          cx={center.x}
          cy={center.y}
          r={tableRadiusPx}
          fill="rgba(248, 243, 234, 0.85)"
          stroke="#C6A77B"
          strokeWidth="2.4"
        />
        <circle
          cx={center.x}
          cy={center.y}
          r={tableRadiusPx - 14}
          fill="none"
          stroke="rgba(198, 167, 123, 0.35)"
          strokeWidth="1"
        />

        {/* Rotary degree ticks */}
        {Array.from({ length: 72 }, (_, idx) => {
          const deg = idx * 5;
          const isMajor = deg % 15 === 0;
          const rad = -deg * DEG_TO_RAD;
          const r1 = tableRadiusPx - (isMajor ? 10 : 5);
          return (
            <line
              key={deg}
              x1={center.x + r1 * Math.cos(rad)}
              y1={center.y + r1 * Math.sin(rad)}
              x2={center.x + tableRadiusPx * Math.cos(rad)}
              y2={center.y + tableRadiusPx * Math.sin(rad)}
              stroke={isMajor ? '#8A6B3F' : 'rgba(168, 131, 75, 0.42)'}
              strokeWidth={isMajor ? 1.2 : 0.8}
            />
          );
        })}

        {/* Optical Glass 45°-90°-45° Prism */}
        <polygon
          points={polyPoints}
          fill={mediumFill(prismRes.nPrism)}
          fillOpacity={0.86}
          stroke="#597F85"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />

        {/* Face labels along outward normal */}
        {prismRes.faces.map((f) => {
          const mid = toSvg(
            {
              x: (f.a.x + f.b.x) / 2 + f.outwardNormal.x * 0.48,
              y: (f.a.y + f.b.y) / 2 + f.outwardNormal.y * 0.48,
            },
            offsetX,
            0
          );
          return (
            <text
              key={f.index}
              x={mid.x}
              y={mid.y + 3}
              textAnchor="middle"
              fontSize="10"
              fontWeight="600"
              fill="#55647F"
            >
              {f.name}
            </text>
          );
        })}

        {/* Prism Rays */}
        {prismRes.traces.map((trace) => (
          <g key={trace.rayId}>
            {trace.segments.map((seg, idx) => {
              const p1 = toSvg(seg.from, offsetX, 0);
              const p2 = toSvg(seg.to, offsetX, 0);
              // Give Ray B a slightly distinct deep teal/plum hue in dual-ray mode so inversion is unmistakable!
              const baseColor =
                trace.rayId === 'B' && !seg.dashed && seg.kind !== 'leaked'
                  ? '#1F6E75'
                  : rayColor(seg.kind);
              const op = rayOpacity(seg);
              const sw = rayStrokeWidth(seg);
              return (
                <g key={idx}>
                  {seg.kind === 'tir' && (
                    <line
                      x1={p1.x}
                      y1={p1.y}
                      x2={p2.x}
                      y2={p2.y}
                      stroke={trace.rayId === 'B' ? '#95CDD1' : '#E8C78B'}
                      strokeWidth={sw + 4}
                      strokeLinecap="round"
                      opacity={0.32}
                    />
                  )}
                  <line
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke={baseColor}
                    strokeWidth={sw}
                    strokeDasharray={seg.dashed ? '6 5' : undefined}
                    strokeLinecap="round"
                    opacity={op}
                  />
                  {!seg.dashed && renderArrowhead(p1, p2, baseColor, op, 0.56)}
                </g>
              );
            })}

            {/* Internal bounce markers */}
            {trace.events
              .filter((ev) => ev.outcome === 'tir' || ev.outcome === 'grazing')
              .map((ev, eIdx) => {
                const pt = toSvg(ev.point, offsetX, 0);
                return (
                  <g key={eIdx}>
                    <circle cx={pt.x} cy={pt.y} r={4.5} fill="#C6A77B" stroke="#8F3152" strokeWidth="1.5" />
                    {trace.rayId !== 'B' && (
                      <text
                        x={pt.x + 8}
                        y={pt.y - 8}
                        fontSize="10"
                        fontFamily="var(--font-mono)"
                        fontWeight="600"
                        fill="#76572B"
                      >
                        TIR {ev.incidenceDeg.toFixed(1)}°
                      </text>
                    )}
                  </g>
                );
              })}
          </g>
        ))}

        {/* Twin Collimator Housing on Left */}
        <g transform={`translate(${emitterCenter.x - 16}, ${emitterCenter.y})`}>
          <rect
            x={-28}
            y={-42}
            width={44}
            height={84}
            rx={8}
            fill="url(#brassGrad)"
            stroke="#76572B"
            strokeWidth="1.5"
          />
          <rect x={16} y={-34} width={9} height={68} rx={2} fill="#253552" />
          <text x={-6} y={-22} textAnchor="middle" fontSize="10" fontWeight="700" fill="#8F3152">
            A
          </text>
          {state.showDualPrismRays && (
            <text x={-6} y={30} textAnchor="middle" fontSize="10" fontWeight="700" fill="#1F6E75">
              B
            </text>
          )}
        </g>

        {/* Draggable Brass Rotation Handle */}
        <g style={{ cursor: dragging ? 'grabbing' : 'grab' }}>
          <circle
            cx={handleX}
            cy={handleY}
            r={13}
            fill="url(#brassGrad)"
            stroke="#76572B"
            strokeWidth="1.8"
          />
          <circle cx={handleX} cy={handleY} r={4.5} fill="#FFF9F0" />
        </g>

        {/* Info badge top-left */}
        <g>
          <rect
            x={28}
            y={26}
            width={220}
            height={58}
            rx={10}
            fill="rgba(255, 249, 240, 0.92)"
            stroke="rgba(198, 167, 123, 0.42)"
          />
          <text x={40} y={46} fontSize="11" fontWeight="600" fill="#14213D" fontFamily="var(--font-mono)">
            n_prism = {prismRes.nPrism.toFixed(2)} (min √2 = {prismRes.minIndexFor45TIR.toFixed(3)})
          </text>
          <text
            x={40}
            y={66}
            fontSize="11"
            fontWeight="600"
            fill={prismRes.supports45TIR ? '#1F6E75' : '#B4532A'}
            fontFamily="var(--font-mono)"
          >
            {prismRes.supports45TIR
              ? `45° TIR Ready (θc = ${prismRes.criticalAngleDeg?.toFixed(2)}°)`
              : `Below √2 threshold — 45° leaks!`}
          </text>
        </g>
      </g>
    );
  };

  // ========================================================================
  // Render Apparatus C: Step-Index Optical Fibre & Acceptance Cone
  // ========================================================================
  const renderFibreBench = () => {
    const offsetX = -3.4;
    const coreHalf = fibreRes.coreDiameterCm / 2;
    const cladHalf = coreHalf * 1.95;
    const jacketHalf = coreHalf * 2.45;
    const len = fibreRes.lengthCm;

    const topJacket = toSvg({ x: 0, y: jacketHalf }, offsetX, 0);
    const botJacket = toSvg({ x: len, y: -jacketHalf }, offsetX, 0);
    const topClad = toSvg({ x: 0, y: cladHalf }, offsetX, 0);
    const botClad = toSvg({ x: len, y: -cladHalf }, offsetX, 0);
    const topCore = toSvg({ x: 0, y: coreHalf }, offsetX, 0);
    const botCore = toSvg({ x: len, y: -coreHalf }, offsetX, 0);
    const axisLeft = toSvg({ x: -5.2, y: 0 }, offsetX, 0);
    const axisRight = toSvg({ x: len + 3.4, y: 0 }, offsetX, 0);

    // Acceptance cone geometry fanning left of (0, 0)
    const entryCenter = toSvg({ x: 0, y: 0 }, offsetX, 0);
    const coneLenPx = 225;
    const coneHalfRad = Math.min(78, fibreRes.acceptanceAngleDeg) * DEG_TO_RAD;
    const coneUpperX = entryCenter.x - Math.cos(coneHalfRad) * coneLenPx;
    const coneUpperY = entryCenter.y - Math.sin(coneHalfRad) * coneLenPx;
    const coneLowerX = entryCenter.x - Math.cos(coneHalfRad) * coneLenPx;
    const coneLowerY = entryCenter.y + Math.sin(coneHalfRad) * coneLenPx;

    // Brass launch collimator at start of incident ray
    const incSeg = fibreRes.rays[0];
    const incStart = toSvg(incSeg.from, offsetX, 0);
    const incEnd = toSvg(incSeg.to, offsetX, 0);
    const laserRot = (Math.atan2(incEnd.y - incStart.y, incEnd.x - incStart.x) * 180) / Math.PI;

    return (
      <g>
        {/* Shaded Acceptance Cone */}
        {state.showAcceptanceCone && fibreRes.canGuide && fibreRes.acceptanceAngleDeg > 0.5 && (
          <g>
            <polygon
              points={`${entryCenter.x},${entryCenter.y} ${coneUpperX.toFixed(1)},${coneUpperY.toFixed(1)} ${coneLowerX.toFixed(1)},${coneLowerY.toFixed(1)}`}
              fill="rgba(31, 110, 117, 0.12)"
              stroke="#1F6E75"
              strokeWidth="1.3"
              strokeDasharray="5 4"
            />
            <text
              x={coneUpperX + 10}
              y={coneUpperY - 8}
              fontSize="11"
              fontFamily="var(--font-mono)"
              fontWeight="600"
              fill="#1F6E75"
            >
              Acceptance Cone ±θa = ±{fibreRes.acceptanceAngleDeg.toFixed(2)}°
            </text>
          </g>
        )}

        {/* Outer Protective Buffer Jacket */}
        <rect
          x={topJacket.x}
          y={topJacket.y}
          width={botJacket.x - topJacket.x}
          height={botJacket.y - topJacket.y}
          rx={6}
          fill="#EDE4D5"
          stroke="#C6A77B"
          strokeWidth="1.6"
        />

        {/* Lower-index Cladding Layer */}
        <rect
          x={topClad.x}
          y={topClad.y}
          width={botClad.x - topClad.x}
          height={botClad.y - topClad.y}
          fill="#F5EFE4"
          stroke="#B59B74"
          strokeWidth="1.2"
        />

        {/* High-index Optical Core */}
        <rect
          x={topCore.x}
          y={topCore.y}
          width={botCore.x - topCore.x}
          height={botCore.y - topCore.y}
          fill="#D9EAEB"
          stroke="#4F8A90"
          strokeWidth="1.8"
        />

        {/* Optical Axis */}
        <line
          x1={axisLeft.x}
          y1={axisLeft.y}
          x2={axisRight.x}
          y2={axisRight.y}
          stroke="#6A7890"
          strokeWidth="1.1"
          strokeDasharray="6 5"
        />

        {/* Cleaved entrance brass ferrule collar */}
        <rect
          x={topJacket.x - 10}
          y={topJacket.y - 6}
          width={14}
          height={botJacket.y - topJacket.y + 12}
          rx={3}
          fill="url(#brassGrad)"
          stroke="#76572B"
          strokeWidth="1.3"
        />

        {/* Layer Labels */}
        <text x={topCore.x + 14} y={topJacket.y - 10} fontSize="10.5" fontWeight="600" fill="#76572B">
          Protective Buffer Jacket
        </text>
        <text x={topCore.x + 14} y={topClad.y + 16} fontSize="10.5" fontFamily="var(--font-mono)" fill="#55647F">
          Cladding: n_clad = {fibreRes.nClad.toFixed(3)}
        </text>
        <text
          x={botCore.x - 14}
          y={botCore.y - 10}
          textAnchor="end"
          fontSize="11"
          fontFamily="var(--font-mono)"
          fontWeight="600"
          fill="#1F6E75"
        >
          Core: n_core = {fibreRes.nCore.toFixed(3)}
        </text>

        {/* Traced Fibre Rays */}
        {fibreRes.rays.map((seg, i) => {
          const p1 = toSvg(seg.from, offsetX, 0);
          const p2 = toSvg(seg.to, offsetX, 0);
          const color = rayColor(seg.kind);
          const op = rayOpacity(seg);
          const sw = rayStrokeWidth(seg);
          return (
            <g key={i}>
              {seg.kind === 'tir' && (
                <line
                  x1={p1.x}
                  y1={p1.y}
                  x2={p2.x}
                  y2={p2.y}
                  stroke="#E8C78B"
                  strokeWidth={sw + 4}
                  strokeLinecap="round"
                  opacity={0.3}
                />
              )}
              <line
                x1={p1.x}
                y1={p1.y}
                x2={p2.x}
                y2={p2.y}
                stroke={color}
                strokeWidth={sw}
                strokeDasharray={seg.dashed ? '5 4' : undefined}
                strokeLinecap="round"
                opacity={op}
              />
              {!seg.dashed && renderArrowhead(p1, p2, color, op, 0.55)}
            </g>
          );
        })}

        {/* First Bounce Angle Callout */}
        {fibreRes.bounces.length > 0 && (
          <g>
            {fibreRes.bounces.slice(0, 6).map((b) => {
              const pt = toSvg(b.point, offsetX, 0);
              return (
                <circle
                  key={b.index}
                  cx={pt.x}
                  cy={pt.y}
                  r={4}
                  fill={b.isTIR ? '#C6A77B' : '#B4532A'}
                  stroke="#FFFDF9"
                  strokeWidth="1.2"
                />
              );
            })}
            {(() => {
              const first = fibreRes.bounces[0];
              const pt = toSvg(first.point, offsetX, 0);
              const labelY = first.wall === 'top' ? pt.y - 34 : pt.y + 44;
              return (
                <g>
                  <line
                    x1={pt.x}
                    y1={pt.y - 22}
                    x2={pt.x}
                    y2={pt.y + 22}
                    stroke="#6A7890"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={pt.x + 8}
                    y={labelY}
                    fontSize="10.5"
                    fontFamily="var(--font-mono)"
                    fontWeight="600"
                    fill={first.isTIR ? '#76572B' : '#B4532A'}
                  >
                    θ_wall = {first.wallIncidenceDeg.toFixed(2)}°{' '}
                    {first.isTIR ? '≥' : '<'} θc ({fibreRes.coreCriticalAngleDeg?.toFixed(2) ?? '—'}°)
                  </text>
                </g>
              );
            })()}
          </g>
        )}

        {/* Draggable Launch Laser Collimator */}
        <g
          transform={`translate(${incStart.x.toFixed(1)}, ${incStart.y.toFixed(1)}) rotate(${laserRot.toFixed(1)})`}
          style={{ cursor: dragging ? 'grabbing' : 'grab' }}
        >
          <circle cx={0} cy={0} r={22} fill="rgba(198, 167, 123, 0.16)" stroke="#C6A77B" strokeWidth="1" strokeDasharray="3 2" />
          <rect
            x={-26}
            y={-9}
            width={40}
            height={18}
            rx={4}
            fill="url(#brassGrad)"
            stroke="#76572B"
            strokeWidth="1.3"
          />
          <rect x={14} y={-5.5} width={8} height={11} rx={2} fill="#253552" />
          <rect x={4} y={-8} width={3.5} height={16} fill="#A9364E" />
        </g>

        {/* Top-Right Readout Plate */}
        <g>
          <rect
            x={VB_W - 236}
            y={26}
            width={208}
            height={62}
            rx={10}
            fill="rgba(255, 249, 240, 0.92)"
            stroke="rgba(198, 167, 123, 0.42)"
          />
          <text x={VB_W - 222} y={46} fontSize="11" fontWeight="600" fill="#1F6E75" fontFamily="var(--font-mono)">
            NA = {fibreRes.numericalAperture.toFixed(5)}
          </text>
          <text x={VB_W - 222} y={64} fontSize="11" fontWeight="600" fill="#14213D" fontFamily="var(--font-mono)">
            θa = {fibreRes.acceptanceAngleDeg.toFixed(2)}° (n₀ = {fibreRes.nAmbient.toFixed(2)})
          </text>
          <text x={VB_W - 222} y={80} fontSize="10" fill="#55647F" fontFamily="var(--font-mono)">
            Core θc = {fibreRes.coreCriticalAngleDeg !== null ? `${fibreRes.coreCriticalAngleDeg.toFixed(2)}°` : 'None'}
          </text>
        </g>
      </g>
    );
  };

  return (
    <div className="stage-viewport">
      <svg
        ref={svgRef}
        className="stage-svg"
        viewBox={`0 0 ${VB_W} ${VB_H}`}
        role="application"
        tabIndex={0}
        aria-label={stageAriaLabel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onKeyDown={handleKeyDown}
      >
        <defs>
          <linearGradient id="brassGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#E6D2AE" />
            <stop offset="48%" stopColor="#C6A77B" />
            <stop offset="100%" stopColor="#947240" />
          </linearGradient>
        </defs>

        {/* Subtle museum grid lines */}
        <g opacity={0.22}>
          {Array.from({ length: 24 }, (_, i) => (
            <line
              key={`gx-${i}`}
              x1={i * SCALE}
              y1={0}
              x2={i * SCALE}
              y2={VB_H}
              stroke="#C6A77B"
              strokeWidth="0.6"
            />
          ))}
          {Array.from({ length: 16 }, (_, i) => (
            <line
              key={`gy-${i}`}
              x1={0}
              y1={i * SCALE}
              x2={VB_W}
              y2={i * SCALE}
              stroke="#C6A77B"
              strokeWidth="0.6"
            />
          ))}
        </g>

        {state.apparatus === 'interface' && renderInterfaceBench()}
        {state.apparatus === 'prism' && renderPrismBench()}
        {state.apparatus === 'fibre' && renderFibreBench()}
      </svg>

      <div className="stage-2d-hint" aria-hidden="true">
        {state.apparatus === 'interface'
          ? 'Drag brass laser or use ← / → keys (Shift for 0.1° fine sweep, C for θc)'
          : state.apparatus === 'prism'
            ? 'Drag brass rotary ring or use ← / → keys to rotate 45°–90°–45° prism'
            : 'Drag launch collimator or use ↑ / ↓ keys to sweep across acceptance cone ±θa'}
      </div>
    </div>
  );
};

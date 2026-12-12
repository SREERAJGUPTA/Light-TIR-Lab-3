import { describe, expect, it } from 'vitest';
import {
  computeCriticalAngleDeg,
  computeFresnel,
  generateFibreNAPlotSeries,
  generateInterfacePlotSeries,
  solveInterface,
  solveOpticalFibre,
  solveRightAnglePrism,
} from '../index';

describe('03 TIR — Independent Numerical Verification Oracles', () => {
  describe('Oracle 1: Two-Medium Interface (n1 = 1.5, n2 = 1.0)', () => {
    it('computes critical angle θ_c ≈ 41.8103° for Crown Glass (1.5) to Air (1.0)', () => {
      const tc = computeCriticalAngleDeg(1.5, 1.0);
      expect(tc).not.toBeNull();
      expect(tc!).toBeCloseTo(41.8103148958, 4);
    });

    it('transmits at 30° with exact Snell angle r ≈ 48.5904° and Fresnel power conservation', () => {
      const res = solveInterface({ n1: 1.5, n2: 1.0, incidenceDeg: 30 });
      expect(res.canTIR).toBe(true);
      expect(res.isTIR).toBe(false);
      expect(res.isCritical).toBe(false);
      expect(res.regime).toBe('refracted');
      expect(res.criticalAngleDeg!).toBeCloseTo(41.8103, 3);
      expect(res.transmittedDeg).not.toBeNull();
      expect(res.transmittedDeg!).toBeCloseTo(48.59037789, 3);
      expect(res.fresnel.rUnpol).toBeGreaterThan(0);
      expect(res.fresnel.rUnpol).toBeLessThan(1);
      expect(res.fresnel.rUnpol + res.fresnel.tUnpol).toBeCloseTo(1, 10);
      expect(res.evanescentDepthNm).toBeNull();

      // Solid rays: incident, partial reflected, transmitted
      expect(res.rays.some((r) => r.kind === 'incident' && !r.dashed)).toBe(true);
      expect(res.rays.some((r) => r.kind === 'reflected' && !r.dashed)).toBe(true);
      expect(res.rays.some((r) => r.kind === 'transmitted' && !r.dashed)).toBe(true);
      expect(res.rays.some((r) => r.kind === 'tir')).toBe(false);
    });

    it('totally internally reflects at 50° with zero transmission and R = 1', () => {
      const res = solveInterface({ n1: 1.5, n2: 1.0, incidenceDeg: 50 });
      expect(res.isTIR).toBe(true);
      expect(res.regime).toBe('tir');
      expect(res.transmittedDeg).toBeNull();
      expect(res.reflectionDeg).toBeCloseTo(50, 6);
      expect(res.fresnel.rUnpol).toBe(1);
      expect(res.fresnel.tUnpol).toBe(0);
      expect(res.evanescentDepthNm).not.toBeNull();
      expect(res.evanescentDepthNm!).toBeGreaterThan(0);

      expect(res.rays.some((r) => r.kind === 'tir' && !r.dashed)).toBe(true);
      expect(res.rays.some((r) => r.kind === 'transmitted')).toBe(false);
    });

    it('verifies second textbook medium pairs (Water->Air, Diamond->Air, Glass->Water)', () => {
      expect(computeCriticalAngleDeg(1.333, 1.0)!).toBeCloseTo(48.6064, 2);
      expect(computeCriticalAngleDeg(2.42, 1.0)!).toBeCloseTo(24.4071, 2);
      expect(computeCriticalAngleDeg(1.5, 1.333)!).toBeCloseTo(62.7052, 2);
    });
  });

  describe('Oracle 2: Step-Index Optical Fibre (n_core = 1.48, n_clad = 1.46 in air)', () => {
    it('yields NA ≈ 0.24249 and acceptance half-angle θ_a ≈ 14.03°', () => {
      const res = solveOpticalFibre({
        nCore: 1.48,
        nClad: 1.46,
        nAmbient: 1.0,
        launchAngleDeg: 10,
      });

      expect(res.canGuide).toBe(true);
      expect(res.numericalAperture).toBeCloseTo(0.242487113, 5);
      expect(res.acceptanceAngleDeg).toBeCloseTo(14.0329, 2);
      expect(res.coreCriticalAngleDeg!).toBeCloseTo(80.5700, 4);
      expect(res.isGuided).toBe(true);
      expect(res.status).toBe('guided-tir');
      expect(res.bounceCount).toBeGreaterThan(0);
      expect(res.opticalPathLengthCm).not.toBeNull();
      expect(res.intermodalDelayNsPerKm!).toBeCloseTo(67.61, 1);
    });

    it('guides inside acceptance cone (10°) and leaks into cladding outside cone (20°)', () => {
      const guided = solveOpticalFibre({
        nCore: 1.48,
        nClad: 1.46,
        nAmbient: 1.0,
        launchAngleDeg: 10,
      });
      expect(guided.isGuided).toBe(true);
      expect(guided.rays.some((r) => r.kind === 'leaked')).toBe(false);
      expect(guided.rays.some((r) => r.kind === 'tir' && !r.dashed)).toBe(true);

      const leaky = solveOpticalFibre({
        nCore: 1.48,
        nClad: 1.46,
        nAmbient: 1.0,
        launchAngleDeg: 20,
      });
      expect(leaky.isGuided).toBe(false);
      expect(leaky.status).toBe('cladding-leak');
      expect(leaky.wallIncidenceDeg!).toBeLessThan(leaky.coreCriticalAngleDeg!);
      expect(leaky.rays.some((r) => r.kind === 'leaked' && !r.dashed)).toBe(true);
      expect(leaky.opticalPathLengthCm).toBeNull();
    });
  });

  describe('Oracle 3: Right-Angle Reflecting Prisms (90° & 180°)', () => {
    it('bends beam by exactly 90° at 0° rotation for n = 1.5 (single 45° TIR)', () => {
      const res = solveRightAnglePrism({
        nPrism: 1.5,
        nEnv: 1.0,
        rotationDeg: 0,
        showDualRays: true,
      });
      expect(res.supports45TIR).toBe(true);
      expect(res.alignmentTag).toBe('90°-bend');
      expect(res.hasLeakage).toBe(false);
      expect(res.primaryDeviationDeg!).toBeCloseTo(90, 4);
      for (const trace of res.traces) {
        expect(trace.tirCount).toBe(1);
        expect(trace.leakedCount).toBe(0);
        expect(trace.exitDirection!.x).toBeCloseTo(0, 5);
        expect(trace.exitDirection!.y).toBeCloseTo(-1, 5);
      }
    });

    it('retroreflects beam by exactly 180° at 135° rotation for n = 1.5 (two 45° TIRs)', () => {
      const res = solveRightAnglePrism({
        nPrism: 1.5,
        nEnv: 1.0,
        rotationDeg: 135,
        showDualRays: true,
      });
      expect(res.alignmentTag).toBe('180°-retro');
      expect(res.hasLeakage).toBe(false);
      expect(res.primaryDeviationDeg!).toBeCloseTo(180, 4);
      for (const trace of res.traces) {
        expect(trace.tirCount).toBe(2);
        expect(trace.exitDirection!.x).toBeCloseTo(-1, 5);
        expect(trace.exitDirection!.y).toBeCloseTo(0, 5);
      }
    });

    it('leaks through the 45° hypotenuse when n_prism < sqrt(2) (e.g., n = 1.33 water prism)', () => {
      const res = solveRightAnglePrism({
        nPrism: 1.33,
        nEnv: 1.0,
        rotationDeg: 0,
        showDualRays: false,
      });
      expect(res.supports45TIR).toBe(false);
      expect(res.hasLeakage).toBe(true);
      expect(res.alignmentTag).toBe('leaking');
      expect(res.traces[0].tirCount).toBe(0);
      expect(res.traces[0].leakedCount).toBeGreaterThan(0);
    });
  });

  describe('Boundary & Degenerate Checks', () => {
    it('handles exact critical singularity smoothly with zero NaN', () => {
      const tc = computeCriticalAngleDeg(1.5, 1.0)!;
      const atCrit = solveInterface({ n1: 1.5, n2: 1.0, incidenceDeg: tc });
      expect(atCrit.isCritical).toBe(true);
      expect(atCrit.regime).toBe('critical-grazing');
      expect(atCrit.transmittedDeg).toBe(90);
      expect(Number.isNaN(atCrit.fresnel.rUnpol)).toBe(false);
      expect(atCrit.fresnel.rUnpol).toBe(1);

      const justBelow = solveInterface({ n1: 1.5, n2: 1.0, incidenceDeg: tc - 0.05 });
      expect(justBelow.isTIR).toBe(false);
      expect(justBelow.transmittedDeg!).toBeGreaterThan(85);
      expect(justBelow.transmittedDeg!).toBeLessThan(90);

      const justAbove = solveInterface({ n1: 1.5, n2: 1.0, incidenceDeg: tc + 0.05 });
      expect(justAbove.isTIR).toBe(true);
      expect(justAbove.transmittedDeg).toBeNull();
    });

    it('handles normal incidence (0°) with exact normal Fresnel reflectance', () => {
      const res = solveInterface({ n1: 1.5, n2: 1.0, incidenceDeg: 0 });
      expect(res.isNormalIncidence).toBe(true);
      expect(res.regime).toBe('normal');
      expect(res.transmittedDeg).toBe(0);
      // ((1.5 - 1.0) / (1.5 + 1.0))^2 = (0.5 / 2.5)^2 = 0.04
      expect(res.fresnel.rUnpol).toBeCloseTo(0.04, 8);
      expect(res.fresnel.tUnpol).toBeCloseTo(0.96, 8);
      expect(res.fresnel.rs).toBeCloseTo(res.fresnel.rp, 8);
    });

    it('handles matched refractive indices (n1 = n2) with zero reflection and zero deviation', () => {
      const res = solveInterface({ n1: 1.5, n2: 1.5, incidenceDeg: 37 });
      expect(res.isMatchedMedia).toBe(true);
      expect(res.canTIR).toBe(false);
      expect(res.criticalAngleDeg).toBeNull();
      expect(res.transmittedDeg).toBeCloseTo(37, 8);
      expect(res.fresnel.rUnpol).toBe(0);
      expect(res.fresnel.tUnpol).toBe(1);

      const matchedFibre = solveOpticalFibre({
        nCore: 1.48,
        nClad: 1.48,
        nAmbient: 1.0,
        launchAngleDeg: 5,
      });
      expect(matchedFibre.isMatchedIndex).toBe(true);
      expect(matchedFibre.canGuide).toBe(false);
      expect(matchedFibre.numericalAperture).toBe(0);
      expect(matchedFibre.acceptanceAngleDeg).toBe(0);
      expect(matchedFibre.status).toBe('invalid-index');
    });

    it('proves low-to-high refractive index (n1 < n2) can NEVER undergo TIR', () => {
      expect(computeCriticalAngleDeg(1.0, 1.5)).toBeNull();
      for (const deg of [0, 30, 60, 85, 89.5]) {
        const res = solveInterface({ n1: 1.0, n2: 1.5, incidenceDeg: deg });
        expect(res.canTIR).toBe(false);
        expect(res.isTIR).toBe(false);
        expect(res.transmittedDeg).not.toBeNull();
        expect(res.transmittedDeg!).toBeLessThanOrEqual(deg + 1e-6);
      }
    });

    it('verifies Brewster angle gives exact Rp = 0 before theta_c', () => {
      const tb = Math.atan(1.0 / 1.5) * (180 / Math.PI); // ≈ 33.6901°
      const f = computeFresnel(1.5, 1.0, tb);
      expect(f.rp).toBeCloseTo(0, 8);
      expect(f.rs).toBeGreaterThan(0);
    });

    it('clamps fibre acceptance angle to 90° when NA >= n_ambient (zero NaN)', () => {
      const res = solveOpticalFibre({
        nCore: 1.8,
        nClad: 1.0,
        nAmbient: 1.0,
        launchAngleDeg: 45,
      });
      expect(res.numericalAperture).toBeCloseTo(Math.sqrt(1.8 * 1.8 - 1), 6);
      expect(res.isAcceptanceClamped).toBe(true);
      expect(res.acceptanceAngleDeg).toBe(90);
      expect(Number.isNaN(res.acceptanceAngleDeg)).toBe(false);
      expect(res.isGuided).toBe(true);
    });

    it('enforces finite aperture clipping on interface, prism, and fibre entrance', () => {
      const clippedInterface = solveInterface({
        n1: 1.5,
        n2: 1.0,
        incidenceDeg: 35,
        domeRadiusCm: 6,
        apertureHalfWidthCm: 4,
        strikeOffsetCm: 5.2,
      });
      expect(clippedInterface.clippedAtAperture).toBe(true);
      expect(clippedInterface.regime).toBe('clipped');
      expect(clippedInterface.transmittedDeg).toBeNull();

      const missedPrism = solveRightAnglePrism({
        nPrism: 1.5,
        nEnv: 1.0,
        rotationDeg: 0,
        beamOffsetCm: 6.5,
        showDualRays: false,
      });
      expect(missedPrism.alignmentTag).toBe('missed');
      expect(missedPrism.traces[0].missedPrism).toBe(true);

      const clippedFibre = solveOpticalFibre({
        nCore: 1.48,
        nClad: 1.46,
        nAmbient: 1.0,
        launchAngleDeg: 8,
        launchOffsetRatio: 1.25,
      });
      expect(clippedFibre.clippedAtAperture).toBe(true);
      expect(clippedFibre.status).toBe('clipped');
      expect(clippedFibre.isGuided).toBe(false);
    });

    it('classifies real solid rays vs dashed virtual backward extensions cleanly', () => {
      const resRefract = solveInterface({
        n1: 1.5,
        n2: 1.0,
        incidenceDeg: 30,
        showVirtualExtension: true,
      });
      const virtualRays = resRefract.rays.filter((r) => r.kind === 'virtual-extension');
      const realRays = resRefract.rays.filter((r) => r.kind !== 'virtual-extension');
      expect(virtualRays.length).toBe(1);
      expect(virtualRays.every((r) => r.dashed === true)).toBe(true);
      expect(realRays.every((r) => r.dashed === false)).toBe(true);

      const resTIR = solveInterface({
        n1: 1.5,
        n2: 1.0,
        incidenceDeg: 55,
        showVirtualExtension: true,
      });
      expect(resTIR.rays.filter((r) => r.dashed)).toHaveLength(1);
    });

    it('generates valid monotonic plot series without NaN', () => {
      const series = generateInterfacePlotSeries(1.5, 1.0);
      expect(series.criticalAngleDeg!).toBeCloseTo(41.8103, 3);
      expect(series.points.length).toBeGreaterThan(80);
      for (const p of series.points) {
        expect(Number.isNaN(p.rUnpol)).toBe(false);
        expect(p.rUnpol + p.tUnpol).toBeCloseTo(1, 8);
      }

      const fibreSeries = generateFibreNAPlotSeries(1.46, 1.0);
      expect(fibreSeries[0].na).toBe(0);
      expect(fibreSeries[fibreSeries.length - 1].na).toBeGreaterThan(0.5);
    });
  });
});

import {
  computeBrewsterAngleDeg,
  computeCriticalAngleDeg,
  computeFresnel,
  clamp,
  DEG_TO_RAD,
  RAD_TO_DEG,
} from './tirSolver';

export interface InterfacePlotPoint {
  incidenceDeg: number;
  transmittedDeg: number | null;
  rs: number;
  rp: number;
  rUnpol: number;
  tUnpol: number;
  isTIR: boolean;
}

export interface InterfacePlotSeries {
  points: InterfacePlotPoint[];
  criticalAngleDeg: number | null;
  brewsterAngleDeg: number | null;
}

/**
 * Generates smooth curves for Fresnel R(i), T(i), Rs(i), Rp(i) and Refracted Angle r(i).
 */
export function generateInterfacePlotSeries(
  n1: number,
  n2: number,
  stepDeg = 1.0
): InterfacePlotSeries {
  const criticalAngleDeg = computeCriticalAngleDeg(n1, n2);
  const brewsterAngleDeg = computeBrewsterAngleDeg(n1, n2);

  const angles: number[] = [];
  for (let a = 0; a <= 89; a += stepDeg) {
    angles.push(a);
  }
  angles.push(89.5);

  // Inject exact critical & Brewster sample points so the sharp knee at theta_c is crisp
  if (criticalAngleDeg !== null && criticalAngleDeg > 0.1 && criticalAngleDeg < 89.4) {
    angles.push(
      Math.max(0, criticalAngleDeg - 0.15),
      criticalAngleDeg,
      Math.min(89.5, criticalAngleDeg + 0.15)
    );
  }
  if (brewsterAngleDeg !== null && brewsterAngleDeg > 0.1 && brewsterAngleDeg < 89.4) {
    angles.push(brewsterAngleDeg);
  }

  angles.sort((a, b) => a - b);

  // Deduplicate near-identical angles
  const uniqueAngles: number[] = [];
  for (const a of angles) {
    if (uniqueAngles.length === 0 || a - uniqueAngles[uniqueAngles.length - 1] > 1e-4) {
      uniqueAngles.push(a);
    }
  }

  const points: InterfacePlotPoint[] = uniqueAngles.map((incidenceDeg) => {
    const sinI = Math.sin(incidenceDeg * DEG_TO_RAD);
    const sinT = (n1 / n2) * sinI;
    const isTIR = n1 > n2 + 1e-7 && sinT > 1 + 1e-6;
    const transmittedDeg = isTIR
      ? null
      : Math.asin(clamp(sinT, -1, 1)) * RAD_TO_DEG;
    const fresnel = computeFresnel(n1, n2, incidenceDeg);
    return {
      incidenceDeg,
      transmittedDeg,
      rs: fresnel.rs,
      rp: fresnel.rp,
      rUnpol: fresnel.rUnpol,
      tUnpol: fresnel.tUnpol,
      isTIR,
    };
  });

  return {
    points,
    criticalAngleDeg,
    brewsterAngleDeg,
  };
}

export interface FibrePlotPoint {
  nCore: number;
  na: number;
  acceptanceAngleDeg: number;
}

/**
 * Generates NA and acceptance half-angle vs n_core for fixed cladding & ambient indices.
 */
export function generateFibreNAPlotSeries(
  nClad: number,
  nAmbient: number
): FibrePlotPoint[] {
  const minCore = Math.max(1.0, nClad);
  const maxCore = Math.max(minCore + 0.35, 1.85);
  const steps = 60;
  const points: FibrePlotPoint[] = [];

  for (let i = 0; i <= steps; i++) {
    const nCore = minCore + ((maxCore - minCore) * i) / steps;
    const na = nCore > nClad ? Math.sqrt(Math.max(0, nCore * nCore - nClad * nClad)) : 0;
    const acceptanceAngleDeg =
      na > 0 ? Math.asin(clamp(na / nAmbient, 0, 1)) * RAD_TO_DEG : 0;
    points.push({ nCore, na, acceptanceAngleDeg });
  }

  return points;
}

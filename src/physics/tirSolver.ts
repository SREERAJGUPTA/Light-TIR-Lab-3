import type {
  FibreBounce,
  FibreInput,
  FibreResult,
  FibreStatus,
  FresnelCoefficients,
  InterfaceInput,
  InterfaceRegime,
  InterfaceResult,
  PrismAlignmentTag,
  PrismFace,
  PrismFaceEvent,
  PrismFaceName,
  PrismInput,
  PrismRayTrace,
  PrismResult,
  RaySegment,
  Vec2,
} from './types';

export const DEG_TO_RAD = Math.PI / 180;
export const RAD_TO_DEG = 180 / Math.PI;
export const EPS = 1e-9;
export const CRITICAL_SIN_TOL = 1e-6;
export const SPEED_OF_LIGHT_M_PER_S = 2.99792458e8;

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function add(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x + b.x, y: a.y + b.y };
}

function sub(a: Vec2, b: Vec2): Vec2 {
  return { x: a.x - b.x, y: a.y - b.y };
}

function scale(v: Vec2, s: number): Vec2 {
  return { x: v.x * s, y: v.y * s };
}

function dot(a: Vec2, b: Vec2): number {
  return a.x * b.x + a.y * b.y;
}

function cross(a: Vec2, b: Vec2): number {
  return a.x * b.y - a.y * b.x;
}

function norm(v: Vec2): number {
  return Math.hypot(v.x, v.y);
}

function normalize(v: Vec2): Vec2 {
  const len = norm(v);
  if (len < EPS) return { x: 1, y: 0 };
  return { x: v.x / len, y: v.y / len };
}

function rotateVec(v: Vec2, rad: number): Vec2 {
  const c = Math.cos(rad);
  const s = Math.sin(rad);
  return {
    x: v.x * c - v.y * s,
    y: v.x * s + v.y * c,
  };
}

function reflectDir(dir: Vec2, unitNormal: Vec2): Vec2 {
  const dDotN = dot(dir, unitNormal);
  return normalize(sub(dir, scale(unitNormal, 2 * dDotN)));
}

/**
 * Computes the critical angle in degrees for a ray passing from n1 into n2.
 * Returns null if n1 <= n2 (TIR impossible).
 */
export function computeCriticalAngleDeg(n1: number, n2: number): number | null {
  if (!(n1 > 0 && n2 > 0)) return null;
  if (n1 <= n2 + EPS) return null;
  const ratio = clamp(n2 / n1, 0, 1);
  return Math.asin(ratio) * RAD_TO_DEG;
}

/**
 * Computes Brewster's polarizing angle in degrees (tan theta_B = n2 / n1).
 * Returns null when indices are matched.
 */
export function computeBrewsterAngleDeg(n1: number, n2: number): number | null {
  if (Math.abs(n1 - n2) < EPS) return null;
  return Math.atan(n2 / n1) * RAD_TO_DEG;
}

/**
 * Exact lossless dielectric Fresnel power reflectance & transmittance.
 * Smoothly handles normal incidence, matched indices, critical grazing, and TIR.
 */
export function computeFresnel(
  n1: number,
  n2: number,
  incidenceDeg: number
): FresnelCoefficients {
  if (Math.abs(n1 - n2) < EPS) {
    return { rs: 0, rp: 0, rUnpol: 0, tUnpol: 1 };
  }

  const thetaI = clamp(Math.abs(incidenceDeg), 0, 90) * DEG_TO_RAD;
  const sinI = Math.sin(thetaI);
  const cosI = Math.cos(thetaI);

  // Normal incidence limit (thetaI -> 0)
  if (sinI < 1e-8) {
    const r0 = Math.pow((n1 - n2) / (n1 + n2), 2);
    return { rs: r0, rp: r0, rUnpol: r0, tUnpol: 1 - r0 };
  }

  const sinT = (n1 / n2) * sinI;
  if (sinT >= 1 - CRITICAL_SIN_TOL) {
    return { rs: 1, rp: 1, rUnpol: 1, tUnpol: 0 };
  }

  const cosT = Math.sqrt(Math.max(0, 1 - sinT * sinT));

  const denomS = n1 * cosI + n2 * cosT;
  const denomP = n1 * cosT + n2 * cosI;

  const rsAmp = denomS > EPS ? (n1 * cosI - n2 * cosT) / denomS : 1;
  const rpAmp = denomP > EPS ? (n1 * cosT - n2 * cosI) / denomP : 1;

  const rs = clamp(rsAmp * rsAmp, 0, 1);
  const rp = clamp(rpAmp * rpAmp, 0, 1);
  const rUnpol = clamp(0.5 * (rs + rp), 0, 1);
  const tUnpol = clamp(1 - rUnpol, 0, 1);

  return { rs, rp, rUnpol, tUnpol };
}

/**
 * Stage 1 Core Solver A: Planar Two-Medium Interface & Semicircular Dome Goniometer.
 * Medium 1 occupies y <= 0 (semicircular dome); Medium 2 occupies y >= 0.
 */
export function solveInterface(input: InterfaceInput): InterfaceResult {
  const n1 = clamp(input.n1, 1.0, 2.6);
  const n2 = clamp(input.n2, 1.0, 2.6);
  const incidenceDeg = clamp(input.incidenceDeg, 0, 89.5);
  const domeRadiusCm = input.domeRadiusCm ?? 6.0;
  const wavelengthNm = input.wavelengthNm ?? 589;
  const apertureHalfWidthCm = input.apertureHalfWidthCm ?? domeRadiusCm;
  const strikeOffsetCm = input.strikeOffsetCm ?? 0;
  const showVirtualExtension = input.showVirtualExtension ?? false;

  const isMatchedMedia = Math.abs(n1 - n2) < 1e-7;
  const canTIR = n1 > n2 + 1e-7;
  const criticalAngleDeg = computeCriticalAngleDeg(n1, n2);
  const brewsterAngleDeg = computeBrewsterAngleDeg(n1, n2);
  const isNormalIncidence = incidenceDeg < 1e-5;

  const strikePoint: Vec2 = { x: strikeOffsetCm, y: 0 };
  const thetaIRad = incidenceDeg * DEG_TO_RAD;
  const sinI = Math.sin(thetaIRad);
  const cosI = Math.cos(thetaIRad);

  // Incoming ray from lower-left in Medium 1 toward strikePoint
  const raySpan = domeRadiusCm * 1.45;
  const incidentDir: Vec2 = { x: sinI, y: cosI };
  const incidentOrigin: Vec2 = {
    x: strikePoint.x - incidentDir.x * raySpan,
    y: strikePoint.y - incidentDir.y * raySpan,
  };

  // Finite aperture clipping check
  const clippedAtAperture = Math.abs(strikeOffsetCm) > apertureHalfWidthCm + EPS;
  if (clippedAtAperture) {
    return {
      n1,
      n2,
      incidenceDeg,
      reflectionDeg: incidenceDeg,
      transmittedDeg: null,
      criticalAngleDeg,
      brewsterAngleDeg,
      canTIR,
      isMatchedMedia,
      isNormalIncidence,
      isCritical: false,
      isTIR: false,
      clippedAtAperture: true,
      regime: 'clipped',
      fresnel: { rs: 0, rp: 0, rUnpol: 0, tUnpol: 0 },
      evanescentDepthNm: null,
      domeRadiusCm,
      rays: [
        {
          from: incidentOrigin,
          to: strikePoint,
          kind: 'incident',
          dashed: false,
          intensity: 1,
          label: 'Blocked by aperture',
          mediumIndex: n1,
        },
      ],
    };
  }

  const sinT = (n1 / n2) * sinI;
  const isCritical = canTIR && Math.abs(sinT - 1) <= CRITICAL_SIN_TOL;
  const isTIR = canTIR && sinT > 1 + CRITICAL_SIN_TOL;

  let transmittedDeg: number | null = null;
  let regime: InterfaceRegime;

  if (isMatchedMedia) {
    transmittedDeg = incidenceDeg;
    regime = 'matched';
  } else if (isTIR) {
    transmittedDeg = null;
    regime = 'tir';
  } else if (isCritical) {
    transmittedDeg = 90;
    regime = 'critical-grazing';
  } else if (isNormalIncidence) {
    transmittedDeg = 0;
    regime = 'normal';
  } else {
    transmittedDeg = Math.asin(clamp(sinT, -1, 1)) * RAD_TO_DEG;
    regime = 'refracted';
  }

  const fresnel = computeFresnel(n1, n2, incidenceDeg);

  // Evanescent 1/e penetration depth in Medium 2 during TIR (Grade 12 enrichment)
  let evanescentDepthNm: number | null = null;
  if (isTIR) {
    const radical = n1 * n1 * sinI * sinI - n2 * n2;
    if (radical > EPS) {
      evanescentDepthNm = wavelengthNm / (2 * Math.PI * Math.sqrt(radical));
    }
  }

  const rays: RaySegment[] = [];

  // 1. Incident solid ray (from laser to interface strikePoint)
  rays.push({
    from: incidentOrigin,
    to: strikePoint,
    kind: 'incident',
    dashed: false,
    intensity: 1,
    label: `Incident (${incidenceDeg.toFixed(1)}°)`,
    mediumIndex: n1,
  });

  // 2. Reflected ray (TIR or partial Fresnel reflection)
  const reflectedDir: Vec2 = { x: sinI, y: -cosI };
  const reflectedEnd: Vec2 = add(strikePoint, scale(reflectedDir, raySpan));

  if (isTIR || isCritical) {
    rays.push({
      from: strikePoint,
      to: reflectedEnd,
      kind: 'tir',
      dashed: false,
      intensity: 1,
      label: isCritical
        ? `Critical Reflection (${incidenceDeg.toFixed(1)}°)`
        : `TIR Reflected (${incidenceDeg.toFixed(1)}°)`,
      mediumIndex: n1,
    });
  } else if (!isMatchedMedia && fresnel.rUnpol > 1e-4) {
    rays.push({
      from: strikePoint,
      to: reflectedEnd,
      kind: 'reflected',
      dashed: false,
      intensity: fresnel.rUnpol,
      label: `Partial Reflection (${(fresnel.rUnpol * 100).toFixed(1)}%)`,
      mediumIndex: n1,
    });
  }

  // 3. Transmitted (refracted) ray when not in TIR
  if (transmittedDeg !== null) {
    const thetaTRad = transmittedDeg * DEG_TO_RAD;
    const transDir: Vec2 = { x: Math.sin(thetaTRad), y: Math.cos(thetaTRad) };
    const transEnd: Vec2 = add(strikePoint, scale(transDir, raySpan));
    rays.push({
      from: strikePoint,
      to: transEnd,
      kind: 'transmitted',
      dashed: false,
      intensity: isCritical ? 0.35 : fresnel.tUnpol,
      label: isCritical
        ? 'Grazing Emergence (90.0°)'
        : `Refracted (${transmittedDeg.toFixed(1)}°)`,
      mediumIndex: n2,
    });

    // Optional dashed backward extension of transmitted ray into Medium 1 (shows apparent source direction)
    if (showVirtualExtension && !isNormalIncidence && !isMatchedMedia) {
      const backEnd = sub(strikePoint, scale(transDir, domeRadiusCm * 0.95));
      rays.push({
        from: strikePoint,
        to: backEnd,
        kind: 'virtual-extension',
        dashed: true,
        intensity: 0.55,
        label: 'Apparent source line (virtual)',
      });
    }
  } else if (showVirtualExtension) {
    // During TIR, show dashed virtual extension of reflected ray behind the reflecting boundary
    const virtualBehindEnd = sub(strikePoint, scale(reflectedDir, domeRadiusCm * 0.95));
    rays.push({
      from: strikePoint,
      to: virtualBehindEnd,
      kind: 'virtual-extension',
      dashed: true,
      intensity: 0.55,
      label: 'Virtual reflected ray extension',
    });
  }

  return {
    n1,
    n2,
    incidenceDeg,
    reflectionDeg: incidenceDeg,
    transmittedDeg,
    criticalAngleDeg,
    brewsterAngleDeg,
    canTIR,
    isMatchedMedia,
    isNormalIncidence,
    isCritical,
    isTIR,
    clippedAtAperture: false,
    regime,
    fresnel,
    evanescentDepthNm,
    domeRadiusCm,
    rays,
  };
}

// ============================================================================
// Stage 1 Core Solver B: Right-Angle Reflecting Prism (45°-90°-45°)
// ============================================================================

interface RaySegmentHit {
  t: number;
  u: number;
  point: Vec2;
  face: PrismFace;
}

function intersectRayWithSegment(
  origin: Vec2,
  dir: Vec2,
  a: Vec2,
  b: Vec2
): { t: number; u: number; point: Vec2 } | null {
  const seg = sub(b, a);
  const denom = cross(dir, seg);
  if (Math.abs(denom) < 1e-10) return null;

  const diff = sub(a, origin);
  const t = cross(diff, seg) / denom;
  const u = cross(diff, dir) / denom;

  if (t > 1e-5 && u >= -1e-6 && u <= 1 + 1e-6) {
    return {
      t,
      u: clamp(u, 0, 1),
      point: add(origin, scale(dir, t)),
    };
  }
  return null;
}

function buildRightAnglePrismGeometry(
  legLengthCm: number,
  rotationDeg: number
): { vertices: [Vec2, Vec2, Vec2]; faces: PrismFace[] } {
  // Centroid at (0, 0): right-angle vertex at (-a, -a), top-left at (-a, 2a), bottom-right at (2a, -a)
  // where legLength = 3a.
  // At rotationDeg = 0°:
  // - Leg A (left vertical face) faces (-1, 0): incoming +x ray enters perpendicularly.
  // - Hypotenuse faces (+1/sqrt2, +1/sqrt2): internal +x ray strikes at 45° and reflects straight DOWN (0, -1).
  // - Leg B (bottom horizontal face) faces (0, -1): downward ray exits perpendicularly (90° bend!).
  // At rotationDeg = 135° (CCW):
  // - Hypotenuse faces (-1, 0): incoming +x ray enters perpendicularly, bounces 45° off Leg A then 45° off Leg B,
  //   and exits straight LEFT (-1, 0) through the Hypotenuse (180° Porro retroreflector!).
  const a = legLengthCm / 3;
  const rad = rotationDeg * DEG_TO_RAD;

  const vRightAngle = rotateVec({ x: -a, y: -a }, rad);
  const vTopLeft = rotateVec({ x: -a, y: 2 * a }, rad);
  const vBottomRight = rotateVec({ x: 2 * a, y: -a }, rad);

  // Counter-clockwise vertex ordering: vRightAngle -> vBottomRight -> vTopLeft
  const vertices: [Vec2, Vec2, Vec2] = [vRightAngle, vBottomRight, vTopLeft];

  const rawFaces: Array<{ index: number; name: PrismFaceName; a: Vec2; b: Vec2 }> = [
    { index: 0, name: 'Leg B', a: vRightAngle, b: vBottomRight },
    { index: 1, name: 'Hypotenuse', a: vBottomRight, b: vTopLeft },
    { index: 2, name: 'Leg A', a: vTopLeft, b: vRightAngle },
  ];

  // For CCW polygon, outward normal of edge (a -> b) is (dy, -dx) / len
  const faces: PrismFace[] = rawFaces.map((f) => {
    const edge = sub(f.b, f.a);
    const outwardNormal = normalize({ x: edge.y, y: -edge.x });
    return { ...f, outwardNormal };
  });

  return { vertices, faces };
}

function traceSinglePrismRay(
  rayId: 'A' | 'B' | 'center',
  label: string,
  origin: Vec2,
  initialDir: Vec2,
  faces: PrismFace[],
  nPrism: number,
  nEnv: number,
  showVirtualExtension: boolean
): PrismRayTrace {
  const MAX_BOUNCES = 14;
  const EXTENT = 10.5;
  const segments: RaySegment[] = [];
  const events: PrismFaceEvent[] = [];

  let pos = { ...origin };
  let dir = normalize(initialDir);
  let inside = false;
  let tirCount = 0;
  let leakedCount = 0;
  let entryPoint: Vec2 | null = null;
  let exitDirection: Vec2 | null = null;
  let power = 1.0;

  for (let step = 0; step < MAX_BOUNCES; step++) {
    let closest: RaySegmentHit | null = null;

    for (const face of faces) {
      const hit = intersectRayWithSegment(pos, dir, face.a, face.b);
      if (hit && (!closest || hit.t < closest.t)) {
        closest = { ...hit, face };
      }
    }

    if (!closest) {
      // No intersection with prism
      if (step === 0) {
        segments.push({
          from: pos,
          to: add(pos, scale(dir, EXTENT * 2)),
          kind: 'incident',
          dashed: false,
          intensity: 1,
          label: `${label} (misses prism)`,
          mediumIndex: nEnv,
        });
        return {
          rayId,
          label,
          segments,
          events,
          tirCount: 0,
          leakedCount: 0,
          missedPrism: true,
          totalDeviationDeg: 0,
          exitDirection: dir,
          entryPoint: null,
        };
      }
      // Escaped into ambient medium
      segments.push({
        from: pos,
        to: add(pos, scale(dir, EXTENT)),
        kind: leakedCount > 0 ? 'leaked' : 'transmitted',
        dashed: false,
        intensity: power,
        label: `${label} exit`,
        mediumIndex: nEnv,
      });
      exitDirection = dir;
      break;
    }

    const hitPoint = closest.point;
    const face = closest.face;

    // Surface normal pointing INTO the incident medium (opposite to incoming dir)
    const normalAgainstRay =
      dot(dir, face.outwardNormal) < 0
        ? face.outwardNormal
        : scale(face.outwardNormal, -1);

    const cosI = clamp(-dot(dir, normalAgainstRay), 0, 1);
    const sinI = Math.sqrt(Math.max(0, 1 - cosI * cosI));
    const incidenceDeg = Math.acos(cosI) * RAD_TO_DEG;

    const nFrom = inside ? nPrism : nEnv;
    const nTo = inside ? nEnv : nPrism;

    // Record segment leading up to this hit
    const segKind =
      step === 0 ? 'incident' : tirCount > 0 ? 'tir' : 'transmitted';
    segments.push({
      from: pos,
      to: hitPoint,
      kind: segKind,
      dashed: false,
      intensity: power,
      mediumIndex: nFrom,
    });

    if (step === 0) {
      entryPoint = hitPoint;
    }

    const fresnel = computeFresnel(nFrom, nTo, incidenceDeg);
    const ratio = nFrom / nTo;
    const sinT = ratio * sinI;

    // Check Total Internal Reflection (only possible when nFrom > nTo)
    if (nFrom > nTo + EPS && sinT > 1 + CRITICAL_SIN_TOL) {
      const nextDir = reflectDir(dir, normalAgainstRay);
      tirCount += 1;
      events.push({
        faceIndex: face.index,
        faceName: face.name,
        point: hitPoint,
        incidenceDeg,
        outcome: 'tir',
        fresnelR: 1,
      });

      if (showVirtualExtension && tirCount === 1) {
        segments.push({
          from: hitPoint,
          to: sub(hitPoint, scale(nextDir, 3.6)),
          kind: 'virtual-extension',
          dashed: true,
          intensity: 0.5,
          label: 'Virtual reflected ray',
        });
      }

      pos = add(hitPoint, scale(nextDir, 1e-4));
      dir = nextDir;
      // Remains inside
      continue;
    }

    // Grazing critical boundary
    if (nFrom > nTo + EPS && Math.abs(sinT - 1) <= CRITICAL_SIN_TOL) {
      const nextDir = reflectDir(dir, normalAgainstRay);
      tirCount += 1;
      events.push({
        faceIndex: face.index,
        faceName: face.name,
        point: hitPoint,
        incidenceDeg,
        outcome: 'grazing',
        fresnelR: 1,
      });
      pos = add(hitPoint, scale(nextDir, 1e-4));
      dir = nextDir;
      continue;
    }

    // Refraction across face
    const cosT = Math.sqrt(Math.max(0, 1 - sinT * sinT));
    // Vector Snell's Law: t = ratio * dir + (ratio * cosI - cosT) * normalAgainstRay
    const refractedDir = normalize(
      add(scale(dir, ratio), scale(normalAgainstRay, ratio * cosI - cosT))
    );

    const entering = !inside;
    if (!entering && incidenceDeg > 10) {
      // Internal ray that was expected to reflect or hit obliquely refracted out
      leakedCount += 1;
      // Also emit faint internal Fresnel partial reflection for realism
      if (fresnel.rUnpol > 0.02) {
        const faintReflect = reflectDir(dir, normalAgainstRay);
        // Find where the faint reflected ray hits another face (single visual bounce)
        let faintHit: RaySegmentHit | null = null;
        const startFaint = add(hitPoint, scale(faintReflect, 1e-4));
        for (const f2 of faces) {
          const h2 = intersectRayWithSegment(startFaint, faintReflect, f2.a, f2.b);
          if (h2 && (!faintHit || h2.t < faintHit.t)) {
            faintHit = { ...h2, face: f2 };
          }
        }
        if (faintHit) {
          segments.push({
            from: hitPoint,
            to: faintHit.point,
            kind: 'reflected',
            dashed: false,
            intensity: Math.max(0.2, fresnel.rUnpol),
            label: `Partial internal reflection (${(fresnel.rUnpol * 100).toFixed(0)}%)`,
            mediumIndex: nPrism,
          });
        }
      }
    }

    events.push({
      faceIndex: face.index,
      faceName: face.name,
      point: hitPoint,
      incidenceDeg,
      outcome: entering ? 'enter' : 'exit',
      fresnelR: fresnel.rUnpol,
    });

    if (!entering) {
      // Exiting prism into ambient
      const exitEnd = add(hitPoint, scale(refractedDir, EXTENT));
      segments.push({
        from: hitPoint,
        to: exitEnd,
        kind: leakedCount > 0 ? 'leaked' : tirCount > 0 ? 'tir' : 'transmitted',
        dashed: false,
        intensity: clamp(power * fresnel.tUnpol, 0.25, 1),
        label: leakedCount > 0 ? `${label} leaked` : `${label} exit`,
        mediumIndex: nEnv,
      });

      if (showVirtualExtension && leakedCount === 0 && tirCount > 0) {
        segments.push({
          from: hitPoint,
          to: sub(hitPoint, scale(refractedDir, 3.2)),
          kind: 'virtual-extension',
          dashed: true,
          intensity: 0.45,
          label: 'Backward exit line',
        });
      }

      exitDirection = refractedDir;
      inside = false;
      break;
    }

    // Entering prism
    power = clamp(power * fresnel.tUnpol, 0.2, 1);
    pos = add(hitPoint, scale(refractedDir, 1e-4));
    dir = refractedDir;
    inside = true;
  }

  let totalDeviationDeg: number | null = null;
  if (exitDirection) {
    const cosDev = clamp(dot(normalize(initialDir), normalize(exitDirection)), -1, 1);
    totalDeviationDeg = Math.acos(cosDev) * RAD_TO_DEG;
  }

  return {
    rayId,
    label,
    segments,
    events,
    tirCount,
    leakedCount,
    missedPrism: false,
    totalDeviationDeg,
    exitDirection,
    entryPoint,
  };
}

export function solveRightAnglePrism(input: PrismInput): PrismResult {
  const nPrism = clamp(input.nPrism, 1.0, 2.6);
  const nEnv = clamp(input.nEnv, 1.0, 2.6);
  const rotationDeg = ((input.rotationDeg % 360) + 360) % 360;
  const legLengthCm = input.legLengthCm ?? 6.0;
  const beamOffsetCm = input.beamOffsetCm ?? 0;
  const dualRayHalfSpanCm = input.dualRayHalfSpanCm ?? 0.65;
  const showDualRays = input.showDualRays ?? true;
  const showVirtualExtension = input.showVirtualExtension ?? false;

  const { vertices, faces } = buildRightAnglePrismGeometry(legLengthCm, rotationDeg);
  const criticalAngleDeg = computeCriticalAngleDeg(nPrism, nEnv);
  const minIndexFor45TIR = Math.SQRT2 * nEnv;
  const supports45TIR = nPrism > minIndexFor45TIR + 1e-6;

  const launchX = -9.5;
  const launchDir: Vec2 = { x: 1, y: 0 };

  const traceSpecs: Array<{ rayId: 'A' | 'B' | 'center'; label: string; y: number }> = showDualRays
    ? [
        { rayId: 'A', label: 'Ray A (upper)', y: beamOffsetCm + dualRayHalfSpanCm },
        { rayId: 'B', label: 'Ray B (lower)', y: beamOffsetCm - dualRayHalfSpanCm },
      ]
    : [{ rayId: 'center', label: 'Central Ray', y: beamOffsetCm }];

  const traces = traceSpecs.map((spec) =>
    traceSinglePrismRay(
      spec.rayId,
      spec.label,
      { x: launchX, y: spec.y },
      launchDir,
      faces,
      nPrism,
      nEnv,
      showVirtualExtension
    )
  );

  const primary = traces[0];
  const totalTIRReflections = traces.reduce((acc, t) => acc + t.tirCount, 0);
  const hasLeakage = traces.some((t) => t.leakedCount > 0);
  const allMissed = traces.every((t) => t.missedPrism);

  let alignmentTag: PrismAlignmentTag = 'refracting';
  if (allMissed) {
    alignmentTag = 'missed';
  } else if (hasLeakage) {
    alignmentTag = 'leaking';
  } else if (
    primary.tirCount === 1 &&
    primary.totalDeviationDeg !== null &&
    Math.abs(primary.totalDeviationDeg - 90) < 1.5
  ) {
    alignmentTag = '90°-bend';
  } else if (
    primary.tirCount === 2 &&
    primary.totalDeviationDeg !== null &&
    Math.abs(primary.totalDeviationDeg - 180) < 1.5
  ) {
    alignmentTag = '180°-retro';
  }

  return {
    nPrism,
    nEnv,
    rotationDeg,
    legLengthCm,
    criticalAngleDeg,
    minIndexFor45TIR,
    supports45TIR,
    vertices,
    faces,
    traces,
    primaryDeviationDeg: primary.totalDeviationDeg,
    totalTIRReflections,
    hasLeakage,
    alignmentTag,
  };
}

// ============================================================================
// Stage 1 Core Solver C: Step-Index Optical Fibre & Acceptance Cone
// ============================================================================

export function solveOpticalFibre(input: FibreInput): FibreResult {
  const nCore = clamp(input.nCore, 1.0, 2.6);
  const nClad = clamp(input.nClad, 1.0, 2.6);
  const nAmbient = clamp(input.nAmbient, 1.0, 2.6);
  const launchAngleDeg = clamp(input.launchAngleDeg, -75, 75);
  const launchOffsetRatio = input.launchOffsetRatio ?? 0;
  const coreDiameterCm = input.coreDiameterCm ?? 1.6;
  const lengthCm = input.lengthCm ?? 12.0;
  const showVirtualExtension = input.showVirtualExtension ?? false;

  const coreHalf = coreDiameterCm / 2;
  const y0 = launchOffsetRatio * coreHalf;
  const clippedAtAperture = Math.abs(launchOffsetRatio) > 1 + EPS;

  const isMatchedIndex = Math.abs(nCore - nClad) < 1e-7;
  const canGuide = nCore > nClad + 1e-7;

  const numericalAperture = canGuide
    ? Math.sqrt(Math.max(0, nCore * nCore - nClad * nClad))
    : 0;

  const naOverN0 = numericalAperture / nAmbient;
  const isAcceptanceClamped = canGuide && naOverN0 >= 1;
  const acceptanceAngleDeg = canGuide
    ? Math.asin(clamp(naOverN0, 0, 1)) * RAD_TO_DEG
    : 0;

  const coreCriticalAngleDeg = computeCriticalAngleDeg(nCore, nClad);

  // Intermodal dispersion (ns/km): (nCore / c) * (nCore / nClad - 1) * 1e12
  const intermodalDelayNsPerKm = canGuide
    ? ((nCore / SPEED_OF_LIGHT_M_PER_S) * (nCore / nClad - 1)) * 1e12
    : null;

  const rays: RaySegment[] = [];
  const bounces: FibreBounce[] = [];

  // Incoming external ray in ambient medium striking entrance face at (0, y0)
  const theta0Rad = launchAngleDeg * DEG_TO_RAD;
  const launchSpan = 4.2;
  // Ray approaches (0, y0) from left (-x) angled so that positive launchAngleDeg points UP into the core
  const launchDir: Vec2 = { x: Math.cos(theta0Rad), y: Math.sin(theta0Rad) };
  const entryPoint: Vec2 = { x: 0, y: y0 };
  const launchOrigin: Vec2 = sub(entryPoint, scale(launchDir, launchSpan));

  rays.push({
    from: launchOrigin,
    to: entryPoint,
    kind: 'incident',
    dashed: false,
    intensity: 1,
    label: `Launch (${launchAngleDeg.toFixed(1)}°)`,
    mediumIndex: nAmbient,
  });

  if (clippedAtAperture) {
    return {
      nCore,
      nClad,
      nAmbient,
      launchAngleDeg,
      coreDiameterCm,
      lengthCm,
      canGuide,
      isMatchedIndex,
      numericalAperture,
      acceptanceAngleDeg,
      isAcceptanceClamped,
      coreCriticalAngleDeg,
      refractedCoreAngleDeg: null,
      wallIncidenceDeg: null,
      isGuided: false,
      clippedAtAperture: true,
      status: 'clipped',
      bounces: [],
      bounceCount: 0,
      opticalPathLengthCm: null,
      intermodalDelayNsPerKm,
      rays,
    };
  }

  // Refract at entrance face (normal = (-1, 0), axis = +x)
  const sinTheta0 = Math.sin(Math.abs(theta0Rad));
  const sinThetaR = (nAmbient / nCore) * sinTheta0;

  // Guard against rare case where nAmbient > nCore and launch exceeds external TIR
  if (sinThetaR >= 1 - CRITICAL_SIN_TOL) {
    const reflDir: Vec2 = { x: -launchDir.x, y: launchDir.y };
    rays.push({
      from: entryPoint,
      to: add(entryPoint, scale(reflDir, launchSpan)),
      kind: 'tir',
      dashed: false,
      intensity: 1,
      label: 'Reflected at entrance face',
      mediumIndex: nAmbient,
    });
    return {
      nCore,
      nClad,
      nAmbient,
      launchAngleDeg,
      coreDiameterCm,
      lengthCm,
      canGuide,
      isMatchedIndex,
      numericalAperture,
      acceptanceAngleDeg,
      isAcceptanceClamped,
      coreCriticalAngleDeg,
      refractedCoreAngleDeg: null,
      wallIncidenceDeg: null,
      isGuided: false,
      clippedAtAperture: false,
      status: 'cladding-leak',
      bounces: [],
      bounceCount: 0,
      opticalPathLengthCm: null,
      intermodalDelayNsPerKm,
      rays,
    };
  }

  const signY = launchAngleDeg >= 0 ? 1 : -1;
  const thetaRMagRad = Math.asin(clamp(sinThetaR, 0, 1));
  const refractedCoreAngleDeg = signY * thetaRMagRad * RAD_TO_DEG;
  const wallIncidenceDeg = 90 - thetaRMagRad * RAD_TO_DEG;

  const sinWall = Math.sin(wallIncidenceDeg * DEG_TO_RAD);
  const sinClad = (nCore / nClad) * sinWall;

  const isCriticalBoundary =
    canGuide && Math.abs(sinClad - 1) <= 1e-4;
  const isGuided =
    canGuide && (sinClad >= 1 - 1e-4 || Math.abs(launchAngleDeg) < 1e-5);

  let status: FibreStatus;
  if (!canGuide) {
    status = 'invalid-index';
  } else if (isCriticalBoundary) {
    status = 'critical-boundary';
  } else if (isGuided) {
    status = 'guided-tir';
  } else {
    status = 'cladding-leak';
  }

  // Optional dashed virtual extension of refracted core ray backward into air
  if (showVirtualExtension && Math.abs(launchAngleDeg) > 0.2) {
    const coreDirInit: Vec2 = {
      x: Math.cos(thetaRMagRad),
      y: signY * Math.sin(thetaRMagRad),
    };
    rays.push({
      from: entryPoint,
      to: sub(entryPoint, scale(coreDirInit, 2.8)),
      kind: 'virtual-extension',
      dashed: true,
      intensity: 0.45,
      label: 'Backward core ray extension',
    });
  }

  // Trace meridional propagation inside core [0, lengthCm] x [-coreHalf, +coreHalf]
  let curX = 0;
  let curY = y0;
  let vySign = signY;
  const tanR = Math.tan(thetaRMagRad);
  const MAX_FIBRE_BOUNCES = 48;

  if (Math.abs(tanR) < 1e-7) {
    // Axial ray: straight through core with zero wall bounces
    rays.push({
      from: { x: 0, y: curY },
      to: { x: lengthCm, y: curY },
      kind: canGuide ? 'tir' : 'transmitted',
      dashed: false,
      intensity: 1,
      label: 'Axial core ray',
      mediumIndex: nCore,
    });
    // Exit into ambient
    rays.push({
      from: { x: lengthCm, y: curY },
      to: { x: lengthCm + 3.0, y: curY },
      kind: 'transmitted',
      dashed: false,
      intensity: 0.96,
      label: 'Exit beam',
      mediumIndex: nAmbient,
    });
  } else {
    let curPower = 1.0;
    let exitedEnd = false;

    for (let b = 0; b < MAX_FIBRE_BOUNCES; b++) {
      const targetWallY = vySign > 0 ? coreHalf : -coreHalf;
      const wallName: 'top' | 'bottom' = vySign > 0 ? 'top' : 'bottom';
      const dxToWall = Math.abs(targetWallY - curY) / tanR;

      if (curX + dxToWall >= lengthCm - 1e-6) {
        // Reaches exit end face at x = lengthCm
        const remainingDx = lengthCm - curX;
        const exitY = curY + vySign * remainingDx * tanR;
        rays.push({
          from: { x: curX, y: curY },
          to: { x: lengthCm, y: exitY },
          kind: isGuided ? 'tir' : 'reflected',
          dashed: false,
          intensity: curPower,
          mediumIndex: nCore,
        });

        // Refract back out into ambient medium at x = lengthCm
        const exitDir: Vec2 = {
          x: Math.cos(theta0Rad),
          y: vySign * Math.sin(Math.abs(theta0Rad)),
        };
        rays.push({
          from: { x: lengthCm, y: exitY },
          to: add({ x: lengthCm, y: exitY }, scale(exitDir, 3.0)),
          kind: 'transmitted',
          dashed: false,
          intensity: curPower * 0.96,
          label: 'Guided exit beam',
          mediumIndex: nAmbient,
        });
        exitedEnd = true;
        break;
      }

      // Hits core-cladding wall
      const hitX = curX + dxToWall;
      const hitPoint: Vec2 = { x: hitX, y: targetWallY };
      const wallFresnel = computeFresnel(nCore, nClad, wallIncidenceDeg);

      rays.push({
        from: { x: curX, y: curY },
        to: hitPoint,
        kind: b === 0 ? 'transmitted' : isGuided ? 'tir' : 'reflected',
        dashed: false,
        intensity: curPower,
        mediumIndex: nCore,
      });

      bounces.push({
        index: b + 1,
        point: hitPoint,
        wall: wallName,
        wallIncidenceDeg,
        isTIR: isGuided,
        fresnelR: isGuided ? 1 : wallFresnel.rUnpol,
      });

      if (!isGuided) {
        // Ray refracts out into the cladding!
        const sinOut = clamp((nCore / nClad) * sinWall, -1, 1);
        const thetaOutRad = Math.asin(sinOut); // measured from wall normal (y-axis)
        const leakDir: Vec2 = {
          x: Math.sin(thetaOutRad),
          y: vySign * Math.cos(thetaOutRad),
        };
        rays.push({
          from: hitPoint,
          to: add(hitPoint, scale(leakDir, 2.8)),
          kind: 'leaked',
          dashed: false,
          intensity: Math.max(0.45, curPower * wallFresnel.tUnpol),
          label: `Cladding leak (θ_wall = ${wallIncidenceDeg.toFixed(1)}° < θ_c)`,
          mediumIndex: nClad,
        });

        // Faint Fresnel reflection continues for 1 segment so learner sees energy loss
        curPower *= wallFresnel.rUnpol;
        if (curPower < 0.08) {
          break;
        }
      }

      curX = hitX;
      curY = targetWallY;
      vySign = -vySign;
    }

    if (!exitedEnd && isGuided && curX < lengthCm) {
      rays.push({
        from: { x: curX, y: curY },
        to: { x: lengthCm, y: curY },
        kind: 'tir',
        dashed: false,
        intensity: curPower,
        mediumIndex: nCore,
      });
    }
  }

  const opticalPathLengthCm = isGuided
    ? (nCore * lengthCm) / Math.cos(thetaRMagRad)
    : null;

  return {
    nCore,
    nClad,
    nAmbient,
    launchAngleDeg,
    coreDiameterCm,
    lengthCm,
    canGuide,
    isMatchedIndex,
    numericalAperture,
    acceptanceAngleDeg,
    isAcceptanceClamped,
    coreCriticalAngleDeg,
    refractedCoreAngleDeg,
    wallIncidenceDeg,
    isGuided,
    clippedAtAperture: false,
    status,
    bounces,
    bounceCount: bounces.length,
    opticalPathLengthCm,
    intermodalDelayNsPerKm,
    rays,
  };
}

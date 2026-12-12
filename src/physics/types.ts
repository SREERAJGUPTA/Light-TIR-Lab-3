export interface Vec2 {
  x: number;
  y: number;
}

export type RayKind =
  | 'incident'
  | 'reflected'
  | 'tir'
  | 'transmitted'
  | 'leaked'
  | 'virtual-extension';

export interface RaySegment {
  from: Vec2;
  to: Vec2;
  kind: RayKind;
  dashed: boolean;
  /** Optical power / intensity fraction in [0, 1] */
  intensity: number;
  label?: string;
  mediumIndex?: number;
}

export type ApparatusMode = 'interface' | 'prism' | 'fibre';

export interface FresnelCoefficients {
  /** s-polarized (TE) power reflectance */
  rs: number;
  /** p-polarized (TM) power reflectance */
  rp: number;
  /** Unpolarized power reflectance R = (Rs + Rp) / 2 */
  rUnpol: number;
  /** Unpolarized power transmittance T = 1 - R */
  tUnpol: number;
}

export type InterfaceRegime =
  | 'normal'
  | 'matched'
  | 'refracted'
  | 'critical-grazing'
  | 'tir'
  | 'clipped';

export interface InterfaceInput {
  /** Refractive index of incident medium (Medium 1, y <= 0) */
  n1: number;
  /** Refractive index of second medium (Medium 2, y >= 0) */
  n2: number;
  /** Incidence angle measured from the normal in degrees, [0, 89.5] */
  incidenceDeg: number;
  /** Radius of the semicircular optical dome in cm (default 6.0) */
  domeRadiusCm?: number;
  /** Optional reference vacuum wavelength in nm for evanescent depth (default 589 nm) */
  wavelengthNm?: number;
  /** Finite half-width of the flat interface aperture in cm (default = domeRadiusCm) */
  apertureHalfWidthCm?: number;
  /** Optional lateral shift of the strike point along the flat interface in cm (default 0) */
  strikeOffsetCm?: number;
  /** Include dashed backward virtual ray extensions */
  showVirtualExtension?: boolean;
}

export interface InterfaceResult {
  n1: number;
  n2: number;
  incidenceDeg: number;
  reflectionDeg: number;
  transmittedDeg: number | null;
  criticalAngleDeg: number | null;
  brewsterAngleDeg: number | null;
  canTIR: boolean;
  isMatchedMedia: boolean;
  isNormalIncidence: boolean;
  isCritical: boolean;
  isTIR: boolean;
  clippedAtAperture: boolean;
  regime: InterfaceRegime;
  fresnel: FresnelCoefficients;
  /** Grade 12 / Enrichment: 1/e field penetration depth of evanescent wave in nm (TIR only) */
  evanescentDepthNm: number | null;
  domeRadiusCm: number;
  rays: RaySegment[];
}

export type PrismPresetId = 'bend90' | 'retro180' | 'free';

export interface PrismInput {
  nPrism: number;
  nEnv: number;
  /** Counter-clockwise rotation of the prism around its centroid in degrees */
  rotationDeg: number;
  /** Short leg length of the 45-90-45 prism in cm (default 6.0) */
  legLengthCm?: number;
  /** Vertical offset of the central incoming beam in cm (default 0) */
  beamOffsetCm?: number;
  /** Half-separation between top (A) and bottom (B) rays in dual-ray mode (default 0.7) */
  dualRayHalfSpanCm?: number;
  /** Trace two parallel rays (A top, B bottom) to visualize image inversion/erection */
  showDualRays?: boolean;
  /** Include dashed backward virtual ray extensions */
  showVirtualExtension?: boolean;
}

export type PrismFaceName = 'Leg A' | 'Leg B' | 'Hypotenuse';

export interface PrismFace {
  index: number;
  name: PrismFaceName;
  a: Vec2;
  b: Vec2;
  outwardNormal: Vec2;
}

export interface PrismFaceEvent {
  faceIndex: number;
  faceName: PrismFaceName;
  point: Vec2;
  incidenceDeg: number;
  outcome: 'enter' | 'tir' | 'exit' | 'partial-reflect' | 'grazing';
  fresnelR: number;
}

export interface PrismRayTrace {
  rayId: 'A' | 'B' | 'center';
  label: string;
  segments: RaySegment[];
  events: PrismFaceEvent[];
  tirCount: number;
  leakedCount: number;
  missedPrism: boolean;
  totalDeviationDeg: number | null;
  exitDirection: Vec2 | null;
  entryPoint: Vec2 | null;
}

export type PrismAlignmentTag =
  | '90°-bend'
  | '180°-retro'
  | 'refracting'
  | 'leaking'
  | 'missed';

export interface PrismResult {
  nPrism: number;
  nEnv: number;
  rotationDeg: number;
  legLengthCm: number;
  criticalAngleDeg: number | null;
  minIndexFor45TIR: number;
  supports45TIR: boolean;
  vertices: [Vec2, Vec2, Vec2];
  faces: PrismFace[];
  traces: PrismRayTrace[];
  primaryDeviationDeg: number | null;
  totalTIRReflections: number;
  hasLeakage: boolean;
  alignmentTag: PrismAlignmentTag;
}

export interface FibreInput {
  nCore: number;
  nClad: number;
  nAmbient: number;
  /** External launch angle relative to fibre axis in degrees, [-60, +60] */
  launchAngleDeg: number;
  /** Normalized entrance offset y0 / (coreDiameter/2) in [-1.5, +1.5]; |ratio| > 1 clips at cladding/aperture */
  launchOffsetRatio?: number;
  /** Core diameter in bench cm (default 1.6 cm for visual clarity; scaled identically in 2D/3D) */
  coreDiameterCm?: number;
  /** Fibre bench length in cm (default 12.0 cm) */
  lengthCm?: number;
  /** Include dashed backward virtual extensions */
  showVirtualExtension?: boolean;
}

export interface FibreBounce {
  index: number;
  point: Vec2;
  wall: 'top' | 'bottom';
  wallIncidenceDeg: number;
  isTIR: boolean;
  fresnelR: number;
}

export type FibreStatus =
  | 'guided-tir'
  | 'critical-boundary'
  | 'cladding-leak'
  | 'invalid-index'
  | 'clipped';

export interface FibreResult {
  nCore: number;
  nClad: number;
  nAmbient: number;
  launchAngleDeg: number;
  coreDiameterCm: number;
  lengthCm: number;
  canGuide: boolean;
  isMatchedIndex: boolean;
  numericalAperture: number;
  acceptanceAngleDeg: number;
  isAcceptanceClamped: boolean;
  coreCriticalAngleDeg: number | null;
  refractedCoreAngleDeg: number | null;
  wallIncidenceDeg: number | null;
  isGuided: boolean;
  clippedAtAperture: boolean;
  status: FibreStatus;
  bounces: FibreBounce[];
  bounceCount: number;
  opticalPathLengthCm: number | null;
  /** Grade 12 / Enrichment: intermodal pulse-broadening dispersion (ns per km) */
  intermodalDelayNsPerKm: number | null;
  rays: RaySegment[];
}

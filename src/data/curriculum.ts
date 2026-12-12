import type { ApparatusMode } from '../physics';

export interface MediumPreset {
  id: string;
  name: string;
  n: number;
  tint: string;
  note: string;
}

export const MEDIUM_PRESETS: MediumPreset[] = [
  { id: 'air', name: 'Air', n: 1.0, tint: '#FBF8F3', note: 'Reference medium (n = 1.00)' },
  { id: 'water', name: 'Water', n: 1.333, tint: '#DDEEEF', note: 'n = 1.333 (θc in air ≈ 48.61°)' },
  { id: 'quartz', name: 'Fused Silica', n: 1.46, tint: '#E6ECEF', note: 'Optical fibre cladding (n = 1.46)' },
  { id: 'acrylic', name: 'Acrylic (PMMA)', n: 1.49, tint: '#ECE9E2', note: 'Polymer light guides (n = 1.49)' },
  { id: 'crown', name: 'Crown Glass', n: 1.5, tint: '#DFEAEB', note: 'Standard prism glass (θc ≈ 41.81°)' },
  { id: 'flint', name: 'Dense Flint Glass', n: 1.62, tint: '#D4E4E7', note: 'High-index optical glass (θc ≈ 38.12°)' },
  { id: 'sapphire', name: 'Sapphire', n: 1.77, tint: '#CFE0E8', note: 'Durable crystal window (θc ≈ 34.40°)' },
  { id: 'diamond', name: 'Diamond', n: 2.42, tint: '#E9EEF2', note: 'Extreme brilliance (θc ≈ 24.41°)' },
];

export interface FibrePreset {
  id: string;
  name: string;
  nCore: number;
  nClad: number;
  nAmbient: number;
  launchAngleDeg: number;
  summary: string;
}

export const FIBRE_PRESETS: FibrePreset[] = [
  {
    id: 'telecom-oracle',
    name: 'Step-Index Silica (Oracle)',
    nCore: 1.48,
    nClad: 1.46,
    nAmbient: 1.0,
    launchAngleDeg: 10,
    summary: 'NA ≈ 0.2425, θa ≈ 14.03° in air',
  },
  {
    id: 'high-na-pmma',
    name: 'High-NA Polymer Fibre',
    nCore: 1.49,
    nClad: 1.4,
    nAmbient: 1.0,
    launchAngleDeg: 22,
    summary: 'Wide acceptance cone (NA ≈ 0.510, θa ≈ 30.7°)',
  },
  {
    id: 'underwater-launch',
    name: 'Submerged Fibre Launch',
    nCore: 1.48,
    nClad: 1.46,
    nAmbient: 1.333,
    launchAngleDeg: 8,
    summary: 'Water ambient narrows acceptance cone to ≈ 10.48°',
  },
  {
    id: 'bare-core',
    name: 'Unclad Glass Rod in Air',
    nCore: 1.5,
    nClad: 1.0,
    nAmbient: 1.0,
    launchAngleDeg: 35,
    summary: 'NA > 1 → θa clamped to 90° (high modal dispersion)',
  },
  {
    id: 'matched-index',
    name: 'Matched Core = Cladding',
    nCore: 1.48,
    nClad: 1.48,
    nAmbient: 1.0,
    launchAngleDeg: 12,
    summary: 'Zero index contrast → NA = 0, no guidance',
  },
];

export interface TeacherPreset {
  id: string;
  title: string;
  level: 'Grade 10' | 'Grade 12';
  apparatus: ApparatusMode;
  summary: string;
  apply: {
    n1?: number;
    n2?: number;
    incidenceDeg?: number;
    nPrism?: number;
    nEnv?: number;
    prismRotationDeg?: number;
    nCore?: number;
    nClad?: number;
    nAmbient?: number;
    launchAngleDeg?: number;
  };
}

export const TEACHER_PRESETS: TeacherPreset[] = [
  {
    id: 'oracle-glass-30',
    title: 'Glass → Air at 30° (Refraction Oracle)',
    level: 'Grade 10',
    apparatus: 'interface',
    summary: 'n₁ = 1.50 → n₂ = 1.00, θi = 30° gives transmitted θt ≈ 48.59°.',
    apply: { n1: 1.5, n2: 1.0, incidenceDeg: 30 },
  },
  {
    id: 'oracle-glass-critical',
    title: 'Glass → Air Critical Grazing (41.81°)',
    level: 'Grade 12',
    apparatus: 'interface',
    summary: 'Exact critical angle θc = arcsin(1/1.5) ≈ 41.81° with 90° grazing emergence.',
    apply: { n1: 1.5, n2: 1.0, incidenceDeg: 41.81 },
  },
  {
    id: 'oracle-glass-50',
    title: 'Glass → Air at 50° (TIR Oracle)',
    level: 'Grade 10',
    apparatus: 'interface',
    summary: 'Above θc: 100% Total Internal Reflection (R = 1, T = 0).',
    apply: { n1: 1.5, n2: 1.0, incidenceDeg: 50 },
  },
  {
    id: 'low-to-high',
    title: 'Air → Glass at 65° (No TIR Possible)',
    level: 'Grade 10',
    apparatus: 'interface',
    summary: 'n₁ < n₂ bends light toward normal; TIR never occurs at any angle.',
    apply: { n1: 1.0, n2: 1.5, incidenceDeg: 65 },
  },
  {
    id: 'diamond-brilliance',
    title: 'Diamond → Air at 30° (Brilliance)',
    level: 'Grade 10',
    apparatus: 'interface',
    summary: 'High index n₁ = 2.42 gives tiny θc ≈ 24.41°, trapping light inside cut facets.',
    apply: { n1: 2.42, n2: 1.0, incidenceDeg: 30 },
  },
  {
    id: 'prism-90',
    title: 'Right-Angle Prism: 90° Periscope Bend',
    level: 'Grade 12',
    apparatus: 'prism',
    summary: 'Single 45° TIR off hypotenuse (n = 1.50 > √2) turns dual beam cleanly by 90°.',
    apply: { nPrism: 1.5, nEnv: 1.0, prismRotationDeg: 0 },
  },
  {
    id: 'prism-180',
    title: 'Right-Angle Prism: 180° Porro Retroreflector',
    level: 'Grade 12',
    apparatus: 'prism',
    summary: 'Two consecutive 45° TIR bounces reverse direction by 180° and invert rays A & B.',
    apply: { nPrism: 1.5, nEnv: 1.0, prismRotationDeg: 135 },
  },
  {
    id: 'fibre-oracle',
    title: 'Optical Fibre Oracle (1.48 / 1.46 in Air)',
    level: 'Grade 12',
    apparatus: 'fibre',
    summary: 'NA ≈ 0.24249, acceptance cone θa ≈ 14.03°; test 10° (guided) vs 20° (leaky).',
    apply: { nCore: 1.48, nClad: 1.46, nAmbient: 1.0, launchAngleDeg: 10 },
  },
];

export interface ExplainCard {
  id: string;
  tier: 'Grade 10 Foundation' | 'Grade 12 Board' | 'Grade 12 Enrichment';
  title: string;
  equation?: string;
  body: string;
  keyTakeaway: string;
}

export const EXPLAIN_CARDS: ExplainCard[] = [
  {
    id: 'denser-to-rarer',
    tier: 'Grade 10 Foundation',
    title: 'Why Light Bends Away From the Normal',
    equation: 'n₁ > n₂  ⇒  θₜ > θᵢ',
    body: 'When a ray travels from an optically denser medium (like glass or water) into a rarer medium (like air), it speeds up and swings away from the normal line. As you increase the angle of incidence, the emerging ray tilts closer and closer to the flat surface.',
    keyTakeaway: 'TIR requires two conditions: light must travel from denser to rarer (n₁ > n₂), and θᵢ must exceed the critical angle θc.',
  },
  {
    id: 'critical-angle-law',
    tier: 'Grade 12 Board',
    title: 'Critical Angle from Snell’s Law',
    equation: 'n₁ sin θc = n₂ sin 90°  ⇒  sin θc = n₂ / n₁',
    body: 'At the exact critical angle θc, the refracted ray skims along the boundary at θₜ = 90°. For any incidence angle strictly greater than θc, (n₁/n₂) sin θᵢ > 1 has no real refracted angle, so 100% of the incident optical power reflects back into Medium 1.',
    keyTakeaway: 'For Crown Glass (1.50) to Air (1.00), θc = arcsin(2/3) ≈ 41.81°. For Water (1.333) to Air, θc ≈ 48.61°.',
  },
  {
    id: 'fresnel-continuity',
    tier: 'Grade 12 Enrichment',
    title: 'Fresnel Reflectance & Brewster’s Angle',
    equation: 'R = ½(Rs + Rp),   tan θB = n₂ / n₁ < tan θc',
    body: 'Reflection does not suddenly switch on at θc. Even at 0° normal incidence, a glass-air boundary reflects 4% of power. As θᵢ approaches θc, Fresnel reflectance climbs steeply and continuously to R = 100% while transmittance T = 1 − R drops smoothly to 0%.',
    keyTakeaway: 'At Brewster’s angle θB (33.69° for 1.50 → 1.00), p-polarized reflection vanishes (Rp = 0) before rising sharply to 1 at θc.',
  },
  {
    id: 'reflecting-prisms',
    tier: 'Grade 12 Board',
    title: '45°–90°–45° Total Reflecting Prisms',
    equation: 'sin 45° > n_env / n_prism  ⇒  n_prism > √2 · n_env ≈ 1.4142',
    body: 'Because Crown Glass (n = 1.50) has θc ≈ 41.81° < 45°, light striking an internal face at 45° undergoes lossless 100% TIR. Orienting a short leg toward the beam produces a 90° periscope bend; orienting the hypotenuse toward the beam creates a 180° Porro retroreflector that inverts rays A and B.',
    keyTakeaway: 'Unlike silvered mirrors, TIR prisms suffer no metallic absorption loss, never tarnish, and produce zero ghost reflections.',
  },
  {
    id: 'optical-fibre-na',
    tier: 'Grade 12 Board',
    title: 'Step-Index Optical Fibre & Acceptance Cone',
    equation: 'NA = √(n_core² − n_clad²),   θa = arcsin(NA / n₀)',
    body: 'A step-index fibre guides light by repeated TIR along the core-cladding boundary (requiring n_core > n_clad). Applying Snell’s law at the cleaved entrance face together with θ_wall ≥ θc = arcsin(n_clad / n_core) defines the maximum external acceptance half-angle θa.',
    keyTakeaway: 'For n_core = 1.48 and n_clad = 1.46 in air, NA ≈ 0.24249 and θa ≈ 14.03°. Rays launched steeper than 14.03° leak into the cladding.',
  },
  {
    id: 'evanescent-and-dispersion',
    tier: 'Grade 12 Enrichment',
    title: 'Evanescent Decay & Intermodal Dispersion',
    equation: 'd_p = λ₀ / (2π√(n₁² sin²θᵢ − n₂²)),   Δt/L = (n_core/c)(n_core/n_clad − 1)',
    body: 'During TIR, electromagnetic boundary conditions still produce an exponentially decaying evanescent field penetrating a fraction of a wavelength into Medium 2 (carrying zero net average power across the boundary unless frustrated by a nearby prism). In multimode fibres, steep rays travel a longer zigzag path than axial rays, causing pulse spreading Δt/L.',
    keyTakeaway: 'Smaller index contrast (n_core − n_clad) shrinks NA and dramatically reduces intermodal dispersion in telecom fibres.',
  },
];

export interface MisconceptionQuestion {
  id: string;
  tier: 'Grade 10' | 'Grade 12';
  prompt: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export const MISCONCEPTION_QUESTIONS: MisconceptionQuestion[] = [
  {
    id: 'mc-low-to-high',
    tier: 'Grade 10',
    prompt: 'A laser travels in air (n₁ = 1.00) and strikes a flat block of Crown Glass (n₂ = 1.50) at θᵢ = 88°. What happens?',
    options: [
      'It undergoes Total Internal Reflection because 88° is larger than 41.8°.',
      'It still refracts into the glass at ≈ 41.8°, because low-to-high index light bends toward the normal and can never reach θₜ = 90°.',
      'It splits into two equal 50% beams at 45°.',
    ],
    correctIndex: 1,
    explanation: 'Snell’s law gives sin θₜ = (1.00 / 1.50) sin 88° ≈ 0.666 < 1, so θₜ ≈ 41.8°. Because n₁ < n₂, θₜ is always smaller than θᵢ—grazing emergence (90°) and TIR are physically impossible.',
  },
  {
    id: 'mc-fresnel-ramp',
    tier: 'Grade 12',
    prompt: 'As you sweep a beam inside glass (n₁ = 1.50 → air) from 0° up to 41.81°, how does the reflected ray behave?',
    options: [
      'No reflected ray exists until θᵢ strictly exceeds 41.81°, when reflection jumps instantly from 0% to 100%.',
      'A partial Fresnel reflected ray is present at every angle (starting at 4% at 0°) and intensifies continuously to 100% at θc.',
      'Reflected intensity decreases to zero at θc and then flips back to 100%.',
    ],
    correctIndex: 1,
    explanation: 'Boundary continuity guarantees partial Fresnel reflection at every angle below θc. At 0°, R = ((1.5−1)/(1.5+1))² = 4%, climbing smoothly to 100% right at θc = 41.81°.',
  },
  {
    id: 'mc-prism-index',
    tier: 'Grade 12',
    prompt: 'You fill a hollow 45°–90°–45° prism shell with water (n = 1.333) in air and aim a horizontal beam perpendicularly into one short leg. Will it make a crisp 90° TIR bend?',
    options: [
      'Yes — every right-angle prism turns light by 90° regardless of refractive index.',
      'No — water’s critical angle is 48.61° > 45°, so most of the beam leaks out through the hypotenuse.',
      'Yes, but it turns the beam by 180° instead of 90°.',
    ],
    correctIndex: 1,
    explanation: 'For 45° internal incidence to undergo TIR in air, we require n > 1 / sin 45° = √2 ≈ 1.4142. Because 1.333 < 1.4142, the beam refracts out of the hypotenuse instead of totally reflecting.',
  },
  {
    id: 'mc-fibre-cladding',
    tier: 'Grade 12',
    prompt: 'In a step-index optical fibre (n_core = 1.48, n_clad = 1.46 in air), why is a ray launched at θ₀ = 20° NOT guided?',
    options: [
      'Because 20° exceeds the acceptance half-angle θa ≈ 14.03°, making the core-cladding strike angle (76.6°) smaller than θc ≈ 80.57°.',
      'Because the ray reflects off the flat entrance face before entering the core.',
      'Because optical fibres only guide rays launched at exactly 0° along the axis.',
    ],
    correctIndex: 0,
    explanation: 'At θ₀ = 20°, refraction at the entrance face gives θᵣ ≈ 13.36°, so the ray hits the cladding at θ_wall = 90° − 13.36° = 76.64° < θc = 80.57° and refracts out into the cladding.',
  },
];

import { create } from 'zustand';
import {
  solveInterface,
  solveOpticalFibre,
  solveRightAnglePrism,
  type ApparatusMode,
  type FibreResult,
  type InterfaceResult,
  type PrismResult,
} from '../physics';

export type DrawerMode = 'explore' | 'explain' | 'investigate' | 'teacher';
export type ViewMode = '2d' | '3d';
export type GradeTier = 'grade10' | 'grade12';

export interface ObservationRow {
  id: string;
  timestamp: string;
  apparatus: ApparatusMode;
  summary: string;
  nPrimary: string;
  nSecondary: string;
  angleInputDeg: string;
  angleOutputDeg: string;
  criticalOrNADeg: string;
  outcome: string;
}

export interface InquiryProgress {
  /** Distinct medium-pair keys where learner measured near critical angle (within ±1.5°) */
  measuredCriticalPairs: string[];
  /** Verified low-to-high (n1 < n2) at steep incidence without TIR */
  verifiedLowToHighNoTIR: boolean;
  /** Achieved 90° TIR bend on right-angle prism */
  achievedPrism90: boolean;
  /** Achieved 180° Porro retroreflection on right-angle prism */
  achievedPrism180: boolean;
  /** Verified prism leakage when n < sqrt(2) */
  testedPrismLeakage: boolean;
  /** Verified guided TIR inside fibre acceptance cone */
  verifiedFibreGuided: boolean;
  /** Verified cladding leakage outside fibre acceptance cone */
  verifiedFibreLeaked: boolean;
}

export interface StudioState {
  // Navigation & view state (preserved seamlessly across 2D <-> 3D)
  apparatus: ApparatusMode;
  viewMode: ViewMode;
  drawerMode: DrawerMode;
  gradeTier: GradeTier;
  showPetals: boolean;
  showVirtualExtensions: boolean;
  showEvanescentWave: boolean;
  showAngleArcs: boolean;
  showFresnelLabels: boolean;
  showDualPrismRays: boolean;
  showAcceptanceCone: boolean;

  // Apparatus A: Interface Goniometer
  n1: number;
  n2: number;
  incidenceDeg: number;

  // Apparatus B: Right-Angle Reflecting Prism
  nPrism: number;
  nEnv: number;
  prismRotationDeg: number;
  prismBeamOffsetCm: number;

  // Apparatus C: Step-Index Optical Fibre
  nCore: number;
  nClad: number;
  nAmbient: number;
  launchAngleDeg: number;
  launchOffsetRatio: number;

  // Pedagogy & Observation Logging
  observations: ObservationRow[];
  inquiry: InquiryProgress;
  quizAnswers: Record<string, number>;
  liveAnnouncement: string;

  // Actions
  setApparatus: (mode: ApparatusMode) => void;
  setViewMode: (mode: ViewMode) => void;
  setDrawerMode: (mode: DrawerMode) => void;
  setGradeTier: (tier: GradeTier) => void;
  toggleOption: (
    key:
      | 'showPetals'
      | 'showVirtualExtensions'
      | 'showEvanescentWave'
      | 'showAngleArcs'
      | 'showFresnelLabels'
      | 'showDualPrismRays'
      | 'showAcceptanceCone'
  ) => void;

  setInterfaceParams: (patch: { n1?: number; n2?: number; incidenceDeg?: number }) => void;
  swapInterfaceMedia: () => void;
  snapToCriticalAngle: () => void;

  setPrismParams: (patch: {
    nPrism?: number;
    nEnv?: number;
    prismRotationDeg?: number;
    prismBeamOffsetCm?: number;
  }) => void;

  setFibreParams: (patch: {
    nCore?: number;
    nClad?: number;
    nAmbient?: number;
    launchAngleDeg?: number;
    launchOffsetRatio?: number;
  }) => void;

  applyTeacherPreset: (apparatus: ApparatusMode, patch: Record<string, number | undefined>) => void;
  recordObservation: () => void;
  removeObservation: (id: string) => void;
  clearObservations: () => void;
  answerQuiz: (questionId: string, optionIndex: number) => void;
  resetStudio: () => void;
}

function evaluateInquiryUpdate(
  state: Pick<
    StudioState,
    | 'apparatus'
    | 'n1'
    | 'n2'
    | 'incidenceDeg'
    | 'nPrism'
    | 'nEnv'
    | 'prismRotationDeg'
    | 'prismBeamOffsetCm'
    | 'showDualPrismRays'
    | 'nCore'
    | 'nClad'
    | 'nAmbient'
    | 'launchAngleDeg'
    | 'launchOffsetRatio'
    | 'inquiry'
  >,
  isLogging = false
): InquiryProgress {
  const next: InquiryProgress = {
    ...state.inquiry,
    measuredCriticalPairs: [...state.inquiry.measuredCriticalPairs],
  };

  if (state.apparatus === 'interface') {
    const res = solveInterface({
      n1: state.n1,
      n2: state.n2,
      incidenceDeg: state.incidenceDeg,
    });
    if (
      res.criticalAngleDeg !== null &&
      Math.abs(state.incidenceDeg - res.criticalAngleDeg) <= 1.25 &&
      (isLogging || Math.abs(state.incidenceDeg - res.criticalAngleDeg) <= 0.45)
    ) {
      const pairKey = `${state.n1.toFixed(2)}→${state.n2.toFixed(2)}`;
      if (!next.measuredCriticalPairs.includes(pairKey)) {
        next.measuredCriticalPairs.push(pairKey);
      }
    }
    if (state.n1 < state.n2 - 0.05 && state.incidenceDeg >= 60 && !res.isTIR) {
      next.verifiedLowToHighNoTIR = true;
    }
  } else if (state.apparatus === 'prism') {
    const res = solveRightAnglePrism({
      nPrism: state.nPrism,
      nEnv: state.nEnv,
      rotationDeg: state.prismRotationDeg,
      beamOffsetCm: state.prismBeamOffsetCm,
      showDualRays: state.showDualPrismRays,
    });
    if (res.alignmentTag === '90°-bend') {
      next.achievedPrism90 = true;
    }
    if (res.alignmentTag === '180°-retro') {
      next.achievedPrism180 = true;
    }
    if (!res.supports45TIR && res.hasLeakage) {
      next.testedPrismLeakage = true;
    }
  } else if (state.apparatus === 'fibre') {
    const res = solveOpticalFibre({
      nCore: state.nCore,
      nClad: state.nClad,
      nAmbient: state.nAmbient,
      launchAngleDeg: state.launchAngleDeg,
      launchOffsetRatio: state.launchOffsetRatio,
    });
    if (res.canGuide && res.isGuided && Math.abs(state.launchAngleDeg) >= 3 && res.bounceCount >= 1) {
      next.verifiedFibreGuided = true;
    }
    if (res.canGuide && !res.isGuided && res.status === 'cladding-leak') {
      next.verifiedFibreLeaked = true;
    }
  }

  return next;
}

export function selectInterfaceResult(s: StudioState): InterfaceResult {
  return solveInterface({
    n1: s.n1,
    n2: s.n2,
    incidenceDeg: s.incidenceDeg,
    showVirtualExtension: s.showVirtualExtensions,
  });
}

export function selectPrismResult(s: StudioState): PrismResult {
  return solveRightAnglePrism({
    nPrism: s.nPrism,
    nEnv: s.nEnv,
    rotationDeg: s.prismRotationDeg,
    beamOffsetCm: s.prismBeamOffsetCm,
    showDualRays: s.showDualPrismRays,
    showVirtualExtension: s.showVirtualExtensions,
  });
}

export function selectFibreResult(s: StudioState): FibreResult {
  return solveOpticalFibre({
    nCore: s.nCore,
    nClad: s.nClad,
    nAmbient: s.nAmbient,
    launchAngleDeg: s.launchAngleDeg,
    launchOffsetRatio: s.launchOffsetRatio,
    showVirtualExtension: s.showVirtualExtensions,
  });
}

const INITIAL_INQUIRY: InquiryProgress = {
  measuredCriticalPairs: [],
  verifiedLowToHighNoTIR: false,
  achievedPrism90: false,
  achievedPrism180: false,
  testedPrismLeakage: false,
  verifiedFibreGuided: false,
  verifiedFibreLeaked: false,
};

export const useStudioStore = create<StudioState>((set, get) => ({
  apparatus: 'interface',
  viewMode: '2d',
  drawerMode: 'explore',
  gradeTier: 'grade12',
  showPetals: true,
  showVirtualExtensions: false,
  showEvanescentWave: true,
  showAngleArcs: true,
  showFresnelLabels: true,
  showDualPrismRays: true,
  showAcceptanceCone: true,

  // Start at Crown Glass -> Air just below critical angle so learners feel the threshold sweep!
  n1: 1.5,
  n2: 1.0,
  incidenceDeg: 35,

  // Right-Angle Prism defaults
  nPrism: 1.5,
  nEnv: 1.0,
  prismRotationDeg: 0,
  prismBeamOffsetCm: 0,

  // Optical Fibre Oracle defaults
  nCore: 1.48,
  nClad: 1.46,
  nAmbient: 1.0,
  launchAngleDeg: 10,
  launchOffsetRatio: 0,

  observations: [],
  inquiry: { ...INITIAL_INQUIRY },
  quizAnswers: {},
  liveAnnouncement: '03 TIR Total Internal Reflection Studio loaded.',

  setApparatus: (apparatus) =>
    set((state) => {
      const next = { ...state, apparatus };
      return {
        apparatus,
        inquiry: evaluateInquiryUpdate(next, false),
        liveAnnouncement: `Switched apparatus to ${
          apparatus === 'interface'
            ? 'Interface Goniometer'
            : apparatus === 'prism'
              ? 'Right-Angle Reflecting Prism'
              : 'Step-Index Optical Fibre'
        }.`,
      };
    }),

  setViewMode: (viewMode) =>
    set({
      viewMode,
      liveAnnouncement: `Switched optical stage to ${viewMode === '2d' ? '2D Precision Scientific View' : '3D Sakura Atelier Bench'}.`,
    }),

  setDrawerMode: (drawerMode) => set({ drawerMode }),
  setGradeTier: (gradeTier) => set({ gradeTier }),

  toggleOption: (key) => set((state) => ({ [key]: !state[key] })),

  setInterfaceParams: (patch) =>
    set((state) => {
      const n1 = patch.n1 !== undefined ? Number(patch.n1.toFixed(3)) : state.n1;
      const n2 = patch.n2 !== undefined ? Number(patch.n2.toFixed(3)) : state.n2;
      const incidenceDeg =
        patch.incidenceDeg !== undefined
          ? Math.max(0, Math.min(89.5, Number(patch.incidenceDeg.toFixed(2))))
          : state.incidenceDeg;
      const next = { ...state, apparatus: 'interface' as const, n1, n2, incidenceDeg };
      return {
        n1,
        n2,
        incidenceDeg,
        inquiry: evaluateInquiryUpdate(next, false),
      };
    }),

  swapInterfaceMedia: () =>
    set((state) => {
      const next = { ...state, n1: state.n2, n2: state.n1 };
      return {
        n1: state.n2,
        n2: state.n1,
        inquiry: evaluateInquiryUpdate(next, false),
        liveAnnouncement: `Swapped media: n₁ = ${state.n2.toFixed(2)}, n₂ = ${state.n1.toFixed(2)}.`,
      };
    }),

  snapToCriticalAngle: () =>
    set((state) => {
      if (state.n1 <= state.n2) {
        return {
          liveAnnouncement: 'No critical angle exists when n₁ ≤ n₂.',
        };
      }
      const tc = Number(((Math.asin(state.n2 / state.n1) * 180) / Math.PI).toFixed(2));
      const next = { ...state, incidenceDeg: tc };
      return {
        incidenceDeg: tc,
        inquiry: evaluateInquiryUpdate(next, false),
        liveAnnouncement: `Snapped incidence to critical angle θc = ${tc.toFixed(2)}°.`,
      };
    }),

  setPrismParams: (patch) =>
    set((state) => {
      const nPrism = patch.nPrism !== undefined ? Number(patch.nPrism.toFixed(3)) : state.nPrism;
      const nEnv = patch.nEnv !== undefined ? Number(patch.nEnv.toFixed(3)) : state.nEnv;
      const prismRotationDeg =
        patch.prismRotationDeg !== undefined
          ? ((Math.round(patch.prismRotationDeg * 10) / 10) % 360 + 360) % 360
          : state.prismRotationDeg;
      const prismBeamOffsetCm =
        patch.prismBeamOffsetCm !== undefined
          ? Math.max(-2.4, Math.min(2.4, Number(patch.prismBeamOffsetCm.toFixed(2))))
          : state.prismBeamOffsetCm;
      const next = {
        ...state,
        apparatus: 'prism' as const,
        nPrism,
        nEnv,
        prismRotationDeg,
        prismBeamOffsetCm,
      };
      return {
        nPrism,
        nEnv,
        prismRotationDeg,
        prismBeamOffsetCm,
        inquiry: evaluateInquiryUpdate(next, false),
      };
    }),

  setFibreParams: (patch) =>
    set((state) => {
      const nCore = patch.nCore !== undefined ? Number(patch.nCore.toFixed(3)) : state.nCore;
      const nClad = patch.nClad !== undefined ? Number(patch.nClad.toFixed(3)) : state.nClad;
      const nAmbient =
        patch.nAmbient !== undefined ? Number(patch.nAmbient.toFixed(3)) : state.nAmbient;
      const launchAngleDeg =
        patch.launchAngleDeg !== undefined
          ? Math.max(-55, Math.min(55, Number(patch.launchAngleDeg.toFixed(2))))
          : state.launchAngleDeg;
      const launchOffsetRatio =
        patch.launchOffsetRatio !== undefined
          ? Math.max(-1.2, Math.min(1.2, Number(patch.launchOffsetRatio.toFixed(2))))
          : state.launchOffsetRatio;
      const next = {
        ...state,
        apparatus: 'fibre' as const,
        nCore,
        nClad,
        nAmbient,
        launchAngleDeg,
        launchOffsetRatio,
      };
      return {
        nCore,
        nClad,
        nAmbient,
        launchAngleDeg,
        launchOffsetRatio,
        inquiry: evaluateInquiryUpdate(next, false),
      };
    }),

  applyTeacherPreset: (apparatus, patch) =>
    set((state) => {
      const next = {
        ...state,
        apparatus,
        n1: patch.n1 ?? state.n1,
        n2: patch.n2 ?? state.n2,
        incidenceDeg: patch.incidenceDeg ?? state.incidenceDeg,
        nPrism: patch.nPrism ?? state.nPrism,
        nEnv: patch.nEnv ?? state.nEnv,
        prismRotationDeg: patch.prismRotationDeg ?? state.prismRotationDeg,
        nCore: patch.nCore ?? state.nCore,
        nClad: patch.nClad ?? state.nClad,
        nAmbient: patch.nAmbient ?? state.nAmbient,
        launchAngleDeg: patch.launchAngleDeg ?? state.launchAngleDeg,
      };
      return {
        ...next,
        inquiry: evaluateInquiryUpdate(next, false),
        liveAnnouncement: `Loaded verification preset in ${apparatus} apparatus.`,
      };
    }),

  recordObservation: () => {
    const state = get();
    const now = new Date();
    const timestamp = now.toTimeString().slice(0, 8);
    const id = `obs-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    let row: ObservationRow;
    if (state.apparatus === 'interface') {
      const res = selectInterfaceResult(state);
      row = {
        id,
        timestamp,
        apparatus: 'interface',
        summary: `Interface ${res.n1.toFixed(2)} → ${res.n2.toFixed(2)}`,
        nPrimary: res.n1.toFixed(3),
        nSecondary: res.n2.toFixed(3),
        angleInputDeg: `${res.incidenceDeg.toFixed(2)}°`,
        angleOutputDeg:
          res.transmittedDeg !== null ? `${res.transmittedDeg.toFixed(2)}°` : 'TIR (none)',
        criticalOrNADeg:
          res.criticalAngleDeg !== null ? `θc=${res.criticalAngleDeg.toFixed(2)}°` : 'None (n₁≤n₂)',
        outcome: `${res.regime.toUpperCase()} · R=${(res.fresnel.rUnpol * 100).toFixed(1)}%`,
      };
    } else if (state.apparatus === 'prism') {
      const res = selectPrismResult(state);
      row = {
        id,
        timestamp,
        apparatus: 'prism',
        summary: `45°-90°-45° Prism (φ=${res.rotationDeg.toFixed(1)}°)`,
        nPrimary: res.nPrism.toFixed(3),
        nSecondary: res.nEnv.toFixed(3),
        angleInputDeg: `φ=${res.rotationDeg.toFixed(1)}°`,
        angleOutputDeg:
          res.primaryDeviationDeg !== null ? `δ=${res.primaryDeviationDeg.toFixed(1)}°` : '—',
        criticalOrNADeg:
          res.criticalAngleDeg !== null ? `θc=${res.criticalAngleDeg.toFixed(2)}°` : 'None',
        outcome: `${res.alignmentTag} (${res.traces[0]?.tirCount ?? 0} TIR)`,
      };
    } else {
      const res = selectFibreResult(state);
      row = {
        id,
        timestamp,
        apparatus: 'fibre',
        summary: `Optical Fibre (${res.nCore.toFixed(2)}/${res.nClad.toFixed(2)})`,
        nPrimary: res.nCore.toFixed(3),
        nSecondary: res.nClad.toFixed(3),
        angleInputDeg: `θ₀=${res.launchAngleDeg.toFixed(2)}°`,
        angleOutputDeg:
          res.wallIncidenceDeg !== null ? `θw=${res.wallIncidenceDeg.toFixed(2)}°` : 'Clipped',
        criticalOrNADeg: `NA=${res.numericalAperture.toFixed(4)} · θa=${res.acceptanceAngleDeg.toFixed(2)}°`,
        outcome: res.isGuided
          ? `GUIDED (${res.bounceCount} bounces)`
          : res.status.toUpperCase(),
      };
    }

    const updatedInquiry = evaluateInquiryUpdate(state, true);
    set({
      observations: [row, ...state.observations].slice(0, 40),
      inquiry: updatedInquiry,
      liveAnnouncement: `Logged observation: ${row.summary}, ${row.outcome}.`,
    });
  },

  removeObservation: (id) =>
    set((state) => ({
      observations: state.observations.filter((o) => o.id !== id),
    })),

  clearObservations: () =>
    set({
      observations: [],
      liveAnnouncement: 'Cleared observation log.',
    }),

  answerQuiz: (questionId, optionIndex) =>
    set((state) => ({
      quizAnswers: { ...state.quizAnswers, [questionId]: optionIndex },
    })),

  resetStudio: () =>
    set({
      n1: 1.5,
      n2: 1.0,
      incidenceDeg: 35,
      nPrism: 1.5,
      nEnv: 1.0,
      prismRotationDeg: 0,
      prismBeamOffsetCm: 0,
      nCore: 1.48,
      nClad: 1.46,
      nAmbient: 1.0,
      launchAngleDeg: 10,
      launchOffsetRatio: 0,
      liveAnnouncement: 'Reset optical bench parameters to studio defaults.',
    }),
}));

export function buildObservationsCSV(rows: ObservationRow[]): string {
  const header = [
    'Timestamp',
    'Apparatus',
    'Configuration',
    'n_primary',
    'n_secondary',
    'Input_Angle',
    'Output_Angle',
    'Critical_or_NA',
    'Outcome',
  ];
  const escape = (val: string) => `"${val.replace(/"/g, '""')}"`;
  const lines = [
    header.join(','),
    ...rows.map((r) =>
      [
        r.timestamp,
        r.apparatus,
        r.summary,
        r.nPrimary,
        r.nSecondary,
        r.angleInputDeg,
        r.angleOutputDeg,
        r.criticalOrNADeg,
        r.outcome,
      ]
        .map(escape)
        .join(',')
    ),
  ];
  return lines.join('\r\n');
}

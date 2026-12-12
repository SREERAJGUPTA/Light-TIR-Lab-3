# 03 TIR — Total Internal Reflection Studio

**Suite:** Sakura Atelier • The Light Atelier (Grades 10–12 Ray Optics & Optical Instruments)  
**Module:** Standalone `03 TIR` Vertical Slice (Zero Runtime CDNs • Offline-Ready Static Production Build)

---

## Overview

An interactive ray-optics studio crafted in the **Sakura Atelier** aesthetic (warm ivory `#F8F5EF`, soft cream `#FFF9F0`, dusty Sakura pink `#E8B7C8`, champagne gold `#C6A77B`, deep navy typography, and restrained teal scientific accents), designed for **CBSE Class XII** (*Ray Optics and Optical Instruments*) with an accessible **Grade 10 Foundation** entry path.

### Apparatuses & Signature Interactions

1. **Interface Goniometer Bench** — Smoothly sweep incidence angle $\theta_i$ across the critical angle $\theta_c = \arcsin(n_2 / n_1)$ on a semicircular optical dome. Real-time Fresnel power reflectance $R(\theta_i)$ and transmittance $T(\theta_i)$ scale ray visibility continuously up to 100% TIR, with Grade 12 evanescent field depth $d_p$ and Brewster's angle $\theta_B$. Swap $n_1 \leftrightarrow n_2$ to prove why low-to-high index light never undergoes TIR.
2. **Right-Angle Reflecting Prism Studio ($45^\circ\text{–}90^\circ\text{–}45^\circ$)** — Rotate a crystal prism on a graduated brass rotary table through $360^\circ$ with exact 2D ray-polygon intersection across all three faces. Snap to the **$90^\circ$ Periscope Bend** or **$180^\circ$ Porro Retroreflector** (dual rays A & B visually demonstrate image inversion), or lower $n_{\text{prism}} < \sqrt{2}$ to expose $45^\circ$ refraction leakage.
3. **Step-Index Optical Fibre Launch Bench** — Tune external launch angle $\theta_0$ into a cleaved step-index optical fibre ($n_{\text{core}}, n_{\text{clad}}, n_0$) with a live shaded **acceptance cone** ($\pm\theta_a = \pm\arcsin(NA / n_0)$, $NA = \sqrt{n_{\text{core}}^2 - n_{\text{clad}}^2}$). Rays inside $\theta_a$ propagate via crisp guided TIR zig-zags; rays outside $\theta_a$ refract out into the cladding.

### Learning Modes & Accessibility

- **Grade 10 Foundation** vs. **Grade 12 Depth** tier selector.
- **2D Scientific** ↔ **3D Atelier** live view switch bound to the exact same Zustand optical state (hinoki/maple tabletop, machined brass mounts, PBR optical glass, procedural offline `RoomEnvironment` GI, and toggleable drifting Sakura petals).
- **Four Workbench Drawers:** `Explore`, `Explain` (clearly tagged Grade 10 / Grade 12 / Enrichment cards + interactive Fresnel, Snell & NA plots), `Investigate` (4 physics-verified inquiry missions + 4 conceptual misconception checks), and `Teacher` (8 CBSE/oracle presets + live solver telemetry).
- **Keyboard & Screen-Reader Support:** Full keyboard manipulation (`Arrow` keys, `Shift+Arrow` fine sweep, `C` to snap to $\theta_c$), ARIA live announcements, and offline **CSV Observation Export** (`03_tir_observations.csv`).

---

## Independent Verification Oracles (`npm test`)

All 18 numerical checks in `src/physics/__tests__/tirSolver.test.ts` run independently of the UI/3D renderer:

- **Interface ($n_1 = 1.5,\; n_2 = 1.0$):** $\theta_c \approx 41.8103^\circ$; $30^\circ$ transmits ($\theta_t \approx 48.5904^\circ$, $R + T = 1$); $50^\circ$ reflects via TIR ($R = 1,\; T = 0$).
- **Step-Index Optical Fibre ($n_{\text{core}} = 1.48,\; n_{\text{clad}} = 1.46$ in air):** $NA \approx 0.24249$, $\theta_a \approx 14.03^\circ$, core $\theta_c \approx 80.57^\circ$; $10^\circ$ guided via TIR, $20^\circ$ leaks into cladding.
- **Right-Angle Prism ($n = 1.5$):** Exact $90^\circ$ single-TIR bend at $\phi = 0^\circ$, exact $180^\circ$ double-TIR retroreflection at $\phi = 135^\circ$, and $45^\circ$ leakage when $n = 1.33 < \sqrt{2}$.
- **Boundary & Degenerate Checks:** Exact critical grazing singularity ($\theta_t = 90^\circ$, zero `NaN`), normal incidence ($R = ((n_1 - n_2)/(n_1 + n_2))^2$), matched indices ($R = 0, T = 1$), low-to-high non-TIR proof, $NA \ge n_0$ clamping, finite-aperture clipping, and solid actual vs. dashed virtual ray classification.

See [`MODEL_CARD.md`](./MODEL_CARD.md) for full coordinate origins, sign rules, and assumptions.

---

## Local Development & Static Production Build

```bash
npm install
npm test          # Independent numerical verification oracles (Vitest)
npm run typecheck # TypeScript strict type-checking
npm run dev       # Local Vite dev server
npm run build     # Self-contained offline static bundle in ./dist
npm run preview   # Preview production bundle locally
```

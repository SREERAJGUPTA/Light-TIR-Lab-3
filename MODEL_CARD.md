# MODEL CARD — 03 TIR: Total Internal Reflection Studio

**Suite:** Sakura Atelier • The Light Atelier (Grades 10–12 Ray Optics & Optical Instruments)  
**Module ID:** `03 TIR`  
**Curriculum Alignment:** CBSE Class XII (*Ray Optics and Optical Instruments* — NCERT Ch. 9) with Grade 10 Foundation (*Refraction of Light*) accessible entry path.

---

## 1. Coordinate System & Units

- **2D Scientific Bench Origin:** $(0, 0)$ lies at the **optical point of incidence** on the planar interface (Interface Goniometer), at the **centroid of the rotary goniometer table** (Right-Angle Prism Studio), and at the **centre of the fibre entrance face** (Step-Index Optical Fibre Bench).
- **Axes (Right-Handed, New Cartesian Sign Convention):**
  - $+x$: horizontal right (optical propagation direction in Fibre and Prism setups; interface boundary line in Interface Goniometer).
  - $+y$: vertical up (normal vector $\hat{N} = (0, +1)$ pointing from Medium 1 into Medium 2 in Interface Goniometer, with Medium 1 occupying $y < 0$ and Medium 2 occupying $y > 0$).
  - 3D Apparatus mapping: $(x_{2\text{D}}, y_{2\text{D}}) \mapsto (x_{3\text{D}}, z_{3\text{D}})$ on the horizontal maple optical bench, or upright optical stage elevation $(x_{3\text{D}}, y_{3\text{D}})$ preserving exact 1:1 metric proportions and angles across 2D ↔ 3D switches.
- **Units:**
  - Angles: degrees (`deg`) in UI & CSV export; radians internally in trigonometric calculations.
  - Linear distances: centimetres (`cm`) on the bench (`mm` / `μm` noted explicitly for optical fibre core diameter $d$ and length $L$ when displaying practical fibre dimensions, with geometric ray scaling explicitly normalized to the fibre core radius $a = d / 2$).
  - Refractive indices: dimensionless $n = c / v \ge 1.0$.
  - Optical intensity fractions: dimensionless reflectance $R \in [0, 1]$ and transmittance $T \in [0, 1]$ with $R + T = 1$ (lossless dielectric interfaces).

---

## 2. Sign Conventions & Angle Definitions

1. **Interface Goniometer (Semicircular Dome):**
   - Incident beam travels through **Medium 1** ($y \le 0$, semicircular block of radius $R_{\text{dome}}$) radially toward the origin $(0, 0)$, so it enters the curved cylindrical wall at normal incidence (zero pre-refraction) and strikes the flat boundary $y = 0$ at incidence angle $\theta_i \in [0^\circ, 89.5^\circ]$ measured from the inward normal $(0, -1)$.
   - Specular reflected ray lies in Medium 1 ($y \le 0$) at angle $\theta_r = \theta_i$ on the opposite side of the normal.
   - Transmitted (refracted) ray, when present, lies in Medium 2 ($y \ge 0$) at angle $\theta_t$ from the outward normal $(0, +1)$ obeying Snell's Law:
     $$n_1 \sin\theta_i = n_2 \sin\theta_t$$
   - **Critical Angle Condition:** Exists if and only if $n_1 > n_2$:
     $$\theta_c = \arcsin\!\left(\frac{n_2}{n_1}\right)$$
   - **Regimes:**
     - $\theta_i < \theta_c$ (or $n_1 \le n_2$): **Partial Reflection & Refraction** — transmitted ray propagates at $\theta_t = \arcsin((n_1 / n_2)\sin\theta_i)$; partial reflected ray carries Fresnel unpolarized reflectance $R = \frac{1}{2}(R_s + R_p)$, transmitted ray carries $T = 1 - R$.
     - $\theta_i = \theta_c$ (within numerical tolerance $|\sin\theta_t - 1| \le 10^{-7}$): **Critical / Grazing Emergence** — $\theta_t = 90^\circ$ skimming the interface, $R \to 1$, $T \to 0$.
     - $\theta_i > \theta_c$ (with $n_1 > n_2$): **Total Internal Reflection (TIR)** — no propagating transmitted ray (`transmitted = null`), $R = 1$, $T = 0$, plus optional Grade 12 **evanescent wave** penetration depth $d_p = \frac{\lambda_0}{2\pi \sqrt{n_1^2 \sin^2\theta_i - n_2^2}}$.

2. **Right-Angle Reflecting Prism ($45^\circ\text{–}90^\circ\text{–}45^\circ$):**
   - Exact 2D ray-polygon intersection against all three faces of an isosceles right-angle prism of leg length $L_{\text{leg}}$ rotated by $\phi \in [0^\circ, 360^\circ]$ about its centroid, immersed in ambient medium $n_{\text{env}}$ (default air $1.00$).
   - Presets:
     - **$90^\circ$ Beam Bender:** Light enters perpendicularly through one short leg, strikes the hypotenuse internally at $45^\circ$, undergoes TIR (requiring $n_{\text{prism}} / n_{\text{env}} > \sqrt{2} \approx 1.4142$), and exits perpendicularly through the second short leg (total deviation $90^\circ$).
     - **$180^\circ$ Retroreflector (Porro Prism):** Light enters perpendicularly through the hypotenuse, undergoes two consecutive $45^\circ$ TIR reflections off the two orthogonal legs, and exits antiparallel through the hypotenuse (total deviation $180^\circ$, inverting top/bottom rays A & B).
     - **Free Rotary Table:** Arbitrary $\phi$ sweeps across face normals, smoothly exposing internal TIR breakdown and refraction leakage when internal incidence drops below $\theta_c$ or when $n_{\text{prism}} < \sqrt{2} n_{\text{env}}$.
   - Tracks up to $N_{\max} = 16$ internal reflections with finite-aperture face bounds; rays missing the prism silhouette pass undeviated and are marked `missedPrism = true`.

3. **Step-Index Optical Fibre:**
   - Cylindrical dielectric waveguide with core refractive index $n_{\text{core}}$, cladding index $n_{\text{clad}}$, ambient launch medium $n_0$ (default air $1.00$), core diameter $d$, and length $L$.
   - **Numerical Aperture & Acceptance Cone:**
     $$NA = \begin{cases} \sqrt{n_{\text{core}}^2 - n_{\text{clad}}^2} & \text{if } n_{\text{core}} > n_{\text{clad}} \\ 0 & \text{if } n_{\text{core}} \le n_{\text{clad}} \end{cases}$$
     $$\theta_a = \arcsin\!\left(\min\!\left(1,\; \frac{NA}{n_0}\right)\right)$$
   - **Internal Propagation:** A meridional ray launched at external angle $\theta_0$ relative to the fibre axis and lateral offset $y_0$ (subject to finite entrance aperture $|y_0| \le d/2$) refracts into the core at angle $\theta_r = \arcsin((n_0 / n_{\text{core}})\sin\theta_0)$, then strikes the core-cladding boundary at $\theta_{\text{wall}} = 90^\circ - |\theta_r|$.
   - **Guided vs. Leaky Classification:**
     - Guided via TIR iff $n_{\text{core}} > n_{\text{clad}}$ and $\theta_{\text{wall}} \ge \theta_c = \arcsin(n_{\text{clad}} / n_{\text{core}})$ (equivalently $n_0 \sin|\theta_0| \le NA$).
     - Otherwise the ray refracts out into the cladding (`isGuided = false`, `status = 'cladding-leak'`) while carrying a faint Fresnel partial reflection inside the core.
   - Computes exact bounce coordinates, total bounce count, geometric optical path length $L_{\text{opt}} = n_{\text{core}} L / \cos\theta_r$, and intermodal group delay spread per unit length $\Delta t / L = \frac{n_{\text{core}}}{c}\left(\frac{n_{\text{core}}}{n_{\text{clad}}} - 1\right)$.

---

## 3. Ray Classification & Visual Grammar

- **Solid actual rays (`dashed: false`):**
  - `incident`: warm carmine-gold beam entering the interface / prism / fibre.
  - `reflected`: partial Fresnel reflection before $\theta_c$ (opacity & stroke scaled monotonically by Fresnel $R$).
  - `tir`: 100% totally internally reflected beam (crisp full intensity, champagne-gold/carmine sheen).
  - `transmitted`: refracted beam emerging into Medium 2 / air (restrained scientific teal, opacity scaled by Fresnel $T$).
  - `leaked`: unguided ray refracting out into the fibre cladding or escaping a prism face.
- **Dashed backward extensions (`dashed: true`):**
  - `virtual-extension`: backward geometric extension of the refracted or reflected ray (e.g., apparent virtual ray direction behind the flat interface or prism face), toggled cleanly for pedagogical clarity.

---

## 4. Domain Limits, Degenerate Cases & Assumptions

| Parameter | Domain | Degenerate / Boundary Behavior |
|---|---|---|
| $n_1, n_2, n_{\text{prism}}, n_{\text{core}}, n_{\text{clad}}, n_0$ | $[1.00, 2.60]$ | $n_1 = n_2 \implies \theta_t = \theta_i,\; R = 0,\; T = 1,\; \theta_c = \text{null}$ |
| Incidence angle $\theta_i$ | $[0^\circ, 89.5^\circ]$ | $\theta_i = 0^\circ$: normal incidence ($\theta_t = 0^\circ$, exact normal Fresnel $R = ((n_1 - n_2)/(n_1 + n_2))^2$); $\theta_i = \theta_c$: exact grazing emergence ($\theta_t = 90^\circ$), zero `NaN` |
| Prism rotation $\phi$ | $[0^\circ, 360^\circ]$ | Grazing face incidence and corner hits guarded by $\epsilon = 10^{-7}$ segment clamping |
| Fibre launch $\theta_0$ | $[-60^\circ, +60^\circ]$ | $NA / n_0 \ge 1$ clamped to $\theta_a = 90^\circ$; $|y_0| > d/2$ clipped at entrance aperture (`clippedAtAperture = true`) |

**Physical Assumptions:**
1. Geometric optics (ray limit $\lambda \ll$ apparatus dimensions), monochromatic reference wavelength $\lambda_0 = 589\text{ nm}$ (sodium D-line) unless noted for evanescent penetration depth.
2. Homogeneous, isotropic, non-magnetic ($\mu_r = 1$), lossless dielectrics (zero bulk absorption; pure Fresnel interface power conservation $R + T = 1$).
3. Meridional rays in the step-index optical fibre (no skew-ray helicity).
4. Unpolarized laser/collimator source for Fresnel reflectance $R = \frac{1}{2}(R_s + R_p)$ (with $R_s$ and $R_p$ also computed individually for Grade 12 / Enrichment inspection, revealing Brewster's angle $\theta_B = \arctan(n_2 / n_1) < \theta_c$).

# ChemFlow: Deterministic Protein Buffer Formulation & Analysis

[![License: MIT](https://img.shields.io/badge/License-MIT-0f766e.svg)](https://opensource.org/licenses/MIT)
[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-0f172a.svg)](https://krsdntr.github.io/chemflow/)

**ChemFlow** is an open-source, 100% client-side (serverless) web application for protein characterization, ion-exchange chromatography (IEX) strategy planning, and temperature-corrected buffer formulation.

By pairing deterministic physicochemical calculations (pI, MW, GRAVY, net-charge titration curve) with the Henderson-Hasselbalch equation and temperature-drift correction (`dpKa/dT`), ChemFlow reduces manual calculation errors and speeds up routine wet-lab preparation.

**Live Demo:** https://krsdntr.github.io/chemflow/

---

## Key Features

1. **Protein Characterization (FASTA & UniProt)**
   - Strips FASTA headers automatically and validates standard amino acids.
   - Direct UniProt REST API lookup (e.g., `P02769`, `P00698`, `P68082`) plus **1-click offline sample presets** (BSA, Lysozyme, Myoglobin).
   - Computes length, cysteine count, molecular weight (kDa), isoelectric point (pI), GRAVY hydropathy, and an interactive net-charge titration curve highlighting the precipitation-prone zone (`pI ± 0.5`).
2. **Ion-Exchange (IEX) Strategy Planner**
   - Suggests Anion Exchange (`AEX`) for acidic proteins (`pI < 6.0`), Cation Exchange (`CEX`) for basic proteins (`pI > 8.0`), and **dual toggleable AEX/CEX strategies** for neutral proteins (`6.0–8.0`).
   - Detects cysteine residues and recommends DTT reducing agent accordingly.
3. **Precision Buffer Formulator (5 Common Systems)**
   - Supports **Sodium Acetate**, **MES**, **Phosphate**, **HEPES**, and **Tris-HCl** with biochemical assay notes (e.g., Tris compatibility with Bradford vs. BCA/Lowry interference).
   - **Smart Mix (Gravimetric)** calculates exact conjugate acid + base masses; **Titration** mode provides base mass + HCl/NaOH adjustment instructions.
   - Temperature correction (`4°C`, `20°C`, `25°C`, `37°C`) showing live effective `pKa(T)` and out-of-range warnings.
   - Supports NaCl, EDTA (1 mM), and DTT (1 mM), with mobile-friendly slider + numeric inputs, **Copy Recipe**, and **Print / Export PDF** lab protocols.

---

## Scientific Methodology

- **Isoelectric Point (pI):** Bisection solver over partial charges of ionizable residues using EMBOSS/Biopython `pKa` values (*Gasteiger et al., 2005*).
- **Hydropathy (GRAVY):** Mean Kyte–Doolittle hydropathy score (*Kyte & Doolittle, 1982*).
- **Buffer Formulation:** Temperature-adjusted Henderson–Hasselbalch equation (*Beynon & Easterby, 1996*):
  `pH = pKa(T) + log10([Base] / [Acid])`, where `pKa(T) = pKa(25°C) + (dpKa/dT) × (T − 25)`.

---

## Repository Structure

- `frontend/` — Production serverless app (React 19, TypeScript, Vite, Tailwind CSS, Recharts, Vitest).
- `backend/` — Legacy Python prototype retained for historical reference (not required to run or deploy ChemFlow).

---

## Local Development, Testing & Deployment

```bash
cd frontend
npm install
npm test          # Run Vitest unit tests for pI, strategy, and Henderson-Hasselbalch math
npm run dev       # Start local dev server
npm run build     # Type-check (tsc -b) and build production bundle to dist/
npm run deploy    # Publish dist/ to GitHub Pages (gh-pages branch)
```

---

## License

MIT License — see [LICENSE](LICENSE).

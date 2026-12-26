# ChemFlow

**Deterministic Protein Characterization, Ion-Exchange Strategy & Temperature-Corrected Buffer Formulation**

[![CI](https://github.com/krsdntr/chemflow/actions/workflows/ci.yml/badge.svg)](https://github.com/krsdntr/chemflow/actions/workflows/ci.yml)
[![Live Demo](https://img.shields.io/badge/Live_Demo-GitHub_Pages-0f766e.svg)](https://krsdntr.github.io/chemflow/)
[![Stack](https://img.shields.io/badge/React_19-TypeScript_%7C_Vite-0f172a.svg)](https://vite.dev/)
[![License: MIT](https://img.shields.io/badge/License-MIT-334155.svg)](LICENSE)

> **Try it live (zero install, zero API key, mobile-ready):** https://krsdntr.github.io/chemflow/

---

## Why ChemFlow?

Routine protein purification buffer preparation is surprisingly error-prone: picking a buffer without accounting for the protein's isoelectric point (`pI`) leads to precipitation, and preparing **Tris** at 25 °C for a 4 °C chromatography run shifts the actual pH by **+0.59 units**.

**ChemFlow** turns that workflow into a **100% client-side, deterministic web app** that runs directly in the browser on both desktop and mobile phones — no backend server, no login, and no manual spreadsheet mistakes.

```mermaid
flowchart LR
    A["FASTA / UniProt ID / Offline Preset"] --> B["Protein Characterization\n(pI, MW, GRAVY, Cys, Titration Curve)"]
    B --> C["IEX Strategy Planner\n(AEX / CEX + Precipitation Zone)"]
    C --> D["Buffer Formulator\n(pKa(T) + Henderson-Hasselbalch)"]
    D --> E["Bench Recipe\n(Copy Text / A4 PDF Protocol)"]
```

---

## Key Features

- **1-Click Offline Presets & UniProt Import**
  - Instant built-in samples for **BSA (`P02769`, acidic)**, **Lysozyme (`P00698`, basic)**, and **Myoglobin (`P68082`, neutral)**.
  - Direct UniProt REST API fetch (no proxy needed) or paste any raw/FASTA sequence — headers are stripped automatically and non-standard residues are reported cleanly.
- **Physicochemical Profiling & Titration Curve**
  - Computes length, cysteine count (flagging DTT need), molecular weight (`kDa` & `Da`), `pI`, and `GRAVY` hydropathy (`Hydrophilic` / `Hydrophobic`).
  - Interactive `Recharts` net-charge titration curve highlighting the low-solubility **precipitation zone (`pI ± 0.5`)**.
- **Smart Ion-Exchange (IEX) Strategy**
  - Recommends **Anion Exchange (`AEX`)** for acidic proteins (`pI < 6.0`), **Cation Exchange (`CEX`)** for basic proteins (`pI > 8.0`), and a **dual toggleable AEX/CEX switcher** for neutral proteins (`6.0–8.0`).
  - Live warnings whenever target pH enters the `pI ± 0.5` zone or leaves a buffer's effective buffering range.
- **Mobile-First Precision Buffer Formulator**
  - **Smart Mix (Gravimetric)** calculates exact conjugate acid + base masses; **Titration** mode outputs base mass + HCl/NaOH adjustment instructions.
  - Real-time temperature correction (`4 °C`, `20 °C`, `25 °C`, `37 °C`) showing effective `pKa(T)`.
  - Optional additives: **NaCl**, **DTT (1 mM)**, and **EDTA (1 mM)**, paired with slider + direct numeric inputs, interactive bench checklist, **Copy Recipe**, and print-ready **A4 PDF protocol**.
  - Functional **Laboratory Defaults** modal (preferred temperature, mixing method, and default volume).

---

## Supported Buffer Systems

| Buffer System | `pKa` (25 °C) | Useful pH Range | `dpKa/dT` | Biochemical Notes |
|---|---:|---:|---:|---|
| **Sodium Acetate** | `4.76` | `3.6 – 5.6` | `-0.0002` | Ideal for acidic Cation Exchange (CEX). Very low temperature sensitivity. |
| **MES** | `6.10` | `5.5 – 6.7` | `-0.0110` | Zwitterionic Good's buffer; well-suited for CEX and weakly acidic systems. |
| **Phosphate** | `7.20` | `5.8 – 8.0` | `-0.0028` | Versatile physiological buffer with low drift; avoid with Ca²⁺/Mg²⁺-sensitive assays. |
| **HEPES** | `7.55` | `6.8 – 8.2` | `-0.0140` | Zwitterionic Good's buffer with minimal metal-ion binding. |
| **Tris-HCl** | `8.06` | `7.0 – 9.0` | `-0.0280` | Primary amine; **compatible with Bradford**, interferes with **BCA/Lowry**. High temperature sensitivity. |

---

## Scientific Methodology

- **Isoelectric Point (`pI`):** Bisection solver (`ΔpH < 0.0001`) over partial charges of ionizable residues (`N-term`, `C-term`, `D`, `E`, `H`, `C`, `Y`, `K`, `R`) using the EMBOSS/Biopython `pKa` dataset (*Gasteiger et al., 2005*).
- **Hydropathy (`GRAVY`):** Mean Kyte–Doolittle hydropathy score (*Kyte & Doolittle, 1982*).
- **Buffer Formulation:** Temperature-adjusted Henderson–Hasselbalch equation (*Beynon & Easterby, 1996*):
  - `pKa(T) = pKa(25 °C) + (dpKa/dT) × (T − 25)`
  - `pH = pKa(T) + log₁₀([Base] / [Acid])`

> *Note:* Calculated masses assume ideal dilute behavior. Always verify final pH with a calibrated meter at the intended operating temperature before chromatography.

---

## Local Development, Testing & Deployment

```bash
git clone https://github.com/krsdntr/chemflow.git
cd chemflow/frontend
npm install
npm test          # Runs 11 Vitest unit tests (FASTA, pI, IEX strategy, HH conservation, Tris 4°C drift)
npm run dev       # Start local Vite dev server
npm run build     # Type-check (tsc -b) and build production bundle to dist/
npm run deploy    # Publish dist/ to GitHub Pages (gh-pages branch)
```

### Repository Structure

```text
chemflow/
├── .github/workflows/ci.yml    # Automated CI (npm ci, Vitest, build)
├── frontend/                   # Production serverless web app (React 19 + TS + Vite)
│   ├── public/favicon.svg
│   └── src/
│       ├── components/         # Analyzer, Purifier, DocumentationModal, SettingsModal
│       ├── data/               # buffers.json (5 systems), presets.ts (BSA, Lysozyme, Myoglobin)
│       └── lib/chem-logic/     # Pure deterministic engines + Vitest suite
├── backend/                    # Legacy Python prototype (historical reference only)
├── CITATION.cff
└── LICENSE                     # MIT
```

---

## Companion Dry-Lab Tool

Looking for multi-source literature search, SHA-256 reproducibility audits, bibliometric reports, and AlphaFold/PDB docking prep? Check out **[Biopygeon v2.0](https://github.com/krsdntr/biopygeon)** — its Protein Target tab links directly into **ChemFlow** for downstream buffer formulation.

---

## Citation & License

Metadata is provided in [`CITATION.cff`](CITATION.cff) (v1.1.0). Released under the [MIT License](LICENSE).

Built by **Krisdiantoro** — M.Sc. Candidate in Biochemistry (IPB University) & Research Assistant (BRIN).

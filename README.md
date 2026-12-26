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
- **Smart Ion-Exchange (IEX) Strategy (Counter-Ion Safe)**
  - Follows Cytiva / ÄKTA counter-ion rules: recommends cationic/zwitterionic buffers (**Bis-Tris**, **HEPES**, **Tris-HCl**) for **AEX** and anionic/zwitterionic buffers (**Citrate**, **Acetate**, **MES**, **Phosphate**) for **CEX**.
  - Provides a **dual toggleable AEX/CEX switcher** for neutral proteins (`6.0–8.0`) and warns whenever an incompatible buffer or `pI ± 0.5` pH is selected.
- **Mobile-First Precision Buffer Formulator (Real Wet-Lab Ready)**
  - **Hydrate Salts & Liquid Reagents:** Choose anhydrous vs. hydrate salts (e.g., `Na₂HPO₄·2H₂O / ·7H₂O / ·12H₂O`, `NaH₂PO₄·H₂O`, `NaOAc·3H₂O`) and computes **Glacial Acetic Acid (17.4 M)** in liquid `mL`/`µL`.
  - **Stock-Solution Pipetting:** Toggle `Pipette Stock` (`1 M DTT`, `0.5 M EDTA` in `µL`/`mL`) vs. `Weigh Solid`.
  - **FPLC Buffer A + B Pair Mode:** Generates paired Equilibration Buffer A (`0 mM NaCl`) and Elution Buffer B (`1 M NaCl` default) together in one bench checklist and A4 PDF protocol.
  - **Shareable Recipe Links:** Copy URL query links (`?preset=...&buf=...&ph=...&fplc=1`) to reopen the exact recipe on any phone or desktop.
  - **Smart Mix (Gravimetric)** + **Titration** modes (auto-enforced for single-base Bis-Tris) with real-time temperature correction (`4 °C`, `20 °C`, `25 °C`, `37 °C`).

---

## Supported Buffer Systems

| Buffer System | Charge Type | `pKa` (25 °C) | Useful pH Range | `dpKa/dT` | Real-Lab Notes |
|---|---|---:|---:|---:|---|
| **Sodium Citrate** | Anionic | `4.76` | `3.0 – 6.2` | `-0.0024` | Low-pH CEX; dihydrate/anhydrous forms; divalent chelator. |
| **Sodium Acetate** | Anionic | `4.76` | `3.6 – 5.6` | `-0.0002` | Acidic CEX; anhydrous/`·3H₂O` + **17.4 M glacial acetic acid (`mL`)**. |
| **MES** | Zwitterionic | `6.10` | `5.5 – 6.7` | `-0.0110` | Good's buffer; CEX and weakly acidic systems; free acid/`·H₂O`. |
| **Bis-Tris** | Cationic | `6.46` | `5.8 – 7.2` | `-0.0170` | Gold standard for AEX at pH 5.8–7.2; HCl titration. |
| **Phosphate** | Anionic | `7.20` | `5.8 – 8.0` | `-0.0028` | Physiological / CEX; `·2H₂O / ·7H₂O / ·12H₂O` salts; avoid on AEX. |
| **HEPES** | Zwitterionic | `7.55` | `6.8 – 8.2` | `-0.0140` | Minimal metal binding; widely compatible with AEX. |
| **Tris-HCl** | Cationic | `8.06` | `7.0 – 9.0` | `-0.0280` | AEX (`Q/DEAE`); **compatible with Bradford**, interferes with **BCA/Lowry**. High drift. |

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
npm test          # Runs 12 Vitest unit tests (FASTA, counter-ion IEX, hydrates, liquid acid, stocks, FPLC pair)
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

Metadata is provided in [`CITATION.cff`](CITATION.cff) (v1.2.0). Released under the [MIT License](LICENSE).

Built by **Krisdiantoro** — M.Sc. Candidate in Biochemistry (IPB University) & Research Assistant (BRIN).

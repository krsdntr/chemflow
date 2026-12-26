// Standard pKa values from EMBOSS/Biopython
// https://github.com/biopython/biopython/blob/master/Bio/SeqUtils/ProtParamData.py

const STANDARD_AA = new Set([
    'A', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'K', 'L',
    'M', 'N', 'P', 'Q', 'R', 'S', 'T', 'V', 'W', 'Y',
]);

const pKaValues: { [key: string]: number } = {
    D: 3.9,
    E: 4.07,
    H: 6.04,
    C: 8.18,
    Y: 10.46,
    K: 10.54,
    R: 12.48,
    N_TERM: 8.2, // Default N-terminus
    C_TERM: 3.65, // Default C-terminus
};

const hydropathyScale: { [key: string]: number } = {
    A: 1.8, R: -4.5, N: -3.5, D: -3.5, C: 2.5,
    Q: -3.5, E: -3.5, G: -0.4, H: -3.2, I: 4.5,
    L: 3.8, K: -3.9, M: 1.9, F: 2.8, P: -1.6,
    S: -0.8, T: -0.7, W: -0.9, Y: -1.3, V: 4.2,
};

const molecularWeights: { [key: string]: number } = {
    A: 89.09, R: 174.20, N: 132.12, D: 133.10, C: 121.16,
    Q: 146.15, E: 147.13, G: 75.07, H: 155.16, I: 131.18,
    L: 131.18, K: 146.19, M: 149.21, F: 165.19, P: 115.13,
    S: 105.09, T: 119.12, W: 204.23, Y: 181.19, V: 117.15,
};

export interface ProteinProperties {
    pI: number;
    molecular_weight: number;
    gravy: number;
    solubility_label: 'Hydrophilic' | 'Hydrophobic';
    cysteine_count: number;
    amino_acid_count: { [key: string]: number };
    length: number;
    ignored_count: number;
    header: string | null;
}

export interface ParsedFasta {
    header: string | null;
    sequence: string;
    ignoredCount: number;
}

export function parseFastaSequence(rawInput: string): ParsedFasta {
    const lines = rawInput.split(/\r?\n/);
    let header: string | null = null;
    const seqParts: string[] = [];

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        if (trimmed.startsWith('>')) {
            if (!header) {
                header = trimmed.slice(1).trim() || null;
            }
            continue;
        }
        seqParts.push(trimmed);
    }

    const lettersOnly = seqParts.join('').toUpperCase().replace(/[^A-Z]/g, '');
    let validSeq = '';
    let ignoredCount = 0;

    for (const ch of lettersOnly) {
        if (STANDARD_AA.has(ch)) {
            validSeq += ch;
        } else {
            ignoredCount += 1;
        }
    }

    return { header, sequence: validSeq, ignoredCount };
}

export class ProteinAnalyzer {
    sequence: string;
    header: string | null;
    ignoredCount: number;
    aminoAcidCounts: { [key: string]: number };

    constructor(rawSequence: string) {
        const parsed = parseFastaSequence(rawSequence);
        this.sequence = parsed.sequence;
        this.header = parsed.header;
        this.ignoredCount = parsed.ignoredCount;
        this.aminoAcidCounts = this.countAminoAcids();
    }

    private countAminoAcids(): { [key: string]: number } {
        const counts: { [key: string]: number } = {};
        for (const char of this.sequence) {
            counts[char] = (counts[char] || 0) + 1;
        }
        return counts;
    }

    getCysteineCount(): number {
        return this.aminoAcidCounts['C'] || 0;
    }

    calculateMolecularWeight(): number {
        if (this.sequence.length === 0) return 0;
        let mw = 0;
        for (const [aa, count] of Object.entries(this.aminoAcidCounts)) {
            if (molecularWeights[aa]) {
                mw += (molecularWeights[aa] - 18.01528) * count;
            }
        }
        mw += 18.01528;
        return parseFloat(mw.toFixed(2));
    }

    calculateGRAVY(): number {
        if (this.sequence.length === 0) return 0;
        let totalHydropathy = 0;
        for (const char of this.sequence) {
            if (hydropathyScale[char] !== undefined) {
                totalHydropathy += hydropathyScale[char];
            }
        }
        return parseFloat((totalHydropathy / this.sequence.length).toFixed(3));
    }

    calculateChargeAtPH(pH: number): number {
        if (this.sequence.length === 0) return 0;
        let charge = 0.0;

        // Positive charges (Basic AA + N-term)
        charge += 1 / (1 + Math.pow(10, pH - pKaValues['N_TERM']));
        charge += (this.aminoAcidCounts['K'] || 0) / (1 + Math.pow(10, pH - pKaValues['K']));
        charge += (this.aminoAcidCounts['R'] || 0) / (1 + Math.pow(10, pH - pKaValues['R']));
        charge += (this.aminoAcidCounts['H'] || 0) / (1 + Math.pow(10, pH - pKaValues['H']));

        // Negative charges (Acidic AA + C-term)
        charge -= 1 / (1 + Math.pow(10, pKaValues['C_TERM'] - pH));
        charge -= (this.aminoAcidCounts['D'] || 0) / (1 + Math.pow(10, pKaValues['D'] - pH));
        charge -= (this.aminoAcidCounts['E'] || 0) / (1 + Math.pow(10, pKaValues['E'] - pH));
        charge -= (this.aminoAcidCounts['C'] || 0) / (1 + Math.pow(10, pKaValues['C'] - pH));
        charge -= (this.aminoAcidCounts['Y'] || 0) / (1 + Math.pow(10, pKaValues['Y'] - pH));

        return charge;
    }

    calculateNetChargeAtPH(pH: number): number {
        return this.calculateChargeAtPH(pH);
    }

    calculateIsoelectricPoint(): number {
        if (this.sequence.length === 0) return 7;
        let minPH = 0;
        let maxPH = 14;
        let pI = 7;

        while (maxPH - minPH > 0.0001) {
            pI = (minPH + maxPH) / 2;
            const charge = this.calculateChargeAtPH(pI);
            if (charge > 0) {
                minPH = pI;
            } else {
                maxPH = pI;
            }
        }
        return parseFloat(pI.toFixed(2));
    }

    generateTitrationCurve(step: number = 0.2): { ph: number; charge: number }[] {
        const curveData: { ph: number; charge: number }[] = [];
        for (let ph = 0; ph <= 14.0001; ph += step) {
            curveData.push({
                ph: parseFloat(Math.min(14, ph).toFixed(2)),
                charge: parseFloat(this.calculateChargeAtPH(Math.min(14, ph)).toFixed(4)),
            });
        }
        return curveData;
    }

    getProperties(): ProteinProperties {
        const gravy = this.calculateGRAVY();
        return {
            pI: this.calculateIsoelectricPoint(),
            molecular_weight: this.calculateMolecularWeight(),
            gravy,
            solubility_label: gravy < 0 ? 'Hydrophilic' : 'Hydrophobic',
            cysteine_count: this.getCysteineCount(),
            amino_acid_count: this.aminoAcidCounts,
            length: this.sequence.length,
            ignored_count: this.ignoredCount,
            header: this.header,
        };
    }
}

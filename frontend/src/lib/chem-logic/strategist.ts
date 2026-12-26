import { parseFastaSequence } from './protein-analyzer';

export type BufferChargeType = 'cationic' | 'anionic' | 'zwitterionic';
export type BufferId = 'citrate' | 'acetate' | 'mes' | 'bis-tris' | 'phosphate' | 'hepes' | 'tris';

export interface StrategyRecommendation {
    type: 'Anion Exchange' | 'Cation Exchange';
    short_label: 'AEX' | 'CEX';
    recommended_ph: number;
    recommended_buffer_id: BufferId;
    recommended_concentration: number;
    recommended_salt: number;
    salt_reason: string;
    recommended_additives: string[];
    additives_reason: string;
    reason: string;
    buffer_reason: string;
    concentration_reason: string;
    resin_type: string;
}

export interface PurificationStrategy {
    pI: number;
    unstable_zone: [number, number];
    strategies: StrategyRecommendation[];
}

const BUFFER_RANGES: Record<BufferId, [number, number]> = {
    citrate: [3.0, 6.2],
    acetate: [3.6, 5.6],
    mes: [5.5, 6.7],
    'bis-tris': [5.8, 7.2],
    phosphate: [5.8, 8.0],
    hepes: [6.8, 8.2],
    tris: [7.0, 9.0],
};

function clampPH(ph: number, min: number = 3.8, max: number = 9.0): number {
    return parseFloat(Math.max(min, Math.min(max, ph)).toFixed(2));
}

function clampToBuffer(ph: number, bufferId: BufferId): number {
    const [bMin, bMax] = BUFFER_RANGES[bufferId];
    return parseFloat(Math.max(bMin, Math.min(bMax, ph)).toFixed(2));
}

/**
 * Cytiva / ÄKTA IEX counter-ion compatibility rule:
 * - AEX (positive resin): prefer cationic or zwitterionic buffers (Bis-Tris, HEPES, Tris)
 * - CEX (negative resin): prefer anionic or zwitterionic buffers (Citrate, Acetate, MES, Phosphate)
 */
function pickCounterIonSafeBuffer(strategy: 'AEX' | 'CEX', targetPH: number): BufferId {
    if (strategy === 'AEX') {
        if (targetPH <= 7.1) return 'bis-tris';
        if (targetPH <= 7.6) return 'hepes';
        return 'tris';
    }
    // CEX
    if (targetPH < 4.2) return 'citrate';
    if (targetPH <= 5.5) return 'acetate';
    if (targetPH <= 6.6) return 'mes';
    return 'phosphate';
}

export function checkCounterIonCompatibility(
    strategyShortLabel: 'AEX' | 'CEX',
    chargeType: BufferChargeType
): { compatible: boolean; warning: string | null } {
    if (strategyShortLabel === 'AEX' && chargeType === 'anionic') {
        return {
            compatible: false,
            warning:
                'Counter-ion warning: anionic buffers (e.g., Phosphate, Acetate, Citrate) bind positively charged AEX resin and can cause pH drift. Prefer Bis-Tris, HEPES, or Tris-HCl.',
        };
    }
    if (strategyShortLabel === 'CEX' && chargeType === 'cationic') {
        return {
            compatible: false,
            warning:
                'Counter-ion warning: cationic buffers (e.g., Tris-HCl, Bis-Tris) bind negatively charged CEX resin and can cause pH drift. Prefer Acetate, Citrate, MES, or Phosphate.',
        };
    }
    return { compatible: true, warning: null };
}

export class PurificationStrategist {
    pi: number;
    sequence: string;

    constructor(pi: number, rawSequence: string = '') {
        this.pi = pi;
        this.sequence = parseFastaSequence(rawSequence).sequence;
    }

    suggestStrategy(): PurificationStrategy {
        const unstable_zone: [number, number] = [
            parseFloat(Math.max(0, this.pi - 0.5).toFixed(2)),
            parseFloat(Math.min(14, this.pi + 0.5).toFixed(2)),
        ];

        const strategy: PurificationStrategy = {
            pI: parseFloat(this.pi.toFixed(2)),
            unstable_zone,
            strategies: [],
        };

        const cysCount = (this.sequence.match(/C/g) || []).length;
        const additives: string[] = [];
        let additives_reason = '';
        if (cysCount > 0) {
            additives.push('DTT');
            additives_reason = `${cysCount} cysteine residue${cysCount > 1 ? 's' : ''} detected. Reducing agent (1 mM DTT) recommended to prevent disulfide-linked aggregation.`;
        }

        const buildAEX = (reason: string): StrategyRecommendation => {
            const rawTarget = clampPH(this.pi + 1.0, 5.8, 9.0);
            const recBuffer = pickCounterIonSafeBuffer('AEX', rawTarget);
            const targetPH = clampToBuffer(rawTarget, recBuffer);
            return {
                type: 'Anion Exchange',
                short_label: 'AEX',
                recommended_ph: targetPH,
                recommended_buffer_id: recBuffer,
                recommended_concentration: 20,
                recommended_salt: 0,
                salt_reason: 'Buffer A starts at 0 mM NaCl (low ionic strength) for binding to AEX resin.',
                recommended_additives: additives,
                additives_reason,
                reason,
                buffer_reason: `Counter-ion compatible buffer selected for AEX near pH ${targetPH.toFixed(2)}.`,
                concentration_reason: 'Standard starting molarity for IEX equilibration and binding.',
                resin_type: 'Positive Ligand (e.g., HiTrap Q HP / Q-Sepharose)',
            };
        };

        const buildCEX = (reason: string): StrategyRecommendation => {
            const rawTarget = clampPH(this.pi - 1.0, 3.8, 8.0);
            const recBuffer = pickCounterIonSafeBuffer('CEX', rawTarget);
            const targetPH = clampToBuffer(rawTarget, recBuffer);
            return {
                type: 'Cation Exchange',
                short_label: 'CEX',
                recommended_ph: targetPH,
                recommended_buffer_id: recBuffer,
                recommended_concentration: 20,
                recommended_salt: 0,
                salt_reason: 'Buffer A starts at 0 mM NaCl (low ionic strength) for binding to CEX resin.',
                recommended_additives: additives,
                additives_reason,
                reason,
                buffer_reason: `Counter-ion compatible buffer selected for CEX near pH ${targetPH.toFixed(2)}.`,
                concentration_reason: 'Standard starting molarity for IEX equilibration and binding.',
                resin_type: 'Negative Ligand (e.g., HiTrap SP HP / SP-Sepharose)',
            };
        };

        if (this.pi < 6.0) {
            strategy.strategies.push(
                buildAEX('Protein is acidic (pI < 6.0). Operating at pH > pI imparts a net negative charge for binding to Anion Exchange (AEX) resin.')
            );
        } else if (this.pi > 8.0) {
            strategy.strategies.push(
                buildCEX('Protein is basic (pI > 8.0). Operating at pH < pI imparts a net positive charge for binding to Cation Exchange (CEX) resin.')
            );
        } else {
            strategy.strategies.push(
                buildAEX('Neutral pI (6.0–8.0). AEX option operates ~1.0 pH unit above pI for net negative charge.')
            );
            strategy.strategies.push(
                buildCEX('Neutral pI (6.0–8.0). CEX option operates ~1.0 pH unit below pI for net positive charge.')
            );
        }

        return strategy;
    }
}

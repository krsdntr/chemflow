import buffersData from '../../data/buffers.json';

export interface BufferDefinition {
    id: string;
    name: string;
    pka_25c: number;
    useful_range: [number, number];
    molecular_weight_base: number;
    name_base: string;
    molecular_weight_acid: number;
    name_acid: string;
    temperature_coeff: number;
    notes: string;
}

export interface Component {
    name: string;
    mass: number;
    role?: 'buffer' | 'additive';
}

export interface RecipeResult {
    buffer_name: string;
    mass_to_weigh_g: number;
    instructions: string;
    instruction_steps: string[];
    components: Component[];
    effective_pka: number;
    in_useful_range: boolean;
    acid_molarity_mm: number;
    base_molarity_mm: number;
}

export class BufferFormulator {
    buffers: BufferDefinition[];

    constructor() {
        this.buffers = buffersData as BufferDefinition[];
    }

    findBestBuffer(targetPH: number): BufferDefinition | null {
        const candidates = [];
        for (const buf of this.buffers) {
            const [minPH, maxPH] = buf.useful_range;
            if (targetPH >= minPH && targetPH <= maxPH) {
                const delta = Math.abs(buf.pka_25c - targetPH);
                candidates.push({ delta, buf });
            }
        }
        candidates.sort((a, b) => a.delta - b.delta);
        if (candidates.length === 0) return null;
        return candidates[0].buf;
    }

    calculateRecipe(
        bufferData: BufferDefinition,
        volumeL: number,
        concentrationM: number,
        targetPH: number | null = null,
        saltMM: number = 0,
        additives: string[] = [],
        temperatureC: number = 25,
        mixingMethod: 'smart' | 'titration' = 'smart'
    ): RecipeResult {
        if (!Number.isFinite(volumeL) || volumeL <= 0) {
            throw new Error('Volume must be greater than 0.');
        }
        if (!Number.isFinite(concentrationM) || concentrationM <= 0) {
            throw new Error('Concentration must be greater than 0.');
        }

        const resolvedPH = targetPH === null ? bufferData.pka_25c : targetPH;
        const safeSaltMM = Math.max(0, Number.isFinite(saltMM) ? saltMM : 0);

        // Temperature-corrected pKa
        const effectivePKa = bufferData.pka_25c + (bufferData.temperature_coeff || 0) * (temperatureC - 25.0);
        const [minPH, maxPH] = bufferData.useful_range;
        const inUsefulRange = resolvedPH >= minPH && resolvedPH <= maxPH;

        // Henderson-Hasselbalch: ratio = [Base] / [Acid] = 10^(pH - pKa(T))
        const ratio = Math.pow(10, resolvedPH - effectivePKa);
        const fracBase = ratio / (1 + ratio);
        const fracAcid = 1 - fracBase;

        const concAcidM = concentrationM * fracAcid;
        const concBaseM = concentrationM * fracBase;

        const components: Component[] = [];
        let massTotal = 0;

        // 1. Salt and Additives
        const MW_NACL = 58.44;
        const MW_EDTA = 372.24; // Disodium dihydrate
        const MW_DTT = 154.25;

        const saltAdditiveInstructions: string[] = [];

        if (safeSaltMM > 0) {
            const saltMass = (safeSaltMM / 1000.0) * volumeL * MW_NACL;
            const saltMassRounded = parseFloat(saltMass.toFixed(4));
            saltAdditiveInstructions.push(`Add ${saltMassRounded} g of NaCl (${safeSaltMM} mM).`);
            components.push({ name: 'NaCl', mass: saltMassRounded, role: 'additive' });
            massTotal += saltMass;
        }

        if (additives) {
            for (const additive of additives) {
                if (additive === 'EDTA') {
                    const edtaMass = (1.0 / 1000.0) * volumeL * MW_EDTA;
                    const edtaMassRounded = parseFloat(edtaMass.toFixed(4));
                    saltAdditiveInstructions.push(`Add ${edtaMassRounded} g of EDTA (1 mM, disodium dihydrate).`);
                    components.push({ name: 'EDTA (1 mM)', mass: edtaMassRounded, role: 'additive' });
                    massTotal += edtaMass;
                } else if (additive === 'DTT') {
                    const dttMass = (1.0 / 1000.0) * volumeL * MW_DTT;
                    const dttMassRounded = parseFloat(dttMass.toFixed(4));
                    saltAdditiveInstructions.push(`Add ${dttMassRounded} g of DTT (1 mM) freshly before use.`);
                    components.push({ name: 'DTT (1 mM)', mass: dttMassRounded, role: 'additive' });
                    massTotal += dttMass;
                }
            }
        }

        // 2. Buffer Calculation
        const approxWaterMl = Math.round(volumeL * 0.8 * 1000);
        const totalVolMl = Math.round(volumeL * 1000);
        let bufferIntro = '';
        let phInstruction = '';

        if (mixingMethod === 'smart' && bufferData.molecular_weight_acid && bufferData.molecular_weight_base) {
            const massAcid = concAcidM * volumeL * bufferData.molecular_weight_acid;
            const massBase = concBaseM * volumeL * bufferData.molecular_weight_base;
            massTotal += massAcid + massBase;

            bufferIntro = `Dissolve ${massAcid.toFixed(3)} g of ${bufferData.name_acid} and ${massBase.toFixed(3)} g of ${bufferData.name_base} in approx. ${approxWaterMl} mL ultrapure water.`;

            components.unshift({ name: bufferData.name_base, mass: parseFloat(massBase.toFixed(3)), role: 'buffer' });
            components.unshift({ name: bufferData.name_acid, mass: parseFloat(massAcid.toFixed(3)), role: 'buffer' });

            phInstruction = `Verify pH (theoretical: ${resolvedPH.toFixed(2)} at ${temperatureC}°C).`;
        } else {
            const bufferMass = concentrationM * volumeL * bufferData.molecular_weight_base;
            massTotal += bufferMass;

            bufferIntro = `Dissolve ${bufferMass.toFixed(3)} g of ${bufferData.name_base || bufferData.name} in approx. ${approxWaterMl} mL ultrapure water.`;
            components.unshift({ name: bufferData.name_base || bufferData.name, mass: parseFloat(bufferMass.toFixed(3)), role: 'buffer' });

            phInstruction = `Adjust pH to ${resolvedPH.toFixed(2)} at ${temperatureC}°C using HCl or NaOH.`;
        }

        const finalSteps = [
            bufferIntro,
            ...saltAdditiveInstructions,
            phInstruction,
            `Bring final volume to ${totalVolMl} mL with ultrapure water and filter (0.22 µm) if running FPLC.`,
        ];

        return {
            buffer_name: bufferData.name,
            mass_to_weigh_g: parseFloat(massTotal.toFixed(3)),
            instructions: finalSteps.join(' '),
            instruction_steps: finalSteps,
            components,
            effective_pka: parseFloat(effectivePKa.toFixed(3)),
            in_useful_range: inUsefulRange,
            acid_molarity_mm: parseFloat((concAcidM * 1000).toFixed(2)),
            base_molarity_mm: parseFloat((concBaseM * 1000).toFixed(2)),
        };
    }
}

import buffersData from '../../data/buffers.json';
import type { BufferChargeType } from './strategist';

export interface ReagentForm {
    id: string;
    label: string;
    mw: number;
    is_liquid?: boolean;
    stock_molarity?: number;
}

export interface BufferDefinition {
    id: string;
    name: string;
    charge_type: BufferChargeType;
    pka_25c: number;
    useful_range: [number, number];
    molecular_weight_base: number;
    name_base: string;
    molecular_weight_acid: number;
    name_acid: string;
    base_forms: ReagentForm[];
    acid_forms: ReagentForm[];
    temperature_coeff: number;
    notes: string;
}

export interface Component {
    name: string;
    amount: number;
    unit: 'g' | 'mL' | 'µL';
    /** Backward-compatible numeric mass in grams for solid components. */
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
    method_used: 'smart' | 'titration';
    titration_forced: boolean;
    salt_mm: number;
}

export interface RecipeOptions {
    baseFormId?: string;
    acidFormId?: string;
    additiveDelivery?: 'stock' | 'solid';
}

function formatLiquidVolume(volumeMl: number): { amount: number; unit: 'mL' | 'µL' } {
    if (volumeMl < 1.0) {
        return { amount: parseFloat((volumeMl * 1000).toFixed(0)), unit: 'µL' };
    }
    return { amount: parseFloat(volumeMl.toFixed(2)), unit: 'mL' };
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
        mixingMethod: 'smart' | 'titration' = 'smart',
        options: RecipeOptions = {}
    ): RecipeResult {
        if (!Number.isFinite(volumeL) || volumeL <= 0) {
            throw new Error('Volume must be greater than 0.');
        }
        if (!Number.isFinite(concentrationM) || concentrationM <= 0) {
            throw new Error('Concentration must be greater than 0.');
        }

        const resolvedPH = targetPH === null ? bufferData.pka_25c : targetPH;
        const safeSaltMM = Math.max(0, Number.isFinite(saltMM) ? saltMM : 0);
        const additiveDelivery = options.additiveDelivery ?? 'stock';

        const baseForm: ReagentForm =
            bufferData.base_forms?.find((f) => f.id === options.baseFormId) ||
            bufferData.base_forms?.[0] || {
                id: 'default_base',
                label: bufferData.name_base || bufferData.name,
                mw: bufferData.molecular_weight_base,
            };

        const hasConjugateAcid = (bufferData.acid_forms?.length || 0) > 0;
        const acidForm: ReagentForm | null = hasConjugateAcid
            ? bufferData.acid_forms.find((f) => f.id === options.acidFormId) || bufferData.acid_forms[0]
            : null;

        const titrationForced = mixingMethod === 'smart' && !acidForm;
        const methodUsed: 'smart' | 'titration' = titrationForced ? 'titration' : mixingMethod;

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
        let solidMassTotalG = 0;

        // 1. Salt and Additives
        const MW_NACL = 58.44;
        const MW_EDTA = 372.24; // Disodium dihydrate
        const MW_DTT = 154.25;
        const STOCK_DTT_M = 1.0;
        const STOCK_EDTA_M = 0.5;

        const saltAdditiveInstructions: string[] = [];

        if (safeSaltMM > 0) {
            const saltMass = (safeSaltMM / 1000.0) * volumeL * MW_NACL;
            const saltMassRounded = parseFloat(saltMass.toFixed(3));
            saltAdditiveInstructions.push(`Add ${saltMassRounded} g of NaCl (${safeSaltMM} mM).`);
            components.push({
                name: 'NaCl',
                amount: saltMassRounded,
                unit: 'g',
                mass: saltMassRounded,
                role: 'additive',
            });
            solidMassTotalG += saltMass;
        }

        if (additives) {
            for (const additive of additives) {
                if (additive === 'EDTA') {
                    if (additiveDelivery === 'stock') {
                        const edtaVolMl = ((0.001 * volumeL) / STOCK_EDTA_M) * 1000;
                        const fmt = formatLiquidVolume(edtaVolMl);
                        saltAdditiveInstructions.push(
                            `Pipette ${fmt.amount} ${fmt.unit} of 0.5 M EDTA stock (final 1 mM).`
                        );
                        components.push({
                            name: 'EDTA (0.5 M stock → 1 mM)',
                            amount: fmt.amount,
                            unit: fmt.unit,
                            mass: 0,
                            role: 'additive',
                        });
                    } else {
                        const edtaMass = 0.001 * volumeL * MW_EDTA;
                        const edtaMassRounded = parseFloat(edtaMass.toFixed(4));
                        saltAdditiveInstructions.push(
                            `Add ${edtaMassRounded} g of EDTA (1 mM, disodium dihydrate).`
                        );
                        components.push({
                            name: 'EDTA (1 mM)',
                            amount: edtaMassRounded,
                            unit: 'g',
                            mass: edtaMassRounded,
                            role: 'additive',
                        });
                        solidMassTotalG += edtaMass;
                    }
                } else if (additive === 'DTT') {
                    if (additiveDelivery === 'stock') {
                        const dttVolMl = ((0.001 * volumeL) / STOCK_DTT_M) * 1000;
                        const fmt = formatLiquidVolume(dttVolMl);
                        saltAdditiveInstructions.push(
                            `Pipette ${fmt.amount} ${fmt.unit} of 1 M DTT stock freshly before use (final 1 mM).`
                        );
                        components.push({
                            name: 'DTT (1 M stock → 1 mM)',
                            amount: fmt.amount,
                            unit: fmt.unit,
                            mass: 0,
                            role: 'additive',
                        });
                    } else {
                        const dttMass = 0.001 * volumeL * MW_DTT;
                        const dttMassRounded = parseFloat(dttMass.toFixed(4));
                        saltAdditiveInstructions.push(
                            `Add ${dttMassRounded} g of DTT (1 mM) freshly before use.`
                        );
                        components.push({
                            name: 'DTT (1 mM)',
                            amount: dttMassRounded,
                            unit: 'g',
                            mass: dttMassRounded,
                            role: 'additive',
                        });
                        solidMassTotalG += dttMass;
                    }
                }
            }
        }

        // 2. Buffer Calculation
        const approxWaterMl = Math.round(volumeL * 0.8 * 1000);
        const totalVolMl = Math.round(volumeL * 1000);
        let bufferIntro = '';
        let phInstruction = '';

        if (methodUsed === 'smart' && acidForm) {
            const massBase = concBaseM * volumeL * baseForm.mw;
            const massBaseRounded = parseFloat(massBase.toFixed(3));
            solidMassTotalG += massBase;

            let acidPhrase = '';
            if (acidForm.is_liquid && acidForm.stock_molarity) {
                const volAcidMl = ((concAcidM * volumeL) / acidForm.stock_molarity) * 1000;
                const fmt = formatLiquidVolume(volAcidMl);
                acidPhrase = `${fmt.amount} ${fmt.unit} of ${acidForm.label}`;
                components.unshift({
                    name: acidForm.label,
                    amount: fmt.amount,
                    unit: fmt.unit,
                    mass: 0,
                    role: 'buffer',
                });
            } else {
                const massAcid = concAcidM * volumeL * acidForm.mw;
                const massAcidRounded = parseFloat(massAcid.toFixed(3));
                solidMassTotalG += massAcid;
                acidPhrase = `${massAcidRounded.toFixed(3)} g of ${acidForm.label}`;
                components.unshift({
                    name: acidForm.label,
                    amount: massAcidRounded,
                    unit: 'g',
                    mass: massAcidRounded,
                    role: 'buffer',
                });
            }

            // Place base right after acid
            components.splice(1, 0, {
                name: baseForm.label,
                amount: massBaseRounded,
                unit: 'g',
                mass: massBaseRounded,
                role: 'buffer',
            });

            bufferIntro = `Combine ${acidPhrase} and ${massBaseRounded.toFixed(3)} g of ${baseForm.label} in approx. ${approxWaterMl} mL ultrapure water.`;
            phInstruction = `Verify pH (theoretical: ${resolvedPH.toFixed(2)} at ${temperatureC}°C).`;
        } else {
            const bufferMass = concentrationM * volumeL * baseForm.mw;
            const bufferMassRounded = parseFloat(bufferMass.toFixed(3));
            solidMassTotalG += bufferMass;

            bufferIntro = `Dissolve ${bufferMassRounded.toFixed(3)} g of ${baseForm.label} in approx. ${approxWaterMl} mL ultrapure water.`;
            components.unshift({
                name: baseForm.label,
                amount: bufferMassRounded,
                unit: 'g',
                mass: bufferMassRounded,
                role: 'buffer',
            });

            phInstruction = titrationForced
                ? `Adjust pH to ${resolvedPH.toFixed(2)} at ${temperatureC}°C using HCl (titration required for ${bufferData.name}).`
                : `Adjust pH to ${resolvedPH.toFixed(2)} at ${temperatureC}°C using HCl or NaOH.`;
        }

        const finalSteps = [
            bufferIntro,
            ...saltAdditiveInstructions,
            phInstruction,
            `Bring final volume to ${totalVolMl} mL with ultrapure water, filter (0.22 µm), and degas for FPLC.`,
        ];

        return {
            buffer_name: bufferData.name,
            mass_to_weigh_g: parseFloat(solidMassTotalG.toFixed(3)),
            instructions: finalSteps.join(' '),
            instruction_steps: finalSteps,
            components,
            effective_pka: parseFloat(effectivePKa.toFixed(3)),
            in_useful_range: inUsefulRange,
            acid_molarity_mm: parseFloat((concAcidM * 1000).toFixed(2)),
            base_molarity_mm: parseFloat((concBaseM * 1000).toFixed(2)),
            method_used: methodUsed,
            titration_forced: titrationForced,
            salt_mm: safeSaltMM,
        };
    }

    calculateFplcPair(
        bufferData: BufferDefinition,
        volumeL: number,
        concentrationM: number,
        targetPH: number,
        saltAMM: number = 0,
        saltBMM: number = 1000,
        additives: string[] = [],
        temperatureC: number = 25,
        mixingMethod: 'smart' | 'titration' = 'smart',
        options: RecipeOptions = {}
    ): { bufferA: RecipeResult; bufferB: RecipeResult } {
        return {
            bufferA: this.calculateRecipe(
                bufferData, volumeL, concentrationM, targetPH, saltAMM, additives, temperatureC, mixingMethod, options
            ),
            bufferB: this.calculateRecipe(
                bufferData, volumeL, concentrationM, targetPH, saltBMM, additives, temperatureC, mixingMethod, options
            ),
        };
    }
}

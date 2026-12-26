import { describe, expect, it } from 'vitest';
import { ProteinAnalyzer, parseFastaSequence } from '../protein-analyzer';
import { PurificationStrategist, checkCounterIonCompatibility } from '../strategist';
import { BufferFormulator } from '../formulator';
import { PROTEIN_PRESETS } from '../../../data/presets';

describe('ProteinAnalyzer & FASTA parser', () => {
    it('strips FASTA header lines cleanly and matches raw sequence metrics', () => {
        const bsa = PROTEIN_PRESETS[0];
        const rawOnly = bsa.fasta.split('\n').slice(1).join('');

        const fromFasta = new ProteinAnalyzer(bsa.fasta);
        const fromRaw = new ProteinAnalyzer(rawOnly);

        expect(fromFasta.header).toContain('P02769');
        expect(fromFasta.sequence).toBe(fromRaw.sequence);
        expect(fromFasta.calculateIsoelectricPoint()).toBe(fromRaw.calculateIsoelectricPoint());
        expect(fromFasta.calculateMolecularWeight()).toBe(fromRaw.calculateMolecularWeight());
        expect(fromFasta.calculateGRAVY()).toBe(fromRaw.calculateGRAVY());
    });

    it('ignores non-standard characters and reports ignoredCount', () => {
        const parsed = parseFastaSequence('>test_seq\nACDEF-123 X*\nGHIKL');
        expect(parsed.header).toBe('test_seq');
        expect(parsed.sequence).toBe('ACDEFGHIKL');
        expect(parsed.ignoredCount).toBe(1);
    });

    it('classifies BSA (acidic), Lysozyme (basic), and Myoglobin (neutral)', () => {
        const bsa = new ProteinAnalyzer(PROTEIN_PRESETS[0].fasta).getProperties();
        const lyso = new ProteinAnalyzer(PROTEIN_PRESETS[1].fasta).getProperties();
        const myo = new ProteinAnalyzer(PROTEIN_PRESETS[2].fasta).getProperties();

        expect(bsa.pI).toBeLessThan(6.0);
        expect(bsa.cysteine_count).toBeGreaterThan(0);
        expect(lyso.pI).toBeGreaterThan(8.0);
        expect(myo.pI).toBeGreaterThanOrEqual(6.0);
        expect(myo.pI).toBeLessThanOrEqual(8.0);
        expect(myo.cysteine_count).toBe(0);
    });
});

describe('PurificationStrategist (Cytiva IEX counter-ion rules)', () => {
    const formulator = new BufferFormulator();
    const byId = new Map(formulator.buffers.map((b) => [b.id, b]));

    it('recommends counter-ion-safe Bis-Tris (NOT Phosphate) for acidic AEX protein (BSA)', () => {
        const strat = new PurificationStrategist(5.74, 'MKCDEF').suggestStrategy();
        const rec = strat.strategies[0];
        expect(rec.short_label).toBe('AEX');
        expect(rec.recommended_buffer_id).toBe('bis-tris');
        expect(byId.get(rec.recommended_buffer_id)?.charge_type).not.toBe('anionic');
        expect(rec.recommended_additives).toContain('DTT');
    });

    it('recommends acetate for acidic CEX target pH and flags incompatible pairs', () => {
        const strat = new PurificationStrategist(6.2, 'MAAAA').suggestStrategy();
        const cex = strat.strategies.find((s) => s.short_label === 'CEX')!;
        expect(cex.recommended_buffer_id).toBe('acetate');

        expect(checkCounterIonCompatibility('AEX', 'anionic').compatible).toBe(false);
        expect(checkCounterIonCompatibility('CEX', 'cationic').compatible).toBe(false);
        expect(checkCounterIonCompatibility('AEX', 'cationic').compatible).toBe(true);
        expect(checkCounterIonCompatibility('CEX', 'zwitterionic').compatible).toBe(true);
    });

    it('recommends CEX for basic proteins (pI > 8.0)', () => {
        const strat = new PurificationStrategist(9.5, 'MKKRR').suggestStrategy();
        expect(strat.strategies).toHaveLength(1);
        expect(strat.strategies[0].short_label).toBe('CEX');
        expect(byId.get(strat.strategies[0].recommended_buffer_id)?.charge_type).not.toBe('cationic');
    });
});

describe('BufferFormulator (hydrates, liquid reagents, stocks, FPLC pairs)', () => {
    const formulator = new BufferFormulator();

    it('scales Phosphate mass accurately for heptahydrate salt vs anhydrous', () => {
        const phos = formulator.buffers.find((b) => b.id === 'phosphate')!;
        const rAnh = formulator.calculateRecipe(phos, 0.5, 0.05, 7.2, 0, [], 25, 'smart', {
            baseFormId: 'na2hpo4_anh',
            acidFormId: 'nah2po4_anh',
        });
        const r7h2o = formulator.calculateRecipe(phos, 0.5, 0.05, 7.2, 0, [], 25, 'smart', {
            baseFormId: 'na2hpo4_7h2o',
            acidFormId: 'nah2po4_h2o',
        });
        const baseAnh = rAnh.components.find((c) => c.name.includes('Na₂HPO₄'))!.amount;
        const base7 = r7h2o.components.find((c) => c.name.includes('7H₂O'))!.amount;
        expect(base7 / baseAnh).toBeCloseTo(268.07 / 141.96, 2);
    });

    it('computes glacial acetic acid in liquid mL / µL for Sodium Acetate', () => {
        const ace = formulator.buffers.find((b) => b.id === 'acetate')!;
        const r = formulator.calculateRecipe(ace, 1.0, 0.05, 4.76, 0, [], 25, 'smart');
        const acidComp = r.components[0];
        expect(acidComp.name).toContain('Glacial Acetic Acid');
        expect(acidComp.unit).toBe('mL');
        // 0.025 mol / 17.4 M = 1.44 mL
        expect(acidComp.amount).toBeCloseTo(1.44, 1);
    });

    it('forces titration cleanly for single-base Bis-Tris buffer', () => {
        const bt = formulator.buffers.find((b) => b.id === 'bis-tris')!;
        const r = formulator.calculateRecipe(bt, 0.5, 0.02, 6.5, 0, [], 25, 'smart');
        expect(r.titration_forced).toBe(true);
        expect(r.method_used).toBe('titration');
        expect(r.instructions).toContain('HCl');
    });

    it('calculates stock pipetting volumes for DTT (1 M) and EDTA (0.5 M)', () => {
        const tris = formulator.buffers.find((b) => b.id === 'tris')!;
        const r = formulator.calculateRecipe(tris, 0.5, 0.02, 8.0, 0, ['DTT', 'EDTA'], 25, 'smart', {
            additiveDelivery: 'stock',
        });
        const dtt = r.components.find((c) => c.name.includes('DTT'))!;
        const edta = r.components.find((c) => c.name.includes('EDTA'))!;
        expect(dtt.unit).toBe('µL');
        expect(dtt.amount).toBe(500);
        expect(edta.unit).toBe('mL');
        expect(edta.amount).toBe(1);
    });

    it('builds FPLC Buffer A/B pair with exact 1 M NaCl elution mass', () => {
        const tris = formulator.buffers.find((b) => b.id === 'tris')!;
        const pair = formulator.calculateFplcPair(tris, 0.5, 0.02, 8.0, 0, 1000, [], 25, 'smart');
        expect(pair.bufferA.salt_mm).toBe(0);
        expect(pair.bufferB.salt_mm).toBe(1000);
        const nacl = pair.bufferB.components.find((c) => c.name === 'NaCl')!;
        expect(nacl.amount).toBeCloseTo(29.22, 2);
    });

    it('applies Tris temperature drift (4°C raises pKa vs 25°C)', () => {
        const tris = formulator.buffers.find((b) => b.id === 'tris')!;
        const r25 = formulator.calculateRecipe(tris, 1, 0.05, 8.0, 0, [], 25, 'smart');
        const r4 = formulator.calculateRecipe(tris, 1, 0.05, 8.0, 0, [], 4, 'smart');
        expect(r4.effective_pka).toBeGreaterThan(r25.effective_pka);
        expect(r4.acid_molarity_mm).toBeGreaterThan(r25.acid_molarity_mm);
    });
});

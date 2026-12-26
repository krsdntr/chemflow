import { describe, expect, it } from 'vitest';
import { ProteinAnalyzer, parseFastaSequence } from '../protein-analyzer';
import { PurificationStrategist } from '../strategist';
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
        expect(parsed.ignoredCount).toBe(1); // 'X'
    });

    it('classifies BSA (acidic), Lysozyme (basic), and Myoglobin (neutral) accurately', () => {
        const bsa = new ProteinAnalyzer(PROTEIN_PRESETS[0].fasta).getProperties();
        const lyso = new ProteinAnalyzer(PROTEIN_PRESETS[1].fasta).getProperties();
        const myo = new ProteinAnalyzer(PROTEIN_PRESETS[2].fasta).getProperties();

        expect(bsa.pI).toBeLessThan(6.0);
        expect(bsa.cysteine_count).toBeGreaterThan(0);
        expect(bsa.molecular_weight / 1000).toBeGreaterThan(60);

        expect(lyso.pI).toBeGreaterThan(8.0);
        expect(lyso.cysteine_count).toBeGreaterThan(0);

        expect(myo.pI).toBeGreaterThanOrEqual(6.0);
        expect(myo.pI).toBeLessThanOrEqual(8.0);
        expect(myo.cysteine_count).toBe(0);
        expect(myo.solubility_label).toBe('Hydrophilic');
    });

    it('computes net charge near zero at pI', () => {
        const analyzer = new ProteinAnalyzer(PROTEIN_PRESETS[2].fasta);
        const pI = analyzer.calculateIsoelectricPoint();
        expect(Math.abs(analyzer.calculateNetChargeAtPH(pI))).toBeLessThan(0.05);
    });
});

describe('PurificationStrategist', () => {
    const formulator = new BufferFormulator();
    const availableIds = new Set(formulator.buffers.map((b) => b.id));

    it('recommends AEX for acidic proteins and DTT when cysteines are present', () => {
        const strat = new PurificationStrategist(5.5, 'MKCDEF').suggestStrategy();
        expect(strat.strategies).toHaveLength(1);
        expect(strat.strategies[0].short_label).toBe('AEX');
        expect(strat.strategies[0].recommended_additives).toContain('DTT');
        expect(availableIds.has(strat.strategies[0].recommended_buffer_id)).toBe(true);
    });

    it('recommends acetate buffer when a strongly acidic CEX target pH is chosen', () => {
        const strat = new PurificationStrategist(6.2, 'MAAAA').suggestStrategy();
        expect(strat.strategies).toHaveLength(2);
        const cex = strat.strategies.find((s) => s.short_label === 'CEX')!;
        expect(cex.recommended_buffer_id).toBe('acetate');
        expect(availableIds.has('acetate')).toBe(true);
    });

    it('recommends CEX only for basic proteins (pI > 8.0)', () => {
        const strat = new PurificationStrategist(9.5, 'MKKRR').suggestStrategy();
        expect(strat.strategies).toHaveLength(1);
        expect(strat.strategies[0].short_label).toBe('CEX');
        expect(strat.strategies[0].recommended_additives).toHaveLength(0);
        expect(availableIds.has(strat.strategies[0].recommended_buffer_id)).toBe(true);
    });
});

describe('BufferFormulator', () => {
    const formulator = new BufferFormulator();

    it('conserves total buffer molarity under Henderson-Hasselbalch (acid + base)', () => {
        for (const buf of formulator.buffers) {
            const concMM = 50;
            const targetPH = buf.pka_25c + 0.25;
            const recipe = formulator.calculateRecipe(buf, 0.5, concMM / 1000, targetPH, 150, ['EDTA', 'DTT'], 25, 'smart');
            expect(Math.abs(recipe.acid_molarity_mm + recipe.base_molarity_mm - concMM)).toBeLessThan(0.05);
            expect(recipe.in_useful_range).toBe(true);
            expect(recipe.mass_to_weigh_g).toBeGreaterThan(0);
        }
    });

    it('applies temperature correction for Tris (4°C raises pKa vs 25°C)', () => {
        const tris = formulator.buffers.find((b) => b.id === 'tris')!;
        const r25 = formulator.calculateRecipe(tris, 1, 0.05, 8.0, 0, [], 25, 'smart');
        const r4 = formulator.calculateRecipe(tris, 1, 0.05, 8.0, 0, [], 4, 'smart');

        expect(r4.effective_pka).toBeGreaterThan(r25.effective_pka);
        expect(r4.acid_molarity_mm).toBeGreaterThan(r25.acid_molarity_mm);
        expect(tris.notes.toLowerCase()).toContain('bca');
        expect(tris.notes.toLowerCase()).toContain('bradford');
    });

    it('formulates Sodium Acetate recipes and emits balanced parentheses in titration instructions', () => {
        const acetate = formulator.buffers.find((b) => b.id === 'acetate')!;
        const recipe = formulator.calculateRecipe(acetate, 0.5, 0.02, 4.8, 100, [], 25, 'titration');
        expect(recipe.buffer_name).toBe('Sodium Acetate');
        for (const step of recipe.instruction_steps) {
            const opens = (step.match(/\(/g) || []).length;
            const closes = (step.match(/\)/g) || []).length;
            expect(opens).toBe(closes);
        }
    });

    it('flags out-of-range target pH clearly', () => {
        const tris = formulator.buffers.find((b) => b.id === 'tris')!;
        const recipe = formulator.calculateRecipe(tris, 0.5, 0.05, 5.0, 0, [], 25, 'smart');
        expect(recipe.in_useful_range).toBe(false);
    });
});

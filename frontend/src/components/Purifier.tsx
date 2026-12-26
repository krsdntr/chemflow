import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from './ui/card';
import { Label } from './ui/label';
import { Button } from './ui/button';
import {
    FlaskConical,
    Beaker,
    CheckCircle2,
    AlertTriangle,
    Printer,
    Sliders,
    Copy,
    Check,
    Info,
} from 'lucide-react';
import { useReactToPrint } from 'react-to-print';
import { BufferFormulator, type BufferDefinition, type RecipeResult } from '../lib/chem-logic/formulator';
import type { PurificationStrategy } from '../lib/chem-logic/strategist';
import type { LabDefaults } from './SettingsModal';

interface PurifierProps {
    strategy: PurificationStrategy;
    proteinLabel?: string;
    defaults: LabDefaults;
}

const Purifier: React.FC<PurifierProps> = ({ strategy, proteinLabel, defaults }) => {
    const formulator = useMemo(() => new BufferFormulator(), []);
    const buffersList: BufferDefinition[] = formulator.buffers;

    const [selectedStratIdx, setSelectedStratIdx] = useState(0);
    const [bufferId, setBufferId] = useState('tris');
    const [volume, setVolume] = useState(defaults.volume);
    const [concentration, setConcentration] = useState(20);
    const [salt, setSalt] = useState(0);
    const [temperature, setTemperature] = useState(defaults.temperature);
    const [mixingMethod, setMixingMethod] = useState<'smart' | 'titration'>(defaults.mixingMethod);
    const [targetPH, setTargetPH] = useState<number>(7.4);
    const [additives, setAdditives] = useState<string[]>([]);
    const [checkedSteps, setCheckedSteps] = useState<Record<number, boolean>>({});
    const [copied, setCopied] = useState(false);

    const componentRef = useRef<HTMLDivElement>(null);

    const handlePrint = useReactToPrint({
        contentRef: componentRef,
        documentTitle: `ChemFlow-Protocol-${(proteinLabel || 'Buffer').replace(/[^a-zA-Z0-9_-]/g, '_')}`,
    });

    // Reset strategy index and load defaults when a new protein is analyzed
    useEffect(() => {
        setSelectedStratIdx(0);
        setVolume(defaults.volume);
        setTemperature(defaults.temperature);
        setMixingMethod(defaults.mixingMethod);
        setCheckedSteps({});
    }, [strategy, defaults.volume, defaults.temperature, defaults.mixingMethod]);

    // Apply selected strategy parameters
    const activeStrat = strategy.strategies[selectedStratIdx] || strategy.strategies[0];

    useEffect(() => {
        if (!activeStrat) return;
        setBufferId(activeStrat.recommended_buffer_id);
        setConcentration(activeStrat.recommended_concentration);
        setSalt(activeStrat.recommended_salt);
        setAdditives(activeStrat.recommended_additives || []);
        setTargetPH(activeStrat.recommended_ph);
        setCheckedSteps({});
    }, [activeStrat]);

    const selectedBuffer = useMemo(
        () => buffersList.find((b) => b.id === bufferId) || buffersList[0],
        [buffersList, bufferId]
    );

    const recipe: RecipeResult | null = useMemo(() => {
        if (!selectedBuffer || volume <= 0 || concentration <= 0) return null;
        try {
            return formulator.calculateRecipe(
                selectedBuffer,
                volume / 1000.0,
                concentration / 1000.0,
                targetPH,
                salt,
                additives,
                temperature,
                mixingMethod
            );
        } catch {
            return null;
        }
    }, [formulator, selectedBuffer, volume, concentration, targetPH, salt, additives, temperature, mixingMethod]);

    const inUnstableZone =
        targetPH >= strategy.unstable_zone[0] && targetPH <= strategy.unstable_zone[1];

    const handleCopyRecipe = async () => {
        if (!recipe) return;
        const lines = [
            `ChemFlow Buffer Recipe — ${recipe.buffer_name} (${concentration} mM, pH ${targetPH.toFixed(2)}, ${volume} mL, ${temperature}°C)`,
            proteinLabel ? `Target Protein: ${proteinLabel} (pI ${strategy.pI})` : `Protein pI: ${strategy.pI}`,
            `Effective pKa(${temperature}°C): ${recipe.effective_pka} | Method: ${mixingMethod === 'smart' ? 'Smart Mix' : 'Titration'}`,
            '',
            'Components:',
            ...recipe.components.map((c) => `- ${c.name}: ${c.mass} g`),
            `Total mass: ${recipe.mass_to_weigh_g} g`,
            '',
            'Procedure:',
            ...recipe.instruction_steps.map((s, i) => `${i + 1}. ${s}`),
        ];
        try {
            await navigator.clipboard.writeText(lines.join('\n'));
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        } catch {
            // Fallback silent
        }
    };

    return (
        <div className="space-y-5">
            {/* SCREEN VIEW */}
            <div className="print:hidden space-y-5">
                {/* Strategy Card */}
                <Card className="border border-slate-200/80 border-l-4 border-l-teal-600 shadow-sm bg-white rounded-xl">
                    <CardHeader className="pb-3 px-4 sm:px-6 pt-4">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                            <div>
                                <CardTitle className="flex items-center gap-2 text-base sm:text-lg text-slate-900">
                                    <FlaskConical className="h-5 w-5 text-teal-700 shrink-0" />
                                    {activeStrat.type} ({activeStrat.short_label})
                                </CardTitle>
                                <CardDescription className="text-xs sm:text-sm text-slate-500 mt-0.5">
                                    Resin: <span className="text-slate-700 font-medium">{activeStrat.resin_type}</span> • Precipitation zone:{' '}
                                    <span className="font-mono text-rose-600">
                                        {strategy.unstable_zone[0]}–{strategy.unstable_zone[1]}
                                    </span>
                                </CardDescription>
                            </div>

                            {strategy.strategies.length > 1 && (
                                <div className="inline-flex bg-slate-100 p-1 rounded-lg self-start sm:self-auto shrink-0">
                                    {strategy.strategies.map((st, idx) => (
                                        <button
                                            key={st.short_label}
                                            type="button"
                                            onClick={() => setSelectedStratIdx(idx)}
                                            className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                                                selectedStratIdx === idx
                                                    ? 'bg-white text-teal-800 shadow-sm'
                                                    : 'text-slate-500 hover:text-slate-800'
                                            }`}
                                        >
                                            {st.short_label}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </CardHeader>
                    <CardContent className="px-4 sm:px-6 pb-4">
                        <div className="flex items-start gap-2.5 bg-teal-50/70 p-3 sm:p-3.5 rounded-lg border border-teal-100 text-xs sm:text-sm text-slate-700">
                            <CheckCircle2 className="h-4 w-4 text-teal-700 mt-0.5 shrink-0" />
                            <div className="space-y-1">
                                <p className="font-medium text-slate-800">{activeStrat.reason}</p>
                                {activeStrat.additives_reason && (
                                    <p className="text-xs text-teal-800">{activeStrat.additives_reason}</p>
                                )}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* Buffer Configuration Panel */}
                    <Card className="lg:col-span-7 border border-slate-200/80 shadow-sm bg-white rounded-xl">
                        <CardHeader className="pb-3 px-4 sm:px-6 pt-4">
                            <CardTitle className="flex items-center gap-2 text-base font-semibold text-slate-900">
                                <Sliders className="h-4 w-4 text-slate-500" />
                                Buffer Parameters
                            </CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-5 px-4 sm:px-6 pb-5">
                            {/* Buffer System */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <Label htmlFor="buffer-system" className="text-xs font-semibold text-slate-700">
                                        Buffer System
                                    </Label>
                                    {recipe && (
                                        <span className="text-[11px] font-mono text-teal-700 bg-teal-50 border border-teal-200 px-2 py-0.5 rounded-full">
                                            pKa({temperature}°C) = {recipe.effective_pka}
                                        </span>
                                    )}
                                </div>
                                <select
                                    id="buffer-system"
                                    className="flex h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                                    value={bufferId}
                                    onChange={(e) => {
                                        const nextId = e.target.value;
                                        setBufferId(nextId);
                                        const nextBuf = buffersList.find((b) => b.id === nextId);
                                        if (nextBuf && (targetPH < nextBuf.useful_range[0] || targetPH > nextBuf.useful_range[1])) {
                                            setTargetPH(nextBuf.pka_25c);
                                        }
                                    }}
                                >
                                    {buffersList.map((b) => {
                                        const isRec = activeStrat.recommended_buffer_id === b.id;
                                        return (
                                            <option key={b.id} value={b.id}>
                                                {b.name} (pH {b.useful_range[0]}–{b.useful_range[1]}){isRec ? ' — Recommended' : ''}
                                            </option>
                                        );
                                    })}
                                </select>
                                <div className="flex items-start gap-2 text-xs text-slate-600 bg-slate-50 border border-slate-200/70 rounded-lg p-2.5">
                                    <Info className="h-3.5 w-3.5 text-slate-400 mt-0.5 shrink-0" />
                                    <span>{selectedBuffer.notes}</span>
                                </div>
                            </div>

                            {/* Target pH */}
                            <div className="space-y-2">
                                <div className="flex items-center justify-between gap-2">
                                    <Label htmlFor="target-ph" className="text-xs font-semibold text-slate-700">
                                        Target pH
                                    </Label>
                                    <input
                                        id="target-ph"
                                        type="number"
                                        inputMode="decimal"
                                        min={3.0}
                                        max={10.5}
                                        step={0.1}
                                        value={targetPH}
                                        onChange={(e) => {
                                            const v = Number(e.target.value);
                                            if (Number.isFinite(v)) setTargetPH(Math.max(3, Math.min(10.5, v)));
                                        }}
                                        className="w-20 h-8 rounded-md border border-slate-300 bg-white px-2 text-right font-mono text-sm font-bold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                                    />
                                </div>
                                <input
                                    type="range"
                                    min={selectedBuffer.useful_range[0]}
                                    max={selectedBuffer.useful_range[1]}
                                    step={0.1}
                                    value={Math.max(selectedBuffer.useful_range[0], Math.min(selectedBuffer.useful_range[1], targetPH))}
                                    onChange={(e) => setTargetPH(Number(e.target.value))}
                                    className="chem-slider w-full"
                                    aria-label="Target pH slider"
                                />
                                {inUnstableZone && (
                                    <p className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-md px-2.5 py-1.5 flex items-center gap-1.5">
                                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                        Target pH is inside the protein precipitation zone (pI ± 0.5).
                                    </p>
                                )}
                                {recipe && !recipe.in_useful_range && (
                                    <p className="text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5 flex items-center gap-1.5">
                                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                                        Outside optimal buffering range ({selectedBuffer.useful_range[0]}–{selectedBuffer.useful_range[1]}) for {selectedBuffer.name}.
                                    </p>
                                )}
                            </div>

                            {/* Method Toggle */}
                            <div className="space-y-2">
                                <Label className="text-xs font-semibold text-slate-700">Preparation Method</Label>
                                <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-lg">
                                    <button
                                        type="button"
                                        onClick={() => setMixingMethod('smart')}
                                        className={`py-2 text-xs sm:text-sm font-semibold rounded-md transition-all cursor-pointer ${
                                            mixingMethod === 'smart'
                                                ? 'bg-white text-teal-800 shadow-sm'
                                                : 'text-slate-500 hover:text-slate-700'
                                        }`}
                                    >
                                        Smart Mix
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setMixingMethod('titration')}
                                        className={`py-2 text-xs sm:text-sm font-semibold rounded-md transition-all cursor-pointer ${
                                            mixingMethod === 'titration'
                                                ? 'bg-white text-teal-800 shadow-sm'
                                                : 'text-slate-500 hover:text-slate-700'
                                        }`}
                                    >
                                        Titration
                                    </button>
                                </div>
                                <p className="text-[11px] text-slate-500">
                                    {mixingMethod === 'smart'
                                        ? 'Gravimetric ratio of conjugate acid + base — minimizes manual titration.'
                                        : 'Dissolve base form and adjust pH with HCl/NaOH to target.'}
                                </p>
                            </div>

                            {/* Temperature Selector */}
                            <div className="space-y-2">
                                <Label className="text-xs font-semibold text-slate-700">Operating Temperature</Label>
                                <div className="grid grid-cols-4 gap-2">
                                    {[4, 20, 25, 37].map((temp) => (
                                        <button
                                            key={temp}
                                            type="button"
                                            onClick={() => setTemperature(temp)}
                                            className={`h-10 rounded-lg text-xs sm:text-sm font-mono font-semibold border transition-all cursor-pointer ${
                                                temperature === temp
                                                    ? 'bg-teal-700 border-teal-700 text-white shadow-sm'
                                                    : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
                                            }`}
                                        >
                                            {temp}°C
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Volume, Concentration, Salt */}
                            <div className="grid grid-cols-1 gap-4 pt-1">
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <Label htmlFor="buf-volume" className="text-xs font-semibold text-slate-700">
                                            Volume (mL)
                                        </Label>
                                        <input
                                            id="buf-volume"
                                            type="number"
                                            inputMode="numeric"
                                            min={10}
                                            max={10000}
                                            step={50}
                                            value={volume}
                                            onChange={(e) => setVolume(Math.max(10, Number(e.target.value) || 0))}
                                            className="w-24 h-8 rounded-md border border-slate-300 bg-white px-2 text-right font-mono text-sm font-bold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                                        />
                                    </div>
                                    <input
                                        type="range"
                                        min={100}
                                        max={5000}
                                        step={50}
                                        value={Math.min(5000, Math.max(100, volume))}
                                        onChange={(e) => setVolume(Number(e.target.value))}
                                        className="chem-slider w-full"
                                        aria-label="Volume slider"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <Label htmlFor="buf-conc" className="text-xs font-semibold text-slate-700">
                                            Buffer Concentration (mM)
                                        </Label>
                                        <input
                                            id="buf-conc"
                                            type="number"
                                            inputMode="numeric"
                                            min={5}
                                            max={1000}
                                            step={5}
                                            value={concentration}
                                            onChange={(e) => setConcentration(Math.max(5, Number(e.target.value) || 0))}
                                            className="w-24 h-8 rounded-md border border-slate-300 bg-white px-2 text-right font-mono text-sm font-bold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                                        />
                                    </div>
                                    <input
                                        type="range"
                                        min={10}
                                        max={500}
                                        step={5}
                                        value={Math.min(500, Math.max(10, concentration))}
                                        onChange={(e) => setConcentration(Number(e.target.value))}
                                        className="chem-slider w-full"
                                        aria-label="Concentration slider"
                                    />
                                </div>

                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <Label htmlFor="buf-salt" className="text-xs font-semibold text-slate-700">
                                            Salt — NaCl (mM)
                                        </Label>
                                        <input
                                            id="buf-salt"
                                            type="number"
                                            inputMode="numeric"
                                            min={0}
                                            max={2000}
                                            step={50}
                                            value={salt}
                                            onChange={(e) => setSalt(Math.max(0, Number(e.target.value) || 0))}
                                            className="w-24 h-8 rounded-md border border-slate-300 bg-white px-2 text-right font-mono text-sm font-bold text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                                        />
                                    </div>
                                    <input
                                        type="range"
                                        min={0}
                                        max={1000}
                                        step={50}
                                        value={Math.min(1000, Math.max(0, salt))}
                                        onChange={(e) => setSalt(Number(e.target.value))}
                                        className="chem-slider w-full"
                                        aria-label="NaCl slider"
                                    />
                                </div>
                            </div>

                            {/* Additives */}
                            <div className="space-y-2 pt-1">
                                <Label className="text-xs font-semibold text-slate-700">Optional Additives</Label>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    <label
                                        className={`flex items-center gap-3 border p-3 rounded-lg cursor-pointer transition-all ${
                                            additives.includes('DTT')
                                                ? 'bg-teal-50 border-teal-300'
                                                : 'border-slate-200 hover:border-slate-300'
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={additives.includes('DTT')}
                                            onChange={(e) =>
                                                setAdditives(
                                                    e.target.checked
                                                        ? [...additives, 'DTT']
                                                        : additives.filter((a) => a !== 'DTT')
                                                )
                                            }
                                            className="h-4 w-4 rounded border-slate-300 accent-teal-700"
                                        />
                                        <div className="flex flex-col">
                                            <span className="text-sm font-medium text-slate-800">DTT (1 mM)</span>
                                            <span className="text-[10px] text-slate-500">
                                                {activeStrat.recommended_additives.includes('DTT')
                                                    ? 'Recommended (Cys present)'
                                                    : 'Reducing agent'}
                                            </span>
                                        </div>
                                    </label>

                                    <label
                                        className={`flex items-center gap-3 border p-3 rounded-lg cursor-pointer transition-all ${
                                            additives.includes('EDTA')
                                                ? 'bg-teal-50 border-teal-300'
                                                : 'border-slate-200 hover:border-slate-300'
                                        }`}
                                    >
                                        <input
                                            type="checkbox"
                                            checked={additives.includes('EDTA')}
                                            onChange={(e) =>
                                                setAdditives(
                                                    e.target.checked
                                                        ? [...additives, 'EDTA']
                                                        : additives.filter((a) => a !== 'EDTA')
                                                )
                                            }
                                            className="h-4 w-4 rounded border-slate-300 accent-teal-700"
                                        />
                                        <div className="flex flex-col">
                                            <span className="text-sm font-medium text-slate-800">EDTA (1 mM)</span>
                                            <span className="text-[10px] text-slate-500">Metal chelator</span>
                                        </div>
                                    </label>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    {/* The Recipe Card */}
                    <Card className="lg:col-span-5 bg-slate-900 text-white border-0 shadow-lg rounded-xl overflow-hidden lg:sticky lg:top-20">
                        <CardHeader className="pb-3 px-4 sm:px-6 pt-5">
                            <div className="flex items-start justify-between gap-2">
                                <div>
                                    <CardTitle className="flex items-center gap-2 text-teal-400 text-lg">
                                        <Beaker className="h-5 w-5" />
                                        Bench Recipe
                                    </CardTitle>
                                    <CardDescription className="text-slate-400 text-xs mt-0.5">
                                        {concentration} mM • pH {targetPH.toFixed(2)} • {volume} mL • {temperature}°C
                                    </CardDescription>
                                </div>
                                {recipe && (
                                    <span className="text-[10px] font-mono px-2 py-1 rounded bg-slate-800 border border-slate-700 text-teal-300 shrink-0">
                                        {mixingMethod === 'smart' ? 'Smart Mix' : 'Titration'}
                                    </span>
                                )}
                            </div>
                        </CardHeader>

                        <CardContent className="space-y-4 px-4 sm:px-6">
                            {recipe ? (
                                <>
                                    <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
                                        <span className="text-xs uppercase tracking-wider text-slate-400">System</span>
                                        <span className="font-semibold text-base text-white">{recipe.buffer_name}</span>
                                    </div>

                                    <div className="space-y-2.5 border-b border-slate-800 pb-3">
                                        {recipe.components.map((comp, idx) => (
                                            <div key={idx} className="flex items-center justify-between gap-3">
                                                <span className="text-xs sm:text-sm text-slate-300">{comp.name}</span>
                                                <span className="font-mono text-lg sm:text-xl font-bold text-teal-400 shrink-0">
                                                    {comp.mass} <span className="text-xs font-normal text-teal-500">g</span>
                                                </span>
                                            </div>
                                        ))}
                                        <div className="flex items-center justify-between pt-2 border-t border-slate-800/70">
                                            <span className="text-[11px] uppercase tracking-wider text-slate-500">Total Reagent Mass</span>
                                            <span className="font-mono text-xs text-slate-400">{recipe.mass_to_weigh_g} g</span>
                                        </div>
                                    </div>

                                    {mixingMethod === 'smart' && (
                                        <div className="grid grid-cols-2 gap-2 text-center">
                                            <div className="bg-slate-800/70 rounded-lg p-2 border border-slate-700/60">
                                                <span className="block text-[10px] uppercase text-slate-400">Acid Form</span>
                                                <span className="font-mono text-xs font-semibold text-slate-200">{recipe.acid_molarity_mm} mM</span>
                                            </div>
                                            <div className="bg-slate-800/70 rounded-lg p-2 border border-slate-700/60">
                                                <span className="block text-[10px] uppercase text-slate-400">Base Form</span>
                                                <span className="font-mono text-xs font-semibold text-slate-200">{recipe.base_molarity_mm} mM</span>
                                            </div>
                                        </div>
                                    )}

                                    <div className="bg-slate-800/60 p-3.5 rounded-lg border border-slate-700/60 space-y-2.5">
                                        <span className="text-[10px] uppercase tracking-wider font-bold text-slate-400 block">
                                            Preparation Checklist
                                        </span>
                                        <div className="space-y-2.5">
                                            {recipe.instruction_steps.map((step, idx) => {
                                                const checked = !!checkedSteps[idx];
                                                return (
                                                    <label key={idx} className="flex items-start gap-2.5 cursor-pointer select-none">
                                                        <input
                                                            type="checkbox"
                                                            checked={checked}
                                                            onChange={(e) =>
                                                                setCheckedSteps((prev) => ({ ...prev, [idx]: e.target.checked }))
                                                            }
                                                            className="mt-0.5 h-4 w-4 rounded border-slate-500 accent-teal-500 shrink-0"
                                                        />
                                                        <span
                                                            className={`font-mono text-[11px] sm:text-xs leading-relaxed ${
                                                                checked ? 'text-slate-500 line-through' : 'text-slate-200'
                                                            }`}
                                                        >
                                                            {step}
                                                        </span>
                                                    </label>
                                                );
                                            })}
                                        </div>
                                    </div>
                                </>
                            ) : (
                                <p className="text-sm text-slate-400 py-8 text-center">Adjust parameters to compute recipe.</p>
                            )}
                        </CardContent>

                        <CardFooter className="flex flex-col sm:flex-row gap-2 px-4 sm:px-6 pb-5 pt-2">
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleCopyRecipe}
                                disabled={!recipe}
                                className="w-full sm:flex-1 h-10 bg-slate-800 hover:bg-slate-700 text-slate-100 border-slate-700 text-xs sm:text-sm font-medium"
                            >
                                {copied ? <Check className="mr-1.5 h-4 w-4 text-teal-400" /> : <Copy className="mr-1.5 h-4 w-4" />}
                                {copied ? 'Copied!' : 'Copy Recipe'}
                            </Button>
                            <Button
                                type="button"
                                onClick={() => handlePrint()}
                                disabled={!recipe}
                                className="w-full sm:flex-1 h-10 bg-teal-600 hover:bg-teal-500 text-white border-0 text-xs sm:text-sm font-semibold"
                            >
                                <Printer className="mr-1.5 h-4 w-4" />
                                Print / PDF
                            </Button>
                        </CardFooter>
                    </Card>
                </div>
            </div>

            {/* PRINT-ONLY A4 PROTOCOL */}
            <div ref={componentRef} className="hidden print:block text-black p-8 max-w-[210mm] mx-auto bg-white">
                <div className="border-b-2 border-teal-700 pb-4 mb-6 flex justify-between items-end">
                    <div>
                        <div className="flex items-center gap-2 mb-1">
                            <FlaskConical className="h-7 w-7 text-teal-700" />
                            <h1 className="text-2xl font-bold text-slate-900">ChemFlow Buffer Protocol</h1>
                        </div>
                        <p className="text-xs text-slate-600">
                            {proteinLabel ? `Target: ${proteinLabel} (pI ${strategy.pI})` : `Target protein pI: ${strategy.pI}`} • {activeStrat.type}
                        </p>
                    </div>
                    <div className="text-right text-xs text-slate-500 font-mono">
                        <p>Generated</p>
                        <p className="text-slate-800 font-semibold">{new Date().toLocaleString()}</p>
                    </div>
                </div>

                {recipe && (
                    <div className="space-y-6">
                        <div className="bg-slate-50 p-4 rounded-lg border border-slate-200 grid grid-cols-3 gap-4 text-sm">
                            <div><span className="block text-[10px] text-slate-500 uppercase">Buffer System</span><strong>{recipe.buffer_name}</strong></div>
                            <div><span className="block text-[10px] text-slate-500 uppercase">Target pH</span><strong className="font-mono">{targetPH.toFixed(2)}</strong></div>
                            <div><span className="block text-[10px] text-slate-500 uppercase">Effective pKa({temperature}°C)</span><strong className="font-mono">{recipe.effective_pka}</strong></div>
                            <div><span className="block text-[10px] text-slate-500 uppercase">Concentration</span><strong className="font-mono">{concentration} mM</strong></div>
                            <div><span className="block text-[10px] text-slate-500 uppercase">Volume</span><strong className="font-mono">{volume} mL</strong></div>
                            <div><span className="block text-[10px] text-slate-500 uppercase">Method</span><strong className="capitalize">{mixingMethod} Mix</strong></div>
                        </div>

                        <div>
                            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2 border-l-4 border-teal-700 pl-2">
                                Reagents &amp; Masses
                            </h2>
                            <table className="w-full text-sm border-collapse">
                                <thead>
                                    <tr className="bg-slate-100 border-b border-slate-300">
                                        <th className="py-2 px-3 text-left font-semibold">Component</th>
                                        <th className="py-2 px-3 text-right font-semibold">Mass (g)</th>
                                        <th className="py-2 px-3 text-center font-semibold">Weighed</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {recipe.components.map((comp, idx) => (
                                        <tr key={idx} className="border-b border-slate-200">
                                            <td className="py-2.5 px-3">{comp.name}</td>
                                            <td className="py-2.5 px-3 text-right font-mono font-bold">{comp.mass}</td>
                                            <td className="py-2.5 px-3 text-center">
                                                <div className="w-4 h-4 border border-slate-400 rounded inline-block" />
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div>
                            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-800 mb-2 border-l-4 border-teal-700 pl-2">
                                Preparation Steps
                            </h2>
                            <div className="space-y-2">
                                {recipe.instruction_steps.map((step, idx) => (
                                    <div key={idx} className="flex items-start gap-3 py-1">
                                        <span className="font-mono font-bold text-slate-400 w-5">{idx + 1}.</span>
                                        <p className="text-sm flex-1">{step}</p>
                                        <div className="w-4 h-4 border border-slate-400 rounded shrink-0 mt-0.5" />
                                    </div>
                                ))}
                            </div>
                        </div>

                        <p className="text-[11px] text-slate-500 border-t border-slate-200 pt-3">
                            <strong>Note:</strong> {selectedBuffer.notes} Calculated via temperature-adjusted Henderson–Hasselbalch equation (Beynon &amp; Easterby, 1996).
                        </p>

                        <div className="grid grid-cols-3 gap-10 pt-6 border-t border-slate-300 text-xs text-slate-500 uppercase">
                            <div>Prepared By<div className="border-b border-slate-400 h-7" /></div>
                            <div>Date<div className="border-b border-slate-400 h-7" /></div>
                            <div>Verified By<div className="border-b border-slate-400 h-7" /></div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Purifier;

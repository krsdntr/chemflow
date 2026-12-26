import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from './ui/card';
import { Button } from './ui/button';
import { Input } from './ui/input';
import { Textarea } from './ui/textarea';
import { Label as UiLabel } from './ui/label';
import {
    LineChart,
    Line,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    ReferenceLine,
    ReferenceArea,
} from 'recharts';
import { Loader2, Search, Ruler, Weight, Fingerprint, Droplets, Sparkles, X, Play } from 'lucide-react';
import { ProteinAnalyzer, type ProteinProperties } from '../lib/chem-logic/protein-analyzer';
import { PurificationStrategist, type PurificationStrategy } from '../lib/chem-logic/strategist';
import { PROTEIN_PRESETS, type ProteinPreset } from '../data/presets';

export interface AnalysisResult {
    properties: ProteinProperties;
    titration_curve: { ph: number; charge: number }[];
    strategy: PurificationStrategy;
    proteinLabel: string;
    presetId?: string | null;
}

interface AnalyzerProps {
    onAnalysisComplete: (data: AnalysisResult | null) => void;
    initialPresetId?: string | null;
}

function extractShortName(header: string | null): string {
    if (!header) return 'Custom Sequence';
    // Try extracting UniProt accession + readable name
    const parts = header.split('|');
    if (parts.length >= 3) {
        const namePart = parts[2].split(' OS=')[0].trim();
        return `${namePart} (${parts[1]})`;
    }
    return header.slice(0, 60);
}

const Analyzer: React.FC<AnalyzerProps> = ({ onAnalysisComplete, initialPresetId }) => {
    const [sequence, setSequence] = useState('');
    const [uniprotId, setUniprotId] = useState('');
    const [activePreset, setActivePreset] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [result, setResult] = useState<AnalysisResult | null>(null);

    const runAnalysis = (rawText: string, customLabel?: string, presetId?: string | null) => {
        const analyzer = new ProteinAnalyzer(rawText);
        if (analyzer.sequence.length === 0) {
            throw new Error('No valid amino acid residues found. Paste a protein sequence or valid FASTA.');
        }
        const props = analyzer.getProperties();
        const curve = analyzer.generateTitrationCurve(0.2);
        const strategist = new PurificationStrategist(props.pI, analyzer.sequence);
        const strategy = strategist.suggestStrategy();

        const analysisResult: AnalysisResult = {
            properties: props,
            titration_curve: curve,
            strategy,
            proteinLabel: customLabel || extractShortName(props.header),
            presetId: presetId ?? null,
        };

        setResult(analysisResult);
        onAnalysisComplete(analysisResult);
    };

    useEffect(() => {
        if (!initialPresetId) return;
        const found = PROTEIN_PRESETS.find((p) => p.id.toUpperCase() === initialPresetId.toUpperCase());
        if (found) {
            setUniprotId(found.id);
            setActivePreset(found.id);
            setSequence(found.fasta);
            try {
                runAnalysis(found.fasta, `${found.label} (${found.id})`, found.id);
            } catch {
                // Silent on bad URL param
            }
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [initialPresetId]);

    const handleFetchUniprot = async () => {
        const cleanId = uniprotId.trim().toUpperCase();
        if (!cleanId) return;
        setLoading(true);
        setError('');
        setActivePreset(null);
        try {
            const response = await fetch(`https://rest.uniprot.org/uniprotkb/${encodeURIComponent(cleanId)}.fasta`);
            if (!response.ok) {
                throw new Error(`UniProt ID "${cleanId}" not found (HTTP ${response.status}).`);
            }
            const fastaText = (await response.text()).trim();
            if (!fastaText.startsWith('>')) {
                throw new Error('Unexpected response from UniProt API.');
            }
            setSequence(fastaText);
            runAnalysis(fastaText);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Failed to fetch from UniProt.');
        } finally {
            setLoading(false);
        }
    };

    const handlePresetClick = (preset: ProteinPreset) => {
        setError('');
        setUniprotId(preset.id);
        setActivePreset(preset.id);
        setSequence(preset.fasta);
        try {
            runAnalysis(preset.fasta, `${preset.label} (${preset.id})`, preset.id);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Preset analysis failed.');
        }
    };

    const handleAnalyze = () => {
        if (!sequence.trim()) return;
        setError('');
        try {
            runAnalysis(sequence);
        } catch (err) {
            setError(err instanceof Error ? err.message : 'Analysis failed. Check sequence format.');
        }
    };

    const handleClear = () => {
        setSequence('');
        setUniprotId('');
        setActivePreset(null);
        setError('');
        setResult(null);
        onAnalysisComplete(null);
    };

    const pIClass = result
        ? result.properties.pI < 6.0
            ? { label: 'Acidic', badge: 'bg-sky-50 text-sky-700 border-sky-200' }
            : result.properties.pI > 8.0
                ? { label: 'Basic', badge: 'bg-amber-50 text-amber-700 border-amber-200' }
                : { label: 'Neutral', badge: 'bg-violet-50 text-violet-700 border-violet-200' }
        : null;

    const previewLength = sequence.trim() ? new ProteinAnalyzer(sequence).sequence.length : 0;

    return (
        <div className="space-y-5">
            <Card className="border border-slate-200/80 shadow-sm bg-white rounded-xl">
                <CardHeader className="pb-4 px-4 sm:px-6 pt-4 sm:pt-5">
                    <CardTitle className="text-base sm:text-lg font-semibold text-slate-900">
                        Protein Sequence Input
                    </CardTitle>
                    <CardDescription className="text-xs sm:text-sm text-slate-500">
                        Try an instant sample, import by UniProt accession, or paste any raw/FASTA sequence.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4 px-4 sm:px-6 pb-5">
                    {/* Instant Offline Presets */}
                    <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            <Sparkles className="h-3.5 w-3.5 text-teal-600" />
                            Quick Sample Presets
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {PROTEIN_PRESETS.map((preset) => {
                                const isActive = activePreset === preset.id;
                                return (
                                    <button
                                        key={preset.id}
                                        type="button"
                                        onClick={() => handlePresetClick(preset)}
                                        className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-all cursor-pointer ${
                                            isActive
                                                ? 'border-teal-600 bg-teal-50 text-teal-900 shadow-sm'
                                                : 'border-slate-200 bg-slate-50/70 text-slate-700 hover:border-teal-400 hover:bg-teal-50/40'
                                        }`}
                                    >
                                        <span className="font-semibold">{preset.label}</span>
                                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white border border-slate-200 text-slate-500">
                                            {preset.tag}
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* UniProt Lookup */}
                    <div className="bg-slate-50/90 p-3 sm:p-3.5 rounded-lg border border-slate-200/80 space-y-2">
                        <UiLabel htmlFor="uniprot" className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block">
                            Import from UniProt REST API
                        </UiLabel>
                        <div className="flex flex-col sm:flex-row gap-2">
                            <div className="relative flex-1">
                                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                                <Input
                                    id="uniprot"
                                    placeholder="Accession ID (e.g. P02769, P00698)"
                                    value={uniprotId}
                                    onChange={(e) => setUniprotId(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleFetchUniprot();
                                    }}
                                    className="pl-9 h-10 bg-white border-slate-300 font-mono text-sm"
                                />
                            </div>
                            <Button
                                type="button"
                                variant="secondary"
                                onClick={handleFetchUniprot}
                                disabled={loading || !uniprotId.trim()}
                                className="h-10 px-4 border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 shrink-0"
                            >
                                {loading ? <Loader2 className="h-4 w-4 animate-spin mr-1.5" /> : null}
                                Fetch &amp; Analyze
                            </Button>
                        </div>
                    </div>

                    {/* FASTA Textarea */}
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                            <UiLabel htmlFor="sequence" className="text-xs font-semibold text-slate-700">
                                Protein Sequence (Raw or FASTA)
                            </UiLabel>
                            <span className="text-[11px] font-mono text-slate-500">
                                {previewLength} valid aa
                            </span>
                        </div>
                        <Textarea
                            id="sequence"
                            placeholder={'>example\nMKWVTFISLLLLFSSAYSRGVFR...'}
                            className="font-mono text-xs sm:text-sm min-h-[120px] sm:min-h-[140px] bg-slate-50 border-slate-200 focus:bg-white transition-colors resize-y"
                            value={sequence}
                            onChange={(e) => {
                                setSequence(e.target.value);
                                setActivePreset(null);
                            }}
                        />
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2">
                        <Button
                            type="button"
                            onClick={handleAnalyze}
                            disabled={loading || !sequence.trim()}
                            className="flex-1 h-11 text-sm sm:text-base font-semibold bg-teal-700 hover:bg-teal-800 text-white shadow-sm"
                        >
                            {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Play className="mr-2 h-4 w-4 fill-current" />}
                            Analyze &amp; Recommend Strategy
                        </Button>
                        {(sequence || result) && (
                            <Button
                                type="button"
                                variant="outline"
                                onClick={handleClear}
                                className="h-11 px-4 text-slate-600 border-slate-300"
                            >
                                <X className="h-4 w-4 mr-1.5" />
                                Clear
                            </Button>
                        )}
                    </div>

                    {error && (
                        <p className="text-xs sm:text-sm text-red-700 font-medium bg-red-50 border border-red-200 p-3 rounded-lg">
                            {error}
                        </p>
                    )}
                </CardContent>
            </Card>

            {result && (
                <div className="space-y-4 sm:space-y-5">
                    {/* Active Protein Banner */}
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-slate-900 text-white text-xs sm:text-sm">
                        <span className="font-semibold truncate max-w-full">
                            {result.proteinLabel}
                        </span>
                        <div className="flex items-center gap-2 shrink-0">
                            {result.properties.ignored_count > 0 && (
                                <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-amber-500/20 text-amber-200">
                                    {result.properties.ignored_count} non-std skipped
                                </span>
                            )}
                            <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-teal-500/20 text-teal-200">
                                {result.properties.cysteine_count} Cys
                            </span>
                        </div>
                    </div>

                    {/* 4-Card Responsive Stats Grid */}
                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                        <Card className="border border-slate-200 shadow-sm bg-white rounded-xl">
                            <CardContent className="p-3.5 sm:p-4">
                                <div className="flex items-center justify-between text-slate-500 mb-1.5">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider">Length</span>
                                    <Ruler className="h-4 w-4 text-slate-400" />
                                </div>
                                <div className="flex items-baseline gap-1">
                                    <span className="font-mono text-2xl sm:text-3xl font-bold text-slate-900">
                                        {result.properties.length}
                                    </span>
                                    <span className="text-xs text-slate-500">aa</span>
                                </div>
                                <p className="text-[11px] text-slate-500 mt-1">
                                    {result.properties.cysteine_count === 0
                                        ? 'No Cys detected'
                                        : `${result.properties.cysteine_count} Cys (DTT advised)`}
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="border border-slate-200 shadow-sm bg-white rounded-xl">
                            <CardContent className="p-3.5 sm:p-4">
                                <div className="flex items-center justify-between text-slate-500 mb-1.5">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider">Mol. Weight</span>
                                    <Weight className="h-4 w-4 text-slate-400" />
                                </div>
                                <div className="flex items-baseline gap-1">
                                    <span className="font-mono text-2xl sm:text-3xl font-bold text-slate-900">
                                        {(result.properties.molecular_weight / 1000).toFixed(1)}
                                    </span>
                                    <span className="text-xs text-slate-500">kDa</span>
                                </div>
                                <p className="text-[11px] font-mono text-slate-500 mt-1">
                                    {result.properties.molecular_weight.toLocaleString()} Da
                                </p>
                            </CardContent>
                        </Card>

                        <Card className="border border-teal-200 shadow-sm bg-teal-50/40 rounded-xl">
                            <CardContent className="p-3.5 sm:p-4">
                                <div className="flex items-center justify-between text-teal-800 mb-1.5">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider">Isoelectric pI</span>
                                    <Fingerprint className="h-4 w-4 text-teal-600" />
                                </div>
                                <div className="flex items-baseline gap-1.5">
                                    <span className="font-mono text-2xl sm:text-3xl font-bold text-teal-900">
                                        {result.properties.pI.toFixed(2)}
                                    </span>
                                    <span className="text-xs text-teal-700">pH</span>
                                </div>
                                {pIClass && (
                                    <span className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${pIClass.badge}`}>
                                        {pIClass.label}
                                    </span>
                                )}
                            </CardContent>
                        </Card>

                        <Card className="border border-slate-200 shadow-sm bg-white rounded-xl">
                            <CardContent className="p-3.5 sm:p-4">
                                <div className="flex items-center justify-between text-slate-500 mb-1.5">
                                    <span className="text-[11px] font-semibold uppercase tracking-wider">GRAVY</span>
                                    <Droplets className="h-4 w-4 text-slate-400" />
                                </div>
                                <div className="flex items-baseline gap-1">
                                    <span className="font-mono text-2xl sm:text-3xl font-bold text-slate-900">
                                        {result.properties.gravy > 0 ? `+${result.properties.gravy.toFixed(3)}` : result.properties.gravy.toFixed(3)}
                                    </span>
                                </div>
                                <span
                                    className={`inline-block mt-1 text-[10px] font-semibold px-2 py-0.5 rounded-full border ${
                                        result.properties.solubility_label === 'Hydrophilic'
                                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                            : 'bg-orange-50 text-orange-700 border-orange-200'
                                    }`}
                                >
                                    {result.properties.solubility_label}
                                </span>
                            </CardContent>
                        </Card>
                    </div>

                    {/* Titration Curve Card */}
                    <Card className="border border-slate-200/80 shadow-sm bg-white rounded-xl">
                        <CardHeader className="pb-2 px-4 sm:px-6 pt-4">
                            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                                <div>
                                    <CardTitle className="text-sm sm:text-base font-semibold text-slate-900">
                                        Net-Charge Titration Curve
                                    </CardTitle>
                                    <CardDescription className="text-xs text-slate-500">
                                        Shaded band shows low-solubility zone ({result.strategy.unstable_zone[0]}–{result.strategy.unstable_zone[1]} pH).
                                    </CardDescription>
                                </div>
                                <div className="flex items-center gap-3 text-[11px] text-slate-500">
                                    <span className="inline-flex items-center gap-1">
                                        <span className="w-2.5 h-2.5 rounded-sm bg-rose-200 border border-rose-300 inline-block" />
                                        pI ± 0.5 zone
                                    </span>
                                    <span className="inline-flex items-center gap-1">
                                        <span className="w-3 border-t-2 border-dashed border-rose-500 inline-block" />
                                        pI {result.properties.pI.toFixed(2)}
                                    </span>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent className="h-[240px] sm:h-[290px] w-full px-2 sm:px-5 pb-4">
                            <ResponsiveContainer width="100%" height="100%">
                                <LineChart data={result.titration_curve} margin={{ top: 10, right: 18, bottom: 16, left: -10 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                                    <ReferenceArea
                                        x1={result.strategy.unstable_zone[0]}
                                        x2={result.strategy.unstable_zone[1]}
                                        fill="#fecdd3"
                                        fillOpacity={0.35}
                                    />
                                    <XAxis
                                        dataKey="ph"
                                        type="number"
                                        domain={[0, 14]}
                                        allowDataOverflow
                                        ticks={[0, 2, 4, 6, 8, 10, 12, 14]}
                                        tick={{ fontSize: 11, fill: '#475569' }}
                                        label={{ value: 'pH', position: 'insideBottom', offset: -8, fontSize: 11, fill: '#475569' }}
                                    />
                                    <YAxis tick={{ fontSize: 11, fill: '#475569' }} width={46} />
                                    <Tooltip
                                        contentStyle={{
                                            backgroundColor: '#ffffff',
                                            borderRadius: '8px',
                                            border: '1px solid #cbd5e1',
                                            boxShadow: '0 4px 12px rgba(15,23,42,0.08)',
                                            fontSize: '12px',
                                        }}
                                        formatter={(value) => {
                                            const num = typeof value === 'number' ? value : Number(value);
                                            return [Number.isFinite(num) ? num.toFixed(2) : '0.00', 'Net Charge'];
                                        }}
                                        labelFormatter={(label) => `pH ${label}`}
                                    />
                                    <ReferenceLine y={0} stroke="#64748b" strokeWidth={1} />
                                    <ReferenceLine x={result.properties.pI} stroke="#e11d48" strokeDasharray="4 3" strokeWidth={1.5} />
                                    <Line
                                        type="monotone"
                                        dataKey="charge"
                                        stroke="#0f766e"
                                        strokeWidth={2.5}
                                        dot={false}
                                        activeDot={{ r: 5, fill: '#0f766e', stroke: '#ffffff', strokeWidth: 2 }}
                                    />
                                </LineChart>
                            </ResponsiveContainer>
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
};

export default Analyzer;

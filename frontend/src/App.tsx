import { useState, useMemo } from 'react';
import Analyzer, { type AnalysisResult } from './components/Analyzer';
import Purifier, { type UrlOverride } from './components/Purifier';
import { Card, CardContent } from './components/ui/card';
import { FlaskConical, Dna, Github, CheckCircle2, ArrowRight } from 'lucide-react';
import { DocumentationModal } from './components/DocumentationModal';
import { SettingsModal, type LabDefaults } from './components/SettingsModal';

function parseUrlParams(): { presetId: string | null; override: UrlOverride | null } {
    if (typeof window === 'undefined') return { presetId: null, override: null };
    const sp = new URLSearchParams(window.location.search);
    const presetId = sp.get('preset');
    const override: UrlOverride = {};
    if (sp.get('buf')) override.bufferId = sp.get('buf')!;
    if (sp.get('ph')) override.targetPH = Number(sp.get('ph'));
    if (sp.get('vol')) override.volume = Number(sp.get('vol'));
    if (sp.get('conc')) override.concentration = Number(sp.get('conc'));
    if (sp.get('temp')) override.temperature = Number(sp.get('temp'));
    if (sp.get('fplc') === '1') override.fplcMode = true;
    return {
        presetId,
        override: Object.keys(override).length ? override : null,
    };
}

function App() {
    const { presetId: initialPreset, override: urlOverride } = useMemo(() => parseUrlParams(), []);
    const [analysisData, setAnalysisData] = useState<AnalysisResult | null>(null);
    const [defaults, setDefaults] = useState<LabDefaults>({
        temperature: 25,
        mixingMethod: 'smart',
        volume: 500,
    });

    const activeStep = analysisData ? 2 : 1;

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
            <nav className="border-b border-slate-200 bg-white/95 backdrop-blur-md sticky top-0 z-40 print:hidden">
                <div className="max-w-6xl mx-auto px-3 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                        <div className="bg-slate-900 p-1.5 sm:p-2 rounded-lg shrink-0">
                            <FlaskConical className="h-4 w-4 sm:h-5 sm:w-5 text-teal-400" />
                        </div>
                        <div className="flex items-baseline gap-2 min-w-0">
                            <span className="text-base sm:text-lg font-bold tracking-tight text-slate-900">
                                ChemFlow
                            </span>
                            <span className="hidden md:inline-block text-[10px] font-mono uppercase tracking-wider px-1.5 py-0.5 rounded bg-teal-50 text-teal-700 border border-teal-200">
                                Serverless • v1.2
                            </span>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                        <DocumentationModal />
                        <SettingsModal defaults={defaults} onChange={setDefaults} />
                        <a
                            href="https://github.com/krsdntr/chemflow"
                            target="_blank"
                            rel="noreferrer"
                            aria-label="ChemFlow GitHub repository"
                            className="inline-flex items-center justify-center h-9 w-9 rounded-md border border-slate-200 text-slate-600 hover:text-slate-900 hover:bg-slate-50 transition-colors"
                        >
                            <Github className="h-4 w-4" />
                        </a>
                    </div>
                </div>
            </nav>

            <main className="flex-1 max-w-6xl mx-auto px-3 sm:px-6 py-5 sm:py-8 w-full space-y-6 sm:space-y-8">
                <section className="space-y-4 print:hidden">
                    <div className="max-w-2xl">
                        <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                            Protein Buffer Formulation, Made Deterministic
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                            Compute pI, MW, GRAVY, and titration curves locally — then generate counter-ion-safe FPLC Buffer A/B recipes with hydrate salts, liquid acids, and stock-solution pipetting.
                        </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 sm:gap-3">
                        {[
                            { id: 1, title: 'Sequence', sub: 'FASTA / Preset' },
                            { id: 2, title: 'Strategy', sub: 'Counter-Ion Safe' },
                            { id: 3, title: 'Recipe', sub: 'FPLC A+B / PDF' },
                        ].map((step) => {
                            const done = activeStep > step.id;
                            const active = activeStep === step.id || (step.id === 3 && activeStep === 2);
                            return (
                                <div
                                    key={step.id}
                                    className={`flex items-center gap-2 rounded-lg border px-2.5 sm:px-3.5 py-2 transition-colors ${
                                        done
                                            ? 'bg-teal-50/70 border-teal-200 text-teal-900'
                                            : active
                                                ? 'bg-white border-teal-500/70 text-slate-900 shadow-sm'
                                                : 'bg-slate-100/70 border-slate-200 text-slate-400'
                                    }`}
                                >
                                    {done ? (
                                        <CheckCircle2 className="h-4 w-4 text-teal-600 shrink-0" />
                                    ) : (
                                        <span
                                            className={`h-5 w-5 rounded-full text-[11px] font-mono font-bold flex items-center justify-center shrink-0 ${
                                                active ? 'bg-teal-700 text-white' : 'bg-slate-200 text-slate-500'
                                            }`}
                                        >
                                            {step.id}
                                        </span>
                                    )}
                                    <div className="min-w-0 leading-tight">
                                        <span className="block text-[11px] sm:text-xs font-semibold truncate">{step.title}</span>
                                        <span className="hidden sm:block text-[10px] text-slate-500 truncate">{step.sub}</span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </section>

                <section className="space-y-3 print:hidden">
                    <div className="flex items-center gap-2">
                        <Dna className="h-4 w-4 text-teal-700" />
                        <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider text-slate-700">
                            1. Protein Characterization
                        </h2>
                    </div>
                    <Analyzer onAnalysisComplete={setAnalysisData} initialPresetId={initialPreset} />
                </section>

                <section className="space-y-3">
                    <div className="flex items-center gap-2 print:hidden">
                        <FlaskConical className="h-4 w-4 text-teal-700" />
                        <h2 className="text-sm sm:text-base font-bold uppercase tracking-wider text-slate-700">
                            2. Strategy &amp; Buffer Recipe
                        </h2>
                    </div>

                    {analysisData ? (
                        <Purifier
                            strategy={analysisData.strategy}
                            proteinLabel={analysisData.proteinLabel}
                            presetId={analysisData.presetId}
                            defaults={defaults}
                            urlOverride={urlOverride}
                        />
                    ) : (
                        <Card className="border-dashed border-2 border-slate-200 bg-white/60 rounded-xl print:hidden">
                            <CardContent className="py-12 px-4 text-center max-w-md mx-auto">
                                <div className="bg-slate-100 p-3 rounded-full inline-flex mb-3">
                                    <ArrowRight className="h-5 w-5 text-slate-400" />
                                </div>
                                <h3 className="text-sm sm:text-base font-semibold text-slate-800 mb-1">
                                    Select a sample or paste a sequence above
                                </h3>
                                <p className="text-xs sm:text-sm text-slate-500">
                                    Once analyzed, ChemFlow recommends the counter-ion-safe IEX strategy, hydrate salts, stock pipetting volumes, and FPLC Buffer A/B protocol here.
                                </p>
                            </CardContent>
                        </Card>
                    )}
                </section>
            </main>

            <footer className="border-t border-slate-200 bg-white py-5 mt-auto print:hidden">
                <div className="max-w-6xl mx-auto px-3 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
                    <p>
                        &copy; 2026 ChemFlow v1.2 &bull; Deterministic Protein Buffer Formulation &bull; Built by{' '}
                        <span className="font-medium text-slate-700">Krisdiantoro</span>
                    </p>
                    <div className="flex items-center gap-4">
                        <span>MIT License</span>
                        <a
                            href="https://github.com/krsdntr/chemflow"
                            target="_blank"
                            rel="noreferrer"
                            className="hover:text-teal-700 underline underline-offset-2"
                        >
                            Source on GitHub
                        </a>
                    </div>
                </div>
            </footer>
        </div>
    );
}

export default App;

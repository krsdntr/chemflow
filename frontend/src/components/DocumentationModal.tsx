import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from './ui/dialog';
import { Button } from './ui/button';
import { BookOpen } from 'lucide-react';
import buffersData from '../data/buffers.json';

export function DocumentationModal() {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="ghost" size="sm" className="gap-1.5 h-9 px-2.5 sm:px-3 text-slate-600 hover:text-slate-900" aria-label="Documentation">
                    <BookOpen className="h-4 w-4" />
                    <span className="hidden sm:inline">Docs</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="w-[95vw] sm:max-w-3xl max-h-[88vh] p-0 overflow-hidden rounded-xl bg-white">
                <div className="px-4 sm:px-6 pt-5 pb-3 border-b border-slate-100">
                    <DialogHeader>
                        <DialogTitle className="text-lg sm:text-xl font-bold text-slate-900">
                            Scientific Methodology & Reference
                        </DialogTitle>
                        <DialogDescription className="text-xs sm:text-sm text-slate-500">
                            Deterministic equations and buffer parameters used by ChemFlow.
                        </DialogDescription>
                    </DialogHeader>
                </div>

                <div className="max-h-[calc(88vh-96px)] overflow-y-auto px-4 sm:px-6 py-4 space-y-6 text-slate-700 leading-relaxed">
                    <section className="space-y-2.5">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                            <span className="bg-teal-100 text-teal-800 w-6 h-6 rounded-md flex items-center justify-center text-xs font-mono">1</span>
                            Physicochemical Protein Analysis
                        </h3>
                        <div className="space-y-2 text-xs sm:text-sm pl-0 sm:pl-8">
                            <p>
                                <strong>Isoelectric Point (pI):</strong> Solved by bisection (<span className="font-mono">ΔpH &lt; 0.0001</span>) summing partial charges of ionizable groups (N-term, C-term, D, E, H, C, Y, K, R) using the EMBOSS/Biopython pKa dataset.
                            </p>
                            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-[11px] sm:text-xs overflow-x-auto">
                                Q(pH) = Σ [Nᵢ / (1 + 10^(pH − pKaᵢ))] − Σ [Nⱼ / (1 + 10^(pKaⱼ − pH))]
                            </div>
                            <p>
                                <strong>GRAVY Score:</strong> Mean Kyte–Doolittle hydropathy value across all standard amino acids. Negative values indicate hydrophilic proteins; positive values indicate hydrophobic character.
                            </p>
                        </div>
                    </section>

                    <section className="space-y-2.5">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                            <span className="bg-teal-100 text-teal-800 w-6 h-6 rounded-md flex items-center justify-center text-xs font-mono">2</span>
                            Ion-Exchange (IEX) Strategy Rules
                        </h3>
                        <ul className="list-disc list-inside text-xs sm:text-sm space-y-1.5 pl-0 sm:pl-8">
                            <li><strong>Acidic (pI &lt; 6.0):</strong> Anion Exchange (AEX) at <span className="font-mono">pH ≈ pI + 1.0</span> using cationic/zwitterionic counter-ion-safe buffers (<strong>Bis-Tris</strong>, <strong>HEPES</strong>, or <strong>Tris-HCl</strong>).</li>
                            <li><strong>Basic (pI &gt; 8.0):</strong> Cation Exchange (CEX) at <span className="font-mono">pH ≈ pI − 1.0</span> using anionic/zwitterionic buffers (<strong>Citrate</strong>, <strong>Acetate</strong>, <strong>MES</strong>, or <strong>Phosphate</strong>).</li>
                            <li><strong>Counter-Ion Rule:</strong> Never pair negatively charged buffers (e.g., Phosphate) with positive AEX resin, or positively charged buffers (e.g., Tris) with negative CEX resin.</li>
                            <li><strong>Precipitation Zone:</strong> Shaded <span className="font-mono">pI ± 0.5</span> region marks minimum solubility risk.</li>
                        </ul>
                    </section>

                    <section className="space-y-2.5">
                        <h3 className="text-sm sm:text-base font-bold text-slate-900 flex items-center gap-2">
                            <span className="bg-teal-100 text-teal-800 w-6 h-6 rounded-md flex items-center justify-center text-xs font-mono">3</span>
                            Buffer Formulation & Temperature Correction
                        </h3>
                        <div className="space-y-2 text-xs sm:text-sm pl-0 sm:pl-8">
                            <div className="bg-slate-50 p-3 rounded-lg border border-slate-200 font-mono text-[11px] sm:text-xs overflow-x-auto">
                                pKa(T) = pKa(25°C) + (dpKa/dT) × (T − 25) &nbsp;|&nbsp; pH = pKa(T) + log₁₀([Base] / [Acid])
                            </div>
                            <div className="overflow-x-auto rounded-lg border border-slate-200">
                                <table className="w-full text-[11px] sm:text-xs text-left">
                                    <thead className="bg-slate-50 text-slate-600 border-b border-slate-200">
                                        <tr>
                                            <th className="py-2 px-3 font-semibold">Buffer</th>
                                            <th className="py-2 px-2 font-semibold">Charge</th>
                                            <th className="py-2 px-2 font-semibold font-mono">pKa (25°C)</th>
                                            <th className="py-2 px-2 font-semibold font-mono">Range</th>
                                            <th className="py-2 px-2 font-semibold font-mono">dpKa/dT</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100">
                                        {buffersData.map((b) => (
                                            <tr key={b.id}>
                                                <td className="py-2 px-3 font-medium text-slate-800">{b.name}</td>
                                                <td className="py-2 px-2 capitalize text-slate-600">{b.charge_type}</td>
                                                <td className="py-2 px-2 font-mono">{b.pka_25c.toFixed(2)}</td>
                                                <td className="py-2 px-2 font-mono">{b.useful_range[0]}–{b.useful_range[1]}</td>
                                                <td className="py-2 px-2 font-mono">{b.temperature_coeff}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                            <p className="text-[11px] text-slate-500">
                                <strong>Note:</strong> Calculated masses assume ideal dilute behavior. Always verify final pH with a calibrated meter at the intended operating temperature before chromatography.
                            </p>
                        </div>
                    </section>

                    <section className="space-y-2 pt-3 border-t border-slate-100">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">Key References</h3>
                        <ol className="list-decimal list-inside text-xs text-slate-600 space-y-1">
                            <li>Kyte, J., &amp; Doolittle, R. F. (1982). <em>J. Mol. Biol.</em>, 157(1), 105–132.</li>
                            <li>Beynon, R. J., &amp; Easterby, J. S. (1996). <em>Buffer Solutions: The Basics</em>. Oxford University Press.</li>
                            <li>Gasteiger, E., et al. (2005). <em>The Proteomics Protocols Handbook</em>. Humana Press.</li>
                            <li>Mohan, C. (2003). <em>Buffers: A Guide for the Preparation and Use of Buffers in Biological Systems</em>. Calbiochem.</li>
                        </ol>
                    </section>
                </div>
            </DialogContent>
        </Dialog>
    );
}

import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from './ui/dialog';
import { Label } from './ui/label';
import { Button } from './ui/button';
import { Settings } from 'lucide-react';

export interface LabDefaults {
    temperature: number;
    mixingMethod: 'smart' | 'titration';
    volume: number;
}

interface SettingsModalProps {
    defaults: LabDefaults;
    onChange: (next: LabDefaults) => void;
}

export function SettingsModal({ defaults, onChange }: SettingsModalProps) {
    return (
        <Dialog>
            <DialogTrigger asChild>
                <Button variant="outline" size="sm" className="gap-1.5 h-9 px-2.5 sm:px-3" aria-label="Lab Settings">
                    <Settings className="h-4 w-4 text-slate-600" />
                    <span className="hidden sm:inline">Defaults</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="w-[94vw] max-w-[420px] rounded-xl bg-white">
                <DialogHeader>
                    <DialogTitle className="text-slate-900">Laboratory Defaults</DialogTitle>
                    <DialogDescription className="text-slate-500">
                        Set preferred defaults for newly formulated buffers. Changes apply immediately.
                    </DialogDescription>
                </DialogHeader>
                <div className="space-y-4 py-2">
                    <div className="space-y-1.5">
                        <Label htmlFor="default-temp" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Operating Temperature
                        </Label>
                        <select
                            id="default-temp"
                            value={defaults.temperature}
                            onChange={(e) => onChange({ ...defaults, temperature: Number(e.target.value) })}
                            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                        >
                            <option value={4}>4 °C — Cold Room / Chromatography Fridge</option>
                            <option value={20}>20 °C — Controlled Room Temperature</option>
                            <option value={25}>25 °C — Standard Benchtop</option>
                            <option value={37}>37 °C — Physiological / Assay</option>
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="default-method" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Preparation Method
                        </Label>
                        <select
                            id="default-method"
                            value={defaults.mixingMethod}
                            onChange={(e) =>
                                onChange({ ...defaults, mixingMethod: e.target.value as 'smart' | 'titration' })
                            }
                            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                        >
                            <option value="smart">Smart Mix (Gravimetric Acid + Base)</option>
                            <option value="titration">Titration (Base + HCl/NaOH)</option>
                        </select>
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="default-volume" className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Default Volume
                        </Label>
                        <select
                            id="default-volume"
                            value={defaults.volume}
                            onChange={(e) => onChange({ ...defaults, volume: Number(e.target.value) })}
                            className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-teal-600"
                        >
                            <option value={250}>250 mL</option>
                            <option value={500}>500 mL</option>
                            <option value={1000}>1000 mL (1 L)</option>
                        </select>
                    </div>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-400">
                        <span>Units: Metric (SI)</span>
                        <span className="font-mono">v1.2.0 • 100% Client-Side</span>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
    );
}

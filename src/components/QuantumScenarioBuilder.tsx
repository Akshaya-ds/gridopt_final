import React, { useState } from 'react';
import {
  Plus, Trash2, Play, RotateCcw, AlertTriangle, ChevronDown, ChevronUp,
  Sun, Wind, Droplets, Flame, Battery, DollarSign, Zap, Info,
} from 'lucide-react';
import {
  QuantumScenarioPayload, QuantumGeneratorInput, QuantumBatteryInput, QuantumOptResult, SavedScenario
} from '../types';
import { api } from '../lib/api';
import { QuantumResultsPanel } from './QuantumResultsPanel';
import { QuantumVisualization } from './QuantumVisualization';

const DEFAULT_GENERATORS: QuantumGeneratorInput[] = [
  { id: 'G1', name: 'Coal Unit 1', type: 'Coal', minMw: 80, maxMw: 280, cost: 44, startupCost: 2200, co2: 0.82, available: 280 },
  { id: 'G2', name: 'Coal Unit 2', type: 'Coal', minMw: 60, maxMw: 220, cost: 50, startupCost: 1800, co2: 0.82, available: 220 },
  { id: 'G3', name: 'CCGT Gas', type: 'Gas', minMw: 40, maxMw: 260, cost: 66, startupCost: 850, co2: 0.44, available: 260 },
  { id: 'G4', name: 'Gas Peaker 1', type: 'Gas', minMw: 20, maxMw: 180, cost: 82, startupCost: 450, co2: 0.42, available: 180 },
  { id: 'G5', name: 'Gas Peaker 2', type: 'Gas', minMw: 20, maxMw: 140, cost: 94, startupCost: 350, co2: 0.42, available: 140 },
];

const DEFAULT_BATTERY: QuantumBatteryInput = {
  initialEnergy: 300,
  maxCapacity: 600,
  maxChargeMw: 150,
  maxDischargeMw: 150,
};

const GEN_TYPE_COLORS: Record<string, string> = {
  Coal: 'bg-slate-100 border-slate-300 text-slate-800',
  Gas: 'bg-orange-50 border-orange-200 text-orange-900',
  Hydro: 'bg-cyan-50 border-cyan-200 text-cyan-900',
  Nuclear: 'bg-violet-50 border-violet-200 text-violet-900',
  Custom: 'bg-indigo-50 border-indigo-200 text-indigo-900',
};

interface NumberFieldProps {
  label: string; value: number; onChange: (v: number) => void;
  min?: number; max?: number; step?: number; unit?: string; helpText?: string;
}
const NumberField: React.FC<NumberFieldProps> = ({ label, value, onChange, min = 0, max, step = 1, unit, helpText }) => (
  <div>
    <label className="block text-xs font-semibold text-slate-600 mb-1">
      {label} {unit && <span className="text-slate-400 font-normal">({unit})</span>}
    </label>
    <input
      type="number"
      value={value}
      onChange={e => onChange(parseFloat(e.target.value) || 0)}
      min={min}
      max={max}
      step={step}
      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400 transition-all"
    />
    {helpText && <p className="text-[10px] text-slate-400 mt-0.5">{helpText}</p>}
  </div>
);

interface Props {
  savedScenarios: SavedScenario[];
  onScenarioSaved: (s: SavedScenario) => void;
}

export const QuantumScenarioBuilder: React.FC<Props> = ({ savedScenarios, onScenarioSaved }) => {
  // ── Scenario inputs ──────────────────────────────────────────────────────
  const [demandMw, setDemandMw] = useState(800);
  const [solarMw, setSolarMw] = useState(200);
  const [windMw, setWindMw] = useState(150);
  const [hydroMw, setHydroMw] = useState(80);
  const [carbonTax, setCarbonTax] = useState(0);
  const [generators, setGenerators] = useState<QuantumGeneratorInput[]>(DEFAULT_GENERATORS.map(g => ({ ...g })));
  const [battery, setBattery] = useState<QuantumBatteryInput>({ ...DEFAULT_BATTERY });
  const [scenarioName, setScenarioName] = useState('My Scenario');

  // ── UI State ─────────────────────────────────────────────────────────────
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<QuantumOptResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showGenDetails, setShowGenDetails] = useState(true);
  const [activeResultTab, setActiveResultTab] = useState<'results' | 'quantum'>('results');
  const [validationErrors, setValidationErrors] = useState<string[]>([]);

  // ── Validation ───────────────────────────────────────────────────────────
  const validate = (): boolean => {
    const errs: string[] = [];
    if (demandMw <= 0) errs.push('Electricity demand must be greater than 0 MW.');
    if (solarMw < 0) errs.push('Solar availability cannot be negative.');
    if (windMw < 0) errs.push('Wind availability cannot be negative.');
    if (hydroMw < 0) errs.push('Hydro availability cannot be negative.');
    if (battery.initialEnergy < 0) errs.push('Battery initial energy cannot be negative.');
    if (battery.maxCapacity <= 0) errs.push('Battery max capacity must be > 0.');
    if (battery.initialEnergy > battery.maxCapacity) errs.push('Battery initial energy cannot exceed max capacity.');
    for (const g of generators) {
      if (g.maxMw < g.minMw) errs.push(`Generator ${g.name}: max MW must be ≥ min MW.`);
      if (g.available < 0) errs.push(`Generator ${g.name}: available capacity cannot be negative.`);
      if (g.cost < 0) errs.push(`Generator ${g.name}: cost cannot be negative.`);
    }
    setValidationErrors(errs);
    return errs.length === 0;
  };

  // ── Run Scenario ─────────────────────────────────────────────────────────
  const handleRun = async () => {
    if (!validate()) return;
    setIsLoading(true);
    setError(null);
    setResult(null);

    const payload: QuantumScenarioPayload = {
      demandMw,
      solarMw,
      windMw,
      hydroMw,
      generators,
      battery,
      carbonTax,
    };

    try {
      const res = await api.runQuantumOptimization(payload);
      setResult(res);
      setActiveResultTab('results');
    } catch (err: any) {
      setError(err.message || 'Quantum optimization failed. Please check inputs and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // ── Save Scenario ─────────────────────────────────────────────────────────
  const handleSave = () => {
    if (!result) return;
    const saved: SavedScenario = {
      id: `sc_${Date.now()}`,
      name: scenarioName || `Scenario ${savedScenarios.length + 1}`,
      timestamp: Date.now(),
      payload: { demandMw, solarMw, windMw, hydroMw, generators, battery, carbonTax },
      result,
    };
    onScenarioSaved(saved);
  };

  // ── Generator helpers ────────────────────────────────────────────────────
  const addGenerator = () => {
    setGenerators(prev => [...prev, {
      id: `G${prev.length + 1}`,
      name: `Generator ${prev.length + 1}`,
      type: 'Custom',
      minMw: 20, maxMw: 100, cost: 70, startupCost: 500, co2: 0.5, available: 100,
    }]);
  };

  const removeGenerator = (idx: number) => setGenerators(prev => prev.filter((_, i) => i !== idx));

  const updateGen = (idx: number, field: keyof QuantumGeneratorInput, val: any) => {
    setGenerators(prev => prev.map((g, i) => i === idx ? { ...g, [field]: val } : g));
  };

  const handleReset = () => {
    setDemandMw(800); setSolarMw(200); setWindMw(150); setHydroMw(80);
    setCarbonTax(0);
    setGenerators(DEFAULT_GENERATORS.map(g => ({ ...g })));
    setBattery({ ...DEFAULT_BATTERY });
    setResult(null); setError(null); setValidationErrors([]);
    setScenarioName('My Scenario');
  };

  const applyPreset = (preset: string) => {
    if (preset === 'high-demand') {
      setDemandMw(1200); setSolarMw(100); setWindMw(80); setHydroMw(60);
      setBattery({ ...DEFAULT_BATTERY, initialEnergy: 100 });
    } else if (preset === 'low-renewable') {
      setDemandMw(900); setSolarMw(30); setWindMw(40); setHydroMw(50);
      setBattery({ ...DEFAULT_BATTERY, initialEnergy: 60 });
    } else if (preset === 'high-renewable') {
      setDemandMw(600); setSolarMw(500); setWindMw(400); setHydroMw(100);
      setBattery({ ...DEFAULT_BATTERY, initialEnergy: 500, maxCapacity: 1000 });
    } else if (preset === 'battery-depletion') {
      setDemandMw(1100); setSolarMw(50); setWindMw(80); setHydroMw(40);
      setBattery({ initialEnergy: 20, maxCapacity: 600, maxChargeMw: 150, maxDischargeMw: 150 });
    }
    setResult(null); setError(null); setValidationErrors([]);
  };

  const totalRenewable = solarMw + windMw + hydroMw;
  const renewableCoverage = Math.min(100, Math.round((totalRenewable / Math.max(demandMw, 1)) * 100));
  const thermalCapacity = generators.reduce((s, g) => s + g.available, 0);

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="bg-gradient-to-br from-blue-50 via-indigo-50 to-purple-50 rounded-3xl border border-indigo-100 p-6">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white text-indigo-700 shadow-sm border border-indigo-100">
                ⚛ Quantum-Enhanced
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white text-blue-700 shadow-sm border border-blue-100">
                QAOA · QUBO · Ising
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">What-If Scenario Builder</h2>
            <p className="text-xs text-slate-600 max-w-xl">
              Define your energy scenario. QAOA runs on Qiskit Statevector (exact quantum simulation) to find the optimal generator commitment.
            </p>
          </div>
          {/* Quick presets */}
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'high-demand', label: '⚡ High Demand', color: 'amber' },
              { key: 'low-renewable', label: '☁ Low Renewable', color: 'slate' },
              { key: 'high-renewable', label: '🌱 Green Surge', color: 'emerald' },
              { key: 'battery-depletion', label: '🔋 Battery Stress', color: 'red' },
            ].map(p => (
              <button key={p.key} onClick={() => applyPreset(p.key)}
                className="px-3 py-1.5 text-xs font-bold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 hover:border-slate-300 transition-all shadow-sm">
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* ── Inputs Grid ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Demand & Renewables */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
            <Zap className="w-4 h-4 text-blue-600" /> Demand & Renewable Availability
          </h3>
          <NumberField label="Electricity Demand" value={demandMw} onChange={setDemandMw} min={1} max={5000} unit="MW"
            helpText="Total power demand for this scenario" />
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Sun className="w-3 h-3 text-amber-500" /> Solar <span className="text-slate-400 font-normal">(MW)</span>
              </label>
              <input type="number" value={solarMw} onChange={e => setSolarMw(parseFloat(e.target.value) || 0)}
                min={0} className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500/30 focus:border-amber-400 transition-all" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Wind className="w-3 h-3 text-sky-500" /> Wind <span className="text-slate-400 font-normal">(MW)</span>
              </label>
              <input type="number" value={windMw} onChange={e => setWindMw(parseFloat(e.target.value) || 0)}
                min={0} className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500/30 focus:border-sky-400 transition-all" />
            </div>
            <div>
              <label className="text-xs font-semibold text-slate-600 mb-1 flex items-center gap-1">
                <Droplets className="w-3 h-3 text-cyan-600" /> Hydro <span className="text-slate-400 font-normal">(MW)</span>
              </label>
              <input type="number" value={hydroMw} onChange={e => setHydroMw(parseFloat(e.target.value) || 0)}
                min={0} className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-cyan-500/30 focus:border-cyan-400 transition-all" />
            </div>
          </div>
          {/* Renewable coverage bar */}
          <div className="bg-slate-50 rounded-2xl p-3 border border-slate-100">
            <div className="flex justify-between text-xs font-semibold mb-1.5">
              <span className="text-slate-600">Renewable Coverage</span>
              <span className={renewableCoverage >= 100 ? 'text-emerald-600' : 'text-blue-600'}>
                {totalRenewable.toFixed(0)} / {demandMw} MW ({renewableCoverage}%)
              </span>
            </div>
            <div className="h-2 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${renewableCoverage >= 100 ? 'bg-emerald-500' : 'bg-blue-500'}`}
                style={{ width: `${Math.min(100, renewableCoverage)}%` }}
              />
            </div>
            <p className="text-[10px] text-slate-500 mt-1">
              Thermal generators need to cover: <strong>{Math.max(0, demandMw - totalRenewable).toFixed(0)} MW</strong>
            </p>
          </div>
          <NumberField label="Carbon Tax" value={carbonTax} onChange={setCarbonTax} min={0} max={500} unit="$/tCO₂"
            helpText="Increases the effective cost of high-emission generators" />
        </div>

        {/* Battery */}
        <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6 space-y-4">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2 pb-2 border-b border-slate-100">
            <Battery className="w-4 h-4 text-teal-600" /> Battery Storage (BESS)
          </h3>
          <div className="grid grid-cols-2 gap-4">
            <NumberField label="Initial Energy" value={battery.initialEnergy}
              onChange={v => setBattery(b => ({ ...b, initialEnergy: v }))} unit="MWh" min={0} />
            <NumberField label="Max Capacity" value={battery.maxCapacity}
              onChange={v => setBattery(b => ({ ...b, maxCapacity: v }))} unit="MWh" min={1} />
            <NumberField label="Max Charge Power" value={battery.maxChargeMw}
              onChange={v => setBattery(b => ({ ...b, maxChargeMw: v }))} unit="MW" min={0} />
            <NumberField label="Max Discharge Power" value={battery.maxDischargeMw}
              onChange={v => setBattery(b => ({ ...b, maxDischargeMw: v }))} unit="MW" min={0} />
          </div>
          {/* SOC visualization */}
          <div className="bg-teal-50 rounded-2xl p-3 border border-teal-100">
            <div className="flex justify-between text-xs font-semibold mb-1.5 text-teal-800">
              <span>State of Charge</span>
              <span>{battery.maxCapacity > 0 ? Math.round((battery.initialEnergy / battery.maxCapacity) * 100) : 0}%</span>
            </div>
            <div className="h-3 bg-teal-100 rounded-full overflow-hidden border border-teal-200">
              <div
                className="h-full bg-gradient-to-r from-teal-400 to-teal-600 rounded-full transition-all"
                style={{ width: `${battery.maxCapacity > 0 ? Math.min(100, (battery.initialEnergy / battery.maxCapacity) * 100) : 0}%` }}
              />
            </div>
            <p className="text-[10px] text-teal-700 mt-1">
              {battery.initialEnergy.toFixed(0)} MWh stored of {battery.maxCapacity.toFixed(0)} MWh capacity
            </p>
          </div>
        </div>
      </div>

      {/* ── Generators ── */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm p-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 mb-4">
          <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
            <Flame className="w-4 h-4 text-orange-500" />
            Thermal Generators ({generators.length})
            <span className="text-xs font-normal text-slate-500 ml-1">Total capacity: {thermalCapacity} MW available</span>
          </h3>
          <div className="flex items-center gap-2">
            <button onClick={() => setShowGenDetails(!showGenDetails)}
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 flex items-center gap-1 transition-colors">
              {showGenDetails ? <><ChevronUp className="w-3.5 h-3.5" /> Collapse</> : <><ChevronDown className="w-3.5 h-3.5" /> Expand</>}
            </button>
            <button onClick={addGenerator}
              className="flex items-center gap-1 px-3 py-1.5 text-xs font-bold bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors shadow-sm">
              <Plus className="w-3.5 h-3.5" /> Add Generator
            </button>
          </div>
        </div>

        {showGenDetails && (
          <div className="space-y-4">
            {generators.map((gen, idx) => (
              <div key={idx} className={`rounded-2xl border p-4 ${GEN_TYPE_COLORS[gen.type] || GEN_TYPE_COLORS.Custom}`}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold px-2 py-0.5 rounded-lg bg-white/70 border border-current/20">
                      {gen.id}
                    </span>
                    <input
                      value={gen.name}
                      onChange={e => updateGen(idx, 'name', e.target.value)}
                      className="text-sm font-bold bg-transparent border-b border-current/20 focus:outline-none focus:border-current/60 w-40 transition-colors"
                    />
                    <select
                      value={gen.type}
                      onChange={e => updateGen(idx, 'type', e.target.value)}
                      className="text-xs font-semibold bg-white/70 border border-current/20 rounded-lg px-2 py-1 focus:outline-none"
                    >
                      {['Coal', 'Gas', 'Hydro', 'Nuclear', 'Custom'].map(t => (
                        <option key={t}>{t}</option>
                      ))}
                    </select>
                  </div>
                  <button onClick={() => removeGenerator(idx)}
                    className="p-1.5 rounded-lg bg-white/60 text-red-500 hover:bg-red-50 hover:text-red-700 transition-colors">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                  <div>
                    <label className="text-[10px] font-bold text-current/70 uppercase tracking-wide">Available (MW)</label>
                    <input type="number" value={gen.available} min={0} max={gen.maxMw}
                      onChange={e => updateGen(idx, 'available', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white/80 border border-current/20 rounded-lg mt-0.5 focus:outline-none focus:ring-1 focus:ring-current/30" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-current/70 uppercase tracking-wide">Min MW</label>
                    <input type="number" value={gen.minMw} min={0}
                      onChange={e => updateGen(idx, 'minMw', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white/80 border border-current/20 rounded-lg mt-0.5 focus:outline-none focus:ring-1 focus:ring-current/30" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-current/70 uppercase tracking-wide">Max MW</label>
                    <input type="number" value={gen.maxMw} min={1}
                      onChange={e => updateGen(idx, 'maxMw', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white/80 border border-current/20 rounded-lg mt-0.5 focus:outline-none focus:ring-1 focus:ring-current/30" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-current/70 uppercase tracking-wide">Cost ($/MWh)</label>
                    <input type="number" value={gen.cost} min={0}
                      onChange={e => updateGen(idx, 'cost', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white/80 border border-current/20 rounded-lg mt-0.5 focus:outline-none focus:ring-1 focus:ring-current/30" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-current/70 uppercase tracking-wide">Startup ($)</label>
                    <input type="number" value={gen.startupCost} min={0}
                      onChange={e => updateGen(idx, 'startupCost', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white/80 border border-current/20 rounded-lg mt-0.5 focus:outline-none focus:ring-1 focus:ring-current/30" />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-current/70 uppercase tracking-wide">CO₂ (t/MWh)</label>
                    <input type="number" value={gen.co2} min={0} step={0.01}
                      onChange={e => updateGen(idx, 'co2', parseFloat(e.target.value) || 0)}
                      className="w-full px-2 py-1.5 text-xs font-mono bg-white/80 border border-current/20 rounded-lg mt-0.5 focus:outline-none focus:ring-1 focus:ring-current/30" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Validation Errors ── */}
      {validationErrors.length > 0 && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-4 h-4 text-red-600" />
            <span className="text-sm font-bold text-red-800">Please fix these inputs:</span>
          </div>
          <ul className="space-y-0.5">
            {validationErrors.map((e, i) => (
              <li key={i} className="text-xs text-red-700">• {e}</li>
            ))}
          </ul>
        </div>
      )}

      {/* ── Run & Save Buttons ── */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <input
          value={scenarioName}
          onChange={e => setScenarioName(e.target.value)}
          placeholder="Scenario name…"
          className="flex-1 px-4 py-2.5 text-sm bg-white border border-slate-200 rounded-2xl focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
        />
        <button onClick={handleReset}
          className="flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-slate-600 bg-white border border-slate-200 rounded-2xl hover:bg-slate-50 transition-colors shadow-sm">
          <RotateCcw className="w-4 h-4" /> Reset
        </button>
        <button onClick={handleRun} disabled={isLoading}
          className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-8 py-2.5 text-sm font-bold text-white bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 rounded-2xl transition-all shadow-md hover:shadow-lg disabled:opacity-50 disabled:cursor-not-allowed">
          {isLoading ? (
            <><div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              <span>Running QAOA…</span></>
          ) : (
            <><Play className="w-4 h-4 fill-white" /><span>Run Quantum Scenario</span></>
          )}
        </button>
      </div>

      {/* ── Quantum info note ── */}
      {!isLoading && !result && (
        <div className="bg-indigo-50 border border-indigo-100 rounded-2xl p-4 flex items-start gap-3">
          <Info className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
          <p className="text-xs text-indigo-700">
            <strong>Genuine Quantum Simulation:</strong> This system uses Qiskit's Statevector simulator to run real QAOA circuits.
            Up to {10} thermal generators (qubits) are supported for exact quantum simulation (2^n amplitude vectors).
            Larger fleets fall back to classical merit-order with a clear label.
          </p>
        </div>
      )}

      {/* ── Error ── */}
      {error && (
        <div className="bg-red-50 border border-red-200 rounded-2xl p-4 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold text-red-800">Optimization Failed</p>
            <p className="text-xs text-red-700 mt-1">{error}</p>
          </div>
        </div>
      )}

      {/* ── Results ── */}
      {result && (
        <div className="space-y-4">
          {/* Tab switcher */}
          <div className="flex items-center gap-2 bg-slate-100 p-1 rounded-2xl w-fit">
            {[
              { id: 'results' as const, label: '📊 Optimization Results' },
              { id: 'quantum' as const, label: '⚛ Quantum Details' },
            ].map(tab => (
              <button key={tab.id}
                onClick={() => setActiveResultTab(tab.id)}
                className={`px-4 py-2 text-xs font-bold rounded-xl transition-all ${activeResultTab === tab.id
                    ? 'bg-white text-blue-700 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                  }`}>
                {tab.label}
              </button>
            ))}
          </div>

          {activeResultTab === 'results' && (
            <QuantumResultsPanel result={result} onSave={handleSave} scenarioName={scenarioName} />
          )}
          {activeResultTab === 'quantum' && (
            <QuantumVisualization result={result} />
          )}
        </div>
      )}
    </div>
  );
};

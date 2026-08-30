import React, { useState } from 'react';
import {
  Sliders,
  Play,
  RotateCcw,
  Sparkles,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  Leaf,
  DollarSign,
  Battery,
  Flame,
  CheckCircle2,
  HelpCircle,
  Sun,
  Wind,
  Zap,
} from 'lucide-react';
import {
  SimulationParams,
  SimulationComparison,
  GeneratorConfig,
  BatteryConfig,
} from '../types';
import { api } from '../lib/api';
import { GenerationDispatchChart } from './EnergyCharts';

interface SimulatorViewProps {
  generators: GeneratorConfig[];
  battery: BatteryConfig;
}

export const SimulatorView: React.FC<SimulatorViewProps> = ({ generators, battery }) => {
  // Scenario Input Parameters
  const [demandPct, setDemandPct] = useState<number>(100);
  const [solarPct, setSolarPct] = useState<number>(100);
  const [windPct, setWindPct] = useState<number>(100);
  const [batteryCapScale, setBatteryCapScale] = useState<number>(1.0);
  const [disabledGens, setDisabledGens] = useState<string[]>([]);
  const [carbonTax, setCarbonTax] = useState<number>(0);
  const [activePreset, setActivePreset] = useState<string>('custom');

  // Simulation State
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [simulationResult, setSimulationResult] = useState<SimulationComparison | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showChart, setShowChart] = useState<boolean>(false);

  // Run Simulation on backend
  const handleRunSimulation = async (customParams?: SimulationParams) => {
    setIsLoading(true);
    setErrorMsg(null);

    const params: SimulationParams = customParams || {
      demandModifier: demandPct / 100,
      solarModifier: solarPct / 100,
      windModifier: windPct / 100,
      hydroModifier: 1.0,
      batteryCapacityModifier: batteryCapScale,
      disabledGenerators: disabledGens,
      carbonTaxPerTon: carbonTax,
    };

    try {
      const res = await api.runSimulation(params);
      setSimulationResult(res);
    } catch (err: any) {
      setErrorMsg('Simulation could not be completed. Please check your scenario inputs and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  // Toggle generator outage
  const toggleGenOutage = (genId: string) => {
    setActivePreset('custom');
    setDisabledGens(prev =>
      prev.includes(genId) ? prev.filter(id => id !== genId) : [...prev, genId]
    );
  };

  // Reset to Baseline
  const handleReset = () => {
    setDemandPct(100);
    setSolarPct(100);
    setWindPct(100);
    setBatteryCapScale(1.0);
    setDisabledGens([]);
    setCarbonTax(0);
    setActivePreset('custom');
    setSimulationResult(null);
  };

  // Preset Scenarios
  const applyPreset = (name: string) => {
    setActivePreset(name);
    let d = 100;
    let s = 100;
    let w = 100;
    let b = 1.0;
    let out: string[] = [];
    let cTax = 0;

    if (name === 'heatwave') {
      d = 120; // +20% demand
      s = 125; // +25% solar
      w = 70;  // -30% wind
      b = 1.0;
      out = [];
      cTax = 0;
    } else if (name === 'coal-outage') {
      d = 105;
      s = 100;
      w = 100;
      b = 1.0;
      out = ['G1']; // Coal Unit 1 offline
      cTax = 0;
    } else if (name === 'clean-push') {
      d = 95;
      s = 150; // +50% solar
      w = 150; // +50% wind
      b = 2.0; // 1200 MWh battery
      out = [];
      cTax = 35; // $35/ton carbon price
    } else if (name === 'zero-battery') {
      d = 100;
      s = 100;
      w = 100;
      b = 0.0; // No BESS
      out = [];
      cTax = 0;
    }

    setDemandPct(d);
    setSolarPct(s);
    setWindPct(w);
    setBatteryCapScale(b);
    setDisabledGens(out);
    setCarbonTax(cTax);

    handleRunSimulation({
      demandModifier: d / 100,
      solarModifier: s / 100,
      windModifier: w / 100,
      hydroModifier: 1.0,
      batteryCapacityModifier: b,
      disabledGenerators: out,
      carbonTaxPerTon: cTax,
    });
  };

  return (
    <div className="space-y-6">
      {/* Friendly Light Header */}
      <div className="bg-gradient-to-r from-purple-50/70 via-indigo-50/40 to-blue-50/70 rounded-3xl border border-indigo-100/80 p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white text-indigo-700 shadow-2xs border border-indigo-100">
                🧪 What-If Laboratory
              </span>
              <span className="text-xs font-semibold text-slate-500">Live Simulator</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Grid Scenario & Stress Simulator
            </h2>
            <p className="text-xs text-slate-600 max-w-xl">
              Simulate heatwaves, sudden generator trips, or expanding solar and battery fleets with instant re-optimization.
            </p>
          </div>

          {/* Quick Preset Buttons */}
          <div className="flex flex-wrap items-center gap-2 bg-white/90 p-2 rounded-2xl border border-slate-200/60 shadow-2xs">
            <button
              onClick={() => applyPreset('heatwave')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all ${
                activePreset === 'heatwave'
                  ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
                  : 'bg-amber-50 text-amber-900 border-amber-200/80 hover:bg-amber-100'
              }`}
            >
              🔥 Heatwave (+20%)
            </button>
            <button
              onClick={() => applyPreset('coal-outage')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all ${
                activePreset === 'coal-outage'
                  ? 'bg-red-500 text-white border-red-600 shadow-xs'
                  : 'bg-red-50 text-red-900 border-red-200/80 hover:bg-red-100'
              }`}
            >
              ⚠️ Coal Unit Outage
            </button>
            <button
              onClick={() => applyPreset('clean-push')}
              className={`px-3 py-1.5 text-xs font-bold rounded-xl border transition-all ${
                activePreset === 'clean-push'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                  : 'bg-emerald-50 text-emerald-900 border-emerald-200/80 hover:bg-emerald-100'
              }`}
            >
              🌱 Green Surge (2x BESS)
            </button>
          </div>
        </div>
      </div>

      {/* Simulator Control Panel */}
      <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-6">
        <h3 className="font-bold text-slate-900 text-sm mb-4 pb-3 border-b border-slate-100/80 flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-blue-600" />
            Adjust Scenario Sliders
          </span>
          <span className="text-xs text-slate-500 font-medium">Fine-tune power inputs & fleet status</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Slider 1: Demand Multiplier */}
          <div className="space-y-1.5 bg-blue-50/50 p-4 rounded-2xl border border-blue-100/80">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-blue-900">Demand Level</span>
              <span className="font-mono font-extrabold text-blue-700 bg-white px-2 py-0.5 rounded-lg border border-blue-200/80">
                {demandPct}%
              </span>
            </div>
            <input
              type="range"
              min="70"
              max="140"
              step="5"
              value={demandPct}
              onChange={(e) => {
                setActivePreset('custom');
                setDemandPct(parseInt(e.target.value, 10));
              }}
              className="w-full h-2 bg-blue-200/80 rounded-lg appearance-none cursor-pointer accent-blue-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-medium">
              <span>70% Low</span>
              <span>100% Normal</span>
              <span>140% Peak</span>
            </div>
          </div>

          {/* Slider 2: Solar Multiplier */}
          <div className="space-y-1.5 bg-amber-50/50 p-4 rounded-2xl border border-amber-100/80">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-amber-900">Solar Resource</span>
              <span className="font-mono font-extrabold text-amber-700 bg-white px-2 py-0.5 rounded-lg border border-amber-200/80">
                {solarPct}%
              </span>
            </div>
            <input
              type="range"
              min="30"
              max="200"
              step="10"
              value={solarPct}
              onChange={(e) => {
                setActivePreset('custom');
                setSolarPct(parseInt(e.target.value, 10));
              }}
              className="w-full h-2 bg-amber-200/80 rounded-lg appearance-none cursor-pointer accent-amber-500"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-medium">
              <span>Cloudy</span>
              <span>100% Clear</span>
              <span>200% High</span>
            </div>
          </div>

          {/* Slider 3: Wind Multiplier */}
          <div className="space-y-1.5 bg-sky-50/50 p-4 rounded-2xl border border-sky-100/80">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-sky-900">Wind Resource</span>
              <span className="font-mono font-extrabold text-sky-700 bg-white px-2 py-0.5 rounded-lg border border-sky-200/80">
                {windPct}%
              </span>
            </div>
            <input
              type="range"
              min="20"
              max="200"
              step="10"
              value={windPct}
              onChange={(e) => {
                setActivePreset('custom');
                setWindPct(parseInt(e.target.value, 10));
              }}
              className="w-full h-2 bg-sky-200/80 rounded-lg appearance-none cursor-pointer accent-sky-500"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-medium">
              <span>Calm</span>
              <span>100% Avg</span>
              <span>200% Gale</span>
            </div>
          </div>

          {/* Slider 4: Battery Storage Scale */}
          <div className="space-y-1.5 bg-teal-50/50 p-4 rounded-2xl border border-teal-100/80">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-teal-900">Battery Capacity</span>
              <span className="font-mono font-extrabold text-teal-700 bg-white px-2 py-0.5 rounded-lg border border-teal-200/80">
                {Math.round(battery.capacity * batteryCapScale)} MWh
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="2.5"
              step="0.25"
              value={batteryCapScale}
              onChange={(e) => {
                setActivePreset('custom');
                setBatteryCapScale(parseFloat(e.target.value));
              }}
              className="w-full h-2 bg-teal-200/80 rounded-lg appearance-none cursor-pointer accent-teal-600"
            />
            <div className="flex justify-between text-[10px] text-slate-500 font-medium">
              <span>0 MWh</span>
              <span>600 MWh</span>
              <span>1500 MWh</span>
            </div>
          </div>
        </div>

        {/* Generator Outage Toggles & Run Simulation Button */}
        <div className="mt-5 pt-4 border-t border-slate-100/80 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-slate-700 mr-1">Fleet Availability:</span>
            {generators.map((gen) => {
              const isTripped = disabledGens.includes(gen.id);
              return (
                <button
                  key={gen.id}
                  onClick={() => toggleGenOutage(gen.id)}
                  className={`px-3 py-1.5 rounded-xl border font-bold text-xs transition-all ${
                    isTripped
                      ? 'bg-red-100 text-red-800 border-red-300 line-through'
                      : 'bg-[#FAF8F5] text-slate-800 border-slate-200/60 hover:bg-[#F5F2EC]'
                  }`}
                  title={isTripped ? 'Click to restore generator' : 'Click to force outage'}
                >
                  {gen.id} {isTripped ? '(OFFLINE)' : '(ONLINE)'}
                </button>
              );
            })}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 self-stretch md:self-auto">
            <button
              onClick={handleReset}
              className="flex items-center gap-1 px-3.5 py-2.5 text-xs font-bold text-slate-600 bg-[#FAF8F5] hover:bg-[#F5F2EC] border border-slate-200/60 rounded-2xl transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
            <button
              onClick={() => handleRunSimulation()}
              disabled={isLoading}
              className="flex-1 md:flex-none flex items-center justify-center gap-2 px-6 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-2xl transition-all shadow-md hover:shadow-lg disabled:opacity-50"
            >
              {isLoading ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>Optimizing Grid...</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white" />
                  <span>Run Scenario</span>
                </>
              )}
            </button>
          </div>
        </div>

        {errorMsg && (
          <div className="mt-3 p-3 rounded-2xl bg-red-50 border border-red-200/80 text-xs text-red-700 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}
      </div>

      {/* LIGHT & SIMPLE SCENARIO IMPACT RESULTS (NO GRAPH OVERLOAD) */}
      {simulationResult && (
        <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-6 space-y-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-100/80">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-700 shadow-2xs">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">
                  Scenario Impact Summary
                </h3>
                <span className="text-xs text-slate-500">Comparing your custom scenario against baseline operations</span>
              </div>
            </div>

            <button
              onClick={() => setShowChart(!showChart)}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold bg-[#FAF8F5] text-slate-700 hover:bg-[#F5F2EC] border border-slate-200/60 transition-colors"
            >
              {showChart ? 'Hide Generation Curve' : 'View Generation Curve'}
            </button>
          </div>

          {/* 4 Lightly Colorful Delta Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* Cost Impact */}
            <div
              className={`p-4 rounded-2xl border ${
                simulationResult.delta.costDeltaAbsolute <= 0
                  ? 'bg-emerald-50/60 border-emerald-200/80 text-emerald-950'
                  : 'bg-amber-50/60 border-amber-200/80 text-amber-950'
              }`}
            >
              <span className="text-xs font-bold block mb-1">Operating Cost Impact</span>
              <span className="text-xl font-extrabold font-mono block">
                {simulationResult.delta.costDeltaAbsolute > 0 ? '+' : ''}
                ${simulationResult.delta.costDeltaAbsolute.toLocaleString()}
              </span>
              <span className="text-[11px] font-semibold block mt-1">
                {simulationResult.delta.costDeltaPercent > 0 ? '+' : ''}
                {simulationResult.delta.costDeltaPercent}% vs baseline
              </span>
            </div>

            {/* Emissions Impact */}
            <div
              className={`p-4 rounded-2xl border ${
                simulationResult.delta.emissionsDeltaAbsolute <= 0
                  ? 'bg-emerald-50/60 border-emerald-200/80 text-emerald-950'
                  : 'bg-rose-50/60 border-rose-200/80 text-rose-950'
              }`}
            >
              <span className="text-xs font-bold block mb-1">CO2 Emissions Impact</span>
              <span className="text-xl font-extrabold font-mono block">
                {simulationResult.delta.emissionsDeltaAbsolute > 0 ? '+' : ''}
                {simulationResult.delta.emissionsDeltaAbsolute} Tons
              </span>
              <span className="text-[11px] font-semibold block mt-1">
                {simulationResult.delta.emissionsDeltaPercent > 0 ? '+' : ''}
                {simulationResult.delta.emissionsDeltaPercent}% vs baseline
              </span>
            </div>

            {/* Clean Share */}
            <div className="p-4 rounded-2xl border bg-blue-50/60 border-blue-200/80 text-blue-950">
              <span className="text-xs font-bold block mb-1">Clean Energy Share</span>
              <span className="text-xl font-extrabold font-mono block">
                {simulationResult.scenarioSummary.renewableSharePercent}%
              </span>
              <span className="text-[11px] font-semibold text-blue-800 block mt-1">
                {simulationResult.delta.renewableShareDeltaPercent > 0 ? '+' : ''}
                {simulationResult.delta.renewableShareDeltaPercent}% change
              </span>
            </div>

            {/* Reliability */}
            <div className="p-4 rounded-2xl border bg-teal-50/60 border-teal-200/80 text-teal-950">
              <span className="text-xs font-bold block mb-1">Grid Reliability</span>
              <span className="text-xl font-extrabold font-mono block">
                {simulationResult.scenarioSummary.gridReliabilityScore}%
              </span>
              <span className="text-[11px] font-semibold text-teal-800 block mt-1">
                100% Demand Served
              </span>
            </div>
          </div>

          {/* Optional Single Scenario Dispatch Chart (if toggled) */}
          {showChart && (
            <div className="pt-3 border-t border-slate-100/80">
              <h4 className="font-bold text-slate-800 text-sm mb-2">Scenario 24-Hour Dispatch Profile</h4>
              <GenerationDispatchChart
                dispatch={simulationResult.scenarioDispatch}
                generators={generators}
                height={260}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
};

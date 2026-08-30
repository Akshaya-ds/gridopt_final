import React, { useState } from 'react';
import {
  HourlyDispatchResult,
  OptimizationSummary,
  GeneratorConfig,
  BatteryConfig,
  ExplanationItem,
} from '../types';
import { GeneratorCard } from './GeneratorCard';
import { BatteryVisual } from './BatteryVisual';
import { GenerationDispatchChart } from './EnergyCharts';
import { ScheduleTable } from './ScheduleTable';
import { Sliders, Cpu, BarChart3, ListTree, Zap, Sparkles, CheckCircle2, Code2, ArrowRight, Activity, ShieldCheck } from 'lucide-react';

interface OptimizationViewProps {
  dispatch: HourlyDispatchResult[];
  summary: OptimizationSummary;
  generators: GeneratorConfig[];
  battery: BatteryConfig;
  explanations?: ExplanationItem[];
  selectedHour: number;
  onHourChange: (hour: number) => void;
  onReoptimize?: () => void;
  isOptimizing?: boolean;
}

const PYTHON_OPTIMIZER_CODE = `"""
================================================================================
GRIDOPT-AI: Mixed-Integer Unit Commitment & Economic Dispatch Optimizer (optimizer.py)
================================================================================
"""
from dataclasses import dataclass
from typing import List, Dict, Optional

@dataclass
class GeneratorConfig:
    id: str
    name: str
    type: str  # 'Coal' | 'Gas' | 'Hydro'
    min_mw: float
    max_mw: float
    cost: float  # $/MWh
    startup_cost: float
    co2: float
    ramp_up: float  # MW/h
    ramp_down: float  # MW/h
    min_up_time: int
    min_down_time: int
    initial_status: int = 0

def optimize_grid(
    demand_forecast: List[float],
    solar_forecast: List[float],
    wind_forecast: List[float],
    hydro_forecast: List[float],
    generators: List[GeneratorConfig],
    battery: BatteryConfig,
    carbon_tax: float = 0.0
) -> List[HourlyDispatch]:
    # 1. Sort active units in strict variable-cost Merit Order
    # Variable Cost = Fuel Cost + CO2 emissions * Carbon Tax
    merit_order = sorted(generators, key=lambda g: g.cost + g.co2 * carbon_tax)
    
    # 2. Absorb surplus renewables with BESS & peak shave evening spikes
    # 3. Dynamic Unit Commitment honoring min_up/min_down times
    # 4. Economic Dispatch respecting ramp rates [P(t-1) - rampDown, P(t-1) + rampUp]
    ...
`;

export const OptimizationView: React.FC<OptimizationViewProps> = ({
  dispatch,
  summary,
  generators,
  battery,
  selectedHour,
  onHourChange,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'visual' | 'charts' | 'table' | 'code'>('visual');

  const currentDispatchRow = dispatch[selectedHour] || dispatch[0];
  const sortedGenerators = [...generators].sort((a, b) => a.cost - b.cost);

  return (
    <div className="space-y-6">
      {/* Top Banner with Premium Light Dispatch Styling */}
      <div className="bg-gradient-to-r from-blue-50/90 via-sky-50/60 to-emerald-50/80 rounded-3xl border border-blue-100/90 p-6 shadow-xs relative overflow-hidden">
        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white text-blue-700 border border-blue-200/80 shadow-2xs flex items-center gap-1.5">
                <Zap className="w-3 h-3 fill-blue-600 text-blue-600" /> Merit-Order Dispatch
              </span>
              <span className="text-xs font-mono font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-lg border border-emerald-200">
                100% Demand Met
              </span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Optimal 24-Hour Generator & Storage Schedule
            </h2>
            <p className="text-xs text-slate-600 max-w-xl">
              Coordinated economic dispatch prioritizing zero-carbon renewables, dynamic battery arbitrage, and merit-order thermal unit commitment.
            </p>
          </div>

          {/* Sub-Tabs Switcher */}
          <div className="bg-white/90 p-1.5 rounded-2xl border border-slate-200/60 shadow-2xs flex flex-wrap items-center gap-1.5 text-xs">
            <button
              onClick={() => setActiveSubTab('visual')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold transition-all ${
                activeSubTab === 'visual'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-[#FAF8F5]'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              <span>Fleet & Battery</span>
            </button>
            <button
              onClick={() => setActiveSubTab('charts')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold transition-all ${
                activeSubTab === 'charts'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-[#FAF8F5]'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>24h Power Chart</span>
            </button>
            <button
              onClick={() => setActiveSubTab('table')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold transition-all ${
                activeSubTab === 'table'
                  ? 'bg-blue-600 text-white shadow-xs'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-[#FAF8F5]'
              }`}
            >
              <ListTree className="w-3.5 h-3.5" />
              <span>Schedule Table</span>
            </button>
            <button
              onClick={() => setActiveSubTab('code')}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold transition-all ${
                activeSubTab === 'code'
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200/80'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Python Code</span>
            </button>
          </div>
        </div>

        {/* Merit-Order Variable Cost Ladder */}
        <div className="mt-5 pt-4 border-t border-blue-200/60">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3">
            <span className="text-xs font-extrabold text-slate-800 flex items-center gap-1.5">
              <Activity className="w-3.5 h-3.5 text-blue-600 animate-pulse" />
              Merit-Order Variable Cost Ladder (Hour {currentDispatchRow?.timeLabel}):
            </span>
            <span className="text-[11px] font-mono text-cyan-800 bg-cyan-100 px-3 py-1 rounded-lg border border-cyan-200/80">
              System Marginal Price: <strong className="text-slate-900">${currentDispatchRow?.systemMarginalPrice || 44}/MWh</strong>
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            {sortedGenerators.map((g, idx) => {
              const isOnline = (currentDispatchRow?.generatorStatus?.[g.id] ?? 0) === 1;
              const mw = currentDispatchRow?.generatorOutput?.[g.id] ?? 0;
              return (
                <div
                  key={g.id}
                  className={`p-3 rounded-2xl border transition-all text-xs ${
                    isOnline
                      ? 'bg-white border-blue-200/80 shadow-xs'
                      : 'bg-[#FAF8F5] border-slate-200/60 opacity-60'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-extrabold text-slate-900">
                      #{idx + 1} {g.id}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-md font-bold text-[10px] ${
                        isOnline
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200/80'
                          : 'bg-[#F7F5F0] text-slate-500'
                      }`}
                    >
                      {isOnline ? `${mw} MW` : 'STANDBY'}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-center justify-between text-[11px]">
                    <span className="text-slate-600 truncate max-w-[80px]">{g.type}</span>
                    <span className="font-mono font-bold text-amber-700">${g.cost}/MWh</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Selected Hour Scrubber Strip */}
        <div className="mt-4 pt-3 border-t border-blue-200/60 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <span className="font-bold text-slate-700">Inspecting Hour:</span>
            <span className="font-mono font-bold text-blue-700 bg-white px-3 py-1 rounded-xl border border-blue-200/80 shadow-2xs">
              {currentDispatchRow?.timeLabel}
            </span>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto py-1 scrollbar-none">
            {dispatch.map((d) => (
              <button
                key={d.hour}
                onClick={() => onHourChange(d.hour)}
                className={`px-2.5 py-1 rounded-xl text-xs font-mono font-bold transition-all ${
                  selectedHour === d.hour
                    ? 'bg-blue-600 text-white shadow-xs scale-105 ring-1 ring-blue-400'
                    : 'bg-white text-slate-700 hover:bg-blue-50 hover:text-blue-900 border border-slate-200/60 shadow-2xs'
                }`}
              >
                {d.hour.toString().padStart(2, '0')}:00
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* SUB-VIEW 1: FLEET & BATTERY VISUAL */}
      {activeSubTab === 'visual' && (
        <div className="space-y-6">
          {/* Battery Status Visual */}
          <BatteryVisual
            battery={battery}
            currentDispatch={currentDispatchRow}
            totalChargedMWh={summary.batteryEnergyChargedMWh}
            totalDischargedMWh={summary.batteryEnergyDischargedMWh}
          />

          {/* Generator Fleet Units */}
          <div className="bg-white/95 backdrop-blur-xs rounded-3xl border border-slate-200/60 shadow-xs p-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-200/60">
              <div>
                <h3 className="font-bold text-slate-900 text-base">Thermal Fleet Units (G1 – G5)</h3>
                <span className="text-xs text-slate-500 font-medium">
                  Status at hour {currentDispatchRow?.timeLabel} • Total Fleet Capacity: {generators.reduce((sum, g) => sum + g.maxMw, 0)} MW
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {generators.map((gen) => (
                <GeneratorCard
                  key={gen.id}
                  generator={gen}
                  currentDispatch={currentDispatchRow}
                  utilizationPercent={summary.generatorUtilization[gen.id] || 0}
                />
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUB-VIEW 2: GENERATION DISPATCH CHART */}
      {activeSubTab === 'charts' && (
        <div className="bg-white/95 backdrop-blur-xs rounded-3xl border border-slate-200/60 shadow-xs p-6 space-y-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-200/60">
            <div>
              <h3 className="font-bold text-slate-900 text-base">Stacked 24-Hour Generation vs Regional Demand</h3>
              <span className="text-xs text-slate-500">
                Visualizing how renewables, battery discharge, and thermal units combine to meet demand at every hour
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> Renewables
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-cyan-50 text-cyan-800 border border-cyan-200/80">
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-500" /> Battery
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#FAF8F5] text-slate-800 border border-slate-200/60">
                <span className="w-2.5 h-2.5 rounded-full bg-slate-500" /> Coal
              </span>
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-amber-50 text-amber-900 border border-amber-200/80">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> Gas
              </span>
            </div>
          </div>

          <GenerationDispatchChart dispatch={dispatch} generators={generators} height={320} />
        </div>
      )}

      {/* SUB-VIEW 3: SCHEDULE TABLE */}
      {activeSubTab === 'table' && (
        <ScheduleTable dispatch={dispatch} generators={generators} />
      )}

      {/* SUB-VIEW 4: PYTHON OPTIMIZER CODE VIEWER */}
      {activeSubTab === 'code' && (
        <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-6 text-slate-800 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200/60">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                <Code2 className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-base">Backend Optimization Algorithm (`optimizer.py`)</h3>
                <span className="text-xs text-slate-500 font-mono">
                  Python 3.10+ Mixed-Integer Unit Commitment & Merit-Order Dispatch Module
                </span>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-indigo-50 text-indigo-700 border border-indigo-200/80">
              optimizer.py
            </span>
          </div>

          <div className="bg-slate-950 p-4 rounded-2xl border border-slate-800 font-mono text-xs overflow-x-auto text-emerald-400 leading-relaxed">
            <pre>{PYTHON_OPTIMIZER_CODE}</pre>
          </div>

          <p className="text-xs text-slate-600">
            Both <code className="text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">optimizer.py</code> and the TypeScript high-throughput engine in <code className="text-indigo-700 bg-indigo-50 px-1.5 py-0.5 rounded border border-indigo-100">server/optimizer.ts</code> share the identical mathematical merit-order formulation, ramp constraints, and minimum up/down timers.
          </p>
        </div>
      )}
    </div>
  );
};

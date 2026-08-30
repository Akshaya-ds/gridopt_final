import React from 'react';
import {
  Activity,
  PieChart,
  Zap,
  Gauge,
  CheckCircle2,
  TrendingDown,
  Leaf,
  ShieldCheck,
  Flame,
  Droplets,
  Sun,
  Wind,
  Sparkles,
  DollarSign,
  Layers,
} from 'lucide-react';
import { GridIntelligenceData, OptimizationSummary, ExplanationItem } from '../types';

interface GridIntelligenceViewProps {
  data: GridIntelligenceData;
  summary: OptimizationSummary;
  explanations?: ExplanationItem[];
}

export const GridIntelligenceView: React.FC<GridIntelligenceViewProps> = ({
  data,
  summary,
}) => {
  const { condition, generationMix, flexibility, efficiency } = data;

  return (
    <div className="space-y-6">
      {/* Friendly Light Header */}
      <div className="bg-gradient-to-r from-emerald-50/80 via-teal-50/50 to-blue-50/80 rounded-3xl border border-emerald-100/80 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 shadow-2xs border border-emerald-200">
                🌿 Clean Grid Diagnostics
              </span>
              <span className="text-xs font-semibold text-slate-500">24-Hour Performance</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Grid Performance & Intelligence
            </h2>
            <p className="text-xs text-slate-600 max-w-xl">
              Real-time insights across energy balance, clean energy penetration, battery storage impact, and financial efficiency.
            </p>
          </div>

          <div className="bg-white/95 px-4 py-2.5 rounded-2xl border border-emerald-200/60 shadow-xs flex items-center gap-2.5">
            <div className="w-3 h-3 rounded-full bg-emerald-500 animate-pulse" />
            <div>
              <span className="text-[10px] text-slate-500 font-bold block uppercase">Reliability Index</span>
              <span className="text-sm font-extrabold text-emerald-800 font-mono">
                {summary.gridReliabilityScore}% Stable (0 MW Loss)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Lightly Colorful Core Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* CARD 1: GRID CONDITION & BALANCE (Light Blue/Indigo) */}
        <div className="bg-gradient-to-br from-blue-50/40 via-indigo-50/20 to-white rounded-3xl border border-blue-200/60 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-blue-100/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl bg-blue-100 text-blue-700 shadow-2xs">
                  <Activity className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">1. Grid Demand & Green Supply</h3>
                  <span className="text-[11px] text-slate-500">Hourly load requirements and balance</span>
                </div>
              </div>
              <span className="text-xs font-bold text-blue-700 bg-blue-100/80 px-2.5 py-1 rounded-xl">
                Peak: {condition.peakDemand} MW
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="bg-white/90 p-3 rounded-2xl border border-slate-200/60 shadow-2xs">
                <span className="text-[11px] text-slate-500 font-medium block">Average Demand</span>
                <span className="text-lg font-bold text-slate-900 font-mono">{condition.averageDemand} MW</span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Smooth regional profile</span>
              </div>

              <div className="bg-white/90 p-3 rounded-2xl border border-slate-200/60 shadow-2xs">
                <span className="text-[11px] text-emerald-700 font-medium block">Renewable Generation</span>
                <span className="text-lg font-bold text-emerald-800 font-mono">
                  {condition.totalRenewableGen.toLocaleString()} MWh
                </span>
                <span className="text-[10px] text-emerald-600 block mt-0.5">Zero fuel consumed</span>
              </div>
            </div>
          </div>

          <div className="bg-white/80 p-3 rounded-2xl border border-blue-100/80 text-xs text-slate-700 flex items-center justify-between">
            <span className="font-medium">Surplus Hours (Solar/Wind excess):</span>
            <span className="font-mono font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded-lg">
              {condition.surplusHoursCount} Hours captured by Battery
            </span>
          </div>
        </div>

        {/* CARD 2: GENERATION MIX (Light Amber/Emerald) */}
        <div className="bg-gradient-to-br from-amber-50/30 via-emerald-50/20 to-white rounded-3xl border border-emerald-200/60 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-emerald-100/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl bg-emerald-100 text-emerald-700 shadow-2xs">
                  <PieChart className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">2. Clean Generation Mix</h3>
                  <span className="text-[11px] text-slate-500">Breakdown of power supply fuels</span>
                </div>
              </div>
              <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-xl">
                {generationMix.cleanEnergyShare}% Clean Power
              </span>
            </div>

            {/* Clean Rounded Color Bar */}
            <div className="space-y-2 mb-3">
              <div className="w-full h-4 rounded-full overflow-hidden flex shadow-inner bg-[#F7F5F0] p-0.5">
                <div style={{ width: `${generationMix.solarPercent}%` }} className="bg-amber-400 rounded-l-full h-full" title={`Solar: ${generationMix.solarPercent}%`} />
                <div style={{ width: `${generationMix.windPercent}%` }} className="bg-sky-400 h-full" title={`Wind: ${generationMix.windPercent}%`} />
                <div style={{ width: `${generationMix.hydroPercent}%` }} className="bg-emerald-400 h-full" title={`Hydro: ${generationMix.hydroPercent}%`} />
                <div style={{ width: `${generationMix.gasPercent}%` }} className="bg-orange-400 h-full" title={`Gas: ${generationMix.gasPercent}%`} />
                <div style={{ width: `${generationMix.coalPercent}%` }} className="bg-slate-500 rounded-r-full h-full" title={`Coal: ${generationMix.coalPercent}%`} />
              </div>

              {/* Colorful pills */}
              <div className="flex flex-wrap items-center gap-2 text-xs pt-1">
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-amber-50 text-amber-900 font-bold border border-amber-200/80">
                  <span className="w-2 h-2 rounded-full bg-amber-400" /> Solar {generationMix.solarPercent}%
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-sky-50 text-sky-900 font-bold border border-sky-200/80">
                  <span className="w-2 h-2 rounded-full bg-sky-400" /> Wind {generationMix.windPercent}%
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-emerald-50 text-emerald-900 font-bold border border-emerald-200/80">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" /> Hydro {generationMix.hydroPercent}%
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-orange-50 text-orange-900 font-bold border border-orange-200/80">
                  <span className="w-2 h-2 rounded-full bg-orange-400" /> Gas {generationMix.gasPercent}%
                </span>
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#FAF8F5] text-slate-700 font-bold border border-slate-200/60">
                  <span className="w-2 h-2 rounded-full bg-slate-500" /> Coal {generationMix.coalPercent}%
                </span>
              </div>
            </div>
          </div>

          <div className="bg-white/80 p-3 rounded-2xl border border-emerald-100/80 text-xs text-slate-700 flex items-center justify-between">
            <span className="font-medium">Fossil Replacement Impact:</span>
            <span className="font-mono font-bold text-emerald-800">
              +{generationMix.cleanEnergyShare}% Fossil Avoidance
            </span>
          </div>
        </div>

        {/* CARD 3: BATTERY FLEXIBILITY (Light Cyan/Teal) */}
        <div className="bg-gradient-to-br from-cyan-50/40 via-teal-50/20 to-white rounded-3xl border border-cyan-200/60 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-cyan-100/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl bg-cyan-100 text-cyan-700 shadow-2xs">
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">3. Battery Storage Flexibility</h3>
                  <span className="text-[11px] text-slate-500">Shifting solar surplus to evening peaks</span>
                </div>
              </div>
              <span className="text-xs font-bold text-cyan-800 bg-cyan-100 px-2.5 py-1 rounded-xl">
                {summary.batteryCycles} Daily Cycles
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="bg-white/90 p-3 rounded-2xl border border-slate-200/60 shadow-2xs">
                <span className="text-[11px] text-blue-700 font-medium block">Energy Charged</span>
                <span className="text-lg font-bold text-blue-800 font-mono">
                  {flexibility.batteryTotalCharged} MWh
                </span>
                <span className="text-[10px] text-blue-600 block mt-0.5">Peak midday charging</span>
              </div>

              <div className="bg-white/90 p-3 rounded-2xl border border-slate-200/60 shadow-2xs">
                <span className="text-[11px] text-cyan-700 font-medium block">Energy Discharged</span>
                <span className="text-lg font-bold text-cyan-800 font-mono">
                  {flexibility.batteryTotalDischarged} MWh
                </span>
                <span className="text-[10px] text-cyan-600 block mt-0.5">Peak evening dispatch</span>
              </div>
            </div>
          </div>

          <div className="bg-white/80 p-3 rounded-2xl border border-cyan-100/80 text-xs text-slate-700 flex items-center justify-between">
            <span className="font-medium">Peak Shaving Benefit:</span>
            <span className="font-mono font-bold text-teal-800">
              Shaved {flexibility.peakShavingImpactMW} MW off evening grid
            </span>
          </div>
        </div>

        {/* CARD 4: COST & EMISSIONS EFFICIENCY (Light Lilac/Indigo) */}
        <div className="bg-gradient-to-br from-indigo-50/40 via-purple-50/20 to-white rounded-3xl border border-indigo-200/60 p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-3 border-b border-indigo-100/60">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl bg-indigo-100 text-indigo-700 shadow-2xs">
                  <DollarSign className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">4. System Cost & Carbon</h3>
                  <span className="text-[11px] text-slate-500">Economic dispatch efficiency</span>
                </div>
              </div>
              <span className="text-xs font-bold text-indigo-800 bg-indigo-100 px-2.5 py-1 rounded-xl">
                ${summary.averageCostPerMWh.toFixed(2)} / MWh
              </span>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div className="bg-white/90 p-3 rounded-2xl border border-slate-200/60 shadow-2xs">
                <span className="text-[11px] text-slate-500 font-medium block">Total System Cost</span>
                <span className="text-lg font-bold text-slate-900 font-mono">
                  ${summary.totalOperatingCost.toLocaleString()}
                </span>
                <span className="text-[10px] text-slate-400 block mt-0.5">Fuel & unit startups</span>
              </div>

              <div className="bg-white/90 p-3 rounded-2xl border border-slate-200/60 shadow-2xs">
                <span className="text-[11px] text-emerald-700 font-medium block">CO2 Carbon Avoided</span>
                <span className="text-lg font-bold text-emerald-800 font-mono">
                  {efficiency.emissionsAvoidedTons} Tons
                </span>
                <span className="text-[10px] text-emerald-600 block mt-0.5">vs fossil-only grid</span>
              </div>
            </div>
          </div>

          <div className="bg-white/80 p-3 rounded-2xl border border-indigo-100/80 text-xs text-slate-700 flex items-center justify-between">
            <span className="font-medium">Carbon Savings Ratio:</span>
            <span className="font-mono font-bold text-emerald-700">
              {efficiency.carbonReductionPercent}% cleaner than baseline
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

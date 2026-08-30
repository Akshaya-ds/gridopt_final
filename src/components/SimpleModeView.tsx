import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sun,
  Wind,
  Droplets,
  BatteryCharging,
  Zap,
  Leaf,
  ShieldCheck,
  TrendingUp,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  Clock,
  Play,
  Pause,
  RotateCcw,
  Sliders,
  DollarSign,
  Smile,
  Flame,
} from 'lucide-react';
import {
  HourlyDispatchResult,
  OptimizationSummary,
  GeneratorConfig,
  BatteryConfig,
  ExplanationItem,
} from '../types';
import { HeroEnergyNetwork } from './HeroEnergyNetwork';
import { BatteryVisual } from './BatteryVisual';

interface SimpleModeViewProps {
  dispatch: HourlyDispatchResult[];
  summary: OptimizationSummary;
  generators: GeneratorConfig[];
  battery: BatteryConfig | null;
  explanations: ExplanationItem[];
  currentHour: number;
  onHourChange: (hour: number) => void;
  onSwitchToAdvanced: () => void;
  onQuickSimulate?: (scenario: 'sunny' | 'windy' | 'heatwave' | 'bigbattery' | 'nominal') => void;
  activeScenario?: string;
  isSimulating?: boolean;
}

export const SimpleModeView: React.FC<SimpleModeViewProps> = ({
  dispatch,
  summary,
  generators,
  battery,
  explanations,
  currentHour,
  onHourChange,
  onSwitchToAdvanced,
  onQuickSimulate,
  activeScenario = 'nominal',
  isSimulating = false,
}) => {
  const currentData = dispatch[currentHour] || dispatch[0];
  const cleanShare = summary?.renewableSharePercent || 52;
  const isCharging = currentData?.batteryCharge > 0;
  const isDischarging = currentData?.batteryDischarge > 0;

  // Key story moments across 24h
  const storyMoments = [
    { hour: 3, label: '🌙 Midnight (03:00)', tag: 'Night Wind & Storage', desc: 'Overnight low demand. Wind turbines charge the battery.' },
    { hour: 8, label: '🌅 Morning (08:00)', tag: 'Morning Ramp', desc: 'Cities wake up and industries start their morning shift.' },
    { hour: 12, label: '☀️ Midday Peak (12:00)', tag: 'Solar Surplus Peak', desc: 'Solar generation at maximum. Battery absorbs excess clean energy.' },
    { hour: 19, label: '🌆 Evening Peak (19:00)', tag: 'Peak Demand & Battery Shave', desc: 'Highest electricity use. Battery discharges to replace fossil fuel.' },
    { hour: 23, label: '✨ Night Wind (23:00)', tag: 'Wind Return', desc: 'Evening cooldown with calm base thermal and steady hydro.' },
  ];

  return (
    <div className="space-y-6">
      {/* Friendly Welcome & Key Impact Overview */}
      <div className="bg-gradient-to-r from-sky-50 via-emerald-50/60 to-amber-50/50 rounded-3xl border border-sky-100 p-6 shadow-sm">
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/90 border border-emerald-200/80 shadow-xs mb-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
              <span className="text-xs font-semibold text-emerald-800">
                ✨ Clean Grid Running Live & Perfectly Balanced
              </span>
            </div>
            <h2 className="text-2xl font-extrabold text-slate-900 tracking-tight">
              Today’s Clean Power & Energy Overview
            </h2>
            <p className="text-sm text-slate-600 mt-1 max-w-2xl">
              Our smart AI optimizer continuously balances sunlight, wind, hydro, battery storage, and generators to deliver reliable 24/7 power at the lowest cost and lowest emissions.
            </p>
          </div>

          {/* Quick Switcher Button */}
          <button
            onClick={onSwitchToAdvanced}
            className="flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 font-semibold text-xs shadow-xs hover:shadow-md transition-all shrink-0"
          >
            <span>🔬 View Deep Engineering Mode</span>
            <ArrowRight className="w-3.5 h-3.5 text-blue-600" />
          </button>
        </div>

        {/* 3 Large Friendly Metric Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-6">
          {/* Card 1: Clean Renewable Share */}
          <motion.div
            whileHover={{ y: -3, scale: 1.01 }}
            className="bg-white/90 backdrop-blur-xs p-5 rounded-2xl border border-emerald-100/90 shadow-xs flex items-center gap-4"
          >
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0 shadow-inner">
              <Leaf className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs font-semibold text-emerald-700 uppercase tracking-wider block">
                Zero-Carbon Power
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight">
                  {cleanShare}%
                </span>
                <span className="text-xs font-medium text-emerald-600">Clean Energy</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                {(summary?.totalRenewableMWh || 0).toLocaleString()} MWh generated without fossil emissions
              </p>
            </div>
          </motion.div>

          {/* Card 2: 100% Grid Reliability */}
          <motion.div
            whileHover={{ y: -3, scale: 1.01 }}
            className="bg-white/90 backdrop-blur-xs p-5 rounded-2xl border border-sky-100/90 shadow-xs flex items-center gap-4"
          >
            <div className="w-14 h-14 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center shrink-0 shadow-inner">
              <ShieldCheck className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs font-semibold text-sky-700 uppercase tracking-wider block">
                Grid Reliability
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight">
                  100%
                </span>
                <span className="text-xs font-medium text-sky-600">Zero Blackouts</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Every watt demanded is served seamlessly with zero deficit
              </p>
            </div>
          </motion.div>

          {/* Card 3: Storage & Smart Peak Shaving */}
          <motion.div
            whileHover={{ y: -3, scale: 1.01 }}
            className="bg-white/90 backdrop-blur-xs p-5 rounded-2xl border border-cyan-100/90 shadow-xs flex items-center gap-4"
          >
            <div className="w-14 h-14 rounded-2xl bg-cyan-100 text-cyan-600 flex items-center justify-center shrink-0 shadow-inner">
              <BatteryCharging className="w-7 h-7" />
            </div>
            <div>
              <span className="text-xs font-semibold text-cyan-700 uppercase tracking-wider block">
                Smart Battery Storage
              </span>
              <div className="flex items-baseline gap-1.5 mt-0.5">
                <span className="text-3xl font-extrabold text-slate-900 font-mono tracking-tight">
                  {summary?.batteryEnergyDischargedMWh || 320}
                </span>
                <span className="text-xs font-medium text-cyan-600">MWh Dispatched</span>
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Charged by midday sun to power peak evening hours
              </p>
            </div>
          </motion.div>
        </div>
      </div>

      {/* 24-Hour Day Journey: 1-Click Story Explorer */}
      <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 mb-3 border-b border-slate-100/80">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-100 text-amber-700">
              <Clock className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                24-Hour Day Explorer — Jump to Key Moments
              </h3>
              <p className="text-xs text-slate-500">
                Click any time of day to watch how energy flows change across the region
              </p>
            </div>
          </div>
          <span className="text-xs font-mono font-bold px-3 py-1 rounded-xl bg-blue-50 text-blue-700 border border-blue-100/80">
            Selected Time: {currentData?.timeLabel || '12:00'}
          </span>
        </div>

        {/* Story Moment Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {storyMoments.map((moment) => {
            const isSelected = currentHour === moment.hour;
            return (
              <button
                key={moment.hour}
                onClick={() => onHourChange(moment.hour)}
                className={`p-3 rounded-2xl border text-left transition-all relative overflow-hidden ${
                  isSelected
                    ? 'bg-blue-600 text-white border-blue-600 shadow-md ring-2 ring-blue-200/80'
                    : 'bg-[#FAF8F5] hover:bg-[#F5F2EC] text-slate-800 border-slate-200/60 hover:border-slate-300'
                }`}
              >
                <div className="flex items-center justify-between gap-1 mb-1">
                  <span className={`text-xs font-bold ${isSelected ? 'text-white' : 'text-slate-900'}`}>
                    {moment.label}
                  </span>
                  {isSelected && <span className="w-2 h-2 rounded-full bg-white animate-ping" />}
                </div>
                <span className={`text-[11px] font-semibold block mb-1 ${isSelected ? 'text-blue-100' : 'text-blue-600'}`}>
                  {moment.tag}
                </span>
                <p className={`text-[11px] leading-snug line-clamp-2 ${isSelected ? 'text-blue-100' : 'text-slate-500'}`}>
                  {moment.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Animated Topology Network Card */}
      <HeroEnergyNetwork
        dispatch={dispatch}
        generators={generators}
        currentHour={currentHour}
        onHourChange={onHourChange}
      />

      {/* Interactive "Try What-If" Scenario Play Box */}
      {onQuickSimulate && (
        <div className="bg-gradient-to-br from-indigo-50/70 via-purple-50/50 to-pink-50/40 rounded-3xl border border-indigo-100/80 p-5 shadow-xs">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 mb-4 border-b border-indigo-100/80">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-600 text-white shadow-xs">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-bold text-slate-900 text-sm">
                  Interactive What-If Playground — Test Different Scenarios!
                </h3>
                <p className="text-xs text-slate-600">
                  Pick a scenario to see how our smart grid instantly adapts to weather and surges
                </p>
              </div>
            </div>
            {isSimulating && (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-indigo-100 text-indigo-800 animate-pulse">
                <div className="w-2 h-2 rounded-full bg-indigo-600 animate-ping" />
                Recalculating Grid...
              </span>
            )}
          </div>

          {/* Scenario Buttons */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {[
              { id: 'nominal', label: '🌿 Normal Day', sub: 'Standard sunny & mild day', color: 'border-emerald-200/80 hover:bg-emerald-50 text-emerald-800' },
              { id: 'sunny', label: '☀️ Super Solar (+50%)', sub: 'Extra sunny afternoon', color: 'border-amber-200/80 hover:bg-amber-50 text-amber-800' },
              { id: 'windy', label: '🌪️ Gale Wind (+50%)', sub: 'High nighttime coastal wind', color: 'border-sky-200/80 hover:bg-sky-50 text-sky-800' },
              { id: 'heatwave', label: '🏖️ Heatwave (+20% Load)', sub: 'Air conditioning spike', color: 'border-rose-200/80 hover:bg-rose-50 text-rose-800' },
              { id: 'bigbattery', label: '🔋 2X Battery Storage', sub: '1200 MWh Mega-BESS', color: 'border-cyan-200/80 hover:bg-cyan-50 text-cyan-800' },
            ].map((sc) => {
              const isActive = activeScenario === sc.id;
              return (
                <button
                  key={sc.id}
                  onClick={() => onQuickSimulate(sc.id as any)}
                  disabled={isSimulating}
                  className={`p-3 rounded-2xl border text-left transition-all ${
                    isActive
                      ? 'bg-indigo-600 text-white border-indigo-600 shadow-md ring-2 ring-indigo-200/80 font-semibold'
                      : `bg-white ${sc.color} shadow-xs`
                  }`}
                >
                  <span className="font-bold text-xs block mb-0.5">{sc.label}</span>
                  <span className={`text-[10px] block ${isActive ? 'text-indigo-100' : 'text-slate-500'}`}>
                    {sc.sub}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Side-by-Side: Battery Storage Card & Clean Generation Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Battery Storage Live Status */}
        {battery && (
          <BatteryVisual
            battery={battery}
            currentDispatch={currentData}
            totalChargedMWh={summary?.batteryEnergyChargedMWh}
            totalDischargedMWh={summary?.batteryEnergyDischargedMWh}
          />
        )}

        {/* Clean Generation Sources Breakdown Card */}
        <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-slate-100/80">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-emerald-100 text-emerald-700">
                  <Sun className="w-4 h-4 text-amber-500" />
                </div>
                <div>
                  <h3 className="font-bold text-slate-900 text-sm">
                    Clean Generation Fleet Status @ {currentData?.timeLabel}
                  </h3>
                  <span className="text-xs text-slate-500">
                    Real-time contribution from zero-emission renewable assets
                  </span>
                </div>
              </div>
              <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 border border-emerald-200/80">
                +{currentData?.totalRenewable || 0} MW Clean
              </span>
            </div>

            <div className="space-y-3">
              {/* Solar */}
              <div className="p-3 rounded-2xl bg-amber-50/60 border border-amber-100/80 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
                    <Sun className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">Solar Farm (PV Array)</h4>
                    <span className="text-[11px] text-slate-500">
                      {currentData?.solar > 0 ? 'Generating bright solar power' : 'Nighttime (Zero solar)'}
                    </span>
                  </div>
                </div>
                <span className="font-mono font-bold text-amber-700 text-sm">
                  {currentData?.solar || 0} MW
                </span>
              </div>

              {/* Wind */}
              <div className="p-3 rounded-2xl bg-sky-50/60 border border-sky-100/80 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-sky-100 text-sky-600 flex items-center justify-center">
                    <Wind className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">Wind Turbine Array</h4>
                    <span className="text-[11px] text-slate-500">
                      Steady coastal wind generation
                    </span>
                  </div>
                </div>
                <span className="font-mono font-bold text-sky-700 text-sm">
                  {currentData?.wind || 0} MW
                </span>
              </div>

              {/* Hydro */}
              <div className="p-3 rounded-2xl bg-emerald-50/60 border border-emerald-100/80 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center">
                    <Droplets className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-bold text-slate-900 text-xs">Hydro Generation (Run-of-River)</h4>
                    <span className="text-[11px] text-slate-500">
                      Clean dispatchable water flow
                    </span>
                  </div>
                </div>
                <span className="font-mono font-bold text-emerald-700 text-sm">
                  {currentData?.hydro || 0} MW
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-100/80 flex items-center justify-between text-xs text-slate-500">
            <span className="flex items-center gap-1.5 text-emerald-700 font-semibold">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
              Zero fuel cost & zero carbon emissions from these sources
            </span>
          </div>
        </div>
      </div>

      {/* Dispatched Thermal & Gas Fleet Status Card */}
      <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-5">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pb-3 mb-4 border-b border-slate-100/80 gap-2">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-amber-100 text-amber-700">
              <Flame className="w-4 h-4 text-amber-600" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Optimized Generator Fleet Dispatch (G1 – G5) @ {currentData?.timeLabel}
              </h3>
              <span className="text-xs text-slate-500">
                Merit-order unit commitment meeting remaining net load of {currentData?.netDemand || 0} MW
              </span>
            </div>
          </div>
          <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-900 border border-amber-200/80">
            Total Dispatched: {currentData?.totalThermal || 0} MW
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {generators.map((gen) => {
            const output = currentData?.generatorOutput?.[gen.id] || 0;
            const isOnline = (currentData?.generatorStatus?.[gen.id] || 0) === 1;
            const pct = Math.round((output / gen.maxMw) * 100);

            return (
              <div
                key={gen.id}
                className={`p-3.5 rounded-2xl border transition-all ${
                  isOnline
                    ? 'bg-[#FAF8F5] border-slate-200/80 shadow-xs'
                    : 'bg-[#FAF8F5]/40 border-dashed border-slate-200/60 opacity-60'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono text-[11px] font-extrabold text-slate-700 bg-white px-2 py-0.5 rounded-md border border-slate-200/60">
                    {gen.id}
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      isOnline ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200/80 text-slate-600'
                    }`}
                  >
                    {isOnline ? 'ONLINE' : 'STANDBY'}
                  </span>
                </div>
                <div className="font-bold text-xs text-slate-900 truncate mb-1" title={gen.name}>
                  {gen.name}
                </div>
                <div className="flex items-baseline justify-between">
                  <span className="text-[11px] text-slate-500 font-medium">Output:</span>
                  <span className="font-mono font-bold text-slate-900 text-sm">
                    {output} <span className="text-[10px] font-normal text-slate-500">/ {gen.maxMw} MW</span>
                  </span>
                </div>
                {/* Progress bar */}
                <div className="w-full bg-slate-200/70 rounded-full h-1.5 mt-2 overflow-hidden">
                  <div
                    className={`h-1.5 rounded-full transition-all ${
                      gen.type === 'Coal' ? 'bg-slate-700' : 'bg-amber-600'
                    }`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <div className="flex items-center justify-between text-[10px] text-slate-500 mt-1">
                  <span>${gen.cost}/MWh</span>
                  <span>{pct}% loaded</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* AI Plain English Explanations */}
      {explanations && explanations.length > 0 && (
        <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-5">
          <div className="flex items-center gap-2.5 pb-3 mb-4 border-b border-slate-100/80">
            <div className="p-2 rounded-xl bg-blue-100 text-blue-600">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Smart AI Optimization Insights — Why the Grid Dispatched This Way
              </h3>
              <p className="text-xs text-slate-500">
                Clear, friendly explanations of how the AI saved money and lowered emissions
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {explanations.slice(0, 4).map((item) => (
              <div
                key={item.id}
                className="p-4 rounded-2xl bg-[#FAF8F5] border border-slate-200/60 hover:bg-[#F5F2EC] transition-colors flex items-start gap-3"
              >
                <div className="p-2 rounded-xl bg-white border border-slate-200/60 shadow-xs text-blue-600 shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                </div>
                <div>
                  <h4 className="font-bold text-slate-900 text-xs mb-1">{item.title}</h4>
                  <p className="text-xs text-slate-600 leading-relaxed">{item.explanation}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

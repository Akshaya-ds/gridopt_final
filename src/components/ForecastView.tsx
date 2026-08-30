import React, { useState } from 'react';
import {
  TrendingUp,
  Sun,
  Wind,
  Droplets,
  Layers,
  Sparkles,
  ArrowUpRight,
  ArrowDownRight,
  Sliders,
  Calendar,
} from 'lucide-react';
import { HourlyForecastItem, HourlyRenewableItem } from '../types';
import { DemandForecastChart, RenewableBreakdownChart } from './EnergyCharts';

interface ForecastViewProps {
  forecast: HourlyForecastItem[];
  renewables: HourlyRenewableItem[];
  forecastMetrics: any;
  renewablesMetrics: any;
  onModifierChange?: (demandMod: number, solarMod: number, windMod: number) => void;
}

export const ForecastView: React.FC<ForecastViewProps> = ({
  forecast,
  renewables,
  forecastMetrics,
  renewablesMetrics,
}) => {
  const [activeChart, setActiveChart] = useState<'demand' | 'renewables'>('demand');
  const [highlightHour, setHighlightHour] = useState<number>(12);

  const curForecast = forecast[highlightHour] || forecast[12];
  const curRenewable = renewables[highlightHour] || renewables[12];
  const netDeficit = Math.max(0, curForecast.demand - (curRenewable?.totalRenewable || 0));

  return (
    <div className="space-y-6">
      {/* Friendly Top Header */}
      <div className="bg-gradient-to-r from-blue-50/80 via-indigo-50/50 to-emerald-50/80 rounded-3xl border border-blue-100/80 p-6 shadow-xs">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-white text-blue-700 shadow-2xs border border-blue-100">
                ☀️ 24-Hour Horizon
              </span>
              <span className="text-xs font-semibold text-slate-500">Machine Learning Forecast</span>
            </div>
            <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
              Demand & Renewable Forecast
            </h2>
            <p className="text-xs text-slate-600 max-w-xl">
              Anticipating electricity needs and natural sun/wind output across the upcoming 24 hours to schedule clean generators in advance.
            </p>
          </div>

          {/* Quick Stat Pill */}
          <div className="flex items-center gap-3 bg-white/90 backdrop-blur-xs px-4 py-2.5 rounded-2xl border border-slate-200/60 shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-amber-100 text-amber-600 flex items-center justify-center">
              <Sun className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[10px] text-slate-500 font-bold block uppercase tracking-wider">Midday Solar Peak</span>
              <span className="text-base font-extrabold text-slate-900 font-mono">
                {renewablesMetrics?.peakRenewableMW || 535} MW <span className="text-xs font-normal text-slate-500">@ 12:00</span>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 4 Lightly Colorful Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {/* Card 1: Peak Demand (Soft Blue) */}
        <div className="bg-gradient-to-br from-blue-50/60 to-white rounded-2xl border border-blue-200/60 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-blue-900">Forecast Peak Demand</span>
            <div className="p-1.5 rounded-xl bg-blue-100 text-blue-700">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 font-mono">
            {forecastMetrics?.peakDemandMW || 1050} <span className="text-xs font-semibold text-slate-500">MW</span>
          </div>
          <span className="text-[11px] text-slate-500 font-medium mt-1 block">
            Occurs at {forecastMetrics?.peakHour || '19:00'} (Evening peak)
          </span>
        </div>

        {/* Card 2: Solar Generation (Soft Amber) */}
        <div className="bg-gradient-to-br from-amber-50/60 to-white rounded-2xl border border-amber-200/60 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-amber-900">Total Solar Energy</span>
            <div className="p-1.5 rounded-xl bg-amber-100 text-amber-700">
              <Sun className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 font-mono">
            {(renewablesMetrics?.totalSolarMWh || 2600).toLocaleString()} <span className="text-xs font-semibold text-slate-500">MWh</span>
          </div>
          <span className="text-[11px] text-amber-800 font-medium mt-1 block">
            {renewablesMetrics?.solarSharePercent || 48}% of all renewables
          </span>
        </div>

        {/* Card 3: Wind Generation (Soft Sky) */}
        <div className="bg-gradient-to-br from-sky-50/60 to-white rounded-2xl border border-sky-200/60 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-sky-900">Total Wind Energy</span>
            <div className="p-1.5 rounded-xl bg-sky-100 text-sky-700">
              <Wind className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 font-mono">
            {(renewablesMetrics?.totalWindMWh || 2920).toLocaleString()} <span className="text-xs font-semibold text-slate-500">MWh</span>
          </div>
          <span className="text-[11px] text-sky-800 font-medium mt-1 block">
            Steady night & afternoon breezes
          </span>
        </div>

        {/* Card 4: Hydro Clean Base (Soft Mint) */}
        <div className="bg-gradient-to-br from-emerald-50/60 to-white rounded-2xl border border-emerald-200/60 p-4 shadow-2xs">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-emerald-900">Hydro Power Baseline</span>
            <div className="p-1.5 rounded-xl bg-emerald-100 text-emerald-700">
              <Droplets className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-extrabold text-slate-900 font-mono">
            {(renewablesMetrics?.totalHydroMWh || 1845).toLocaleString()} <span className="text-xs font-semibold text-slate-500">MWh</span>
          </div>
          <span className="text-[11px] text-emerald-800 font-medium mt-1 block">
            Continuous clean hydro flow
          </span>
        </div>
      </div>

      {/* Main Single Clean Visual Chart with Easy Toggle */}
      <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 mb-3 border-b border-slate-100/80">
          <div>
            <h3 className="font-bold text-slate-900 text-base">
              {activeChart === 'demand' ? '24-Hour Electricity Demand Curve' : '24-Hour Solar, Wind & Hydro Output'}
            </h3>
            <span className="text-xs text-slate-500">
              {activeChart === 'demand'
                ? 'Shows the total power required by homes, offices, and factories (MW)'
                : 'Clean, zero-carbon energy delivered into the regional power network (MW)'}
            </span>
          </div>

          {/* Simple Tab Switcher */}
          <div className="bg-[#F7F5F0] p-1 rounded-2xl border border-slate-200/60 flex items-center gap-1 text-xs">
            <button
              onClick={() => setActiveChart('demand')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                activeChart === 'demand'
                  ? 'bg-white text-blue-700 shadow-xs ring-1 ring-slate-200/60'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TrendingUp className="w-3.5 h-3.5" />
              <span>Electricity Demand</span>
            </button>
            <button
              onClick={() => setActiveChart('renewables')}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl font-bold transition-all ${
                activeChart === 'renewables'
                  ? 'bg-white text-emerald-700 shadow-xs ring-1 ring-slate-200/60'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sun className="w-3.5 h-3.5 text-amber-500" />
              <span>Renewable Sources</span>
            </button>
          </div>
        </div>

        {/* Selected Chart */}
        <div className="pt-2">
          {activeChart === 'demand' ? (
            <DemandForecastChart data={forecast} height={280} />
          ) : (
            <RenewableBreakdownChart data={renewables} height={280} />
          )}
        </div>
      </div>

      {/* Interactive 24-Hour Quick Inspector (Friendly Scrubber) */}
      <div className="bg-white rounded-3xl border border-slate-200/60 shadow-xs p-6">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-4">
          <div>
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-indigo-500" />
              <span>Interactive Hourly Inspector</span>
            </h4>
            <span className="text-xs text-slate-500">
              Click any hour below to check balance between demand and green generation
            </span>
          </div>

          <div className="flex items-center gap-2 px-3 py-1.5 bg-indigo-50/60 rounded-xl border border-indigo-100/80 text-xs font-mono">
            <span className="text-indigo-900 font-bold">Selected: {curForecast.timeLabel}</span>
          </div>
        </div>

        {/* Hour selector pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-3 scrollbar-none">
          {forecast.map((f) => (
            <button
              key={f.hour}
              onClick={() => setHighlightHour(f.hour)}
              className={`px-3 py-2 rounded-xl text-xs font-mono font-bold transition-all shrink-0 ${
                highlightHour === f.hour
                  ? 'bg-indigo-600 text-white shadow-md scale-105'
                  : 'bg-[#FAF8F5] text-slate-600 hover:bg-[#F5F2EC] border border-slate-200/60'
              }`}
            >
              {f.timeLabel}
            </button>
          ))}
        </div>

        {/* Hour Snapshot Breakdown Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3 pt-3 border-t border-slate-100/80">
          <div className="bg-blue-50/50 p-3 rounded-2xl border border-blue-100/80 flex items-center justify-between">
            <div>
              <span className="text-xs text-blue-900 font-medium block">Demand</span>
              <span className="text-lg font-extrabold text-blue-950 font-mono">{curForecast.demand} MW</span>
            </div>
            <TrendingUp className="w-5 h-5 text-blue-600" />
          </div>

          <div className="bg-emerald-50/50 p-3 rounded-2xl border border-emerald-100/80 flex items-center justify-between">
            <div>
              <span className="text-xs text-emerald-900 font-medium block">Total Renewable</span>
              <span className="text-lg font-extrabold text-emerald-950 font-mono">
                {curRenewable?.totalRenewable || 0} MW
              </span>
            </div>
            <div className="flex gap-1">
              <Sun className="w-4 h-4 text-amber-500" />
              <Wind className="w-4 h-4 text-sky-500" />
            </div>
          </div>

          <div className="bg-amber-50/50 p-3 rounded-2xl border border-amber-100/80 flex items-center justify-between">
            <div>
              <span className="text-xs text-amber-900 font-medium block">Remaining Net Load</span>
              <span className="text-lg font-extrabold text-amber-950 font-mono">{netDeficit} MW</span>
            </div>
            <span className="text-[11px] font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded-lg">
              {netDeficit === 0 ? 'Fully Green' : 'Thermal & Battery'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

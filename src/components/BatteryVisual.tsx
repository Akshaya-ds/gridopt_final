import React from 'react';
import { Battery, BatteryCharging, ArrowDownCircle, ArrowUpCircle, Gauge, RefreshCw, Zap, Sparkles } from 'lucide-react';
import { BatteryConfig, HourlyDispatchResult } from '../types';

interface BatteryVisualProps {
  battery: BatteryConfig;
  currentDispatch?: HourlyDispatchResult;
  totalChargedMWh?: number;
  totalDischargedMWh?: number;
}

export const BatteryVisual: React.FC<BatteryVisualProps> = ({
  battery,
  currentDispatch,
  totalChargedMWh = 0,
  totalDischargedMWh = 0,
}) => {
  const soc = currentDispatch?.batterySoc ?? battery.initialSoc;
  const chargeMw = currentDispatch?.batteryCharge ?? 0;
  const dischargeMw = currentDispatch?.batteryDischarge ?? 0;
  const energyMWh = currentDispatch?.batteryEnergy ?? (battery.capacity * (soc / 100));

  const isCharging = chargeMw > 0;
  const isDischarging = dischargeMw > 0;
  const isIdle = !isCharging && !isDischarging;

  // Visual gradient for SOC state
  const getSocColor = () => {
    if (soc > 70) return 'from-emerald-400 via-teal-400 to-cyan-400';
    if (soc > 35) return 'from-blue-400 via-sky-400 to-cyan-300';
    return 'from-amber-400 via-yellow-400 to-orange-400';
  };

  return (
    <div className="bg-white/95 rounded-3xl border border-slate-200/60 shadow-xs p-5 flex flex-col justify-between">
      <div>
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4 pb-3 border-b border-slate-200/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2.5 rounded-2xl bg-cyan-50 text-cyan-700 border border-cyan-200/80 shadow-2xs">
              <BatteryCharging className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-bold text-slate-900 text-sm">
                Battery Energy Storage System (BESS)
              </h3>
              <span className="text-xs text-slate-500 font-mono">
                {battery.capacity} MWh Capacity • ±{battery.maxChargePower} MW Inverter
              </span>
            </div>
          </div>

          {/* Current State Pill */}
          <div>
            {isCharging ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200/80 shadow-2xs animate-pulse">
                <ArrowDownCircle className="w-3.5 h-3.5" /> CHARGING (+{chargeMw} MW)
              </span>
            ) : isDischarging ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-cyan-50 text-cyan-800 border border-cyan-200/80 shadow-2xs animate-pulse">
                <ArrowUpCircle className="w-3.5 h-3.5" /> DISCHARGING (-{dischargeMw} MW)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-[#FAF8F5] text-slate-600 border border-slate-200/60">
                <Gauge className="w-3.5 h-3.5 text-slate-500" /> IDLE / STANDBY
              </span>
            )}
          </div>
        </div>

        {/* Big Interactive Animated Battery Cell Container */}
        <div className="flex flex-col sm:flex-row items-center gap-6 my-3 p-5 bg-[#FAF8F5] rounded-2xl border border-slate-200/60">
          {/* Visual Battery Cylinder/Cell */}
          <div className="relative flex flex-col items-center">
            {/* Battery Terminal Pin */}
            <div className={`w-8 h-2.5 rounded-t-sm mb-0.5 transition-colors duration-300 ${
              isCharging ? 'bg-blue-600' : isDischarging ? 'bg-cyan-600' : 'bg-slate-300'
            }`} />

            {/* Battery Shell */}
            <div className="w-28 h-44 bg-white border-2 border-slate-300/80 rounded-2xl p-1.5 shadow-2xs relative flex flex-col justify-end overflow-hidden">
              {/* Dynamic Liquid/Electrolyte Fill */}
              <div
                className={`w-full bg-gradient-to-t ${getSocColor()} rounded-xl transition-all duration-700 relative flex items-center justify-center shadow-xs`}
                style={{ height: `${Math.max(10, Math.min(100, soc))}%` }}
              >
                {/* Floating Bubbles inside liquid */}
                {(isCharging || isDischarging) && (
                  <div className="absolute inset-0 overflow-hidden pointer-events-none">
                    <div className="w-2 h-2 rounded-full bg-white/70 absolute left-3 bottom-1 animate-ping" />
                    <div className="w-1.5 h-1.5 rounded-full bg-white/80 absolute right-4 bottom-3 animate-ping" style={{ animationDelay: '400ms' }} />
                    <div className="w-2.5 h-2.5 rounded-full bg-white/60 absolute left-7 bottom-6 animate-pulse" />
                  </div>
                )}
              </div>

              {/* Centered Large SOC Label */}
              <div className="absolute inset-0 flex flex-col items-center justify-center z-10 pointer-events-none drop-shadow-2xs">
                <span className="text-2xl font-extrabold text-slate-900 font-mono tracking-tight">{soc}%</span>
                <span className="text-[10px] font-bold text-slate-700 uppercase tracking-wider">STATE OF CHARGE</span>
              </div>
            </div>
          </div>

          {/* Battery Status & Live Metrics */}
          <div className="flex-1 space-y-3 w-full">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                <span className="text-[11px] text-slate-500 font-semibold block">Stored Energy</span>
                <span className="text-base font-bold text-slate-900 font-mono">
                  {Math.round(energyMWh)} <span className="text-xs font-normal text-slate-500">MWh</span>
                </span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                <span className="text-[11px] text-slate-500 font-semibold block">Round-trip Eff.</span>
                <span className="text-base font-bold text-emerald-700 font-mono">
                  {Math.round(battery.chargeEfficiency * battery.dischargeEfficiency * 100)}%
                </span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                <span className="text-[11px] text-slate-500 font-semibold block">24h Total Charged</span>
                <span className="text-base font-bold text-blue-700 font-mono">
                  {totalChargedMWh} <span className="text-xs font-normal text-slate-500">MWh</span>
                </span>
              </div>
              <div className="bg-white p-3 rounded-xl border border-slate-200/60 shadow-2xs">
                <span className="text-[11px] text-slate-500 font-semibold block">24h Total Discharged</span>
                <span className="text-base font-bold text-cyan-700 font-mono">
                  {totalDischargedMWh} <span className="text-xs font-normal text-slate-500">MWh</span>
                </span>
              </div>
            </div>

            {/* Operating Bounds */}
            <div className="flex items-center justify-between text-[11px] text-slate-500 px-1 font-mono">
              <span>Min Limit: {battery.minSoc}% ({Math.round(battery.capacity * battery.minSoc / 100)} MWh)</span>
              <span>Max Limit: {battery.maxSoc}% ({Math.round(battery.capacity * battery.maxSoc / 100)} MWh)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Footer Notes */}
      <div className="pt-3 border-t border-slate-200/60 flex items-center justify-between text-xs text-slate-500">
        <span className="flex items-center gap-1.5 font-medium text-slate-700">
          <Zap className="w-4 h-4 text-amber-500" />
          Arbitrage active: Charged during solar surplus & discharged during 18:00–21:00 peak
        </span>
      </div>
    </div>
  );
};

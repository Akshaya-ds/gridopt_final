import React from 'react';
import { Flame, Droplets, Zap, AlertTriangle, ShieldCheck, RefreshCw } from 'lucide-react';
import { GeneratorConfig, HourlyDispatchResult } from '../types';

interface GeneratorCardProps {
  generator: GeneratorConfig;
  currentDispatch?: HourlyDispatchResult;
  utilizationPercent?: number;
  onToggleAvailability?: (id: string) => void;
  isSimulator?: boolean;
}

export const GeneratorCard: React.FC<GeneratorCardProps> = ({
  generator,
  currentDispatch,
  utilizationPercent = 0,
  onToggleAvailability,
  isSimulator = false,
}) => {
  const currentMw = currentDispatch?.generatorOutput?.[generator.id] ?? 0;
  const isOnline = (currentDispatch?.generatorStatus?.[generator.id] ?? generator.initialStatus) === 1;
  const isStartup = (currentDispatch?.generatorStartup?.[generator.id] ?? 0) === 1;
  const isAvailable = generator.available !== false;

  const loadFactor = generator.maxMw > 0 ? Math.round((currentMw / generator.maxMw) * 100) : 0;

  // Derive archetype styling and merit rank
  const getRoleBadge = () => {
    switch (generator.id) {
      case 'G1':
        return { label: 'Primary Baseload', color: 'bg-slate-100 text-slate-800 border border-slate-300' };
      case 'G2':
        return { label: 'Intermediate Coal', color: 'bg-slate-100 text-slate-700 border border-slate-200' };
      case 'G3':
        return { label: 'Flexible CCGT', color: 'bg-teal-50 text-teal-800 border border-teal-200' };
      case 'G4':
        return { label: 'Fast-Start Peaker', color: 'bg-amber-50 text-amber-800 border border-amber-200' };
      case 'G5':
        return { label: 'Quick Peaker', color: 'bg-orange-50 text-orange-800 border border-orange-200' };
      default:
        return { label: generator.type, color: 'bg-blue-50 text-blue-800 border border-blue-200' };
    }
  };

  const role = getRoleBadge();
  const typeIcon = generator.type === 'Hydro' ? Droplets : Flame;
  const TypeIcon = typeIcon;

  return (
    <div
      className={`rounded-3xl border transition-all duration-200 relative flex flex-col justify-between p-4 ${
        !isAvailable
          ? 'border-red-300 bg-red-50/50'
          : isOnline
          ? 'border-slate-200/60 bg-white/95 shadow-xs hover:border-slate-300'
          : 'border-slate-200/60 bg-[#FAF8F5] opacity-75'
      }`}
    >
      <div>
        {/* Top Title & Status Pills */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <div
              className={`p-2.5 rounded-2xl ${
                generator.type === 'Hydro'
                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/80'
                  : generator.id === 'G3'
                  ? 'bg-teal-50 text-teal-700 border border-teal-200/80'
                  : generator.type === 'Gas'
                  ? 'bg-amber-50 text-amber-700 border border-amber-200/80'
                  : 'bg-[#FAF8F5] text-slate-700 border border-slate-200/60'
              }`}
            >
              <TypeIcon className={`w-4 h-4 ${isOnline ? 'animate-pulse' : ''}`} />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <span className="font-mono font-extrabold text-xs bg-[#FAF8F5] text-slate-800 px-2 py-0.5 rounded-lg border border-slate-200/60">
                  {generator.id}
                </span>
                <span className="font-bold text-slate-900 text-xs truncate max-w-[130px]" title={generator.name}>
                  {generator.name}
                </span>
              </div>
              <span className={`inline-block text-[9px] font-bold px-1.5 py-0.2 rounded-md mt-0.5 ${role.color}`}>
                {role.label}
              </span>
            </div>
          </div>

          {/* Status Badge */}
          <div className="flex flex-col items-end gap-1">
            {!isAvailable ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-100 text-red-700 border border-red-200/80">
                <AlertTriangle className="w-3 h-3" /> OUTAGE
              </span>
            ) : isStartup ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-200/80 animate-pulse">
                STARTING
              </span>
            ) : isOnline ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200/80 shadow-2xs">
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                ONLINE
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#FAF8F5] text-slate-500 border border-slate-200/60">
                STANDBY
              </span>
            )}
          </div>
        </div>

        {/* Current Generation MW & Progress Bar */}
        <div className="space-y-1.5 mb-3 bg-[#FAF8F5] p-3 rounded-2xl border border-slate-200/60">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500 font-medium">Dispatched Output:</span>
            <span className="font-mono font-extrabold text-slate-900 text-sm">
              {currentMw} <span className="text-[10px] font-normal text-slate-500">/ {generator.maxMw} MW</span>
            </span>
          </div>

          {/* Capacity Utilization Bar */}
          <div className="w-full bg-[#EAE7DF] h-2 rounded-full overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                !isOnline
                  ? 'bg-slate-300'
                  : generator.id === 'G1' || generator.id === 'G2'
                  ? 'bg-slate-700'
                  : generator.id === 'G3'
                  ? 'bg-teal-600'
                  : 'bg-amber-500'
              }`}
              style={{ width: `${isOnline ? Math.min(100, Math.max(5, loadFactor)) : 0}%` }}
            />
          </div>

          <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
            <span>Min: {generator.minMw} MW</span>
            <span className="font-bold text-slate-800">{loadFactor}% Load</span>
            <span>Max: {generator.maxMw} MW</span>
          </div>
        </div>

        {/* Technical Constraints Matrix */}
        <div className="grid grid-cols-2 gap-1.5 text-xs mb-3">
          <div className="bg-[#FAF8F5] p-2 rounded-xl border border-slate-200/60">
            <span className="text-[9px] text-slate-500 font-medium block uppercase tracking-wider">Marginal Cost</span>
            <span className="font-bold text-amber-700 font-mono text-xs">${generator.cost}/MWh</span>
          </div>
          <div className="bg-[#FAF8F5] p-2 rounded-xl border border-slate-200/60">
            <span className="text-[9px] text-slate-500 font-medium block uppercase tracking-wider">Startup Cost</span>
            <span className="font-bold text-slate-700 font-mono text-xs">${generator.startupCost}</span>
          </div>
          <div className="bg-[#FAF8F5] p-2 rounded-xl border border-slate-200/60">
            <span className="text-[9px] text-slate-500 font-medium block uppercase tracking-wider">Ramp Limit</span>
            <span className="font-bold text-slate-700 font-mono text-xs">±{generator.rampUp} MW/h</span>
          </div>
          <div className="bg-[#FAF8F5] p-2 rounded-xl border border-slate-200/60">
            <span className="text-[9px] text-slate-500 font-medium block uppercase tracking-wider">Min Up/Down</span>
            <span className="font-bold text-slate-700 font-mono text-xs">
              {generator.minUpTime}h / {generator.minDownTime}h
            </span>
          </div>
        </div>
      </div>

      {/* Footer Details: 24h Capacity Factor & Simulator Trip Toggle */}
      <div className="pt-2.5 border-t border-slate-200/60 flex items-center justify-between text-xs">
        <span className="text-[11px] text-slate-500">
          24h Utilization: <strong className="text-slate-900 font-mono font-bold">{utilizationPercent}%</strong>
        </span>

        {isSimulator && onToggleAvailability && (
          <button
            onClick={() => onToggleAvailability(generator.id)}
            className={`px-3 py-1 rounded-xl text-[11px] font-bold border transition-colors ${
              isAvailable
                ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-100'
                : 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
            }`}
          >
            {isAvailable ? 'Force Trip' : 'Restore Unit'}
          </button>
        )}
      </div>
    </div>
  );
};

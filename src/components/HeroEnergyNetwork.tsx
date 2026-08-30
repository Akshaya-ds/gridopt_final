import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sun,
  Wind,
  Droplets,
  Flame,
  BatteryCharging,
  Zap,
  Play,
  Pause,
  RotateCcw,
  Factory,
  Home,
  Sparkles,
  Info,
} from 'lucide-react';
import { HourlyDispatchResult, GeneratorConfig } from '../types';

interface HeroEnergyNetworkProps {
  dispatch: HourlyDispatchResult[];
  generators: GeneratorConfig[];
  currentHour: number;
  onHourChange: (hour: number) => void;
}

export const HeroEnergyNetwork: React.FC<HeroEnergyNetworkProps> = ({
  dispatch,
  generators,
  currentHour,
  onHourChange,
}) => {
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [hoveredNode, setHoveredNode] = useState<string | null>(null);

  useEffect(() => {
    let interval: any = null;
    if (isPlaying) {
      interval = setInterval(() => {
        onHourChange((currentHour + 1) % 24);
      }, 1400);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentHour, onHourChange]);

  const currentData = dispatch[currentHour] || dispatch[0] || {
    solar: 0,
    wind: 0,
    hydro: 0,
    demand: 0,
    batteryCharge: 0,
    batteryDischarge: 0,
    batterySoc: 50,
    totalThermal: 0,
    curtailment: 0,
    timeLabel: '00:00',
    generatorOutput: {},
  };

  const isBatteryCharging = currentData.batteryCharge > 0;
  const isBatteryDischarging = currentData.batteryDischarge > 0;
  const isDaytime = currentHour >= 6 && currentHour <= 18;
  const isSolarActive = currentData.solar > 0;

  // Node positions on 820x280 viewBox
  const nodes = {
    solar: { x: 100, y: 60, label: 'Solar Park', icon: Sun, color: '#F59E0B', mw: currentData.solar },
    wind: { x: 100, y: 140, label: 'Wind Array', icon: Wind, color: '#0EA5E9', mw: currentData.wind },
    hydro: { x: 100, y: 220, label: 'Hydro Plant', icon: Droplets, color: '#10B981', mw: currentData.hydro + (currentData.generatorOutput?.['G5'] || 0) },
    hub: { x: 410, y: 140, label: 'Grid Substation Hub', icon: Zap, color: '#2563EB', mw: currentData.demand },
    battery: { x: 410, y: 235, label: 'BESS 600MWh', icon: BatteryCharging, color: '#0284C7', soc: currentData.batterySoc },
    thermal: { x: 410, y: 45, label: 'Thermal Fleet (G1–G4)', icon: Flame, color: '#64748B', mw: currentData.totalThermal },
    industrial: { x: 720, y: 80, label: 'Industrial District', icon: Factory, color: '#475569', mw: Math.round(currentData.demand * 0.42) },
    residential: { x: 720, y: 200, label: 'City & Residential', icon: Home, color: '#3B82F6', mw: Math.round(currentData.demand * 0.58) },
  };

  return (
    <div className="bg-white/95 backdrop-blur-md rounded-3xl border border-slate-200/60 shadow-xs p-6 relative overflow-hidden">
      {/* Top Header Bar inside card */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-4 border-b border-slate-200/60">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/70 shadow-2xs">
              <Sparkles className="w-3.5 h-3.5 text-blue-600 animate-spin" style={{ animationDuration: '6s' }} />
              Live Interactive Power Flow Topology
            </span>
            <span className="text-xs font-mono font-bold px-2.5 py-0.5 rounded-lg bg-[#F7F5F0] text-slate-700 border border-slate-200/60">
              {isDaytime ? '☀️ Daytime' : '🌙 Nighttime'} • {currentData.timeLabel}
            </span>
          </div>
          <h2 className="text-lg font-bold text-slate-900 mt-1">
            Dynamic Regional Electricity Network & Power Exchange
          </h2>
        </div>

        {/* Playback & Hour Scrubber Controls */}
        <div className="flex items-center gap-2 self-stretch sm:self-auto bg-[#FAF8F5] border border-slate-200/60 rounded-2xl p-1.5 shadow-2xs">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all ${
              isPlaying
                ? 'bg-amber-500 text-white shadow-xs'
                : 'bg-blue-600 hover:bg-blue-700 text-white shadow-xs'
            }`}
            title={isPlaying ? 'Pause auto simulation' : 'Play 24-hour cycle'}
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-white" />}
            <span>{isPlaying ? 'Pause' : 'Play 24h'}</span>
          </button>

          <button
            onClick={() => { setIsPlaying(false); onHourChange(0); }}
            className="p-1.5 rounded-xl text-slate-500 hover:text-slate-900 hover:bg-slate-200/50 transition-colors"
            title="Reset to 00:00 midnight"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-2 pl-2 border-l border-slate-200/60">
            <span className="text-xs font-mono font-bold text-blue-700 min-w-[40px] bg-white px-1.5 py-0.5 rounded border border-blue-200/70 shadow-2xs">
              {currentData.timeLabel}
            </span>
            <input
              type="range"
              min="0"
              max="23"
              value={currentHour}
              onChange={(e) => {
                setIsPlaying(false);
                onHourChange(parseInt(e.target.value, 10));
              }}
              className="w-28 sm:w-36 h-2 bg-slate-200/80 rounded-lg appearance-none cursor-pointer accent-blue-600"
            />
          </div>
        </div>
      </div>

      {/* Abstract Interactive SVG Network Canvas */}
      <div className="relative w-full overflow-hidden mt-3 select-none">
        <svg viewBox="0 0 820 280" className="w-full h-auto" style={{ minHeight: '250px' }}>
          <defs>
            {/* Gradients */}
            <linearGradient id="flowSolarGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#D97706" />
            </linearGradient>
            <linearGradient id="flowWindGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#38BDF8" />
              <stop offset="100%" stopColor="#0284C7" />
            </linearGradient>
            <linearGradient id="flowHydroGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#34D399" />
              <stop offset="100%" stopColor="#059669" />
            </linearGradient>
            <linearGradient id="flowLoadGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="#60A5FA" />
              <stop offset="100%" stopColor="#2563EB" />
            </linearGradient>
          </defs>

          {/* BACKGROUND ENERGY BUS / SUBSTATION RING */}
          <circle
            cx={nodes.hub.x}
            cy={nodes.hub.y}
            r="80"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth="1.5"
            strokeDasharray="4 4"
          />

          {/* CONNECTION PATHS */}
          {/* Solar -> Hub */}
          <path
            d={`M ${nodes.solar.x + 40} ${nodes.solar.y} C 240 ${nodes.solar.y}, 270 ${nodes.hub.y - 25}, ${nodes.hub.x - 42} ${nodes.hub.y - 18}`}
            fill="none"
            stroke={isSolarActive ? '#F59E0B' : '#CBD5E1'}
            strokeWidth={isSolarActive ? 3 : 1.5}
            strokeDasharray={isSolarActive ? '8 4' : 'none'}
            className={isSolarActive ? 'animate-dash-flow' : ''}
          />

          {/* Wind -> Hub */}
          <path
            d={`M ${nodes.wind.x + 40} ${nodes.wind.y} L ${nodes.hub.x - 45} ${nodes.hub.y}`}
            fill="none"
            stroke={currentData.wind > 0 ? '#0EA5E9' : '#CBD5E1'}
            strokeWidth={currentData.wind > 0 ? 3 : 1.5}
            strokeDasharray={currentData.wind > 0 ? '8 4' : 'none'}
            className={currentData.wind > 0 ? 'animate-dash-flow' : ''}
          />

          {/* Hydro -> Hub */}
          <path
            d={`M ${nodes.hydro.x + 40} ${nodes.hydro.y} C 240 ${nodes.hydro.y}, 270 ${nodes.hub.y + 25}, ${nodes.hub.x - 42} ${nodes.hub.y + 18}`}
            fill="none"
            stroke="#10B981"
            strokeWidth="3"
            strokeDasharray="8 4"
            className="animate-dash-flow"
          />

          {/* Thermal -> Hub */}
          <path
            d={`M ${nodes.thermal.x} ${nodes.thermal.y + 30} L ${nodes.hub.x} ${nodes.hub.y - 45}`}
            fill="none"
            stroke={currentData.totalThermal > 0 ? '#64748B' : '#CBD5E1'}
            strokeWidth={currentData.totalThermal > 0 ? 2.5 : 1.5}
            strokeDasharray={currentData.totalThermal > 0 ? '8 4' : 'none'}
            className={currentData.totalThermal > 0 ? 'animate-dash-flow' : ''}
          />

          {/* Battery <-> Hub */}
          <path
            d={`M ${nodes.hub.x} ${nodes.hub.y + 45} L ${nodes.battery.x} ${nodes.battery.y - 30}`}
            fill="none"
            stroke={isBatteryCharging ? '#2563EB' : isBatteryDischarging ? '#06B6D4' : '#94A3B8'}
            strokeWidth={isBatteryCharging || isBatteryDischarging ? 3.5 : 1.5}
            strokeDasharray={isBatteryCharging || isBatteryDischarging ? '8 4' : 'none'}
            className={isBatteryCharging ? 'animate-dash-flow' : isBatteryDischarging ? 'animate-dash-reverse' : ''}
          />

          {/* Hub -> Industrial Load */}
          <path
            d={`M ${nodes.hub.x + 42} ${nodes.hub.y - 18} C 530 ${nodes.hub.y - 25}, 580 ${nodes.industrial.y}, ${nodes.industrial.x - 40} ${nodes.industrial.y}`}
            fill="none"
            stroke="#60A5FA"
            strokeWidth="3"
            strokeDasharray="8 4"
            className="animate-dash-flow"
          />

          {/* Hub -> Residential Load */}
          <path
            d={`M ${nodes.hub.x + 42} ${nodes.hub.y + 18} C 530 ${nodes.hub.y + 25}, 580 ${nodes.residential.y}, ${nodes.residential.x - 40} ${nodes.residential.y}`}
            fill="none"
            stroke="#2563EB"
            strokeWidth="3.5"
            strokeDasharray="8 4"
            className="animate-dash-flow"
          />

          {/* ACTIVE FLOW PARTICLES */}
          {isSolarActive && (
            <circle cx="250" cy="85" r="4" fill="#F59E0B" className="animate-ping" opacity="0.8" />
          )}
          {currentData.wind > 0 && (
            <circle cx="250" cy="140" r="4" fill="#0EA5E9" className="animate-ping" opacity="0.8" />
          )}
          <circle cx="250" cy="195" r="4" fill="#10B981" className="animate-ping" opacity="0.8" />
          {currentData.totalThermal > 50 && (
            <circle cx="410" cy="85" r="4" fill="#64748B" className="animate-ping" opacity="0.7" />
          )}
          <circle cx="570" cy="105" r="4" fill="#60A5FA" className="animate-ping" opacity="0.8" />
          <circle cx="570" cy="175" r="4" fill="#2563EB" className="animate-ping" opacity="0.8" />

          {/* NODE 1: CENTER SUBSTATION HUB */}
          <g transform={`translate(${nodes.hub.x}, ${nodes.hub.y})`}>
            {/* Outer rotating decorative aura */}
            <circle r="46" fill="none" stroke="#93C5FD" strokeWidth="1.5" strokeDasharray="4 4" className="animate-spin" style={{ transformOrigin: '0 0', animationDuration: '20s' }} />
            {/* Main Substation Body */}
            <circle r="38" fill="#FFFFFF" stroke="#2563EB" strokeWidth="3" className="shadow-md" />
            <foreignObject x="-26" y="-26" width="52" height="52">
              <div className="w-full h-full flex flex-col items-center justify-center text-blue-600">
                <Zap className="w-5 h-5 fill-blue-600 text-blue-600 animate-pulse" />
                <span className="text-[10px] font-extrabold text-slate-900 leading-none mt-0.5 font-mono">{currentData.demand}</span>
                <span className="text-[7px] text-blue-700 font-bold leading-none">MW LOAD</span>
              </div>
            </foreignObject>
            <text y="54" textAnchor="middle" className="text-[11px] font-bold fill-slate-800 font-sans">
              Central Grid Hub
            </text>
          </g>

          {/* NODE 2: SOLAR PARK */}
          <g transform={`translate(${nodes.solar.x}, ${nodes.solar.y})`}>
            <circle r="28" fill="#FFFBEB" stroke={isSolarActive ? '#F59E0B' : '#CBD5E1'} strokeWidth="2.5" />
            <foreignObject x="-18" y="-18" width="36" height="36">
              <div className="w-full h-full flex items-center justify-center text-amber-500">
                <Sun className={`w-5 h-5 ${isSolarActive ? 'animate-spin' : 'opacity-40'}`} style={{ animationDuration: '12s' }} />
              </div>
            </foreignObject>
            <text x="36" y="-2" className="text-[11px] font-bold fill-slate-800">Solar PV</text>
            <text x="36" y="14" className="text-[11px] font-mono fill-amber-700 font-bold">
              +{currentData.solar} MW
            </text>
          </g>

          {/* NODE 3: WIND TURBINES */}
          <g transform={`translate(${nodes.wind.x}, ${nodes.wind.y})`}>
            <circle r="28" fill="#F0F9FF" stroke={currentData.wind > 0 ? '#0EA5E9' : '#CBD5E1'} strokeWidth="2.5" />
            <foreignObject x="-18" y="-18" width="36" height="36">
              <div className="w-full h-full flex items-center justify-center text-sky-500">
                <Wind className="w-5 h-5" />
              </div>
            </foreignObject>
            <text x="36" y="-2" className="text-[11px] font-bold fill-slate-800">Wind Array</text>
            <text x="36" y="14" className="text-[11px] font-mono fill-sky-700 font-bold">
              +{currentData.wind} MW
            </text>
          </g>

          {/* NODE 4: HYDRO POWER */}
          <g transform={`translate(${nodes.hydro.x}, ${nodes.hydro.y})`}>
            <circle r="28" fill="#ECFDF5" stroke="#10B981" strokeWidth="2.5" />
            <foreignObject x="-18" y="-18" width="36" height="36">
              <div className="w-full h-full flex items-center justify-center text-emerald-600">
                <Droplets className="w-5 h-5" />
              </div>
            </foreignObject>
            <text x="36" y="-2" className="text-[11px] font-bold fill-slate-800">Hydro Plant</text>
            <text x="36" y="14" className="text-[11px] font-mono fill-emerald-700 font-bold">
              +{currentData.hydro + (currentData.generatorOutput?.['G5'] || 0)} MW
            </text>
          </g>

          {/* NODE 5: THERMAL FLEET (G1-G4) */}
          <g transform={`translate(${nodes.thermal.x}, ${nodes.thermal.y})`}>
            <circle r="22" fill="#F8FAFC" stroke={currentData.totalThermal > 0 ? '#64748B' : '#CBD5E1'} strokeWidth="2" />
            <foreignObject x="-14" y="-14" width="28" height="28">
              <div className="w-full h-full flex items-center justify-center text-slate-700">
                <Flame className="w-4 h-4 text-slate-700" />
              </div>
            </foreignObject>
            <text x="28" y="-2" className="text-[10px] font-bold fill-slate-800">Thermal G1–G4</text>
            <text x="28" y="12" className="text-[10px] font-mono fill-slate-600 font-semibold">
              +{currentData.totalThermal} MW
            </text>
          </g>

          {/* NODE 6: BATTERY STORAGE */}
          <g transform={`translate(${nodes.battery.x}, ${nodes.battery.y})`}>
            <rect
              x="-30"
              y="-20"
              width="60"
              height="40"
              rx="8"
              fill="#F0F9FF"
              stroke={isBatteryCharging ? '#2563EB' : isBatteryDischarging ? '#06B6D4' : '#0284C7'}
              strokeWidth="2.5"
            />
            <foreignObject x="-30" y="-20" width="60" height="40">
              <div className="w-full h-full flex flex-col items-center justify-center">
                <span className="text-[11px] font-extrabold text-slate-900 leading-none font-mono">
                  {currentData.batterySoc}%
                </span>
                <span className="text-[8px] font-bold text-cyan-800 uppercase leading-none mt-0.5">
                  {isBatteryCharging ? `+${currentData.batteryCharge}MW` : isBatteryDischarging ? `-${currentData.batteryDischarge}MW` : 'STANDBY'}
                </span>
              </div>
            </foreignObject>
            <text y="32" textAnchor="middle" className="text-[10px] font-bold fill-slate-800 font-sans">
              BESS (600 MWh)
            </text>
          </g>

          {/* NODE 7: INDUSTRIAL DEMAND */}
          <g transform={`translate(${nodes.industrial.x}, ${nodes.industrial.y})`}>
            <circle r="26" fill="#F8FAFC" stroke="#64748B" strokeWidth="2.5" />
            <foreignObject x="-16" y="-16" width="32" height="32">
              <div className="w-full h-full flex items-center justify-center text-slate-700">
                <Factory className="w-4 h-4" />
              </div>
            </foreignObject>
            <text x="-34" y="-2" textAnchor="end" className="text-[11px] font-bold fill-slate-800">Industrial Base</text>
            <text x="-34" y="14" textAnchor="end" className="text-[11px] font-mono fill-slate-700 font-bold">
              {Math.round(currentData.demand * 0.42)} MW
            </text>
          </g>

          {/* NODE 8: RESIDENTIAL DEMAND */}
          <g transform={`translate(${nodes.residential.x}, ${nodes.residential.y})`}>
            <circle r="26" fill="#EFF6FF" stroke="#2563EB" strokeWidth="2.5" />
            <foreignObject x="-16" y="-16" width="32" height="32">
              <div className="w-full h-full flex items-center justify-center text-blue-600">
                <Home className="w-4 h-4" />
              </div>
            </foreignObject>
            <text x="-34" y="-2" textAnchor="end" className="text-[11px] font-bold fill-slate-800">City & Homes</text>
            <text x="-34" y="14" textAnchor="end" className="text-[11px] font-mono fill-blue-700 font-bold">
              {Math.round(currentData.demand * 0.58)} MW
            </text>
          </g>
        </svg>
      </div>

      {/* Live Colorful Status Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-4 border-t border-slate-200/60 text-xs mt-2">
        <div className="bg-[#FAFBFD] rounded-2xl p-3 border border-slate-200/60 shadow-2xs">
          <span className="text-blue-700 block text-[10px] font-semibold uppercase">Total Demand</span>
          <span className="font-bold text-slate-900 font-mono text-base">{currentData.demand} MW</span>
        </div>
        <div className="bg-[#FAFCF9] rounded-2xl p-3 border border-slate-200/60 shadow-2xs">
          <span className="text-emerald-700 block text-[10px] font-semibold uppercase">Renewables</span>
          <span className="font-bold text-emerald-700 font-mono text-base">
            {currentData.totalRenewable} MW
          </span>
        </div>
        <div className="bg-[#FCFAF7] rounded-2xl p-3 border border-slate-200/60 shadow-2xs">
          <span className="text-amber-700 block text-[10px] font-semibold uppercase">Thermal Fleet</span>
          <span className="font-bold text-amber-700 font-mono text-base">{currentData.totalThermal} MW</span>
        </div>
        <div className="bg-[#FAFDFD] rounded-2xl p-3 border border-slate-200/60 shadow-2xs">
          <span className="text-cyan-700 block text-[10px] font-semibold uppercase">Battery Power</span>
          <span className="font-bold text-cyan-700 font-mono text-base">
            {isBatteryCharging ? `+${currentData.batteryCharge} MW` : isBatteryDischarging ? `-${currentData.batteryDischarge} MW` : `Idle (${currentData.batterySoc}%)`}
          </span>
        </div>
        <div className="bg-[#FAFAFD] rounded-2xl p-3 border border-slate-200/60 shadow-2xs">
          <span className="text-indigo-700 block text-[10px] font-semibold uppercase">Hourly Cost</span>
          <span className="font-bold text-indigo-700 font-mono text-base">${currentData.hourlyCost?.toLocaleString()}</span>
        </div>
        <div className="bg-[#FCFAF9] rounded-2xl p-3 border border-slate-200/60 shadow-2xs">
          <span className="text-rose-700 block text-[10px] font-semibold uppercase">CO2 Emissions</span>
          <span className="font-bold text-rose-700 font-mono text-base">{currentData.hourlyEmissions} Tons</span>
        </div>
      </div>
    </div>
  );
};
